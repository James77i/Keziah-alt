export type RoomKind = 'group' | 'channel' | 'dm';

export interface CommunityRoom {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: RoomKind;
  book_slug: string | null;
  created_by: string | null;
  created_at: string;
}

export interface CommunityRoomMember {
  room_id: string;
  user_id: string;
  role: 'member' | 'moderator';
  muted: boolean;
  joined_at: string;
  last_delivered_at?: string | null;
  last_read_at?: string | null;
}

export interface CommunityPost {
  id: string;
  author_id: string;
  author_name: string;
  author_avatar: string | null;
  topic: string;
  content: string;
  poll_question: string | null;
  poll_options: string[] | null;
  is_pinned: boolean;
  created_at: string;
}

export interface CommunityComment {
  id: string;
  post_id: string;
  author_id: string;
  author_name: string;
  author_avatar: string | null;
  content: string;
  created_at: string;
}

export interface CommunityReaction {
  id: string;
  target_type: 'post' | 'message';
  target_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
}

export interface CommunityPollVote {
  post_id: string;
  user_id: string;
  option_index: number;
  created_at: string;
}

export interface CommunityMessage {
  id: string;
  room_id: string;
  author_id: string;
  author_name: string;
  author_avatar: string | null;
  content: string;
  reply_to_id: string | null;
  is_pinned: boolean;
  created_at: string;
  edited_at?: string | null;
  forwarded_from?: string | null;
}

export interface CommunityReader {
  id: string;
  display_name: string;
  avatar_url: string | null;
  last_seen_at?: string | null;
}

export interface CommunityPresenceRow {
  user_id: string;
  last_seen_at: string;
  is_online: boolean;
}

export const FEED_TOPICS = [
  'All',
  'Crimson Trails',
  'Broken Hearts',
  'Poetry',
  'General'
] as const;

export const FEED_REACTION_EMOJIS = [
  { emoji: '❤️', label: 'Love' },
  { emoji: '🔥', label: 'Fire' },
  { emoji: '📖', label: 'Good Read' },
  { emoji: '✨', label: 'Inspiring' }
] as const;

export const CHAT_QUICK_REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '🙏'] as const;

export const CHAT_COMPOSER_EMOJIS = [
  '❤️', '🔥', '😂', '😊', '🥹', '👏', '📖', '✨', '👍', '🙏', '😮', '😢', '🤔', '🎉', '🖋️', '🌙'
] as const;

export function sanitizeCommunityText(raw: string, maxLen: number): string {
  const cleaned = Array.from(raw)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127);
    })
    .join('');
  return cleaned.trim().slice(0, maxLen);
}

export function sanitizeCommunityAvatar(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatChatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit'
  });
}

export function formatChatDateDivider(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayDiff = Math.round((startOfToday - startOfTarget) / 86400000);
  if (dayDiff === 0) return 'Today';
  if (dayDiff === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric'
  });
}

export function formatLastSeen(iso: string | null | undefined): string {
  if (!iso) return 'Offline';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Offline';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'last seen just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `last seen ${diffMin}m ago`;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayDiff = Math.round((startOfToday - startOfTarget) / 86400000);
  const timeStr = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

  if (dayDiff === 0) return `last seen today at ${timeStr}`;
  if (dayDiff === 1) return `last seen yesterday at ${timeStr}`;
  return `last seen ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

export function getDmPartnerId(slug: string, currentUserId: string): string | null {
  if (!slug.startsWith('dm-')) return null;
  const rawPair = slug.slice(3);
  const parts = rawPair.split('--');
  if (parts.length !== 2) return null;
  return parts[0] === currentUserId ? parts[1] : parts[0];
}

export const COMMUNITY_SQL_SETUP = `-- Run once in Supabase Dashboard -> SQL Editor
grant usage on schema public to authenticated;

create or replace function public.is_luminous_admin()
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
        and p.role = 'admin'
    );
$$;

revoke all on function public.is_luminous_admin() from public;
grant execute on function public.is_luminous_admin() to anon, authenticated;

create table if not exists public.community_rooms (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  kind text not null check (kind in ('group', 'channel', 'dm')),
  book_slug text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.community_room_members (
  room_id uuid not null references public.community_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'moderator')),
  muted boolean not null default false,
  joined_at timestamptz not null default now(),
  last_delivered_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

