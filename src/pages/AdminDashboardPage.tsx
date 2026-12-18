import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  FileText,
  Layers,
  LifeBuoy,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Send,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  Users
} from 'lucide-react';
import { BOOKS, PHOTO_ALBUMS, POEMS, getBookBySlug } from '../data/catalog';
import { supabase, type RemoteChapterRow } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { SelectMenu } from '../components/SelectMenu';
import {
  PAYSTACK_SQL_SETUP,
  formatNairaFromKobo,
  getBookPriceKobo,
  type BookPurchaseRow
} from '../lib/payments';
import {
  SUPPORT_SQL_SETUP,
  fetchAllSupportTicketsAdmin,
  updateSupportTicketAdmin,
  type SupportStatus,
  type SupportTicket
} from '../lib/support';

interface RemoteBookRow {
  id: string;
  slug: string;
  title: string;
  publication_status: string;
  price_kobo?: number | null;
}

interface ReaderProfileRow {
  id: string;
  display_name?: string | null;
  email?: string | null;
  role?: string | null;
  created_at?: string | null;
}

type AdminTab = 'overview' | 'books' | 'chapters' | 'readers' | 'support';

const SUPABASE_PERMISSIONS_SQL = `-- Run this in Supabase Dashboard -> SQL Editor
grant usage on schema public to anon, authenticated, supabase_auth_admin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  email text,
  role text not null default 'reader',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table if exists public.profiles add column if not exists display_name text;
alter table if exists public.profiles add column if not exists email text;
alter table if exists public.profiles add column if not exists role text default 'reader';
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
    end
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

create or replace function public.assign_user_role(target_user_id uuid, new_role text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_target_email text;
  v_target_role text;
begin
  if not public.is_luminous_super_admin() then
    raise exception 'Only the Super Admin can assign or revoke admin roles.';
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

  insert into public.profiles (id, email, display_name, role, updated_at)
  values (
    target_user_id,
    v_target_email,
    coalesce(nullif(split_part(v_target_email, '@', 1), ''), 'Reader'),
    new_role,
    now()
  )
  on conflict (id) do update
    set role = new_role,
        updated_at = now();
end;
$$;

revoke all on function public.assign_user_role(uuid, text) from public;
grant execute on function public.assign_user_role(uuid, text) to authenticated;

${PAYSTACK_SQL_SETUP}

alter table public.books enable row level security;
drop policy if exists "books_select_policy" on public.books;
create policy "books_select_policy" on public.books
  for select using (publication_status = 'published' or public.is_luminous_admin());
drop policy if exists "books_admin_write_policy" on public.books;
create policy "books_admin_write_policy" on public.books
  for all to authenticated
  using (public.is_luminous_admin())
  with check (public.is_luminous_admin());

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
  using (public.is_luminous_admin())
  with check (public.is_luminous_admin());

alter table public.profiles enable row level security;
drop policy if exists "profiles_select_policy" on public.profiles;
create policy "profiles_select_policy" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_luminous_admin());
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

notify pgrst, 'reload schema';`;

