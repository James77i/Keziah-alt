import {
  AlignLeft,
  BarChart3,
  Columns3,
  FileText,
  Grid,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  MessageSquareQuote,
  Minus,
  MousePointerClick,
  Play,
  Quote,
  Space,
  Sparkles,
  Type
} from 'lucide-react';
import type { CmsBlock, CmsBlockType } from '../../lib/cms';

export type EditableCmsBlockType = Exclude<CmsBlockType, 'builtin_module'>;

export interface CmsWidgetDefinition {
  type: EditableCmsBlockType;
  category: 'Basic' | 'Editorial' | 'Interactive';
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const CMS_WIDGET_CATALOG: CmsWidgetDefinition[] = [
  // Basic
  {
    type: 'heading',
    category: 'Basic',
    label: 'Heading',
    description: 'Standalone title with optional eyebrow',
    icon: Type
  },
  {
    type: 'text_editor',
    category: 'Basic',
    label: 'Text Editor',
    description: 'Multi-paragraph editorial prose',
    icon: AlignLeft
  },
  {
    type: 'image',
    category: 'Basic',
    label: 'Image',
    description: 'Single frame with aspect & caption',
    icon: ImageIcon
  },
  {
    type: 'button',
    category: 'Basic',
    label: 'Button',
    description: 'Styled CTA link with size options',
    icon: MousePointerClick
  },
  {
    type: 'columns',
    category: 'Basic',
    label: 'Columns Grid',
    description: '2, 3, or 4 editable content columns',
    icon: Columns3
  },
  {
    type: 'divider',
    category: 'Basic',
    label: 'Divider',
    description: 'Clean horizontal line separator',
    icon: Minus
  },
  {
    type: 'spacer',
    category: 'Basic',
    label: 'Spacer',
    description: 'Adjustable vertical breathing room',
    icon: Space
  },
  // Editorial
  {
    type: 'hero',
    category: 'Editorial',
    label: 'Page Hero',
    description: 'Display title, subtitle, bg & CTAs',
    icon: LayoutTemplate
  },
  {
    type: 'split_feature',
    category: 'Editorial',
    label: 'Split Feature',
    description: 'Image left/right beside story copy',
    icon: Layers
  },
  {
    type: 'quote',
    category: 'Editorial',
    label: 'Quote Block',
    description: 'Blockquote with attribution note',
    icon: Quote
  },
  {
    type: 'story_card',
    category: 'Editorial',
    label: 'Prose Card',
    description: 'Contained narrative section',
    icon: FileText
  },
  {
    type: 'callout_banner',
    category: 'Editorial',
    label: 'Promo Banner',
    description: 'High-contrast announcement strip',
    icon: Sparkles
  },
  {
    type: 'cta_row',
    category: 'Editorial',
    label: 'Button Pair',
    description: 'Primary + secondary action row',
    icon: MousePointerClick
  },
  // Interactive & Media
  {
    type: 'feature_boxes',
    category: 'Interactive',
    label: 'Icon Boxes',
    description: 'Multi-column icon highlight cards',
    icon: Layers
  },
  {
    type: 'stats',
    category: 'Interactive',
    label: 'Counters',
    description: 'Tabular numeric milestone strip',
    icon: BarChart3
  },
  {
    type: 'accordion',
    category: 'Interactive',
    label: 'FAQ Accordion',
    description: 'Expandable reader Q&A items',
    icon: HelpCircle
  },
  {
    type: 'testimonials',
    category: 'Interactive',
    label: 'Testimonials',
    description: 'Attributed reader praise cards',
    icon: MessageSquareQuote
  },
  {
    type: 'gallery',
    category: 'Interactive',
    label: 'Image Gallery',
    description: 'Curated multi-column photo grid',
    icon: Grid
  },
  {
    type: 'video',
    category: 'Interactive',
    label: 'Video Embed',
    description: 'Safe YouTube or Vimeo player',
    icon: Play
  }
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createBlockFromTemplate(type: EditableCmsBlockType): CmsBlock {
  const id = makeId(type);
  switch (type) {
    case 'heading':
      return {
        id,
        type,
        visible: true,
        align: 'left',
        eyebrow: 'Section',
        title: 'A New Chapter Begins',
        subtitle: 'Add a quiet supporting line below your heading.',
        style: { fontFamily: 'serif', fontSize: 'lg', surface: 'transparent' }
      };
    case 'text_editor':
      return {
        id,
        type,
        visible: true,
        align: 'left',
        body: 'Write your narrative paragraphs here. Blank lines automatically create refined vertical spacing between thoughts.\n\nKeep lines focused so readers can move effortlessly across the page.',
        style: { fontFamily: 'sans', surface: 'transparent' }
      };
    case 'image':
      return {
        id,
        type,
        visible: true,
        align: 'center',
        imageUrl: '/crimson-trails-cover.png',
        imageAlt: 'Featured book visual',
        subtitle: 'Add an optional caption beneath your image.',
        style: { imageAspect: '16/9', borderRadius: 16, surface: 'transparent' }
      };
    case 'button':
      return {
        id,
        type,
        visible: true,
        align: 'center',
        ctaLabel: 'Explore the Library',
        ctaHref: '/library',
        style: { buttonVariant: 'solid', buttonSize: 'md' }
      };
    case 'columns':
      return {
        id,
        type,
        visible: true,
        align: 'left',
        eyebrow: 'Highlights',
        title: 'Explore More',
        items: [
          {
            id: makeId('col'),
            title: 'Crimson Trails',
            body: 'Secrets carried across quiet corridors and unforgettable choices.',
            ctaLabel: 'Read preview',
            ctaHref: '/books/crimson-trails'
          },
          {
            id: makeId('col'),
            title: 'Broken Hearts',
            body: 'Intimate reflections on tenderness, grief, and finding steady ground.',
            ctaLabel: 'Read preview',
            ctaHref: '/books/broken-hearts'
          }
        ],
        style: { columnCount: 2, gap: 18, surface: 'transparent' }
      };
    case 'divider':
      return {
        id,
        type,
        visible: true,
        align: 'center',
        style: { dividerWidth: 100, dividerStyle: 'accent', paddingTop: 12, paddingBottom: 12 }
      };
    case 'spacer':
      return {
        id,
        type,
        visible: true,
        style: { spacerHeight: 48 }
      };
    case 'hero':
      return {
        id,
        type,
        visible: true,
        align: 'center',
        eyebrow: 'Featured Collection',
        title: 'Silence, Put Into Words',
        subtitle: 'Craft a headline banner with custom colors, imagery, and actions.',
        ctaLabel: 'Explore the Library',
        ctaHref: '/library',
        secondaryLabel: 'Meet the Author',
        secondaryHref: '/author',
        style: { surface: 'default', borderRadius: 20, shadow: 'soft', paddingTop: 48, paddingBottom: 48, paddingLeft: 28, paddingRight: 28 }
      };
    case 'split_feature':
      return {
        id,
        type,
        visible: true,
        eyebrow: 'Spotlight',
        title: 'Behind the Next Story',
        imageUrl: '/crimson-trails-cover.png',
        imageAlt: 'Book cover spotlight',
        body: 'Share an editorial note, behind-the-scenes reflection, or reading guide here.\n\nSeparate paragraphs with a blank line.',
        ctaLabel: 'Explore the Book',
        ctaHref: '/books/crimson-trails',
        style: { imagePosition: 'left', surface: 'default', borderRadius: 18, shadow: 'soft' }
      };
    case 'quote':
      return {
        id,
        type,
        visible: true,
        align: 'center',
        eyebrow: 'Author Reflection',
        quote: 'Silence holds the stories waiting patiently for ink.',
        attribution: 'M.L.',
        style: { surface: 'default', borderRadius: 18, shadow: 'soft' }
      };
    case 'callout_banner':
      return {
        id,
        type,
        visible: true,
        eyebrow: 'Announcement',
        title: 'New Chapter Release',
        subtitle: 'Sign in with a Reader Account or unlock the full edition with Paystack.',
        ctaLabel: 'Open Library',
        ctaHref: '/library',
        style: { surface: 'accent', borderRadius: 18, shadow: 'soft' }
      };
    case 'cta_row':
      return {
        id,
        type,
        visible: true,
        align: 'center',
        ctaLabel: 'Explore the Library',
        ctaHref: '/library',
        secondaryLabel: 'Meet the Author',
        secondaryHref: '/author'
      };
    case 'feature_boxes':
      return {
        id,
        type,
        visible: true,
        align: 'left',
        eyebrow: 'Inside Luminous Ink',
        title: 'What You Will Find Here',
        items: [
          { id: makeId('fb'), icon: 'book', title: 'Novels & Stories', body: 'Immersive fiction built for late-night reading.' },
          { id: makeId('fb'), icon: 'feather', title: 'Selected Verse', body: 'Poetry crafted to linger long after the page closes.' },
          { id: makeId('fb'), icon: 'camera', title: 'Through My Lens', body: 'Visual fragments captured alongside the writing.' }
        ],
        style: { columnCount: 3, gap: 16, surface: 'transparent' }
      };
    case 'stats':
      return {
        id,
        type,
        visible: true,
        align: 'center',
        eyebrow: 'Archive Highlights',
        items: [
          { id: makeId('st'), value: '3', label: 'Published Books' },
          { id: makeId('st'), value: '24+', label: 'Chapters & Poems' },
          { id: makeId('st'), value: '3', label: 'Reading Themes' }
        ],
        style: { columnCount: 3, surface: 'accent', borderRadius: 18 }
      };
    case 'accordion':
      return {
        id,
        type,
        visible: true,
        align: 'left',
        eyebrow: 'Reader Guide',
        title: 'Frequently Asked Questions',
        items: [
          {
            id: makeId('aq'),
            title: 'How do I unlock premium chapters?',
            body: 'Sign in with your Reader Account and complete a one-time Paystack checkout on any premium book page.'
          },
          {
            id: makeId('aq'),
            title: 'Can I read in light or dark themes?',
            body: 'Yes. Switch smoothly between Light and Dark across the site, plus Black, Paper, and Sepia in the Reading Room.'
          }
        ],
        style: { surface: 'default', borderRadius: 16, shadow: 'soft' }
      };
    case 'testimonials':
      return {
        id,
        type,
        visible: true,
        align: 'center',
        eyebrow: 'Reader Voices',
        title: 'Words From Readers',
        items: [
          {
            id: makeId('tm'),
            body: 'Every chapter feels quiet and unforgettable—like reading a private journal by candlelight.',
            title: 'Amara O.',
            subtitle: 'Reader Club Member'
          },
          {
            id: makeId('tm'),
            body: 'The blend of fiction, poetry, and photography gives Luminous Ink a calm rhythm unlike any other site.',
            title: 'Daniel K.',
            subtitle: 'Collector Edition Reader'
          }
        ],
        style: { columnCount: 2, surface: 'default', borderRadius: 18, shadow: 'soft' }
      };
    case 'gallery':
      return {
        id,
        type,
        visible: true,
        align: 'center',
        eyebrow: 'Visual Showcase',
        title: 'Selected Frames',
        items: [
          { id: makeId('gl'), imageUrl: '/crimson-trails-cover.png', title: 'Crimson Trails' },
          { id: makeId('gl'), imageUrl: '/broken-hearts-cover.png', title: 'Broken Hearts' },
          { id: makeId('gl'), imageUrl: '/deadly-alliance-cover.png', title: 'Deadly Alliance' }
        ],
        style: { columnCount: 3, gap: 14, imageAspect: '3/4', surface: 'transparent' }
      };
    case 'video':
      return {
        id,
        type,
        visible: true,
        align: 'center',
        eyebrow: 'Watch',
        title: 'Book Trailer & Reading',
        subtitle: 'Paste a YouTube or Vimeo URL in the Content tab.',
        videoUrl: '',
        style: { surface: 'default', borderRadius: 18, shadow: 'soft' }
      };
    default:
      return {
        id,
        type: 'story_card',
        visible: true,
        align: 'center',
        eyebrow: 'Author Note',
        title: 'A Note to Readers',
        body: 'Write paragraphs for this page. Blank lines automatically create clean spacing.',
        style: { surface: 'default', borderRadius: 18, shadow: 'soft' }
      };
  }
}

export function getBlockLabel(block: CmsBlock): string {
  if (block.type === 'builtin_module') return 'Live Module';
  const def = CMS_WIDGET_CATALOG.find((w) => w.type === block.type);
  return def ? def.label : block.type.replace(/_/g, ' ');
}
