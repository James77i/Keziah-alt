import nodemailer from 'nodemailer';
import {
  buildSupabaseKeyHeaders,
  getSupabaseConfig,
  verifySupabaseBearer
} from './paystackHandlers.js';

function createSmtpTransport(gmailUser: string, gmailPass: string) {
  const mod = nodemailer as unknown as {
    createTransport?: typeof nodemailer.createTransport;
    default?: { createTransport?: typeof nodemailer.createTransport };
  };
  const factory = mod.createTransport || mod.default?.createTransport;
  if (typeof factory !== 'function') {
    throw new Error('Nodemailer createTransport is unavailable in this runtime.');
  }
  return factory({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: {
      user: gmailUser,
      pass: gmailPass
    }
  });
}

export interface NotificationEmailResult {
  status: number;
  payload: Record<string, unknown>;
}

const VALID_TYPES = new Set(['admin_role', 'message', 'order', 'support', 'system']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONFIGURED_SUPER_ADMIN_EMAIL = (
  process.env.VITE_ADMIN_EMAIL ||
  process.env.ADMIN_EMAIL ||
  'iamimohjames@gmail.com'
)
  .trim()
  .toLowerCase();

// In-memory per-user sliding-window rate limiter (15 emails/minute)
const rateBuckets = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 15;

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(userId) || [];
  const fresh = prev.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (fresh.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(userId, fresh);
    return false;
  }
  fresh.push(now);
  rateBuckets.set(userId, fresh);
  return true;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSafeActionPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && trimmed.length <= 240) {
    return trimmed;
  }
  return '/';
}

