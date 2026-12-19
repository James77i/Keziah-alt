import crypto from 'node:crypto';

export interface AuthenticatedSupabaseUser {
  id: string;
  email: string;
}

export interface BookPriceInfo {
  slug: string;
  title: string;
  priceKobo: number;
  status: 'available' | 'coming-soon';
}

const CANONICAL_BOOKS: Record<string, BookPriceInfo> = {
  'crimson-trails': {
    slug: 'crimson-trails',
    title: 'Crimson Trails',
    priceKobo: 250000,
    status: 'available'
  },
  'broken-hearts': {
    slug: 'broken-hearts',
    title: 'Broken Hearts',
    priceKobo: 250000,
    status: 'available'
  },
  'deadly-alliance': {
    slug: 'deadly-alliance',
    title: 'Deadly Alliance',
    priceKobo: 300000,
    status: 'coming-soon'
  }
};

export function getSupabaseConfig() {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    'https://mnybxvikfpwelililpjz.supabase.co'
  )
    .trim()
    .replace(/\/+$/, '');
  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    'sb_publishable_n44JxaT5QQTYZeCfxXCRig_LY6e1eYr'
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const paystackSecretKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();

  return { url, anonKey, serviceRoleKey, paystackSecretKey };
}

/**
 * Builds Supabase auth headers supporting both modern non-JWT API keys
 * (`sb_secret_...` / `sb_publishable_...`) and legacy JWT keys (`eyJ...`).
 */
export function buildSupabaseKeyHeaders(key: string): Record<string, string> {
  if (!key) return {};
  if (key.startsWith('sb_')) {
    return { apikey: key };
  }
  return {
    apikey: key,
    Authorization: `Bearer ${key}`
  };
}

