import { supabase } from './supabase';
import { sanitizeSupportInput, submitSupportTicket } from './support';

export type FeedbackTypeOption =
  | 'Overall App Experience'
  | 'Feature Suggestion / Improvement'
  | 'Reading Room & Books'
  | 'Community, Chats & Encryption'
  | 'Mobile App & Notifications'
  | 'Bug or Glitch Report'
  | 'Design, Colors & Layout';

export type FeedbackAreaOption =
  | 'Entire App / General'
  | 'Home / Discovery'
  | 'Library & Book Details'
  | 'Reading Room (Chapters)'
  | 'Poetry Room'
  | 'Through My Lens (Gallery)'
  | 'Community Feed & Encrypted Chats'
  | 'Mobile App Install & Phone Alerts'
  | 'Account, Profile & Themes';

export type FeedbackPriorityOption =
  | 'Speed & Smoothness'
  | 'Easier Navigation & Discovery'
  | 'Reading Experience & Controls'
  | 'Chat & Group Messaging'
  | 'Notifications & Mobile Experience'
  | 'More Books, Poems & Content'
  | 'Everything Feels Great Already';

export type FeedbackDeviceOption =
  | 'Phone Browser (Mobile Web)'
  | 'Installed Mobile App (Home Screen)'
  | 'Tablet'
  | 'Laptop or Desktop';

export type FeedbackRecommendOption =
  | 'Definitely yes'
  | 'Probably yes'
  | 'Not sure yet'
  | 'Probably not yet';

export type FeedbackStatus = 'new' | 'reviewed' | 'planned' | 'done';

export const FEEDBACK_TYPES: FeedbackTypeOption[] = [
  'Overall App Experience',
  'Feature Suggestion / Improvement',
  'Reading Room & Books',
  'Community, Chats & Encryption',
  'Mobile App & Notifications',
  'Bug or Glitch Report',
  'Design, Colors & Layout'
];

export const FEEDBACK_AREAS: FeedbackAreaOption[] = [
  'Entire App / General',
  'Home / Discovery',
  'Library & Book Details',
  'Reading Room (Chapters)',
  'Poetry Room',
  'Through My Lens (Gallery)',
  'Community Feed & Encrypted Chats',
  'Mobile App Install & Phone Alerts',
  'Account, Profile & Themes'
];

export const FEEDBACK_PRIORITIES: FeedbackPriorityOption[] = [
  'Speed & Smoothness',
  'Easier Navigation & Discovery',
  'Reading Experience & Controls',
  'Chat & Group Messaging',
  'Notifications & Mobile Experience',
  'More Books, Poems & Content',
  'Everything Feels Great Already'
];

export const FEEDBACK_DEVICES: FeedbackDeviceOption[] = [
  'Phone Browser (Mobile Web)',
  'Installed Mobile App (Home Screen)',
  'Tablet',
  'Laptop or Desktop'
];

export const FEEDBACK_RECOMMENDS: FeedbackRecommendOption[] = [
  'Definitely yes',
  'Probably yes',
  'Not sure yet',
  'Probably not yet'
];

export const RATING_LABELS: Array<{ value: number; label: string }> = [
  { value: 1, label: 'Needs work' },
  { value: 2, label: 'Fair' },
  { value: 3, label: 'Good' },
  { value: 4, label: 'Great' },
  { value: 5, label: 'Loved it' }
];

export interface AppFeedbackEntry {
  id: string;
  feedback_code: string;
  user_id: string | null;
  responder_name: string;
  responder_email: string | null;
  rating: number;
  feedback_type: FeedbackTypeOption;
  app_area: FeedbackAreaOption;
  improve_priority: FeedbackPriorityOption;
  device_used: FeedbackDeviceOption;
  would_recommend: FeedbackRecommendOption;
  comment: string;
  status: FeedbackStatus;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  storageSource?: 'supabase' | 'support_mirror' | 'local';
}

const LOCAL_FEEDBACK_KEY = 'luminous-app-feedback-v1';

function generateFeedbackCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `FB-${num}`;
}

