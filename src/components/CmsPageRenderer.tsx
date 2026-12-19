import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Quote, Sparkles } from 'lucide-react';
import {
  fetchCmsPage,
  getDefaultCmsPage,
  sanitizeCmsHref,
  sanitizeCmsImageUrl,
  type CmsBlock,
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
  children
}: {
  href?: string;
  className: string;
  children: React.ReactNode;
}) {
  const safe = sanitizeCmsHref(href);
  const isExternal = safe.startsWith('http://') || safe.startsWith('https://');
  if (isExternal) {
    return (
      <a href={safe} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link to={safe} className={className}>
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

export function CmsBlockRenderer({
  block,
  compact = false
}: {
  block: CmsBlock;
  compact?: boolean;
}) {
  if (!block.visible || block.type === 'builtin_module') return null;

  const isCentered = block.align !== 'left';
  const paragraphs = splitParagraphs(block.body);

  if (block.type === 'hero') {
    return (
      <div className={isCentered ? 'text-center max-w-2xl mx-auto' : 'max-w-2xl'}>
        {block.eyebrow && (
          <p className="text-xs font-medium tracking-[0.2em] uppercase text-li-accent-strong">
            {block.eyebrow}
          </p>
        )}
        {block.title && (
          <h1
            className={`mt-2.5 font-serif font-medium tracking-tight text-[#111111] dark:text-white ${
              compact ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-6xl'
            }`}
          >
            {block.title}
          </h1>
        )}
        {block.subtitle && (
          <p
            className={`mt-4 font-serif italic leading-relaxed text-li-accent-strong ${
              compact ? 'text-base sm:text-lg' : 'text-lg sm:text-2xl'
            }`}
          >
            {block.subtitle}
          </p>
        )}
        {(block.ctaLabel || block.secondaryLabel) && (
          <div
            className={`mt-6 flex flex-wrap items-center gap-3 ${
              isCentered ? 'justify-center' : 'justify-start'
            }`}
          >
            {block.ctaLabel && (
              <SafeLink
                href={block.ctaHref}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all"
              >
                <span>{block.ctaLabel}</span>
              </SafeLink>
            )}
            {block.secondaryLabel && (
              <SafeLink
                href={block.secondaryHref}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-all"
              >
                <span>{block.secondaryLabel}</span>
              </SafeLink>
            )}
          </div>
        )}
      </div>
    );
  }

  if (block.type === 'split_feature') {
    const imgUrl = sanitizeCmsImageUrl(block.imageUrl);
    return (
      <section className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
        <div className="md:col-span-5 flex items-center justify-center p-6 sm:p-8 rounded-lg bg-li-canvas/65 overflow-hidden">
          <ImageWithFallback
            src={imgUrl}
            alt={block.imageAlt || block.title || 'Featured image'}
            className={
              imgUrl === '/logo.png'
                ? 'w-36 h-36 sm:w-44 sm:h-44 object-contain'
                : 'w-full max-w-[230px] aspect-[2/3] rounded-lg object-cover shadow-lg'
            }
            containerClassName={
              imgUrl === '/logo.png'
                ? 'w-36 h-36 sm:w-44 sm:h-44'
                : 'w-full max-w-[230px] aspect-[2/3]'
            }
          />
        </div>

        <div className="md:col-span-7 space-y-4 min-w-0">
          {block.eyebrow && (
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-li-accent-strong">
              {block.eyebrow}
            </p>
          )}
          {block.title && (
            <h2
              className={`font-serif font-medium text-[#111111] dark:text-white ${
                compact ? 'text-2xl' : 'text-3xl sm:text-4xl'
              }`}
            >
              {block.title}
            </h2>
          )}
          {block.subtitle && (
            <p className="font-serif italic text-lg text-li-accent-strong">{block.subtitle}</p>
          )}
          {paragraphs.length > 0 && (
            <div className="space-y-3.5 text-[15px] leading-[1.85] text-[#44403c] dark:text-white/75">
              {paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          )}
          {block.ctaLabel && (
            <div className="pt-2">
              <SafeLink
                href={block.ctaHref}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all"
              >
                <span>{block.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </SafeLink>
            </div>
          )}
        </div>
      </section>
    );
  }

  if (block.type === 'quote') {
    return (
      <section className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-7 sm:p-10 text-center">
        <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-li-accent/15 text-li-accent-strong mb-4">
          <Quote className="w-4 h-4" />
        </div>
        {block.eyebrow && (
          <p className="text-xs font-medium tracking-[0.2em] uppercase text-li-accent-strong">
            {block.eyebrow}
          </p>
        )}
        {block.title && (
          <h2
            className={`mt-2.5 font-serif font-medium text-[#111111] dark:text-white ${
              compact ? 'text-2xl' : 'text-3xl sm:text-4xl'
            }`}
          >
            {block.title}
          </h2>
        )}
        {block.quote && (
          <blockquote
            className={`mt-5 font-serif italic leading-relaxed text-[#111111] dark:text-white max-w-2xl mx-auto ${
              compact ? 'text-xl' : 'text-2xl sm:text-3xl'
            }`}
          >
            “{block.quote}”
          </blockquote>
        )}
        {paragraphs.length > 0 && (
          <div className="mt-4 max-w-xl mx-auto space-y-2.5 text-[15px] leading-[1.85] text-[#5c564e] dark:text-white/70">
            {paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        )}
        {block.attribution && (
          <p className="mt-5 text-xs font-medium tracking-[0.18em] uppercase text-li-accent-strong">
            {block.attribution}
          </p>
        )}
        {block.ctaLabel && (
          <div className="mt-5">
            <SafeLink
              href={block.ctaHref}
              className="text-xs font-medium text-li-accent-strong hover:underline"
            >
              {block.ctaLabel}
            </SafeLink>
          </div>
        )}
      </section>
    );
  }

  if (block.type === 'callout_banner') {
    return (
      <section className="rounded-xl bg-li-accent/14 backdrop-blur-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-start gap-4 min-w-0">
          <div className="w-10 h-10 rounded-full bg-li-accent text-li-accent-fg flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            {block.eyebrow && (
              <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-li-accent-strong">
                {block.eyebrow}
              </p>
            )}
            {block.title && (
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
                {block.title}
              </h2>
            )}
            {block.subtitle && (
              <p className="mt-1.5 text-sm leading-relaxed text-[#44403c] dark:text-white/75">
                {block.subtitle}
              </p>
            )}
          </div>
        </div>
        {block.ctaLabel && (
          <SafeLink
            href={block.ctaHref}
            className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all shrink-0 whitespace-nowrap"
          >
            <span>{block.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </SafeLink>
        )}
      </section>
    );
  }

  if (block.type === 'cta_row') {
    return (
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {block.ctaLabel && (
          <SafeLink
            href={block.ctaHref}
            className="px-6 py-2.5 rounded-full text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover hover:-translate-y-0.5 transition-all"
          >
            {block.ctaLabel}
          </SafeLink>
        )}
        {block.secondaryLabel && (
          <SafeLink
            href={block.secondaryHref}
            className="px-6 py-2.5 rounded-full text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-all"
          >
            {block.secondaryLabel}
          </SafeLink>
        )}
      </div>
    );
  }

  // Default: story_card
  return (
    <section
      className={`rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-7 sm:p-10 ${
        isCentered ? 'text-center' : 'text-left'
      }`}
    >
      {block.eyebrow && (
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-li-accent-strong">
          {block.eyebrow}
        </p>
      )}
      {block.title && (
        <h2
          className={`mt-2.5 font-serif font-medium text-[#111111] dark:text-white ${
            compact ? 'text-2xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          {block.title}
        </h2>
      )}
      {block.subtitle && (
        <p className="mt-3 font-serif text-xl sm:text-2xl text-[#111111] dark:text-white">
          {block.subtitle}
        </p>
      )}
      {paragraphs.length > 0 && (
        <div
          className={`mt-4 space-y-3.5 text-[15px] leading-[1.85] text-[#44403c] dark:text-white/75 ${
            isCentered ? 'max-w-xl mx-auto' : 'max-w-2xl'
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
            href={block.ctaHref}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all"
          >
            <span>{block.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </SafeLink>
        </div>
      )}
    </section>
  );
}
