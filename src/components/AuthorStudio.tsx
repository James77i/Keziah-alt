import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Clock,
  ExternalLink,
  Eye,
  Feather,
  FilePlus2,
  GripVertical,
  Lock,
  PenTool,
  Save,
  Sparkles,
  Trash2,
  Unlock
} from 'lucide-react';
import { BOOKS } from '../data/catalog';
import { supabase, type RemoteChapterRow } from '../lib/supabase';
import { formatNairaFromKobo, getBookPriceKobo } from '../lib/payments';
import { ImageWithFallback } from './ImageWithFallback';

export interface StudioRemoteBookRow {
  id: string;
  slug: string;
  title: string;
  publication_status: string;
  price_kobo?: number | null;
}

type PreviewPaper = 'midnight' | 'paper' | 'sepia';

const PAPER_STYLES: Record<PreviewPaper, string> = {
  midnight: 'bg-[#09090b] text-[#f2ede4]',
  paper: 'bg-[#faf9f6] text-[#1f1c18]',
  sepia: 'bg-[#f2e7d3] text-[#433422]'
};

function countWords(text: string): number {
  return text
    .replace(/◆/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function AuthorStudio({
  remoteBooks,
  remoteChapters,
  canManageBooks,
  canManageChapters,
  onBooksChange,
  onChaptersChange,
  onStatusBanner
}: {
  remoteBooks: StudioRemoteBookRow[];
  remoteChapters: RemoteChapterRow[];
  canManageBooks: boolean;
  canManageChapters: boolean;
  onBooksChange: React.Dispatch<React.SetStateAction<StudioRemoteBookRow[]>>;
  onChaptersChange: React.Dispatch<React.SetStateAction<RemoteChapterRow[]>>;
  onStatusBanner: (banner: { text: string; isError: boolean }) => void;
}) {
  const [selectedBookSlug, setSelectedBookSlug] = useState<string>(BOOKS[0].slug);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSlug, setDraftSlug] = useState('');
  const [draftNumber, setDraftNumber] = useState('4');
  const [draftAccess, setDraftAccess] = useState<'free' | 'premium'>('premium');
  const [draftStatus, setDraftStatus] = useState<'published_public' | 'draft'>('published_public');
  const [draftContent, setDraftContent] = useState('');
  const [viewMode, setViewMode] = useState<'write' | 'split' | 'preview'>('split');
  const [previewPaper, setPreviewPaper] = useState<PreviewPaper>('sepia');
  const [saving, setSaving] = useState(false);
  const [busyBook, setBusyBook] = useState(false);
  const [busyPrice, setBusyPrice] = useState(false);
  const [priceDraft, setPriceDraft] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [dragChapterIdx, setDragChapterIdx] = useState<number | null>(null);
  const [dropChapterIdx, setDropChapterIdx] = useState<number | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  const activeBook = BOOKS.find((b) => b.slug === selectedBookSlug) || BOOKS[0];
  const remoteBook = remoteBooks.find((r) => r.slug === activeBook.slug);

  const bookRemoteChapters = useMemo(() => {
    if (!remoteBook) return [];
    return remoteChapters
      .filter((ch) => ch.book_id === remoteBook.id)
      .sort((a, b) => a.chapter_number - b.chapter_number);
  }, [remoteBook, remoteChapters]);

  const activePriceKobo = getBookPriceKobo(
    activeBook.slug,
    typeof remoteBook?.price_kobo === 'number'
      ? { [activeBook.slug]: remoteBook.price_kobo }
      : undefined
  );

  const wordCount = useMemo(() => countWords(draftContent), [draftContent]);
  const readingMinutes = Math.max(1, Math.round(wordCount / 220));
  const previewParagraphs = useMemo(
    () =>
      draftContent
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean),
    [draftContent]
  );

  function startNewChapter(bookSlug: string = activeBook.slug) {
    const rBook = remoteBooks.find((r) => r.slug === bookSlug);
    const catBook = BOOKS.find((b) => b.slug === bookSlug) || BOOKS[0];
    const existingRemoteNums = rBook
      ? remoteChapters
          .filter((ch) => ch.book_id === rBook.id)
          .map((ch) => ch.chapter_number)
      : [];
    const maxNum = Math.max(catBook.chapters.length, ...existingRemoteNums, 0);
    setEditingChapterId(null);
    setDraftNumber(String(maxNum + 1));
    setDraftSlug(`chapter-${maxNum + 1}`);
    setDraftTitle('');
    setDraftAccess(maxNum + 1 >= 4 ? 'premium' : 'free');
    setDraftStatus('published_public');
    setDraftContent('');
  }

  function handleSelectBook(slug: string) {
    setSelectedBookSlug(slug);
    startNewChapter(slug);
    setConfirmDeleteId(null);
  }

  function loadChapterForEdit(ch: RemoteChapterRow) {
    setEditingChapterId(ch.id);
    setDraftNumber(String(ch.chapter_number));
    setDraftSlug(ch.slug);
    setDraftTitle(ch.title);
    setDraftAccess(ch.access_level === 'free' ? 'free' : 'premium');
    setDraftStatus(ch.publication_status === 'draft' ? 'draft' : 'published_public');
    setDraftContent(ch.content || '');
    setConfirmDeleteId(null);
  }

  function insertSnippet(snippet: string) {
    const el = editorRef.current;
    if (!el) {
      setDraftContent((prev) => `${prev}${prev ? '\n\n' : ''}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? draftContent.length;
    const end = el.selectionEnd ?? draftContent.length;
    const next = draftContent.slice(0, start) + snippet + draftContent.slice(end);
    setDraftContent(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  }

  function handleCleanSpacing() {
    const cleaned = draftContent
      .split(/\r?\n/)
      .map((line) => line.trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    setDraftContent(cleaned);
  }

  async function handleSyncOrToggleBook() {
    if (!canManageBooks) return;
    setBusyBook(true);

    if (!remoteBook) {
      const { data, error } = await supabase
        .from('books')
        .insert({
          slug: activeBook.slug,
          title: activeBook.title,
          publication_status: 'published'
        })
        .select('id, slug, title, publication_status')
        .single();

      if (error) {
        onStatusBanner({ text: error.message, isError: true });
      } else if (data) {
        onBooksChange((prev) => [...prev, data as StudioRemoteBookRow]);
        onStatusBanner({
          text: `Synced "${activeBook.title}" to Supabase. You can now save chapters directly.`,
          isError: false
        });
      }
    } else {
      const nextStatus = remoteBook.publication_status === 'published' ? 'draft' : 'published';
      const { error } = await supabase
        .from('books')
        .update({ publication_status: nextStatus })
        .eq('id', remoteBook.id);

      if (error) {
        onStatusBanner({ text: error.message, isError: true });
      } else {
        onBooksChange((prev) =>
          prev.map((row) =>
            row.id === remoteBook.id ? { ...row, publication_status: nextStatus } : row
          )
        );
        onStatusBanner({
          text: `"${activeBook.title}" is now marked ${nextStatus}.`,
          isError: false
        });
      }
    }
    setBusyBook(false);
  }

  async function handleSaveBookPrice() {
    if (!canManageBooks) return;
    const rawStr = priceDraft[activeBook.slug] ?? String(Math.round(activePriceKobo / 100));
    const naira = Number(rawStr.trim());
    if (!Number.isFinite(naira) || naira < 100 || naira > 1000000) {
      onStatusBanner({
        text: 'Enter a valid Naira price between ₦100 and ₦1,000,000.',
        isError: true
      });
      return;
    }
    const priceKobo = Math.round(naira * 100);
    setBusyPrice(true);

    if (!remoteBook) {
      const { data, error } = await supabase
        .from('books')
        .insert({
          slug: activeBook.slug,
          title: activeBook.title,
          publication_status: 'published',
          price_kobo: priceKobo
        })
        .select('id, slug, title, publication_status, price_kobo')
        .single();
      if (error) {
        onStatusBanner({ text: error.message, isError: true });
      } else if (data) {
        onBooksChange((prev) => [...prev, data as StudioRemoteBookRow]);
        onStatusBanner({
          text: `Set "${activeBook.title}" price to ${formatNairaFromKobo(priceKobo)}.`,
          isError: false
        });
      }
    } else {
      const { error } = await supabase
        .from('books')
        .update({ price_kobo: priceKobo })
        .eq('id', remoteBook.id);
      if (error) {
        onStatusBanner({ text: error.message, isError: true });
      } else {
        onBooksChange((prev) =>
          prev.map((row) =>
            row.id === remoteBook.id ? { ...row, price_kobo: priceKobo } : row
          )
        );
        onStatusBanner({
          text: `Updated "${activeBook.title}" price to ${formatNairaFromKobo(priceKobo)}.`,
          isError: false
        });
      }
    }
    setBusyPrice(false);
  }

  async function handleSaveChapter() {
    if (!canManageChapters) return;
    if (!remoteBook) {
      onStatusBanner({
        text: `Sync "${activeBook.title}" to the database first before saving chapters.`,
        isError: true
      });
      return;
    }

    const parsedNum = Number(draftNumber);
    if (!Number.isInteger(parsedNum) || parsedNum < 1 || parsedNum > 500) {
      onStatusBanner({
        text: 'Chapter number must be a whole number between 1 and 500.',
        isError: true
      });
      return;
    }

    const cleanTitle = draftTitle.trim().slice(0, 160);
    const cleanSlug = (draftSlug.trim() || `chapter-${parsedNum}`)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 100);
    const cleanContent = draftContent.trim();

    if (!cleanTitle || !cleanSlug || !cleanContent) {
      onStatusBanner({
        text: 'Provide a chapter title, URL slug, and manuscript prose before saving.',
        isError: true
      });
      return;
    }

    setSaving(true);
    if (editingChapterId) {
      const { data, error } = await supabase
        .from('chapters')
        .update({
          chapter_number: parsedNum,
          slug: cleanSlug,
          title: cleanTitle,
          content: cleanContent,
          access_level: draftAccess,
          publication_status: draftStatus
        })
        .eq('id', editingChapterId)
        .select('id, chapter_number, slug, title, content, access_level, publication_status, book_id')
        .single();

      if (error) {
        onStatusBanner({ text: error.message, isError: true });
      } else if (data) {
        onChaptersChange((prev) =>
          prev
            .map((c) => (c.id === editingChapterId ? (data as RemoteChapterRow) : c))
            .sort((a, b) => a.chapter_number - b.chapter_number)
        );
        onStatusBanner({
          text: `Updated Chapter ${parsedNum}: "${cleanTitle}".`,
          isError: false
        });
      }
    } else {
      const { data, error } = await supabase
        .from('chapters')
        .insert({
          book_id: remoteBook.id,
          chapter_number: parsedNum,
          slug: cleanSlug,
          title: cleanTitle,
          content: cleanContent,
          access_level: draftAccess,
          publication_status: draftStatus
        })
        .select('id, chapter_number, slug, title, content, access_level, publication_status, book_id')
        .single();

      if (error) {
        onStatusBanner({ text: error.message, isError: true });
      } else if (data) {
        const created = data as RemoteChapterRow;
        onChaptersChange((prev) =>
          [...prev, created].sort((a, b) => a.chapter_number - b.chapter_number)
        );
        setEditingChapterId(created.id);
        onStatusBanner({
          text: `Published Chapter ${parsedNum}: "${cleanTitle}" inside ${activeBook.title}.`,
          isError: false
        });
      }
    }
    setSaving(false);
  }

  async function handleReorderRemoteChapters(fromIdx: number, toIdx: number) {
    if (!canManageChapters || fromIdx === toIdx || !remoteBook) return;
    if (toIdx < 0 || toIdx >= bookRemoteChapters.length) return;

    const reordered = [...bookRemoteChapters];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    const baseOffset = activeBook.usesRemoteChapters ? 1 : activeBook.chapters.length + 1;
    const updates = reordered.map((ch, idx) => ({
      ...ch,
      chapter_number: baseOffset + idx
    }));

    // Optimistic UI update
    onChaptersChange((prev) =>
      prev
        .map((ch) => updates.find((u) => u.id === ch.id) || ch)
        .sort((a, b) => a.chapter_number - b.chapter_number)
    );

    const results = await Promise.all(
      updates.map((u) =>
        supabase
          .from('chapters')
          .update({ chapter_number: u.chapter_number })
          .eq('id', u.id)
      )
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      onStatusBanner({ text: failed.error.message, isError: true });
    } else {
      onStatusBanner({
        text: `Reordered chapters for "${activeBook.title}".`,
        isError: false
      });
    }
  }

  async function handleDeleteChapter(id: string) {
    if (!canManageChapters) return;
    const { error } = await supabase.from('chapters').delete().eq('id', id);
    if (error) {
      onStatusBanner({ text: error.message, isError: true });
    } else {
      onChaptersChange((prev) => prev.filter((c) => c.id !== id));
      if (editingChapterId === id) {
        startNewChapter();
      }
      setConfirmDeleteId(null);
      onStatusBanner({ text: 'Chapter removed from book.', isError: false });
    }
  }

  return (
    <div className="animate-enter-2 space-y-4">
      {/* Book Shelf Selector */}
      <section className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.18em] uppercase text-li-accent-strong">
              <Feather className="w-3.5 h-3.5" />
              <span>Book Author Studio</span>
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
              Select a Manuscript
            </h2>
          </div>
          <Link
            to="/author"
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] self-start sm:self-auto"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Author Spotlight Page</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {BOOKS.map((book) => {
            const selected = book.slug === activeBook.slug;
            const rBook = remoteBooks.find((r) => r.slug === book.slug);
            const liveCount = rBook
              ? remoteChapters.filter((c) => c.book_id === rBook.id).length
              : 0;
            const pKobo = getBookPriceKobo(
              book.slug,
              typeof rBook?.price_kobo === 'number'
                ? { [book.slug]: rBook.price_kobo }
                : undefined
            );

            return (
              <button
                key={book.slug}
                type="button"
                onClick={() => handleSelectBook(book.slug)}
                className={`text-left rounded-xl p-4 flex items-center gap-4 transition-all cursor-pointer ${
                  selected
                    ? 'bg-li-accent/14 ring-2 ring-li-accent/65 shadow-sm'
                    : 'bg-black/[0.03] dark:bg-white/[0.05] hover:bg-black/[0.06] dark:hover:bg-white/[0.09]'
                }`}
              >
                <div className="w-14 shrink-0 rounded-md overflow-hidden shadow-md">
                  <ImageWithFallback
                    src={book.cover}
                    alt={`${book.title} cover`}
                    className="w-full aspect-[2/3] object-cover"
                    containerClassName="aspect-[2/3]"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium text-li-accent-strong">
                    {rBook ? rBook.publication_status : 'Not synced'} ·{' '}
                    {formatNairaFromKobo(pKobo)}
                  </p>
                  <p className="mt-0.5 font-serif text-xl font-medium text-[#111111] dark:text-white truncate">
                    {book.title}
                  </p>
                  <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/55">
                    {book.chapters.length + liveCount} total chapters
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Book Controls Bar */}
        <div className="pt-2 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#5c564e] dark:text-white/65">
            <span className="font-serif text-lg font-medium text-[#111111] dark:text-white">
              {activeBook.title}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeBook.genres.join(' · ')}</span>
            <span aria-hidden="true">·</span>
            <Link to={`/books/${activeBook.slug}`} className="text-li-accent-strong hover:underline">
              View live book page →
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManageBooks && (
              <>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.045] dark:bg-white/[0.07] px-3 py-1">
                  <span className="text-[11px] font-medium text-[#6f6a62] dark:text-white/60">₦</span>
                  <input
                    type="number"
                    min={100}
                    max={1000000}
                    value={
                      priceDraft[activeBook.slug] ?? String(Math.round(activePriceKobo / 100))
                    }
                    onChange={(e) =>
                      setPriceDraft((prev) => ({ ...prev, [activeBook.slug]: e.target.value }))
                    }
                    aria-label={`Price in Naira for ${activeBook.title}`}
                    className="w-20 bg-transparent text-xs font-mono tabular-nums text-[#111111] dark:text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busyPrice}
                    onClick={() => void handleSaveBookPrice()}
                    className="rounded-full px-2.5 py-1 text-[11px] font-semibold bg-li-accent/18 text-li-accent-strong hover:bg-li-accent/28 cursor-pointer disabled:opacity-60"
                  >
                    {busyPrice ? 'Saving…' : 'Set Price'}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={busyBook}
                  onClick={() => void handleSyncOrToggleBook()}
                  className="rounded-full px-4 py-2 text-xs font-semibold bg-black/[0.06] dark:bg-white/[0.09] text-[#111111] dark:text-white hover:bg-black/[0.1] dark:hover:bg-white/[0.15] cursor-pointer disabled:opacity-60"
                >
                  {!remoteBook
                    ? 'Sync Book to DB'
                    : remoteBook.publication_status === 'published'
                      ? 'Move Book to Draft'
                      : 'Publish Book'}
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Main Studio Split: Chapter Outline Rail + Manuscript Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Chapter Outline Rail */}
        <aside className="xl:col-span-4 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-5 space-y-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                Chapter Outline
              </h3>
              <p className="text-[11px] text-[#6f6a62] dark:text-white/55">
                Drag database chapters to reorder reading sequence.
              </p>
            </div>
            {canManageChapters && (
              <button
                type="button"
                onClick={() => startNewChapter()}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer shrink-0"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            )}
          </div>

          {activeBook.chapters.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold tracking-[0.16em] uppercase text-[#8e887f] dark:text-white/45">
                Starter Preview Chapters
              </p>
              {activeBook.chapters.map((ch) => (
                <div
                  key={ch.slug}
                  className="rounded-lg bg-black/[0.025] dark:bg-white/[0.035] px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#44403c] dark:text-white/80 truncate">
                      {ch.chapterNumber}. {ch.title}
                    </p>
                    <p className="text-[11px] text-[#8e887f] dark:text-white/45">
                      Free Preview · {ch.readingMinutes} min read
                    </p>
                  </div>
                  <Link
                    to={`/read/${activeBook.slug}/${ch.slug}`}
                    className="text-[11px] font-medium text-li-accent-strong hover:underline shrink-0"
                  >
                    Read
                  </Link>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <p className="text-[10px] font-semibold tracking-[0.16em] uppercase text-li-accent-strong">
              Live Studio Chapters ({bookRemoteChapters.length})
            </p>
            {bookRemoteChapters.length === 0 ? (
              <p className="rounded-lg bg-black/[0.025] dark:bg-white/[0.035] p-4 text-xs text-[#6f6a62] dark:text-white/55">
                {remoteBook
                  ? 'No extra database chapters yet. Write Chapter 4 or a new preview chapter on the right.'
                  : `Click "Sync Book to DB" above to unlock chapter publishing for ${activeBook.title}.`}
              </p>
            ) : (
              bookRemoteChapters.map((ch, idx) => {
                const isEditing = editingChapterId === ch.id;
                return (
                  <div key={ch.id}>
                    {dropChapterIdx === idx && (
                      <div className="h-1 rounded-full bg-li-accent mb-1.5" />
                    )}
                    <div
                      draggable={canManageChapters}
                      onDragStart={() => setDragChapterIdx(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropChapterIdx(idx);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragChapterIdx !== null) {
                          void handleReorderRemoteChapters(dragChapterIdx, idx);
                        }
                        setDragChapterIdx(null);
                        setDropChapterIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragChapterIdx(null);
                        setDropChapterIdx(null);
                      }}
                      onClick={() => loadChapterForEdit(ch)}
                      className={`rounded-xl p-3 cursor-pointer transition-all ${
                        isEditing
                          ? 'bg-li-accent/16 ring-2 ring-li-accent/65'
                          : 'bg-black/[0.035] dark:bg-white/[0.05] hover:bg-black/[0.06] dark:hover:bg-white/[0.09]'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <GripVertical className="w-4 h-4 mt-0.5 text-[#8e887f] dark:text-white/40 cursor-grab shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-medium text-li-accent-strong">
                            Ch. {ch.chapter_number} ·{' '}
                            {ch.access_level === 'premium' ? 'Premium' : 'Free'} ·{' '}
                            {ch.publication_status === 'published_public' ? 'Live' : 'Draft'}
                          </p>
                          <p className="text-sm font-serif font-medium text-[#111111] dark:text-white truncate">
                            {ch.title}
                          </p>
                        </div>
                      </div>
                      <div
                        className="mt-2 flex items-center justify-end gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={!canManageChapters || idx === 0}
                          onClick={() => void handleReorderRemoteChapters(idx, idx - 1)}
                          aria-label="Move chapter up"
                          className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[#5c564e] dark:text-white/65 hover:bg-black/[0.08] dark:hover:bg-white/[0.12] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={!canManageChapters || idx === bookRemoteChapters.length - 1}
                          onClick={() => void handleReorderRemoteChapters(idx, idx + 1)}
                          aria-label="Move chapter down"
                          className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[#5c564e] dark:text-white/65 hover:bg-black/[0.08] dark:hover:bg-white/[0.12] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        {confirmDeleteId === ch.id ? (
                          <button
                            type="button"
                            onClick={() => void handleDeleteChapter(ch.id)}
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-red-600 text-white cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canManageChapters}
                            onClick={() => setConfirmDeleteId(ch.id)}
                            aria-label={`Delete ${ch.title}`}
                            className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/12 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Manuscript Writer + Reading Room Live Preview */}
        <section className="xl:col-span-8 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-5 sm:p-6 space-y-4 min-w-0">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
                {(
                  [
                    { id: 'write', label: 'Write', icon: PenTool },
                    { id: 'split', label: 'Split View', icon: BookOpen },
                    { id: 'preview', label: 'Preview', icon: Eye }
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setViewMode(mode.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer transition-all ${
                        viewMode === mode.id
                          ? 'bg-li-accent text-li-accent-fg shadow-xs'
                          : 'text-[#6f6a62] dark:text-white/65'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#6f6a62] dark:text-white/55">
                <span>{wordCount.toLocaleString()} words</span>
                <span aria-hidden="true">·</span>
                <Clock className="w-3 h-3" />
                <span>{readingMinutes} min read</span>
              </span>
            </div>

            <button
              type="button"
              disabled={!canManageChapters || saving}
              onClick={() => void handleSaveChapter()}
              className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? 'Saving…'
                  : editingChapterId
                    ? 'Update Chapter'
                    : 'Save & Publish Chapter'}
              </span>
            </button>
          </div>

          {/* Chapter Metadata Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                Chapter Title
              </label>
              <input
                type="text"
                disabled={!canManageChapters}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="e.g. Shadows Along the Harbor"
                className="w-full rounded-lg px-3.5 py-2.5 text-sm font-serif bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                Chapter #
              </label>
              <input
                type="number"
                min={1}
                disabled={!canManageChapters}
                value={draftNumber}
                onChange={(e) => setDraftNumber(e.target.value)}
                className="w-full rounded-lg px-3 py-2.5 text-sm font-mono tabular-nums bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-medium text-[#5c564e] dark:text-white/70 mb-1">
                URL Slug
              </label>
              <input
                type="text"
                disabled={!canManageChapters}
                value={draftSlug}
                onChange={(e) => setDraftSlug(e.target.value)}
                placeholder={`chapter-${draftNumber || '4'}`}
                className="w-full rounded-lg px-3 py-2.5 text-xs font-mono bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!canManageChapters}
                onClick={() =>
                  setDraftAccess((prev) => (prev === 'premium' ? 'free' : 'premium'))
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  draftAccess === 'premium'
                    ? 'bg-li-accent/18 text-li-accent-strong'
                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white'
                }`}
              >
                {draftAccess === 'premium' ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
                <span>
                  {draftAccess === 'premium' ? 'Premium (Paystack)' : 'Free Reader Preview'}
                </span>
              </button>

              <button
                type="button"
                disabled={!canManageChapters}
                onClick={() =>
                  setDraftStatus((prev) =>
                    prev === 'published_public' ? 'draft' : 'published_public'
                  )
                }
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  draftStatus === 'published_public'
                    ? 'bg-li-accent text-li-accent-fg font-semibold'
                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#6f6a62] dark:text-white/70'
                }`}
              >
                {draftStatus === 'published_public' ? 'Published Live' : 'Saved as Draft'}
              </button>
            </div>

            {canManageChapters && viewMode !== 'preview' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => insertSnippet('\n\n◆ ◆ ◆\n\n')}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium bg-black/[0.045] dark:bg-white/[0.07] text-[#5c564e] dark:text-white/75 hover:bg-black/[0.09] cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-li-accent-strong" />
                  <span>Scene Break</span>
                </button>
                <button
                  type="button"
                  onClick={handleCleanSpacing}
                  className="rounded-full px-3 py-1 text-[11px] font-medium bg-black/[0.045] dark:bg-white/[0.07] text-[#5c564e] dark:text-white/75 hover:bg-black/[0.09] cursor-pointer"
                >
                  Clean Spacing
                </button>
              </div>
            )}
          </div>

          {/* Editor / Preview Area */}
          <div
            className={`grid gap-4 ${
              viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {viewMode !== 'preview' && (
              <div className="flex flex-col">
                <textarea
                  ref={editorRef}
                  disabled={!canManageChapters}
                  rows={16}
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  placeholder="Begin writing your chapter here…&#10;&#10;Press Enter twice to start a new paragraph. Use Scene Break for ◆ ◆ ◆ dividers."
                  className="w-full min-h-[380px] rounded-xl px-5 py-5 font-serif text-[17px] leading-[1.9] bg-black/[0.03] dark:bg-black/45 text-[#111111] dark:text-[#f2ede4] placeholder:text-[#8e887f] dark:placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-li-accent/35 resize-y"
                />
              </div>
            )}

            {viewMode !== 'write' && (
              <div
                className={`rounded-xl p-6 sm:p-8 min-h-[380px] max-h-[540px] overflow-y-auto shadow-inner transition-colors ${PAPER_STYLES[previewPaper]}`}
              >
                <div className="flex items-center justify-between gap-2 pb-5 mb-5">
                  <span className="text-[10px] font-semibold tracking-[0.2em] uppercase opacity-60">
                    Reading Room Preview · Ch. {draftNumber || '—'}
                  </span>
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-black/10 dark:bg-white/10">
                    {(['midnight', 'paper', 'sepia'] as const).map((paper) => (
                      <button
                        key={paper}
                        type="button"
                        onClick={() => setPreviewPaper(paper)}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] capitalize cursor-pointer ${
                          previewPaper === paper
                            ? 'bg-li-accent text-li-accent-fg font-semibold'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                      >
                        {paper === 'midnight' ? 'Black' : paper}
                      </button>
                    ))}
                  </div>
                </div>

                <h4 className="font-serif text-3xl font-medium leading-tight">
                  {draftTitle.trim() || 'Untitled Chapter'}
                </h4>
                <p className="mt-1 text-xs opacity-60">
                  {activeBook.title} · {readingMinutes} min read
                </p>

                <div className="mt-7 space-y-5 font-serif text-[17px] leading-[1.9]">
                  {previewParagraphs.length === 0 ? (
                    <p className="italic opacity-50">
                      Your formatted serif prose and drop cap will appear here as you type.
                    </p>
                  ) : (
                    previewParagraphs.map((para, idx) =>
                      para === '◆ ◆ ◆' ? (
                        <p key={idx} className="text-center tracking-[0.5em] text-xs opacity-60 py-2">
                          ◆ ◆ ◆
                        </p>
                      ) : (
                        <p
                          key={idx}
                          className={
                            idx === 0
                              ? 'first-letter:float-left first-letter:text-5xl first-letter:leading-[0.82] first-letter:pr-2.5 first-letter:font-serif'
                              : ''
                          }
                        >
                          {para}
                        </p>
                      )
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
