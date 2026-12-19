import { supabase } from './supabase';

function sanitizeSafeLink(raw?: string): string | null {
  const val = (raw || '').trim();
  if (!val) return null;
  if (val.startsWith('/') && !val.startsWith('//')) {
    return val.slice(0, 240);
  }
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    // ignore malformed URL
  }
  return null;
}

export type NotificationType = 'admin_role' | 'message' | 'order' | 'support' | 'system';

export interface UserNotification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string | null;
  read: boolean;
  created_at: string;
}

export async function fetchMyNotifications(limit = 40): Promise<UserNotification[]> {
  try {
    const { data, error } = await supabase
      .from('user_notifications')
      .select('id, user_id, type, title, body, link, read, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return data as UserNotification[];
  } catch {
    return [];
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await supabase.from('user_notifications').update({ read: true }).eq('id', id);
  } catch {
    // ignore if table not migrated yet
  }
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  try {
    await supabase
      .from('user_notifications')
      .update({ read: true })
      .eq('user_id', userId)
      .eq('read', false);
  } catch {
    // ignore if table not migrated yet
  }
}

export async function createInAppNotification(input: {
  targetUserId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const safeLink = input.link ? sanitizeSafeLink(input.link) : null;
    const { error } = await supabase.rpc('notify_user_event', {
      p_target_user_id: input.targetUserId,
      p_type: input.type,
      p_title: input.title.slice(0, 120),
      p_body: input.body.slice(0, 400),
      p_link: safeLink
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Notification unavailable.'
    };
  }
}

export async function sendEmailNotification(input: {
  accessToken?: string;
  targetUserId?: string;
  recipientEmail?: string;
  recipientName?: string;
  type: NotificationType;
  title: string;
  body: string;
  actionLabel?: string;
  actionPath?: string;
  roomId?: string;
  grantedPermissions?: string[];
}): Promise<{ sent: boolean; configured: boolean; message?: string }> {
  if (!input.accessToken) {
    return { sent: false, configured: false, message: 'Sign-in session required.' };
  }
  try {
    const res = await fetch('/api/notifications/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${input.accessToken}`
      },
      body: JSON.stringify({
        targetUserId: input.targetUserId,
        recipientEmail: input.recipientEmail,
        recipientName: input.recipientName,
        type: input.type,
        title: input.title,
        body: input.body,
        actionLabel: input.actionLabel,
        actionPath: input.actionPath,
        roomId: input.roomId,
        grantedPermissions: input.grantedPermissions
      })
    });
    if (!res.ok && res.headers.get('content-type')?.includes('application/json') !== true) {
      return {
        sent: false,
        configured: false,
        message: `Email endpoint returned HTTP ${res.status}.`
      };
    }
    const data = (await res.json()) as {
      sent?: boolean;
      configured?: boolean;
      message?: string;
      error?: string;
    };
    return {
      sent: Boolean(data.sent),
      configured: Boolean(data.configured),
      message: data.message || data.error || (!res.ok ? `HTTP ${res.status}` : undefined)
    };
  } catch (err) {
    return {
      sent: false,
      configured: false,
      message:
        err instanceof Error
          ? `Email dispatch error: ${err.message}`
          : 'Email dispatch service unreachable.'
    };
  }
}

export interface EmailProviderStatus {
  configured: boolean;
  provider: string;
  gmailUserValid?: boolean;
  gmailPassLength?: number;
  emailFromSet?: boolean;
  emailFromMatchesGmail?: boolean;
  supabaseServiceRoleConfigured?: boolean;
}

export async function fetchEmailProviderStatus(): Promise<EmailProviderStatus | null> {
  try {
    const res = await fetch('/api/notifications/status');
    if (!res.ok) return null;
    return (await res.json()) as EmailProviderStatus;
  } catch {
    return null;
  }
}

export async function sendTestEmailNotification(
  accessToken?: string
): Promise<{ sent: boolean; configured: boolean; message?: string }> {
  if (!accessToken) {
    return { sent: false, configured: false, message: 'Sign-in session required. Please sign in again.' };
  }
  try {
    const res = await fetch('/api/notifications/test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      }
    });
    if (!res.ok && res.headers.get('content-type')?.includes('application/json') !== true) {
      return {
        sent: false,
        configured: false,
        message: `Test email endpoint returned HTTP ${res.status}.`
      };
    }
    const data = (await res.json()) as {
      sent?: boolean;
      configured?: boolean;
      message?: string;
      error?: string;
    };
    return {
      sent: Boolean(data.sent),
      configured: Boolean(data.configured),
      message: data.message || data.error || (!res.ok ? `HTTP ${res.status}` : undefined)
    };
  } catch (err) {
    return {
      sent: false,
      configured: false,
      message: err instanceof Error ? err.message : 'Email diagnostic endpoint unreachable.'
    };
  }
}

export const NOTIFICATIONS_SQL_SETUP = `create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('admin_role', 'message', 'order', 'support', 'system')),
  title text not null,
  body text not null,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_notifications_user_created
  on public.user_notifications (user_id, created_at desc);

grant select, update, delete on table public.user_notifications to authenticated;

alter table public.user_notifications enable row level security;

drop policy if exists "user_notifications_select_owner" on public.user_notifications;
create policy "user_notifications_select_owner" on public.user_notifications
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "user_notifications_update_owner" on public.user_notifications;
create policy "user_notifications_update_owner" on public.user_notifications
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "user_notifications_delete_owner" on public.user_notifications;
create policy "user_notifications_delete_owner" on public.user_notifications
  for delete to authenticated
  using (user_id = auth.uid());

create or replace function public.notify_user_event(
  p_target_user_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_link text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_allowed boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_type not in ('admin_role', 'message', 'order', 'support', 'system') then
    raise exception 'Invalid notification type';
  end if;

  if p_type = 'admin_role' then
    v_allowed := public.is_luminous_super_admin();
  elsif p_type in ('order', 'support', 'system') then
    v_allowed := public.is_luminous_admin() or p_target_user_id = auth.uid();
  elsif p_type = 'message' then
    -- Allow notifying another member only if both users share a room
    v_allowed := exists (
      select 1
      from public.community_room_members m1
      join public.community_room_members m2 on m1.room_id = m2.room_id
      where m1.user_id = auth.uid()
        and m2.user_id = p_target_user_id
    );
  end if;

  if not v_allowed then
    raise exception 'Not authorized to send this notification';
  end if;

  insert into public.user_notifications (user_id, type, title, body, link)
  values (
    p_target_user_id,
    p_type,
    left(coalesce(p_title, 'Notification'), 120),
    left(coalesce(p_body, ''), 400),
    left(p_link, 240)
  );
end;
$$;

revoke all on function public.notify_user_event(uuid, text, text, text, text) from public;
grant execute on function public.notify_user_event(uuid, text, text, text, text) to authenticated;

do $$ begin alter publication supabase_realtime add table public.user_notifications; exception when duplicate_object then null; end $$;`;
