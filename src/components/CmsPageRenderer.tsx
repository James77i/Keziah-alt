import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Camera,
  ChevronDown,
  Compass,
  Feather,
  Heart,
  Play,
  Quote,
  Shield,
  Sparkles,
  Star
} from 'lucide-react';
import {
  fetchCmsPage,
  getDefaultCmsPage,
  getSafeVideoEmbedUrl,
  sanitizeCmsHref,
  sanitizeCmsImageUrl,
  sanitizeHexColor,
  type CmsAspectRatio,
  type CmsBlock,
  type CmsBlockItem,
  type CmsBlockStyle,
  type CmsPageDocument,
  type CmsPageSlug
} from '../lib/cms';
import { ImageWithFallback } from './ImageWithFallback';

// eslint-disable-next-line react-refresh/only-export-components
export function useCmsPage(slug: CmsPageSlug): CmsPageDocument {
  const [docState, setDocState] = useState<{ slug: CmsPageSlug; doc: CmsPageDocument }>(() => ({
    slug,
    doc: getDefaultCmsPage(slug)
  }));

  useEffect(() => {
    let active = true;

    const refresh = () => {
      fetchCmsPage(slug).then((loaded) => {
        if (active) setDocState({ slug, doc: loaded });
      });
    };

    refresh();

    const handleUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ slug?: string }>).detail;
      if (!detail?.slug || detail.slug === slug) {
        refresh();
      }
    };

    window.addEventListener('luminous-cms-updated', handleUpdated);
    return () => {
      active = false;
      window.removeEventListener('luminous-cms-updated', handleUpdated);
    };
  }, [slug]);

  return docState.slug === slug ? docState.doc : getDefaultCmsPage(slug);
}

function SafeLink({
  href,
  className,
  style,
  children,
  editorMode = false
}: {
  href?: string;
  className: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
  editorMode?: boolean;
}) {
  if (editorMode) {
    return (
      <span className={className} style={style}>
        {children}
      </span>
    );
  }
  const safe = sanitizeCmsHref(href);
  if (safe.startsWith('#')) {
    return (
      <a href={safe} className={className} style={style}>
        {children}
      </a>
    );
  }
  const isExternal = safe.startsWith('http://') || safe.startsWith('https://');
  if (isExternal) {
    return (
      <a href={safe} target="_blank" rel="noopener noreferrer" className={className} style={style}>
        {children}
      </a>
    );
  }
  return (
    <Link to={safe} className={className} style={style}>
      {children}
    </Link>
  );
}

