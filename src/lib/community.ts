import { sanitizeAvatarUrl } from './avatar';

export type RoomKind = 'group' | 'channel' | 'dm';
export type GroupMemberRole = 'member' | 'moderator' | 'admin';

export interface CommunityRoom {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: RoomKind;
  book_slug: string | null;
  created_by: string | null;
  created_at: string;
  is_private?: boolean;
  invite_code?: string | null;
  only_admins_send?: boolean;
  group_avatar_url?: string | null;
}

export interface DiscoverableGroup {
  id: string;
  slug: string;
  name: string;
  description: string;
  member_count: number;
  is_member: boolean;
  only_admins_send: boolean;
  group_avatar_url?: string | null;
}

export interface CommunityRoomMember {
  room_id: string;
  user_id: string;
  role: GroupMemberRole;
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
  is_encrypted?: boolean;
  is_system?: boolean;
}

export interface CommunityReader {
  id: string;
  display_name: string;
  avatar_url: string | null;
  last_seen_at?: string | null;
  public_key_jwk?: JsonWebKey | null;
  fingerprint?: string | null;
}

export interface CommunityRoomKeyRow {
  room_id: string;
  user_id: string;
  sender_id: string;
  wrapped_key: string;
  iv: string;
  key_version: number;
  created_at?: string;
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
  return sanitizeAvatarUrl(raw);
}

export function generateInviteCode(length = 10): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => alphabet[b % alphabet.length])
    .join('');
}

export function buildGroupInviteUrl(code: string): string {
  if (typeof window === 'undefined') return `/community?invite=${encodeURIComponent(code)}`;
  return `${window.location.origin}/community?invite=${encodeURIComponent(code)}`;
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
-- Upgrades Community Hub to STRICT End-to-End Encrypted (E2EE) Private Messaging
-- & WhatsApp-style Group Chat. NO admin backdoor exists for DMs or private groups!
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
        and p.role in ('admin', 'super_admin')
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
  is_private boolean not null default false,
  invite_code text unique,
  only_admins_send boolean not null default false,
  group_avatar_url text,
  created_at timestamptz not null default now()
);

alter table public.community_rooms add column if not exists is_private boolean not null default false;
alter table public.community_rooms add column if not exists invite_code text unique;
alter table public.community_rooms add column if not exists only_admins_send boolean not null default false;
alter table public.community_rooms add column if not exists group_avatar_url text;

-- Ensure existing groups have CSPRNG-safe invite codes
update public.community_rooms
set invite_code = encode(gen_random_bytes(8), 'hex')
where kind = 'group' and invite_code is null;

create table if not exists public.community_room_members (
  room_id uuid not null references public.community_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member',
  muted boolean not null default false,
  joined_at timestamptz not null default now(),
  last_delivered_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

alter table public.community_room_members add column if not exists last_delivered_at timestamptz not null default now();
alter table public.community_room_members add column if not exists last_read_at timestamptz not null default now();
alter table public.community_room_members drop constraint if exists community_room_members_role_check;
alter table public.community_room_members
  add constraint community_room_members_role_check check (role in ('member', 'moderator', 'admin'));

-- E2EE Public Identity Keys (private keys stay strictly in each user's browser)
create table if not exists public.user_public_keys (
  user_id uuid primary key references auth.users(id) on delete cascade,
  public_key_jwk jsonb not null,
  fingerprint text not null default '',
  updated_at timestamptz not null default now()
);

-- Wrapped per-member AES-256-GCM Group Keys (one ciphertext copy per member)
create table if not exists public.community_room_keys (
  room_id uuid not null references public.community_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  wrapped_key text not null,
  iv text not null,
  key_version integer not null default 1,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id, key_version)
);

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
  is_encrypted boolean not null default false,
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.community_messages add column if not exists edited_at timestamptz;
alter table public.community_messages add column if not exists forwarded_from text;
alter table public.community_messages add column if not exists is_encrypted boolean not null default false;
alter table public.community_messages add column if not exists is_system boolean not null default false;

create table if not exists public.community_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  is_online boolean not null default true
);

