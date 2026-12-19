import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Bookmark, Check, Lock, Search } from 'lucide-react';
import { BOOKS, type BookStatus } from '../data/catalog';
import { supabase } from '../lib/supabase';
import {
  fetchBookPriceMap,
  fetchMyBookPurchases,
  formatNairaFromKobo,
  getBookPriceKobo
} from '../lib/payments';
import { useAuth } from '../context/AuthContext';
import { ImageWithFallback } from '../components/ImageWithFallback';

type FilterTab = 'all' | BookStatus;

export function LibraryPage() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get('q') ?? '';

  const [filter, setFilter] = useState<FilterTab>('all');
  const [savedSlugs, setSavedSlugs] = useState<Set<string>>(new Set());
  const [purchasedState, setPurchasedState] = useState<{
    userId: string;
    slugs: Set<string>;
  } | null>(null);
  const [priceMap, setPriceMap] = useState<Record<string, number>>({});
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    fetchBookPriceMap().then((map) => {
      if (active) setPriceMap(map);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!user) return;

    const loadSaved = async () => {
      setLoadingSaved(true);
      const [savedRes, paidSet] = await Promise.all([
        supabase.from('saved_books').select('book_slug').eq('user_id', user.id),
        fetchMyBookPurchases(user.id)
      ]);
      if (!active) return;
      if (!savedRes.error && savedRes.data) {
        setSavedSlugs(new Set(savedRes.data.map((row) => row.book_slug)));
      }
      setPurchasedState({ userId: user.id, slugs: paidSet });
      setLoadingSaved(false);
    };

    void loadSaved();

    return () => {
      active = false;
    };
  }, [user]);

  const effectiveSavedSlugs = useMemo(
    () => (user ? savedSlugs : new Set<string>()),
    [user, savedSlugs]
  );

  const effectivePurchasedSlugs = useMemo(
    () => (user && purchasedState?.userId === user.id ? purchasedState.slugs : new Set<string>()),
    [user, purchasedState]
  );

  const filteredBooks = useMemo(() => {
    const q = urlQuery.trim().toLowerCase();
    return BOOKS.filter((book) => {
      const matchesTab = filter === 'all' || book.status === filter;
      if (!matchesTab) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.tagline.toLowerCase().includes(q) ||
        book.genres.some((g) => g.toLowerCase().includes(q)) ||
        book.summary.toLowerCase().includes(q)
      );
    });
  }, [filter, urlQuery]);

  function handleQueryChange(nextVal: string) {
    const clean = nextVal.slice(0, 120);
    if (clean) {
      setSearchParams({ q: clean }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  }

  async function handleToggleSave(slug: string) {
    if (!user) {
      navigate('/account');
      return;
    }

    setBusySlug(slug);
    const isSaved = effectiveSavedSlugs.has(slug);
    setStatusMessage((prev) => ({ ...prev, [slug]: 'Updating your shelf…' }));

    const result = isSaved
      ? await supabase.from('saved_books').delete().eq('user_id', user.id).eq('book_slug', slug)
      : await supabase
          .from('saved_books')
          .upsert(
            { user_id: user.id, book_slug: slug },
            { onConflict: 'user_id,book_slug', ignoreDuplicates: true }
          );

    if (result.error) {
      setStatusMessage((prev) => ({
        ...prev,
        [slug]: "We couldn't update your library. Please try again."
      }));
    } else {
      setSavedSlugs((prev) => {
        const next = new Set(prev);
        if (isSaved) next.delete(slug);
        else next.add(slug);
        return next;
      });
      setStatusMessage((prev) => ({
        ...prev,
        [slug]: isSaved ? 'Removed from shelf.' : 'Saved to shelf.'
      }));
    }
    setBusySlug(null);
  }

  return (
    <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-8 sm:py-12 space-y-8">
      <div className="animate-enter flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#111111] dark:text-white tracking-tight">
            The Library
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5c564e] dark:text-white/65">
            Step into stories filled with secrets, emotions, unexpected discoveries and worlds waiting to be explored.
          </p>
        </div>

        {!user && (
          <div className="inline-flex items-center gap-3 rounded-lg px-4 py-3 bg-li-surface shrink-0">
            <Lock className="w-4 h-4 text-li-accent-strong shrink-0" />
            <div className="text-xs">
              <p className="font-medium text-[#111111] dark:text-white">Reader account required</p>
              <p className="text-[#6f6a62] dark:text-white/55">Sign in to read chapters</p>
            </div>
            <Link
              to="/account?redirect=%2Flibrary"
              className="rounded-md px-3.5 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-colors whitespace-nowrap"
            >
              Sign in
            </Link>
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="animate-enter-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter library works"
          className="inline-flex flex-wrap max-w-full items-center p-1 rounded-lg bg-black/[0.045] dark:bg-white/[0.06] self-start"
        >
          {(
            [
              { id: 'all', label: `All (${BOOKS.length})` },
              {
                id: 'available',
                label: `Available (${BOOKS.filter((b) => b.status === 'available').length})`
              },
              {
                id: 'coming-soon',
                label: `Upcoming (${BOOKS.filter((b) => b.status === 'coming-soon').length})`
              }
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-li-accent text-li-accent-fg'
                  : 'text-[#6f6a62] dark:text-white/65 hover:text-[#111111] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="relative block sm:w-72">
          <span className="sr-only">Search books by title or genre</span>
          <Search className="w-4 h-4 text-[#8e887f] dark:text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={urlQuery}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Filter titles or genres..."
            className="w-full pl-10 pr-4 py-2 rounded-lg text-sm bg-black/[0.045] dark:bg-white/[0.06] text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-li-accent/35 transition-colors"
          />
        </label>
      </div>

      {/* Book List */}
      {filteredBooks.length === 0 ? (
        <div className="animate-enter-2 rounded-lg bg-li-surface py-16 px-6 text-center">
          <p className="font-serif text-2xl text-[#111111] dark:text-white">
            No matching stories found.
          </p>
          <p className="mt-2 text-sm text-[#6f6a62] dark:text-white/55">
            Try clearing your search or switching the shelf filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              handleQueryChange('');
            }}
            className="mt-6 px-5 py-2.5 rounded-md text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="animate-enter-2 space-y-6">
          {filteredBooks.map((book) => {
            const isSaved = effectiveSavedSlugs.has(book.slug);
            const isBusy = busySlug === book.slug;
            return (
              <article
                key={book.slug}
                className="group rounded-lg bg-li-surface p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-7 sm:gap-9 items-center"
              >
                <div className="md:col-span-4 max-w-[220px] mx-auto md:max-w-none w-full">
                  <Link
                    to={`/books/${book.slug}`}
                    className="block rounded overflow-hidden shadow-[0_14px_32px_rgba(0,0,0,0.3)]"
                  >
                    <ImageWithFallback
                      src={book.cover}
                      alt={`${book.title} book cover`}
                      className="w-full aspect-[2/3] object-cover"
                      containerClassName="aspect-[2/3]"
                    />
                  </Link>
                </div>

                <div className="md:col-span-8 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-li-accent-strong">
                      <span>{book.genres.join(' · ')}</span>
                      <span aria-hidden="true">·</span>
                      <span>{book.statusLabel}</span>
                      {book.status === 'available' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {user && (isAdmin || effectivePurchasedSlugs.has(book.slug))
                              ? 'Premium Unlocked'
                              : `Full Edition ${formatNairaFromKobo(getBookPriceKobo(book.slug, priceMap))}`}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="mt-2 font-serif text-3xl sm:text-5xl font-medium text-[#111111] dark:text-white">
                      <Link to={`/books/${book.slug}`} className="hover:underline">
                        {book.title}
                      </Link>
                    </h2>

                    <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">
                      By {book.author}
                    </p>

                    <p className="mt-4 font-serif italic text-xl text-li-accent-strong">
                      {book.tagline}
                    </p>

                    {user ? (
                      <>
                        <div className="mt-3.5 space-y-2.5 text-[14px] leading-[1.8] text-[#44403c] dark:text-white/75">
                          {book.synopsis.slice(0, 2).map((para, i) => (
                            <p key={i}>{para}</p>
                          ))}
                        </div>

                        <p className="mt-3.5 text-xs text-[#6f6a62] dark:text-white/55">
                          {book.chapterNote}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="mt-3.5 text-[14px] leading-[1.8] text-[#44403c] dark:text-white/75">
                          {book.summary}
                        </p>

                        <p className="mt-3.5 inline-flex items-center gap-1.5 text-xs text-[#6f6a62] dark:text-white/55">
                          <Lock className="w-3.5 h-3.5 text-li-accent-strong" />
                          <span>
                            {book.status === 'available'
                              ? 'Chapters and the Reading Room unlock with a Reader Account.'
                              : 'Coming soon · Sign in to save this book to your shelf.'}
                          </span>
                        </p>
                      </>
                    )}
                  </div>

                  <div className="mt-6 pt-5 flex flex-wrap items-center gap-3">
                    <Link
                      to={`/books/${book.slug}`}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md text-[13px] font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-colors whitespace-nowrap"
                    >
                      {!user && book.status === 'available' && <Lock className="w-3.5 h-3.5" />}
                      <span>
                        {book.status === 'available'
                          ? user
                            ? 'Open book'
                            : 'View & sign in to read'
                          : 'View details'}
                      </span>
                    </Link>

                    <button
                      type="button"
                      disabled={isBusy || loadingSaved}
                      onClick={() => handleToggleSave(book.slug)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                        isSaved
                          ? 'bg-li-accent/18 text-li-accent-strong'
                          : 'bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#44403c] dark:text-white'
                      }`}
                    >
                      {isSaved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                      <span>
                        {!user
                          ? 'Sign in to save'
                          : isSaved
                            ? 'In your library'
                            : 'Save to shelf'}
                      </span>
                    </button>

                    {statusMessage[book.slug] && (
                      <span role="status" className="text-xs text-[#6f6a62] dark:text-white/55">
                        {statusMessage[book.slug]}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