export function detectDefaultDevice(): FeedbackDeviceOption {
  if (typeof window === 'undefined') return 'Laptop or Desktop';
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  if (isStandalone) return 'Installed Mobile App (Home Screen)';
  const ua = window.navigator.userAgent.toLowerCase();
  if (/ipad|tablet/.test(ua)) return 'Tablet';
  if (/iphone|ipod|android|mobile/.test(ua)) return 'Phone Browser (Mobile Web)';
  return 'Laptop or Desktop';
}

export function loadLocalFeedback(): AppFeedbackEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_FEEDBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AppFeedbackEntry[]) : [];
  } catch {
    return [];
  }
}

function saveLocalFeedback(entries: AppFeedbackEntry[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_FEEDBACK_KEY, JSON.stringify(entries.slice(0, 60)));
  } catch {
    // Ignore storage errors
  }
}

export async function submitAppFeedback(input: {
  userId: string | null;
  responderName: string;
  responderEmail?: string;
  rating: number;
  feedbackType: FeedbackTypeOption;
  appArea: FeedbackAreaOption;
  improvePriority: FeedbackPriorityOption;
  deviceUsed: FeedbackDeviceOption;
  wouldRecommend: FeedbackRecommendOption;
  comment: string;
}): Promise<{ entry: AppFeedbackEntry; syncedToServer: boolean }> {
  const now = new Date().toISOString();
  const code = generateFeedbackCode();
  const cleanName = sanitizeSupportInput(input.responderName, 80) || 'First-User Reader';
  const rawEmail = sanitizeSupportInput(input.responderEmail || '', 254).toLowerCase();
  const cleanEmail = rawEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : null;
  const safeRating = Math.min(5, Math.max(1, Math.round(input.rating)));
  const cleanComment = sanitizeSupportInput(input.comment, 2500);

  const localEntry: AppFeedbackEntry = {
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    feedback_code: code,
    user_id: input.userId,
    responder_name: cleanName,
    responder_email: cleanEmail,
    rating: safeRating,
    feedback_type: input.feedbackType,
    app_area: input.appArea,
    improve_priority: input.improvePriority,
    device_used: input.deviceUsed,
    would_recommend: input.wouldRecommend,
    comment: cleanComment,
    status: 'new',
    admin_note: null,
    created_at: now,
    updated_at: now,
    storageSource: 'local'
  };

  let savedEntry: AppFeedbackEntry = localEntry;
  let syncedToServer = false;

  // 1. Primary: insert into dedicated app_feedback table
  try {
    const { data, error } = await supabase
      .from('app_feedback')
      .insert({
        feedback_code: code,
        user_id: input.userId,
        responder_name: cleanName,
        responder_email: cleanEmail,
        rating: safeRating,
        feedback_type: input.feedbackType,
        app_area: input.appArea,
        improve_priority: input.improvePriority,
        device_used: input.deviceUsed,
        would_recommend: input.wouldRecommend,
        comment: cleanComment,
        status: 'new'
      })
      .select()
      .maybeSingle();

    if (!error && data) {
      savedEntry = {
        ...(data as AppFeedbackEntry),
        storageSource: 'supabase'
      };
      syncedToServer = true;
    }
  } catch {
    // Table not created yet; fall back cleanly below
  }

  // 2. Fallback for signed-in users: mirror into support_tickets if app_feedback SQL not run yet
  if (!syncedToServer && input.userId) {
    try {
      const summaryBody = [
        `Target: Super Admin`,
        `Rating: ${safeRating}/5`,
        `Type: ${input.feedbackType}`,
        `App Area: ${input.appArea}`,
        `Improve First: ${input.improvePriority}`,
        `Device: ${input.deviceUsed}`,
        `Would Recommend: ${input.wouldRecommend}`,
        '',
        cleanComment || '(No written comment added)'
      ].join('\n');

      const { syncedToServer: ticketSynced } = await submitSupportTicket({
        userId: input.userId,
        requesterName: cleanName,
        requesterEmail: cleanEmail || 'feedback@luminousink.app',
        category: 'General Inquiry',
        priority: 'standard',
        subject: `[Super Admin Feedback ${code}] ${input.feedbackType} (${safeRating}/5)`,
        message: summaryBody
      });

      if (ticketSynced) {
        savedEntry = {
          ...localEntry,
          storageSource: 'support_mirror'
        };
        syncedToServer = true;
      }
    } catch {
      // Ignore fallback mirror error
    }
  }

  const existing = loadLocalFeedback();
  saveLocalFeedback([savedEntry, ...existing.filter((e) => e.id !== savedEntry.id)]);

  // 3. Direct alert & email straight to the Super Admin account (non-blocking)
  void notifySuperAdminOfFeedback(savedEntry);

  return { entry: savedEntry, syncedToServer };
}