function splitParagraphs(text?: string): string[] {
  if (!text) return [];
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function renderItemIcon(icon?: CmsBlockItem['icon'], className = 'w-4 h-4') {
  switch (icon) {
    case 'feather':
      return <Feather className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'camera':
      return <Camera className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'shield':
      return <Shield className={className} />;
    default:
      return <BookOpen className={className} />;
  }
}

function getSurfaceClasses(style?: CmsBlockStyle, fallback: CmsBlockStyle['surface'] = 'default'): string {
  const surface = style?.surface || fallback;
  if (style?.bgColor) return '';
  switch (surface) {
    case 'transparent':
      return 'bg-transparent';
    case 'canvas':
      return 'bg-li-canvas/80 text-[#111111] dark:text-white';
    case 'accent':
      return 'bg-li-accent/14 text-[#111111] dark:text-white';
    case 'obsidian':
      return 'bg-[#111111] text-[#f7f3eb]';
    case 'ivory':
      return 'bg-[#f7f3eb] text-[#1c1917] dark:bg-[#191714] dark:text-[#f7f3eb]';
    default:
      return 'bg-li-surface text-[#111111] dark:text-white';
  }
}

function getShadowClass(depth?: CmsBlockStyle['shadow'], fallback: CmsBlockStyle['shadow'] = 'soft'): string {
  const chosen = depth || fallback;
  switch (chosen) {
    case 'none':
      return '';
    case 'elevated':
      return 'shadow-[0_14px_38px_rgba(0,0,0,0.12)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.65)]';
    case 'floating':
      return 'shadow-[0_24px_60px_rgba(0,0,0,0.18)] dark:shadow-[0_28px_72px_rgba(0,0,0,0.82)]';
    default:
      return 'shadow-xs';
  }
}

function getFontFamilyClass(family?: CmsBlockStyle['fontFamily'], fallback: CmsBlockStyle['fontFamily'] = 'serif'): string {
  const chosen = family || fallback;
  if (chosen === 'sans') return 'font-sans';
  if (chosen === 'mono') return 'font-mono';
  return 'font-serif';
}

function getHeadingSizeClass(size?: CmsBlockStyle['fontSize'], compact = false, defaultScale: 'hero' | 'section' = 'section'): string {
  if (compact) {
    if (size === 'sm') return 'text-xl';
    if (size === 'md') return 'text-2xl';
    if (size === 'lg') return 'text-2xl sm:text-3xl';
    if (size === 'xl') return 'text-3xl';
    if (size === 'display') return 'text-3xl sm:text-4xl';
    return defaultScale === 'hero' ? 'text-3xl' : 'text-2xl';
  }
  switch (size) {
    case 'sm':
      return 'text-xl sm:text-2xl';
    case 'md':
      return 'text-2xl sm:text-3xl';
    case 'lg':
      return 'text-3xl sm:text-4xl';
    case 'xl':
      return 'text-4xl sm:text-5xl';
    case 'display':
      return 'text-4xl sm:text-6xl';
    default:
      return defaultScale === 'hero' ? 'text-4xl sm:text-6xl' : 'text-3xl sm:text-4xl';
  }
}

function getMaxWidthClass(maxWidth?: CmsBlockStyle['maxWidth']): string {
  switch (maxWidth) {
    case 'narrow':
      return 'max-w-xl mx-auto';
    case 'standard':
      return 'max-w-3xl mx-auto';
    case 'wide':
      return 'max-w-5xl mx-auto';
    case 'full':
      return 'w-full';
    default:
      return 'w-full';
  }
}

function getAspectClass(aspect?: CmsAspectRatio): string {
  switch (aspect) {
    case '16/9':
      return 'aspect-[16/9]';
    case '4/3':
      return 'aspect-[4/3]';
    case '1/1':
      return 'aspect-square';
    case '3/4':
      return 'aspect-[3/4]';
    case '2/3':
      return 'aspect-[2/3]';
    default:
      return '';
  }
}

function getColumnGridClass(count?: 2 | 3 | 4): string {
  if (count === 4) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
  if (count === 3) return 'grid-cols-1 md:grid-cols-3';
  return 'grid-cols-1 md:grid-cols-2';
}

function getResponsiveVisibilityClasses(style?: CmsBlockStyle): string {
  const classes: string[] = [];
  if (style?.hideMobile) classes.push('hidden md:block');
  if (style?.hideTablet) classes.push('md:hidden lg:block');
  if (style?.hideDesktop) classes.push('lg:hidden');
  return classes.join(' ');
}

function getAlignTextClass(align?: CmsBlock['align'], defaultAlign: 'left' | 'center' | 'right' = 'left'): string {
  const a = align || defaultAlign;
  if (a === 'center') return 'text-center';
  if (a === 'right') return 'text-right';
  return 'text-left';
}

function getAlignJustifyClass(align?: CmsBlock['align'], defaultAlign: 'left' | 'center' | 'right' = 'left'): string {
  const a = align || defaultAlign;
  if (a === 'center') return 'justify-center';
  if (a === 'right') return 'justify-end';
  return 'justify-start';
}

function getButtonVariantClass(variant?: CmsBlockStyle['buttonVariant'], accentOverride?: string): string {
  if (accentOverride && (!variant || variant === 'solid')) {
    return 'text-white hover:opacity-90';
  }
  switch (variant) {
    case 'soft':
      return 'bg-black/[0.06] dark:bg-white/[0.1] text-[#111111] dark:text-white hover:bg-black/[0.1] dark:hover:bg-white/[0.16]';
    case 'dark':
      return 'bg-[#111111] text-white dark:bg-white dark:text-[#111111] hover:opacity-90';
    case 'link':
      return 'bg-transparent text-li-accent-strong hover:underline px-0 py-0';
    default:
      return 'bg-li-accent text-li-accent-fg hover:bg-li-accent-hover';
  }
}

function getButtonSizeClass(size?: CmsBlockStyle['buttonSize']): string {
  if (size === 'sm') return 'px-4 py-1.5 text-[11px]';
  if (size === 'lg') return 'px-7 py-3 text-sm';
  return 'px-5 py-2.5 text-xs';
}

function buildContainerInlineStyle(
  style?: CmsBlockStyle,
  hasDefaultPadding = true
): React.CSSProperties {
  const out: React.CSSProperties = {};
  const bg = sanitizeHexColor(style?.bgColor);
  const fg = sanitizeHexColor(style?.textColor);
  if (bg) out.backgroundColor = bg;
  if (fg) out.color = fg;
  if (typeof style?.borderRadius === 'number') out.borderRadius = `${style.borderRadius}px`;
  if (typeof style?.paddingTop === 'number') out.paddingTop = `${style.paddingTop}px`;
  if (typeof style?.paddingRight === 'number') out.paddingRight = `${style.paddingRight}px`;
  if (typeof style?.paddingBottom === 'number') out.paddingBottom = `${style.paddingBottom}px`;
  if (typeof style?.paddingLeft === 'number') out.paddingLeft = `${style.paddingLeft}px`;
  if (typeof style?.marginTop === 'number') out.marginTop = `${style.marginTop}px`;
  if (typeof style?.marginBottom === 'number') out.marginBottom = `${style.marginBottom}px`;
  if (!hasDefaultPadding && typeof style?.paddingTop !== 'number') {
    // leave padding controlled strictly by user
  }
  return out;
}

function AccordionItems({
  items,
  accentColor,
  isDarkSurface
}: {
  items: CmsBlockItem[];
  accentColor?: string;
  isDarkSurface: boolean;
}) {
  const [openId, setOpenId] = useState<string>(items[0]?.id || '');

  return (
    <div className="space-y-2">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div
            key={item.id}
            className={`rounded-xl overflow-hidden transition-colors ${
              isDarkSurface
                ? 'bg-white/[0.06]'
                : 'bg-black/[0.03] dark:bg-white/[0.05]'
            }`}
          >
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? '' : item.id)}
              aria-expanded={isOpen}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <span className="text-sm font-medium">{item.title || 'Question'}</span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                  isOpen ? 'rotate-180' : ''
                }`}
                style={accentColor ? { color: accentColor } : undefined}
              />
            </button>
            {isOpen && item.body && (
              <div className="px-4 pb-4 text-sm leading-relaxed opacity-80 whitespace-pre-wrap">
                {item.body}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function CmsBlockRenderer({
  block,
  compact = false,
  editorMode = false,
  onInlineChange
}: {
  block: CmsBlock;
  compact?: boolean;
  editorMode?: boolean;
  onInlineChange?: (patch: Partial<CmsBlock>) => void;
}) {
  if (!block.visible || block.type === 'builtin_module') return null;

  const s = block.style;
  const accentColor = sanitizeHexColor(s?.accentColor);
  const textColor = sanitizeHexColor(s?.textColor);
  const bgImage = s?.bgImageUrl ? sanitizeCmsImageUrl(s.bgImageUrl) : null;
  const overlayOpacity = typeof s?.bgOverlayOpacity === 'number' ? s.bgOverlayOpacity : 52;
  const isDarkSurface = s?.surface === 'obsidian' || Boolean(bgImage);
  const isCentered = block.align === 'center' || (!block.align && block.type !== 'hero');
  const alignText = getAlignTextClass(block.align, block.type === 'hero' || block.type === 'quote' ? 'center' : 'left');
  const alignJustify = getAlignJustifyClass(block.align, block.type === 'hero' || block.type === 'quote' ? 'center' : 'left');
  const fontClass = getFontFamilyClass(s?.fontFamily, 'serif');
  const weightStyle: React.CSSProperties = {
    ...(s?.fontWeight ? { fontWeight: Number(s.fontWeight) } : {}),
    ...(typeof s?.letterSpacing === 'number' ? { letterSpacing: `${s.letterSpacing}px` } : {}),
    ...(s?.italic ? { fontStyle: 'italic' } : {}),
    ...(textColor ? { color: textColor } : {})
  };
  const accentStyle: React.CSSProperties | undefined = accentColor
    ? { color: accentColor }
    : undefined;
  const btnStyle: React.CSSProperties | undefined =
    accentColor && (!s?.buttonVariant || s.buttonVariant === 'solid')
      ? { backgroundColor: accentColor, color: '#ffffff' }
      : undefined;

  const animClass =
    !editorMode && s?.animation && s.animation !== 'none' ? `cms-anim-${s.animation}` : '';
  const visClass = editorMode ? '' : getResponsiveVisibilityClasses(s);
  const wrapClass = `${getMaxWidthClass(s?.maxWidth)} ${animClass} ${visClass} ${s?.customClass || ''}`.trim();

  const editableProps = (field: 'title' | 'subtitle' | 'quote' | 'eyebrow') =>
    editorMode && onInlineChange
      ? {
          contentEditable: true,
          suppressContentEditableWarning: true,
          onBlur: (e: React.FocusEvent<HTMLElement>) => {
            const nextVal = e.currentTarget.textContent || '';
            if (nextVal !== (block[field] || '')) {
              onInlineChange({ [field]: nextVal });
            }
          },
          onClick: (e: React.MouseEvent) => e.stopPropagation()
        }
      : {};

  const renderSurfaceWrapper = (
    content: React.ReactNode,
    defaultSurface: CmsBlockStyle['surface'],
    defaultPaddingClass: string,
    defaultRadiusClass = 'rounded-xl',
    defaultShadow: CmsBlockStyle['shadow'] = 'soft'
  ) => {
    const surfaceCls = getSurfaceClasses(s, defaultSurface);
    const shadowCls =
      (s?.surface || defaultSurface) === 'transparent' && !s?.shadow
        ? ''
        : getShadowClass(s?.shadow, defaultShadow);
    const hasCustomPadding =
      typeof s?.paddingTop === 'number' ||
      typeof s?.paddingRight === 'number' ||
      typeof s?.paddingBottom === 'number' ||
      typeof s?.paddingLeft === 'number';

    return (
      <div id={s?.anchorId || undefined} className={wrapClass}>
        <section
          className={`relative overflow-hidden ${defaultRadiusClass} ${surfaceCls} ${shadowCls} ${
            hasCustomPadding ? '' : defaultPaddingClass
          } ${alignText}`}
          style={buildContainerInlineStyle(s, !hasCustomPadding)}
        >
          {bgImage && (
            <>
              <img
                src={bgImage}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-black pointer-events-none"
                style={{ opacity: overlayOpacity / 100 }}
              />
            </>
          )}
          <div className="relative z-10">{content}</div>
        </section>
      </div>
    );
  };

  // ==================== DIVIDER ====================
  if (block.type === 'divider') {
    const widthPct = typeof s?.dividerWidth === 'number' ? s.dividerWidth : 100;
    const divStyle = s?.dividerStyle || 'solid';
    return (
      <div
        id={s?.anchorId || undefined}
        className={`${wrapClass} flex ${alignJustify}`}
        style={{
          paddingTop: `${s?.paddingTop ?? 12}px`,
          paddingBottom: `${s?.paddingBottom ?? 12}px`,
          marginTop: typeof s?.marginTop === 'number' ? `${s.marginTop}px` : undefined,
          marginBottom: typeof s?.marginBottom === 'number' ? `${s.marginBottom}px` : undefined
        }}
      >
        <div
          aria-hidden="true"
          style={{
            width: `${widthPct}%`,
            height: divStyle === 'accent' ? '2px' : '1px',
            backgroundColor:
              divStyle === 'accent'
                ? accentColor || 'var(--li-accent)'
                : divStyle === 'solid'
                  ? 'rgba(128,128,128,0.22)'
                  : 'transparent',
            backgroundImage:
              divStyle === 'dashed'
                ? 'repeating-linear-gradient(to right, rgba(128,128,128,0.38) 0 8px, transparent 8px 14px)'
                : divStyle === 'dotted'
                  ? 'repeating-linear-gradient(to right, rgba(128,128,128,0.42) 0 2px, transparent 2px 7px)'
                  : undefined
          }}
        />
      </div>
    );
  }

  // ==================== SPACER ====================
  if (block.type === 'spacer') {
    const h = s?.spacerHeight ?? 40;
    return (
      <div
        id={s?.anchorId || undefined}
        className={`${wrapClass} ${editorMode ? 'flex items-center justify-center bg-li-accent/8 rounded-lg text-[10px] font-mono text-li-accent-strong' : ''}`}
        style={{ height: `${h}px` }}
        aria-hidden={!editorMode}
      >
        {editorMode ? `Spacer · ${h}px` : null}
      </div>
    );
  }

  // ==================== HEADING ====================
  if (block.type === 'heading') {
    return renderSurfaceWrapper(
      <div className={isCentered ? 'max-w-2xl mx-auto' : 'max-w-3xl'}>
        {block.eyebrow && (
          <p
            {...editableProps('eyebrow')}
            className={`text-xs font-medium tracking-[0.18em] uppercase ${
              isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
            }`}
            style={accentStyle}
          >
            {block.eyebrow}
          </p>
        )}
        <h2
          {...editableProps('title')}
          className={`mt-1.5 ${fontClass} font-medium tracking-tight ${getHeadingSizeClass(
            s?.fontSize,
            compact,
            'section'
          )}`}
          style={weightStyle}
        >
          {block.title || 'Editorial Heading'}
        </h2>
        {block.subtitle && (
          <p
            {...editableProps('subtitle')}
            className={`mt-2.5 text-sm sm:text-base leading-relaxed opacity-80`}
          >
            {block.subtitle}
          </p>
        )}
      </div>,
      'transparent',
      compact ? 'px-2 py-2' : 'px-1 py-2',
      'rounded-xl',
      'none'
    );
  }

  // ==================== TEXT EDITOR ====================
  if (block.type === 'text_editor') {
    const paragraphs = splitParagraphs(block.body);
    return renderSurfaceWrapper(
      <div
        className={`space-y-3.5 text-[15px] leading-[1.85] opacity-85 ${
          s?.fontFamily === 'serif' ? 'font-serif text-[17px]' : s?.fontFamily === 'mono' ? 'font-mono text-sm' : 'font-sans'
        } ${block.align === 'center' ? 'max-w-2xl mx-auto' : ''}`}
        style={weightStyle}
      >
        {paragraphs.length > 0 ? (
          paragraphs.map((p, idx) => <p key={idx}>{p}</p>)
        ) : (
          <p>Add your prose paragraphs inside the inspector to update this section.</p>
        )}
      </div>,
      'transparent',
      'px-2 py-2',
      'rounded-xl',
      'none'
    );
  }

  // ==================== IMAGE ====================
  if (block.type === 'image') {
    const imgUrl = sanitizeCmsImageUrl(block.imageUrl);
    const aspectCls = getAspectClass(s?.imageAspect);
    return renderSurfaceWrapper(
      <figure className="space-y-2.5">
        <div
          className={`overflow-hidden rounded-xl bg-black/[0.04] dark:bg-white/[0.06] ${aspectCls} ${
            block.align === 'center' ? 'mx-auto' : ''
          }`}
          style={{
            borderRadius: typeof s?.borderRadius === 'number' ? `${s.borderRadius}px` : undefined
          }}
        >
          <ImageWithFallback
            src={imgUrl}
            alt={block.imageAlt || block.title || 'Editorial visual'}
            className="w-full h-full object-cover"
            containerClassName="w-full h-full"
          />
        </div>
        {(block.subtitle || block.title) && (
          <figcaption className="text-xs opacity-65">
            {block.subtitle || block.title}
          </figcaption>
        )}
      </figure>,
      'transparent',
      'px-0 py-1',
      'rounded-xl',
      'none'
    );
  }

  // ==================== BUTTON ====================
  if (block.type === 'button') {
    return (
      <div
        id={s?.anchorId || undefined}
        className={`${wrapClass} flex ${alignJustify}`}
        style={{
          paddingTop: `${s?.paddingTop ?? 8}px`,
          paddingBottom: `${s?.paddingBottom ?? 8}px`
        }}
      >
        <SafeLink
          editorMode={editorMode}
          href={block.ctaHref}
          style={btnStyle}
          className={`inline-flex items-center gap-2 rounded-full font-semibold transition-all whitespace-nowrap ${getButtonSizeClass(
            s?.buttonSize
          )} ${getButtonVariantClass(s?.buttonVariant, accentColor)}`}
        >
          <span>{block.ctaLabel || 'Explore Library'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </SafeLink>
      </div>
    );
  }

  // ==================== VIDEO EMBED ====================
  if (block.type === 'video') {
    const embedUrl = getSafeVideoEmbedUrl(block.videoUrl);
    return renderSurfaceWrapper(
      <div className="space-y-3">
        {(block.eyebrow || block.title) && (
          <div className="space-y-1">
            {block.eyebrow && (
              <p
                className="text-xs font-medium tracking-[0.18em] uppercase text-li-accent-strong"
                style={accentStyle}
              >
                {block.eyebrow}
              </p>
            )}
            {block.title && (
              <h2 className={`${fontClass} text-2xl sm:text-3xl font-medium`} style={weightStyle}>
                {block.title}
              </h2>
            )}
          </div>
        )}
        {embedUrl ? (
          <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden bg-black">
            <iframe
              src={embedUrl}
              title={block.title || 'Embedded video'}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="absolute inset-0 w-full h-full"
            />
          </div>
        ) : (
          <div className="w-full aspect-[16/9] rounded-xl bg-black/[0.06] dark:bg-white/[0.06] flex flex-col items-center justify-center gap-2 text-xs opacity-70 p-6 text-center">
            <Play className="w-8 h-8 text-li-accent-strong" />
            <span>Paste a YouTube or Vimeo link in the inspector to display this video safely.</span>
          </div>
        )}
        {block.subtitle && <p className="text-xs opacity-70">{block.subtitle}</p>}
      </div>,
      'default',
      compact ? 'p-4' : 'p-6 sm:p-8'
    );
  }

  // ==================== HERO ====================
  if (block.type === 'hero') {
    const hasCustomSurface = Boolean(
      bgImage || s?.bgColor || (s?.surface && s.surface !== 'transparent')
    );
    const content = (
      <div className={block.align === 'left' ? 'max-w-2xl' : block.align === 'right' ? 'max-w-2xl ml-auto' : 'max-w-2xl mx-auto'}>
        {block.eyebrow && (
          <p
            {...editableProps('eyebrow')}
            className={`text-xs font-medium tracking-[0.2em] uppercase ${
              isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
            }`}
            style={accentStyle}
          >
            {block.eyebrow}
          </p>
        )}
        {block.title && (
          <h1
            {...editableProps('title')}
            className={`mt-2.5 ${fontClass} font-medium tracking-tight ${getHeadingSizeClass(
              s?.fontSize,
              compact,
              'hero'
            )} ${isDarkSurface ? 'text-white' : ''}`}
            style={weightStyle}
          >
            {block.title}
          </h1>
        )}
        {block.subtitle && (
          <p
            {...editableProps('subtitle')}
            className={`mt-4 font-serif italic leading-relaxed ${
              isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
            } ${compact ? 'text-base sm:text-lg' : 'text-lg sm:text-2xl'}`}
            style={accentStyle}
          >
            {block.subtitle}
          </p>
        )}
        {(block.ctaLabel || block.secondaryLabel) && (
          <div className={`mt-6 flex flex-wrap items-center gap-3 ${alignJustify}`}>
            {block.ctaLabel && (
              <SafeLink
                editorMode={editorMode}
                href={block.ctaHref}
                style={btnStyle}
                className={`inline-flex items-center gap-2 rounded-full font-semibold transition-all whitespace-nowrap ${getButtonSizeClass(
                  s?.buttonSize
                )} ${getButtonVariantClass(s?.buttonVariant, accentColor)}`}
              >
                <span>{block.ctaLabel}</span>
              </SafeLink>
            )}
            {block.secondaryLabel && (
              <SafeLink
                editorMode={editorMode}
                href={block.secondaryHref}
                className={`inline-flex items-center gap-2 rounded-full font-medium transition-all whitespace-nowrap ${getButtonSizeClass(
                  s?.buttonSize
                )} ${
                  isDarkSurface
                    ? 'bg-white/14 text-white hover:bg-white/22'
                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14]'
                }`}
              >
                <span>{block.secondaryLabel}</span>
              </SafeLink>
            )}
          </div>
        )}
      </div>
    );

    if (hasCustomSurface) {
      return renderSurfaceWrapper(content, s?.surface || 'default', compact ? 'px-6 py-8' : 'px-8 py-14 sm:px-14 sm:py-20', 'rounded-2xl', 'soft');
    }

    return (
      <div id={s?.anchorId || undefined} className={`${wrapClass} ${alignText}`} style={buildContainerInlineStyle(s)}>
        {content}
      </div>
    );
  }

  // ==================== SPLIT FEATURE ====================
  if (block.type === 'split_feature') {
    const imgUrl = sanitizeCmsImageUrl(block.imageUrl);
    const imgRight = s?.imagePosition === 'right';
    const aspectCls = getAspectClass(s?.imageAspect);
    const paragraphs = splitParagraphs(block.body);
    return renderSurfaceWrapper(
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
        <div
          className={`md:col-span-5 flex items-center justify-center p-6 sm:p-8 rounded-xl ${
            isDarkSurface ? 'bg-white/[0.06]' : 'bg-li-canvas/65'
          } overflow-hidden ${imgRight ? 'md:order-2' : 'md:order-1'}`}
        >
          <ImageWithFallback
            src={imgUrl}
            alt={block.imageAlt || block.title || 'Featured image'}
            className={
              imgUrl === '/logo.png'
                ? 'w-36 h-36 sm:w-44 sm:h-44 object-contain'
                : `w-full max-w-[260px] ${aspectCls || 'aspect-[2/3]'} rounded-lg object-cover shadow-lg`
            }
            containerClassName={
              imgUrl === '/logo.png'
                ? 'w-36 h-36 sm:w-44 sm:h-44'
                : `w-full max-w-[260px] ${aspectCls || 'aspect-[2/3]'}`
            }
          />
        </div>

        <div className={`md:col-span-7 space-y-4 min-w-0 ${imgRight ? 'md:order-1' : 'md:order-2'}`}>
          {block.eyebrow && (
            <p
              {...editableProps('eyebrow')}
              className={`text-xs font-medium tracking-[0.18em] uppercase ${
                isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
              }`}
              style={accentStyle}
            >
              {block.eyebrow}
            </p>
          )}
          {block.title && (
            <h2
              {...editableProps('title')}
              className={`${fontClass} font-medium ${getHeadingSizeClass(s?.fontSize, compact, 'section')}`}
              style={weightStyle}
            >
              {block.title}
            </h2>
          )}
          {block.subtitle && (
            <p
              {...editableProps('subtitle')}
              className={`font-serif italic text-lg ${isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'}`}
              style={accentStyle}
            >
              {block.subtitle}
            </p>
          )}
          {paragraphs.length > 0 && (
            <div className="space-y-3.5 text-[15px] leading-[1.85] opacity-80">
              {paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          )}
          {block.ctaLabel && (
            <div className="pt-2">
              <SafeLink
                editorMode={editorMode}
                href={block.ctaHref}
                style={btnStyle}
                className={`inline-flex items-center gap-2 rounded-full font-semibold transition-all whitespace-nowrap ${getButtonSizeClass(
                  s?.buttonSize
                )} ${getButtonVariantClass(s?.buttonVariant, accentColor)}`}
              >
                <span>{block.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </SafeLink>
            </div>
          )}
        </div>
      </div>,
      'default',
      compact ? 'p-5' : 'p-6 sm:p-10'
    );
  }

  // ==================== MULTI-COLUMN GRID ====================
  if (block.type === 'columns') {
    const items = block.items || [];
    const cols = s?.columnCount || (items.length >= 3 ? 3 : 2);
    return renderSurfaceWrapper(
      <div className="space-y-5">
        {(block.eyebrow || block.title) && (
          <div className={alignText}>
            {block.eyebrow && (
              <p
                className={`text-xs font-medium tracking-[0.18em] uppercase ${
                  isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
                }`}
                style={accentStyle}
              >
                {block.eyebrow}
              </p>
            )}
            {block.title && (
              <h2 className={`mt-1.5 ${fontClass} font-medium ${getHeadingSizeClass(s?.fontSize, compact, 'section')}`} style={weightStyle}>
                {block.title}
              </h2>
            )}
          </div>
        )}
        <div
          className={`grid ${getColumnGridClass(cols)}`}
          style={{ gap: `${s?.gap ?? 20}px` }}
        >
          {items.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl p-5 space-y-2.5 flex flex-col justify-between ${
                isDarkSurface
                  ? 'bg-white/[0.06]'
                  : s?.surface === 'transparent'
                    ? 'bg-li-surface shadow-xs'
                    : 'bg-black/[0.03] dark:bg-white/[0.05]'
              }`}
            >
              <div className="space-y-2">
                {item.imageUrl && (
                  <div className="aspect-[4/3] rounded-lg overflow-hidden bg-black/[0.05]">
                    <ImageWithFallback
                      src={sanitizeCmsImageUrl(item.imageUrl)}
                      alt={item.imageAlt || item.title || 'Column visual'}
                      className="w-full h-full object-cover"
                      containerClassName="w-full h-full"
                    />
                  </div>
                )}
                {item.title && (
                  <h3 className="font-serif text-xl font-medium">{item.title}</h3>
                )}
                {item.body && (
                  <p className="text-sm leading-relaxed opacity-75 whitespace-pre-wrap">
                    {item.body}
                  </p>
                )}
              </div>
              {item.ctaLabel && (
                <div className="pt-2">
                  <SafeLink
                    editorMode={editorMode}
                    href={item.ctaHref}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold hover:underline ${
                      isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
                    }`}
                    style={accentStyle}
                  >
                    <span>{item.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </SafeLink>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>,
      'transparent',
      'p-1',
      'rounded-xl',
      'none'
    );
  }

  // ==================== FEATURE BOXES ====================
  if (block.type === 'feature_boxes') {
    const items = block.items || [];
    const cols = s?.columnCount || (items.length === 4 ? 4 : items.length === 2 ? 2 : 3);
    return renderSurfaceWrapper(
      <div className="space-y-6">
        {(block.eyebrow || block.title || block.subtitle) && (
          <div className={alignText}>
            {block.eyebrow && (
              <p
                className={`text-xs font-medium tracking-[0.18em] uppercase ${
                  isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
                }`}
                style={accentStyle}
              >
                {block.eyebrow}
              </p>
            )}
            {block.title && (
              <h2 className={`mt-1.5 ${fontClass} font-medium ${getHeadingSizeClass(s?.fontSize, compact, 'section')}`} style={weightStyle}>
                {block.title}
              </h2>
            )}
            {block.subtitle && (
              <p className="mt-2 text-sm opacity-75 max-w-2xl mx-auto">{block.subtitle}</p>
            )}
          </div>
        )}
        <div
          className={`grid ${getColumnGridClass(cols)}`}
          style={{ gap: `${s?.gap ?? 16}px` }}
        >
          {items.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl p-5 space-y-3 ${
                isDarkSurface
                  ? 'bg-white/[0.06]'
                  : s?.surface === 'transparent'
                    ? 'bg-li-surface shadow-xs'
                    : 'bg-black/[0.03] dark:bg-white/[0.05]'
              }`}
            >
              <div
                className="w-9 h-9 rounded-lg bg-li-accent/16 text-li-accent-strong inline-flex items-center justify-center"
                style={accentColor ? { backgroundColor: `${accentColor}24`, color: accentColor } : undefined}
              >
                {renderItemIcon(item.icon, 'w-4 h-4')}
              </div>
              {item.title && <h3 className="font-serif text-xl font-medium">{item.title}</h3>}
              {item.body && <p className="text-sm leading-relaxed opacity-75">{item.body}</p>}
            </div>
          ))}
        </div>
      </div>,
      'transparent',
      'p-1',
      'rounded-xl',
      'none'
    );
  }

  // ==================== STATS / COUNTERS ====================
  if (block.type === 'stats') {
    const items = block.items || [];
    const cols = s?.columnCount || (items.length === 4 ? 4 : items.length === 2 ? 2 : 3);
    return renderSurfaceWrapper(
      <div className="space-y-5">
        {(block.eyebrow || block.title) && (
          <div className="text-center">
            {block.eyebrow && (
              <p
                className={`text-xs font-medium tracking-[0.18em] uppercase ${
                  isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
                }`}
                style={accentStyle}
              >
                {block.eyebrow}
              </p>
            )}
            {block.title && (
              <h2 className={`mt-1.5 ${fontClass} text-2xl sm:text-3xl font-medium`} style={weightStyle}>
                {block.title}
              </h2>
            )}
          </div>
        )}
        <div
          className={`grid ${getColumnGridClass(cols)}`}
          style={{ gap: `${s?.gap ?? 20}px` }}
        >
          {items.map((item) => (
            <div key={item.id} className="text-center px-3 py-2 space-y-1">
              <p
                className="font-serif text-4xl sm:text-5xl font-medium tabular-nums tracking-tight"
                style={accentStyle}
              >
                {item.value || '0'}
              </p>
              <p className="text-xs font-medium tracking-[0.12em] uppercase opacity-70">
                {item.label || 'Metric'}
              </p>
            </div>
          ))}
        </div>
      </div>,
      'accent',
      compact ? 'p-5' : 'p-7 sm:p-10'
    );
  }

  // ==================== FAQ ACCORDION ====================
  if (block.type === 'accordion') {
    return renderSurfaceWrapper(
      <div className="space-y-5">
        {(block.eyebrow || block.title) && (
          <div className={alignText}>
            {block.eyebrow && (
              <p
                className={`text-xs font-medium tracking-[0.18em] uppercase ${
                  isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
                }`}
                style={accentStyle}
              >
                {block.eyebrow}
              </p>
            )}
            {block.title && (
              <h2 className={`mt-1.5 ${fontClass} text-2xl sm:text-3xl font-medium`} style={weightStyle}>
                {block.title}
              </h2>
            )}
          </div>
        )}
        <AccordionItems
          items={block.items || []}
          accentColor={accentColor}
          isDarkSurface={isDarkSurface}
        />
      </div>,
      'default',
      compact ? 'p-5' : 'p-6 sm:p-9'
    );
  }

  // ==================== TESTIMONIALS ====================
  if (block.type === 'testimonials') {
    const items = block.items || [];
    const cols = s?.columnCount || (items.length >= 3 ? 3 : 2);
    return renderSurfaceWrapper(
      <div className="space-y-6">
        {(block.eyebrow || block.title) && (
          <div className={alignText}>
            {block.eyebrow && (
              <p
                className={`text-xs font-medium tracking-[0.18em] uppercase ${
                  isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
                }`}
                style={accentStyle}
              >
                {block.eyebrow}
              </p>
            )}
            {block.title && (
              <h2 className={`mt-1.5 ${fontClass} font-medium ${getHeadingSizeClass(s?.fontSize, compact, 'section')}`} style={weightStyle}>
                {block.title}
              </h2>
            )}
          </div>
        )}
        <div
          className={`grid ${getColumnGridClass(cols)}`}
          style={{ gap: `${s?.gap ?? 18}px` }}
        >
          {items.map((item) => (
            <figure
              key={item.id}
              className={`rounded-xl p-5 space-y-4 flex flex-col justify-between text-left ${
                isDarkSurface
                  ? 'bg-white/[0.06]'
                  : 'bg-black/[0.03] dark:bg-white/[0.05]'
              }`}
            >
              <blockquote className="font-serif italic text-lg leading-relaxed">
                “{item.body || 'Share a reader quote here.'}”
              </blockquote>
              <figcaption className="text-xs space-y-0.5">
                <p className="font-semibold">{item.title || 'Reader'}</p>
                {item.subtitle && <p className="opacity-65">{item.subtitle}</p>}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>,
      'default',
      compact ? 'p-5' : 'p-6 sm:p-10'
    );
  }

  // ==================== GALLERY ====================
  if (block.type === 'gallery') {
    const items = block.items || [];
    const cols = s?.columnCount || (items.length === 4 ? 4 : 3);
    const aspectCls = getAspectClass(s?.imageAspect) || 'aspect-[4/3]';
    return renderSurfaceWrapper(
      <div className="space-y-5">
        {(block.eyebrow || block.title) && (
          <div className={alignText}>
            {block.eyebrow && (
              <p
                className={`text-xs font-medium tracking-[0.18em] uppercase ${
                  isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
                }`}
                style={accentStyle}
              >
                {block.eyebrow}
              </p>
            )}
            {block.title && (
              <h2 className={`mt-1.5 ${fontClass} text-2xl sm:text-3xl font-medium`} style={weightStyle}>
                {block.title}
              </h2>
            )}
          </div>
        )}
        <div
          className={`grid ${getColumnGridClass(cols)}`}
          style={{ gap: `${s?.gap ?? 12}px` }}
        >
          {items.map((item) => (
            <figure key={item.id} className="space-y-1.5">
              <div className={`rounded-xl overflow-hidden bg-black/[0.05] ${aspectCls}`}>
                <ImageWithFallback
                  src={sanitizeCmsImageUrl(item.imageUrl)}
                  alt={item.imageAlt || item.title || 'Gallery image'}
                  className="w-full h-full object-cover"
                  containerClassName="w-full h-full"
                />
              </div>
              {item.title && <figcaption className="text-[11px] opacity-70">{item.title}</figcaption>}
            </figure>
          ))}
        </div>
      </div>,
      'transparent',
      'p-1',
      'rounded-xl',
      'none'
    );
  }

  // ==================== QUOTE ====================
  if (block.type === 'quote') {
    const paragraphs = splitParagraphs(block.body);
    return renderSurfaceWrapper(
      <div>
        <div
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-li-accent/15 text-li-accent-strong mb-4"
          style={accentColor ? { backgroundColor: `${accentColor}24`, color: accentColor } : undefined}
        >
          <Quote className="w-4 h-4" />
        </div>
        {block.eyebrow && (
          <p
            {...editableProps('eyebrow')}
            className={`text-xs font-medium tracking-[0.2em] uppercase ${
              isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
            }`}
            style={accentStyle}
          >
            {block.eyebrow}
          </p>
        )}
        {block.title && (
          <h2
            {...editableProps('title')}
            className={`mt-2.5 ${fontClass} font-medium ${getHeadingSizeClass(s?.fontSize, compact, 'section')}`}
            style={weightStyle}
          >
            {block.title}
          </h2>
        )}
        {block.quote && (
          <blockquote
            {...editableProps('quote')}
            className={`mt-5 font-serif italic leading-relaxed max-w-2xl ${
              block.align === 'left' ? '' : block.align === 'right' ? 'ml-auto' : 'mx-auto'
            } ${compact ? 'text-xl' : 'text-2xl sm:text-3xl'}`}
          >
            “{block.quote}”
          </blockquote>
        )}
        {paragraphs.length > 0 && (
          <div
            className={`mt-4 max-w-xl space-y-2.5 text-[15px] leading-[1.85] opacity-75 ${
              block.align === 'left' ? '' : block.align === 'right' ? 'ml-auto' : 'mx-auto'
            }`}
          >
            {paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        )}
        {block.attribution && (
          <p
            className={`mt-5 text-xs font-medium tracking-[0.18em] uppercase ${
              isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
            }`}
            style={accentStyle}
          >
            {block.attribution}
          </p>
        )}
        {block.ctaLabel && (
          <div className="mt-5">
            <SafeLink
              editorMode={editorMode}
              href={block.ctaHref}
              className={`text-xs font-medium hover:underline ${
                isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
              }`}
              style={accentStyle}
            >
              {block.ctaLabel}
            </SafeLink>
          </div>
        )}
      </div>,
      'default',
      compact ? 'p-6' : 'p-7 sm:p-10'
    );
  }

  // ==================== CALLOUT BANNER ====================
  if (block.type === 'callout_banner') {
    return renderSurfaceWrapper(
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 text-left">
        <div className="flex items-start gap-4 min-w-0">
          <div
            className="w-10 h-10 rounded-full bg-li-accent text-li-accent-fg flex items-center justify-center shrink-0"
            style={accentColor ? { backgroundColor: accentColor, color: '#ffffff' } : undefined}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            {block.eyebrow && (
              <p
                {...editableProps('eyebrow')}
                className={`text-[11px] font-semibold tracking-[0.18em] uppercase ${
                  isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
                }`}
                style={accentStyle}
              >
                {block.eyebrow}
              </p>
            )}
            {block.title && (
              <h2
                {...editableProps('title')}
                className={`mt-1 ${fontClass} text-2xl sm:text-3xl font-medium`}
                style={weightStyle}
              >
                {block.title}
              </h2>
            )}
            {block.subtitle && (
              <p {...editableProps('subtitle')} className="mt-1.5 text-sm leading-relaxed opacity-80">
                {block.subtitle}
              </p>
            )}
          </div>
        </div>
        {block.ctaLabel && (
          <SafeLink
            editorMode={editorMode}
            href={block.ctaHref}
            style={btnStyle}
            className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all shrink-0 whitespace-nowrap ${getButtonSizeClass(
              s?.buttonSize
            )} ${getButtonVariantClass(s?.buttonVariant, accentColor)}`}
          >
            <span>{block.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </SafeLink>
        )}
      </div>,
      'accent',
      compact ? 'p-5' : 'p-6 sm:p-8'
    );
  }

  // ==================== CTA ROW ====================
  if (block.type === 'cta_row') {
    return (
      <div
        id={s?.anchorId || undefined}
        className={`${wrapClass} flex flex-wrap items-center gap-3 pt-2 ${getAlignJustifyClass(
          block.align,
          'center'
        )}`}
        style={buildContainerInlineStyle(s)}
      >
        {block.ctaLabel && (
          <SafeLink
            editorMode={editorMode}
            href={block.ctaHref}
            style={btnStyle}
            className={`rounded-full font-semibold transition-all whitespace-nowrap ${getButtonSizeClass(
              s?.buttonSize
            )} ${getButtonVariantClass(s?.buttonVariant, accentColor)}`}
          >
            {block.ctaLabel}
          </SafeLink>
        )}
        {block.secondaryLabel && (
          <SafeLink
            editorMode={editorMode}
            href={block.secondaryHref}
            className={`rounded-full font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-all whitespace-nowrap ${getButtonSizeClass(
              s?.buttonSize
            )}`}
          >
            {block.secondaryLabel}
          </SafeLink>
        )}
      </div>
    );
  }

  // ==================== STORY CARD (default) ====================
  const paragraphs = splitParagraphs(block.body);
  return renderSurfaceWrapper(
    <div>
      {block.eyebrow && (
        <p
          {...editableProps('eyebrow')}
          className={`text-xs font-medium tracking-[0.2em] uppercase ${
            isDarkSurface ? 'text-[#dfb777]' : 'text-li-accent-strong'
          }`}
          style={accentStyle}
        >
          {block.eyebrow}
        </p>
      )}
      {block.title && (
        <h2
          {...editableProps('title')}
          className={`mt-2.5 ${fontClass} font-medium ${getHeadingSizeClass(s?.fontSize, compact, 'section')}`}
          style={weightStyle}
        >
          {block.title}
        </h2>
      )}
      {block.subtitle && (
        <p {...editableProps('subtitle')} className="mt-3 font-serif text-xl sm:text-2xl">
          {block.subtitle}
        </p>
      )}
      {paragraphs.length > 0 && (
        <div
          className={`mt-4 space-y-3.5 text-[15px] leading-[1.85] opacity-80 ${
            block.align === 'left' ? 'max-w-2xl' : block.align === 'right' ? 'max-w-2xl ml-auto' : 'max-w-xl mx-auto'
          }`}
        >
          {paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      )}
      {block.ctaLabel && (
        <div className="mt-6">
          <SafeLink
            editorMode={editorMode}
            href={block.ctaHref}
            style={btnStyle}
            className={`inline-flex items-center gap-2 rounded-full font-semibold transition-all whitespace-nowrap ${getButtonSizeClass(
              s?.buttonSize
            )} ${getButtonVariantClass(s?.buttonVariant, accentColor)}`}
          >
            <span>{block.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </SafeLink>
        </div>
      )}
    </div>,
    'default',
    compact ? 'p-6' : 'p-7 sm:p-10'
  );
}
