import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  CreditCard,
  Lock,
  Minus,
  Plus,
  ScrollText,
  X
} from 'lucide-react';
import { getBookBySlug, type ChapterBlock } from '../data/catalog';
import { supabase } from '../lib/supabase';
import {
  fetchBookPriceMap,
  fetchMyBookPurchases,
  formatNairaFromKobo,
  getBookPriceKobo,
  initializePaystackCheckout
} from '../lib/payments';
import { saveLocalReadingSnapshot } from '../lib/readingActivity';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ImageWithFallback } from '../components/ImageWithFallback';
import readingBackdrop from '../assets/images/reading_room_backdrop_1797472538830.jpg';

type ReaderCanvas = 'midnight' | 'paper' | 'sepia';
type ReadingMode = 'vertical' | 'horizontal';

const CANVAS_STYLES: Record<ReaderCanvas, string> = {
  midnight: 'bg-black text-[#f5f0e6]',
  paper: 'bg-[#FAF8F5] text-[#1C1917]',
  sepia: 'bg-[#F2E7D3] text-[#433422]'
};

const HEADER_BAR_STYLES: Record<ReaderCanvas, string> = {
  midnight: 'bg-black/85',
  paper: 'bg-[#FAF8F5]/85',
  sepia: 'bg-[#F2E7D3]/88'
};

const ELEVATED_SURFACE: Record<ReaderCanvas, string> = {
  midnight: 'bg-[#111111]',
  paper: 'bg-white shadow-sm',
  sepia: 'bg-[#EAE0CC]'
};

const SOFT_CONTROL_SURFACE: Record<ReaderCanvas, string> = {
  midnight: 'bg-white/[0.07] hover:bg-white/[0.12] text-[#f5f0e6]',
  paper: 'bg-black/[0.05] hover:bg-black/[0.09] text-[#1C1917]',
  sepia: 'bg-[#433422]/[0.08] hover:bg-[#433422]/[0.14] text-[#433422]'
};

const ACTIVE_CTA_SURFACE: Record<ReaderCanvas, string> = {
  midnight: 'bg-li-accent text-li-accent-fg font-semibold',
  paper: 'bg-li-accent text-li-accent-fg font-semibold',
  sepia: 'bg-[#9a6b2f] text-white font-semibold'
};

const CANVAS_MUTED: Record<ReaderCanvas, string> = {
  midnight: 'text-white/55',
  paper: 'text-[#6E675F]',
  sepia: 'text-[#735c42]'
};

const CANVAS_ACCENT: Record<ReaderCanvas, string> = {
  midnight: 'text-li-accent-strong',
  paper: 'text-li-accent-strong',
  sepia: 'text-[#8a642f]'
};

const GATE_SCRIM: Record<ReaderCanvas, string> = {
  midnight: 'bg-gradient-to-b from-black/72 via-black/58 to-black/82',
  paper: 'bg-gradient-to-b from-[#FAF8F5]/78 via-[#FAF8F5]/64 to-[#FAF8F5]/82',
  sepia: 'bg-gradient-to-b from-[#F2E7D3]/80 via-[#F2E7D3]/66 to-[#F2E7D3]/84'
};

const GATE_GLASS_CARD: Record<ReaderCanvas, string> = {
  midnight: 'bg-[#0a0a0a]/80 text-[#f5f0e6]',
  paper: 'bg-white/88 text-[#1C1917]',
  sepia: 'bg-[#F2E7D3]/90 text-[#433422]'
};

