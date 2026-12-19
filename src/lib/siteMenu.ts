import { supabase } from './supabase';
import { sanitizeCmsHref } from './cms';

export type SiteNavIconKey =
  | 'home'
  | 'library'
  | 'poetry'
  | 'camera'
  | 'community'
  | 'info'
  | 'author'
  | 'heart'
  | 'help'
  | 'user'
  | 'sparkles'
  | 'globe'
  | 'compass';

export interface SiteNavItem {
  id: string;
  label: string;
  to: string;
  icon: SiteNavIconKey;
  visible: boolean;
  requiresAuth?: boolean;
  locked?: boolean;
}

export interface SiteMenuConfig {
  brandName: string;
  sidebarTitle: string;
  tagline: string;
  items: SiteNavItem[];
  updatedAt?: string;
}

export const SITE_MENU_UPDATED_EVENT = 'luminous-menu-updated';
const SITE_MENU_CACHE_KEY = 'luminous-site-menu-v1';

export const SITE_NAV_ICON_OPTIONS: Array<{ value: SiteNavIconKey; label: string }> = [
  { value: 'home', label: 'Home' },
  { value: 'library', label: 'Books / Library' },
  { value: 'poetry', label: 'Feather / Verse' },
  { value: 'camera', label: 'Camera / Lens' },
  { value: 'community', label: 'Chat / Community' },
  { value: 'info', label: 'Info / About' },
  { value: 'author', label: 'Author' },
  { value: 'heart', label: 'Heart / Dedication' },
  { value: 'help', label: 'Help / FAQ' },
  { value: 'user', label: 'Account' },
  { value: 'sparkles', label: 'Featured' },
  { value: 'globe', label: 'Link / Globe' },
  { value: 'compass', label: 'Explore' }
];

export const DEFAULT_SITE_MENU: SiteMenuConfig = {
  brandName: 'Luminous Ink',
  sidebarTitle: 'Your Reading World',
  tagline: 'Silence, Put Into Words.',
  items: [
    { id: 'nav-home', label: 'Today', to: '/', icon: 'home', visible: true },
    { id: 'nav-library', label: 'Library', to: '/library', icon: 'library', visible: true },
    { id: 'nav-poetry', label: 'Poetry', to: '/poetry', icon: 'poetry', visible: true },
    { id: 'nav-lens', label: 'Through My Lens', to: '/lens', icon: 'camera', visible: true },
    { id: 'nav-community', label: 'Community', to: '/community', icon: 'community', visible: true },
    { id: 'nav-about', label: 'About', to: '/about', icon: 'info', visible: true },
    { id: 'nav-author', label: 'Meet the Author', to: '/author', icon: 'author', visible: true },
    { id: 'nav-dedication', label: 'Dedication', to: '/dedication', icon: 'heart', visible: true },
    {
      id: 'nav-support',
      label: 'Help & FAQs',
      to: '/support',
      icon: 'help',
      visible: true,
      requiresAuth: true
    }
  ]
};

const VALID_ICONS: SiteNavIconKey[] = SITE_NAV_ICON_OPTIONS.map((o) => o.value);

