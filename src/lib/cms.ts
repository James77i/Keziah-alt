import { supabase } from './supabase';

export type CmsPageSlug = 'home' | 'about' | 'dedication' | 'library' | 'poetry' | 'lens';

export type CmsBlockType =
  | 'hero'
  | 'split_feature'
  | 'quote'
  | 'story_card'
  | 'callout_banner'
  | 'cta_row'
  | 'builtin_module';

export type BuiltinHomeModuleKey =
  | 'hero_reading'
  | 'shelf_books'
  | 'poetry_lens';

export interface CmsBlock {
  id: string;
  type: CmsBlockType;
  visible: boolean;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  body?: string;
  quote?: string;
  attribution?: string;
  imageUrl?: string;
  imageAlt?: string;
  ctaLabel?: string;
  ctaHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  align?: 'center' | 'left';
  moduleKey?: BuiltinHomeModuleKey;
}

export interface CmsPageDocument {
  slug: CmsPageSlug;
  title: string;
  blocks: CmsBlock[];
  updatedAt?: string;
  updatedBy?: string | null;
}

export const CMS_PAGE_LIST: Array<{
  slug: CmsPageSlug;
  label: string;
  route: string;
  summary: string;
}> = [
  {
    slug: 'home',
    label: 'Home (Today)',
    route: '/',
    summary: 'Featured reading showcase, dedication quote, book shelf strip, and announcements'
  },
  {
    slug: 'about',
    label: 'About M.L.',
    route: '/about',
    summary: 'Author philosophy, studio portrait, editorial story paragraphs, and CTAs'
  },
  {
    slug: 'dedication',
    label: 'Dedication',
    route: '/dedication',
    summary: 'Tributes to Maxwell and Elizabeth, quotes, and reflection cards'
  },
  {
    slug: 'library',
    label: 'The Library',
    route: '/library',
    summary: 'Library header intro and promotional spotlight banners above the catalog'
  },
  {
    slug: 'poetry',
    label: 'Poetry Room',
    route: '/poetry',
    summary: 'Selected Verse header copy and editorial notes around the poetry collection'
  },
  {
    slug: 'lens',
    label: 'Through My Lens',
    route: '/lens',
    summary: 'Visual Fragments intro heading, poetic tagline, and curator banners'
  }
];

export const CMS_IMAGE_PRESETS: Array<{ label: string; url: string }> = [
  { label: 'Luminous Ink Monogram', url: '/logo.png' },
  { label: 'Crimson Trails Cover', url: '/crimson-trails-cover.png' },
  { label: 'Broken Hearts Cover', url: '/broken-hearts-cover.png' },
  { label: 'Deadly Alliance Cover', url: '/deadly-alliance-cover.png' }
];

export const CMS_ROUTE_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'Home (/)', value: '/' },
  { label: 'Library (/library)', value: '/library' },
  { label: 'Poetry Room (/poetry)', value: '/poetry' },
  { label: 'Through My Lens (/lens)', value: '/lens' },
  { label: 'About M.L. (/about)', value: '/about' },
  { label: 'Meet the Author (/author)', value: '/author' },
  { label: 'Dedication (/dedication)', value: '/dedication' },
  { label: 'Crimson Trails (/books/crimson-trails)', value: '/books/crimson-trails' },
  { label: 'Broken Hearts (/books/broken-hearts)', value: '/books/broken-hearts' },
  { label: 'Deadly Alliance (/books/deadly-alliance)', value: '/books/deadly-alliance' },
  { label: 'Community (/community)', value: '/community' },
  { label: 'Reader Account (/account)', value: '/account' }
];