export function ReadingRoomPage() {
  const { bookSlug, chapterSlug } = useParams<{ bookSlug: string; chapterSlug: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { user, session, isAdmin, loading: authLoading } = useAuth();
  const { theme, readingPrefs } = useTheme();

  const book = getBookBySlug(bookSlug);
  const staticChapter = book?.chapters.find((c) => c.slug === chapterSlug);

  const [remoteTitle, setRemoteTitle] = useState<string>('');
  const [remoteNumber, setRemoteNumber] = useState<number | null>(null);
  const [remoteBlocks, setRemoteBlocks] = useState<ChapterBlock[]>([]);
  const [remoteNavChapters, setRemoteNavChapters] = useState<
    Array<{ slug: string; chapterNumber: number }>
  >([]);
  const [loading, setLoading] = useState<boolean>(Boolean(book && !staticChapter));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isPremiumLocked, setIsPremiumLocked] = useState<boolean>(false);

  const [priceMap, setPriceMap] = useState<Record<string, number>>({});
  const [purchasedState, setPurchasedState] = useState<{
    userId: string;
    slugs: Set<string>;
  } | null>(null);
  const [paystackBusy, setPaystackBusy] = useState<boolean>(false);
  const [paystackError, setPaystackError] = useState<string | null>(null);

  const [readingMode, setReadingMode] = useState<ReadingMode>(readingPrefs.defaultMode);
  const [fontSize, setFontSize] = useState<number>(readingPrefs.defaultFontSize);
  const [canvasOverride, setCanvasOverride] = useState<{
    theme: string;
    value: ReaderCanvas;
  } | null>(null);
  const [progressPercent, setProgressPercent] = useState<number>(0);

  const [showDisplayMenu, setShowDisplayMenu] = useState<boolean>(false);
  const [showBookmarkBar, setShowBookmarkBar] = useState<boolean>(false);

  const [currentPage, setCurrentPage] = useState<number>(0);
  const [bookmarkNote, setBookmarkNote] = useState<string>('');
  const [bookmarkBusy, setBookmarkBusy] = useState<boolean>(false);
  const [bookmarkStatus, setBookmarkStatus] = useState<string>('');

  const storyRef = useRef<HTMLElement | null>(null);
  const paragraphRefs = useRef<Array<HTMLParagraphElement | null>>([]);
  const restoringRef = useRef<boolean>(true);
  const saveTimerRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number>(0);
  const displayMenuRef = useRef<HTMLDivElement | null>(null);

  const canvas: ReaderCanvas =
    canvasOverride && canvasOverride.theme === theme
      ? canvasOverride.value
      : readingPrefs.defaultCanvas !== 'auto'
        ? readingPrefs.defaultCanvas
        : theme === 'light'
          ? 'paper'
          : 'midnight';

  const setCanvas = (value: ReaderCanvas) => {
    setCanvasOverride({ theme, value });
  };

  // Close Aa popover when clicking outside
  useEffect(() => {
    if (!showDisplayMenu) return;
    function onPointerDown(e: MouseEvent) {
      if (displayMenuRef.current && !displayMenuRef.current.contains(e.target as Node)) {
        setShowDisplayMenu(false);
      }
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setShowDisplayMenu(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onEsc);
    };
  }, [showDisplayMenu]);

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

    fetchMyBookPurchases(user.id).then((paidSet) => {
      if (active) {
        setPurchasedState({ userId: user.id, slugs: paidSet });
      }
    });

    return () => {
      active = false;
    };
  }, [user]);

  const purchasesLoaded = !user || purchasedState?.userId === user.id;
  const hasPremiumAccess = Boolean(
    book && user && (isAdmin || (purchasedState?.userId === user.id && purchasedState.slugs.has(book.slug)))
  );

  // Load remote chapter (including unlocked premium chapters) when authenticated
  useEffect(() => {
    let active = true;
    if (!user || !book || !chapterSlug || !purchasesLoaded) {
      return;
    }

    const fetchChapterAndNav = async () => {
      if (!/^[a-z0-9-]+$/i.test(chapterSlug)) {
        setLoadError('Invalid chapter identifier.');
        setLoading(false);
        return;
      }

      if (!staticChapter) {
        setLoading(true);
        setLoadError(null);
        setIsPremiumLocked(false);
      }

      const { data: bookRow, error: bookErr } = await supabase
        .from('books')
        .select('id')
        .eq('slug', book.slug)
        .eq('publication_status', 'published')
        .maybeSingle();

      if (!active) return;
      if (bookErr || !bookRow) {
        if (!staticChapter) {
          setIsPremiumLocked(!hasPremiumAccess);
          setLoadError(
            'This chapter is unavailable or reserved for Premium Edition readers.'
          );
          setLoading(false);
        }
        return;
      }

      // Fetch published accessible chapters for prev/next navigation
      const { data: listRows } = await supabase
        .from('chapters')
        .select('slug, chapter_number, access_level')
        .eq('book_id', bookRow.id)
        .eq('publication_status', 'published_public')
        .order('chapter_number');

      if (!active) return;
      if (listRows) {
        setRemoteNavChapters(
          listRows
            .filter((r) => r.access_level !== 'premium' || hasPremiumAccess)
            .map((r) => ({ slug: r.slug, chapterNumber: r.chapter_number }))
        );
      }

      if (staticChapter) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('chapters')
        .select('id, chapter_number, slug, title, content, access_level, publication_status')
        .eq('book_id', bookRow.id)
        .eq('slug', chapterSlug)
        .eq('publication_status', 'published_public')
        .maybeSingle();

      if (!active) return;
      if (error || !data || (data.access_level === 'premium' && !hasPremiumAccess)) {
        setIsPremiumLocked(!hasPremiumAccess);
        setLoadError(
          hasPremiumAccess
            ? 'This chapter could not be loaded right now. Return to the book page to see available chapters.'
            : 'This chapter is part of the Premium Edition. Unlock the full book with Paystack to continue reading.'
        );
        setLoading(false);
        return;
      }
      setRemoteTitle(data.title);
      setRemoteNumber(data.chapter_number);
      const rawBlocks = String(data.content || '')
        .split(/\n\s*\n/)
        .map((x) => x.trim())
        .filter(Boolean)
        .map<ChapterBlock>((text) => ({
          type: 'paragraph',
          text: text.replace(/\r/g, '')
        }));
      setRemoteBlocks(
        rawBlocks.length
          ? rawBlocks
          : [{ type: 'paragraph', text: 'This chapter is not available yet.' }]
      );
      setLoading(false);
    };

    void fetchChapterAndNav();

    return () => {
      active = false;
    };
  }, [book, chapterSlug, hasPremiumAccess, purchasesLoaded, staticChapter, user]);

  const activeTitle = staticChapter ? staticChapter.title : remoteTitle;
  const activeNumber = staticChapter ? staticChapter.chapterNumber : remoteNumber;
  const blocks: ChapterBlock[] = useMemo(
    () => (staticChapter ? staticChapter.blocks : remoteBlocks),
    [staticChapter, remoteBlocks]
  );

  const orderedChapters = useMemo(() => {
    const baseChapters = book?.chapters || [];
    const bySlug = new Map<string, { slug: string; chapterNumber: number }>();
    baseChapters.forEach((ch) => bySlug.set(ch.slug, { slug: ch.slug, chapterNumber: ch.chapterNumber }));
    remoteNavChapters.forEach((ch) => {
      if (!bySlug.has(ch.slug)) bySlug.set(ch.slug, ch);
    });
    return Array.from(bySlug.values()).sort((a, b) => a.chapterNumber - b.chapterNumber);
  }, [book?.chapters, remoteNavChapters]);

  // Precompute paragraph indices cleanly
  const indexedBlocks = useMemo(() => {
    const result: Array<{ block: ChapterBlock; paragraphIndex: number }> = [];
    let count = 0;
    for (const block of blocks) {
      if (block.type === 'paragraph') {
        result.push({ block, paragraphIndex: count });
        count += 1;
      } else {
        result.push({ block, paragraphIndex: -1 });
      }
    }
    return result;
  }, [blocks]);

  // Paginate blocks cleanly for horizontal reading
  const blocksPerPage = fontSize >= 21 ? 4 : fontSize <= 15 ? 7 : 5;
  const pages = useMemo(() => {
    const chunked: Array<{
      items: Array<{ block: ChapterBlock; paragraphIndex: number }>;
      startParagraphIndex: number;
    }> = [];
    let currentChunk: Array<{ block: ChapterBlock; paragraphIndex: number }> = [];
    let chunkStart = 0;

    for (const item of indexedBlocks) {
      if (currentChunk.length === 0 && item.paragraphIndex >= 0) {
        chunkStart = item.paragraphIndex;
      }
      currentChunk.push(item);
      if (currentChunk.length >= blocksPerPage) {
        chunked.push({ items: currentChunk, startParagraphIndex: chunkStart });
        currentChunk = [];
      }
    }
    if (currentChunk.length > 0) {
      chunked.push({ items: currentChunk, startParagraphIndex: chunkStart });
    }
    return chunked.length ? chunked : [{ items: [], startParagraphIndex: 0 }];
  }, [indexedBlocks, blocksPerPage]);

  const safeCurrentPage = Math.min(currentPage, Math.max(0, pages.length - 1));

  const getCurrentPosition = useCallback((): number => {
    if (readingMode === 'horizontal') {
      return pages[safeCurrentPage]?.startParagraphIndex ?? 0;
    }
    const items = paragraphRefs.current.filter(Boolean) as HTMLParagraphElement[];
    const visible = items.find((el) => el.getBoundingClientRect().bottom > 130);
    if (!visible) return Math.max(0, items.length - 1);
    return Number(visible.dataset.readerPosition || 0);
  }, [safeCurrentPage, pages, readingMode]);

  const jumpToPosition = useCallback(
    (position: number) => {
      const clamped = Math.max(0, position);
      if (readingMode === 'horizontal') {
        let targetPage = 0;
        pages.forEach((p, idx) => {
          if (p.startParagraphIndex <= clamped) targetPage = idx;
        });
        setCurrentPage(targetPage);
      } else {
        const el = paragraphRefs.current[clamped];
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY - 120;
          window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
        }
      }
    },
    [pages, readingMode, setCurrentPage]
  );

  const saveProgress = useCallback(async () => {
    if (!user || !book || !chapterSlug || restoringRef.current) return;
    const rawPos = getCurrentPosition();
    const position = Number.isFinite(rawPos) ? Math.max(0, Math.min(10000, Math.floor(rawPos))) : 0;
    await supabase.from('reading_progress').upsert(
      {
        user_id: user.id,
        book_slug: book.slug,
        chapter_slug: chapterSlug,
        last_position: position,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'user_id,book_slug,chapter_slug' }
    );
  }, [book, chapterSlug, getCurrentPosition, user]);

  const scheduleProgressSave = useCallback(() => {
    if (!user || restoringRef.current) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void saveProgress();
    }, 1000);
  }, [saveProgress, user]);

  // Restore position from ?position= or Supabase reading_progress
  useEffect(() => {
    let active = true;
    if (!book || !chapterSlug || loading || blocks.length === 0) return;

    restoringRef.current = true;
    const requestedParam = searchParams.get('position');

    (async () => {
      let target: number | null =
        requestedParam !== null ? Number.parseInt(requestedParam, 10) : null;

      if (target === null && user) {
        const { data } = await supabase
          .from('reading_progress')
          .select('last_position')
          .eq('user_id', user.id)
          .eq('book_slug', book.slug)
          .eq('chapter_slug', chapterSlug)
          .maybeSingle();
        if (data && Number.isInteger(data.last_position)) {
          target = data.last_position;
        }
      }

      if (!active) return;
      if (target !== null && Number.isInteger(target) && target >= 0 && target <= 10000) {
        window.requestAnimationFrame(() => {
          jumpToPosition(target as number);
          window.setTimeout(() => {
            restoringRef.current = false;
          }, 400);
        });
      } else {
        restoringRef.current = false;
      }
    })();

    return () => {
      active = false;
    };
  }, [blocks.length, book, chapterSlug, jumpToPosition, loading, searchParams, user]);

  // Reading progress listener
  useEffect(() => {
    function updateProgress() {
      let computedPct = 0;
      if (readingMode === 'horizontal') {
        computedPct = pages.length > 1 ? (safeCurrentPage / (pages.length - 1)) * 100 : 100;
        setProgressPercent(computedPct);
      } else if (storyRef.current) {
        const storyTop = storyRef.current.getBoundingClientRect().top + window.scrollY;
        const maxScroll = storyRef.current.scrollHeight - window.innerHeight;
        computedPct = maxScroll > 0 ? ((window.scrollY - storyTop) / maxScroll) * 100 : 0;
        computedPct = Math.min(100, Math.max(0, computedPct));
        setProgressPercent(computedPct);
      }
      if (book && chapterSlug && !loading) {
        saveLocalReadingSnapshot({
          bookSlug: book.slug,
          chapterSlug,
          progressPercent: Math.max(8, computedPct)
        });
      }
    }

    const frame = window.requestAnimationFrame(updateProgress);
    const onScroll = () => {
      updateProgress();
      scheduleProgressSave();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, [book, chapterSlug, loading, safeCurrentPage, pages.length, readingMode, scheduleProgressSave]);

  // Keyboard navigation in horizontal mode & copy protection
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (readingMode === 'horizontal') {
        if (e.key === 'ArrowRight') {
          setCurrentPage((p) => Math.min(pages.length - 1, p + 1));
          scheduleProgressSave();
        } else if (e.key === 'ArrowLeft') {
          setCurrentPage((p) => Math.max(0, p - 1));
          scheduleProgressSave();
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        const sel = window.getSelection();
        if (sel?.anchorNode && storyRef.current?.contains(sel.anchorNode)) {
          e.preventDefault();
        }
      }
    }

    function onCopy(e: ClipboardEvent) {
      const sel = window.getSelection();
      if (sel?.anchorNode && storyRef.current?.contains(sel.anchorNode)) {
        e.preventDefault();
      }
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'hidden') void saveProgress();
    }

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('copy', onCopy);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [pages.length, readingMode, saveProgress, scheduleProgressSave]);

  async function handleBookmark() {
    if (!user) {
      setBookmarkStatus('Sign in to your Reader Account to save bookmarks and reading progress.');
      return;
    }
    if (!book || !chapterSlug) return;

    setBookmarkBusy(true);
    setBookmarkStatus('Saving bookmark…');
    const rawPos = getCurrentPosition();
    const position = Number.isFinite(rawPos) ? Math.max(0, Math.min(10000, Math.floor(rawPos))) : 0;
    const note = bookmarkNote.replace(/[\r\n\t\0]/g, ' ').trim().slice(0, 240);

    const { error } = await supabase.from('bookmarks').insert({
      user_id: user.id,
      book_slug: book.slug,
      chapter_slug: chapterSlug,
      position,
      note: note || null
    });

    if (error) {
      setBookmarkStatus("We couldn't save that bookmark. Please try again.");
    } else {
      setBookmarkStatus('Passage bookmarked in your Reader Account.');
      setBookmarkNote('');
    }
    setBookmarkBusy(false);
  }

  if (!book) {
    return (
      <div className="max-w-[780px] mx-auto px-5 py-24 text-center">
        <h1 className="font-serif text-4xl text-[#1C1917] dark:text-[#f5f0e6]">Story Not Found</h1>
        <Link
          to="/library"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-li-accent text-li-accent-fg px-5 py-2.5 text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to Library
        </Link>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center px-5 ${CANVAS_STYLES[canvas]}`}>
        <p className={`text-sm ${CANVAS_MUTED[canvas]}`}>Verifying your reader account…</p>
      </div>
    );
  }

  if (!user) {
    const redirectTarget = encodeURIComponent(`${location.pathname}${location.search}`);
    return (
      <div className={`relative min-h-screen overflow-hidden flex items-center justify-center px-5 py-12 sm:py-16 ${CANVAS_STYLES[canvas]}`}>
        <img
          src={readingBackdrop}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover scale-[1.03]"
        />
        <div aria-hidden="true" className={`absolute inset-0 ${GATE_SCRIM[canvas]}`} />

        <div
          className={`relative z-10 animate-enter max-w-2xl w-full rounded-xl p-6 sm:p-10 backdrop-blur-2xl shadow-2xl ${GATE_GLASS_CARD[canvas]}`}
        >
          <div className="flex flex-col md:flex-row items-center md:items-stretch gap-7 sm:gap-9">
            <div className="shrink-0 flex flex-col items-center">
              <ImageWithFallback
                src={book.cover}
                alt={`${book.title} cover`}
                priority
                fallbackTitle={book.title}
                className="w-36 sm:w-44 aspect-[2/3] rounded-lg object-cover shadow-2xl"
                containerClassName="w-36 sm:w-44 aspect-[2/3] rounded-lg shadow-2xl"
              />
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-center text-center md:text-left">
              <div className="inline-flex items-center justify-center md:justify-start gap-2">
                <span
                  className={`w-7 h-7 rounded-full bg-li-accent/15 inline-flex items-center justify-center ${CANVAS_ACCENT[canvas]}`}
                >
                  <Lock className="w-3.5 h-3.5" />
                </span>
                <p className={`text-xs font-medium tracking-[0.18em] uppercase ${CANVAS_ACCENT[canvas]}`}>
                  Members-Only Reading Room
                </p>
              </div>

              <h1 className="mt-3.5 font-serif text-3xl sm:text-4xl font-medium leading-[1.12] text-balance">
                Sign in to read {book.title}
              </h1>

              <p className={`mt-2 text-xs ${CANVAS_MUTED[canvas]}`}>
                by {book.author} · {book.genres.slice(0, 2).join(' · ')}
              </p>

              <p className={`mt-4 text-sm leading-relaxed ${CANVAS_MUTED[canvas]}`}>
                Books in Luminous Ink are reserved for registered readers. Sign in or create a free
                account to unlock every chapter and sync your reading progress.
              </p>

              <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <Link
                  to={`/account?redirect=${redirectTarget}`}
                  className={`rounded-full px-6 py-3 text-xs font-semibold text-center whitespace-nowrap transition-all hover:opacity-90 active:scale-95 ${ACTIVE_CTA_SURFACE[canvas]}`}
                >
                  Sign In to Read
                </Link>
                <Link
                  to={`/account?mode=signup&redirect=${redirectTarget}`}
                  className={`rounded-full px-6 py-3 text-xs font-medium text-center whitespace-nowrap transition-all active:scale-95 ${SOFT_CONTROL_SURFACE[canvas]}`}
                >
                  Create Reader Account
                </Link>
              </div>

              <div className="mt-5">
                <Link
                  to={`/books/${book.slug}`}
                  className={`inline-flex items-center gap-1.5 text-xs hover:underline ${CANVAS_MUTED[canvas]}`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to {book.title}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentNavIndex = orderedChapters.findIndex((c) => c.slug === chapterSlug);
  const prevStatic = currentNavIndex > 0 ? orderedChapters[currentNavIndex - 1] : null;
  const nextStatic =
    currentNavIndex >= 0 && currentNavIndex < orderedChapters.length - 1
      ? orderedChapters[currentNavIndex + 1]
      : null;

  const formattedBookPrice = formatNairaFromKobo(getBookPriceKobo(book.slug, priceMap));

  async function handlePaystackUnlockFromReader() {
    if (!book || !session?.access_token) return;
    setPaystackBusy(true);
    setPaystackError(null);
    const res = await initializePaystackCheckout({
      bookSlug: book.slug,
      accessToken: session.access_token
    });
    if (res.authorizationUrl) {
      window.location.assign(res.authorizationUrl);
      return;
    }
    setPaystackError(res.error || 'Unable to start Paystack payment.');
    setPaystackBusy(false);
  }

  const renderBlock = (block: ChapterBlock, blockIdx: number, pIndex: number) => {
    if (block.type === 'break') {
      return (
        <div
          key={`break-${blockIdx}`}
          aria-hidden="true"
          className={`my-9 text-center tracking-[0.65em] text-sm ${CANVAS_ACCENT[canvas]}`}
        >
          ◆ ◆ ◆
        </div>
      );
    }

    return (
      <p
        key={`p-${blockIdx}`}
        ref={(el) => {
          paragraphRefs.current[pIndex] = el;
        }}
        data-reader-position={pIndex}
        style={{ fontSize: `${fontSize}px`, lineHeight: 1.88 }}
        className={`mb-6 font-serif ${pIndex === 0 ? 'chapter-dropcap' : ''}`}
      >
        {block.parts
          ? block.parts.map((part, i) => {
              if (part.style === 'bold') {
                return (
                  <strong key={i} className={`font-semibold ${CANVAS_ACCENT[canvas]}`}>
                    {part.text}
                  </strong>
                );
              }
              if (part.style === 'italic') {
                return (
                  <em key={i} className="italic">
                    {part.text}
                  </em>
                );
              }
              return <span key={i}>{part.text}</span>;
            })
          : block.text}
      </p>
    );
  };

  return (
    <div className={`min-h-screen overflow-x-clip transition-colors duration-300 ${CANVAS_STYLES[canvas]}`}>
      {/* Thin top reading progress bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-[3px] bg-black/10 dark:bg-white/10 pointer-events-none">
        <div
          className="h-full bg-li-accent transition-[width] duration-150"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Apple Books style compact top reader bar */}
      <div
        className={`sticky top-0 z-40 backdrop-blur-2xl transition-colors duration-200 ${HEADER_BAR_STYLES[canvas]}`}
      >
        <div className="max-w-[860px] mx-auto px-5 sm:px-8 lg:px-10 h-14 flex items-center justify-between gap-3">
          <Link
            to={`/books/${book.slug}`}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${SOFT_CONTROL_SURFACE[canvas]}`}
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{book.title}</span>
            <span className="sm:hidden">Contents</span>
          </Link>

          <div className="min-w-0 text-center">
            <p className={`text-xs font-medium truncate ${CANVAS_MUTED[canvas]}`}>
              {activeNumber ? `Chapter ${activeNumber}` : 'Reading Room'}
              {activeTitle ? ` · ${activeTitle}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 relative" ref={displayMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowBookmarkBar((prev) => !prev);
                setShowDisplayMenu(false);
              }}
              aria-label="Bookmark this passage"
              aria-expanded={showBookmarkBar}
              className={`h-9 w-9 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                showBookmarkBar ? ACTIVE_CTA_SURFACE[canvas] : SOFT_CONTROL_SURFACE[canvas]
              }`}
            >
              <Bookmark className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowDisplayMenu((prev) => !prev);
                setShowBookmarkBar(false);
              }}
              aria-label="Display settings"
              aria-expanded={showDisplayMenu}
              className={`h-9 px-3.5 rounded-full inline-flex items-center justify-center text-sm font-serif font-semibold transition-colors cursor-pointer ${
                showDisplayMenu ? ACTIVE_CTA_SURFACE[canvas] : SOFT_CONTROL_SURFACE[canvas]
              }`}
            >
              Aa
            </button>

            {/* Apple Books Display & Typography Popover */}
            {showDisplayMenu && (
              <div
                role="dialog"
                aria-label="Reader appearance settings"
                className={`animate-enter absolute right-0 top-12 w-72 rounded-xl p-4 shadow-2xl backdrop-blur-2xl z-50 ${ELEVATED_SURFACE[canvas]}`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className={`text-xs font-medium ${CANVAS_MUTED[canvas]}`}>
                    Display &amp; Layout
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowDisplayMenu(false)}
                    aria-label="Close display settings"
                    className={`w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer ${SOFT_CONTROL_SURFACE[canvas]}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Font Size Stepper */}
                <div className="grid grid-cols-3 items-center gap-2 mb-3">
                  <button
                    type="button"
                    aria-label="Decrease font size"
                    onClick={() => setFontSize((s) => Math.max(14, s - 1))}
                    className={`h-10 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${SOFT_CONTROL_SURFACE[canvas]}`}
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="text-center text-xs font-mono tabular-nums font-medium">
                    {fontSize}px
                  </span>
                  <button
                    type="button"
                    aria-label="Increase font size"
                    onClick={() => setFontSize((s) => Math.min(24, s + 1))}
                    className={`h-10 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${SOFT_CONTROL_SURFACE[canvas]}`}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Scroll vs Pages Segmented Switch */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-black/[0.06] dark:bg-white/[0.07] mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      const pos = getCurrentPosition();
                      setReadingMode('vertical');
                      window.requestAnimationFrame(() => jumpToPosition(pos));
                    }}
                    className={`h-8 rounded-full inline-flex items-center justify-center gap-1.5 text-xs transition-colors cursor-pointer ${
                      readingMode === 'vertical'
                        ? ACTIVE_CTA_SURFACE[canvas]
                        : `${CANVAS_MUTED[canvas]} hover:opacity-80`
                    }`}
                  >
                    <ScrollText className="w-3.5 h-3.5" />
                    <span>Scroll</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const pos = getCurrentPosition();
                      setReadingMode('horizontal');
                      window.requestAnimationFrame(() => jumpToPosition(pos));
                    }}
                    className={`h-8 rounded-full inline-flex items-center justify-center gap-1.5 text-xs transition-colors cursor-pointer ${
                      readingMode === 'horizontal'
                        ? ACTIVE_CTA_SURFACE[canvas]
                        : `${CANVAS_MUTED[canvas]} hover:opacity-80`
                    }`}
                  >
                    <Columns2 className="w-3.5 h-3.5" />
                    <span>Pages</span>
                  </button>
                </div>

                {/* Paper Swatches */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'midnight', label: 'Black', bg: 'bg-black text-[#f5f0e6]' },
                      { id: 'paper', label: 'Paper', bg: 'bg-[#FAF8F5] text-[#1C1917]' },
                      { id: 'sepia', label: 'Sepia', bg: 'bg-[#F2E7D3] text-[#433422]' }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCanvas(opt.id)}
                      className={`h-12 rounded-lg flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-all cursor-pointer ${opt.bg} ${
                        canvas === opt.id
                          ? 'ring-2 ring-offset-2 ring-li-accent dark:ring-offset-[#111111]'
                          : 'opacity-85 hover:opacity-100 ring-1 ring-black/15 dark:ring-white/15'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        {canvas === opt.id && <Check className="w-3 h-3" />}
                        {opt.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-[780px] mx-auto px-6 sm:px-10 lg:px-12 pt-8 pb-24">
        {/* Inline Bookmark Composer Drawer */}
        {showBookmarkBar && (
          <section
            aria-label="Bookmark current passage"
            className={`animate-enter mb-8 p-4 sm:p-5 rounded-xl shadow-lg backdrop-blur-xl ${ELEVATED_SURFACE[canvas]}`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className={`text-xs font-medium ${CANVAS_MUTED[canvas]}`}>
                Save current reading spot
              </span>
              <button
                type="button"
                onClick={() => setShowBookmarkBar(false)}
                aria-label="Close bookmark panel"
                className={`w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer ${SOFT_CONTROL_SURFACE[canvas]}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <input
                type="text"
                maxLength={240}
                value={bookmarkNote}
                onChange={(e) => setBookmarkNote(e.target.value)}
                placeholder="Optional private note for this passage…"
                aria-label="Optional private bookmark note"
                className="flex-1 min-w-0 rounded-lg px-4 py-2.5 text-sm bg-black/[0.04] dark:bg-white/[0.06] placeholder:opacity-60 focus:outline-none focus:ring-2 focus:ring-black/20 dark:focus:ring-white/25"
              />
              <button
                type="button"
                disabled={bookmarkBusy}
                onClick={handleBookmark}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold tracking-[0.04em] transition-all active:scale-95 cursor-pointer whitespace-nowrap disabled:opacity-60 ${ACTIVE_CTA_SURFACE[canvas]}`}
              >
                {bookmarkBusy ? 'Saving…' : 'Save Bookmark'}
              </button>
            </div>
            {bookmarkStatus && (
              <p role="status" className={`mt-2.5 text-xs ${CANVAS_MUTED[canvas]}`}>
                {bookmarkStatus}{' '}
                {!user && (
                  <Link to="/account" className={`underline font-medium ${CANVAS_ACCENT[canvas]}`}>
                    Sign in
                  </Link>
                )}
              </p>
            )}
          </section>
        )}

        {/* Chapter Title Header */}
        <header className="animate-enter text-center py-8 sm:py-12">
          <p className={`text-xs font-medium tracking-[0.18em] uppercase ${CANVAS_ACCENT[canvas]}`}>
            {activeNumber ? `Chapter ${activeNumber}` : 'Reading Room'}
          </p>
          <h1 className="mt-3 font-serif text-4xl sm:text-5xl font-medium leading-[1.12]">
            {loading ? 'Loading chapter…' : activeTitle || 'Chapter Unavailable'}
          </h1>
          <p className={`mt-3 text-xs tracking-[0.08em] ${CANVAS_MUTED[canvas]}`}>
            {book.title} · {book.author}
          </p>
        </header>

        {/* Story Body */}
        {loading ? (
          <div className={`py-20 text-center text-sm ${CANVAS_MUTED[canvas]}`}>
            Preparing pages…
          </div>
        ) : loadError ? (
          <div className={`py-14 px-7 rounded-xl text-center space-y-4 ${ELEVATED_SURFACE[canvas]}`}>
            <p className="font-serif text-2xl leading-relaxed">{loadError}</p>
            {paystackError && (
              <p role="status" className="text-xs text-[#9b3d35] dark:text-[#f0c1b9]">
                {paystackError}
              </p>
            )}
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              {isPremiumLocked && !hasPremiumAccess && (
                <button
                  type="button"
                  disabled={paystackBusy}
                  onClick={() => void handlePaystackUnlockFromReader()}
                  className={`inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60 ${ACTIVE_CTA_SURFACE[canvas]}`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>
                    {paystackBusy
                      ? 'Opening Paystack…'
                      : `Unlock Full Book (${formattedBookPrice})`}
                  </span>
                </button>
              )}
              <Link
                to={`/books/${book.slug}`}
                className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium ${
                  isPremiumLocked && !hasPremiumAccess
                    ? SOFT_CONTROL_SURFACE[canvas]
                    : ACTIVE_CTA_SURFACE[canvas]
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Return to {book.title}
              </Link>
            </div>
          </div>
        ) : readingMode === 'horizontal' ? (
          <div>
            <article
              ref={storyRef}
              onContextMenu={(e) => e.preventDefault()}
              onTouchStart={(e) => {
                touchStartXRef.current = e.changedTouches[0].screenX;
              }}
              onTouchEnd={(e) => {
                const diff = touchStartXRef.current - e.changedTouches[0].screenX;
                if (diff > 50 && safeCurrentPage < pages.length - 1) {
                  setCurrentPage((p) => p + 1);
                  scheduleProgressSave();
                } else if (diff < -50 && safeCurrentPage > 0) {
                  setCurrentPage((p) => p - 1);
                  scheduleProgressSave();
                }
              }}
              className="protected-prose max-w-prose mx-auto min-h-[56vh] py-4"
            >
              {pages[safeCurrentPage].items.map((item, idx) =>
                renderBlock(item.block, idx, item.paragraphIndex)
              )}
            </article>

            {/* Page Turn Controls */}
            <div className="mt-8 pt-6 flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={safeCurrentPage === 0}
                onClick={() => {
                  setCurrentPage((p) => Math.max(0, p - 1));
                  scheduleProgressSave();
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-opacity disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed ${SOFT_CONTROL_SURFACE[canvas]}`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <span className={`text-xs font-mono tabular-nums ${CANVAS_MUTED[canvas]}`}>
                Page {safeCurrentPage + 1} of {pages.length}
              </span>
              <button
                type="button"
                disabled={safeCurrentPage >= pages.length - 1}
                onClick={() => {
                  setCurrentPage((p) => Math.min(pages.length - 1, p + 1));
                  scheduleProgressSave();
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-opacity disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed ${SOFT_CONTROL_SURFACE[canvas]}`}
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <article
            ref={storyRef}
            onContextMenu={(e) => e.preventDefault()}
            className="protected-prose max-w-prose mx-auto"
          >
            {indexedBlocks.map((item, idx) => renderBlock(item.block, idx, item.paragraphIndex))}
          </article>
        )}

        {/* Chapter Footer Navigation */}
        <nav
          aria-label="Chapter navigation"
          className={`mt-16 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 ${ELEVATED_SURFACE[canvas]}`}
        >
          {prevStatic ? (
            <Link
              to={`/read/${book.slug}/${prevStatic.slug}`}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors ${SOFT_CONTROL_SURFACE[canvas]}`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Chapter {prevStatic.chapterNumber}</span>
            </Link>
          ) : (
            <Link
              to={`/books/${book.slug}`}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors ${SOFT_CONTROL_SURFACE[canvas]}`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Book Details</span>
            </Link>
          )}

          <span className={`text-xs ${CANVAS_MUTED[canvas]}`}>
            {activeNumber ? `Chapter ${activeNumber} · ${book.title}` : book.title}
          </span>

          {nextStatic ? (
            <Link
              to={`/read/${book.slug}/${nextStatic.slug}`}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-opacity hover:opacity-90 ${ACTIVE_CTA_SURFACE[canvas]}`}
            >
              <span>Next: Chapter {nextStatic.chapterNumber}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <Link
              to={`/books/${book.slug}`}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors ${SOFT_CONTROL_SURFACE[canvas]}`}
            >
              <span>All Chapters</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
}
