import { supabase } from './supabase';

export type CmsPageSlug = 'home' | 'about' | 'dedication' | 'library' | 'poetry' | 'lens';

export type CmsBlockType =
  | 'hero'
  | 'heading'
  | 'text_editor'
  | 'image'
  | 'button'
  | 'split_feature'
  | 'columns'
  | 'quote'
  | 'story_card'
  | 'callout_banner'
  | 'cta_row'
  | 'stats'
  | 'accordion'
  | 'feature_boxes'
  | 'testimonials'
  | 'gallery'
  | 'video'
  | 'divider'
  | 'spacer'
  | 'builtin_module';

export type BuiltinHomeModuleKey = 'hero_reading' | 'shelf_books' | 'poetry_lens';

export type CmsSurfacePreset =
  | 'default'
  | 'canvas'
  | 'accent'
  | 'obsidian'
  | 'ivory'
  | 'transparent';

export type CmsFontFamily = 'serif' | 'sans' | 'mono';
export type CmsFontSizeScale = 'sm' | 'md' | 'lg' | 'xl' | 'display';
export type CmsFontWeight = '400' | '500' | '600' | '700';
export type CmsShadowDepth = 'none' | 'soft' | 'elevated' | 'floating';
export type CmsAnimationType =
  | 'none'
  | 'fade_up'
  | 'fade_in'
  | 'scale_in'
  | 'slide_left'
  | 'slide_right';
export type CmsMaxWidth = 'narrow' | 'standard' | 'wide' | 'full';
export type CmsAspectRatio = 'auto' | '16/9' | '4/3' | '1/1' | '3/4' | '2/3';

export interface CmsBlockStyle {
  surface?: CmsSurfacePreset;
  bgColor?: string;
  textColor?: string;
  accentColor?: string;
  bgImageUrl?: string;
  bgOverlayOpacity?: number;
  fontFamily?: CmsFontFamily;
  fontSize?: CmsFontSizeScale;
  fontWeight?: CmsFontWeight;
  letterSpacing?: number;
  italic?: boolean;
  borderRadius?: number;
  shadow?: CmsShadowDepth;
  maxWidth?: CmsMaxWidth;
  imageAspect?: CmsAspectRatio;
  imagePosition?: 'left' | 'right';
  columnCount?: 2 | 3 | 4;
  gap?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  marginTop?: number;
  marginBottom?: number;
  spacerHeight?: number;
  dividerWidth?: number;
  dividerStyle?: 'solid' | 'dashed' | 'dotted' | 'accent';
  buttonVariant?: 'solid' | 'soft' | 'dark' | 'link';
  buttonSize?: 'sm' | 'md' | 'lg';
  animation?: CmsAnimationType;
  hideDesktop?: boolean;
  hideTablet?: boolean;
  hideMobile?: boolean;
  anchorId?: string;
  customClass?: string;
}

export interface CmsBlockItem {
  id: string;
  title?: string;
  subtitle?: string;
  body?: string;
  value?: string;
  label?: string;
  imageUrl?: string;
  imageAlt?: string;
  ctaLabel?: string;
  ctaHref?: string;
  icon?: 'book' | 'feather' | 'sparkles' | 'heart' | 'camera' | 'compass' | 'star' | 'shield';
}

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
  videoUrl?: string;
  ctaLabel?: string;
  ctaHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  align?: 'center' | 'left' | 'right';
  moduleKey?: BuiltinHomeModuleKey;
  items?: CmsBlockItem[];
  style?: CmsBlockStyle;
}

export interface CmsPageDocument {
  slug: CmsPageSlug;
  title: string;
  blocks: CmsBlock[];
  updatedAt?: string;
  updatedBy?: string | null;
}