alter table public.community_room_members add column if not exists last_delivered_at timestamptz not null default now();
alter table public.community_room_members add column if not exists last_read_at timestamptz not null default now();

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default 'Reader',
  author_avatar text,
  topic text not null default 'General',
  content text not null,
  poll_question text,
  poll_options jsonb,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default 'Reader',
  author_avatar text,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.community_reactions (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('post', 'message')),
  target_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (target_type, target_id, user_id, emoji)
);

create table if not exists public.community_poll_votes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  option_index integer not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.community_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.community_rooms(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default 'Reader',
  author_avatar text,
  content text not null,
  reply_to_id uuid references public.community_messages(id) on delete set null,
  is_pinned boolean not null default false,
  edited_at timestamptz,
  forwarded_from text,
  created_at timestamptz not null default now()
);

alter table public.community_messages add column if not exists edited_at timestamptz;
alter table public.community_messages add column if not exists forwarded_from text;

create table if not exists public.community_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  is_online boolean not null default true
);

grant select, insert, update, delete on table
  public.community_rooms,
  public.community_room_members,
  public.community_posts,
  public.community_comments,
  public.community_reactions,
  public.community_poll_votes,
  public.community_messages,
  public.community_presence
to authenticated;
grant usage, select on all sequences in schema public to authenticated;

create or replace function public.is_community_member(target_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.community_room_members m
    where m.room_id = target_room_id
      and m.user_id = auth.uid()
  );
$$;

revoke all on function public.is_community_member(uuid) from public;
grant execute on function public.is_community_member(uuid) to authenticated;

create or replace function public.list_community_readers()
returns table (id uuid, display_name text, avatar_url text)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    coalesce(nullif(trim(p.display_name), ''), 'Reader') as display_name,
    p.avatar_url
  from public.profiles p
  order by p.created_at desc nulls last
  limit 100;
$$;

revoke all on function public.list_community_readers() from public;
grant execute on function public.list_community_readers() to authenticated;

-- RLS Policies
alter table public.community_rooms enable row level security;
drop policy if exists "rooms_select" on public.community_rooms;
create policy "rooms_select" on public.community_rooms
  for select to authenticated
  using (
    kind in ('group', 'channel')
    or created_by = auth.uid()
    or public.is_community_member(id)
    or public.is_luminous_admin()
  );
drop policy if exists "rooms_insert" on public.community_rooms;
create policy "rooms_insert" on public.community_rooms
  for insert to authenticated
  with check (
    (kind = 'dm' and created_by = auth.uid())
    or public.is_luminous_admin()
  );
drop policy if exists "rooms_admin_update" on public.community_rooms;
create policy "rooms_admin_update" on public.community_rooms
  for update to authenticated
  using (public.is_luminous_admin())
  with check (public.is_luminous_admin());
drop policy if exists "rooms_admin_delete" on public.community_rooms;
create policy "rooms_admin_delete" on public.community_rooms
  for delete to authenticated
  using (public.is_luminous_admin());

alter table public.community_room_members enable row level security;
drop policy if exists "members_select" on public.community_room_members;
create policy "members_select" on public.community_room_members
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_community_member(room_id)
    or public.is_luminous_admin()
  );
drop policy if exists "members_insert" on public.community_room_members;
create policy "members_insert" on public.community_room_members
  for insert to authenticated
  with check (
    (
      user_id = auth.uid()
      and exists (
        select 1 from public.community_rooms r
        where r.id = room_id and r.kind in ('group', 'channel')
      )
    )
    or exists (
      select 1 from public.community_rooms r
      where r.id = room_id and r.kind = 'dm' and r.created_by = auth.uid()
    )
    or public.is_luminous_admin()
  );
drop policy if exists "members_update" on public.community_room_members;
create policy "members_update" on public.community_room_members
  for update to authenticated
  using (user_id = auth.uid() or public.is_luminous_admin())
  with check (user_id = auth.uid() or public.is_luminous_admin());
drop policy if exists "members_delete" on public.community_room_members;
create policy "members_delete" on public.community_room_members
  for delete to authenticated
  using (user_id = auth.uid() or public.is_luminous_admin());

alter table public.community_posts enable row level security;
drop policy if exists "posts_select" on public.community_posts;
create policy "posts_select" on public.community_posts
  for select to authenticated using (true);
drop policy if exists "posts_insert" on public.community_posts;
create policy "posts_insert" on public.community_posts
  for insert to authenticated
  with check (author_id = auth.uid() and (is_pinned = false or public.is_luminous_admin()));