export async function verifySupabaseBearer(
  authHeader: string | undefined
): Promise<AuthenticatedSupabaseUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 4096) return null;

  const { url, anonKey } = getSupabaseConfig();
  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`
      }
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { id?: string; email?: string };
    if (!data?.id || !data?.email) return null;
    return { id: data.id, email: data.email };
  } catch {
    return null;
  }
}

export async function resolveCanonicalBook(slug: string): Promise<BookPriceInfo | null> {
  const clean = slug.trim().toLowerCase();
  if (!/^[a-z0-9-]+$/.test(clean)) return null;
  const base = CANONICAL_BOOKS[clean];
  if (!base) return null;

  const { url, anonKey, serviceRoleKey } = getSupabaseConfig();
  const key = serviceRoleKey || anonKey;
  try {
    const res = await fetch(
      `${url}/rest/v1/books?select=slug,price_kobo&slug=eq.${encodeURIComponent(clean)}&limit=1`,
      {
        headers: buildSupabaseKeyHeaders(key)
      }
    );
    if (res.ok) {
      const rows = (await res.json()) as Array<{ slug?: string; price_kobo?: number | null }>;
      const remotePrice = rows?.[0]?.price_kobo;
      if (typeof remotePrice === 'number' && Number.isFinite(remotePrice) && remotePrice >= 10000) {
        return { ...base, priceKobo: Math.round(remotePrice) };
      }
    }
  } catch {
    // Fallback to canonical default price if price_kobo column is not yet added
  }

  return base;
}

export function buildSafeCallbackOrigin(
  rawOrigin: string | undefined,
  rawReferer: string | undefined,
  rawHost: string | undefined
): string {
  const candidates = [process.env.VITE_SITE_URL, rawOrigin, rawReferer].filter(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );

  for (const cand of candidates) {
    try {
      const parsed = new URL(cand.trim());
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
      const hostLower = parsed.hostname.toLowerCase();
      if (
        (rawHost && parsed.host === rawHost) ||
        hostLower.endsWith('.vercel.app') ||
        hostLower.endsWith('.run.app') ||
        hostLower === 'localhost' ||
        hostLower === '127.0.0.1'
      ) {
        return parsed.origin;
      }
    } catch {
      // skip invalid URL
    }
  }

  return 'https://keziah-alt.vercel.app';
}

export async function recordVerifiedBookPurchase(params: {
  userId: string;
  userEmail: string;
  bookSlug: string;
  reference: string;
  amountKobo: number;
  currency: string;
  channel?: string | null;
  paidAt?: string | null;
}): Promise<{ saved: boolean; error?: string }> {
  const { url, serviceRoleKey } = getSupabaseConfig();
  if (!serviceRoleKey) {
    return {
      saved: false,
      error:
        'Payment verified by Paystack, but SUPABASE_SERVICE_ROLE_KEY is missing on the server to store the unlock.'
    };
  }

  try {
    const res = await fetch(`${url}/rest/v1/book_purchases?on_conflict=paystack_reference`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...buildSupabaseKeyHeaders(serviceRoleKey),
        Prefer: 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify({
        user_id: params.userId,
        user_email: params.userEmail,
        book_slug: params.bookSlug,
        paystack_reference: params.reference,
        amount_kobo: params.amountKobo,
        currency: params.currency,
        status: 'paid',
        channel: params.channel || 'paystack',
        paid_at: params.paidAt || new Date().toISOString()
      })
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      return {
        saved: false,
        error: `Unable to save purchase record (${res.status}). Ensure book_purchases SQL setup is applied. ${errBody.slice(0, 120)}`
      };
    }

    return { saved: true };
  } catch {
    return { saved: false, error: 'Failed to persist verified purchase to database.' };
  }
}

export async function hasExistingPaidPurchase(userId: string, bookSlug: string): Promise<boolean> {
  const { url, serviceRoleKey, anonKey } = getSupabaseConfig();
  const key = serviceRoleKey || anonKey;
  if (!serviceRoleKey) return false;

  try {
    const res = await fetch(
      `${url}/rest/v1/book_purchases?select=id&user_id=eq.${encodeURIComponent(
        userId
      )}&book_slug=eq.${encodeURIComponent(bookSlug)}&status=eq.paid&limit=1`,
      {
        headers: buildSupabaseKeyHeaders(key)
      }
    );
    if (!res.ok) return false;
    const rows = (await res.json()) as Array<{ id?: string }>;
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

export async function handlePaystackInitialize(params: {
  authHeader: string | undefined;
  body: unknown;
  originHeader: string | undefined;
  refererHeader: string | undefined;
  hostHeader: string | undefined;
}): Promise<{ status: number; payload: Record<string, unknown> }> {
  const user = await verifySupabaseBearer(params.authHeader);
  if (!user) {
    return { status: 401, payload: { error: 'Please sign in before making a payment.' } };
  }

  const { paystackSecretKey } = getSupabaseConfig();
  if (!paystackSecretKey) {
    return {
      status: 503,
      payload: {
        error:
          'Paystack is not configured on the server yet. Add PAYSTACK_SECRET_KEY in your environment variables.'
      }
    };
  }

  const rawSlug =
    params.body && typeof params.body === 'object' && 'bookSlug' in params.body
      ? String((params.body as { bookSlug: unknown }).bookSlug || '')
      : '';
  const book = await resolveCanonicalBook(rawSlug);
  if (!book || book.status !== 'available') {
    return {
      status: 400,
      payload: { error: 'This book is not currently available for premium purchase.' }
    };
  }

  if (await hasExistingPaidPurchase(user.id, book.slug)) {
    return {
      status: 409,
      payload: { error: 'You have already unlocked all premium chapters for this book.' }
    };
  }

  const origin = buildSafeCallbackOrigin(params.originHeader, params.refererHeader, params.hostHeader);
  const reference = `LI_${book.slug.replace(/[^a-z0-9]/gi, '').slice(0, 8).toUpperCase()}_${crypto
    .randomBytes(6)
    .toString('hex')}`;
  const callbackUrl = `${origin}/books/${encodeURIComponent(book.slug)}?paystack_verify=1`;

  try {
    const paystackRes = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: user.email,
        amount: book.priceKobo,
        currency: 'NGN',
        reference,
        callback_url: callbackUrl,
        metadata: {
          user_id: user.id,
          book_slug: book.slug,
          book_title: book.title
        }
      })
    });

    const data = (await paystackRes.json()) as {
      status?: boolean;
      message?: string;
      data?: {
        authorization_url?: string;
        access_code?: string;
        reference?: string;
      };
    };

    if (!paystackRes.ok || !data?.status || !data.data?.authorization_url) {
      return {
        status: 502,
        payload: {
          error: data?.message || 'Unable to initialize Paystack checkout right now.'
        }
      };
    }

    return {
      status: 200,
      payload: {
        authorizationUrl: data.data.authorization_url,
        accessCode: data.data.access_code,
        reference: data.data.reference || reference,
        amountKobo: book.priceKobo,
        currency: 'NGN'
      }
    };
  } catch {
    return {
      status: 502,
      payload: { error: 'Could not reach Paystack right now. Please try again.' }
    };
  }
}

export async function handlePaystackVerify(params: {
  authHeader: string | undefined;
  body: unknown;
}): Promise<{ status: number; payload: Record<string, unknown> }> {
  const user = await verifySupabaseBearer(params.authHeader);
  if (!user) {
    return { status: 401, payload: { error: 'Please sign in to verify your purchase.' } };
  }

  const { paystackSecretKey } = getSupabaseConfig();
  if (!paystackSecretKey) {
    return {
      status: 503,
      payload: {
        error: 'Paystack is not configured on the server yet (missing PAYSTACK_SECRET_KEY).'
      }
    };
  }

  const bodyObj = (params.body && typeof params.body === 'object' ? params.body : {}) as {
    reference?: unknown;
    bookSlug?: unknown;
  };
  const reference = String(bodyObj.reference || '').trim();
  const requestedBookSlug = String(bodyObj.bookSlug || '').trim().toLowerCase();

  if (!/^[A-Za-z0-9_-]{6,100}$/.test(reference)) {
    return { status: 400, payload: { error: 'Invalid payment reference.' } };
  }

  try {
    const verifyRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${paystackSecretKey}`
        }
      }
    );

    const parsed = (await verifyRes.json()) as {
      status?: boolean;
      message?: string;
      data?: {
        status?: string;
        reference?: string;
        amount?: number;
        currency?: string;
        channel?: string;
        paid_at?: string;
        metadata?: {
          user_id?: string;
          book_slug?: string;
        };
      };
    };

    const tx = parsed?.data;
    if (!verifyRes.ok || !parsed?.status || !tx) {
      return {
        status: 400,
        payload: { error: parsed?.message || 'Unable to verify payment reference with Paystack.' }
      };
    }

    if (tx.status !== 'success') {
      return {
        status: 402,
        payload: { error: `Payment is not completed yet (status: ${tx.status || 'pending'}).` }
      };
    }

    const txUserId = tx.metadata?.user_id;
    const txBookSlug = String(tx.metadata?.book_slug || requestedBookSlug).toLowerCase();

    if (!txUserId || txUserId !== user.id) {
      return {
        status: 403,
        payload: { error: 'This payment reference belongs to a different reader account.' }
      };
    }

    if (requestedBookSlug && txBookSlug !== requestedBookSlug) {
      return {
        status: 403,
        payload: { error: 'Payment reference does not match the selected book.' }
      };
    }

    const book = await resolveCanonicalBook(txBookSlug);
    if (!book) {
      return { status: 400, payload: { error: 'Invalid book in payment metadata.' } };
    }

    if (
      String(tx.currency || '').toUpperCase() !== 'NGN' ||
      typeof tx.amount !== 'number' ||
      tx.amount < book.priceKobo
    ) {
      return {
        status: 400,
        payload: { error: 'Paid amount does not match the required book price.' }
      };
    }

    const persist = await recordVerifiedBookPurchase({
      userId: user.id,
      userEmail: user.email,
      bookSlug: book.slug,
      reference: tx.reference || reference,
      amountKobo: tx.amount,
      currency: 'NGN',
      channel: tx.channel || 'paystack',
      paidAt: tx.paid_at || new Date().toISOString()
    });

    if (!persist.saved) {
      return {
        status: 503,
        payload: {
          error: persist.error || 'Could not record purchase in database.'
        }
      };
    }

    return {
      status: 200,
      payload: {
        verified: true,
        bookSlug: book.slug,
        reference: tx.reference || reference,
        amountKobo: tx.amount
      }
    };
  } catch {
    return {
      status: 502,
      payload: { error: 'Network error while verifying transaction with Paystack.' }
    };
  }
}