async function notifySuperAdminOfFeedback(entry: AppFeedbackEntry): Promise<void> {
  let inAppNotified = false;
  try {
    const res = await fetch('/api/notifications/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        feedbackCode: entry.feedback_code,
        rating: entry.rating,
        feedbackType: entry.feedback_type,
        appArea: entry.app_area,
        improvePriority: entry.improve_priority,
        deviceUsed: entry.device_used,
        wouldRecommend: entry.would_recommend,
        responderName: entry.responder_name,
        responderEmail: entry.responder_email || '',
        comment: entry.comment
      })
    });
    if (res.ok) {
      const data = (await res.json()) as { inAppNotified?: boolean };
      inAppNotified = Boolean(data.inAppNotified);
    }
  } catch {
    // Ignore API network errors and fall back to Supabase RPC
  }

  if (!inAppNotified) {
    try {
      await supabase.rpc('notify_super_admin_feedback', {
        p_feedback_code: entry.feedback_code,
        p_rating: entry.rating,
        p_feedback_type: entry.feedback_type,
        p_app_area: entry.app_area,
        p_improve_priority: entry.improve_priority,
        p_responder_name: entry.responder_name,
        p_comment: entry.comment
      });
    } catch {
      // Ignore if RPC not migrated yet
    }
  }
}

export async function fetchMyFeedback(userId: string | null): Promise<AppFeedbackEntry[]> {
  const local = loadLocalFeedback().filter((f) => !userId || !f.user_id || f.user_id === userId);
  if (!userId) return local;

  try {
    const { data, error } = await supabase
      .from('app_feedback')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error || !data) return local;

    const remote = (data as AppFeedbackEntry[]).map((e) => ({
      ...e,
      storageSource: 'supabase' as const
    }));
    const remoteCodes = new Set(remote.map((e) => e.feedback_code));
    return [...remote, ...local.filter((e) => !remoteCodes.has(e.feedback_code))].sort(
      (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
    );
  } catch {
    return local;
  }
}

export async function fetchAllFeedbackAdmin(): Promise<{
  entries: AppFeedbackEntry[];
  needsSqlSetup: boolean;
}> {
  const local = loadLocalFeedback();
  try {
    const { data, error } = await supabase
      .from('app_feedback')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150);

    if (error) {
      return { entries: local, needsSqlSetup: true };
    }

    const remote = ((data as AppFeedbackEntry[]) || []).map((e) => ({
      ...e,
      storageSource: 'supabase' as const
    }));
    const remoteCodes = new Set(remote.map((e) => e.feedback_code));
    const merged = [...remote, ...local.filter((e) => !remoteCodes.has(e.feedback_code))].sort(
      (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
    );
    return { entries: merged, needsSqlSetup: false };
  } catch {
    return { entries: local, needsSqlSetup: true };
  }
}