drop policy if exists "posts_update" on public.community_posts;
create policy "posts_update" on public.community_posts
  for update to authenticated
  using (author_id = auth.uid() or public.is_luminous_admin())
  with check (author_id = auth.uid() or public.is_luminous_admin());
drop policy if exists "posts_delete" on public.community_posts;
create policy "posts_delete" on public.community_posts
  for delete to authenticated
  using (author_id = auth.uid() or public.is_luminous_admin());

alter table public.community_comments enable row level security;
drop policy if exists "comments_select" on public.community_comments;
create policy "comments_select" on public.community_comments
  for select to authenticated using (true);
drop policy if exists "comments_insert" on public.community_comments;
create policy "comments_insert" on public.community_comments
  for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "comments_delete" on public.community_comments;
create policy "comments_delete" on public.community_comments
  for delete to authenticated
  using (author_id = auth.uid() or public.is_luminous_admin());

alter table public.community_reactions enable row level security;
drop policy if exists "reactions_select" on public.community_reactions;
create policy "reactions_select" on public.community_reactions
  for select to authenticated using (true);
drop policy if exists "reactions_insert" on public.community_reactions;
create policy "reactions_insert" on public.community_reactions
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "reactions_delete" on public.community_reactions;
create policy "reactions_delete" on public.community_reactions
  for delete to authenticated
  using (user_id = auth.uid() or public.is_luminous_admin());

alter table public.community_poll_votes enable row level security;
drop policy if exists "poll_votes_select" on public.community_poll_votes;
create policy "poll_votes_select" on public.community_poll_votes
  for select to authenticated using (true);
drop policy if exists "poll_votes_insert" on public.community_poll_votes;
create policy "poll_votes_insert" on public.community_poll_votes
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "poll_votes_update" on public.community_poll_votes;
create policy "poll_votes_update" on public.community_poll_votes
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

alter table public.community_messages enable row level security;
drop policy if exists "messages_select" on public.community_messages;
create policy "messages_select" on public.community_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.community_rooms r
      where r.id = room_id
        and (
          r.kind in ('group', 'channel')
          or r.created_by = auth.uid()
          or public.is_community_member(r.id)
        )
    )
    or public.is_luminous_admin()
  );
drop policy if exists "messages_insert" on public.community_messages;
create policy "messages_insert" on public.community_messages
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1 from public.community_rooms r
      where r.id = room_id
        and (
          r.kind = 'group'
          or (r.kind = 'dm' and (r.created_by = auth.uid() or public.is_community_member(r.id)))
          or (r.kind = 'channel' and public.is_luminous_admin())
        )
    )
  );
drop policy if exists "messages_update" on public.community_messages;
create policy "messages_update" on public.community_messages
  for update to authenticated
  using (author_id = auth.uid() or public.is_luminous_admin())
  with check (author_id = auth.uid() or public.is_luminous_admin());
drop policy if exists "messages_delete" on public.community_messages;
create policy "messages_delete" on public.community_messages
  for delete to authenticated
  using (author_id = auth.uid() or public.is_luminous_admin());

alter table public.community_presence enable row level security;
drop policy if exists "presence_select" on public.community_presence;
create policy "presence_select" on public.community_presence
  for select to authenticated using (true);
drop policy if exists "presence_insert" on public.community_presence;
create policy "presence_insert" on public.community_presence
  for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "presence_update" on public.community_presence;
create policy "presence_update" on public.community_presence
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Starter Channels & Book Club Groups
insert into public.community_rooms (slug, name, description, kind, book_slug)
values
  ('author-dispatches', 'M.L. Author Dispatches', 'Official announcements, behind-the-scenes notes, and writing updates from M.L.', 'channel', null),
  ('chapter-releases', 'New Chapter Alerts', 'Instant release alerts whenever new chapters, poems, or albums go live.', 'channel', null),
  ('crimson-trails-club', 'Crimson Trails Book Club', 'Live theories, character discussions, and chapter reactions for Crimson Trails.', 'group', 'crimson-trails'),
  ('broken-hearts-circle', 'Broken Hearts Readers', 'Discuss Zenya Smith''s story, twists, and favorite lines in real time.', 'group', 'broken-hearts'),
  ('poetry-prose-lounge', 'Poetry & Prose Lounge', 'Share reflections on verse, photography, and creative writing.', 'group', null)
on conflict (slug) do nothing;

-- Enable Supabase Realtime
do $$ begin alter publication supabase_realtime add table public.community_posts; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_comments; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_reactions; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_poll_votes; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_messages; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_rooms; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_room_members; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_presence; exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';`;