function resolveSiteBaseUrl(
  originHeader?: string,
  refererHeader?: string,
  hostHeader?: string
): string {
  const candidates = [process.env.VITE_SITE_URL, originHeader, refererHeader].filter(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );
  for (const cand of candidates) {
    try {
      const parsed = new URL(cand.trim());
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
      const hostLower = parsed.hostname.toLowerCase();
      if (
        (hostHeader && parsed.host === hostHeader) ||
        hostLower.endsWith('.vercel.app') ||
        hostLower.endsWith('.run.app') ||
        hostLower === 'localhost' ||
        hostLower === '127.0.0.1'
      ) {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      continue;
    }
  }
  if (hostHeader && /^[a-z0-9.:-]+$/i.test(hostHeader)) {
    const isLocal = hostHeader.startsWith('localhost') || hostHeader.startsWith('127.0.0.1');
    return `${isLocal ? 'http' : 'https'}://${hostHeader}`;
  }
  return 'https://keziah-alt.vercel.app';
}

export function getEmailProviderStatus() {
  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailPass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const serviceRole = Boolean((process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim());
  const rawFrom = (process.env.EMAIL_FROM || '').trim();
  const provider =
    gmailUser && gmailPass ? 'gmail' : resendKey ? 'resend' : 'none';
  return {
    configured: provider !== 'none',
    provider,
    gmailUserValid: gmailUser ? EMAIL_REGEX.test(gmailUser) : false,
    gmailPassLength: gmailPass.length,
    emailFromSet: Boolean(rawFrom),
    emailFromMatchesGmail:
      !rawFrom || (Boolean(gmailUser) && rawFrom.toLowerCase().includes(gmailUser.toLowerCase())),
    supabaseServiceRoleConfigured: serviceRole
  };
}

function buildSafeSenderAddress(provider: string, gmailUser: string, rawEmailFrom: string): string {
  if (provider === 'gmail') {
    if (rawEmailFrom && gmailUser && rawEmailFrom.toLowerCase().includes(gmailUser.toLowerCase())) {
      return rawEmailFrom;
    }
    const nameMatch = rawEmailFrom.match(/^([^<]+)</);
    const displayName = nameMatch?.[1]?.trim().replace(/["\r\n]/g, '') || 'Luminous Ink';
    return `${displayName} <${gmailUser}>`;
  }
  if (rawEmailFrom && rawEmailFrom.includes('@')) {
    return rawEmailFrom;
  }
  return 'Luminous Ink <onboarding@resend.dev>';
}

function mapEmailError(err: unknown): { friendly: string; code?: string; responseCode?: number } {
  const e = err as { code?: string; responseCode?: number; message?: string };
  const code = e?.code || '';
  const respCode = e?.responseCode;
  console.error('[notification-email] send failed', { code, responseCode: respCode });

  let friendly = 'Failed to send email via Gmail SMTP.';
  if (code === 'EAUTH' || respCode === 535 || respCode === 534) {
    friendly =
      'Gmail rejected the login (535). Verify GMAIL_USER and generate a fresh 16-character Google App Password (with 2-Step Verification ON).';
  } else if (code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ESOCKET') {
    friendly = 'Could not reach smtp.gmail.com (network/port 465 blocked or timed out).';
  } else if (code === 'EAI_AGAIN' || code === 'ENOTFOUND') {
    friendly = 'DNS lookup failed for smtp.gmail.com.';
  } else if (e?.message) {
    friendly = `Gmail SMTP error: ${e.message.slice(0, 140)}`;
  }

  return { friendly, code: code || undefined, responseCode: respCode };
}

async function fetchCallerProfileRole(userId: string, email: string): Promise<string> {
  if (email.toLowerCase() === CONFIGURED_SUPER_ADMIN_EMAIL) {
    return 'super_admin';
  }
  const { url, anonKey, serviceRoleKey } = getSupabaseConfig();
  const key = serviceRoleKey || anonKey;
  try {
    const res = await fetch(
      `${url}/rest/v1/profiles?select=role&id=eq.${encodeURIComponent(userId)}&limit=1`,
      {
        headers: buildSupabaseKeyHeaders(key)
      }
    );
    if (!res.ok) return 'reader';
    const rows = (await res.json()) as Array<{ role?: string }>;
    return rows?.[0]?.role || 'reader';
  } catch {
    return 'reader';
  }
}

async function verifySharedRoomMembership(
  callerId: string,
  roomId: string,
  targetUserId?: string,
  authHeader?: string
): Promise<boolean> {
  if (!roomId || !/^[a-z0-9-]+$/i.test(roomId)) return false;
  const { url, anonKey, serviceRoleKey } = getSupabaseConfig();
  const useService = Boolean(serviceRoleKey);
  const headers: Record<string, string> = useService
    ? buildSupabaseKeyHeaders(serviceRoleKey)
    : {
        apikey: anonKey,
        Authorization:
          authHeader && authHeader.startsWith('Bearer ')
            ? authHeader
            : `Bearer ${anonKey}`
      };

  try {
    const callerRes = await fetch(
      `${url}/rest/v1/community_room_members?select=room_id&room_id=eq.${encodeURIComponent(roomId)}&user_id=eq.${encodeURIComponent(callerId)}&limit=1`,
      { headers }
    );
    if (!callerRes.ok) return false;
    const callerRows = (await callerRes.json()) as Array<{ room_id?: string }>;
    if (!callerRows?.length) return false;

    if (targetUserId) {
      if (!/^[a-z0-9-]+$/i.test(targetUserId)) return false;
      const targetRes = await fetch(
        `${url}/rest/v1/community_room_members?select=room_id&room_id=eq.${encodeURIComponent(roomId)}&user_id=eq.${encodeURIComponent(targetUserId)}&limit=1`,
        { headers }
      );
      if (!targetRes.ok) return false;
      const targetRows = (await targetRes.json()) as Array<{ room_id?: string }>;
      return Boolean(targetRows?.length);
    }
    return true;
  } catch {
    return false;
  }
}

async function lookupTargetEmailViaAdmin(targetUserId: string): Promise<string | null> {
  const { url, serviceRoleKey } = getSupabaseConfig();
  if (!serviceRoleKey || !targetUserId || !/^[a-z0-9-]+$/i.test(targetUserId)) return null;
  try {
    const res = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(targetUserId)}`, {
      headers: buildSupabaseKeyHeaders(serviceRoleKey)
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { email?: string };
    return data?.email && EMAIL_REGEX.test(data.email) ? data.email : null;
  } catch {
    return null;
  }
}

function buildEmailHtml(params: {
  recipientName: string;
  title: string;
  body: string;
  badgeLabel: string;
  actionUrl: string;
  actionLabel: string;
  grantedPermissions?: string[];
}): string {
  const safeName = escapeHtml(params.recipientName || 'there');
  const safeTitle = escapeHtml(params.title);
  const safeBody = escapeHtml(params.body);
  const safeActionUrl = escapeHtml(params.actionUrl);
  const safeActionLabel = escapeHtml(params.actionLabel);

  const permsHtml =
    params.grantedPermissions && params.grantedPermissions.length > 0
      ? `
        <p style="margin:18px 0 6px;font-size:14px;font-weight:600;color:#1f1d1a;">
          What you can access:
        </p>
        <ul style="margin:0 0 18px;padding-left:20px;color:#33302b;font-size:14px;line-height:1.6;">
          ${params.grantedPermissions.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}
        </ul>
      `
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:20px 16px;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f1d1a;line-height:1.6;">
  <div style="max-width:540px;margin:0 auto;">
    <p style="margin:0 0 20px;font-family:Georgia,serif;font-size:19px;font-weight:600;color:#8a642f;">
      Luminous Ink by M.L.
    </p>
    <p style="margin:0 0 14px;font-size:15px;color:#1f1d1a;">Hi ${safeName},</p>
    <p style="margin:0 0 14px;font-size:15px;font-weight:600;color:#111111;">
      ${safeTitle}
    </p>
    <p style="margin:0 0 16px;font-size:15px;color:#33302b;">
      ${safeBody}
    </p>
    ${permsHtml}
    <p style="margin:20px 0 24px;">
      <a href="${safeActionUrl}" style="display:inline-block;padding:10px 18px;border-radius:6px;background:#8a642f;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;">
        ${safeActionLabel}
      </a>
    </p>
    <p style="margin:0 0 20px;font-size:13px;color:#5c564e;">
      Or visit: <a href="${safeActionUrl}" style="color:#8a642f;text-decoration:underline;">${safeActionUrl}</a>
    </p>
    <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #ece8e0;font-size:13px;color:#6f6a62;">
      Warmly,<br />
      Luminous Ink by M.L.<br />
      <span style="color:#8c857a;">Silence, Put Into Words.</span>
    </p>
  </div>
</body>
</html>`;
}

export async function handleNotificationEmail(input: {
  authHeader?: string;
  body: unknown;
  originHeader?: string;
  refererHeader?: string;
  hostHeader?: string;
}): Promise<NotificationEmailResult> {
  const caller = await verifySupabaseBearer(input.authHeader);
  if (!caller) {
    return { status: 401, payload: { sent: false, configured: false, error: 'Authentication required.' } };
  }

  if (!checkRateLimit(caller.id)) {
    return {
      status: 429,
      payload: { sent: false, configured: true, error: 'Too many notification requests. Please wait a minute.' }
    };
  }

  const raw = (input.body && typeof input.body === 'object'
    ? input.body
    : {}) as Record<string, unknown>;

  const type = typeof raw.type === 'string' && VALID_TYPES.has(raw.type) ? raw.type : '';
  if (!type) {
    return { status: 400, payload: { sent: false, configured: false, error: 'Invalid notification type.' } };
  }

  const callerRole = await fetchCallerProfileRole(caller.id, caller.email);
  const isSuperAdmin = callerRole === 'super_admin';
  const isAdmin = isSuperAdmin || callerRole === 'admin';

  const targetUserId = typeof raw.targetUserId === 'string' ? raw.targetUserId.trim() : undefined;
  const roomId = typeof raw.roomId === 'string' ? raw.roomId.trim() : undefined;

  // Strict authorization per notification type
  if (type === 'admin_role') {
    if (!isSuperAdmin) {
      return {
        status: 403,
        payload: { sent: false, configured: false, error: 'Only the Super Admin can send role assignment emails.' }
      };
    }
  } else if (type === 'message') {
    if (!roomId) {
      return {
        status: 400,
        payload: { sent: false, configured: false, error: 'Room reference is required for message notifications.' }
      };
    }
    const isMember = await verifySharedRoomMembership(caller.id, roomId, targetUserId, input.authHeader);
    if (!isMember) {
      return {
        status: 403,
        payload: { sent: false, configured: false, error: 'Caller is not authorized to notify members of this room.' }
      };
    }
  } else if (!isAdmin && targetUserId && targetUserId !== caller.id) {
    return {
      status: 403,
      payload: { sent: false, configured: false, error: 'Not authorized to email another user.' }
    };
  }

  // Resolve recipient email safely (prefer server-side lookup via service role key)
  let recipientEmail: string | null = null;
  if (targetUserId) {
    recipientEmail = await lookupTargetEmailViaAdmin(targetUserId);
  }
  if (!recipientEmail && typeof raw.recipientEmail === 'string') {
    const candidate = raw.recipientEmail.trim().toLowerCase();
    if (EMAIL_REGEX.test(candidate)) {
      if (type === 'admin_role' || isAdmin || candidate === caller.email.toLowerCase()) {
        recipientEmail = candidate;
      }
    }
  }

  const providerStatus = getEmailProviderStatus();
  if (!providerStatus.configured) {
    return {
      status: 200,
      payload: {
        sent: false,
        configured: false,
        message: 'Email provider not configured. Add GMAIL_USER and GMAIL_APP_PASSWORD (or RESEND_API_KEY) on the server.'
      }
    };
  }

  if (!recipientEmail) {
    return {
      status: 200,
      payload: {
        sent: false,
        configured: true,
        message: 'Recipient email address unavailable (configure SUPABASE_SERVICE_ROLE_KEY for automatic user email lookup).'
      }
    };
  }

  const recipientName =
    typeof raw.recipientName === 'string' && raw.recipientName.trim()
      ? raw.recipientName.trim().slice(0, 60)
      : 'Reader';

  // For E2EE message alerts, enforce privacy-safe teaser copy regardless of client input
  const title =
    type === 'message'
      ? 'New encrypted message on Luminous Ink'
      : (typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'Luminous Ink Update').slice(0, 120);

  const body =
    type === 'message'
      ? 'Someone sent you a new end-to-end encrypted message. Open your Community inbox to decrypt and read it securely on your device.'
      : (typeof raw.body === 'string' ? raw.body.trim() : '').slice(0, 600);

  const actionPath = sanitizeSafeActionPath(raw.actionPath);
  const siteBase = resolveSiteBaseUrl(input.originHeader, input.refererHeader, input.hostHeader);
  const actionUrl = `${siteBase}${actionPath}`;
  const actionLabel = (
    typeof raw.actionLabel === 'string' && raw.actionLabel.trim()
      ? raw.actionLabel.trim()
      : type === 'admin_role'
        ? 'Open Admin Dashboard'
        : type === 'message'
          ? 'Open Messages'
          : 'Open Luminous Ink'
  ).slice(0, 48);

  const badgeLabel =
    type === 'admin_role'
      ? 'Admin Access Update'
      : type === 'message'
        ? 'Private Encrypted Inbox'
        : type === 'order'
          ? 'Purchase Receipt'
          : type === 'support'
            ? 'Reader Support'
            : 'Editorial Notice';

  const grantedPermissions =
    type === 'admin_role' && Array.isArray(raw.grantedPermissions)
      ? raw.grantedPermissions
          .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
          .map((p) => p.trim().slice(0, 80))
          .slice(0, 15)
      : undefined;

  const html = buildEmailHtml({
    recipientName,
    title,
    body,
    badgeLabel,
    actionUrl,
    actionLabel,
    grantedPermissions
  });

  const text = `Hi ${recipientName},\n\n${title}\n\n${body}${
    grantedPermissions && grantedPermissions.length > 0
      ? `\n\nWhat you can access:\n${grantedPermissions.map((p) => `- ${p}`).join('\n')}`
      : ''
  }\n\n${actionLabel}: ${actionUrl}\n\nWarmly,\nLuminous Ink by M.L.\nSilence, Put Into Words.`;

  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailPass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const rawEmailFrom = (process.env.EMAIL_FROM || '').trim();
  const safeFrom = buildSafeSenderAddress(providerStatus.provider, gmailUser, rawEmailFrom);

  try {
    if (providerStatus.provider === 'gmail') {
      if (!EMAIL_REGEX.test(gmailUser)) {
        return {
          status: 500,
          payload: {
            sent: false,
            configured: true,
            error: 'GMAIL_USER must be a valid Gmail address.'
          }
        };
      }
      const transporter = createSmtpTransport(gmailUser, gmailPass);
      await transporter.sendMail({
        from: safeFrom,
        replyTo: gmailUser,
        to: recipientEmail,
        subject: `${title} — Luminous Ink`,
        text,
        html
      });
      return {
        status: 200,
        payload: { sent: true, configured: true, provider: 'gmail' }
      };
    }

    if (providerStatus.provider === 'resend') {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: safeFrom,
          to: [recipientEmail],
          subject: `${title} — Luminous Ink`,
          text,
          html
        })
      });
      if (!res.ok) {
        const resendErr = await res.text().catch(() => '');
        console.error('[notification-email] resend failed', res.status, resendErr.slice(0, 180));
        return {
          status: 502,
          payload: {
            sent: false,
            configured: true,
            error: `Resend rejected the email (${res.status}). Check domain verification or use Gmail.`
          }
        };
      }
      return {
        status: 200,
        payload: { sent: true, configured: true, provider: 'resend' }
      };
    }
  } catch (err) {
    const mapped = mapEmailError(err);
    return {
      status: 502,
      payload: {
        sent: false,
        configured: true,
        error: mapped.friendly,
        code: mapped.code
      }
    };
  }

  return { status: 200, payload: { sent: false, configured: false } };
}