export const DEFAULT_CMS_PAGES: Record<CmsPageSlug, CmsPageDocument> = {
  home: {
    slug: 'home',
    title: 'Today · Luminous Ink',
    blocks: [
      {
        id: 'home-hero-intro',
        type: 'hero',
        visible: true,
        align: 'left',
        eyebrow: 'Luminous Ink by M.L.',
        title: 'Today',
        subtitle: 'Silence, Put Into Words · Luminous Ink by M.L.'
      },
      {
        id: 'home-reading-module',
        type: 'builtin_module',
        visible: true,
        moduleKey: 'hero_reading',
        title: 'Featured Showcase & Dedication Quote',
        subtitle:
          'Displays the active reading progress ring or rotating featured book alongside today’s dedication quote.',
        quote:
          'Your memory lives on in the words I write, the dreams I pursue and the stories I bring to life.',
        attribution: 'M.L. · Dedication',
        ctaLabel: 'Read dedication →',
        ctaHref: '/dedication'
      },
      {
        id: 'home-shelf-module',
        type: 'builtin_module',
        visible: true,
        moduleKey: 'shelf_books',
        title: 'Also on the shelf',
        subtitle: 'Catalog strip showing Crimson Trails, Broken Hearts, and Deadly Alliance.',
        ctaLabel: 'View All →',
        ctaHref: '/library'
      },
      {
        id: 'home-poetry-lens-module',
        type: 'builtin_module',
        visible: true,
        moduleKey: 'poetry_lens',
        title: 'Poetry & Through My Lens Discovery',
        subtitle: 'Two-column spotlight cards linking readers into Poetry and Photography.'
      }
    ]
  },
  about: {
    slug: 'about',
    title: 'About Luminous Ink',
    blocks: [
      {
        id: 'about-hero',
        type: 'hero',
        visible: true,
        align: 'center',
        eyebrow: 'Behind the words',
        title: 'About Luminous Ink',
        subtitle:
          'Every story begins somewhere. Some begin with a thought that refuses to remain silent.'
      },
      {
        id: 'about-feature',
        type: 'split_feature',
        visible: true,
        eyebrow: 'The Writing Desk',
        title: 'Where Silence Finds Voice',
        imageUrl: '/logo.png',
        imageAlt: 'Luminous Ink monogram',
        body: [
          'Luminous Ink is a home for stories, imagination and the worlds that exist between written lines.',
          'Created by M.L., Luminous Ink brings together stories shaped by curiosity, emotion, mystery and the endless possibilities of imagination.',
          'From quiet reflections to worlds filled with secrets and unexpected discoveries, every story has a place here.',
          'This is more than a collection of written words. It is a space where ideas find expression and imagination finds a home.'
        ].join('\n\n')
      },
      {
        id: 'about-quote',
        type: 'quote',
        visible: true,
        eyebrow: 'Author Signature',
        quote: 'Silence, Put Into Words.',
        attribution: 'M.L.',
        ctaLabel: 'Meet the Author →',
        ctaHref: '/author'
      },
      {
        id: 'about-ctas',
        type: 'cta_row',
        visible: true,
        ctaLabel: 'Explore the Library',
        ctaHref: '/library',
        secondaryLabel: 'Read Dedication',
        secondaryHref: '/dedication'
      }
    ]
  },
  dedication: {
    slug: 'dedication',
    title: 'Dedication',
    blocks: [
      {
        id: 'dedication-hero',
        type: 'hero',
        visible: true,
        align: 'center',
        eyebrow: 'A place of love and gratitude',
        title: 'Dedication'
      },
      {
        id: 'dedication-father',
        type: 'quote',
        visible: true,
        eyebrow: 'Forever remembered',
        title: 'For My Father',
        quote: 'In loving memory of my first love, my dad, Maxwell.',
        body: 'Your memory lives on in the words I write, the dreams I pursue and the stories I bring to life.'
      },
      {
        id: 'dedication-mother',
        type: 'story_card',
        visible: true,
        eyebrow: 'With love and appreciation',
        title: 'A Note of Gratitude',
        subtitle: 'To Elizabeth, my mother.',
        body: 'Thank you for standing by me, believing in me and continuing to encourage me. Your support, patience and constant presence mean more than words can express. I carry your love and encouragement with me in everything I create and every dream I pursue.'
      },
      {
        id: 'dedication-cta',
        type: 'cta_row',
        visible: true,
        ctaLabel: '← Return to The Library',
        ctaHref: '/library'
      }
    ]
  },
  library: {
    slug: 'library',
    title: 'The Library',
    blocks: [
      {
        id: 'library-hero',
        type: 'hero',
        visible: true,
        align: 'left',
        eyebrow: 'A World of Stories',
        title: 'The Library',
        subtitle:
          'Step into stories filled with secrets, emotions, unexpected discoveries and worlds waiting to be explored.'
      }
    ]
  },
  poetry: {
    slug: 'poetry',
    title: 'The Poetry Room',
    blocks: [
      {
        id: 'poetry-hero',
        type: 'hero',
        visible: true,
        align: 'center',
        eyebrow: 'Selected Verse',
        title: 'The Poetry Room',
        subtitle: 'Some thoughts become stories. Others find their way into verse.'
      }
    ]
  },
  lens: {
    slug: 'lens',
    title: 'Through My Lens',
    blocks: [
      {
        id: 'lens-hero',
        type: 'hero',
        visible: true,
        align: 'center',
        eyebrow: 'Visual Fragments · The World, As I See It',
        title: 'Through My Lens',
        subtitle:
          'Fragments of beauty captured along the way. Little moments of the world, just as I found them.'
      }
    ]
  }
};