export interface CmsSectionTemplate {
  id: string;
  name: string;
  category: 'Heroes' | 'Editorial' | 'Social Proof' | 'Conversion' | 'Structure';
  description: string;
  blocks: Array<Omit<CmsBlock, 'id'>>;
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

export const CMS_COLOR_SWATCHES: Array<{ label: string; value: string }> = [
  { label: 'Gold Accent', value: '#b98b4d' },
  { label: 'Champagne', value: '#dfb777' },
  { label: 'Obsidian', value: '#111111' },
  { label: 'Charcoal', value: '#1e1e1e' },
  { label: 'Warm Ivory', value: '#f7f3eb' },
  { label: 'Crisp White', value: '#ffffff' },
  { label: 'Slate Canvas', value: '#f2f3f5' },
  { label: 'Muted Espresso', value: '#44403c' },
  { label: 'Deep Burgundy', value: '#5c2626' },
  { label: 'Midnight Navy', value: '#131d2e' }
];

export const CMS_SECTION_TEMPLATES: CmsSectionTemplate[] = [
  {
    id: 'tpl-book-launch-hero',
    name: 'Book Launch Showcase Hero',
    category: 'Heroes',
    description: 'Obsidian full-bleed banner with gold eyebrow, display serif heading, and dual CTAs.',
    blocks: [
      {
        type: 'hero',
        visible: true,
        align: 'center',
        eyebrow: 'New Edition · Now Available',
        title: 'Stories Written in Quiet Fire',
        subtitle: 'Read the opening chapters free or unlock the complete collector edition.',
        ctaLabel: 'Explore the Library',
        ctaHref: '/library',
        secondaryLabel: 'Meet the Author',
        secondaryHref: '/author',
        style: {
          surface: 'obsidian',
          borderRadius: 20,
          shadow: 'elevated',
          paddingTop: 56,
          paddingRight: 36,
          paddingBottom: 56,
          paddingLeft: 36,
          fontSize: 'display',
          fontFamily: 'serif',
          animation: 'fade_up'
        }
      }
    ]
  },
  {
    id: 'tpl-author-manifesto',
    name: 'Author Manifesto + Values Row',
    category: 'Editorial',
    description: 'Centered editorial statement followed by a 3-column principles strip.',
    blocks: [
      {
        type: 'quote',
        visible: true,
        align: 'center',
        eyebrow: 'Literary Philosophy',
        quote: 'Every silence carries a sentence waiting for someone brave enough to write it down.',
        attribution: 'M.L. · Luminous Ink',
        style: {
          surface: 'ivory',
          borderRadius: 18,
          paddingTop: 40,
          paddingBottom: 40,
          paddingLeft: 28,
          paddingRight: 28,
          animation: 'fade_in'
        }
      },
      {
        type: 'feature_boxes',
        visible: true,
        align: 'left',
        eyebrow: 'Craft',
        title: 'Three Pillars of Luminous Ink',
        items: [
          {
            id: 'mf-1',
            icon: 'feather',
            title: 'Unfiltered Emotion',
            body: 'Characters shaped by hesitation, tenderness, loyalty, and the choices that linger.'
          },
          {
            id: 'mf-2',
            icon: 'book',
            title: 'Paced for Late Nights',
            body: 'Chapters designed for uninterrupted focus in Black, Paper, or Sepia reading modes.'
          },
          {
            id: 'mf-3',
            icon: 'camera',
            title: 'Visual Companions',
            body: 'Verse and photography woven alongside the books to preserve the mood of each world.'
          }
        ],
        style: {
          columnCount: 3,
          surface: 'transparent',
          paddingTop: 12,
          paddingBottom: 12
        }
      }
    ]
  },
  {
    id: 'tpl-reader-praise',
    name: 'Reader Praise 3-Column Strip',
    category: 'Social Proof',
    description: 'Three balanced testimonial cards with attribution and subtle elevation.',
    blocks: [
      {
        type: 'testimonials',
        visible: true,
        align: 'center',
        eyebrow: 'Reader Voices',
        title: 'From the Reading Room',
        items: [
          {
            id: 'tp-1',
            body: 'I started Crimson Trails before midnight expecting to read one chapter. By sunrise I had bookmarked twelve lines.',
            title: 'Amara O.',
            subtitle: 'Reader Club Member · Lagos'
          },
          {
            id: 'tp-2',
            body: 'The prose feels intimate without ever rushing. It reads like a private letter left on a wooden desk.',
            title: 'Daniel K.',
            subtitle: 'Collector Edition Reader · London'
          },
          {
            id: 'tp-3',
            body: 'Moving from the novels into the Poetry Room and Through My Lens turns the site into a whole quiet universe.',
            title: 'Nadia B.',
            subtitle: 'Subscriber · Accra'
          }
        ],
        style: {
          columnCount: 3,
          surface: 'default',
          borderRadius: 18,
          shadow: 'soft',
          paddingTop: 36,
          paddingBottom: 36,
          paddingLeft: 24,
          paddingRight: 24
        }
      }
    ]
  },
  {
    id: 'tpl-milestones',
    name: 'Milestone Counter Strip',
    category: 'Social Proof',
    description: 'High-contrast 3-column numerical metrics row with tabular numerals.',
    blocks: [
      {
        type: 'stats',
        visible: true,
        align: 'center',
        eyebrow: 'Archive Snapshot',
        items: [
          { id: 'st-1', value: '3', label: 'Published Titles' },
          { id: 'st-2', value: '24+', label: 'Chapters & Poems' },
          { id: 'st-3', value: '100%', label: 'Reader-First Design' }
        ],
        style: {
          columnCount: 3,
          surface: 'accent',
          borderRadius: 18,
          paddingTop: 32,
          paddingBottom: 32,
          paddingLeft: 24,
          paddingRight: 24
        }
      }
    ]
  },
  {
    id: 'tpl-faq-section',
    name: 'Reader FAQ Accordion',
    category: 'Editorial',
    description: 'Expandable frequently asked questions section for library access and purchases.',
    blocks: [
      {
        type: 'accordion',
        visible: true,
        align: 'left',
        eyebrow: 'Good to Know',
        title: 'Frequently Asked Questions',
        items: [
          {
            id: 'fq-1',
            title: 'Do I need an account to preview books?',
            body: 'Opening chapters across the Library, Selected Verse, and Through My Lens are open to read right away.'
          },
          {
            id: 'fq-2',
            title: 'How do Premium Book unlocks work?',
            body: 'Complete a verified Paystack checkout once and the full book stays unlocked on your Reader Account across devices.'
          },
          {
            id: 'fq-3',
            title: 'Are Community private messages really private?',
            body: 'Yes. Direct messages and groups use client-side end-to-end encryption so only conversation members can read them.'
          }
        ],
        style: {
          surface: 'default',
          borderRadius: 16,
          shadow: 'soft',
          paddingTop: 32,
          paddingBottom: 32,
          paddingLeft: 28,
          paddingRight: 28
        }
      }
    ]
  },
  {
    id: 'tpl-collector-cta',
    name: 'Collector Promo Banner',
    category: 'Conversion',
    description: 'Action-focused split promo banner ready for seasonal launches or newsletters.',
    blocks: [
      {
        type: 'callout_banner',
        visible: true,
        eyebrow: 'Collector Access',
        title: 'Unlock Every Chapter Across the Shelf',
        subtitle: 'Create a free Reader Account to sync bookmarks, reading progress, and private community chats.',
        ctaLabel: 'Open Reader Account',
        ctaHref: '/account',
        style: {
          surface: 'accent',
          borderRadius: 18,
          shadow: 'soft',
          paddingTop: 32,
          paddingBottom: 32,
          paddingLeft: 32,
          paddingRight: 32
        }
      }
    ]
  }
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

const VALID_BLOCK_TYPES: CmsBlockType[] = [
  'hero',
  'heading',
  'text_editor',
  'image',
  'button',
  'split_feature',
  'columns',
  'quote',
  'story_card',
  'callout_banner',
  'cta_row',
  'stats',
  'accordion',
  'feature_boxes',
  'testimonials',
  'gallery',
  'video',
  'divider',
  'spacer',
  'builtin_module'
];

export function sanitizeCmsHref(raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return '/';
  if (val.startsWith('#')) {
    const clean = val.slice(1).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
    return clean ? `#${clean}` : '/';
  }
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
  // Allow safe base64 raster data URLs uploaded via validated image uploader (never SVG/HTML)
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(val) && val.length <= 450_000) {
    return val;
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

export function sanitizeHexColor(raw?: string): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export function getSafeVideoEmbedUrl(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const vid = url.searchParams.get('v');
      if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
        return `https://www.youtube-nocookie.com/embed/${vid}`;
      }
      const embedMatch = url.pathname.match(/^\/embed\/([a-zA-Z0-9_-]{6,20})/);
      if (embedMatch) {
        return `https://www.youtube-nocookie.com/embed/${embedMatch[1]}`;
      }
      const shortsMatch = url.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]{6,20})/);
      if (shortsMatch) {
        return `https://www.youtube-nocookie.com/embed/${shortsMatch[1]}`;
      }
    }
    if (host === 'youtu.be') {
      const vid = url.pathname.slice(1).split('/')[0];
      if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
        return `https://www.youtube-nocookie.com/embed/${vid}`;
      }
    }
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const match = url.pathname.match(/(\d{6,14})/);
      if (match) {
        return `https://player.vimeo.com/video/${match[1]}`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function clampNumber(val: unknown, min: number, max: number): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
  return Math.min(max, Math.max(min, val));
}

