import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Flame, Lock, Quote } from 'lucide-react';
import { BOOKS, getBookBySlug, PHOTOS, POEMS } from '../data/catalog';
import {
  getStreakSnapshot,
  getStoredReadingSnapshot,
  markTodayActiveInStreak
} from '../lib/readingActivity';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { ImageWithFallback } from '../components/ImageWithFallback';

const WEEK_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

function getGreeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function HomePage() {
  const { user } = useAuth();
  const [remoteProgress, setRemoteProgress] = useState<{
    bookSlug: string;
    chapterSlug: string;
    position: number;
  } | null>(null);

  const localSnapshot = useMemo(() => getStoredReadingSnapshot(), []);
  const streak = useMemo(() => {
    markTodayActiveInStreak();
    return getStreakSnapshot();
  }, []);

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
    if (localSnapshot && localSnapshot.bookSlug === activeBook.slug) {
      return Math.max(8, Math.min(100, localSnapshot.progressPercent));
    }
    if (remoteProgress && activeBook.chapters.length > 0 && activeChapter) {
      const idx = activeBook.chapters.findIndex((c) => c.slug === activeChapter.slug);
      return Math.max(12, Math.round(((idx + 0.5) / activeBook.chapters.length) * 100));
    }
    return 14;
  }, [activeBook.chapters, activeBook.slug, activeChapter, localSnapshot, remoteProgress]);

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

  const samplePoem = POEMS[0];
  const samplePhotos = [PHOTOS[0], PHOTOS[3], PHOTOS[6]];

  return (
    <div className="max-w-[1160px] mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-10">
      {/* Today Header Row */}
      <header className="animate-enter flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-sans text-3xl sm:text-4xl font-bold tracking-[0.04em] uppercase text-[#111111] dark:text-white">
            Today
          </h1>
          <p className="mt-1 text-sm text-[#6f6a62] dark:text-white/55">
            Silence, Put Into Words · Luminous Ink by M.L.
          </p>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-xs font-medium text-[#6f6a62] dark:text-white/60">
            {getGreeting(now)}
          </p>
          <p className="text-sm font-medium text-[#111111] dark:text-white">{formattedDate}</p>
        </div>
      </header>

      {/* Top Dashboard Grid: Currently Reading + Streak & Today's Quote */}
      <section className="animate-enter-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Currently Reading Dot-Matrix Hero Card */}
        <div className="lg:col-span-7 flex flex-col">
          <h2 className="font-sans text-base font-semibold text-[#111111] dark:text-white mb-3">
            Currently reading
          </h2>

          <div className="group flex-1 rounded-3xl bg-white/85 dark:bg-[#121212]/85 backdrop-blur-xl bg-dot-matrix border border-black/[0.06] dark:border-white/[0.08] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-8 shadow-sm hover:shadow-lg transition-all duration-300">
            {/* Circular Progress Ring + Crisp White Continue Pill */}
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
                    className="text-[#111111] dark:text-white transition-[stroke-dashoffset] duration-700 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-bold tabular-nums text-[#111111] dark:text-white">
                    {progressPct}%
                  </span>
                </div>
              </div>

              <Link
                to={user ? continueHref : `/account?redirect=${encodeURIComponent(continueHref)}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#111111] text-white hover:bg-[#2a2a2a] dark:bg-white dark:text-black dark:hover:bg-white/90 shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
              >
                {user ? <BookOpen className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{user ? 'Continue reading' : 'Sign in to read'}</span>
              </Link>
            </div>

            {/* Active Book Cover & Chapter Info */}
            <div className="flex flex-col items-center sm:items-start text-center sm:text-left min-w-0 flex-1">
              <Link
                to={`/books/${activeBook.slug}`}
                className="w-32 sm:w-36 block rounded-xl overflow-hidden shadow-[0_18px_38px_rgba(0,0,0,0.42)] ring-1 ring-inset ring-black/10 dark:ring-white/10 group-hover:-translate-y-1 group-hover:scale-[1.03] transition-all duration-300 ease-out"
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
        </div>

        {/* Right Column: Streak Tracker + Today's Quote */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-5 pt-0 lg:pt-9">
          {/* Streak Card */}
          <div className="rounded-3xl bg-white/85 dark:bg-[#121212]/85 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6 flex items-center justify-between gap-4 shadow-xs hover:shadow-md transition-all duration-300">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-black/[0.05] dark:bg-white/[0.1] text-[#111111] dark:text-white flex items-center justify-center shrink-0">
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

            <div className="flex items-center gap-2 sm:gap-2.5" aria-label="Weekly reading streak">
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
                          ? 'bg-[#111111]/12 dark:bg-white/20 ring-2 ring-[#111111] dark:ring-white'
                          : 'border border-dashed border-black/20 dark:border-white/25'
                      }`}
                    >
                      {active && <span className="w-1.5 h-1.5 rounded-full bg-[#111111] dark:bg-white" />}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Today's Quote Card */}
          <div className="flex-1 rounded-3xl bg-white/85 dark:bg-[#121212]/85 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.08] p-6 flex flex-col justify-between shadow-xs hover:shadow-md transition-all duration-300">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#111111] dark:text-white">
                <Quote className="w-4 h-4 text-[#6f6a62] dark:text-white/60" />
                <span>Today&apos;s quote</span>
              </div>
              <blockquote className="mt-3 font-serif italic text-xl sm:text-2xl leading-snug text-[#111111] dark:text-white">
                “Your memory lives on in the words I write, the dreams I pursue and the stories I
                bring to life.”
              </blockquote>
            </div>

            <div className="mt-5 pt-3 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between text-xs">
              <span className="text-[#6f6a62] dark:text-white/55">M.L. · Dedication</span>
              <Link
                to="/dedication"
                className="font-medium text-[#111111] dark:text-white hover:underline"
              >
                Read dedication →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Also on the shelf Strip with Progress Bars */}
      <section className="animate-enter-2">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="font-sans text-base font-semibold text-[#111111] dark:text-white">
            Also on the shelf
          </h2>
          <Link to="/library" className="text-xs font-medium text-[#111111] dark:text-white hover:underline">
            View All →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {BOOKS.map((book) => {
            const isCurrent = book.slug === activeBook.slug;
            const barPct = isCurrent ? progressPct : book.status === 'available' ? 35 : 0;

            return (
              <Link
                key={book.slug}
                to={`/books/${book.slug}`}
                className="group rounded-3xl bg-white/85 dark:bg-[#121212]/85 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.08] p-5 hover:-translate-y-1 hover:shadow-md transition-all duration-300 flex gap-4 items-center"
              >
                <div className="w-20 shrink-0 rounded-xl overflow-hidden shadow-[0_12px_26px_rgba(0,0,0,0.35)] ring-1 ring-inset ring-black/10 dark:ring-white/10">
                  <ImageWithFallback
                    src={book.cover}
                    alt={`${book.title} cover`}
                    className="w-full aspect-[2/3] object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    containerClassName="aspect-[2/3]"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium text-[#6f6a62] dark:text-white/60">
                    {book.statusLabel}
                  </p>
                  <h3 className="mt-1 font-serif text-2xl font-medium text-[#111111] dark:text-white truncate">
                    {book.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#6f6a62] dark:text-white/55 truncate">
                    {book.genres.join(' · ')}
                  </p>

                  {/* Clean Pill Progress Bar */}
                  <div className="mt-4 flex items-center gap-2.5">
                    <div className="flex-1 h-2 rounded-full bg-black/[0.07] dark:bg-white/[0.12] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#111111] dark:bg-white transition-all duration-500"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-[#6f6a62] dark:text-white/55">
                      {book.status === 'coming-soon' ? 'Soon' : `${barPct}%`}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Poetry & Through My Lens Discovery Cards */}
      <section className="animate-enter-3 grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link
          to="/poetry"
          className="group rounded-3xl bg-white/85 dark:bg-[#121212]/85 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.08] p-6 sm:p-8 hover:-translate-y-1 hover:shadow-md transition-all duration-300 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium tracking-[0.14em] uppercase text-[#6f6a62] dark:text-white/60">
                The Poetry Room · {POEMS.length} Poems
              </span>
              <ArrowRight className="w-4 h-4 text-[#6f6a62] dark:text-white/55 group-hover:translate-x-1 transition-transform duration-200" />
            </div>
            <h2 className="mt-2 font-serif text-3xl text-[#111111] dark:text-white">
              {samplePoem.title}
            </h2>
            <p className="mt-3 font-serif italic text-lg leading-relaxed text-[#5c564e] dark:text-white/75 line-clamp-3 whitespace-pre-line">
              {samplePoem.lines}
            </p>
          </div>
          <span className="mt-5 text-xs font-medium text-[#111111] dark:text-white">
            See all poems →
          </span>
        </Link>

        <Link
          to="/lens"
          className="group rounded-3xl bg-white/85 dark:bg-[#121212]/85 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.08] p-6 sm:p-8 hover:-translate-y-1 hover:shadow-md transition-all duration-300 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium tracking-[0.14em] uppercase text-[#6f6a62] dark:text-white/60">
                Through My Lens · 4 Albums
              </span>
              <ArrowRight className="w-4 h-4 text-[#6f6a62] dark:text-white/55 group-hover:translate-x-1 transition-transform duration-200" />
            </div>
            <h2 className="mt-2 font-serif text-3xl text-[#111111] dark:text-white">
              The World, As I See It.
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {samplePhotos.map((photo) => (
                <div key={photo.id} className="aspect-[4/3] rounded-xl overflow-hidden bg-black/10">
                  <ImageWithFallback
                    src={photo.src}
                    alt={photo.alt}
                    className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-300"
                    containerClassName="w-full h-full"
                  />
                </div>
              ))}
            </div>
          </div>
          <span className="mt-5 text-xs font-medium text-[#111111] dark:text-white">
            Open gallery →
          </span>
        </Link>
      </section>
    </div>
  );
}