const LOCAL_CMS_STORAGE_KEY = 'luminous-cms-pages-v1';

export function sanitizeCmsHref(raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return '/';
  if (val.startsWith('/') && !val.startsWith('//')) {
    return val.slice(0, 240);
  }
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    // fallback
  }
  return '/';
}

export function sanitizeCmsImageUrl(raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return '/logo.png';
  if (val.startsWith('/') && !val.startsWith('//')) {
    return val.slice(0, 240);
  }
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    // fallback
  }
  return '/logo.png';
}

function sanitizeCmsBlock(raw: unknown): CmsBlock | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  const validTypes: CmsBlockType[] = [
    'hero',
    'split_feature',
    'quote',
    'story_card',
    'callout_banner',
    'cta_row',
    'builtin_module'
  ];
  const type = validTypes.includes(b.type as CmsBlockType) ? (b.type as CmsBlockType) : 'story_card';
  const id =
    typeof b.id === 'string' && b.id.trim()
      ? b.id.trim().slice(0, 80)
      : `blk-${Math.random().toString(36).slice(2, 9)}`;

  return {
    id,
    type,
    visible: b.visible !== false,
    ...(typeof b.eyebrow === 'string' ? { eyebrow: b.eyebrow.slice(0, 120) } : {}),
    ...(typeof b.title === 'string' ? { title: b.title.slice(0, 180) } : {}),
    ...(typeof b.subtitle === 'string' ? { subtitle: b.subtitle.slice(0, 400) } : {}),
    ...(typeof b.body === 'string' ? { body: b.body.slice(0, 6000) } : {}),
    ...(typeof b.quote === 'string' ? { quote: b.quote.slice(0, 1000) } : {}),
    ...(typeof b.attribution === 'string' ? { attribution: b.attribution.slice(0, 120) } : {}),
    ...(typeof b.imageUrl === 'string' ? { imageUrl: sanitizeCmsImageUrl(b.imageUrl) } : {}),
    ...(typeof b.imageAlt === 'string' ? { imageAlt: b.imageAlt.slice(0, 160) } : {}),
    ...(typeof b.ctaLabel === 'string' ? { ctaLabel: b.ctaLabel.slice(0, 80) } : {}),
    ...(typeof b.ctaHref === 'string' ? { ctaHref: sanitizeCmsHref(b.ctaHref) } : {}),
    ...(typeof b.secondaryLabel === 'string'
      ? { secondaryLabel: b.secondaryLabel.slice(0, 80) }
      : {}),
    ...(typeof b.secondaryHref === 'string'
      ? { secondaryHref: sanitizeCmsHref(b.secondaryHref) }
      : {}),
    ...(b.align === 'left' || b.align === 'center' ? { align: b.align } : {}),
    ...(b.moduleKey === 'hero_reading' ||
    b.moduleKey === 'shelf_books' ||
    b.moduleKey === 'poetry_lens'
      ? { moduleKey: b.moduleKey }
      : {})
  };
}

function readLocalCmsStore(): Partial<Record<CmsPageSlug, CmsPageDocument>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_CMS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<Record<CmsPageSlug, CmsPageDocument>>;
  } catch {
    return {};
  }
}

function writeLocalCmsPage(doc: CmsPageDocument) {
  if (typeof window === 'undefined') return;
  try {
    const store = readLocalCmsStore();
    store[doc.slug] = doc;
    window.localStorage.setItem(LOCAL_CMS_STORAGE_KEY, JSON.stringify(store));
    window.dispatchEvent(new CustomEvent('luminous-cms-updated', { detail: { slug: doc.slug } }));
  } catch {
    // ignore storage quota errors
  }
}

export function getDefaultCmsPage(slug: CmsPageSlug): CmsPageDocument {
  const def = DEFAULT_CMS_PAGES[slug];
  return {
    slug: def.slug,
    title: def.title,
    blocks: def.blocks.map((b) => ({ ...b }))
  };
}