export async function updateFeedbackStatusAdmin(
  entry: AppFeedbackEntry,
  updates: { status?: FeedbackStatus; admin_note?: string | null }
): Promise<{ updated: AppFeedbackEntry; error: string | null }> {
  const now = new Date().toISOString();
  const nextStatus = updates.status ?? entry.status;
  const cleanNote =
    updates.admin_note !== undefined
      ? updates.admin_note
        ? sanitizeSupportInput(updates.admin_note, 1000)
        : null
      : entry.admin_note;

  const nextLocal: AppFeedbackEntry = {
    ...entry,
    status: nextStatus,
    admin_note: cleanNote,
    updated_at: now
  };

  if (entry.storageSource === 'supabase') {
    const { data, error } = await supabase
      .from('app_feedback')
      .update({
        status: nextStatus,
        admin_note: cleanNote,
        updated_at: now
      })
      .eq('id', entry.id)
      .select()
      .maybeSingle();

    if (error) return { updated: entry, error: error.message };
    if (data) {
      const serverUpdated: AppFeedbackEntry = {
        ...(data as AppFeedbackEntry),
        storageSource: 'supabase'
      };
      const localList = loadLocalFeedback();
      saveLocalFeedback(
        localList.map((item) => (item.id === entry.id ? serverUpdated : item))
      );
      return { updated: serverUpdated, error: null };
    }
  }

  const localList = loadLocalFeedback();
  const exists = localList.some((item) => item.id === entry.id);
  saveLocalFeedback(
    exists
      ? localList.map((item) => (item.id === entry.id ? nextLocal : item))
      : [nextLocal, ...localList]
  );
  return { updated: nextLocal, error: null };
}

export const FEEDBACK_SQL_SETUP = `create table if not exists public.app_feedback (
  id uuid primary key default gen_random_uuid(),
  feedback_code text not null,
  user_id uuid references auth.users(id) on delete set null,
  responder_name text not null,
  responder_email text,
  rating integer not null check (rating >= 1 and rating <= 5),
  feedback_type text not null,
  app_area text not null,
  improve_priority text not null,
  device_used text not null,
  would_recommend text not null,
  comment text not null default '',
  status text not null default 'new' check (status in ('new', 'reviewed', 'planned', 'done')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant insert on table public.app_feedback to anon, authenticated;
grant select, update on table public.app_feedback to authenticated;

alter table public.app_feedback enable row level security;

drop policy if exists "app_feedback_insert_public" on public.app_feedback;
create policy "app_feedback_insert_public" on public.app_feedback
  for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());

drop policy if exists "app_feedback_select_policy" on public.app_feedback;
create policy "app_feedback_select_policy" on public.app_feedback
  for select to authenticated
  using (user_id = auth.uid() or public.is_luminous_super_admin());

drop policy if exists "app_feedback_update_admin" on public.app_feedback;
create policy "app_feedback_update_admin" on public.app_feedback
  for update to authenticated
  using (public.is_luminous_super_admin())
  with check (public.is_luminous_super_admin());

create or replace function public.notify_super_admin_feedback(
  p_feedback_code text,
  p_rating integer,
  p_feedback_type text,
  p_app_area text,
  p_improve_priority text,
  p_responder_name text,
  p_comment text default ''
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_super_admin_id uuid;
  v_body text;
begin
  select coalesce(
    (select id from public.profiles where role = 'super_admin' or lower(coalesce(email, '')) = 'iamimohjames@gmail.com' limit 1),
    (select id from auth.users where lower(coalesce(email, '')) = 'iamimohjames@gmail.com' limit 1)
  ) into v_super_admin_id;

  if v_super_admin_id is null then
    return;
  end if;

  v_body := left(
    coalesce(nullif(trim(p_responder_name), ''), 'First-User Reader')
    || ' rated ' || least(5, greatest(1, coalesce(p_rating, 5)))::text || '/5 ('
    || coalesce(p_feedback_type, 'Feedback') || ' · ' || coalesce(p_app_area, 'App')
    || '). Priority: ' || coalesce(p_improve_priority, 'General')
    || case when coalesce(trim(p_comment), '') <> '' then ' — "' || left(trim(p_comment), 140) || '"' else '' end,
    400
  );

  insert into public.user_notifications (user_id, type, title, body, link)
  values (
    v_super_admin_id,
    'system',
    left('New App Feedback (' || least(5, greatest(1, coalesce(p_rating, 5)))::text || '/5) — ' || coalesce(p_feedback_code, 'FB'), 120),
    v_body,
    '/admin?tab=feedback'
  );
end;
$$;

revoke all on function public.notify_super_admin_feedback(text, integer, text, text, text, text, text) from public;
grant execute on function public.notify_super_admin_feedback(text, integer, text, text, text, text, text) to anon, authenticated;`;