export async function handleNotificationTestEmail(input: {
  authHeader?: string;
  originHeader?: string;
  refererHeader?: string;
  hostHeader?: string;
}): Promise<NotificationEmailResult> {
  const caller = await verifySupabaseBearer(input.authHeader);
  if (!caller) {
    return {
      status: 401,
      payload: { sent: false, configured: false, error: 'Authentication required. Please sign in again.' }
    };
  }

  const callerRole = await fetchCallerProfileRole(caller.id, caller.email);
  if (callerRole !== 'super_admin') {
    return {
      status: 403,
      payload: { sent: false, configured: false, error: 'Only the Super Admin can run email diagnostics.' }
    };
  }

  const providerStatus = getEmailProviderStatus();
  if (!providerStatus.configured) {
    return {
      status: 200,
      payload: {
        sent: false,
        configured: false,
        status: providerStatus,
        error: 'No email provider configured on the server.'
      }
    };
  }

  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailPass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const rawEmailFrom = (process.env.EMAIL_FROM || '').trim();
  const safeFrom = buildSafeSenderAddress(providerStatus.provider, gmailUser, rawEmailFrom);
  const siteBase = resolveSiteBaseUrl(input.originHeader, input.refererHeader, input.hostHeader);

  const title = 'Your email delivery is working';
  const body = `This is a quick note to confirm that your ${providerStatus.provider.toUpperCase()} email settings on Luminous Ink are connected and ready to send role updates and reader notifications.`;
  const html = buildEmailHtml({
    recipientName: 'there',
    title,
    body,
    badgeLabel: 'Email Check',
    actionUrl: `${siteBase}/admin`,
    actionLabel: 'Open Admin Dashboard'
  });
  const text = `Hi there,\n\n${title}\n\n${body}\n\nOpen Admin Dashboard: ${siteBase}/admin\n\nWarmly,\nLuminous Ink by M.L.`;

  try {
    if (providerStatus.provider === 'gmail') {
      if (!EMAIL_REGEX.test(gmailUser)) {
        return {
          status: 500,
          payload: {
            sent: false,
            configured: true,
            status: providerStatus,
            error: 'GMAIL_USER must be a valid Gmail address.'
          }
        };
      }
      const transporter = createSmtpTransport(gmailUser, gmailPass);
      await transporter.verify();
      await transporter.sendMail({
        from: safeFrom,
        replyTo: gmailUser,
        to: caller.email,
        subject: 'Email Delivery Test — Luminous Ink',
        text,
        html
      });
      return {
        status: 200,
        payload: {
          sent: true,
          configured: true,
          provider: 'gmail',
          recipient: caller.email,
          message: `Test email sent via Gmail SMTP to ${caller.email}.`
        }
      };
    }

    if (providerStatus.provider === 'resend') {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: safeFrom,
          to: [caller.email],
          subject: 'Email Delivery Test — Luminous Ink',
          text,
          html
        })
      });
      if (!res.ok) {
        const resendErr = await res.text().catch(() => '');
        return {
          status: 502,
          payload: {
            sent: false,
            configured: true,
            error: `Resend rejected the test email (${res.status}): ${resendErr.slice(0, 140)}`
          }
        };
      }
      return {
        status: 200,
        payload: {
          sent: true,
          configured: true,
          provider: 'resend',
          recipient: caller.email,
          message: `Test email sent via Resend to ${caller.email}.`
        }
      };
    }
  } catch (err) {
    const mapped = mapEmailError(err);
    return {
      status: 502,
      payload: {
        sent: false,
        configured: true,
        error: mapped.friendly,
        code: mapped.code
      }
    };
  }

  return { status: 200, payload: { sent: false, configured: false } };
}