export function sanitizeSiteMenu(raw: unknown): SiteMenuConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_SITE_MENU,
      items: DEFAULT_SITE_MENU.items.map((it) => ({ ...it }))
    };
  }
  const obj = raw as Record<string, unknown>;
  const rawItems = Array.isArray(obj.items) ? obj.items : DEFAULT_SITE_MENU.items;

  const items: SiteNavItem[] = rawItems
    .map((entry, idx): SiteNavItem | null => {
      if (!entry || typeof entry !== 'object') return null;
      const e = entry as Record<string, unknown>;
      const label =
        typeof e.label === 'string' && e.label.trim()
          ? e.label.trim().slice(0, 40)
          : `Link ${idx + 1}`;
      const to = sanitizeCmsHref(typeof e.to === 'string' ? e.to : '/');
      const icon: SiteNavIconKey = VALID_ICONS.includes(e.icon as SiteNavIconKey)
        ? (e.icon as SiteNavIconKey)
        : 'globe';
      const id =
        typeof e.id === 'string' && e.id.trim()
          ? e.id.trim().slice(0, 50)
          : `nav-${idx}-${Math.random().toString(36).slice(2, 6)}`;
      return {
        id,
        label,
        to,
        icon,
        visible: e.visible !== false,
        requiresAuth: Boolean(e.requiresAuth)
      };
    })
    .filter((x): x is SiteNavItem => x !== null)
    .slice(0, 18);

  return {
    brandName:
      typeof obj.brandName === 'string' && obj.brandName.trim()
        ? obj.brandName.trim().slice(0, 40)
        : DEFAULT_SITE_MENU.brandName,
    sidebarTitle:
      typeof obj.sidebarTitle === 'string' && obj.sidebarTitle.trim()
        ? obj.sidebarTitle.trim().slice(0, 48)
        : DEFAULT_SITE_MENU.sidebarTitle,
    tagline:
      typeof obj.tagline === 'string' && obj.tagline.trim()
        ? obj.tagline.trim().slice(0, 100)
        : DEFAULT_SITE_MENU.tagline,
    items: items.length > 0 ? items : DEFAULT_SITE_MENU.items.map((it) => ({ ...it })),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined
  };
}

export function getCachedSiteMenu(): SiteMenuConfig {
  if (typeof window === 'undefined') return DEFAULT_SITE_MENU;
  try {
    const raw = window.localStorage.getItem(SITE_MENU_CACHE_KEY);
    if (!raw) return DEFAULT_SITE_MENU;
    return sanitizeSiteMenu(JSON.parse(raw));
  } catch {
    return DEFAULT_SITE_MENU;
  }
}

function writeCachedSiteMenu(menu: SiteMenuConfig) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SITE_MENU_CACHE_KEY, JSON.stringify(menu));
    window.dispatchEvent(new CustomEvent(SITE_MENU_UPDATED_EVENT, { detail: menu }));
  } catch {
    // ignore storage errors
  }
}

export async function fetchSiteMenu(): Promise<SiteMenuConfig> {
  const cached = getCachedSiteMenu();
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('value, updated_at')
      .eq('key', 'site_menu')
      .maybeSingle();

    if (error || !data?.value) return cached;
    const sanitized = sanitizeSiteMenu({
      ...(data.value as Record<string, unknown>),
      updatedAt: data.updated_at || undefined
    });
    writeCachedSiteMenu(sanitized);
    return sanitized;
  } catch {
    return cached;
  }
}

export async function saveSiteMenu(
  menu: SiteMenuConfig,
  userId?: string
): Promise<{ savedToDb: boolean; error?: string }> {
  const sanitized = sanitizeSiteMenu({
    ...menu,
    updatedAt: new Date().toISOString()
  });
  writeCachedSiteMenu(sanitized);

  try {
    const { error } = await supabase.from('site_settings').upsert(
      {
        key: 'site_menu',
        value: sanitized,
        updated_by: userId || null,
        updated_at: sanitized.updatedAt
      },
      { onConflict: 'key' }
    );
    if (error) {
      return { savedToDb: false, error: error.message };
    }
    return { savedToDb: true };
  } catch (err) {
    return {
      savedToDb: false,
      error: err instanceof Error ? err.message : 'Could not save menu to Supabase.'
    };
  }
}

export const SITE_MENU_SQL_SETUP = `create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

grant select on table public.site_settings to anon, authenticated;
grant insert, update, delete on table public.site_settings to authenticated;

alter table public.site_settings enable row level security;

drop policy if exists "site_settings_select_policy" on public.site_settings;
create policy "site_settings_select_policy" on public.site_settings
  for select using (true);

drop policy if exists "site_settings_write_policy" on public.site_settings;
create policy "site_settings_write_policy" on public.site_settings
  for all to authenticated
  using (public.has_admin_permission('manage_menu'))
  with check (public.has_admin_permission('manage_menu'));`;