grant select, insert, update, delete on table
  public.community_rooms,
  public.community_room_members,
  public.user_public_keys,
  public.community_room_keys,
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

create or replace function public.is_room_admin(target_room_id uuid)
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
      and m.role in ('admin', 'moderator')
  );
$$;

revoke all on function public.is_room_admin(uuid) from public;
grant execute on function public.is_room_admin(uuid) to authenticated;

-- List readers WITH public E2EE keys (never exposes private keys or emails)
drop function if exists public.list_community_readers();
create or replace function public.list_community_readers()
returns table (
  id uuid,
  display_name text,
  avatar_url text,
  public_key_jwk jsonb,
  fingerprint text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    coalesce(nullif(trim(p.display_name), ''), 'Reader') as display_name,
    p.avatar_url,
    k.public_key_jwk,
    k.fingerprint
  from public.profiles p
  left join public.user_public_keys k on k.user_id = p.id
  order by p.created_at desc nulls last
  limit 150;
$$;

revoke all on function public.list_community_readers() from public;
grant execute on function public.list_community_readers() to authenticated;

-- Discover public groups so readers can browse & join without seeing messages before joining
create or replace function public.list_discoverable_groups()
returns table (
  id uuid,
  slug text,
  name text,
  description text,
  member_count bigint,
  is_member boolean,
  only_admins_send boolean,
  group_avatar_url text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    r.id,
    r.slug,
    r.name,
    r.description,
    (select count(*) from public.community_room_members m where m.room_id = r.id) as member_count,
    exists (
      select 1 from public.community_room_members m2
      where m2.room_id = r.id and m2.user_id = auth.uid()
    ) as is_member,
    r.only_admins_send,
    r.group_avatar_url
  from public.community_rooms r
  where r.kind = 'group' and r.is_private = false
  order by r.created_at asc;
$$;

revoke all on function public.list_discoverable_groups() from public;
grant execute on function public.list_discoverable_groups() to authenticated;

-- Atomic DM creation (only the 2 addressed users are members)
create or replace function public.create_dm_room(p_partner_id uuid, p_name text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_pair text;
  v_slug text;
  v_room_id uuid;
begin
  if v_me is null then raise exception 'Authentication required.'; end if;
  if p_partner_id is null or p_partner_id = v_me then raise exception 'Invalid recipient.'; end if;

  if v_me::text < p_partner_id::text then
    v_pair := v_me::text || '--' || p_partner_id::text;
  else
    v_pair := p_partner_id::text || '--' || v_me::text;
  end if;
  v_slug := 'dm-' || v_pair;

  select id into v_room_id from public.community_rooms where slug = v_slug;
  if v_room_id is null then
    insert into public.community_rooms (slug, name, description, kind, created_by, is_private)
    values (v_slug, coalesce(nullif(trim(p_name), ''), 'Direct Message'), 'End-to-end encrypted direct message', 'dm', v_me, true)
    returning id into v_room_id;
  end if;

  insert into public.community_room_members (room_id, user_id, role)
  values (v_room_id, v_me, 'member'), (v_room_id, p_partner_id, 'member')
  on conflict (room_id, user_id) do nothing;

  return v_room_id;
end;
$$;

revoke all on function public.create_dm_room(uuid, text) from public;
grant execute on function public.create_dm_room(uuid, text) to authenticated;

-- Atomic WhatsApp-style Group creation (any reader can create a group & add initial members)
create or replace function public.create_group_room(
  p_name text,
  p_description text default '',
  p_is_private boolean default false,
  p_only_admins_send boolean default false,
  p_member_ids uuid[] default array[]::uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_name text := left(trim(coalesce(p_name, '')), 80);
  v_desc text := left(trim(coalesce(p_description, '')), 200);
  v_slug text;
  v_room_id uuid;
  v_uid uuid;
  v_my_name text;
begin
  if v_me is null then raise exception 'Authentication required.'; end if;
  if v_name = '' then raise exception 'Group name is required.'; end if;

  v_slug := 'grp-' || lower(regexp_replace(v_name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || encode(gen_random_bytes(3), 'hex');

  insert into public.community_rooms (
    slug, name, description, kind, created_by, is_private, only_admins_send, invite_code
  )
  values (
    v_slug, v_name, coalesce(nullif(v_desc, ''), 'Encrypted group circle'), 'group', v_me,
    coalesce(p_is_private, false), coalesce(p_only_admins_send, false), encode(gen_random_bytes(8), 'hex')
  )
  returning id into v_room_id;

  insert into public.community_room_members (room_id, user_id, role)
  values (v_room_id, v_me, 'admin')
  on conflict (room_id, user_id) do update set role = 'admin';

  if p_member_ids is not null then
    foreach v_uid in array p_member_ids loop
      if v_uid is not null and v_uid <> v_me then
        insert into public.community_room_members (room_id, user_id, role)
        values (v_room_id, v_uid, 'member')
        on conflict (room_id, user_id) do nothing;
      end if;
    end loop;
  end if;

  select coalesce(nullif(trim(display_name), ''), 'Reader') into v_my_name from public.profiles where id = v_me;
  insert into public.community_messages (room_id, author_id, author_name, content, is_system, is_encrypted)
  values (v_room_id, v_me, coalesce(v_my_name, 'Reader'), coalesce(v_my_name, 'Reader') || ' created this encrypted group.', true, false);

  return v_room_id;
end;
$$;

revoke all on function public.create_group_room(text, text, boolean, boolean, uuid[]) from public;
grant execute on function public.create_group_room(text, text, boolean, boolean, uuid[]) to authenticated;

-- Join a public group directly
create or replace function public.join_public_group(target_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_room public.community_rooms%rowtype;
  v_my_name text;
  v_inserted integer;
begin
  if v_me is null then raise exception 'Authentication required.'; end if;
  select * into v_room from public.community_rooms where id = target_room_id;
  if not found or v_room.kind <> 'group' or v_room.is_private then
    raise exception 'This group requires an invite link to join.';
  end if;

  insert into public.community_room_members (room_id, user_id, role)
  values (target_room_id, v_me, 'member')
  on conflict (room_id, user_id) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    select coalesce(nullif(trim(display_name), ''), 'Reader') into v_my_name from public.profiles where id = v_me;
    insert into public.community_messages (room_id, author_id, author_name, content, is_system, is_encrypted)
    values (target_room_id, v_me, coalesce(v_my_name, 'Reader'), coalesce(v_my_name, 'Reader') || ' joined the group.', true, false);
  end if;
  return true;
end;
$$;

revoke all on function public.join_public_group(uuid) from public;
grant execute on function public.join_public_group(uuid) to authenticated;

-- Join any group via its secret WhatsApp invite code
create or replace function public.join_group_by_invite(p_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_room public.community_rooms%rowtype;
  v_my_name text;
  v_inserted integer;
begin
  if v_me is null then raise exception 'Authentication required.'; end if;
  select * into v_room from public.community_rooms
  where kind = 'group' and invite_code = trim(coalesce(p_invite_code, ''));
  if not found then
    raise exception 'Invite link is invalid or has been reset.';
  end if;

  insert into public.community_room_members (room_id, user_id, role)
  values (v_room.id, v_me, 'member')
  on conflict (room_id, user_id) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    select coalesce(nullif(trim(display_name), ''), 'Reader') into v_my_name from public.profiles where id = v_me;
    insert into public.community_messages (room_id, author_id, author_name, content, is_system, is_encrypted)
    values (v_room.id, v_me, coalesce(v_my_name, 'Reader'), coalesce(v_my_name, 'Reader') || ' joined via invite link.', true, false);
  end if;

  return v_room.id;
end;
$$;

revoke all on function public.join_group_by_invite(text) from public;
grant execute on function public.join_group_by_invite(text) to authenticated;

-- Add a member to a group (members can add to open groups; group admins can add to any group)
create or replace function public.add_group_member(target_room_id uuid, target_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_room public.community_rooms%rowtype;
  v_my_name text;
  v_target_name text;
  v_inserted integer;
begin
  if v_me is null then raise exception 'Authentication required.'; end if;
  select * into v_room from public.community_rooms where id = target_room_id and kind = 'group';
  if not found then raise exception 'Group not found.'; end if;
  if not public.is_community_member(target_room_id) then
    raise exception 'You must belong to this group to add members.';
  end if;
  if v_room.only_admins_send and not public.is_room_admin(target_room_id) then
    raise exception 'Only group admins can add members here.';
  end if;

  insert into public.community_room_members (room_id, user_id, role)
  values (target_room_id, target_user_id, 'member')
  on conflict (room_id, user_id) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    select coalesce(nullif(trim(display_name), ''), 'Reader') into v_my_name from public.profiles where id = v_me;
    select coalesce(nullif(trim(display_name), ''), 'Reader') into v_target_name from public.profiles where id = target_user_id;
    insert into public.community_messages (room_id, author_id, author_name, content, is_system, is_encrypted)
    values (target_room_id, v_me, coalesce(v_my_name, 'Reader'), coalesce(v_my_name, 'Reader') || ' added ' || coalesce(v_target_name, 'a reader') || '.', true, false);
  end if;
  return true;
end;
$$;

revoke all on function public.add_group_member(uuid, uuid) from public;
grant execute on function public.add_group_member(uuid, uuid) to authenticated;

-- Remove member (group admins can remove others; any member can remove self/leave)
create or replace function public.remove_group_member(target_room_id uuid, target_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_my_name text;
  v_target_name text;
begin
  if v_me is null then raise exception 'Authentication required.'; end if;
  if target_user_id <> v_me and not public.is_room_admin(target_room_id) then
    raise exception 'Only group admins can remove members.';
  end if;

  select coalesce(nullif(trim(display_name), ''), 'Reader') into v_my_name from public.profiles where id = v_me;
  select coalesce(nullif(trim(display_name), ''), 'Reader') into v_target_name from public.profiles where id = target_user_id;

  delete from public.community_room_members where room_id = target_room_id and user_id = target_user_id;
  delete from public.community_room_keys where room_id = target_room_id and user_id = target_user_id;

  insert into public.community_messages (room_id, author_id, author_name, content, is_system, is_encrypted)
  values (
    target_room_id,
    v_me,
    coalesce(v_my_name, 'Reader'),
    case when target_user_id = v_me then coalesce(v_my_name, 'Reader') || ' left the group.'
         else coalesce(v_my_name, 'Reader') || ' removed ' || coalesce(v_target_name, 'a member') || '.' end,
    true,
    false
  );
  return true;
end;
$$;

revoke all on function public.remove_group_member(uuid, uuid) from public;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;

-- Promote / demote group admin
create or replace function public.set_group_member_role(target_room_id uuid, target_user_id uuid, next_role text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_target_name text;
begin
  if v_me is null then raise exception 'Authentication required.'; end if;
  if not public.is_room_admin(target_room_id) then
    raise exception 'Only group admins can manage group roles.';
  end if;
  if next_role not in ('member', 'admin') then
    raise exception 'Invalid group role.';
  end if;

  update public.community_room_members
  set role = next_role
  where room_id = target_room_id and user_id = target_user_id;

  select coalesce(nullif(trim(display_name), ''), 'Reader') into v_target_name from public.profiles where id = target_user_id;
  insert into public.community_messages (room_id, author_id, author_name, content, is_system, is_encrypted)
  values (
    target_room_id,
    v_me,
    'Group',
    case when next_role = 'admin' then coalesce(v_target_name, 'Member') || ' is now a group admin.'
         else coalesce(v_target_name, 'Member') || ' is no longer a group admin.' end,
    true,
    false
  );
  return true;
end;
$$;

revoke all on function public.set_group_member_role(uuid, uuid, text) from public;
grant execute on function public.set_group_member_role(uuid, uuid, text) to authenticated;

-- Reset WhatsApp-style invite link code
create or replace function public.rotate_group_invite_code(target_room_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if not public.is_room_admin(target_room_id) then
    raise exception 'Only group admins can reset the invite link.';
  end if;
  v_code := encode(gen_random_bytes(8), 'hex');
  update public.community_rooms set invite_code = v_code where id = target_room_id and kind = 'group';
  return v_code;
end;
$$;

revoke all on function public.rotate_group_invite_code(uuid) from public;
grant execute on function public.rotate_group_invite_code(uuid) to authenticated;

-- ========== STRICT PRIVACY RLS POLICIES (ZERO ADMIN BACKDOOR FOR DMs / GROUPS) ==========

alter table public.user_public_keys enable row level security;
drop policy if exists "pubkeys_select" on public.user_public_keys;
create policy "pubkeys_select" on public.user_public_keys
  for select to authenticated using (true);
drop policy if exists "pubkeys_upsert" on public.user_public_keys;
create policy "pubkeys_upsert" on public.user_public_keys
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "pubkeys_update" on public.user_public_keys;
create policy "pubkeys_update" on public.user_public_keys
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.community_room_keys enable row level security;
drop policy if exists "room_keys_select" on public.community_room_keys;
create policy "room_keys_select" on public.community_room_keys
  for select to authenticated
  using (user_id = auth.uid() and public.is_community_member(room_id));
drop policy if exists "room_keys_insert" on public.community_room_keys;
create policy "room_keys_insert" on public.community_room_keys
  for insert to authenticated
  with check (sender_id = auth.uid() and public.is_community_member(room_id));
drop policy if exists "room_keys_update" on public.community_room_keys;
create policy "room_keys_update" on public.community_room_keys
  for update to authenticated
  using (sender_id = auth.uid() and public.is_community_member(room_id))
  with check (sender_id = auth.uid() and public.is_community_member(room_id));

alter table public.community_rooms enable row level security;
drop policy if exists "rooms_select" on public.community_rooms;
create policy "rooms_select" on public.community_rooms
  for select to authenticated
  using (
    kind = 'channel'
    or public.is_community_member(id)
    or (kind = 'group' and is_private = false)
  );
drop policy if exists "rooms_insert" on public.community_rooms;
create policy "rooms_insert" on public.community_rooms
  for insert to authenticated
  with check (
    (kind in ('dm', 'group') and created_by = auth.uid())
    or (kind = 'channel' and public.is_luminous_admin())
  );
drop policy if exists "rooms_admin_update" on public.community_rooms;
create policy "rooms_admin_update" on public.community_rooms
  for update to authenticated
  using (
    (kind = 'group' and public.is_room_admin(id))
    or (kind = 'channel' and public.is_luminous_admin())
  )
  with check (
    (kind = 'group' and public.is_room_admin(id))
    or (kind = 'channel' and public.is_luminous_admin())
  );
drop policy if exists "rooms_admin_delete" on public.community_rooms;
create policy "rooms_admin_delete" on public.community_rooms
  for delete to authenticated
  using (
    (kind = 'group' and public.is_room_admin(id))
    or (kind = 'channel' and public.is_luminous_admin())
  );

alter table public.community_room_members enable row level security;
drop policy if exists "members_select" on public.community_room_members;
create policy "members_select" on public.community_room_members
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_community_member(room_id)
  );
drop policy if exists "members_insert" on public.community_room_members;
create policy "members_insert" on public.community_room_members
  for insert to authenticated
  with check (
    (
      user_id = auth.uid()
      and exists (
        select 1 from public.community_rooms r
        where r.id = room_id and (r.kind = 'channel' or (r.kind = 'group' and r.is_private = false))
      )
    )
    or exists (
      select 1 from public.community_rooms r
      where r.id = room_id and r.kind = 'group' and public.is_room_admin(r.id)
    )
  );
drop policy if exists "members_update" on public.community_room_members;
create policy "members_update" on public.community_room_members
  for update to authenticated
  using (user_id = auth.uid() or public.is_room_admin(room_id))
  with check (user_id = auth.uid() or public.is_room_admin(room_id));
drop policy if exists "members_delete" on public.community_room_members;
create policy "members_delete" on public.community_room_members
  for delete to authenticated
  using (user_id = auth.uid() or public.is_room_admin(room_id));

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

-- STRICT: ZERO admin bypass! Only room members (or public channel readers) can read messages.
alter table public.community_messages enable row level security;
drop policy if exists "messages_select" on public.community_messages;
create policy "messages_select" on public.community_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.community_rooms r
      where r.id = room_id
        and (
          r.kind = 'channel'
          or public.is_community_member(r.id)
        )
    )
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
          (r.kind = 'dm' and public.is_community_member(r.id))
          or (r.kind = 'group' and public.is_community_member(r.id) and (not r.only_admins_send or public.is_room_admin(r.id)))
          or (r.kind = 'channel' and public.is_luminous_admin())
        )
    )
  );
drop policy if exists "messages_update" on public.community_messages;
create policy "messages_update" on public.community_messages
  for update to authenticated
  using (
    author_id = auth.uid()
    or exists (
      select 1 from public.community_rooms r
      where r.id = room_id and r.kind = 'channel' and public.is_luminous_admin()
    )
  )
  with check (
    author_id = auth.uid()
    or exists (
      select 1 from public.community_rooms r
      where r.id = room_id and r.kind = 'channel' and public.is_luminous_admin()
    )
  );
drop policy if exists "messages_delete" on public.community_messages;
create policy "messages_delete" on public.community_messages
  for delete to authenticated
  using (
    author_id = auth.uid()
    or exists (
      select 1 from public.community_rooms r
      where r.id = room_id and r.kind = 'channel' and public.is_luminous_admin()
    )
  );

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
insert into public.community_rooms (slug, name, description, kind, book_slug, is_private, invite_code)
values
  ('author-dispatches', 'M.L. Author Dispatches', 'Official announcements, behind-the-scenes notes, and writing updates from M.L.', 'channel', null, false, null),
  ('chapter-releases', 'New Chapter Alerts', 'Instant release alerts whenever new chapters, poems, or albums go live.', 'channel', null, false, null),
  ('crimson-trails-club', 'Crimson Trails Book Club', 'Live theories, character discussions, and chapter reactions for Crimson Trails.', 'group', 'crimson-trails', false, encode(gen_random_bytes(8), 'hex')),
  ('broken-hearts-circle', 'Broken Hearts Readers', 'Discuss Zenya Smith''s story, twists, and favorite lines in real time.', 'group', 'broken-hearts', false, encode(gen_random_bytes(8), 'hex')),
  ('poetry-prose-lounge', 'Poetry & Prose Lounge', 'Share reflections on verse, photography, and creative writing.', 'group', null, false, encode(gen_random_bytes(8), 'hex'))
on conflict (slug) do nothing;

-- Enable Supabase Realtime
do $$ begin alter publication supabase_realtime add table public.community_posts; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_comments; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_reactions; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_poll_votes; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_messages; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_rooms; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_room_members; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_room_keys; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.user_public_keys; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.community_presence; exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';`;
