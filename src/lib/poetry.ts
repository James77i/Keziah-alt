import { POEMS, type PoemItem } from '../data/catalog';
import { supabase } from './supabase';

export interface ManagedPoem extends PoemItem {
  sort_order: number;
  is_published: boolean;
  created_at?: string;
  updated_at?: string;
}

const LOCAL_POEMS_KEY = 'luminous-poems-v1';

export const POETRY_UPDATED_EVENT = 'luminous-poetry-updated';

function seedManagedPoems(): ManagedPoem[] {
  return POEMS.map((poem, index) => ({
    ...poem,
    sort_order: index,
    is_published: true
  }));
}

export function slugifyPoemId(raw: string): string {
  const base = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return base || `poem-${Date.now().toString(36)}`;
}

function readLocalPoems(): ManagedPoem[] | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_POEMS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed
      .filter((item): item is ManagedPoem => Boolean(item && typeof item === 'object' && 'id' in item && 'title' in item))
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  } catch {
    return null;
  }
}

function writeLocalPoems(poems: ManagedPoem[]) {
  try {
    window.localStorage.setItem(LOCAL_POEMS_KEY, JSON.stringify(poems));
    window.dispatchEvent(new CustomEvent(POETRY_UPDATED_EVENT, { detail: poems }));
  } catch {
    // ignore storage quota errors
  }
}

export function getCachedPoems(includeDrafts = false): ManagedPoem[] {
  const base = readLocalPoems() || seedManagedPoems();
  return includeDrafts ? base : base.filter((p) => p.is_published !== false);
}

export async function fetchPoems(options?: {
  includeDrafts?: boolean;
}): Promise<{ poems: ManagedPoem[]; source: 'supabase' | 'local'; needsSql: boolean }> {
  const includeDrafts = Boolean(options?.includeDrafts);
  try {
    let query = supabase
      .from('poems')
      .select('id, number, title, byline, lines, sort_order, is_published, created_at, updated_at')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (!includeDrafts) {
      query = query.eq('is_published', true);
    }

    const { data, error } = await query;
    if (error) {
      const msg = error.message.toLowerCase();
      const missingTable =
        msg.includes('does not exist') ||
        msg.includes('could not find the table') ||
        msg.includes('permission denied');
      return {
        poems: getCachedPoems(includeDrafts),
        source: 'local',
        needsSql: missingTable
      };
    }

    if (Array.isArray(data) && data.length > 0) {
      const normalized: ManagedPoem[] = data.map((row, idx) => ({
        id: String(row.id),
        number: String(row.number || String(idx + 1).padStart(2, '0')),
        title: String(row.title || 'Untitled'),
        byline: String(row.byline || 'M.L.'),
        lines: String(row.lines || ''),
        sort_order: typeof row.sort_order === 'number' ? row.sort_order : idx,
        is_published: row.is_published !== false,
        created_at: row.created_at ? String(row.created_at) : undefined,
        updated_at: row.updated_at ? String(row.updated_at) : undefined
      }));
      if (includeDrafts) {
        writeLocalPoems(normalized);
      }
      return { poems: normalized, source: 'supabase', needsSql: false };
    }

    return {
      poems: getCachedPoems(includeDrafts),
      source: 'supabase',
      needsSql: false
    };
  } catch {
    return {
      poems: getCachedPoems(includeDrafts),
      source: 'local',
      needsSql: true
    };
  }
}

