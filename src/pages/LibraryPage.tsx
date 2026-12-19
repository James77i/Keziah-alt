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
import { CmsBlockRenderer, useCmsPage } from '../components/CmsPageRenderer';

type FilterTab = 'all' | BookStatus;

export function LibraryPage() {
  const { user, isAdmin } = useAuth();
  const cmsDoc = useCmsPage('library');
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

  const heroBlock = cmsDoc.blocks.find((b) => b.id === 'library-hero');
  const extraBlocks = cmsDoc.blocks.filter(
    (b) => b.visible && b.id !== 'library-hero' && b.type !== 'builtin_module'
  );

  return (
    <div className="max-w-[1260px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 space-y-5">
      <div className="animate-enter flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.2em] uppercase text-li-accent-strong">
            {heroBlock?.eyebrow || 'A World of Stories'}
          </p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-medium text-[#111111] dark:text-white">
            {heroBlock?.title || 'The Library'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5c564e] dark:text-white/65">
            {heroBlock?.subtitle ||
              'Step into stories filled with secrets, emotions, unexpected discoveries and worlds waiting to be explored.'}
          </p>
        </div>

        {!user && (
          <div className="inline-flex items-center gap-3 rounded-lg px-4 py-3 bg-li-surface backdrop-blur-xl shadow-xs shrink-0">
            <div className="w-8 h-8 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <p className="font-medium text-[#111111] dark:text-white">Reader account required</p>
              <p className="text-[#6f6a62] dark:text-white/55">Sign in to read chapters</p>
            </div>
            <Link
              to="/account?redirect=%2Flibrary"
              className="rounded-full px-3.5 py-1.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all"
            >
              Sign In
            </Link>
          </div>
        )}
      </div>

      {extraBlocks.map((block) => (
        <div key={block.id} className="animate-enter-1">
          <CmsBlockRenderer block={block} />
        </div>
      ))}

      {/* Filter & Search Bar */}
      <div className="animate-enter-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter library works"
          className="inline-flex flex-wrap max-w-full items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] backdrop-blur-md self-start"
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
              className={`px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer active:scale-95 ${
                filter === tab.id
                  ? 'bg-li-accent text-li-accent-fg shadow-sm'
                  : 'text-[#6f6a62] dark:text-white/65 hover:text-[#111111] dark:hover:text-li-accent-strong'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="relative block sm:w-72">
          <span className="sr-only">Search books by title or genre</span>
          <Search className="w-4 h-4 text-[#8e887f] dark:text-white/45 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={urlQuery}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Filter titles or genres..."
            className="w-full pl-10 pr-4 py-2.5 rounded-full text-sm bg-black/[0.05] dark:bg-white/[0.08] backdrop-blur-md text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-black/15 dark:focus:ring-white/25 transition-all"
          />
        </label>
      </div>

      {/* Book List */}
      {filteredBooks.length === 0 ? (
        <div className="animate-enter-2 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs py-16 px-6 text-center">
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
            className="mt-6 px-5 py-2.5 rounded-full text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="animate-enter-2 space-y-3">
          {filteredBooks.map((book) => {
            const isSaved = effectiveSavedSlugs.has(book.slug);
            const isBusy = busySlug === book.slug;
            return (
              <article
                key={book.slug}
                className="group rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-7 sm:gap-9 items-center hover:-translate-y-0.5 hover:shadow-lg transition-all duration-300"
              >
                <div className="md:col-span-4 max-w-[220px] mx-auto md:max-w-none w-full">
                  <Link
                    to={`/books/${book.slug}`}
                    className="block rounded-lg overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.4)] ring-1 ring-inset ring-black/10 dark:ring-white/10"
                  >
                    <ImageWithFallback
                      src={book.cover}
                      alt={`${book.title} book cover`}
                      className="w-full aspect-[2/3] object-cover group-hover:scale-[1.03] transition-transform duration-300"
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
                      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full text-[13px] font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all duration-200 hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
                    >
                      {!user && book.status === 'available' && <Lock className="w-3.5 h-3.5" />}
                      <span>
                        {book.status === 'available'
                          ? user
                            ? 'Explore Book'
                            : 'View & Sign In to Read'
                          : 'View Details'}
                      </span>
                    </Link>

                    <button
                      type="button"
                      disabled={isBusy || loadingSaved}
                      onClick={() => handleToggleSave(book.slug)}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-medium transition-all duration-200 active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                        isSaved
                          ? 'bg-li-accent/18 text-li-accent-strong'
                          : 'bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#44403c] dark:text-white'
                      }`}
                    >
                      {isSaved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                      <span>
                        {!user
                          ? 'Sign In to Save'
                          : isSaved
                            ? 'In Your Library'
                            : 'Save to Shelf'}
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