export async function fetchCmsPage(slug: CmsPageSlug): Promise<CmsPageDocument> {
  const fallback = readLocalCmsStore()[slug] || getDefaultCmsPage(slug);
  try {
    const { data, error } = await supabase
      .from('cms_pages')
      .select('slug, title, blocks, updated_at, updated_by')
      .eq('slug', slug)
      .maybeSingle();

    if (error || !data) {
      return fallback;
    }

    const parsedBlocks = Array.isArray(data.blocks)
      ? data.blocks.map(sanitizeCmsBlock).filter((b): b is CmsBlock => Boolean(b))
      : [];

    if (parsedBlocks.length === 0) {
      return fallback;
    }

    const doc: CmsPageDocument = {
      slug,
      title: typeof data.title === 'string' && data.title.trim() ? data.title : fallback.title,
      blocks: parsedBlocks,
      updatedAt: data.updated_at || undefined,
      updatedBy: data.updated_by || null
    };
    writeLocalCmsPage(doc);
    return doc;
  } catch {
    return fallback;
  }
}

export async function fetchAllCmsPagesAdmin(): Promise<{
  pages: Record<CmsPageSlug, CmsPageDocument>;
  needsSqlSetup: boolean;
}> {
  const result: Record<CmsPageSlug, CmsPageDocument> = {
    home: getDefaultCmsPage('home'),
    about: getDefaultCmsPage('about'),
    dedication: getDefaultCmsPage('dedication'),
    library: getDefaultCmsPage('library'),
    poetry: getDefaultCmsPage('poetry'),
    lens: getDefaultCmsPage('lens')
  };

  const local = readLocalCmsStore();
  (Object.keys(result) as CmsPageSlug[]).forEach((slug) => {
    if (local[slug]?.blocks?.length) {
      result[slug] = local[slug]!;
    }
  });

  try {
    const { data, error } = await supabase
      .from('cms_pages')
      .select('slug, title, blocks, updated_at, updated_by');

    if (error) {
      return { pages: result, needsSqlSetup: true };
    }

    if (data) {
      for (const row of data as Array<{
        slug: string;
        title?: string;
        blocks?: unknown;
        updated_at?: string;
        updated_by?: string | null;
      }>) {
        const slug = row.slug as CmsPageSlug;
        if (!(slug in result)) continue;
        const parsed = Array.isArray(row.blocks)
          ? row.blocks.map(sanitizeCmsBlock).filter((b): b is CmsBlock => Boolean(b))
          : [];
        if (parsed.length > 0) {
          result[slug] = {
            slug,
            title: row.title || result[slug].title,
            blocks: parsed,
            updatedAt: row.updated_at,
            updatedBy: row.updated_by
          };
        }
      }
    }

    return { pages: result, needsSqlSetup: false };
  } catch {
    return { pages: result, needsSqlSetup: true };
  }
}

export async function saveCmsPage(
  doc: CmsPageDocument,
  userId?: string
): Promise<{ savedToDb: boolean; error?: string }> {
  const sanitizedDoc: CmsPageDocument = {
    slug: doc.slug,
    title: doc.title.trim().slice(0, 140) || DEFAULT_CMS_PAGES[doc.slug].title,
    blocks: doc.blocks.map(sanitizeCmsBlock).filter((b): b is CmsBlock => Boolean(b)),
    updatedAt: new Date().toISOString(),
    updatedBy: userId || null
  };

  writeLocalCmsPage(sanitizedDoc);

  try {
    const { error } = await supabase.from('cms_pages').upsert(
      {
        slug: sanitizedDoc.slug,
        title: sanitizedDoc.title,
        blocks: sanitizedDoc.blocks,
        updated_by: userId || null,
        updated_at: sanitizedDoc.updatedAt
      },
      { onConflict: 'slug' }
    );

    if (error) {
      return { savedToDb: false, error: error.message };
    }
    return { savedToDb: true };
  } catch (err) {
    return {
      savedToDb: false,
      error: err instanceof Error ? err.message : 'Could not save to Supabase.'
    };
  }
}

export const CMS_SQL_SETUP = `create table if not exists public.cms_pages (
  slug text primary key,
  title text not null,
  blocks jsonb not null default '[]'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

grant select on table public.cms_pages to anon, authenticated;
grant insert, update, delete on table public.cms_pages to authenticated;

alter table public.cms_pages enable row level security;

drop policy if exists "cms_pages_select_policy" on public.cms_pages;
create policy "cms_pages_select_policy" on public.cms_pages
  for select using (true);

drop policy if exists "cms_pages_write_policy" on public.cms_pages;
create policy "cms_pages_write_policy" on public.cms_pages
  for all to authenticated
  using (public.has_admin_permission('manage_pages'))
  with check (public.has_admin_permission('manage_pages'));`;
