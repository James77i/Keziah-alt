import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Flame, Lock, Quote, UserPlus } from 'lucide-react';
import { BOOKS, getBookBySlug, PHOTO_ALBUMS, PHOTOS, POEMS } from '../data/catalog';
import {
  getStreakSnapshot,
  getStoredReadingSnapshot,
  markTodayActiveInStreak
} from '../lib/readingActivity';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { CmsBlockRenderer, useCmsPage } from '../components/CmsPageRenderer';
import { sanitizeCmsHref } from '../lib/cms';

const WEEK_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

function getGreeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function HomePage() {
  const { user } = useAuth();
  const cmsDoc = useCmsPage('home');
  const [remoteProgress, setRemoteProgress] = useState<{
    bookSlug: string;
    chapterSlug: string;
    position: number;
  } | null>(null);
  const [guestBookIndex, setGuestBookIndex] = useState<number>(0);

  // Rotate featured book for unregistered visitors so the showcase alternates
  useEffect(() => {
    if (user) return;
    const timer = window.setInterval(() => {
      setGuestBookIndex((prev) => (prev + 1) % BOOKS.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [user]);

  // Only track reading streak for signed-in users
  useEffect(() => {
    if (!user) return;
    markTodayActiveInStreak();
  }, [user]);

  const localSnapshot = useMemo(() => (user ? getStoredReadingSnapshot() : null), [user]);
  const streak = useMemo(() => (user ? getStreakSnapshot() : null), [user]);

  useEffect(() => {
    let active = true;
    if (!user) return;

    supabase
      .from('reading_progress')
      .select('book_slug, chapter_slug, last_position, updated_at')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data) return;
        setRemoteProgress({
          bookSlug: data.book_slug,
          chapterSlug: data.chapter_slug,
          position: data.last_position
        });
      });

    return () => {
      active = false;
    };
  }, [user]);

  const activeBookSlug =
    remoteProgress?.bookSlug || localSnapshot?.bookSlug || BOOKS[0].slug;
  const activeBook = getBookBySlug(activeBookSlug) || BOOKS[0];
  const activeChapterSlug =
    remoteProgress?.chapterSlug ||
    localSnapshot?.chapterSlug ||
    activeBook.chapters[0]?.slug ||
    'chapter-1';
  const activeChapter = activeBook.chapters.find((c) => c.slug === activeChapterSlug);

  const progressPct = useMemo(() => {
    if (!user) return 0;
    if (localSnapshot && localSnapshot.bookSlug === activeBook.slug) {
      return Math.max(8, Math.min(100, localSnapshot.progressPercent));
    }
    if (remoteProgress && activeBook.chapters.length > 0 && activeChapter) {
      const idx = activeBook.chapters.findIndex((c) => c.slug === activeChapter.slug);
      return Math.max(12, Math.round(((idx + 0.5) / activeBook.chapters.length) * 100));
    }
    return 14;
  }, [activeBook.chapters, activeBook.slug, activeChapter, localSnapshot, remoteProgress, user]);

  const ringRadius = 52;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressPct / 100);

  const now = new Date();
  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  }).format(now);

  const continueHref = remoteProgress
    ? `/read/${activeBook.slug}/${activeChapterSlug}?position=${encodeURIComponent(remoteProgress.position)}`
    : `/read/${activeBook.slug}/${activeChapterSlug}`;

  const guestFeaturedBook = BOOKS[guestBookIndex % BOOKS.length];
  const samplePoem = POEMS[0];
  const guestPoemTeaser = useMemo(() => {
    const lines = samplePoem.lines.split('\n').filter((line) => line.trim().length > 0);
    return `${lines.slice(0, 2).join('\n')}…`;
  }, [samplePoem.lines]);

  const samplePhotos = [PHOTOS[0], PHOTOS[3], PHOTOS[6]];
  const guestCoverPreviews = PHOTO_ALBUMS.slice(0, 2);

  const heroIntroBlock = cmsDoc.blocks.find((b) => b.id === 'home-hero-intro');
  const readingModuleBlock = cmsDoc.blocks.find((b) => b.moduleKey === 'hero_reading');
  const shelfModuleBlock = cmsDoc.blocks.find((b) => b.moduleKey === 'shelf_books');

  const todayTitle = heroIntroBlock?.title || 'Today';
  const todaySubtitle =
    heroIntroBlock?.subtitle || 'Silence, Put Into Words · Luminous Ink by M.L.';
  const quoteText =
    readingModuleBlock?.quote ||
    'Your memory lives on in the words I write, the dreams I pursue and the stories I bring to life.';
  const quoteAttribution = readingModuleBlock?.attribution || 'M.L. · Dedication';
  const quoteCtaLabel = readingModuleBlock?.ctaLabel || 'Read dedication →';
  const quoteCtaHref = sanitizeCmsHref(readingModuleBlock?.ctaHref || '/dedication');
  const shelfHeading = shelfModuleBlock?.title || 'Also on the shelf';
  const shelfCtaLabel = shelfModuleBlock?.ctaLabel || 'View All →';
  const shelfCtaHref = sanitizeCmsHref(shelfModuleBlock?.ctaHref || '/library');

  const visibleBlocks = cmsDoc.blocks.filter((b) => b.visible);

  return (
    <div className="max-w-[1260px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 space-y-5">
      {visibleBlocks.map((block) => {
        if (block.id === 'home-hero-intro' && block.type === 'hero') {
          return (
            <header key={block.id} className="animate-enter flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-sans text-3xl sm:text-4xl font-bold tracking-[0.04em] uppercase text-[#111111] dark:text-white">
                  {todayTitle}
                </h1>
                <p className="mt-1 text-sm text-[#6f6a62] dark:text-white/55">
                  {todaySubtitle}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-xs font-medium text-li-accent-strong">
                  {getGreeting(now)}
                </p>
                <p className="text-sm font-medium text-[#111111] dark:text-white">{formattedDate}</p>
              </div>
            </header>
          );
        }

        if (block.type === 'builtin_module' && block.moduleKey === 'hero_reading') {
          return (
            <section key={block.id} className="animate-enter-1 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        {/* Hero Card: Reading Progress for Signed-in Users OR Rotating Featured Book for Guests */}
        <div className="lg:col-span-7 min-w-0 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="font-sans text-base font-semibold text-[#111111] dark:text-white">
              {user ? 'Currently reading' : 'Featured in the library'}
            </h2>
            {!user && (
              <div className="flex items-center gap-1.5" aria-label="Switch featured book">
                {BOOKS.map((book, idx) => (
                  <button
                    key={book.slug}
                    type="button"
                    aria-label={`Preview ${book.title}`}
                    onClick={() => setGuestBookIndex(idx)}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                      idx === guestBookIndex
                        ? 'w-5 bg-li-accent'
                        : 'w-1.5 bg-black/15 dark:bg-white/20'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {user ? (
            <div className="group flex-1 rounded-xl bg-li-surface backdrop-blur-xl bg-dot-matrix p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-8 shadow-sm hover:shadow-lg transition-all duration-300">
              {/* Circular Progress Ring + Gold Continue Pill */}
              <div className="flex flex-col items-center justify-center gap-5 shrink-0">
                <div className="relative w-36 h-36 flex items-center justify-center">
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
                      className="text-li-accent-strong transition-[stroke-dashoffset] duration-700 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-2xl font-bold tabular-nums text-[#111111] dark:text-white">
                      {progressPct}%
                    </span>
                  </div>
                </div>

                <Link
                  to={continueHref}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Continue reading</span>
                </Link>
              </div>

              {/* Active Book Cover & Chapter Info */}
              <div className="flex flex-col items-center sm:items-start text-center sm:text-left min-w-0 flex-1">
                <Link
                  to={`/books/${activeBook.slug}`}
                  className="w-32 sm:w-36 block rounded-lg overflow-hidden shadow-[0_18px_38px_rgba(0,0,0,0.42)] ring-1 ring-inset ring-black/10 dark:ring-white/10 group-hover:-translate-y-1 group-hover:scale-[1.03] transition-all duration-300 ease-out"
                >
                  <ImageWithFallback
                    src={activeBook.cover}
                    alt={`${activeBook.title} cover`}
                    priority
                    className="w-full aspect-[2/3] object-cover"
                    containerClassName="aspect-[2/3]"
                  />
                </Link>
                <h3 className="mt-4 font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
                  <Link to={`/books/${activeBook.slug}`} className="hover:underline">
                    {activeBook.title}
                  </Link>
                </h3>
                <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/60">
                  {activeChapter
                    ? `Ch. ${activeChapter.chapterNumber} of ${activeBook.chapters.length} · ${activeChapter.title}`
                    : activeBook.statusLabel}
                </p>
              </div>
            </div>
          ) : (
            <div className="group flex-1 rounded-xl bg-li-surface backdrop-blur-xl bg-dot-matrix p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-7 sm:gap-8 shadow-sm hover:shadow-lg transition-all duration-300">
              <Link
                to={`/books/${guestFeaturedBook.slug}`}
                className="w-32 sm:w-36 shrink-0 block rounded-lg overflow-hidden shadow-[0_18px_38px_rgba(0,0,0,0.42)] ring-1 ring-inset ring-black/10 dark:ring-white/10 group-hover:-translate-y-1 group-hover:scale-[1.03] transition-all duration-300 ease-out"
              >
                <ImageWithFallback
                  src={guestFeaturedBook.cover}
                  alt={`${guestFeaturedBook.title} cover`}
                  priority
                  className="w-full aspect-[2/3] object-cover"
                  containerClassName="aspect-[2/3]"
                />
              </Link>

              <div className="flex flex-col items-center sm:items-start text-center sm:text-left min-w-0 flex-1">
                <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-li-accent-strong">
                  {guestFeaturedBook.genres.join(' · ')}
                </span>
                <h3 className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#111111] dark:text-white">
                  <Link to={`/books/${guestFeaturedBook.slug}`} className="hover:underline">
                    {guestFeaturedBook.title}
                  </Link>
                </h3>
                <p className="mt-2 font-serif italic text-base text-[#5c564e] dark:text-white/75">
                  {guestFeaturedBook.tagline}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#6f6a62] dark:text-white/60">
                  {guestFeaturedBook.status === 'available'
                    ? 'Sign in with a free Reader Account to open chapters and enter the Reading Room.'
                    : guestFeaturedBook.statusLabel}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                  <Link
                    to={`/account?redirect=${encodeURIComponent(`/books/${guestFeaturedBook.slug}`)}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Sign in to read</span>
                  </Link>
                  <Link
                    to={`/books/${guestFeaturedBook.slug}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-medium bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#111111] dark:text-white transition-all whitespace-nowrap"
                  >
                    <span>Book Details</span>
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Streak Tracker (Signed-in) OR Reader Account Invite (Guest) + Today's Quote */}
        <div className="lg:col-span-5 min-w-0 flex flex-col justify-between gap-3 pt-0 lg:pt-8">
          {user && streak ? (
            <div className="rounded-xl bg-li-surface backdrop-blur-xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs hover:shadow-md transition-all duration-300">
              <div className="flex items-center gap-3 shrink-0">
                <div className="w-11 h-11 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold tabular-nums leading-none text-[#111111] dark:text-white">
                    {streak.streakDays}
                  </p>
                  <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">
                    {streak.streakDays === 1 ? 'day streak' : 'days streak'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5" aria-label="Weekly reading streak">
                {WEEK_LABELS.map((day, idx) => {
                  const active = streak.weekDaysActive[idx];
                  return (
                    <div key={`${day}-${idx}`} className="flex flex-col items-center gap-1.5">
                      <span className="text-[10px] font-medium text-[#6f6a62] dark:text-white/55">
                        {day}
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center transition-all duration-300 ${
                          active
                            ? 'bg-li-accent/18 ring-2 ring-li-accent'
                            : 'bg-black/[0.07] dark:bg-white/[0.1]'
                        }`}
                      >
                        {active && (
                          <span className="w-1.5 h-1.5 rounded-full bg-li-accent" />
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-li-surface backdrop-blur-xl p-5 sm:p-6 flex items-center justify-between gap-4 shadow-xs hover:shadow-md transition-all duration-300">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111111] dark:text-white">
                    Reader Account
                  </p>
                  <p className="mt-0.5 text-xs text-[#6f6a62] dark:text-white/60">
                    Sign in to unlock chapters, poems &amp; photo albums.
                  </p>
                </div>
              </div>
              <Link
                to="/account?mode=signup"
                className="rounded-full px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all shrink-0 whitespace-nowrap"
              >
                Join Free
              </Link>
            </div>
          )}

          {/* Today's Quote Card */}
          <div className="flex-1 rounded-xl bg-li-surface backdrop-blur-xl p-6 flex flex-col justify-between shadow-xs hover:shadow-md transition-all duration-300">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-li-accent-strong">
                <Quote className="w-4 h-4" />
                <span>Today&apos;s quote</span>
              </div>
              <blockquote className="mt-3 font-serif italic text-xl sm:text-2xl leading-snug text-[#111111] dark:text-white">
                “{quoteText}”
              </blockquote>
            </div>

            <div className="mt-5 pt-3 flex items-center justify-between text-xs">
              <span className="text-[#6f6a62] dark:text-white/55">{quoteAttribution}</span>
              <Link
                to={quoteCtaHref}
                className="font-medium text-li-accent-strong hover:underline"
              >
                {quoteCtaLabel}
              </Link>
            </div>
          </div>
        </div>
      </section>
          );
        }

        if (block.type === 'builtin_module' && block.moduleKey === 'shelf_books') {
          return (
            <section key={block.id} className="animate-enter-2">
              <div className="flex items-center justify-between gap-4 mb-2.5">
                <h2 className="font-sans text-base font-semibold text-[#111111] dark:text-white">
                  {shelfHeading}
                </h2>
                <Link to={shelfCtaHref} className="text-xs font-medium text-li-accent-strong hover:underline">
                  {shelfCtaLabel}
                </Link>
              </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {BOOKS.map((book) => {
            const isCurrent = book.slug === activeBook.slug;
            const barPct = isCurrent ? progressPct : book.status === 'available' ? 35 : 0;

            return (
              <Link
                key={book.slug}
                to={`/books/${book.slug}`}
                className="group rounded-xl bg-li-surface backdrop-blur-xl p-5 shadow-xs hover:-translate-y-1 hover:shadow-md transition-all duration-300 flex gap-4 items-center"
              >
                <div className="w-20 shrink-0 rounded-lg overflow-hidden shadow-[0_12px_26px_rgba(0,0,0,0.35)] ring-1 ring-inset ring-black/10 dark:ring-white/10">
                  <ImageWithFallback
                    src={book.cover}
                    alt={`${book.title} cover`}
                    className="w-full aspect-[2/3] object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    containerClassName="aspect-[2/3]"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium text-li-accent-strong">
                    {book.statusLabel}
                  </p>
                  <h3 className="mt-1 font-serif text-2xl font-medium text-[#111111] dark:text-white truncate">
                    {book.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#6f6a62] dark:text-white/55 truncate">
                    {book.genres.join(' · ')}
                  </p>

                  {user ? (
                    <div className="mt-4 flex items-center gap-2.5">
                      <div className="flex-1 h-2 rounded-full bg-black/[0.07] dark:bg-white/[0.12] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-li-accent transition-all duration-500"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#6f6a62] dark:text-white/55">
                        {book.status === 'coming-soon' ? 'Soon' : `${barPct}%`}
                      </span>
                    </div>
                  ) : (
                    <p className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6f6a62] dark:text-white/55">
                      <Lock className="w-3 h-3 text-li-accent-strong" />
                      <span>
                        {book.status === 'coming-soon' ? 'Coming soon' : 'Sign in to read'}
                      </span>
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </section>
          );
        }

        if (block.type === 'builtin_module' && block.moduleKey === 'poetry_lens') {
          return (
            <section key={block.id} className="animate-enter-3 grid grid-cols-1 md:grid-cols-2 gap-3">
        <Link
          to="/poetry"
          className="group rounded-xl bg-li-surface backdrop-blur-xl p-6 sm:p-8 shadow-xs hover:-translate-y-1 hover:shadow-md transition-all duration-300 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium tracking-[0.14em] uppercase text-li-accent-strong">
                {user ? `The Poetry Room · ${POEMS.length} Poems` : 'The Poetry Room · Preview'}
              </span>
              <ArrowRight className="w-4 h-4 text-li-accent-strong group-hover:translate-x-1 transition-transform duration-200" />
            </div>
            <h2 className="mt-2 font-serif text-3xl text-[#111111] dark:text-white">
              {samplePoem.title}
            </h2>
            <p className="mt-3 font-serif italic text-lg leading-relaxed text-[#5c564e] dark:text-white/75 line-clamp-3 whitespace-pre-line">
              {user ? samplePoem.lines : guestPoemTeaser}
            </p>
          </div>
          <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-li-accent-strong">
            {!user && <Lock className="w-3.5 h-3.5" />}
            <span>{user ? 'See all poems →' : 'Read preview & sign in for all →'}</span>
          </span>
        </Link>

        <Link
          to="/lens"
          className="group rounded-xl bg-li-surface backdrop-blur-xl p-6 sm:p-8 shadow-xs hover:-translate-y-1 hover:shadow-md transition-all duration-300 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium tracking-[0.14em] uppercase text-li-accent-strong">
                {user ? 'Through My Lens · 4 Albums' : 'Through My Lens · Cover Preview'}
              </span>
              <ArrowRight className="w-4 h-4 text-li-accent-strong group-hover:translate-x-1 transition-transform duration-200" />
            </div>
            <h2 className="mt-2 font-serif text-3xl text-[#111111] dark:text-white">
              The World, As I See It.
            </h2>

            {user ? (
              <div className="mt-4 grid grid-cols-3 gap-3">
                {samplePhotos.map((photo) => (
                  <div key={photo.id} className="aspect-[4/3] rounded-lg overflow-hidden bg-black/10">
                    <ImageWithFallback
                      src={photo.src}
                      alt={photo.alt}
                      className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-300"
                      containerClassName="w-full h-full"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3">
                {guestCoverPreviews.map((album) => (
                  <div key={album.id} className="aspect-[4/3] rounded-lg overflow-hidden bg-black/10">
                    <ImageWithFallback
                      src={album.cover}
                      alt={`${album.title} album cover`}
                      className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-300"
                      containerClassName="w-full h-full"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
          <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-li-accent-strong">
            {!user && <Lock className="w-3.5 h-3.5" />}
            <span>{user ? 'Open gallery →' : 'View covers & sign in for full albums →'}</span>
          </span>
        </Link>
      </section>
          );
        }

        return (
          <div key={block.id} className="animate-enter-2">
            <CmsBlockRenderer block={block} />
          </div>
        );
      })}
    </div>
  );
}