export async function savePoem(poem: ManagedPoem): Promise<{
  ok: boolean;
  source: 'supabase' | 'local';
  error?: string;
}> {
  const cleanPoem: ManagedPoem = {
    id: poem.id.trim() || slugifyPoemId(poem.title),
    number: poem.number.trim().slice(0, 12) || '01',
    title: poem.title.trim().slice(0, 120),
    byline: poem.byline.trim().slice(0, 100) || 'M.L.',
    lines: poem.lines.trim().slice(0, 20000),
    sort_order: Number.isFinite(poem.sort_order) ? poem.sort_order : 0,
    is_published: poem.is_published !== false,
    updated_at: new Date().toISOString()
  };

  if (!cleanPoem.title || !cleanPoem.lines) {
    return { ok: false, source: 'local', error: 'Title and poem lines are required.' };
  }

  // Update local cache immediately for instant preview
  const existing = getCachedPoems(true);
  const idx = existing.findIndex((p) => p.id === cleanPoem.id);
  const nextList =
    idx >= 0
      ? existing.map((p) => (p.id === cleanPoem.id ? cleanPoem : p))
      : [...existing, cleanPoem];
  nextList.sort((a, b) => a.sort_order - b.sort_order);
  writeLocalPoems(nextList);

  try {
    const { error } = await supabase.from('poems').upsert(
      {
        id: cleanPoem.id,
        number: cleanPoem.number,
        title: cleanPoem.title,
        byline: cleanPoem.byline,
        lines: cleanPoem.lines,
        sort_order: cleanPoem.sort_order,
        is_published: cleanPoem.is_published,
        updated_at: cleanPoem.updated_at
      },
      { onConflict: 'id' }
    );
    if (error) {
      return { ok: true, source: 'local', error: error.message };
    }
    return { ok: true, source: 'supabase' };
  } catch (err) {
    return {
      ok: true,
      source: 'local',
      error: err instanceof Error ? err.message : 'Saved locally only.'
    };
  }
}

export async function deletePoem(id: string): Promise<{
  ok: boolean;
  source: 'supabase' | 'local';
  error?: string;
}> {
  const nextList = getCachedPoems(true).filter((p) => p.id !== id);
  writeLocalPoems(nextList);

  try {
    const { error } = await supabase.from('poems').delete().eq('id', id);
    if (error) {
      return { ok: true, source: 'local', error: error.message };
    }
    return { ok: true, source: 'supabase' };
  } catch (err) {
    return {
      ok: true,
      source: 'local',
      error: err instanceof Error ? err.message : 'Deleted locally only.'
    };
  }
}

export async function reorderPoems(ordered: ManagedPoem[]): Promise<{
  ok: boolean;
  source: 'supabase' | 'local';
  error?: string;
}> {
  const normalized = ordered.map((p, index) => ({
    ...p,
    sort_order: index,
    number: p.number || String(index + 1).padStart(2, '0')
  }));
  writeLocalPoems(normalized);

  try {
    const { error } = await supabase.from('poems').upsert(
      normalized.map((p) => ({
        id: p.id,
        number: p.number,
        title: p.title,
        byline: p.byline,
        lines: p.lines,
        sort_order: p.sort_order,
        is_published: p.is_published,
        updated_at: new Date().toISOString()
      })),
      { onConflict: 'id' }
    );
    if (error) {
      return { ok: true, source: 'local', error: error.message };
    }
    return { ok: true, source: 'supabase' };
  } catch (err) {
    return {
      ok: true,
      source: 'local',
      error: err instanceof Error ? err.message : 'Reordered locally only.'
    };
  }
}

function escapeSql(value: string): string {
  return value.replace(/'/g, "''");
}

export const POETRY_SQL_SETUP = `-- Poetry Room CMS Table
create table if not exists public.poems (
  id text primary key,
  number text not null default '01',
  title text not null,
  byline text not null default 'M.L.',
  lines text not null,
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant select on table public.poems to anon, authenticated;
grant insert, update, delete on table public.poems to authenticated;

alter table public.poems enable row level security;
drop policy if exists "poems_select_policy" on public.poems;
create policy "poems_select_policy" on public.poems
  for select using (is_published = true or public.has_admin_permission('manage_poetry'));
drop policy if exists "poems_write_policy" on public.poems;
create policy "poems_write_policy" on public.poems
  for all to authenticated
  using (public.has_admin_permission('manage_poetry'))
  with check (public.has_admin_permission('manage_poetry'));

insert into public.poems (id, number, title, byline, lines, sort_order, is_published)
values
${POEMS.map(
  (p, idx) =>
    `  ('${escapeSql(p.id)}', '${escapeSql(p.number)}', '${escapeSql(p.title)}', '${escapeSql(p.byline)}', '${escapeSql(p.lines)}', ${idx}, true)`
).join(',\n')}
on conflict (id) do nothing;`;