const feedbackIpBuckets = new Map<string, number[]>();
const FEEDBACK_RATE_WINDOW_MS = 10 * 60_000;
const FEEDBACK_RATE_MAX = 8;

function checkFeedbackIpLimit(ipKey: string): boolean {
  const now = Date.now();
  const prev = feedbackIpBuckets.get(ipKey) || [];
  const fresh = prev.filter((ts) => now - ts < FEEDBACK_RATE_WINDOW_MS);
  if (fresh.length >= FEEDBACK_RATE_MAX) {
    feedbackIpBuckets.set(ipKey, fresh);
    return false;
  }
  fresh.push(now);
  feedbackIpBuckets.set(ipKey, fresh);
  return true;
}

function cleanFeedbackText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

async function resolveSuperAdminUserId(): Promise<string | null> {
  const { url, serviceRoleKey } = getSupabaseConfig();
  if (!serviceRoleKey) return null;
  try {
    const profileRes = await fetch(
      `${url}/rest/v1/profiles?select=id&or=(role.eq.super_admin,email.ilike.${encodeURIComponent(CONFIGURED_SUPER_ADMIN_EMAIL)})&limit=1`,
      { headers: buildSupabaseKeyHeaders(serviceRoleKey) }
    );
    if (profileRes.ok) {
      const rows = (await profileRes.json()) as Array<{ id?: string }>;
      if (rows?.[0]?.id) return rows[0].id;
    }
  } catch {
    // ignore lookup error
  }
  return null;
}

