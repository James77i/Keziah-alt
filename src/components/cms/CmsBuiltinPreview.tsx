import { ArrowRight, BookOpen, Flame, Quote } from 'lucide-react';
import { BOOKS, PHOTOS, POEMS } from '../../data/catalog';
import type { CmsBlock } from '../../lib/cms';
import { ImageWithFallback } from '../ImageWithFallback';

const WEEK_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const ACTIVE_DAYS = [false, false, false, true, true, true, false];

function getGreeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function HomeTodayHeaderPreview({
  block,
  editorMode,
  onInlineChange
}: {
  block: CmsBlock;
  editorMode?: boolean;
  onInlineChange?: (patch: Partial<CmsBlock>) => void;
}) {
  const now = new Date();
  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  }).format(now);

  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1
          contentEditable={editorMode}
          suppressContentEditableWarning
          onBlur={(e) =>
            editorMode &&
            onInlineChange?.({ title: e.currentTarget.textContent?.trim() || 'Today' })
          }
          className="font-sans text-3xl sm:text-4xl font-bold tracking-[0.04em] uppercase text-[#111111] dark:text-white focus:outline-none"
        >
          {block.title || 'Today'}
        </h1>
        <p
          contentEditable={editorMode}
          suppressContentEditableWarning
          onBlur={(e) =>
            editorMode &&
            onInlineChange?.({ subtitle: e.currentTarget.textContent?.trim() || '' })
          }
          className="mt-1 text-sm text-[#6f6a62] dark:text-white/55 focus:outline-none"
        >
          {block.subtitle || 'Silence, Put Into Words · Luminous Ink by M.L.'}
        </p>
      </div>

      <div className="text-left sm:text-right shrink-0">
        <p className="text-xs font-medium text-li-accent-strong">{getGreeting(now)}</p>
        <p className="text-sm font-medium text-[#111111] dark:text-white">{formattedDate}</p>
      </div>
    </header>
  );
}

