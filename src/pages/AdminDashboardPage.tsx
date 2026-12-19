import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  Feather,
  Layers,
  LifeBuoy,
  Lock,
  Mail,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Send,
  Shield,
  SlidersHorizontal,
  Star,
  Users
} from 'lucide-react';
import { BOOKS, PHOTO_ALBUMS, POEMS, getBookBySlug } from '../data/catalog';
import { supabase, type RemoteChapterRow } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { SelectMenu } from '../components/SelectMenu';
import { AuthorStudio, type StudioRemoteBookRow } from '../components/AuthorStudio';
import { PoetryStudio } from '../components/PoetryStudio';
import { LensStudio } from '../components/LensStudio';
import {
  NOTIFICATIONS_SQL_SETUP,
  createInAppNotification,
  fetchEmailProviderStatus,
  sendEmailNotification,
  sendTestEmailNotification,
  type EmailProviderStatus
} from '../lib/notifications';
import { POETRY_SQL_SETUP } from '../lib/poetry';
import { LENS_SQL_SETUP } from '../lib/lens';
import {
  ADMIN_PERMISSION_META,
  ADMIN_PERMISSION_PRESETS,
  ASSIGNABLE_APP_ROLES,
  FULL_ADMIN_PERMISSIONS,
  APP_ROLE_META,
  countGrantedPermissions,
  getAppRoleMeta,
  resolveAppRole,
  sanitizeAdminPermissions,
  type AdminPermissionKey,
  type AdminPermissions,
  type AppRoleKey
} from '../lib/permissions';
import {
  PAYSTACK_SQL_SETUP,
  formatNairaFromKobo,
  type BookPurchaseRow
} from '../lib/payments';
import {
  SUPPORT_SQL_SETUP,
  fetchAllSupportTicketsAdmin,
  updateSupportTicketAdmin,
  type SupportStatus,
  type SupportTicket
} from '../lib/support';
import {
  FEEDBACK_SQL_SETUP,
  fetchAllFeedbackAdmin,
  updateFeedbackStatusAdmin,
  type AppFeedbackEntry,
  type FeedbackStatus
} from '../lib/feedback';

interface ReaderProfileRow {
  id: string;
  display_name?: string | null;
  email?: string | null;
  role?: string | null;
  admin_permissions?: unknown;
  created_at?: string | null;
}

type AdminTab = 'overview' | 'author' | 'poetry' | 'lens' | 'readers' | 'support' | 'feedback';

const DEFAULT_ADMIN_PERMISSIONS_JSON = JSON.stringify(FULL_ADMIN_PERMISSIONS);

const SUPABASE_PERMISSIONS_SQL = `-- Run this in Supabase Dashboard -> SQL Editor
grant usage on schema public to anon, authenticated, supabase_auth_admin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  email text,
  role text not null default 'reader',
  admin_permissions jsonb not null default '${DEFAULT_ADMIN_PERMISSIONS_JSON}'::jsonb,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table if exists public.profiles add column if not exists display_name text;
alter table if exists public.profiles add column if not exists email text;
alter table if exists public.profiles add column if not exists role text default 'reader';
alter table if exists public.profiles add column if not exists admin_permissions jsonb default '${DEFAULT_ADMIN_PERMISSIONS_JSON}'::jsonb;
alter table if exists public.profiles add column if not exists avatar_url text;
alter table if exists public.profiles add column if not exists created_at timestamptz default now();
alter table if exists public.profiles add column if not exists updated_at timestamptz default now();

do $$
declare
  col text;
  trig record;
begin
  foreach col in array array['email', 'username', 'full_name', 'name', 'display_name', 'avatar_url', 'bio']
  loop
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = col
    ) then
      execute format('alter table public.profiles alter column %I drop not null', col);
    end if;
  end loop;

  for trig in
    select t.tgname
    from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    join pg_namespace n on n.oid = p.pronamespace
    where t.tgrelid = 'auth.users'::regclass
      and not t.tgisinternal
      and n.nspname = 'public'
  loop
    execute format('drop trigger if exists %I on auth.users', trig.tgname);
  end loop;
end $$;

grant all on table public.profiles to supabase_auth_admin;

update public.profiles p
set email = u.email,
    role = case
      when lower(coalesce(u.email, '')) = 'iamimohjames@gmail.com' and u.email_confirmed_at is not null then 'super_admin'
      else coalesce(nullif(p.role, ''), 'reader')
    end,
    admin_permissions = coalesce(p.admin_permissions, '${DEFAULT_ADMIN_PERMISSIONS_JSON}'::jsonb)
from auth.users u
where u.id = p.id;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_display_name text;
  v_avatar_url text;
  v_initial_role text;
begin
  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Reader'
  );
  v_display_name := left(regexp_replace(v_display_name, E'[\\r\\n\\t]+', ' ', 'g'), 60);

  v_avatar_url := coalesce(
    nullif(trim(new.raw_user_meta_data->>'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data->>'picture'), '')
  );
  if v_avatar_url is not null and v_avatar_url !~* '^https://' then
    v_avatar_url := null;
  end if;

  v_initial_role := case
    when lower(coalesce(new.email, '')) = 'iamimohjames@gmail.com' and new.email_confirmed_at is not null then 'super_admin'
    else 'reader'
  end;

  insert into public.profiles (id, email, display_name, role, avatar_url)
  values (new.id, new.email, v_display_name, v_initial_role, v_avatar_url)
  on conflict (id) do update
    set email = coalesce(nullif(public.profiles.email, ''), excluded.email),
        display_name = coalesce(nullif(public.profiles.display_name, ''), excluded.display_name),
        avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url);

  return new;
exception
  when others then
    raise warning 'handle_new_user warning for %: %', new.id, sqlerrm;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

grant select on table public.books to anon;
grant select, insert, update, delete on table
  public.books,
  public.chapters,
  public.profiles,
  public.saved_books,
  public.reading_progress,
  public.bookmarks
to authenticated;
grant usage, select on all sequences in schema public to authenticated;

create or replace function public.is_luminous_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    exists (
      select 1
      from auth.users u
      where u.id = auth.uid()
        and lower(coalesce(u.email, '')) = 'iamimohjames@gmail.com'
        and u.email_confirmed_at is not null
    )
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'super_admin'
    );
$$;

revoke all on function public.is_luminous_super_admin() from public;
grant execute on function public.is_luminous_super_admin() to anon, authenticated;

create or replace function public.is_luminous_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    public.is_luminous_super_admin()
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role in ('admin', 'super_admin')
    );
$$;

revoke all on function public.is_luminous_admin() from public;
grant execute on function public.is_luminous_admin() to anon, authenticated;

create or replace function public.has_admin_permission(perm_key text)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    public.is_luminous_super_admin()
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'admin'
        and coalesce((p.admin_permissions->>perm_key)::boolean, true) = true
    );
$$;

revoke all on function public.has_admin_permission(text) from public;
grant execute on function public.has_admin_permission(text) to anon, authenticated;

drop function if exists public.assign_user_role(uuid, text);
create or replace function public.assign_user_role(
  target_user_id uuid,
  new_role text,
  new_permissions jsonb default null
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_target_email text;
  v_target_role text;
  v_perms jsonb;
begin
  if not public.is_luminous_super_admin() then
    raise exception 'Only the Super Admin can assign or restrict admin roles.';
  end if;

  if new_role not in ('reader', 'admin') then
    raise exception 'Role must be reader or admin.';
  end if;

  select lower(coalesce(u.email, '')), p.role
  into v_target_email, v_target_role
  from auth.users u
  left join public.profiles p on p.id = u.id
  where u.id = target_user_id;

  if not found then
    raise exception 'User account not found.';
  end if;

  if v_target_email = 'iamimohjames@gmail.com' or v_target_role = 'super_admin' then
    raise exception 'Super Admin role cannot be modified.';
  end if;

  v_perms := case
    when new_role = 'reader' then '{"app_role":"subscriber","manage_books":false,"manage_chapters":false,"manage_poetry":false,"manage_lens":false,"manage_community":false,"manage_support":false,"view_readers":false}'::jsonb
    when new_permissions is not null and jsonb_typeof(new_permissions) = 'object' then jsonb_build_object(
      'app_role', coalesce(nullif(new_permissions->>'app_role', ''), 'administrator'),
      'manage_books', coalesce((new_permissions->>'manage_books')::boolean, false),
      'manage_chapters', coalesce((new_permissions->>'manage_chapters')::boolean, false),
      'manage_poetry', coalesce((new_permissions->>'manage_poetry')::boolean, false),
      'manage_lens', coalesce((new_permissions->>'manage_lens')::boolean, false),
      'manage_community', coalesce((new_permissions->>'manage_community')::boolean, false),
      'manage_support', coalesce((new_permissions->>'manage_support')::boolean, false),
      'view_readers', coalesce((new_permissions->>'view_readers')::boolean, false)
    )
    else '${DEFAULT_ADMIN_PERMISSIONS_JSON}'::jsonb
  end;

  insert into public.profiles (id, email, display_name, role, admin_permissions, updated_at)
  values (
    target_user_id,
    v_target_email,
    coalesce(nullif(split_part(v_target_email, '@', 1), ''), 'Reader'),
    new_role,
    v_perms,
    now()
  )
  on conflict (id) do update
    set role = new_role,
        admin_permissions = v_perms,
        updated_at = now();
end;
$$;

revoke all on function public.assign_user_role(uuid, text, jsonb) from public;
grant execute on function public.assign_user_role(uuid, text, jsonb) to authenticated;

${PAYSTACK_SQL_SETUP}

alter table public.books enable row level security;
drop policy if exists "books_select_policy" on public.books;
create policy "books_select_policy" on public.books
  for select using (publication_status = 'published' or public.is_luminous_admin());
drop policy if exists "books_admin_write_policy" on public.books;
create policy "books_admin_write_policy" on public.books
  for all to authenticated
  using (public.has_admin_permission('manage_books'))
  with check (public.has_admin_permission('manage_books'));

alter table public.chapters enable row level security;
drop policy if exists "chapters_select_policy" on public.chapters;
create policy "chapters_select_policy" on public.chapters
  for select to authenticated
  using (
    (
      publication_status = 'published_public'
      and (
        access_level = 'free'
        or exists (
          select 1
          from public.books b
          join public.book_purchases bp on bp.book_slug = b.slug
          where b.id = chapters.book_id
            and bp.user_id = auth.uid()
            and bp.status = 'paid'
        )
      )
    )
    or public.is_luminous_admin()
  );
drop policy if exists "chapters_admin_write_policy" on public.chapters;
create policy "chapters_admin_write_policy" on public.chapters
  for all to authenticated
  using (public.has_admin_permission('manage_chapters'))
  with check (public.has_admin_permission('manage_chapters'));

alter table public.profiles enable row level security;
drop policy if exists "profiles_select_policy" on public.profiles;
create policy "profiles_select_policy" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.has_admin_permission('view_readers'));
drop policy if exists "profiles_insert_policy" on public.profiles;
create policy "profiles_insert_policy" on public.profiles
  for insert to authenticated
  with check (
    (id = auth.uid() and coalesce(role, 'reader') = 'reader')
    or public.is_luminous_super_admin()
  );
drop policy if exists "profiles_update_policy" on public.profiles;
create policy "profiles_update_policy" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_luminous_super_admin())
  with check (
    (
      id = auth.uid()
      and coalesce(role, 'reader') = coalesce(
        (select p.role from public.profiles p where p.id = auth.uid()),
        'reader'
      )
      and admin_permissions is not distinct from (
        select p.admin_permissions from public.profiles p where p.id = auth.uid()
      )
    )
    or (public.is_luminous_super_admin() and role in ('reader', 'admin'))
  );

alter table public.saved_books enable row level security;
drop policy if exists "saved_books_owner_policy" on public.saved_books;
create policy "saved_books_owner_policy" on public.saved_books
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

alter table public.reading_progress enable row level security;
drop policy if exists "reading_progress_owner_policy" on public.reading_progress;
create policy "reading_progress_owner_policy" on public.reading_progress
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

alter table public.bookmarks enable row level security;
drop policy if exists "bookmarks_owner_policy" on public.bookmarks;
create policy "bookmarks_owner_policy" on public.bookmarks
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

${SUPPORT_SQL_SETUP}

drop policy if exists "support_tickets_admin_select_policy" on public.support_tickets;
create policy "support_tickets_admin_select_policy" on public.support_tickets
  for select to authenticated
  using (user_id = auth.uid() or public.has_admin_permission('manage_support'));
drop policy if exists "support_tickets_admin_update_policy" on public.support_tickets;
create policy "support_tickets_admin_update_policy" on public.support_tickets
  for update to authenticated
  using (public.has_admin_permission('manage_support'))
  with check (public.has_admin_permission('manage_support'));

${NOTIFICATIONS_SQL_SETUP}

${POETRY_SQL_SETUP}

${LENS_SQL_SETUP}

${FEEDBACK_SQL_SETUP}

notify pgrst, 'reload schema';`;