function sanitizeSafeToken(raw: unknown, maxLen: number): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_\- ]/g, '').slice(0, maxLen);
  return cleaned || undefined;
}

export function sanitizeCmsStyle(raw: unknown): CmsBlockStyle | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const s = raw as Record<string, unknown>;
  const surfaces: CmsSurfacePreset[] = ['default', 'canvas', 'accent', 'obsidian', 'ivory', 'transparent'];
  const families: CmsFontFamily[] = ['serif', 'sans', 'mono'];
  const sizes: CmsFontSizeScale[] = ['sm', 'md', 'lg', 'xl', 'display'];
  const weights: CmsFontWeight[] = ['400', '500', '600', '700'];
  const shadows: CmsShadowDepth[] = ['none', 'soft', 'elevated', 'floating'];
  const animations: CmsAnimationType[] = ['none', 'fade_up', 'fade_in', 'scale_in', 'slide_left', 'slide_right'];
  const maxWidths: CmsMaxWidth[] = ['narrow', 'standard', 'wide', 'full'];
  const aspects: CmsAspectRatio[] = ['auto', '16/9', '4/3', '1/1', '3/4', '2/3'];
  const divStyles: Array<'solid' | 'dashed' | 'dotted' | 'accent'> = ['solid', 'dashed', 'dotted', 'accent'];
  const btnVariants: Array<'solid' | 'soft' | 'dark' | 'link'> = ['solid', 'soft', 'dark', 'link'];
  const btnSizes: Array<'sm' | 'md' | 'lg'> = ['sm', 'md', 'lg'];

  const out: CmsBlockStyle = {};
  if (surfaces.includes(s.surface as CmsSurfacePreset)) out.surface = s.surface as CmsSurfacePreset;
  const bgColor = sanitizeHexColor(s.bgColor as string | undefined);
  if (bgColor) out.bgColor = bgColor;
  const textColor = sanitizeHexColor(s.textColor as string | undefined);
  if (textColor) out.textColor = textColor;
  const accentColor = sanitizeHexColor(s.accentColor as string | undefined);
  if (accentColor) out.accentColor = accentColor;
  if (typeof s.bgImageUrl === 'string' && s.bgImageUrl.trim()) {
    out.bgImageUrl = sanitizeCmsImageUrl(s.bgImageUrl);
  }
  const bgOverlayOpacity = clampNumber(s.bgOverlayOpacity, 0, 95);
  if (bgOverlayOpacity !== undefined) out.bgOverlayOpacity = bgOverlayOpacity;
  if (families.includes(s.fontFamily as CmsFontFamily)) out.fontFamily = s.fontFamily as CmsFontFamily;
  if (sizes.includes(s.fontSize as CmsFontSizeScale)) out.fontSize = s.fontSize as CmsFontSizeScale;
  if (weights.includes(s.fontWeight as CmsFontWeight)) out.fontWeight = s.fontWeight as CmsFontWeight;
  const letterSpacing = clampNumber(s.letterSpacing, -2, 12);
  if (letterSpacing !== undefined) out.letterSpacing = letterSpacing;
  if (typeof s.italic === 'boolean') out.italic = s.italic;
  const borderRadius = clampNumber(s.borderRadius, 0, 48);
  if (borderRadius !== undefined) out.borderRadius = borderRadius;
  if (shadows.includes(s.shadow as CmsShadowDepth)) out.shadow = s.shadow as CmsShadowDepth;
  if (maxWidths.includes(s.maxWidth as CmsMaxWidth)) out.maxWidth = s.maxWidth as CmsMaxWidth;
  if (aspects.includes(s.imageAspect as CmsAspectRatio)) out.imageAspect = s.imageAspect as CmsAspectRatio;
  if (s.imagePosition === 'left' || s.imagePosition === 'right') out.imagePosition = s.imagePosition;
  if (s.columnCount === 2 || s.columnCount === 3 || s.columnCount === 4) out.columnCount = s.columnCount;
  const gap = clampNumber(s.gap, 0, 64);
  if (gap !== undefined) out.gap = gap;
  const pt = clampNumber(s.paddingTop, 0, 140);
  if (pt !== undefined) out.paddingTop = pt;
  const pr = clampNumber(s.paddingRight, 0, 120);
  if (pr !== undefined) out.paddingRight = pr;
  const pb = clampNumber(s.paddingBottom, 0, 140);
  if (pb !== undefined) out.paddingBottom = pb;
  const pl = clampNumber(s.paddingLeft, 0, 120);
  if (pl !== undefined) out.paddingLeft = pl;
  const mt = clampNumber(s.marginTop, 0, 120);
  if (mt !== undefined) out.marginTop = mt;
  const mb = clampNumber(s.marginBottom, 0, 120);
  if (mb !== undefined) out.marginBottom = mb;
  const spacerHeight = clampNumber(s.spacerHeight, 8, 240);
  if (spacerHeight !== undefined) out.spacerHeight = spacerHeight;
  const dividerWidth = clampNumber(s.dividerWidth, 10, 100);
  if (dividerWidth !== undefined) out.dividerWidth = dividerWidth;
  if (divStyles.includes(s.dividerStyle as 'solid' | 'dashed' | 'dotted' | 'accent')) {
    out.dividerStyle = s.dividerStyle as 'solid' | 'dashed' | 'dotted' | 'accent';
  }
  if (btnVariants.includes(s.buttonVariant as 'solid' | 'soft' | 'dark' | 'link')) {
    out.buttonVariant = s.buttonVariant as 'solid' | 'soft' | 'dark' | 'link';
  }
  if (btnSizes.includes(s.buttonSize as 'sm' | 'md' | 'lg')) {
    out.buttonSize = s.buttonSize as 'sm' | 'md' | 'lg';
  }
  if (animations.includes(s.animation as CmsAnimationType)) {
    out.animation = s.animation as CmsAnimationType;
  }
  if (typeof s.hideDesktop === 'boolean') out.hideDesktop = s.hideDesktop;
  if (typeof s.hideTablet === 'boolean') out.hideTablet = s.hideTablet;
  if (typeof s.hideMobile === 'boolean') out.hideMobile = s.hideMobile;
  const anchorId = sanitizeSafeToken(s.anchorId, 60)?.replace(/\s+/g, '-');
  if (anchorId) out.anchorId = anchorId;
  const customClass = sanitizeSafeToken(s.customClass, 80);
  if (customClass) out.customClass = customClass;

  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeCmsItem(raw: unknown): CmsBlockItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const it = raw as Record<string, unknown>;
  const validIcons = ['book', 'feather', 'sparkles', 'heart', 'camera', 'compass', 'star', 'shield'];
  const id =
    typeof it.id === 'string' && it.id.trim()
      ? it.id.trim().slice(0, 60)
      : `item-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    ...(typeof it.title === 'string' ? { title: it.title.slice(0, 160) } : {}),
    ...(typeof it.subtitle === 'string' ? { subtitle: it.subtitle.slice(0, 240) } : {}),
    ...(typeof it.body === 'string' ? { body: it.body.slice(0, 2400) } : {}),
    ...(typeof it.value === 'string' ? { value: it.value.slice(0, 40) } : {}),
    ...(typeof it.label === 'string' ? { label: it.label.slice(0, 100) } : {}),
    ...(typeof it.imageUrl === 'string' && it.imageUrl.trim()
      ? { imageUrl: sanitizeCmsImageUrl(it.imageUrl) }
      : {}),
    ...(typeof it.imageAlt === 'string' ? { imageAlt: it.imageAlt.slice(0, 160) } : {}),
    ...(typeof it.ctaLabel === 'string' ? { ctaLabel: it.ctaLabel.slice(0, 60) } : {}),
    ...(typeof it.ctaHref === 'string' ? { ctaHref: sanitizeCmsHref(it.ctaHref) } : {}),
    ...(validIcons.includes(it.icon as string)
      ? { icon: it.icon as CmsBlockItem['icon'] }
      : {})
  };
}

export function sanitizeCmsBlock(raw: unknown): CmsBlock | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  const type = VALID_BLOCK_TYPES.includes(b.type as CmsBlockType)
    ? (b.type as CmsBlockType)
    : 'story_card';
  const id =
    typeof b.id === 'string' && b.id.trim()
      ? b.id.trim().slice(0, 80)
      : `blk-${Math.random().toString(36).slice(2, 9)}`;

  const items = Array.isArray(b.items)
    ? b.items.map(sanitizeCmsItem).filter((x): x is CmsBlockItem => Boolean(x)).slice(0, 24)
    : undefined;
  const style = sanitizeCmsStyle(b.style);

  return {
    id,
    type,
    visible: b.visible !== false,
    ...(typeof b.eyebrow === 'string' ? { eyebrow: b.eyebrow.slice(0, 120) } : {}),
    ...(typeof b.title === 'string' ? { title: b.title.slice(0, 220) } : {}),
    ...(typeof b.subtitle === 'string' ? { subtitle: b.subtitle.slice(0, 500) } : {}),
    ...(typeof b.body === 'string' ? { body: b.body.slice(0, 8000) } : {}),
    ...(typeof b.quote === 'string' ? { quote: b.quote.slice(0, 1200) } : {}),
    ...(typeof b.attribution === 'string' ? { attribution: b.attribution.slice(0, 140) } : {}),
    ...(typeof b.imageUrl === 'string' ? { imageUrl: sanitizeCmsImageUrl(b.imageUrl) } : {}),
    ...(typeof b.imageAlt === 'string' ? { imageAlt: b.imageAlt.slice(0, 160) } : {}),
    ...(typeof b.videoUrl === 'string' ? { videoUrl: b.videoUrl.slice(0, 400) } : {}),
    ...(typeof b.ctaLabel === 'string' ? { ctaLabel: b.ctaLabel.slice(0, 80) } : {}),
    ...(typeof b.ctaHref === 'string' ? { ctaHref: sanitizeCmsHref(b.ctaHref) } : {}),
    ...(typeof b.secondaryLabel === 'string'
      ? { secondaryLabel: b.secondaryLabel.slice(0, 80) }
      : {}),
    ...(typeof b.secondaryHref === 'string'
      ? { secondaryHref: sanitizeCmsHref(b.secondaryHref) }
      : {}),
    ...(b.align === 'left' || b.align === 'center' || b.align === 'right'
      ? { align: b.align }
      : {}),
    ...(b.moduleKey === 'hero_reading' ||
    b.moduleKey === 'shelf_books' ||
    b.moduleKey === 'poetry_lens'
      ? { moduleKey: b.moduleKey }
      : {}),
    ...(items && items.length > 0 ? { items } : {}),
    ...(style ? { style } : {})
  };
}

export function parseImportedCmsDocument(
  rawJson: string,
  fallbackSlug: CmsPageSlug
): { blocks?: CmsBlock[]; title?: string; error?: string } {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const rawBlocks = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.blocks)
        ? parsed.blocks
        : null;
    if (!rawBlocks || rawBlocks.length === 0) {
      return { error: 'JSON file does not contain any valid page blocks.' };
    }
    const sanitized = rawBlocks
      .map(sanitizeCmsBlock)
      .filter((b): b is CmsBlock => Boolean(b))
      .slice(0, 60);
    if (sanitized.length === 0) {
      return { error: 'Could not parse any supported sections from that JSON.' };
    }
    return {
      blocks: sanitized,
      title:
        typeof parsed.title === 'string' && parsed.title.trim()
          ? parsed.title.trim().slice(0, 140)
          : DEFAULT_CMS_PAGES[fallbackSlug].title
    };
  } catch {
    return { error: 'Invalid JSON syntax. Please import a file exported from Luminous Ink.' };
  }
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
    blocks: def.blocks.map((b) => ({
      ...b,
      ...(b.style ? { style: { ...b.style } } : {}),
      ...(b.items ? { items: b.items.map((it) => ({ ...it })) } : {})
    }))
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