export async function handlePaystackWebhook(params: {
  rawBody: string;
  signatureHeader: string | undefined;
}): Promise<{ status: number; payload: Record<string, unknown> }> {
  const { paystackSecretKey } = getSupabaseConfig();
  if (!paystackSecretKey) {
    return { status: 503, payload: { error: 'Paystack webhook secret not configured.' } };
  }

  const signature = (params.signatureHeader || '').trim();
  if (!signature || !/^[a-f0-9]{128}$/i.test(signature)) {
    return { status: 401, payload: { error: 'Invalid signature.' } };
  }

  const expected = crypto
    .createHmac('sha512', paystackSecretKey)
    .update(params.rawBody, 'utf8')
    .digest('hex');

  const sigBuf = Buffer.from(signature.toLowerCase(), 'hex');
  const expBuf = Buffer.from(expected.toLowerCase(), 'hex');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { status: 401, payload: { error: 'Signature verification failed.' } };
  }

  let event: {
    event?: string;
    data?: {
      status?: string;
      reference?: string;
      amount?: number;
      currency?: string;
      channel?: string;
      paid_at?: string;
      customer?: { email?: string };
      metadata?: { user_id?: string; book_slug?: string };
    };
  };

  try {
    event = JSON.parse(params.rawBody);
  } catch {
    return { status: 400, payload: { error: 'Malformed JSON body.' } };
  }

  if (event?.event === 'charge.success' && event.data?.status === 'success') {
    const userId = event.data.metadata?.user_id;
    const bookSlug = String(event.data.metadata?.book_slug || '').toLowerCase();
    const reference = event.data.reference;
    const book = await resolveCanonicalBook(bookSlug);

    if (
      userId &&
      book &&
      reference &&
      /^[A-Za-z0-9_-]{6,100}$/.test(reference) &&
      String(event.data.currency || '').toUpperCase() === 'NGN' &&
      typeof event.data.amount === 'number' &&
      event.data.amount >= book.priceKobo
    ) {
      await recordVerifiedBookPurchase({
        userId,
        userEmail: event.data.customer?.email || '',
        bookSlug: book.slug,
        reference,
        amountKobo: event.data.amount,
        currency: 'NGN',
        channel: event.data.channel || 'paystack',
        paidAt: event.data.paid_at || new Date().toISOString()
      });
    }
  }

  return { status: 200, payload: { received: true } };
}