export function AdminDashboardPage() {
  const {
    user,
    session,
    isAdmin,
    isSuperAdmin,
    adminPermissions,
    hasPermission,
    loading: authLoading
  } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTabParam = searchParams.get('tab');
  const activeTab: AdminTab =
    requestedTabParam &&
    ['overview', 'author', 'poetry', 'lens', 'readers', 'support', 'feedback'].includes(
      requestedTabParam
    )
      ? (requestedTabParam as AdminTab)
      : 'overview';
  const [remoteBooks, setRemoteBooks] = useState<StudioRemoteBookRow[]>([]);
  const [remoteChapters, setRemoteChapters] = useState<RemoteChapterRow[]>([]);
  const [profiles, setProfiles] = useState<ReaderProfileRow[]>([]);
  const [purchases, setPurchases] = useState<BookPurchaseRow[]>([]);
  const [paystackNeedsSql, setPaystackNeedsSql] = useState(false);
  const [paystackStatus, setPaystackStatus] = useState<{
    paystackConfigured: boolean;
    supabaseServiceRoleConfigured: boolean;
    ready: boolean;
  } | null>(null);
  const [readerSearch, setReaderSearch] = useState('');
  const [busyRoleUserId, setBusyRoleUserId] = useState<string | null>(null);
  const [roleFeedbackByUser, setRoleFeedbackByUser] = useState<
    Record<string, { text: string; isError: boolean }>
  >({});
  const [expandedPermsUserId, setExpandedPermsUserId] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<EmailProviderStatus | null>(null);
  const [testingEmail, setTestingEmail] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);

  const [dataLoading, setDataLoading] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ text: string; isError: boolean } | null>(null);
  const [sqlCopied, setSqlCopied] = useState(false);

  // Customer service ticket management state
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [supportNeedsSql, setSupportNeedsSql] = useState(false);
  const [ticketFilter, setTicketFilter] = useState<'all' | SupportStatus>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);

  // Super Admin first-user feedback management state
  const [feedbackEntries, setFeedbackEntries] = useState<AppFeedbackEntry[]>([]);
  const [feedbackNeedsSql, setFeedbackNeedsSql] = useState(false);
  const [feedbackFilter, setFeedbackFilter] = useState<'all' | FeedbackStatus>('all');
  const [feedbackNoteDrafts, setFeedbackNoteDrafts] = useState<Record<string, string>>({});
  const [busyFeedbackId, setBusyFeedbackId] = useState<string | null>(null);
  const [feedbackLinkCopied, setFeedbackLinkCopied] = useState(false);

  const canManageBooks = hasPermission('manage_books');
  const canManageChapters = hasPermission('manage_chapters');
  const canManagePoetry = hasPermission('manage_poetry');
  const canManageLens = hasPermission('manage_lens');
  const canManageSupport = hasPermission('manage_support');
  const canViewReaders = isSuperAdmin || hasPermission('view_readers');
  const grantedCount = isSuperAdmin
    ? ADMIN_PERMISSION_META.length
    : countGrantedPermissions(adminPermissions);

  const loadAdminData = useCallback(async () => {
    if (!user || !isAdmin) return;
    setDataLoading(true);
    setStatusBanner(null);

    const [booksWithPriceRes, chaptersRes, profilesWithPermsRes, purchasesRes, ticketsRes, feedbackRes] =
      await Promise.all([
        supabase
          .from('books')
          .select('id, slug, title, publication_status, price_kobo')
          .order('title'),
        supabase
          .from('chapters')
          .select('id, chapter_number, slug, title, content, access_level, publication_status, book_id')
          .order('chapter_number', { ascending: true }),
        supabase
          .from('profiles')
          .select('id, display_name, email, role, admin_permissions, created_at')
          .limit(150),
        supabase
          .from('book_purchases')
          .select('id, user_id, user_email, book_slug, paystack_reference, amount_kobo, currency, status, paid_at, created_at')
          .order('paid_at', { ascending: false })
          .limit(50),
        canManageSupport
          ? fetchAllSupportTicketsAdmin()
          : Promise.resolve({ tickets: [] as SupportTicket[], needsSqlSetup: false }),
        isSuperAdmin
          ? fetchAllFeedbackAdmin()
          : Promise.resolve({ entries: [] as AppFeedbackEntry[], needsSqlSetup: false })
      ]);

    let finalBooksRes: { data: StudioRemoteBookRow[] | null; error: { message: string } | null } = {
      data: (booksWithPriceRes.data as StudioRemoteBookRow[] | null) || null,
      error: booksWithPriceRes.error
    };
    if (booksWithPriceRes.error && booksWithPriceRes.error.message.includes('price_kobo')) {
      const fallbackBooks = await supabase
        .from('books')
        .select('id, slug, title, publication_status')
        .order('title');
      finalBooksRes = {
        data: (fallbackBooks.data as StudioRemoteBookRow[] | null) || null,
        error: fallbackBooks.error
      };
    }

    let finalProfilesRes: { data: ReaderProfileRow[] | null; error: { message: string } | null } = {
      data: (profilesWithPermsRes.data as ReaderProfileRow[] | null) || null,
      error: profilesWithPermsRes.error
    };
    if (
      profilesWithPermsRes.error &&
      (profilesWithPermsRes.error.message.includes('admin_permissions') ||
        profilesWithPermsRes.error.message.includes('email'))
    ) {
      const fallbackProfiles = await supabase
        .from('profiles')
        .select('id, display_name, role, created_at')
        .limit(150);
      finalProfilesRes = {
        data: (fallbackProfiles.data as ReaderProfileRow[] | null) || null,
        error: fallbackProfiles.error
      };
    }

    const errors: string[] = [];
    if (finalBooksRes.error) errors.push(`Books: ${finalBooksRes.error.message}`);
    if (chaptersRes.error) errors.push(`Chapters: ${chaptersRes.error.message}`);
    if (finalProfilesRes.error && canViewReaders) {
      errors.push(`Readers: ${finalProfilesRes.error.message}`);
    }

    setRemoteBooks(finalBooksRes.data || []);
    setRemoteChapters((chaptersRes.data as RemoteChapterRow[] | null) || []);
    setProfiles(finalProfilesRes.data || []);
    setSupportTickets(ticketsRes.tickets);
    setSupportNeedsSql(ticketsRes.needsSqlSetup);
    setFeedbackEntries(feedbackRes.entries);
    setFeedbackNeedsSql(feedbackRes.needsSqlSetup);

    if (purchasesRes.error) {
      setPurchases([]);
      setPaystackNeedsSql(true);
    } else {
      setPurchases((purchasesRes.data as BookPurchaseRow[] | null) || []);
      setPaystackNeedsSql(false);
    }

    fetch('/api/paystack/status')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          status: {
            paystackConfigured?: boolean;
            supabaseServiceRoleConfigured?: boolean;
            ready?: boolean;
          } | null
        ) => {
          if (status) {
            setPaystackStatus({
              paystackConfigured: Boolean(status.paystackConfigured),
              supabaseServiceRoleConfigured: Boolean(status.supabaseServiceRoleConfigured),
              ready: Boolean(status.ready)
            });
          }
        }
      )
      .catch(() => {
        // ignore if server endpoint unreachable
      });

    fetchEmailProviderStatus()
      .then((status) => {
        if (status) setEmailStatus(status);
      })
      .catch(() => {
        // ignore if server endpoint unreachable
      });

    if (errors.length > 0) {
      setStatusBanner({ text: errors.join(' · '), isError: true });
    }
    setDataLoading(false);
  }, [canManageSupport, canViewReaders, isAdmin, isSuperAdmin, user]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    const run = async () => {
      await loadAdminData();
    };
    void run();
  }, [isAdmin, loadAdminData, user]);

  const staticChaptersCount = useMemo(
    () => BOOKS.reduce((sum, b) => sum + b.chapters.length, 0),
    []
  );

  const filteredProfiles = useMemo(() => {
    const q = readerSearch.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        (p.display_name || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
    );
  }, [profiles, readerSearch]);

  async function handleAssignUserRoleAndPermissions(
    profile: ReaderProfileRow,
    nextRole: 'reader' | 'admin',
    nextPermissions: AdminPermissions
  ) {
    if (!isSuperAdmin) return;
    setBusyRoleUserId(profile.id);
    setStatusBanner(null);
    setRoleFeedbackByUser((prev) => ({
      ...prev,
      [profile.id]: { text: 'Saving role & sending notification email…', isError: false }
    }));

    const { error: rpcErr } = await supabase.rpc('assign_user_role', {
      target_user_id: profile.id,
      new_role: nextRole,
      new_permissions: nextPermissions
    });

    if (!rpcErr) {
      setProfiles((prev) =>
        prev.map((row) =>
          row.id === profile.id
            ? { ...row, role: nextRole, admin_permissions: nextPermissions }
            : row
        )
      );
      if (nextRole === 'admin') {
        setExpandedPermsUserId(profile.id);
      }
      const allowed = countGrantedPermissions(nextPermissions);
      const grantedLabels = ADMIN_PERMISSION_META.filter((m) => nextPermissions[m.key]).map(
        (m) => m.label
      );
      const assignedAppRoleKey = resolveAppRole(nextRole, nextPermissions, profile.email);
      const assignedAppRole = getAppRoleMeta(assignedAppRoleKey);
      const targetName = profile.display_name || profile.email || 'User';
      const notifTitle =
        nextRole === 'admin'
          ? `Role assigned: ${assignedAppRole.label}`
          : 'Role updated to Subscriber';
      const notifBody =
        nextRole === 'admin'
          ? `The Super Admin assigned you the ${assignedAppRole.label} role (${allowed}/${ADMIN_PERMISSION_META.length} capabilities active). ${assignedAppRole.summary}`
          : 'Your account has been set to Subscriber (standard Reader access) on Luminous Ink.';

      const { data: freshSession } = await supabase.auth.getSession();
      const accessToken = freshSession?.session?.access_token || session?.access_token;

      const [inAppRes, emailRes] = await Promise.all([
        createInAppNotification({
          targetUserId: profile.id,
          type: 'admin_role',
          title: notifTitle,
          body: notifBody,
          link: nextRole === 'admin' ? '/admin' : '/account'
        }),
        sendEmailNotification({
          accessToken,
          targetUserId: profile.id,
          recipientEmail: profile.email || undefined,
          recipientName: targetName,
          type: 'admin_role',
          title: notifTitle,
          body: notifBody,
          actionLabel: nextRole === 'admin' ? 'Open Admin Dashboard' : 'Open Account',
          actionPath: nextRole === 'admin' ? '/admin' : '/account',
          grantedPermissions: nextRole === 'admin' ? grantedLabels : undefined
        })
      ]);

      const inAppNote = inAppRes.ok ? 'In-app alert sent' : `In-app alert failed (${inAppRes.error || 'run SQL setup'})`;
      const emailNote = emailRes.sent
        ? 'Email sent.'
        : emailRes.configured
          ? `Email failed: ${emailRes.message || 'unknown SMTP error'}`
          : `Email not sent: ${emailRes.message || 'set GMAIL_USER & GMAIL_APP_PASSWORD on server.'}`;

      const fullText =
        (nextRole === 'admin'
          ? `Assigned ${targetName} as ${assignedAppRole.label} (${allowed}/${ADMIN_PERMISSION_META.length} caps). `
          : `Updated ${targetName} to Subscriber. `) + `${inAppNote} · ${emailNote}`;

      setRoleFeedbackByUser((prev) => ({
        ...prev,
        [profile.id]: { text: fullText, isError: !emailRes.sent }
      }));
      setStatusBanner({
        text: fullText,
        isError: !emailRes.sent
      });
      setBusyRoleUserId(null);
      return;
    }

    if (
      rpcErr.message.toLowerCase().includes('assign_user_role') ||
      rpcErr.message.toLowerCase().includes('could not find the function')
    ) {
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ role: nextRole, updated_at: new Date().toISOString() })
        .eq('id', profile.id);

      if (updateErr) {
        const msg = `${updateErr.message} Copy & run the updated SQL Fix below in Supabase SQL Editor first.`;
        setRoleFeedbackByUser((prev) => ({
          ...prev,
          [profile.id]: { text: msg, isError: true }
        }));
        setStatusBanner({ text: msg, isError: true });
      } else {
        const msg = `Role updated to ${nextRole}. Run the updated SQL block below to persist fine-grained activity restrictions in Supabase.`;
        setProfiles((prev) =>
          prev.map((row) =>
            row.id === profile.id
              ? { ...row, role: nextRole, admin_permissions: nextPermissions }
              : row
          )
        );
        setRoleFeedbackByUser((prev) => ({
          ...prev,
          [profile.id]: { text: msg, isError: false }
        }));
        setStatusBanner({ text: msg, isError: false });
      }
    } else {
      setRoleFeedbackByUser((prev) => ({
        ...prev,
        [profile.id]: { text: rpcErr.message, isError: true }
      }));
      setStatusBanner({ text: rpcErr.message, isError: true });
    }

    setBusyRoleUserId(null);
  }

  async function handleRunEmailTest() {
    if (!isSuperAdmin || testingEmail) return;
    setTestingEmail(true);
    setTestEmailResult({ text: 'Testing SMTP connection & sending test email…', isError: false });
    const { data: freshSession } = await supabase.auth.getSession();
    const accessToken = freshSession?.session?.access_token || session?.access_token;
    const res = await sendTestEmailNotification(accessToken);
    setTestEmailResult({
      text:
        res.message ||
        (res.sent ? 'Test email sent successfully.' : 'Test email failed. Check server env variables.'),
      isError: !res.sent
    });
    setTestingEmail(false);
  }

  async function handleTogglePermission(
    profile: ReaderProfileRow,
    key: AdminPermissionKey
  ) {
    const current = sanitizeAdminPermissions(profile.admin_permissions);
    const updated: AdminPermissions = {
      ...current,
      [key]: !current[key]
    };
    await handleAssignUserRoleAndPermissions(profile, 'admin', updated);
  }

  const availableTabs = useMemo(
    () =>
      [
        { id: 'overview' as const, label: 'Overview', icon: Layers, allowed: true },
        {
          id: 'author' as const,
          label: 'Author Studio',
          icon: Feather,
          allowed: canManageChapters || canManageBooks
        },
        { id: 'poetry' as const, label: 'Poetry Room', icon: BookOpen, allowed: canManagePoetry },
        { id: 'lens' as const, label: 'Through My Lens', icon: Camera, allowed: canManageLens },
        { id: 'readers' as const, label: 'Readers & Access', icon: Users, allowed: canViewReaders },
        { id: 'support' as const, label: 'Customer Service', icon: LifeBuoy, allowed: canManageSupport },
        { id: 'feedback' as const, label: 'App Feedback', icon: MessageSquarePlus, allowed: isSuperAdmin }
      ].filter((t) => t.allowed),
    [
      canManageBooks,
      canManageChapters,
      canManageLens,
      canManagePoetry,
      canManageSupport,
      canViewReaders,
      isSuperAdmin
    ]
  );

  const feedbackSummary = useMemo(() => {
    const total = feedbackEntries.length;
    if (total === 0) {
      return {
        total: 0,
        avgRating: '0.0',
        recommendRate: '0%',
        topPriority: '—'
      };
    }
    const avg = (
      feedbackEntries.reduce((sum, item) => sum + item.rating, 0) / total
    ).toFixed(1);
    const positiveRec = feedbackEntries.filter(
      (item) => item.would_recommend === 'Definitely yes' || item.would_recommend === 'Probably yes'
    ).length;
    const counts = new Map<string, number>();
    for (const item of feedbackEntries) {
      counts.set(item.improve_priority, (counts.get(item.improve_priority) || 0) + 1);
    }
    const topPriority =
      [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
    return {
      total,
      avgRating: avg,
      recommendRate: `${Math.round((positiveRec / total) * 100)}%`,
      topPriority
    };
  }, [feedbackEntries]);

  const effectiveTab: AdminTab = availableTabs.some((t) => t.id === activeTab)
    ? activeTab
    : 'overview';

  if (authLoading) {
    return (
      <div className="max-w-[900px] mx-auto px-5 sm:px-8 py-16">
        <div className="rounded-xl bg-li-surface shadow-xs p-10 text-center text-sm text-[#6f6a62] dark:text-white/60">
          Verifying administrator access…
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-14 sm:py-20">
        <div className="animate-enter rounded-xl bg-li-surface p-8 sm:p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center mx-auto mb-5">
            <Lock className="w-5 h-5" />
          </div>
          <p className="text-xs font-medium text-[#6f6a62] dark:text-white/55">
            Administration
          </p>
          <h1 className="mt-2 font-serif text-3xl sm:text-5xl font-medium text-[#111111] dark:text-white">
            Website Admin Access Restricted
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#5c564e] dark:text-white/65 max-w-md mx-auto">
            {user
              ? 'This workspace is reserved for website administrators. Return to your User Dashboard to manage your reading shelf and bookmarks.'
              : 'Please sign in with an administrator account to access the Website Admin Dashboard.'}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/account"
              className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all active:scale-95"
            >
              <span>{user ? 'Open User Dashboard' : 'Sign In'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/"
              className="rounded-full px-5 py-3 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-all"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-7 sm:py-10 space-y-4">
      {/* Header */}
      <header className="animate-enter flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#6f6a62] dark:text-white/55">
            {isSuperAdmin ? <Crown className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
            <span>{isSuperAdmin ? 'Super Admin Control Center' : 'Admin Studio'}</span>
          </div>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-medium text-[#111111] dark:text-white">
            {isSuperAdmin ? 'Super Admin Control Center' : 'Website Admin Dashboard'}
          </h1>
          <p className="mt-1.5 text-sm text-[#5c564e] dark:text-white/65">
            {isSuperAdmin
              ? 'Book Author Studio, Poetry Room, Through My Lens, Paystack unlocks, and granular admin activity restrictions.'
              : `Active access: ${grantedCount} of ${ADMIN_PERMISSION_META.length} studio permissions granted by the Super Admin.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadAdminData()}
            disabled={dataLoading}
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            to="/author"
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-all"
          >
            <Feather className="w-3.5 h-3.5 text-li-accent-strong" />
            <span>Author Page</span>
          </Link>
          <Link
            to="/account"
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all"
          >
            <span>User Dashboard</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {statusBanner && (
        <div
          role="status"
          className={`rounded-lg px-4 py-3 text-xs font-medium ${
            statusBanner.isError
              ? 'bg-red-500/10 text-[#9b3d35] dark:text-[#f0c1b9]'
              : 'bg-li-surface shadow-xs text-li-accent-strong'
          }`}
        >
          {statusBanner.text}
        </div>
      )}

      {!isSuperAdmin && grantedCount === 0 && (
        <div className="rounded-xl bg-li-surface shadow-xs p-8 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-li-accent/15 text-li-accent-strong flex items-center justify-center mx-auto">
            <Lock className="w-4 h-4" />
          </div>
          <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
            Your admin activities are currently restricted
          </h2>
          <p className="text-sm text-[#5c564e] dark:text-white/65 max-w-md mx-auto">
            The Super Admin has paused editing and inbox permissions on your account. You can still use the site as a Reader.
          </p>
        </div>
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="animate-enter-1 inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl sm:rounded-full max-w-full bg-black/[0.05] dark:bg-white/[0.08] backdrop-blur-md"
      >
        {availableTabs.map((tab) => {
          const Icon = tab.icon;
          const active = effectiveTab === tab.id;
          const badgeCount =
            tab.id === 'support'
              ? supportTickets.filter((t) => t.status !== 'resolved').length
              : tab.id === 'feedback'
                ? feedbackEntries.filter((f) => f.status === 'new').length
                : 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() =>
                setSearchParams(
                  tab.id === 'overview' ? {} : { tab: tab.id },
                  { replace: true }
                )
              }
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-li-accent text-li-accent-fg shadow-sm'
                  : 'text-[#6f6a62] dark:text-white/65 hover:text-[#111111] dark:hover:text-li-accent-strong'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {badgeCount > 0 && (
                <span
                  className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums ${
                    active
                      ? 'bg-black/20 text-li-accent-fg'
                      : 'bg-li-accent/18 text-li-accent-strong'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Overview */}
      {effectiveTab === 'overview' && (
        <div className="animate-enter-2 space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Catalog Books', value: BOOKS.length, sub: `${remoteBooks.length} synced in DB` },
              {
                label: 'Published Chapters',
                value: staticChaptersCount + remoteChapters.length,
                sub: `${remoteChapters.length} live studio chapters`
              },
              {
                label: 'Reader Profiles',
                value: canViewReaders ? profiles.length : '—',
                sub: canViewReaders ? 'Registered accounts' : 'Restricted'
              },
              {
                label: 'Premium Unlocks',
                value: canViewReaders ? purchases.length : '—',
                sub: `${POEMS.length + PHOTO_ALBUMS.length} creative works`
              }
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl bg-li-surface shadow-xs p-5 sm:p-6"
              >
                <p className="text-xs font-medium text-li-accent-strong">{stat.label}</p>
                <p className="mt-2 text-3xl font-bold tabular-nums text-[#111111] dark:text-white">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">{stat.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(canManageChapters || canManageBooks) && (
              <div className="rounded-xl bg-li-surface shadow-xs p-6 sm:p-7 flex flex-col justify-between gap-4">
                <div>
                  <div className="w-10 h-10 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center mb-3">
                    <Feather className="w-5 h-5" />
                  </div>
                  <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                    Book Author Studio
                  </h2>
                  <p className="mt-1 text-sm text-[#5c564e] dark:text-white/65">
                    Visual manuscript workspace with drag-and-drop chapter sequencing, Naira pricing, word count, and Black / Paper / Sepia live preview.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchParams({ tab: 'author' }, { replace: true })}
                  className="self-start rounded-full px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer"
                >
                  Open Author Studio
                </button>
              </div>
            )}
            {canManagePoetry && (
              <div className="rounded-xl bg-li-surface shadow-xs p-6 sm:p-7 flex flex-col justify-between gap-4">
                <div>
                  <div className="w-10 h-10 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center mb-3">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                    Poetry Room Studio
                  </h2>
                  <p className="mt-1 text-sm text-[#5c564e] dark:text-white/65">
                    Upload new poems, edit stanzas, toggle drafts, reorder verse, and preview in Black, Paper, or Sepia.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchParams({ tab: 'poetry' }, { replace: true })}
                  className="self-start rounded-full px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer"
                >
                  Open Poetry Studio
                </button>
              </div>
            )}

            {canManageLens && (
              <div className="rounded-xl bg-li-surface shadow-xs p-6 sm:p-7 flex flex-col justify-between gap-4">
                <div>
                  <div className="w-10 h-10 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center mb-3">
                    <Camera className="w-5 h-5" />
                  </div>
                  <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                    Through My Lens Studio
                  </h2>
                  <p className="mt-1 text-sm text-[#5c564e] dark:text-white/65">
                    Create custom photography categories, drag-and-drop multiple photos, assign covers, and manage albums live.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchParams({ tab: 'lens' }, { replace: true })}
                  className="self-start rounded-full px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer"
                >
                  Open Lens Studio
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-li-surface shadow-xs p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                  Role-Based Access &amp; Paystack Security Active
                </h2>
                <p className="mt-1 text-sm text-[#5c564e] dark:text-white/65">
                  Admin activity restrictions are enforced in Supabase Row-Level Security, and Paystack payments are verified server-side before unlocking Premium chapters.
                </p>
              </div>
            </div>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setSearchParams({ tab: 'readers' }, { replace: true })}
                className="rounded-full px-5 py-2.5 text-xs font-semibold bg-black/[0.06] dark:bg-white/[0.09] text-[#111111] dark:text-white hover:bg-black/[0.1] dark:hover:bg-white/[0.14] shrink-0 cursor-pointer"
              >
                Manage Admin Roles
              </button>
            )}
          </div>
        </div>
      )}

      {/* Visual Book Author Studio */}
      {effectiveTab === 'author' && (canManageChapters || canManageBooks) && (
        <AuthorStudio
          remoteBooks={remoteBooks}
          remoteChapters={remoteChapters}
          canManageBooks={canManageBooks}
          canManageChapters={canManageChapters}
          onBooksChange={setRemoteBooks}
          onChaptersChange={setRemoteChapters}
          onStatusBanner={setStatusBanner}
        />
      )}

      {/* Poetry Room Studio */}
      {effectiveTab === 'poetry' && canManagePoetry && (
        <PoetryStudio onStatusBanner={setStatusBanner} />
      )}

      {/* Through My Lens Photography & Categories Studio */}
      {effectiveTab === 'lens' && canManageLens && (
        <LensStudio onStatusBanner={setStatusBanner} />
      )}

      {/* Readers, App Roles & Capability Restrictions */}
      {effectiveTab === 'readers' && canViewReaders && (
        <div className="animate-enter-2 space-y-4">
          {/* App Roles & Functions Guide */}
          <section className="rounded-xl bg-li-surface shadow-xs p-5 sm:p-6">
            <div className="mb-4">
              <p className="text-xs font-medium text-[#6f6a62] dark:text-white/55">
                App Role Hierarchy
              </p>
              <h2 className="mt-1 font-serif text-xl sm:text-2xl font-medium text-[#111111] dark:text-white">
                Roles &amp; Their Functions
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {APP_ROLE_META.map((r) => (
                <div
                  key={r.key}
                  className="rounded-xl bg-black/[0.03] dark:bg-white/[0.045] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#111111] dark:text-white">
                      {r.label}
                    </span>
                    <span className="text-[10px] font-medium text-li-accent-strong">
                      {r.key === 'super_admin'
                        ? 'Owner Only'
                        : r.key === 'subscriber'
                          ? 'Default'
                          : `${countGrantedPermissions(r.permissions)}/${ADMIN_PERMISSION_META.length} caps`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5c564e] dark:text-white/65 leading-snug">
                    {r.summary}
                  </p>
                  <ul className="pt-1 space-y-0.5 text-[10px] text-[#6f6a62] dark:text-white/55">
                    {r.functions.map((fn) => (
                      <li key={fn}>• {fn}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl bg-li-surface shadow-xs p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                  Users, Roles &amp; Restrictions ({profiles.length})
                </h2>
                <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">
                  {isSuperAdmin
                    ? 'Assign any role (Administrator, Editor, Author, Contributor, or Subscriber) and fine-tune individual capabilities.'
                    : 'Only the Super Admin can assign, change, or restrict user roles.'}
                </p>
              </div>

              <label className="relative block sm:w-64">
                <span className="sr-only">Filter users by name, email, or ID</span>
                <Search className="w-3.5 h-3.5 text-[#8e887f] dark:text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={readerSearch}
                  onChange={(e) => setReaderSearch(e.target.value)}
                  placeholder="Search name or email…"
                  className="w-full pl-9 pr-3.5 py-2 rounded-full text-xs bg-black/[0.045] dark:bg-white/[0.08] text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                />
              </label>
            </div>

            {filteredProfiles.length === 0 ? (
              <p className="text-sm text-[#6f6a62] dark:text-white/60">
                {profiles.length === 0
                  ? 'No reader profiles returned by your current access policy.'
                  : 'No matching accounts found.'}
              </p>
            ) : (
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                {filteredProfiles.map((profile) => {
                  const normalizedRole =
                    profile.email?.toLowerCase() === 'iamimohjames@gmail.com' ||
                    profile.role === 'super_admin'
                      ? 'super_admin'
                      : profile.role === 'admin'
                        ? 'admin'
                        : 'reader';
                  const isTargetSuper = normalizedRole === 'super_admin';
                  const isSelf = profile.id === user.id;
                  const roleBusy = busyRoleUserId === profile.id;
                  const perms = sanitizeAdminPermissions(profile.admin_permissions);
                  const activePermCount = countGrantedPermissions(perms);
                  const isExpanded = expandedPermsUserId === profile.id;

                  return (
                    <div key={profile.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#111111] dark:text-white truncate">
                            {profile.display_name || 'Reader'}
                          </p>
                          <p className="text-xs text-[#6f6a62] dark:text-white/55 truncate">
                            {profile.email ? `${profile.email} · ` : ''}
                            <span className="font-mono">{profile.id}</span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {(() => {
                            const appRoleKey = resolveAppRole(
                              normalizedRole,
                              profile.admin_permissions,
                              profile.email
                            );
                            const appRoleMeta = getAppRoleMeta(appRoleKey);
                            return (
                              <>
                                <span className="text-xs font-medium text-li-accent-strong px-2">
                                  {appRoleKey === 'super_admin'
                                    ? 'Super Admin · Full Control'
                                    : normalizedRole === 'admin'
                                      ? `${appRoleMeta.label} · ${activePermCount}/${ADMIN_PERMISSION_META.length} active`
                                      : 'Subscriber'}
                                </span>

                                {isSuperAdmin && !isTargetSuper && !isSelf && (
                                  <>
                                    <select
                                      aria-label={`Assign role for ${profile.display_name || profile.email || 'user'}`}
                                      disabled={roleBusy}
                                      value={appRoleKey}
                                      onChange={(e) => {
                                        const chosenKey = e.target.value as AppRoleKey;
                                        const chosen = getAppRoleMeta(chosenKey);
                                        void handleAssignUserRoleAndPermissions(
                                          profile,
                                          chosen.dbRole === 'reader' ? 'reader' : 'admin',
                                          chosen.permissions
                                        );
                                      }}
                                      className="rounded-full px-3.5 py-1.5 text-xs font-semibold bg-li-accent/15 text-[#111111] dark:text-white hover:bg-li-accent/25 focus:outline-none focus:ring-2 focus:ring-li-accent cursor-pointer disabled:opacity-60"
                                    >
                                      {ASSIGNABLE_APP_ROLES.map((opt) => (
                                        <option
                                          key={opt.key}
                                          value={opt.key}
                                          className="bg-white dark:bg-[#1a1a1a] text-[#111111] dark:text-white"
                                        >
                                          {opt.label}
                                        </option>
                                      ))}
                                    </select>

                                    {normalizedRole === 'admin' && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedPermsUserId((prev) =>
                                            prev === profile.id ? null : profile.id
                                          )
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] cursor-pointer"
                                      >
                                        <SlidersHorizontal className="w-3.5 h-3.5 text-li-accent-strong" />
                                        <span>
                                          {isExpanded ? 'Hide Caps' : 'Customize Caps'}
                                        </span>
                                      </button>
                                    )}
                                  </>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </div>

                      {roleFeedbackByUser[profile.id] && (
                        <div
                          role="status"
                          className={`rounded-lg px-3.5 py-2 text-xs font-medium ${
                            roleFeedbackByUser[profile.id].isError
                              ? 'bg-red-500/12 text-[#9b3d35] dark:text-[#f0c1b9]'
                              : 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                          }`}
                        >
                          {roleFeedbackByUser[profile.id].text}
                        </div>
                      )}

                      {isSuperAdmin && normalizedRole === 'admin' && !isTargetSuper && isExpanded && (
                        <div className="rounded-xl bg-black/[0.03] dark:bg-white/[0.045] p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-[#111111] dark:text-white">
                              Activity Permissions for {profile.display_name || profile.email || 'Admin'}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {ADMIN_PERMISSION_PRESETS.map((preset) => (
                                <button
                                  key={preset.id}
                                  type="button"
                                  disabled={roleBusy}
                                  onClick={() =>
                                    void handleAssignUserRoleAndPermissions(
                                      profile,
                                      'admin',
                                      preset.permissions
                                    )
                                  }
                                  className="rounded-full px-2.5 py-1 text-[11px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#44403c] dark:text-white/80 hover:bg-li-accent/20 hover:text-li-accent-strong cursor-pointer disabled:opacity-50"
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {ADMIN_PERMISSION_META.map((perm) => {
                              const enabled = perms[perm.key];
                              return (
                                <button
                                  key={perm.key}
                                  type="button"
                                  disabled={roleBusy}
                                  onClick={() => void handleTogglePermission(profile, perm.key)}
                                  className={`text-left rounded-lg p-3 flex items-start justify-between gap-2.5 transition-all cursor-pointer disabled:opacity-60 ${
                                    enabled
                                      ? 'bg-li-accent/14 ring-1 ring-inset ring-li-accent/45'
                                      : 'bg-black/[0.035] dark:bg-white/[0.04] opacity-75'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-[#111111] dark:text-white">
                                      {perm.label}
                                    </p>
                                    <p className="mt-0.5 text-[11px] leading-snug text-[#6f6a62] dark:text-white/60">
                                      {perm.description}
                                    </p>
                                  </div>
                                  <span
                                    className={`mt-0.5 w-9 h-5 rounded-full p-0.5 inline-flex items-center shrink-0 transition-colors ${
                                      enabled
                                        ? 'bg-li-accent justify-end'
                                        : 'bg-black/20 dark:bg-white/20 justify-start'
                                    }`}
                                  >
                                    <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Email Delivery & Diagnostics */}
          {isSuperAdmin && (
            <section className="rounded-xl bg-li-surface shadow-xs p-6 sm:p-8 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-li-accent-strong">
                    <Mail className="w-4 h-4" />
                    <span>Email Notifications &amp; Gmail SMTP Diagnostics</span>
                  </div>
                  <h3 className="mt-1 font-serif text-2xl font-medium text-[#111111] dark:text-white">
                    Test Role Assignment Emails
                  </h3>
                  <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">
                    Verifies your server email settings and sends a live test message directly to your Super Admin inbox.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={testingEmail}
                  onClick={() => void handleRunEmailTest()}
                  className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all cursor-pointer disabled:opacity-60 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{testingEmail ? 'Sending Test…' : 'Send Test Email'}</span>
                </button>
              </div>

              {emailStatus && (
                <div className="rounded-lg bg-black/[0.035] dark:bg-white/[0.05] p-4 text-xs space-y-1.5">
                  <p className="font-medium text-[#111111] dark:text-white">
                    Provider:{' '}
                    <span className="text-li-accent-strong uppercase">
                      {emailStatus.provider === 'none' ? 'Not Configured' : emailStatus.provider}
                    </span>
                  </p>
                  <p className="text-[#6f6a62] dark:text-white/60">
                    GMAIL_USER: {emailStatus.gmailUserValid ? 'Valid' : 'Missing / Invalid'} ·{' '}
                    GMAIL_APP_PASSWORD: {emailStatus.gmailPassLength ? `${emailStatus.gmailPassLength} chars` : 'Missing'} ·{' '}
                    SUPABASE_SERVICE_ROLE_KEY: {emailStatus.supabaseServiceRoleConfigured ? 'Configured' : 'Missing'}
                  </p>
                  {emailStatus.provider === 'gmail' && emailStatus.emailFromSet && !emailStatus.emailFromMatchesGmail && (
                    <p className="text-li-accent-strong">
                      Note: EMAIL_FROM did not match GMAIL_USER, so Gmail sends automatically from your GMAIL_USER address.
                    </p>
                  )}
                </div>
              )}

              {testEmailResult && (
                <div
                  role="status"
                  className={`rounded-lg px-4 py-3 text-xs font-medium ${
                    testEmailResult.isError
                      ? 'bg-red-500/12 text-[#9b3d35] dark:text-[#f0c1b9]'
                      : 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  {testEmailResult.text}
                </div>
              )}
            </section>
          )}

          {/* Paystack Payments & Unlocks */}
          <section className="rounded-xl bg-li-surface shadow-xs p-6 sm:p-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-medium text-li-accent-strong">
                  <CreditCard className="w-4 h-4" />
                  <span>Paystack Payments &amp; Verified Unlocks</span>
                </div>
                <h3 className="mt-1 font-serif text-2xl font-medium text-[#111111] dark:text-white">
                  Premium Book Purchases ({purchases.length})
                </h3>
                <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">
                  Payments are verified on the server with Paystack before unlocking Premium chapters.
                </p>
              </div>
            </div>

            {paystackStatus && (
              <div className="rounded-lg bg-black/[0.035] dark:bg-white/[0.05] p-4 text-xs space-y-1.5">
                <p className="font-medium text-[#111111] dark:text-white">
                  Server Configuration:{' '}
                  <span className="text-li-accent-strong">
                    {paystackStatus.ready
                      ? 'Paystack & Service Role Ready'
                      : 'Action Needed in Environment Variables'}
                  </span>
                </p>
                <p className="text-[#6f6a62] dark:text-white/60">
                  PAYSTACK_SECRET_KEY: {paystackStatus.paystackConfigured ? 'Configured' : 'Missing'} ·{' '}
                  SUPABASE_SERVICE_ROLE_KEY:{' '}
                  {paystackStatus.supabaseServiceRoleConfigured ? 'Configured' : 'Missing'}
                </p>
                <p className="text-[#6f6a62] dark:text-white/60">
                  Webhook URL: <span className="font-mono">https://keziah-alt.vercel.app/api/paystack/webhook</span>
                </p>
              </div>
            )}

            {paystackNeedsSql ? (
              <p className="text-xs text-[#5c564e] dark:text-white/70">
                Run the SQL Setup block below in Supabase Dashboard → SQL Editor to create{' '}
                <span className="font-mono">book_purchases</span> and admin permissions.
              </p>
            ) : purchases.length === 0 ? (
              <p className="text-sm text-[#6f6a62] dark:text-white/60">
                No verified Paystack purchases recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                {purchases.map((tx) => {
                  const matchedBook = getBookBySlug(tx.book_slug);
                  return (
                    <div
                      key={tx.id}
                      className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#111111] dark:text-white truncate">
                          {matchedBook?.title || tx.book_slug} · {formatNairaFromKobo(tx.amount_kobo)}
                        </p>
                        <p className="text-xs text-[#6f6a62] dark:text-white/55 truncate">
                          {tx.user_email || tx.user_id} · Ref: <span className="font-mono">{tx.paystack_reference}</span>
                        </p>
                      </div>
                      <span className="text-xs font-medium text-li-accent-strong shrink-0">
                        {tx.paid_at ? new Date(tx.paid_at).toLocaleDateString() : 'Paid'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {isSuperAdmin && (
            <section className="rounded-xl bg-li-surface shadow-xs p-6 sm:p-8 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                    Database SQL Setup (Studios, Admin Restrictions &amp; Paystack)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#5c564e] dark:text-white/65">
                    Adds <span className="font-mono">admin_permissions</span>,{' '}
                    <span className="font-mono">has_admin_permission()</span> RLS enforcement,
                    signup trigger protection, notifications, studios, and Paystack{' '}
                    <span className="font-mono">book_purchases</span>. Copy and run once in{' '}
                    <span className="font-semibold text-[#111111] dark:text-white">
                      Supabase Dashboard → SQL Editor
                    </span>
                    .
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(SUPABASE_PERMISSIONS_SQL);
                    setSqlCopied(true);
                    window.setTimeout(() => setSqlCopied(false), 2500);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all shrink-0 cursor-pointer"
                >
                  {sqlCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{sqlCopied ? 'Copied SQL' : 'Copy Updated SQL'}</span>
                </button>
              </div>
              <pre className="rounded-lg bg-black/[0.04] dark:bg-black/60 p-4 text-[11px] leading-relaxed text-[#111111] dark:text-white/80 overflow-x-auto max-h-56">
                <code>{SUPABASE_PERMISSIONS_SQL}</code>
              </pre>
            </section>
          )}
        </div>
      )}

      {/* Customer Service Tickets */}
      {effectiveTab === 'support' && canManageSupport && (
        <section className="animate-enter-2 rounded-xl bg-li-surface shadow-xs p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                Customer Service Inbox ({supportTickets.length})
              </h2>
              <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">
                Respond to reader requests, bug reports, and account questions submitted from Help &amp; FAQs.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'open', label: 'Open' },
                  { id: 'in_progress', label: 'In Progress' },
                  { id: 'resolved', label: 'Resolved' }
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTicketFilter(f.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    ticketFilter === f.id
                      ? 'bg-li-accent text-li-accent-fg'
                      : 'bg-black/[0.045] dark:bg-white/[0.08] text-[#5c564e] dark:text-white/70'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {supportNeedsSql && isSuperAdmin && (
            <div className="rounded-xl bg-li-accent/12 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#44403c] dark:text-white/80">
                To store customer service tickets across devices in Supabase, run the updated SQL in{' '}
                <span className="font-semibold">Supabase Dashboard → SQL Editor</span>.
              </p>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(SUPABASE_PERMISSIONS_SQL);
                  setSqlCopied(true);
                  window.setTimeout(() => setSqlCopied(false), 2500);
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer shrink-0"
              >
                {sqlCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{sqlCopied ? 'Copied SQL' : 'Copy Updated SQL'}</span>
              </button>
            </div>
          )}

          {supportTickets.filter((t) => ticketFilter === 'all' || t.status === ticketFilter).length === 0 ? (
            <p className="py-8 text-sm text-center text-[#6f6a62] dark:text-white/60">
              No customer service tickets match this filter.
            </p>
          ) : (
            <div className="space-y-3.5">
              {supportTickets
                .filter((t) => ticketFilter === 'all' || t.status === ticketFilter)
                .map((ticket) => {
                  const draft = replyDrafts[ticket.id] ?? ticket.admin_reply ?? '';
                  const isBusy = busyTicketId === ticket.id;
                  return (
                    <article
                      key={ticket.id}
                      className="rounded-xl bg-black/[0.03] dark:bg-white/[0.045] p-5 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-mono text-li-accent-strong">
                            {ticket.ticket_code} · {ticket.category} ·{' '}
                            {ticket.priority === 'urgent' ? 'Urgent' : 'Standard'} ·{' '}
                            {new Date(ticket.created_at).toLocaleString()}
                          </p>
                          <h3 className="mt-1 font-serif text-2xl font-medium text-[#111111] dark:text-white">
                            {ticket.subject}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#6f6a62] dark:text-white/60">
                            From {ticket.requester_name} ({ticket.requester_email})
                          </p>
                        </div>

                        <div className="w-40 shrink-0">
                          <SelectMenu
                            ariaLabel={`Status for ${ticket.ticket_code}`}
                            value={ticket.status}
                            disabled={isBusy}
                            onChange={async (val) => {
                              setBusyTicketId(ticket.id);
                              const { updated, error } = await updateSupportTicketAdmin(ticket, {
                                status: val as SupportStatus
                              });
                              if (error) {
                                setStatusBanner({ text: error, isError: true });
                              } else {
                                setSupportTickets((prev) =>
                                  prev.map((item) => (item.id === updated.id ? updated : item))
                                );
                              }
                              setBusyTicketId(null);
                            }}
                            options={[
                              { value: 'open', label: 'Open' },
                              { value: 'in_progress', label: 'In Progress' },
                              { value: 'resolved', label: 'Resolved' }
                            ]}
                          />
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-[#44403c] dark:text-white/80 whitespace-pre-line">
                        {ticket.message}
                      </p>

                      <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                        <textarea
                          rows={2}
                          value={draft}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                          }
                          placeholder="Write an official customer service reply…"
                          className="flex-1 min-w-0 rounded-lg px-3.5 py-2 text-xs bg-li-surface text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-li-accent/40 resize-y"
                        />
                        <button
                          type="button"
                          disabled={isBusy || !draft.trim()}
                          onClick={async () => {
                            setBusyTicketId(ticket.id);
                            const nextStatus: SupportStatus =
                              ticket.status === 'open' ? 'in_progress' : ticket.status;
                            const { updated, error } = await updateSupportTicketAdmin(ticket, {
                              admin_reply: draft.trim(),
                              status: nextStatus
                            });
                            if (error) {
                              setStatusBanner({ text: error, isError: true });
                            } else {
                              setSupportTickets((prev) =>
                                prev.map((item) => (item.id === updated.id ? updated : item))
                              );
                              setStatusBanner({
                                text: `Saved reply to ${ticket.ticket_code}.`,
                                isError: false
                              });
                            }
                            setBusyTicketId(null);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer disabled:opacity-50 shrink-0 self-start sm:self-end"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{ticket.admin_reply ? 'Update Reply' : 'Send Reply'}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
            </div>
          )}
        </section>
      )}

      {/* Super Admin App Feedback Inbox */}
      {effectiveTab === 'feedback' && isSuperAdmin && (
        <section className="animate-enter-2 space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total Responses', value: feedbackSummary.total, sub: 'First-user submissions' },
              { label: 'Average Rating', value: `${feedbackSummary.avgRating} / 5`, sub: 'Overall experience' },
              { label: 'Would Recommend', value: feedbackSummary.recommendRate, sub: 'Probably or definitely yes' },
              { label: 'Top Priority', value: feedbackSummary.topPriority, sub: 'Most requested focus' }
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl bg-li-surface shadow-xs p-5">
                <p className="text-xs font-medium text-[#6f6a62] dark:text-white/55">
                  {stat.label}
                </p>
                <p className="mt-2 font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white truncate">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55 truncate">
                  {stat.sub}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-li-surface shadow-xs p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                  Super Admin Feedback Inbox ({feedbackEntries.length})
                </h2>
                <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">
                  Private reader feedback directed straight to your Super Admin account.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const shareUrl = `${window.location.origin}/feedback`;
                    void navigator.clipboard.writeText(shareUrl);
                    setFeedbackLinkCopied(true);
                    window.setTimeout(() => setFeedbackLinkCopied(false), 2500);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold bg-li-accent/15 text-li-accent-strong hover:bg-li-accent/25 cursor-pointer transition-colors"
                >
                  {feedbackLinkCopied ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{feedbackLinkCopied ? 'Copied /feedback Link' : 'Copy Form Link'}</span>
                </button>
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'new', label: 'New' },
                    { id: 'reviewed', label: 'Reviewed' },
                    { id: 'planned', label: 'Planned' },
                    { id: 'done', label: 'Shipped' }
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFeedbackFilter(f.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      feedbackFilter === f.id
                        ? 'bg-li-accent text-li-accent-fg'
                        : 'bg-black/[0.045] dark:bg-white/[0.08] text-[#5c564e] dark:text-white/70'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {feedbackNeedsSql && (
              <div className="rounded-xl bg-li-accent/12 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#44403c] dark:text-white/80">
                  Run the updated SQL in{' '}
                  <span className="font-semibold">Supabase Dashboard → SQL Editor</span> so guest &amp;
                  reader feedback syncs to your Super Admin inbox across all devices.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(SUPABASE_PERMISSIONS_SQL);
                    setSqlCopied(true);
                    window.setTimeout(() => setSqlCopied(false), 2500);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer shrink-0"
                >
                  {sqlCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{sqlCopied ? 'Copied SQL' : 'Copy Updated SQL'}</span>
                </button>
              </div>
            )}

            {feedbackEntries.filter((f) => feedbackFilter === 'all' || f.status === feedbackFilter).length === 0 ? (
              <p className="py-8 text-sm text-center text-[#6f6a62] dark:text-white/60">
                No feedback submissions match this filter yet.
              </p>
            ) : (
              <div className="space-y-3.5">
                {feedbackEntries
                  .filter((f) => feedbackFilter === 'all' || f.status === feedbackFilter)
                  .map((entry) => {
                    const draftNote = feedbackNoteDrafts[entry.id] ?? entry.admin_note ?? '';
                    const isBusy = busyFeedbackId === entry.id;
                    return (
                      <article
                        key={entry.id}
                        className="rounded-xl bg-black/[0.03] dark:bg-white/[0.045] p-5 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-mono text-li-accent-strong inline-flex items-center gap-1.5">
                              <Star className="w-3.5 h-3.5 fill-current" />
                              <span>
                                {entry.feedback_code} · {entry.rating}/5 ·{' '}
                                {new Date(entry.created_at).toLocaleString()}
                              </span>
                            </p>
                            <h3 className="mt-1 font-serif text-2xl font-medium text-[#111111] dark:text-white">
                              {entry.feedback_type} — {entry.app_area}
                            </h3>
                            <p className="mt-0.5 text-xs text-[#6f6a62] dark:text-white/60">
                              From {entry.responder_name}
                              {entry.responder_email ? ` (${entry.responder_email})` : ''} ·{' '}
                              {entry.device_used}
                            </p>
                          </div>

                          <div className="w-40 shrink-0">
                            <SelectMenu
                              ariaLabel={`Status for ${entry.feedback_code}`}
                              value={entry.status}
                              disabled={isBusy}
                              onChange={async (val) => {
                                setBusyFeedbackId(entry.id);
                                const { updated, error } = await updateFeedbackStatusAdmin(entry, {
                                  status: val as FeedbackStatus
                                });
                                if (error) {
                                  setStatusBanner({ text: error, isError: true });
                                } else {
                                  setFeedbackEntries((prev) =>
                                    prev.map((item) => (item.id === updated.id ? updated : item))
                                  );
                                }
                                setBusyFeedbackId(null);
                              }}
                              options={[
                                { value: 'new', label: 'New' },
                                { value: 'reviewed', label: 'Reviewed' },
                                { value: 'planned', label: 'Planned' },
                                { value: 'done', label: 'Shipped' }
                              ]}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="rounded-lg bg-li-surface/80 px-3 py-2">
                            <span className="text-[#6f6a62] dark:text-white/55">Improve First: </span>
                            <span className="font-semibold text-[#111111] dark:text-white">
                              {entry.improve_priority}
                            </span>
                          </div>
                          <div className="rounded-lg bg-li-surface/80 px-3 py-2">
                            <span className="text-[#6f6a62] dark:text-white/55">Recommend: </span>
                            <span className="font-semibold text-[#111111] dark:text-white">
                              {entry.would_recommend}
                            </span>
                          </div>
                        </div>

                        {entry.comment && (
                          <p className="text-sm leading-relaxed text-[#44403c] dark:text-white/80 whitespace-pre-line">
                            {entry.comment}
                          </p>
                        )}

                        <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
                          <textarea
                            rows={2}
                            value={draftNote}
                            onChange={(e) =>
                              setFeedbackNoteDrafts((prev) => ({
                                ...prev,
                                [entry.id]: e.target.value
                              }))
                            }
                            placeholder="Optional Super Admin note (visible on the user's feedback tracker)…"
                            className="flex-1 min-w-0 rounded-lg px-3.5 py-2 text-xs bg-li-surface text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-li-accent/40 resize-y"
                          />
                          <button
                            type="button"
                            disabled={isBusy || !draftNote.trim()}
                            onClick={async () => {
                              setBusyFeedbackId(entry.id);
                              const nextStatus: FeedbackStatus =
                                entry.status === 'new' ? 'reviewed' : entry.status;
                              const { updated, error } = await updateFeedbackStatusAdmin(entry, {
                                admin_note: draftNote.trim(),
                                status: nextStatus
                              });
                              if (error) {
                                setStatusBanner({ text: error, isError: true });
                              } else {
                                setFeedbackEntries((prev) =>
                                  prev.map((item) => (item.id === updated.id ? updated : item))
                                );
                                setStatusBanner({
                                  text: `Saved note on ${entry.feedback_code}.`,
                                  isError: false
                                });
                              }
                              setBusyFeedbackId(null);
                            }}
                            className="inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer disabled:opacity-50 shrink-0 self-start sm:self-end"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{entry.admin_note ? 'Update Note' : 'Save Note'}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