export function BuiltinModulePreview({
  block,
  compact,
  editorMode,
  onInlineChange
}: {
  block: CmsBlock;
  compact?: boolean;
  editorMode?: boolean;
  onInlineChange?: (patch: Partial<CmsBlock>) => void;
}) {
  if (block.moduleKey === 'hero_reading') {
    const activeBook = BOOKS[0];
    const activeChapter = activeBook.chapters[0];
    const progressPct = 8;
    const ringRadius = 52;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringDashOffset = ringCircumference * (1 - progressPct / 100);

    return (
      <section
        className={`grid gap-3 items-stretch ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}
      >
        <div className={`${compact ? '' : 'lg:col-span-7'} min-w-0 flex flex-col`}>
          <h2 className="font-sans text-base font-semibold text-[#111111] dark:text-white mb-2">
            Currently reading
          </h2>
          <div className="flex-1 rounded-xl bg-li-surface backdrop-blur-xl bg-dot-matrix p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-7 shadow-sm">
            {/* Circular Progress Ring + Pill Button */}
            <div className="flex flex-col items-center justify-center gap-4 shrink-0">
              <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
                  <circle
                    cx="64"
                    cy="64"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    className="text-black/[0.08] dark:text-white/[0.1]"
                  />
                  <circle
                    cx="64"
                    cy="64"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                    className="text-li-accent-strong"
                  />
                </svg>
                <span className="absolute text-2xl font-bold tabular-nums text-[#111111] dark:text-white">
                  {progressPct}%
                </span>
              </div>

              <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-li-accent text-li-accent-fg shadow-sm whitespace-nowrap">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Continue reading</span>
              </span>
            </div>

            {/* Active Book Cover */}
            <div className="flex flex-col items-center sm:items-start text-center sm:text-left min-w-0 flex-1">
              <div className="w-28 sm:w-36 rounded-lg overflow-hidden shadow-[0_18px_38px_rgba(0,0,0,0.42)] ring-1 ring-inset ring-black/10 dark:ring-white/10">
                <ImageWithFallback
                  src={activeBook.cover}
                  alt={`${activeBook.title} cover`}
                  className="w-full aspect-[2/3] object-cover"
                  containerClassName="aspect-[2/3]"
                />
              </div>
              <h3 className="mt-4 font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
                {activeBook.title}
              </h3>
              <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/60">
                {activeChapter
                  ? `Ch. ${activeChapter.chapterNumber} of ${activeBook.chapters.length} · ${activeChapter.title}`
                  : activeBook.statusLabel}
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Streak + Today's Quote */}
        <div
          className={`${compact ? '' : 'lg:col-span-5 pt-0 lg:pt-8'} min-w-0 flex flex-col justify-between gap-3`}
        >
          <div className="rounded-xl bg-li-surface backdrop-blur-xl p-5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3 shrink-0">
              <div className="w-11 h-11 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums leading-none text-[#111111] dark:text-white">
                  3
                </p>
                <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">days streak</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {WEEK_LABELS.map((day, idx) => {
                const active = ACTIVE_DAYS[idx];
                return (
                  <div key={`${day}-${idx}`} className="flex flex-col items-center gap-1.5">
                    <span className="text-[10px] font-medium text-[#6f6a62] dark:text-white/55">
                      {day}
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center ${
                        active
                          ? 'bg-li-accent/18 ring-2 ring-li-accent'
                          : 'bg-black/[0.07] dark:bg-white/[0.1]'
                      }`}
                    >
                      {active && <span className="w-1.5 h-1.5 rounded-full bg-li-accent" />}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex-1 rounded-xl bg-li-surface backdrop-blur-xl p-6 flex flex-col justify-between shadow-xs">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-li-accent-strong">
                <Quote className="w-4 h-4" />
                <span>Today&apos;s quote</span>
              </div>
              <blockquote
                contentEditable={editorMode}
                suppressContentEditableWarning
                onBlur={(e) =>
                  editorMode &&
                  onInlineChange?.({
                    quote: e.currentTarget.textContent?.replace(/^[“"]|[”"]$/g, '').trim() || ''
                  })
                }
                className="mt-3 font-serif italic text-xl sm:text-2xl leading-snug text-[#111111] dark:text-white focus:outline-none"
              >
                “
                {block.quote ||
                  'Your memory lives on in the words I write, the dreams I pursue and the stories I bring to life.'}
                ”
              </blockquote>
            </div>

            <div className="mt-5 pt-3 flex items-center justify-between text-xs gap-2">
              <span
                contentEditable={editorMode}
                suppressContentEditableWarning
                onBlur={(e) =>
                  editorMode &&
                  onInlineChange?.({ attribution: e.currentTarget.textContent?.trim() || '' })
                }
                className="text-[#6f6a62] dark:text-white/55 focus:outline-none"
              >
                {block.attribution || 'M.L. · Dedication'}
              </span>
              <span className="font-medium text-li-accent-strong">
                {block.ctaLabel || 'Read dedication →'}
              </span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (block.moduleKey === 'shelf_books') {
    return (
      <section>
        <div className="flex items-center justify-between gap-4 mb-2.5">
          <h2
            contentEditable={editorMode}
            suppressContentEditableWarning
            onBlur={(e) =>
              editorMode &&
              onInlineChange?.({ title: e.currentTarget.textContent?.trim() || 'Also on the shelf' })
            }
            className="font-sans text-base font-semibold text-[#111111] dark:text-white focus:outline-none"
          >
            {block.title || 'Also on the shelf'}
          </h2>
          <span className="text-xs font-medium text-li-accent-strong">
            {block.ctaLabel || 'View All →'}
          </span>
        </div>

        <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
          {BOOKS.map((book, idx) => {
            const pct = idx === 0 ? 8 : idx === 1 ? 35 : 0;
            return (
              <div
                key={book.slug}
                className="rounded-xl bg-li-surface backdrop-blur-xl p-5 shadow-xs flex gap-4 items-center"
              >
                <div className="w-16 sm:w-20 shrink-0 rounded-lg overflow-hidden shadow-[0_12px_26px_rgba(0,0,0,0.35)] ring-1 ring-inset ring-black/10 dark:ring-white/10">
                  <ImageWithFallback
                    src={book.cover}
                    alt={`${book.title} cover`}
                    className="w-full aspect-[2/3] object-cover"
                    containerClassName="aspect-[2/3]"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium text-li-accent-strong">
                    {book.statusLabel}
                  </p>
                  <h3 className="mt-1 font-serif text-xl sm:text-2xl font-medium text-[#111111] dark:text-white truncate">
                    {book.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#6f6a62] dark:text-white/55 truncate">
                    {book.genres.join(' · ')}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-black/[0.07] dark:bg-white/[0.12] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-li-accent"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-[#6f6a62] dark:text-white/55">
                      {book.status === 'coming-soon' ? 'Soon' : `${pct}%`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // poetry_lens
  const samplePoem = POEMS[0];
  const samplePhotos = [PHOTOS[0], PHOTOS[3], PHOTOS[6]];

  return (
    <section className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
      <div className="rounded-xl bg-li-surface backdrop-blur-xl p-6 sm:p-8 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium tracking-[0.14em] uppercase text-li-accent-strong">
              The Poetry Room · {POEMS.length} Poems
            </span>
            <ArrowRight className="w-4 h-4 text-li-accent-strong" />
          </div>
          <h2 className="mt-2 font-serif text-3xl text-[#111111] dark:text-white">
            {samplePoem.title}
          </h2>
          <p className="mt-3 font-serif italic text-base sm:text-lg leading-relaxed text-[#5c564e] dark:text-white/75 line-clamp-3 whitespace-pre-line">
            {samplePoem.lines}
          </p>
        </div>
        <span className="mt-5 text-xs font-medium text-li-accent-strong">See all poems →</span>
      </div>

      <div className="rounded-xl bg-li-surface backdrop-blur-xl p-6 sm:p-8 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium tracking-[0.14em] uppercase text-li-accent-strong">
              Through My Lens · 4 Albums
            </span>
            <ArrowRight className="w-4 h-4 text-li-accent-strong" />
          </div>
          <h2 className="mt-2 font-serif text-3xl text-[#111111] dark:text-white">
            The World, As I See It.
          </h2>
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {samplePhotos.map((photo) => (
              <div key={photo.id} className="aspect-[4/3] rounded-lg overflow-hidden bg-black/10">
                <ImageWithFallback
                  src={photo.src}
                  alt={photo.alt}
                  className="w-full h-full object-cover"
                  containerClassName="w-full h-full"
                />
              </div>
            ))}
          </div>
        </div>
        <span className="mt-5 text-xs font-medium text-li-accent-strong">Open gallery →</span>
      </div>
    </section>
  );
}
