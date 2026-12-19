import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Flame, Lock } from 'lucide-react';
import { BOOKS, getBookBySlug, PHOTO_ALBUMS, PHOTOS, POEMS } from '../data/catalog';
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
  const [guestBookIndex, setGuestBookIndex] = useState<number>(0);

  useEffect(() => {
    if (user) return;
    const timer = window.setInterval(() => {
      setGuestBookIndex((prev) => (prev + 1) % BOOKS.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [user]);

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

  return (
    <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-8 sm:py-12 space-y-12">
      {/* Masthead */}
      <header className="animate-enter flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#111111] dark:text-white tracking-tight">
            Luminous Ink
          </h1>
          <p className="mt-1.5 text-sm text-[#6f6a62] dark:text-white/55">
            Silence, put into words · Stories, poetry, and photographs by M.L.
          </p>
        </div>

        <p className="text-sm text-[#6f6a62] dark:text-white/55">
          {getGreeting(now)} · {formattedDate}
        </p>
      </header>

      <div className="h-px bg-black/[0.08] dark:bg-white/[0.1] -mt-8" />

      {/* Primary Editorial Feature Split */}
      <section className="animate-enter-1 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        <div className="lg:col-span-7 min-w-0 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
              {user ? 'Continue reading' : 'Featured book'}
            </h2>
            {!user && (
              <div className="flex items-center gap-1.5" aria-label="Switch featured book">
                {BOOKS.map((book, idx) => (
                  <button
                    key={book.slug}
                    type="button"
                    aria-label={`Preview ${book.title}`}
                    onClick={() => setGuestBookIndex(idx)}
                    className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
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
            <div className="flex-1 rounded-lg bg-li-surface p-6 sm:p-8 flex flex-col sm:flex-row items-center sm:items-start gap-7">
              <Link
                to={`/books/${activeBook.slug}`}
                className="w-32 sm:w-36 shrink-0 block rounded overflow-hidden shadow-[0_14px_30px_rgba(0,0,0,0.28)]"
              >
                <ImageWithFallback
                  src={activeBook.cover}
                  alt={`${activeBook.title} cover`}
                  priority
                  className="w-full aspect-[2/3] object-cover"
                  containerClassName="aspect-[2/3]"
                />
              </Link>

              <div className="flex flex-col items-center sm:items-start text-center sm:text-left min-w-0 flex-1 justify-between h-full">
                <div>
                  <p className="text-xs text-[#6f6a62] dark:text-white/55">
                    {activeBook.genres.join(' · ')}
                  </p>
                  <h3 className="mt-1.5 font-serif text-3xl sm:text-4xl font-medium text-[#111111] dark:text-white">
                    <Link to={`/books/${activeBook.slug}`} className="hover:underline">
                      {activeBook.title}
                    </Link>
                  </h3>
                  <p className="mt-1.5 text-sm text-[#5c564e] dark:text-white/65">
                    {activeChapter
                      ? `Chapter ${activeChapter.chapterNumber} of ${activeBook.chapters.length} · ${activeChapter.title}`
                      : activeBook.statusLabel}
                  </p>

                  <div className="mt-5 w-full max-w-xs">
                    <div className="flex items-center justify-between text-xs text-[#6f6a62] dark:text-white/55 mb-1.5">
                      <span>Reading progress</span>
                      <span className="tabular-nums font-medium text-[#111111] dark:text-white">
                        {progressPct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/[0.08] dark:bg-white/[0.12] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-li-accent transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    to={continueHref}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Resume chapter</span>
                  </Link>
                  <Link
                    to={`/books/${activeBook.slug}`}
                    className="px-4 py-2.5 rounded-md text-xs font-medium text-[#44403c] dark:text-white/80 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors whitespace-nowrap"
                  >
                    Book details
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 rounded-lg bg-li-surface p-6 sm:p-8 flex flex-col sm:flex-row items-center sm:items-start gap-7">
              <Link
                to={`/books/${guestFeaturedBook.slug}`}
                className="w-32 sm:w-36 shrink-0 block rounded overflow-hidden shadow-[0_14px_30px_rgba(0,0,0,0.28)]"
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
                <p className="text-xs text-[#6f6a62] dark:text-white/55">
                  {guestFeaturedBook.genres.join(' · ')}
                </p>
                <h3 className="mt-1.5 font-serif text-3xl sm:text-4xl font-medium text-[#111111] dark:text-white">
                  <Link to={`/books/${guestFeaturedBook.slug}`} className="hover:underline">
                    {guestFeaturedBook.title}
                  </Link>
                </h3>
                <p className="mt-2 font-serif italic text-lg text-[#5c564e] dark:text-white/75">
                  {guestFeaturedBook.tagline}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[#6f6a62] dark:text-white/60">
                  {guestFeaturedBook.status === 'available'
                    ? 'Sign in with a free reader account to open chapters in the Reading Room.'
                    : guestFeaturedBook.statusLabel}
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-center sm:justify-start gap-3">
                  <Link
                    to={`/account?redirect=${encodeURIComponent(`/books/${guestFeaturedBook.slug}`)}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-colors whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Sign in to read</span>
                  </Link>
                  <Link
                    to={`/books/${guestFeaturedBook.slug}`}
                    className="px-4 py-2.5 rounded-md text-xs font-medium bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-[#111111] dark:text-white transition-colors whitespace-nowrap"
                  >
                    Book details
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Quiet Dedication & Optional Reading Streak */}
        <div className="lg:col-span-5 min-w-0 flex flex-col justify-between gap-6">
          <div className="flex-1 flex flex-col justify-center py-4 lg:pt-11">
            <blockquote className="font-serif italic text-2xl sm:text-[27px] leading-[1.42] text-[#111111] dark:text-white">
              “Your memory lives on in the words I write, the dreams I pursue and the stories I bring to life.”
            </blockquote>
            <div className="mt-5 flex items-center justify-between gap-4 text-xs text-[#6f6a62] dark:text-white/55">
              <span>M.L. · For Maxwell</span>
              <Link
                to="/dedication"
                className="font-medium text-li-accent-strong hover:underline whitespace-nowrap"
              >
                Read dedication →
              </Link>
            </div>
          </div>

          <div className="h-px bg-black/[0.08] dark:bg-white/[0.1]" />

          {user && streak ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 shrink-0">
                <Flame className="w-4 h-4 text-li-accent-strong" />
                <div>
                  <p className="text-lg font-semibold tabular-nums leading-none text-[#111111] dark:text-white">
                    {streak.streakDays} {streak.streakDays === 1 ? 'day' : 'days'}
                  </p>
                  <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">
                    Reading streak
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2" aria-label="Weekly reading streak">
                {WEEK_LABELS.map((day, idx) => {
                  const active = streak.weekDaysActive[idx];
                  return (
                    <div key={`${day}-${idx}`} className="flex flex-col items-center gap-1.5">
                      <span className="text-[10px] text-[#6f6a62] dark:text-white/50">{day}</span>
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          active ? 'bg-li-accent' : 'bg-black/[0.12] dark:bg-white/[0.15]'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#111111] dark:text-white">
                  Reader account
                </p>
                <p className="mt-0.5 text-xs text-[#6f6a62] dark:text-white/60">
                  Save your shelf and open full chapters, poems, and albums.
                </p>
              </div>
              <Link
                to="/account?mode=signup"
                className="rounded-md px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-colors shrink-0 whitespace-nowrap"
              >
                Join free
              </Link>
            </div>
          )}
        </div>
      </section>

      <div className="h-px bg-black/[0.08] dark:bg-white/[0.1]" />

      {/* Bookshelf */}
      <section className="animate-enter-2">
        <div className="flex items-baseline justify-between gap-4 mb-6">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
            On the shelf
          </h2>
          <Link to="/library" className="text-xs font-medium text-li-accent-strong hover:underline">
            All books →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {BOOKS.map((book) => {
            const isCurrent = book.slug === activeBook.slug;
            const barPct = isCurrent ? progressPct : book.status === 'available' ? 35 : 0;

            return (
              <Link
                key={book.slug}
                to={`/books/${book.slug}`}
                className="group flex gap-4 items-start"
              >
                <div className="w-20 shrink-0 rounded overflow-hidden shadow-[0_10px_22px_rgba(0,0,0,0.22)]">
                  <ImageWithFallback
                    src={book.cover}
                    alt={`${book.title} cover`}
                    className="w-full aspect-[2/3] object-cover"
                    containerClassName="aspect-[2/3]"
                  />
                </div>

                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-xs text-[#6f6a62] dark:text-white/55">
                    {book.statusLabel}
                  </p>
                  <h3 className="mt-1 font-serif text-2xl font-medium text-[#111111] dark:text-white group-hover:underline truncate">
                    {book.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#6f6a62] dark:text-white/55 truncate">
                    {book.genres.join(' · ')}
                  </p>

                  {user ? (
                    <div className="mt-3.5 flex items-center gap-2.5">
                      <div className="flex-1 h-1 rounded-full bg-black/[0.08] dark:bg-white/[0.12] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-li-accent"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                      <span className="text-[11px] tabular-nums text-[#6f6a62] dark:text-white/55">
                        {book.status === 'coming-soon' ? 'Soon' : `${barPct}%`}
                      </span>
                    </div>
                  ) : (
                    <p className="mt-3.5 text-xs text-li-accent-strong">
                      {book.status === 'coming-soon' ? 'Coming soon' : 'Read preview →'}
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="h-px bg-black/[0.08] dark:bg-white/[0.1]" />

      {/* Poetry & Photography */}
      <section className="animate-enter-3 grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-12">
        <Link to="/poetry" className="group flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#6f6a62] dark:text-white/55">
              <span>
                {user ? `The Poetry Room · ${POEMS.length} poems` : 'The Poetry Room · Preview'}
              </span>
              <ArrowRight className="w-4 h-4 text-li-accent-strong transition-transform duration-200 group-hover:translate-x-1" />
            </div>
            <h2 className="mt-2 font-serif text-3xl text-[#111111] dark:text-white group-hover:underline">
              {samplePoem.title}
            </h2>
            <p className="mt-3 font-serif italic text-lg leading-relaxed text-[#5c564e] dark:text-white/75 line-clamp-3 whitespace-pre-line">
              {user ? samplePoem.lines : guestPoemTeaser}
            </p>
          </div>
          <span className="mt-5 text-xs font-medium text-li-accent-strong">
            {user ? 'Open Poetry Room →' : 'Read preview →'}
          </span>
        </Link>

        <Link to="/lens" className="group flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#6f6a62] dark:text-white/55">
              <span>
                {user ? 'Through My Lens · 4 albums' : 'Through My Lens · Cover preview'}
              </span>
              <ArrowRight className="w-4 h-4 text-li-accent-strong transition-transform duration-200 group-hover:translate-x-1" />
            </div>
            <h2 className="mt-2 font-serif text-3xl text-[#111111] dark:text-white group-hover:underline">
              The World, As I See It
            </h2>

            {user ? (
              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {samplePhotos.map((photo) => (
                  <div key={photo.id} className="aspect-[4/3] rounded overflow-hidden bg-black/10">
                    <ImageWithFallback
                      src={photo.src}
                      alt={photo.alt}
                      className="w-full h-full object-cover"
                      containerClassName="w-full h-full"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {guestCoverPreviews.map((album) => (
                  <div key={album.id} className="aspect-[4/3] rounded overflow-hidden bg-black/10">
                    <ImageWithFallback
                      src={album.cover}
                      alt={`${album.title} album cover`}
                      className="w-full h-full object-cover"
                      containerClassName="w-full h-full"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
          <span className="mt-5 text-xs font-medium text-li-accent-strong">
            {user ? 'Open gallery →' : 'View album covers →'}
          </span>
        </Link>
      </section>
    </div>
  );
}
