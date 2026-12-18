import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  CreditCard,
  Lock,
  Sparkles
} from 'lucide-react';
import { BOOKS, getBookBySlug } from '../data/catalog';
import { supabase, type RemoteChapterRow } from '../lib/supabase';
import {
  fetchBookPriceMap,
  fetchMyBookPurchases,
  formatNairaFromKobo,
  getBookPriceKobo,
  initializePaystackCheckout,
  verifyPaystackPayment
} from '../lib/payments';
import { useAuth } from '../context/AuthContext';
import { ImageWithFallback } from '../components/ImageWithFallback';

type DetailTab = 'chapters' | 'synopsis';

export function BookDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, session, isAdmin } = useAuth();
  const book = getBookBySlug(slug);

  const [activeTab, setActiveTab] = useState<DetailTab>('chapters');
  const [isSaved, setIsSaved] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState('');

  const [remoteChapters, setRemoteChapters] = useState<RemoteChapterRow[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [chaptersError, setChaptersError] = useState<string | null>(null);

  const [priceMap, setPriceMap] = useState<Record<string, number>>({});
  const [purchasedState, setPurchasedState] = useState<{
    userId: string;
    slugs: Set<string>;
  } | null>(null);
  const [paystackBusy, setPaystackBusy] = useState(false);
  const [paystackFeedback, setPaystackFeedback] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);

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

    fetchMyBookPurchases(user.id).then((purchased) => {
      if (active) setPurchasedState({ userId: user.id, slugs: purchased });
    });

    return () => {
      active = false;
    };
  }, [user]);

  const purchasedSlugs = useMemo(
    () => (user && purchasedState?.userId === user.id ? purchasedState.slugs : new Set<string>()),
    [purchasedState, user]
  );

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

  // Verify Paystack callback when returning from checkout
  useEffect(() => {
    let active = true;
    const shouldVerify = searchParams.get('paystack_verify') === '1';
    const reference = searchParams.get('reference') || searchParams.get('trxref');
    if (!shouldVerify || !reference || !user || !session?.access_token || !book) return;

    const verify = async () => {
      setPaystackBusy(true);
      setPaystackFeedback({ text: 'Verifying your Paystack payment…', isError: false });
      const res = await verifyPaystackPayment({
        reference,
        bookSlug: book.slug,
        accessToken: session.access_token
      });
      if (!active) return;

      if (res.verified) {
        setPurchasedState((prev) => {
          const next = new Set(prev?.userId === user.id ? prev.slugs : []);
          next.add(book.slug);
          return { userId: user.id, slugs: next };
        });
        setPaystackFeedback({
          text: `Payment verified. All premium chapters for ${book.title} are now unlocked.`,
          isError: false
        });
      } else {
        setPaystackFeedback({
          text: res.error || 'Could not confirm your Paystack payment yet.',
          isError: true
        });
      }
      setPaystackBusy(false);
      setSearchParams({}, { replace: true });
    };

    void verify();
    return () => {
      active = false;
    };
  }, [book, searchParams, session?.access_token, setSearchParams, user]);

  const hasPremiumAccess = Boolean(
    book && user && (isAdmin || purchasedSlugs.has(book.slug))
  );

  useEffect(() => {
    let active = true;
    if (!user || !book || book.status !== 'available') return;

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
        if (book.usesRemoteChapters) {
          setChaptersError('The reading room is temporarily unavailable.');
        } else {
          setRemoteChapters([]);
        }
        setChaptersLoading(false);
        return;
      }

      const { data: chRows, error: chErr } = await supabase
        .from('chapters')
        .select('id, chapter_number, slug, title, access_level, publication_status, book_id')
        .eq('book_id', bookRow.id)
        .eq('publication_status', 'published_public')
        .order('chapter_number');

      if (!active) return;
      if (chErr) {
        if (book.usesRemoteChapters) {
          setChaptersError("We couldn't load the chapters. Please refresh the page.");
        }
      } else {
        setRemoteChapters(chRows || []);
      }
      setChaptersLoading(false);
    };

    void load();

    return () => {
      active = false;
    };
  }, [book, hasPremiumAccess, user]);

  const mergedExtraRemoteChapters = useMemo(() => {
    if (!book) return [];
    if (book.usesRemoteChapters) return remoteChapters;
    const staticSlugs = new Set(book.chapters.map((c) => c.slug));
    return remoteChapters.filter((ch) => !staticSlugs.has(ch.slug));
  }, [book, remoteChapters]);

  if (!book) {
    return (
      <div className="max-w-[780px] mx-auto px-5 sm:px-8 py-24 text-center">
        <h1 className="font-serif text-4xl text-[#111111] dark:text-white">Book Not Found</h1>
        <p className="mt-4 text-sm text-[#6f6a62] dark:text-white/55">
          This volume is not on the Luminous Ink shelf.
        </p>
        <Link
          to="/library"
          className="mt-7 inline-block px-6 py-3 rounded-full text-xs font-semibold bg-li-accent text-li-accent-fg"
        >
          Return to The Library
        </Link>
      </div>
    );
  }

  const priceKobo = getBookPriceKobo(book.slug, priceMap);
  const formattedPrice = formatNairaFromKobo(priceKobo);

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

  async function handlePaystackUnlock() {
    if (!book) return;
    if (!user || !session?.access_token) {
      navigate(`/account?redirect=${encodeURIComponent(`/books/${book.slug}`)}`);
      return;
    }
    setPaystackBusy(true);
    setPaystackFeedback(null);
    const res = await initializePaystackCheckout({
      bookSlug: book.slug,
      accessToken: session.access_token
    });
    if (res.authorizationUrl) {
      window.location.assign(res.authorizationUrl);
      return;
    }
    setPaystackFeedback({
      text: res.error || 'Could not launch Paystack checkout.',
      isError: true
    });
    setPaystackBusy(false);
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

  const hasRemotePremiumOrLater = mergedExtraRemoteChapters.some((ch) => ch.chapter_number >= 4);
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
      <section className="animate-enter-1 rounded-xl bg-li-surface backdrop-blur-xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center shadow-sm">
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
          <p className="text-xs font-medium text-li-accent-strong">
            {book.genres.join(' · ')} · {book.statusLabel}
            {book.status === 'available'
              ? ` · ${hasPremiumAccess ? 'Premium Unlocked' : `Full Edition ${formattedPrice}`}`
              : ''}
          </p>
          <h1 className="mt-2 font-serif text-4xl sm:text-6xl font-medium leading-[1.06] text-[#111111] dark:text-white">
            {book.title}
          </h1>
          <p className="mt-2 text-xs text-[#6f6a62] dark:text-white/55">
            Written by {book.author} · {book.chapterNote}
          </p>

          <p className="mt-4 font-serif italic text-2xl text-li-accent-strong">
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
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full text-[13px] font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all duration-200 hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
              >
                <Lock className="w-4 h-4" />
                <span>Sign In to Read</span>
              </Link>
            ) : (
              <>
                {firstChapterHref ? (
                  <Link
                    to={firstChapterHref}
                    className="inline-flex items-center gap-2 px-7 py-3 rounded-full text-[13px] font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all duration-200 hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Start Reading</span>
                  </Link>
                ) : (
                  <span className="px-6 py-3 rounded-full text-[13px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#6f6a62] dark:text-white/65">
                    Preparing Chapters
                  </span>
                )}

                {!hasPremiumAccess && (
                  <button
                    type="button"
                    disabled={paystackBusy}
                    onClick={() => void handlePaystackUnlock()}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-[13px] font-semibold bg-black/[0.06] hover:bg-black/[0.1] dark:bg-white/[0.1] dark:hover:bg-white/[0.16] text-li-accent-strong transition-all duration-200 active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>{paystackBusy ? 'Connecting to Paystack…' : `Unlock Full Book (${formattedPrice})`}</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              disabled={saveBusy}
              onClick={toggleSave}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-full text-[13px] font-medium transition-all duration-200 active:scale-95 cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                user && isSaved
                  ? 'bg-li-accent/18 text-li-accent-strong'
                  : 'bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#111111] dark:text-white'
              }`}
            >
              {user && isSaved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              <span>{!user ? 'Sign In to Save' : isSaved ? 'In Your Library' : 'Save to Shelf'}</span>
            </button>

            {saveFeedback && (
              <span role="status" className="text-xs text-li-accent-strong">
                {saveFeedback}
              </span>
            )}
          </div>

          {paystackFeedback && (
            <p
              role="status"
              className={`mt-4 rounded-lg px-4 py-3 text-xs font-medium ${
                paystackFeedback.isError
                  ? 'bg-red-500/10 text-[#9b3d35] dark:text-[#f0c1b9]'
                  : 'bg-li-accent/15 text-li-accent-strong'
              }`}
            >
              {paystackFeedback.text}
            </p>
          )}
        </div>
      </section>

      {/* Segmented Chapters / Synopsis Card */}
      <section className="animate-enter-2 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-6 sm:p-9">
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
                  ? 'bg-li-accent text-li-accent-fg shadow-sm'
                  : 'text-[#6f6a62] dark:text-white/65 hover:text-[#111111] dark:hover:text-li-accent-strong'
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
                  ? 'bg-li-accent text-li-accent-fg shadow-sm'
                  : 'text-[#6f6a62] dark:text-white/65 hover:text-[#111111] dark:hover:text-li-accent-strong'
              }`}
            >
              About the Book
            </button>
          </div>

          <span className="text-xs text-[#6f6a62] dark:text-white/55">
            {user
              ? hasPremiumAccess
                ? 'Full premium access unlocked on your account'
                : book.chapterNote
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
          <div className="animate-enter mt-6 rounded-lg bg-li-canvas/60 p-8 text-center">
            <div className="w-11 h-11 rounded-full mx-auto bg-li-accent/15 flex items-center justify-center text-li-accent-strong">
              <Lock className="w-4 h-4" />
            </div>
            <h2 className="mt-4 font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
              Reader Account Required
            </h2>
            <p className="mt-2 max-w-md mx-auto text-sm leading-relaxed text-[#6f6a62] dark:text-white/60">
              All books and chapters require a registered Reader Account. Sign in or create an account
              to read the opening chapters free and unlock full premium access for {formattedPrice}.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={accountGateHref}
                className="px-6 py-2.5 rounded-full text-xs font-semibold bg-li-accent text-li-accent-fg hover:opacity-90 transition-opacity"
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
            ) : (
              <>
                {chaptersLoading && book.usesRemoteChapters && (
                  <p className="py-6 text-sm text-[#6f6a62] dark:text-white/55">
                    Loading chapters…
                  </p>
                )}
                {chaptersError && book.usesRemoteChapters && (
                  <p className="py-6 text-sm text-[#9b3d35] dark:text-[#f0c1b9]">{chaptersError}</p>
                )}

                {!book.usesRemoteChapters &&
                  book.chapters.map((ch) => (
                    <Link
                      key={ch.slug}
                      to={`/read/${book.slug}/${ch.slug}`}
                      className="group flex items-center justify-between gap-4 p-4 rounded-lg bg-li-canvas/55 hover:bg-[#E6E8EC] dark:hover:bg-white/[0.08] hover:translate-x-1 transition-all duration-200"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <span className="w-9 h-9 rounded-full bg-li-accent/15 text-xs font-mono tabular-nums text-li-accent-strong flex items-center justify-center shrink-0">
                          {String(ch.chapterNumber).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <span className="block font-serif text-xl text-[#111111] dark:text-white truncate">
                            {ch.title}
                          </span>
                          <span className="block text-[11px] text-[#6f6a62] dark:text-white/55">
                            Chapter {ch.chapterNumber} · {ch.readingMinutes} min read · Free Preview
                          </span>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-li-accent-strong shrink-0">
                        <span>Read</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </Link>
                  ))}

                {!chaptersLoading &&
                  !chaptersError &&
                  mergedExtraRemoteChapters.map((ch) => {
                    const locked = ch.access_level === 'premium' && !hasPremiumAccess;
                    if (locked) {
                      return (
                        <div
                          key={ch.id}
                          className="flex items-center justify-between gap-4 p-4 rounded-lg bg-[#F2F3F5]/70 dark:bg-black/30 opacity-80"
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <span className="w-9 h-9 rounded-full bg-black/[0.05] dark:bg-white/[0.07] text-xs font-mono tabular-nums text-[#8e887f] flex items-center justify-center shrink-0">
                              {String(ch.chapter_number).padStart(2, '0')}
                            </span>
                            <div className="min-w-0">
                              <span className="block font-serif text-xl text-[#5c564e] dark:text-white/75 truncate">
                                {ch.title}
                              </span>
                              <span className="block text-[11px] text-[#6f6a62] dark:text-white/55">
                                Chapter {ch.chapter_number} · Premium Edition
                              </span>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-li-accent-strong shrink-0">
                            <Lock className="w-3.5 h-3.5" />
                            <span>Premium</span>
                          </span>
                        </div>
                      );
                    }

                    return (
                      <Link
                        key={ch.id}
                        to={`/read/${book.slug}/${ch.slug}`}
                        className="group flex items-center justify-between gap-4 p-4 rounded-lg bg-li-canvas/55 hover:bg-[#E6E8EC] dark:hover:bg-white/[0.08] hover:translate-x-1 transition-all duration-200"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <span className="w-9 h-9 rounded-full bg-li-accent/15 text-xs font-mono tabular-nums text-li-accent-strong flex items-center justify-center shrink-0">
                            {String(ch.chapter_number).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <span className="block font-serif text-xl text-[#111111] dark:text-white truncate">
                              {ch.title}
                            </span>
                            <span className="block text-[11px] text-[#6f6a62] dark:text-white/55">
                              Chapter {ch.chapter_number} ·{' '}
                              {ch.access_level === 'premium' ? 'Premium Unlocked' : 'Free Preview'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-medium text-li-accent-strong shrink-0">
                          <span>Read</span>
                          <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </Link>
                    );
                  })}

                {!hasPremiumAccess && book.lockedChapterTitle && !hasRemotePremiumOrLater && (
                  <div className="flex items-center justify-between gap-4 p-4 rounded-lg bg-[#F2F3F5]/70 dark:bg-black/30 opacity-75">
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-black/[0.04] dark:bg-white/[0.05] text-xs font-mono tabular-nums text-[#8e887f] flex items-center justify-center shrink-0">
                        04
                      </span>
                      <span className="font-serif text-xl text-[#5c564e] dark:text-white/65 truncate">
                        {book.lockedChapterTitle}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#6f6a62] dark:text-white/55 shrink-0">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Premium</span>
                    </span>
                  </div>
                )}

                {hasPremiumAccess ? (
                  <div className="mt-4 rounded-xl bg-li-accent/12 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-li-accent text-li-accent-fg flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#111111] dark:text-white">
                          Premium Edition Unlocked
                        </p>
                        <p className="text-xs text-[#5c564e] dark:text-white/65">
                          {hasRemotePremiumOrLater
                            ? 'All published premium chapters are open for your account.'
                            : 'Your purchase is active — new premium chapters unlock automatically as the author publishes them.'}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl bg-li-canvas/75 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold tracking-[0.16em] uppercase text-li-accent-strong">
                        Premium Access · Paystack
                      </p>
                      <h3 className="mt-1 font-serif text-2xl font-medium text-[#111111] dark:text-white">
                        Unlock all chapters of {book.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#5c564e] dark:text-white/65">
                        One-time payment of {formattedPrice} via Paystack (Card, Bank Transfer, or USSD).
                        Unlocks Chapter 4 onward and every future chapter release on this book.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={paystackBusy}
                      onClick={() => void handlePaystackUnlock()}
                      className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all active:scale-95 shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>
                        {paystackBusy ? 'Opening Paystack…' : `Pay ${formattedPrice} with Paystack`}
                      </span>
                    </button>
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
          <Link to="/library" className="text-xs font-medium text-li-accent-strong hover:underline">
            All books →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {relatedBooks.map((item) => (
            <Link
              key={item.slug}
              to={`/books/${item.slug}`}
              className="group rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-5 flex items-center gap-4 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300"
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
                <p className="text-[11px] font-medium text-li-accent-strong">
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
