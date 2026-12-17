import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Bookmark, Check, ChevronRight, Lock } from 'lucide-react';
import { BOOKS, getBookBySlug } from '../data/catalog';
import { supabase, type RemoteChapterRow } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { ImageWithFallback } from '../components/ImageWithFallback';

type DetailTab = 'chapters' | 'synopsis';

export function BookDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const book = getBookBySlug(slug);

  const [activeTab, setActiveTab] = useState<DetailTab>('chapters');
  const [isSaved, setIsSaved] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState('');

  const [remoteChapters, setRemoteChapters] = useState<RemoteChapterRow[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [chaptersError, setChaptersError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!user || !book) {
      return;
    }

    supabase
      .from('saved_books')
      .select('id')
      .eq('user_id', user.id)
      .eq('book_slug', book.slug)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setIsSaved(Boolean(data));
      });

    return () => {
      active = false;
    };
  }, [user, book]);

  useEffect(() => {
    let active = true;
    if (!user || !book?.usesRemoteChapters) return;

    const load = async () => {
      setChaptersLoading(true);
      setChaptersError(null);
      const { data: bookRow, error: bookErr } = await supabase
        .from('books')
        .select('id, publication_status')
        .eq('slug', book.slug)
        .eq('publication_status', 'published')
        .maybeSingle();

      if (!active) return;
      if (bookErr || !bookRow) {
        setChaptersError('The reading room is temporarily unavailable.');
        setChaptersLoading(false);
        return;
      }

      const { data: chRows, error: chErr } = await supabase
        .from('chapters')
        .select('id, chapter_number, slug, title, access_level, publication_status, book_id')
        .eq('book_id', bookRow.id)
        .eq('publication_status', 'published_public')
        .eq('access_level', 'free')
        .order('chapter_number');

      if (!active) return;
      if (chErr) {
        setChaptersError("We couldn't load the chapters. Please refresh the page.");
      } else {
        setRemoteChapters(chRows || []);
      }
      setChaptersLoading(false);
    };

    void load();

    return () => {
      active = false;
    };
  }, [book, user]);

  if (!book) {
    return (
      <div className="max-w-[780px] mx-auto px-5 sm:px-8 py-24 text-center">
        <h1 className="font-serif text-4xl text-[#111111] dark:text-white">Book Not Found</h1>
        <p className="mt-4 text-sm text-[#6f6a62] dark:text-white/55">
          This volume is not on the Luminous Ink shelf.
        </p>
        <Link
          to="/library"
          className="mt-7 inline-block px-6 py-3 rounded-full text-xs font-semibold bg-[#b98b4d] text-white dark:bg-[#dfb777] dark:text-black"
        >
          Return to The Library
        </Link>
      </div>
    );
  }

  async function toggleSave() {
    if (!book) return;
    if (!user) {
      navigate(`/account?redirect=${encodeURIComponent(`/books/${book.slug}`)}`);
      return;
    }
    setSaveBusy(true);
    setSaveFeedback('');
    const result = isSaved
      ? await supabase.from('saved_books').delete().eq('user_id', user.id).eq('book_slug', book.slug)
      : await supabase
          .from('saved_books')
          .upsert(
            { user_id: user.id, book_slug: book.slug },
            { onConflict: 'user_id,book_slug', ignoreDuplicates: true }
          );

    if (result.error) {
      setSaveFeedback("We couldn't update your library. Please try again.");
    } else {
      setIsSaved(!isSaved);
      setSaveFeedback(isSaved ? 'Removed from shelf.' : 'Saved to shelf.');
    }
    setSaveBusy(false);
  }

  const firstChapterHref =
    book.chapters.length > 0
      ? `/read/${book.slug}/${book.chapters[0].slug}`
      : remoteChapters.length > 0
        ? `/read/${book.slug}/${remoteChapters[0].slug}`
        : null;

  const accountGateHref = `/account?redirect=${encodeURIComponent(
    firstChapterHref || `/books/${book.slug}`
  )}`;

  const relatedBooks = BOOKS.filter((b) => b.slug !== book.slug);

  return (
    <div className="max-w-[1120px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 space-y-4">
      <Link
        to="/library"
        className="animate-enter inline-flex items-center gap-2 text-xs font-medium text-[#6f6a62] hover:text-[#111111] dark:text-white/60 dark:hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Library</span>
      </Link>

      {/* Book Header Card */}
      <section className="animate-enter-1 rounded-xl bg-white dark:bg-[#121212] backdrop-blur-xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center shadow-sm">
        <div className="md:col-span-4 max-w-[220px] mx-auto md:max-w-none w-full rounded-lg overflow-hidden shadow-[0_20px_48px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-black/10 dark:ring-white/10">
          <ImageWithFallback
            src={book.cover}
            alt={`${book.title} book cover`}
            priority
            className="w-full aspect-[2/3] object-cover"
            containerClassName="aspect-[2/3]"
          />
        </div>

        <div className="md:col-span-8 min-w-0">
          <p className="text-xs font-medium text-[#8a642f] dark:text-[#dfb777]">
            {book.genres.join(' · ')} · {book.statusLabel}
          </p>
          <h1 className="mt-2 font-serif text-4xl sm:text-6xl font-medium leading-[1.06] text-[#111111] dark:text-white">
            {book.title}
          </h1>
          <p className="mt-2 text-xs text-[#6f6a62] dark:text-white/55">
            Written by {book.author} · {book.chapterNote}
          </p>

          <p className="mt-4 font-serif italic text-2xl text-[#8a642f] dark:text-[#dfb777]">
            {book.tagline}
          </p>

          <p className="mt-3 text-[15px] leading-[1.75] text-[#44403c] dark:text-white/75">
            {book.summary}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {book.status === 'coming-soon' ? (
              <span className="px-6 py-3 rounded-full text-[13px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#6f6a62] dark:text-white/65">
                Coming Soon
              </span>
            ) : !user ? (
              <Link
                to={accountGateHref}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full text-[13px] font-semibold bg-[#b98b4d] text-white hover:bg-[#a67a3e] dark:bg-[#dfb777] dark:text-black dark:hover:bg-[#e7c793] transition-all duration-200 hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
              >
                <Lock className="w-4 h-4" />
                <span>Sign In to Read</span>
              </Link>
            ) : firstChapterHref ? (
              <Link
                to={firstChapterHref}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full text-[13px] font-semibold bg-[#b98b4d] text-white hover:bg-[#a67a3e] dark:bg-[#dfb777] dark:text-black dark:hover:bg-[#e7c793] transition-all duration-200 hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>Start Reading</span>
              </Link>
            ) : (
              <span className="px-6 py-3 rounded-full text-[13px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#6f6a62] dark:text-white/65">
                Preparing Chapters
              </span>
            )}

            <button
              type="button"
              disabled={saveBusy}
              onClick={toggleSave}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-full text-[13px] font-medium transition-all duration-200 active:scale-95 cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                user && isSaved
                  ? 'bg-[#b98b4d]/15 text-[#8a642f] dark:bg-[#dfb777]/20 dark:text-[#dfb777]'
                  : 'bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#111111] dark:text-white'
              }`}
            >
              {user && isSaved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              <span>{!user ? 'Sign In to Save' : isSaved ? 'In Your Library' : 'Save to Shelf'}</span>
            </button>

            {saveFeedback && (
              <span role="status" className="text-xs text-[#8a642f] dark:text-[#dfb777]">
                {saveFeedback}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Segmented Chapters / Synopsis Card */}
      <section className="animate-enter-2 rounded-xl bg-white dark:bg-[#121212] backdrop-blur-xl shadow-xs p-6 sm:p-9">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5">
          <div
            role="tablist"
            aria-label="Book details sections"
            className="inline-flex flex-wrap max-w-full items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chapters'}
              onClick={() => setActiveTab('chapters')}
              className={`px-5 py-2 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer active:scale-95 ${
                activeTab === 'chapters'
                  ? 'bg-[#b98b4d] text-white dark:bg-[#dfb777] dark:text-black shadow-sm'
                  : 'text-[#6f6a62] dark:text-white/65 hover:text-[#111111] dark:hover:text-[#dfb777]'
              }`}
            >
              Chapters
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'synopsis'}
              onClick={() => setActiveTab('synopsis')}
              className={`px-5 py-2 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer active:scale-95 ${
                activeTab === 'synopsis'
                  ? 'bg-[#b98b4d] text-white dark:bg-[#dfb777] dark:text-black shadow-sm'
                  : 'text-[#6f6a62] dark:text-white/65 hover:text-[#111111] dark:hover:text-[#dfb777]'
              }`}
            >
              About the Book
            </button>
          </div>

          <span className="text-xs text-[#6f6a62] dark:text-white/55">
            {user
              ? book.chapterNote
              : book.status === 'available'
                ? 'Sign in with a free Reader Account to unlock chapters'
                : 'Coming soon'}
          </span>
        </div>

        {activeTab === 'synopsis' ? (
          <div className="animate-enter mt-6 max-w-2xl space-y-4 text-[15px] leading-[1.85] text-[#44403c] dark:text-white/75">
            {book.synopsis.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>
        ) : !user && book.status === 'available' ? (
          <div className="animate-enter mt-6 rounded-lg bg-[#F2F3F5] dark:bg-black/60 p-8 text-center">
            <div className="w-11 h-11 rounded-full mx-auto bg-[#b98b4d]/12 dark:bg-[#dfb777]/15 flex items-center justify-center text-[#8a642f] dark:text-[#dfb777]">
              <Lock className="w-4 h-4" />
            </div>
            <h2 className="mt-4 font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
              Reader Account Required
            </h2>
            <p className="mt-2 max-w-md mx-auto text-sm leading-relaxed text-[#6f6a62] dark:text-white/60">
              All books and chapters require a registered Reader Account. Sign in or create an account
              for free to open {book.title}.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={accountGateHref}
                className="px-6 py-2.5 rounded-full text-xs font-semibold bg-[#b98b4d] text-white dark:bg-[#dfb777] dark:text-black hover:opacity-90 transition-opacity"
              >
                Sign In to Unlock
              </Link>
              <Link
                to={`/account?mode=signup&redirect=${encodeURIComponent(`/books/${book.slug}`)}`}
                className="px-6 py-2.5 rounded-full text-xs font-medium bg-black/[0.05] dark:bg-white/[0.09] text-[#111111] dark:text-white"
              >
                Create Account
              </Link>
            </div>
          </div>
        ) : (
          <div className="animate-enter mt-5 space-y-2.5">
            {book.status === 'coming-soon' ? (
              <div className="py-10 text-center">
                <p className="font-serif text-2xl text-[#111111] dark:text-white">
                  The story is being prepared for its readers.
                </p>
                <p className="mt-2 text-sm text-[#6f6a62] dark:text-white/55">
                  Save {book.title} to your Reader Account shelf to keep it close when chapters open.
                </p>
              </div>
            ) : book.usesRemoteChapters ? (
              <>
                {chaptersLoading && (
                  <p className="py-6 text-sm text-[#6f6a62] dark:text-white/55">
                    Loading chapters…
                  </p>
                )}
                {chaptersError && (
                  <p className="py-6 text-sm text-[#9b3d35] dark:text-[#f0c1b9]">{chaptersError}</p>
                )}
                {!chaptersLoading &&
                  !chaptersError &&
                  remoteChapters.map((ch) => (
                    <Link
                      key={ch.id}
                      to={`/read/${book.slug}/${ch.slug}`}
                      className="group flex items-center justify-between gap-4 p-4 rounded-lg bg-[#F2F3F5] dark:bg-black/55 hover:bg-[#E6E8EC] dark:hover:bg-white/[0.08] hover:translate-x-1 transition-all duration-200"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <span className="w-9 h-9 rounded-full bg-[#b98b4d]/12 dark:bg-[#dfb777]/15 text-xs font-mono tabular-nums text-[#8a642f] dark:text-[#dfb777] flex items-center justify-center shrink-0">
                          {String(ch.chapter_number).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <span className="block font-serif text-xl text-[#111111] dark:text-white truncate">
                            {ch.title}
                          </span>
                          <span className="block text-[11px] text-[#6f6a62] dark:text-white/55">
                            Chapter {ch.chapter_number}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-medium text-[#8a642f] dark:text-[#dfb777] shrink-0">
                        <span>Read</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </Link>
                  ))}
                {book.lockedChapterTitle && (
                  <div className="flex items-center justify-between gap-4 p-4 rounded-lg bg-[#F2F3F5]/70 dark:bg-black/30 opacity-65">
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-black/[0.04] dark:bg-white/[0.05] text-xs font-mono tabular-nums text-[#8e887f] flex items-center justify-center shrink-0">
                        04
                      </span>
                      <span className="font-serif text-xl text-[#5c564e] dark:text-white/60 truncate">
                        {book.lockedChapterTitle}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#6f6a62] dark:text-white/55 shrink-0">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Premium</span>
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                {book.chapters.map((ch) => (
                  <Link
                    key={ch.slug}
                    to={`/read/${book.slug}/${ch.slug}`}
                    className="group flex items-center justify-between gap-4 p-4 rounded-lg bg-[#F2F3F5] dark:bg-black/55 hover:bg-[#E6E8EC] dark:hover:bg-white/[0.08] hover:translate-x-1 transition-all duration-200"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-[#b98b4d]/12 dark:bg-[#dfb777]/15 text-xs font-mono tabular-nums text-[#8a642f] dark:text-[#dfb777] flex items-center justify-center shrink-0">
                        {String(ch.chapterNumber).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <span className="block font-serif text-xl text-[#111111] dark:text-white truncate">
                          {ch.title}
                        </span>
                        <span className="block text-[11px] text-[#6f6a62] dark:text-white/55">
                          Chapter {ch.chapterNumber} · {ch.readingMinutes} min read
                        </span>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8a642f] dark:text-[#dfb777] shrink-0">
                      <span>Read</span>
                      <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </Link>
                ))}
                {book.lockedChapterTitle && (
                  <div className="flex items-center justify-between gap-4 p-4 rounded-lg bg-[#F2F3F5]/70 dark:bg-black/30 opacity-65">
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-black/[0.04] dark:bg-white/[0.05] text-xs font-mono tabular-nums text-[#8e887f] flex items-center justify-center shrink-0">
                        04
                      </span>
                      <span className="font-serif text-xl text-[#5c564e] dark:text-white/60 truncate">
                        {book.lockedChapterTitle}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#6f6a62] dark:text-white/55 shrink-0">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Premium</span>
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {/* You May Also Like */}
      <section className="animate-enter-3">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-sans text-base font-semibold text-[#111111] dark:text-white">
            You may also like
          </h2>
          <Link to="/library" className="text-xs font-medium text-[#8a642f] dark:text-[#dfb777] hover:underline">
            All books →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {relatedBooks.map((item) => (
            <Link
              key={item.slug}
              to={`/books/${item.slug}`}
              className="group rounded-xl bg-white dark:bg-[#121212] backdrop-blur-xl shadow-xs p-5 flex items-center gap-4 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300"
            >
              <div className="w-16 shrink-0 rounded-lg overflow-hidden shadow-md ring-1 ring-inset ring-black/10 dark:ring-white/10">
                <ImageWithFallback
                  src={item.cover}
                  alt={`${item.title} cover`}
                  className="w-full aspect-[2/3] object-cover group-hover:scale-[1.04] transition-transform duration-300"
                  containerClassName="aspect-[2/3]"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium text-[#8a642f] dark:text-[#dfb777]">
                  {item.statusLabel}
                </p>
                <h3 className="mt-0.5 font-serif text-2xl font-medium text-[#111111] dark:text-white truncate">
                  {item.title}
                </h3>
                <p className="mt-0.5 text-xs text-[#6f6a62] dark:text-white/55 truncate">
                  {item.genres.join(' · ')}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#6f6a62] dark:text-white/55 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