export function AdminDashboardPage() {
  const { user, isAdmin, isSuperAdmin, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [remoteBooks, setRemoteBooks] = useState<RemoteBookRow[]>([]);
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
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [busyPriceSlug, setBusyPriceSlug] = useState<string | null>(null);

  const [dataLoading, setDataLoading] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ text: string; isError: boolean } | null>(null);

  // Create chapter form state
  const [selectedBookId, setSelectedBookId] = useState('');
  const [chapterNumber, setChapterNumber] = useState('1');
  const [chapterSlug, setChapterSlug] = useState('');
  const [chapterTitle, setChapterTitle] = useState('');
  const [chapterContent, setChapterContent] = useState('');
  const [chapterAccess, setChapterAccess] = useState<'free' | 'premium'>('free');
  const [chapterPubStatus, setChapterPubStatus] = useState<'published_public' | 'draft'>(
    'published_public'
  );
  const [savingChapter, setSavingChapter] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyBookSlug, setBusyBookSlug] = useState<string | null>(null);
  const [sqlCopied, setSqlCopied] = useState(false);

  // Customer service ticket management state
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [supportNeedsSql, setSupportNeedsSql] = useState(false);
  const [ticketFilter, setTicketFilter] = useState<'all' | SupportStatus>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    if (!user || !isAdmin) return;
    setDataLoading(true);
    setStatusBanner(null);

    const [booksWithPriceRes, chaptersRes, profilesWithEmailRes, purchasesRes, ticketsRes] =
      await Promise.all([
        supabase
          .from('books')
          .select('id, slug, title, publication_status, price_kobo')
          .order('title'),
        supabase
          .from('chapters')
          .select('id, chapter_number, slug, title, content, access_level, publication_status, book_id')
          .order('chapter_number', { ascending: true }),
        supabase.from('profiles').select('id, display_name, email, role, created_at').limit(150),
        supabase
          .from('book_purchases')
          .select('id, user_id, user_email, book_slug, paystack_reference, amount_kobo, currency, status, paid_at, created_at')
          .order('paid_at', { ascending: false })
          .limit(50),
        fetchAllSupportTicketsAdmin()
      ]);

    let finalBooksRes: { data: RemoteBookRow[] | null; error: { message: string } | null } = {
      data: (booksWithPriceRes.data as RemoteBookRow[] | null) || null,
      error: booksWithPriceRes.error
    };
    if (booksWithPriceRes.error && booksWithPriceRes.error.message.includes('price_kobo')) {
      const fallbackBooks = await supabase
        .from('books')
        .select('id, slug, title, publication_status')
        .order('title');
      finalBooksRes = {
        data: (fallbackBooks.data as RemoteBookRow[] | null) || null,
        error: fallbackBooks.error
      };
    }

    let finalProfilesRes: { data: ReaderProfileRow[] | null; error: { message: string } | null } = {
      data: (profilesWithEmailRes.data as ReaderProfileRow[] | null) || null,
      error: profilesWithEmailRes.error
    };
    if (profilesWithEmailRes.error && profilesWithEmailRes.error.message.includes('email')) {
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
    if (finalProfilesRes.error) errors.push(`Readers: ${finalProfilesRes.error.message}`);

    const fetchedBooks = finalBooksRes.data || [];
    setRemoteBooks(fetchedBooks);
    setRemoteChapters((chaptersRes.data as RemoteChapterRow[] | null) || []);
    setProfiles(finalProfilesRes.data || []);
    setSupportTickets(ticketsRes.tickets);
    setSupportNeedsSql(ticketsRes.needsSqlSetup);

    if (purchasesRes.error) {
      setPurchases([]);
      setPaystackNeedsSql(true);
    } else {
      setPurchases((purchasesRes.data as BookPurchaseRow[] | null) || []);
      setPaystackNeedsSql(false);
    }

    setPriceDrafts((prev) => {
      const next = { ...prev };
      for (const b of BOOKS) {
        if (next[b.slug] === undefined) {
          const remote = fetchedBooks.find((r) => r.slug === b.slug);
          const kobo = getBookPriceKobo(
            b.slug,
            typeof remote?.price_kobo === 'number' ? { [b.slug]: remote.price_kobo } : undefined
          );
          next[b.slug] = String(Math.round(kobo / 100));
        }
      }
      return next;
    });

    setSelectedBookId((prev) => prev || fetchedBooks[0]?.id || '');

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

    if (errors.length > 0) {
      setStatusBanner({ text: errors.join(' · '), isError: true });
    }
    setDataLoading(false);
  }, [isAdmin, user]);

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

  const bookTitleById = useMemo(() => {
    const map = new Map<string, string>();
    remoteBooks.forEach((b) => map.set(b.id, b.title));
    return map;
  }, [remoteBooks]);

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

  async function handleAssignUserRole(profile: ReaderProfileRow, nextRole: 'reader' | 'admin') {
    if (!isSuperAdmin) return;
    setBusyRoleUserId(profile.id);
    setStatusBanner(null);

    const { error: rpcErr } = await supabase.rpc('assign_user_role', {
      target_user_id: profile.id,
      new_role: nextRole
    });

    if (!rpcErr) {
      setProfiles((prev) =>
        prev.map((row) => (row.id === profile.id ? { ...row, role: nextRole } : row))
      );
      setStatusBanner({
        text: `${profile.display_name || profile.email || 'User'} is now assigned the ${
          nextRole === 'admin' ? 'Admin' : 'Reader'
        } role.`,
        isError: false
      });
      setBusyRoleUserId(null);
      return;
    }

    // Fallback to direct table update if assign_user_role RPC hasn't been created in SQL Editor yet
    if (
      rpcErr.message.toLowerCase().includes('assign_user_role') ||
      rpcErr.message.toLowerCase().includes('could not find the function')
    ) {
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ role: nextRole, updated_at: new Date().toISOString() })
        .eq('id', profile.id);

      if (updateErr) {
        setStatusBanner({
          text: `${updateErr.message} Copy & run the updated SQL Fix below in Supabase SQL Editor first.`,
          isError: true
        });
      } else {
        setProfiles((prev) =>
          prev.map((row) => (row.id === profile.id ? { ...row, role: nextRole } : row))
        );
        setStatusBanner({
          text: `${profile.display_name || 'User'} updated to ${nextRole}.`,
          isError: false
        });
      }
    } else {
      setStatusBanner({ text: rpcErr.message, isError: true });
    }

    setBusyRoleUserId(null);
  }

  async function handleSaveBookPrice(bookSlug: string, bookTitle: string, currentRow?: RemoteBookRow) {
    const rawNaira = Number((priceDrafts[bookSlug] || '').trim());
    if (!Number.isFinite(rawNaira) || rawNaira < 100 || rawNaira > 1000000) {
      setStatusBanner({
        text: 'Enter a valid Naira price between ₦100 and ₦1,000,000.',
        isError: true
      });
      return;
    }

    const priceKobo = Math.round(rawNaira * 100);
    setBusyPriceSlug(bookSlug);
    setStatusBanner(null);

    if (!currentRow) {
      const { data, error } = await supabase
        .from('books')
        .insert({
          slug: bookSlug,
          title: bookTitle,
          publication_status: 'published',
          price_kobo: priceKobo
        })
        .select('id, slug, title, publication_status, price_kobo')
        .single();

      if (error) {
        setStatusBanner({
          text: `${error.message} (Run the updated SQL Fix under Readers & Access if price_kobo is missing.)`,
          isError: true
        });
      } else if (data) {
        setRemoteBooks((prev) => [...prev, data as RemoteBookRow]);
        setStatusBanner({
          text: `Saved ${formatNairaFromKobo(priceKobo)} price for "${bookTitle}".`,
          isError: false
        });
      }
    } else {
      const { error } = await supabase
        .from('books')
        .update({ price_kobo: priceKobo })
        .eq('id', currentRow.id);

      if (error) {
        setStatusBanner({
          text: `${error.message} (Run the updated SQL Fix under Readers & Access if price_kobo is missing.)`,
          isError: true
        });
      } else {
        setRemoteBooks((prev) =>
          prev.map((row) => (row.id === currentRow.id ? { ...row, price_kobo: priceKobo } : row))
        );
        setStatusBanner({
          text: `Updated "${bookTitle}" price to ${formatNairaFromKobo(priceKobo)}.`,
          isError: false
        });
      }
    }

    setBusyPriceSlug(null);
  }

  async function handleSyncOrToggleBook(bookSlug: string, bookTitle: string, currentRow?: RemoteBookRow) {
    setBusyBookSlug(bookSlug);
    setStatusBanner(null);

    if (!currentRow) {
      const { data, error } = await supabase
        .from('books')
        .insert({
          slug: bookSlug,
          title: bookTitle,
          publication_status: 'published'
        })
        .select('id, slug, title, publication_status')
        .single();

      if (error) {
        setStatusBanner({ text: error.message, isError: true });
      } else if (data) {
        setRemoteBooks((prev) => [...prev, data as RemoteBookRow]);
        setSelectedBookId((prev) => prev || (data as RemoteBookRow).id);
        setStatusBanner({ text: `Synced "${bookTitle}" to Supabase.`, isError: false });
      }
    } else {
      const nextStatus =
        currentRow.publication_status === 'published' ? 'draft' : 'published';
      const { error } = await supabase
        .from('books')
        .update({ publication_status: nextStatus })
        .eq('id', currentRow.id);

      if (error) {
        setStatusBanner({ text: error.message, isError: true });
      } else {
        setRemoteBooks((prev) =>
          prev.map((row) =>
            row.id === currentRow.id ? { ...row, publication_status: nextStatus } : row
          )
        );
        setStatusBanner({
          text: `"${bookTitle}" marked as ${nextStatus}.`,
          isError: false
        });
      }
    }

    setBusyBookSlug(null);
  }

  async function handleCreateChapter(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBookId) {
      setStatusBanner({
        text: 'Sync a book to the catalog first so you can attach chapters to it.',
        isError: true
      });
      return;
    }

    const parsedNumber = Number(chapterNumber);
    if (!Number.isInteger(parsedNumber) || parsedNumber < 1 || parsedNumber > 500) {
      setStatusBanner({ text: 'Chapter number must be an integer between 1 and 500.', isError: true });
      return;
    }

    const cleanTitle = chapterTitle.trim().slice(0, 160);
    const cleanSlug = (chapterSlug.trim() || `chapter-${parsedNumber}`)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 100);

    const cleanContent = chapterContent.trim();
    if (!cleanTitle || !cleanSlug || !cleanContent) {
      setStatusBanner({
        text: 'Please provide a chapter title, slug, and chapter content.',
        isError: true
      });
      return;
    }
    if (cleanContent.length > 200000) {
      setStatusBanner({
        text: 'Chapter content exceeds the 200,000-character limit.',
        isError: true
      });
      return;
    }

    const safeAccess = chapterAccess === 'premium' ? 'premium' : 'free';
    const safePubStatus = chapterPubStatus === 'draft' ? 'draft' : 'published_public';

    setSavingChapter(true);
    setStatusBanner(null);

    const { data, error } = await supabase
      .from('chapters')
      .insert({
        book_id: selectedBookId,
        chapter_number: parsedNumber,
        slug: cleanSlug,
        title: cleanTitle,
        content: chapterContent.trim(),
        access_level: safeAccess,
        publication_status: safePubStatus
      })
      .select('id, chapter_number, slug, title, content, access_level, publication_status, book_id')
      .single();

    if (error) {
      setStatusBanner({ text: error.message, isError: true });
    } else if (data) {
      setRemoteChapters((prev) =>
        [...prev, data as RemoteChapterRow].sort((a, b) => a.chapter_number - b.chapter_number)
      );
      setChapterNumber(String(parsedNumber + 1));
      setChapterSlug('');
      setChapterTitle('');
      setChapterContent('');
      setStatusBanner({
        text: `Chapter ${parsedNumber}: "${cleanTitle}" saved.`,
        isError: false
      });
    }

    setSavingChapter(false);
  }

  async function handleToggleChapterPub(chapter: RemoteChapterRow) {
    const nextStatus =
      chapter.publication_status === 'published_public' ? 'draft' : 'published_public';
    const { error } = await supabase
      .from('chapters')
      .update({ publication_status: nextStatus })
      .eq('id', chapter.id);

    if (error) {
      setStatusBanner({ text: error.message, isError: true });
    } else {
      setRemoteChapters((prev) =>
        prev.map((c) => (c.id === chapter.id ? { ...c, publication_status: nextStatus } : c))
      );
    }
  }

  async function handleToggleChapterAccess(chapter: RemoteChapterRow) {
    const nextAccess = chapter.access_level === 'free' ? 'premium' : 'free';
    const { error } = await supabase
      .from('chapters')
      .update({ access_level: nextAccess })
      .eq('id', chapter.id);

    if (error) {
      setStatusBanner({ text: error.message, isError: true });
    } else {
      setRemoteChapters((prev) =>
        prev.map((c) => (c.id === chapter.id ? { ...c, access_level: nextAccess } : c))
      );
    }
  }

  async function handleDeleteChapter(id: string) {
    const { error } = await supabase.from('chapters').delete().eq('id', id);
    if (error) {
      setStatusBanner({ text: error.message, isError: true });
    } else {
      setRemoteChapters((prev) => prev.filter((c) => c.id !== id));
      setConfirmDeleteId(null);
      setStatusBanner({ text: 'Chapter deleted.', isError: false });
    }
  }

  if (authLoading) {
    return (
      <div className="max-w-[900px] mx-auto px-5 sm:px-8 py-16">
        <div className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-10 text-center text-sm text-[#6f6a62] dark:text-white/60">
          Verifying administrator access…
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-14 sm:py-20">
        <div className="animate-enter rounded-xl bg-li-surface backdrop-blur-xl p-8 sm:p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center mx-auto mb-5">
            <Lock className="w-5 h-5" />
          </div>
          <p className="text-xs font-medium tracking-[0.2em] uppercase text-li-accent-strong">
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
    <div className="max-w-[1260px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 space-y-4">
      {/* Header */}
      <header className="animate-enter flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.18em] uppercase text-li-accent-strong">
            {isSuperAdmin ? <Crown className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
            <span>{isSuperAdmin ? 'Super Admin Control Center' : 'Website Control Center'}</span>
          </div>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-medium text-[#111111] dark:text-white">
            {isSuperAdmin ? 'Super Admin Dashboard' : 'Website Admin Dashboard'}
          </h1>
          <p className="mt-1.5 text-sm text-[#5c564e] dark:text-white/65">
            {isSuperAdmin
              ? 'Full oversight over stories, live chapters, admin role assignments, and Paystack premium unlocks.'
              : 'Manage stories, live chapters, publication status, and reader support across Luminous Ink.'}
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

      {statusBanner?.isError && statusBanner.text.toLowerCase().includes('permission denied') && (
        <div className="rounded-xl bg-li-surface shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                Fix Supabase Table Permissions
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5c564e] dark:text-white/65">
                Your tables exist in Supabase, but Postgres table grants or Row-Level Security policies are blocking access. Copy this SQL and run it once in{' '}
                <span className="font-semibold text-[#111111] dark:text-white">
                  Supabase Dashboard → SQL Editor
                </span>
                , then click Refresh.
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
              <span>{sqlCopied ? 'Copied SQL' : 'Copy SQL Fix'}</span>
            </button>
          </div>
          <pre className="rounded-lg bg-black/[0.04] dark:bg-black/60 p-4 text-[11px] leading-relaxed text-[#111111] dark:text-white/80 overflow-x-auto max-h-56">
            <code>{SUPABASE_PERMISSIONS_SQL}</code>
          </pre>
        </div>
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="animate-enter-1 inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl sm:rounded-full max-w-full bg-black/[0.05] dark:bg-white/[0.08] backdrop-blur-md"
      >
        {(
          [
            { id: 'overview', label: 'Overview', icon: Layers },
            { id: 'books', label: 'Books Catalog', icon: BookOpen },
            { id: 'chapters', label: 'Chapter Publisher', icon: FileText },
            { id: 'readers', label: 'Readers & Access', icon: Users },
            { id: 'support', label: 'Customer Service', icon: LifeBuoy }
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const openSupportCount =
            tab.id === 'support'
              ? supportTickets.filter((t) => t.status !== 'resolved').length
              : 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-li-accent text-li-accent-fg shadow-sm'
                  : 'text-[#6f6a62] dark:text-white/65 hover:text-[#111111] dark:hover:text-li-accent-strong'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {openSupportCount > 0 && (
                <span
                  className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums ${
                    active
                      ? 'bg-black/20 text-li-accent-fg'
                      : 'bg-li-accent/18 text-li-accent-strong'
                  }`}
                >
                  {openSupportCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Overview Stats */}
      {activeTab === 'overview' && (
        <div className="animate-enter-2 space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Catalog Books', value: BOOKS.length, sub: `${remoteBooks.length} synced in DB` },
              {
                label: 'Published Chapters',
                value: staticChaptersCount + remoteChapters.length,
                sub: `${remoteChapters.length} live chapters`
              },
              { label: 'Reader Profiles', value: profiles.length, sub: 'Registered accounts' },
              {
                label: 'Premium Unlocks',
                value: purchases.length,
                sub: `${POEMS.length + PHOTO_ALBUMS.length} creative works`
              }
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-5 sm:p-6"
              >
                <p className="text-xs font-medium text-li-accent-strong">{stat.label}</p>
                <p className="mt-2 text-3xl font-bold tabular-nums text-[#111111] dark:text-white">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">{stat.sub}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                  Reader Account &amp; Paystack Premium Gate Active
                </h2>
                <p className="mt-1 text-sm text-[#5c564e] dark:text-white/65">
                  Opening chapters require a signed-in Reader Account, and Premium chapters unlock automatically once Paystack verifies payment.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('chapters')}
              className="rounded-full px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover shrink-0 cursor-pointer transition-all"
            >
              Manage Chapters
            </button>
          </div>
        </div>
      )}

      {/* Books Catalog Management */}
      {activeTab === 'books' && (
        <section className="animate-enter-2 space-y-3">
          {BOOKS.map((book) => {
            const remote = remoteBooks.find((r) => r.slug === book.slug);
            const busy = busyBookSlug === book.slug;
            const priceBusy = busyPriceSlug === book.slug;
            const activePriceKobo = getBookPriceKobo(
              book.slug,
              typeof remote?.price_kobo === 'number' ? { [book.slug]: remote.price_kobo } : undefined
            );

            return (
              <article
                key={book.slug}
                className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <img
                    src={book.cover}
                    alt={`${book.title} cover`}
                    className="w-14 aspect-[2/3] rounded-md object-cover shrink-0 shadow-sm"
                  />
                  <div className="min-w-0">
                    <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white truncate">
                      {book.title}
                    </h2>
                    <p className="text-xs text-[#6f6a62] dark:text-white/55">
                      {book.genres.join(' · ')} · {book.statusLabel} ·{' '}
                      {formatNairaFromKobo(activePriceKobo)}
                    </p>
                    <p className="mt-1 text-xs text-[#5c564e] dark:text-white/70">
                      Database record:{' '}
                      <span className="font-medium text-[#111111] dark:text-white">
                        {remote ? remote.publication_status : 'Not synced yet'}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.045] dark:bg-white/[0.07] px-3 py-1">
                    <label
                      htmlFor={`price-${book.slug}`}
                      className="text-[11px] font-medium text-[#6f6a62] dark:text-white/60"
                    >
                      ₦
                    </label>
                    <input
                      id={`price-${book.slug}`}
                      type="number"
                      min={100}
                      max={1000000}
                      value={priceDrafts[book.slug] ?? String(Math.round(activePriceKobo / 100))}
                      onChange={(e) =>
                        setPriceDrafts((prev) => ({ ...prev, [book.slug]: e.target.value }))
                      }
                      aria-label={`Price in Naira for ${book.title}`}
                      className="w-20 bg-transparent text-xs font-mono tabular-nums text-[#111111] dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={priceBusy}
                      onClick={() => void handleSaveBookPrice(book.slug, book.title, remote)}
                      className="rounded-full px-2.5 py-1 text-[11px] font-semibold bg-li-accent/18 text-li-accent-strong hover:bg-li-accent/28 cursor-pointer disabled:opacity-60"
                    >
                      {priceBusy ? 'Saving…' : 'Set Price'}
                    </button>
                  </div>

                  <Link
                    to={`/books/${book.slug}`}
                    className="rounded-full px-4 py-2 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-colors"
                  >
                    View Page
                  </Link>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSyncOrToggleBook(book.slug, book.title, remote)}
                    className="rounded-full px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all cursor-pointer disabled:opacity-60"
                  >
                    {!remote
                      ? 'Sync to Database'
                      : remote.publication_status === 'published'
                        ? 'Set as Draft'
                        : 'Publish Book'}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Chapter Publisher */}
      {activeTab === 'chapters' && (
        <div className="animate-enter-2 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <section className="lg:col-span-5 min-w-0 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-6 sm:p-7">
            <div className="flex items-center gap-2 mb-4">
              <Plus className="w-4 h-4 text-li-accent-strong" />
              <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                Publish New Chapter
              </h2>
            </div>

            <form onSubmit={handleCreateChapter} className="space-y-4">
              <div>
                <label
                  htmlFor="adminBookSelect"
                  className="block text-xs font-medium text-[#5c564e] dark:text-white/70 mb-1.5"
                >
                  Target Book
                </label>
                <SelectMenu
                  id="adminBookSelect"
                  value={selectedBookId}
                  onChange={setSelectedBookId}
                  placeholder="No synced books yet"
                  options={remoteBooks.map((b) => ({ value: b.id, label: b.title }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="chapterNum"
                    className="block text-xs font-medium text-[#5c564e] dark:text-white/70 mb-1.5"
                  >
                    Chapter #
                  </label>
                  <input
                    id="chapterNum"
                    type="number"
                    min={1}
                    value={chapterNumber}
                    onChange={(e) => setChapterNumber(e.target.value)}
                    className="w-full rounded-lg px-3.5 py-2.5 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="chapterSlugInput"
                    className="block text-xs font-medium text-[#5c564e] dark:text-white/70 mb-1.5"
                  >
                    URL Slug
                  </label>
                  <input
                    id="chapterSlugInput"
                    type="text"
                    value={chapterSlug}
                    onChange={(e) => setChapterSlug(e.target.value)}
                    placeholder={`chapter-${chapterNumber || '1'}`}
                    className="w-full rounded-lg px-3.5 py-2.5 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="chapterTitleInput"
                  className="block text-xs font-medium text-[#5c564e] dark:text-white/70 mb-1.5"
                >
                  Chapter Title
                </label>
                <input
                  id="chapterTitleInput"
                  type="text"
                  required
                  value={chapterTitle}
                  onChange={(e) => setChapterTitle(e.target.value)}
                  placeholder="Enter chapter title"
                  className="w-full rounded-lg px-3.5 py-2.5 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="chapterAccessSelect"
                    className="block text-xs font-medium text-[#5c564e] dark:text-white/70 mb-1.5"
                  >
                    Reader Tier
                  </label>
                  <SelectMenu
                    id="chapterAccessSelect"
                    value={chapterAccess}
                    onChange={(val) => setChapterAccess(val as 'free' | 'premium')}
                    options={[
                      { value: 'free', label: 'Reader Account (Free)' },
                      { value: 'premium', label: 'Premium Reserved' }
                    ]}
                  />
                </div>
                <div>
                  <label
                    htmlFor="chapterStatusSelect"
                    className="block text-xs font-medium text-[#5c564e] dark:text-white/70 mb-1.5"
                  >
                    Visibility
                  </label>
                  <SelectMenu
                    id="chapterStatusSelect"
                    value={chapterPubStatus}
                    onChange={(val) =>
                      setChapterPubStatus(val as 'published_public' | 'draft')
                    }
                    options={[
                      { value: 'published_public', label: 'Published' },
                      { value: 'draft', label: 'Draft' }
                    ]}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="chapterContentInput"
                  className="block text-xs font-medium text-[#5c564e] dark:text-white/70 mb-1.5"
                >
                  Story Text (separate paragraphs with a blank line)
                </label>
                <textarea
                  id="chapterContentInput"
                  rows={7}
                  required
                  value={chapterContent}
                  onChange={(e) => setChapterContent(e.target.value)}
                  placeholder="Write or paste the chapter prose here..."
                  className="w-full rounded-lg px-4 py-3 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingChapter}
                className="w-full rounded-full py-3 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all cursor-pointer disabled:opacity-60"
              >
                {savingChapter ? 'Saving Chapter…' : 'Save & Publish Chapter'}
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 min-w-0 space-y-3">
            <div className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-6 sm:p-7">
              <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                Database Chapters ({remoteChapters.length})
              </h2>
              <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">
                Live chapters stored in Supabase and served inside the Reading Room.
              </p>

              {remoteChapters.length === 0 ? (
                <p className="mt-6 text-sm text-[#6f6a62] dark:text-white/60">
                  No database chapters found yet.
                </p>
              ) : (
                <div className="mt-5 space-y-3">
                  {remoteChapters.map((ch) => (
                    <article
                      key={ch.id}
                      className="rounded-lg bg-black/[0.03] dark:bg-white/[0.05] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-li-accent-strong">
                          {bookTitleById.get(ch.book_id) || 'Book'} · Chapter {ch.chapter_number}
                        </p>
                        <h3 className="font-serif text-xl font-medium text-[#111111] dark:text-white truncate">
                          {ch.title}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleChapterPub(ch)}
                          className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                            ch.publication_status === 'published_public'
                              ? 'bg-li-accent text-li-accent-fg'
                              : 'bg-black/[0.06] dark:bg-white/[0.1] text-[#6f6a62] dark:text-white/70'
                          }`}
                        >
                          {ch.publication_status === 'published_public' ? 'Published' : 'Draft'}
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleToggleChapterAccess(ch)}
                          className="rounded-full px-3 py-1 text-xs font-medium bg-black/[0.06] dark:bg-white/[0.1] text-[#111111] dark:text-white cursor-pointer"
                        >
                          {ch.access_level === 'free' ? 'Free Tier' : 'Premium'}
                        </button>

                        {confirmDeleteId === ch.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleDeleteChapter(ch.id)}
                              className="rounded-full px-3 py-1 text-xs font-semibold bg-red-600 text-white cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-full px-2.5 py-1 text-xs text-[#6f6a62] dark:text-white/60 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(ch.id)}
                            aria-label={`Delete ${ch.title}`}
                            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Readers & Access */}
      {activeTab === 'readers' && (
        <div className="animate-enter-2 space-y-4">
          <section className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                  Registered Reader Accounts ({profiles.length})
                </h2>
                <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">
                  {isSuperAdmin
                    ? 'As Super Admin, you can promote trusted accounts to Admin or return them to Reader access.'
                    : 'Only the Super Admin can assign or revoke Admin roles.'}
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

                  return (
                    <div
                      key={profile.id}
                      className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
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
                        <span className="rounded-full px-3 py-1 text-[11px] font-medium bg-li-accent/15 text-li-accent-strong">
                          {normalizedRole === 'super_admin'
                            ? 'Super Admin'
                            : normalizedRole === 'admin'
                              ? 'Admin'
                              : 'Reader'}
                        </span>

                        {isSuperAdmin && !isTargetSuper && !isSelf && (
                          normalizedRole === 'admin' ? (
                            <button
                              type="button"
                              disabled={roleBusy}
                              onClick={() => void handleAssignUserRole(profile, 'reader')}
                              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium bg-red-500/10 text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/18 cursor-pointer disabled:opacity-60"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              <span>{roleBusy ? 'Updating…' : 'Revoke Admin'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={roleBusy}
                              onClick={() => void handleAssignUserRole(profile, 'admin')}
                              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer disabled:opacity-60"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>{roleBusy ? 'Updating…' : 'Make Admin'}</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Paystack Payments & Unlocks */}
          <section className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-6 sm:p-8 space-y-4">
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
                Run the SQL Setup block below in Supabase Dashboard → SQL Editor to create the{' '}
                <span className="font-mono">book_purchases</span> table and enable automatic Paystack unlocks.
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

          <section className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-6 sm:p-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                  Signup Trigger, Super Admin &amp; Paystack Database SQL
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5c564e] dark:text-white/65">
                  Configures Super Admin role assignment, fixes &ldquo;Database error saving new user&rdquo; on registration, and sets up Paystack{' '}
                  <span className="font-mono">book_purchases</span> + premium chapter RLS. Copy and run once in{' '}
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
                <span>{sqlCopied ? 'Copied SQL' : 'Copy SQL Fix'}</span>
              </button>
            </div>
            <pre className="rounded-lg bg-black/[0.04] dark:bg-black/60 p-4 text-[11px] leading-relaxed text-[#111111] dark:text-white/80 overflow-x-auto max-h-56">
              <code>{SUPABASE_PERMISSIONS_SQL}</code>
            </pre>
          </section>
        </div>
      )}

      {/* Customer Service Tickets */}
      {activeTab === 'support' && (
        <section className="animate-enter-2 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-6 sm:p-8 space-y-5">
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

          {supportNeedsSql && (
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
    </div>
  );
}