export async function handleFeedbackNotification(input: {
  ip?: string;
  body: unknown;
  originHeader?: string;
  refererHeader?: string;
  hostHeader?: string;
}): Promise<NotificationEmailResult> {
  const ipKey = (input.ip || 'anon').slice(0, 64);
  if (!checkFeedbackIpLimit(ipKey)) {
    return {
      status: 429,
      payload: {
        sent: false,
        inAppNotified: false,
        error: 'Too many feedback notifications from this device. Please wait a few minutes.'
      }
    };
  }

  const raw = (input.body && typeof input.body === 'object'
    ? input.body
    : {}) as Record<string, unknown>;

  const feedbackCode = cleanFeedbackText(raw.feedbackCode, 24) || 'FB-NEW';
  const rawRating = Number(raw.rating);
  const rating = Number.isFinite(rawRating)
    ? Math.min(5, Math.max(1, Math.round(rawRating)))
    : 5;
  const feedbackType = cleanFeedbackText(raw.feedbackType, 80) || 'Overall App Experience';
  const appArea = cleanFeedbackText(raw.appArea, 80) || 'Entire App / General';
  const improvePriority = cleanFeedbackText(raw.improvePriority, 80) || 'Speed & Smoothness';
  const deviceUsed = cleanFeedbackText(raw.deviceUsed, 80) || 'Web / Mobile';
  const wouldRecommend = cleanFeedbackText(raw.wouldRecommend, 60) || 'Definitely yes';
  const responderName = cleanFeedbackText(raw.responderName, 80) || 'First-User Reader';
  const responderEmailRaw = cleanFeedbackText(raw.responderEmail, 254).toLowerCase();
  const responderEmail = EMAIL_REGEX.test(responderEmailRaw) ? responderEmailRaw : '';
  const comment = typeof raw.comment === 'string'
    ? raw.comment.replace(/\r/g, '').trim().slice(0, 1500)
    : '';

  const siteBase = resolveSiteBaseUrl(input.originHeader, input.refererHeader, input.hostHeader);
  const actionPath = '/admin?tab=feedback';
  const actionUrl = `${siteBase}${actionPath}`;

  // 1. Insert direct in-app alert for Super Admin (if service role key is configured)
  let inAppNotified = false;
  const { url, serviceRoleKey } = getSupabaseConfig();
  const superAdminId = await resolveSuperAdminUserId();
  if (superAdminId && serviceRoleKey) {
    try {
      const notifBody = `${responderName} rated ${rating}/5 (${feedbackType} · ${appArea}). Top priority: ${improvePriority}.${
        comment ? ` "${comment.slice(0, 140)}"` : ''
      }`.slice(0, 400);
      const insertRes = await fetch(`${url}/rest/v1/user_notifications`, {
        method: 'POST',
        headers: {
          ...buildSupabaseKeyHeaders(serviceRoleKey),
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({
          user_id: superAdminId,
          type: 'system',
          title: `New App Feedback (${rating}/5) — ${feedbackCode}`,
          body: notifBody,
          link: actionPath
        })
      });
      inAppNotified = insertRes.ok;
    } catch {
      inAppNotified = false;
    }
  }

  // 2. Email the Super Admin account directly if email provider is configured
  const providerStatus = getEmailProviderStatus();
  if (!providerStatus.configured) {
    return {
      status: 200,
      payload: {
        sent: false,
        configured: false,
        inAppNotified,
        recipient: CONFIGURED_SUPER_ADMIN_EMAIL
      }
    };
  }

  const title = `New First-User Feedback ${feedbackCode} (${rating}/5)`;
  const summaryLines = [
    `From: ${responderName}${responderEmail ? ` (${responderEmail})` : ''}`,
    `Rating: ${rating}/5`,
    `Feedback Type: ${feedbackType}`,
    `App Section: ${appArea}`,
    `Improve First: ${improvePriority}`,
    `Device Used: ${deviceUsed}`,
    `Would Recommend: ${wouldRecommend}`
  ];
  if (comment) {
    summaryLines.push('', `Comment: ${comment}`);
  }
  const bodyText = summaryLines.join('\n');

  const html = buildEmailHtml({
    recipientName: 'Super Admin',
    title,
    body: bodyText.replace(/\n/g, '<br />'),
    badgeLabel: 'First-User Feedback',
    actionUrl,
    actionLabel: 'Review in Super Admin Feedback',
    grantedPermissions: [
      `Rating: ${rating}/5`,
      `Topic: ${feedbackType}`,
      `Section: ${appArea}`,
      `Improve First: ${improvePriority}`,
      `Device: ${deviceUsed}`,
      `Recommend: ${wouldRecommend}`
    ]
  });

  const safeText = `Hi Super Admin,\n\n${title}\n\n${bodyText}\n\nOpen Super Admin Feedback: ${actionUrl}\n\nWarmly,\nLuminous Ink by M.L.`;

  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailPass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const rawEmailFrom = (process.env.EMAIL_FROM || '').trim();
  const safeFrom = buildSafeSenderAddress(providerStatus.provider, gmailUser, rawEmailFrom);

  try {
    if (providerStatus.provider === 'gmail' && EMAIL_REGEX.test(gmailUser)) {
      const transporter = createSmtpTransport(gmailUser, gmailPass);
      await transporter.sendMail({
        from: safeFrom,
        replyTo: responderEmail || gmailUser,
        to: CONFIGURED_SUPER_ADMIN_EMAIL,
        subject: `${title} — Luminous Ink`,
        text: safeText,
        html
      });
      return {
        status: 200,
        payload: { sent: true, configured: true, inAppNotified, provider: 'gmail' }
      };
    }

    if (providerStatus.provider === 'resend') {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: safeFrom,
          to: [CONFIGURED_SUPER_ADMIN_EMAIL],
          subject: `${title} — Luminous Ink`,
          text: safeText,
          html
        })
      });
      return {
        status: res.ok ? 200 : 502,
        payload: { sent: res.ok, configured: true, inAppNotified, provider: 'resend' }
      };
    }
  } catch (err) {
    const mapped = mapEmailError(err);
    return {
      status: 200,
      payload: { sent: false, configured: true, inAppNotified, error: mapped.friendly }
    };
  }

  return { status: 200, payload: { sent: false, configured: false, inAppNotified } };
}

