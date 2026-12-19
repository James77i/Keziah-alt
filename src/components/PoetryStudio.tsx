import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  Feather,
  Plus,
  Save,
  Trash2
} from 'lucide-react';
import {
  POETRY_SQL_SETUP,
  deletePoem,
  fetchPoems,
  reorderPoems,
  savePoem,
  slugifyPoemId,
  type ManagedPoem
} from '../lib/poetry';

type PreviewPaper = 'midnight' | 'paper' | 'sepia';

const PREVIEW_PAPER_CLASS: Record<PreviewPaper, string> = {
  midnight: 'bg-[#0b0b0c] text-[#f5f3ef]',
  paper: 'bg-[#fcfbf8] text-[#111111]',
  sepia: 'bg-[#f2e7d3] text-[#433422]'
};

interface PoetryStudioProps {
  onStatusBanner: (banner: { text: string; isError: boolean }) => void;
}

export function PoetryStudio({ onStatusBanner }: PoetryStudioProps) {
  const [poems, setPoems] = useState<ManagedPoem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isNewDraft, setIsNewDraft] = useState(false);
  const [loading, setLoading] = useState(true);
  const [needsSql, setNeedsSql] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewPaper, setPreviewPaper] = useState<PreviewPaper>('paper');

  // Editor fields
  const [draftNumber, setDraftNumber] = useState('04');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftByline, setDraftByline] = useState('M.L.');
  const [draftLines, setDraftLines] = useState('');
  const [draftPublished, setDraftPublished] = useState(true);

  const hydrateDraftFromPoem = useCallback((poem: ManagedPoem) => {
    setIsNewDraft(false);
    setSelectedId(poem.id);
    setDraftNumber(poem.number);
    setDraftTitle(poem.title);
    setDraftByline(poem.byline);
    setDraftLines(poem.lines);
    setDraftPublished(poem.is_published !== false);
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    const res = await fetchPoems({ includeDrafts: true });
    setPoems(res.poems);
    setNeedsSql(res.needsSql);
    if (res.poems.length > 0 && !selectedId && !isNewDraft) {
      hydrateDraftFromPoem(res.poems[0]);
    }
    setLoading(false);
  }, [hydrateDraftFromPoem, isNewDraft, selectedId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadList();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadList]);

  function startNewPoem() {
    setIsNewDraft(true);
    setSelectedId(null);
    setDraftNumber(String(poems.length + 1).padStart(2, '0'));
    setDraftTitle('');
    setDraftByline('M.L.');
    setDraftLines('');
    setDraftPublished(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = draftTitle.trim();
    const cleanLines = draftLines.trim();
    if (!cleanTitle || !cleanLines) {
      onStatusBanner({ text: 'Please enter both a poem title and verse lines.', isError: true });
      return;
    }

    setSaving(true);
    const existing = selectedId ? poems.find((p) => p.id === selectedId) : undefined;
    const targetId = isNewDraft || !existing ? slugifyPoemId(`${cleanTitle}-${Date.now().toString(36).slice(-4)}`) : existing.id;
    const nextPoem: ManagedPoem = {
      id: targetId,
      number: draftNumber.trim() || String(poems.length + 1).padStart(2, '0'),
      title: cleanTitle,
      byline: draftByline.trim() || 'M.L.',
      lines: cleanLines,
      sort_order: existing ? existing.sort_order : poems.length,
      is_published: draftPublished
    };

    const res = await savePoem(nextPoem);
    setSaving(false);

    if (!res.ok) {
      onStatusBanner({ text: res.error || 'Could not save poem.', isError: true });
      return;
    }

    setPoems((prev) => {
      const exists = prev.some((p) => p.id === nextPoem.id);
      const updated = exists
        ? prev.map((p) => (p.id === nextPoem.id ? nextPoem : p))
        : [...prev, nextPoem];
      return updated.sort((a, b) => a.sort_order - b.sort_order);
    });
    hydrateDraftFromPoem(nextPoem);

    if (res.source === 'local') {
      setNeedsSql(true);
      onStatusBanner({
        text: `Saved "${nextPoem.title}" locally. Run the Poetry SQL in Supabase SQL Editor to sync for all readers.`,
        isError: false
      });
    } else {
      onStatusBanner({
        text: `"${nextPoem.title}" published to The Poetry Room.`,
        isError: false
      });
    }
  }

  async function handleDelete(poem: ManagedPoem) {
    const res = await deletePoem(poem.id);
    const remaining = poems.filter((p) => p.id !== poem.id);
    setPoems(remaining);
    if (selectedId === poem.id) {
      if (remaining[0]) {
        hydrateDraftFromPoem(remaining[0]);
      } else {
        startNewPoem();
      }
    }
    onStatusBanner({
      text:
        res.source === 'supabase'
          ? `Deleted "${poem.title}" from The Poetry Room.`
          : `Removed "${poem.title}" locally.`,
      isError: false
    });
  }

  async function handleMove(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= poems.length) return;
    const copy = [...poems];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    const reindexed = copy.map((p, idx) => ({ ...p, sort_order: idx }));
    setPoems(reindexed);
    await reorderPoems(reindexed);
    onStatusBanner({ text: 'Updated poem reading order.', isError: false });
  }

  const lineCount = useMemo(
    () => (draftLines.trim() ? draftLines.split('\n').filter((l) => l.trim().length > 0).length : 0),
    [draftLines]
  );
  const wordCount = useMemo(
    () => (draftLines.trim() ? draftLines.trim().split(/\s+/).length : 0),
    [draftLines]
  );

  return (
    <div className="animate-enter-2 space-y-4">
      {needsSql && (
        <div className="rounded-xl bg-li-accent/12 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs leading-relaxed text-[#44403c] dark:text-white/80">
            Changes save immediately in this browser preview. Run the updated SQL script in{' '}
            <span className="font-semibold">Supabase Dashboard → SQL Editor</span> to create the{' '}
            <span className="font-mono">poems</span> table for all visitors.
          </p>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(POETRY_SQL_SETUP);
              setSqlCopied(true);
              window.setTimeout(() => setSqlCopied(false), 2500);
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg shrink-0 cursor-pointer"
          >
            {sqlCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{sqlCopied ? 'Copied Poetry SQL' : 'Copy Poetry SQL'}</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Poem Library & Order */}
        <aside className="lg:col-span-4 rounded-xl bg-li-surface shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                Poetry Collection
              </h2>
              <p className="text-xs text-[#6f6a62] dark:text-white/55 tabular-nums">
                {poems.length} {poems.length === 1 ? 'poem' : 'poems'}
              </p>
            </div>
            <button
              type="button"
              onClick={startNewPoem}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Poem</span>
            </button>
          </div>

          {loading ? (
            <p className="text-xs text-[#6f6a62] dark:text-white/55 py-6 text-center">
              Loading poems…
            </p>
          ) : (
            <div className="space-y-2">
              {poems.map((poem, index) => {
                const active = !isNewDraft && selectedId === poem.id;
                return (
                  <div
                    key={poem.id}
                    className={`rounded-lg p-3 transition-all flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-li-accent/16 ring-1 ring-inset ring-li-accent/40'
                        : 'bg-black/[0.03] dark:bg-white/[0.045] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => hydrateDraftFromPoem(poem)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="text-[11px] font-mono text-li-accent-strong">
                        {poem.number} · {poem.is_published === false ? 'Draft' : 'Published'}
                      </p>
                      <p className="text-sm font-medium text-[#111111] dark:text-white truncate">
                        {poem.title}
                      </p>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => void handleMove(index, -1)}
                        aria-label={`Move ${poem.title} up`}
                        className="p-1.5 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.1] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={index === poems.length - 1}
                        onClick={() => void handleMove(index, 1)}
                        aria-label={`Move ${poem.title} down`}
                        className="p-1.5 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.1] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(poem)}
                        aria-label={`Delete ${poem.title}`}
                        className="p-1.5 rounded-full text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right: Editor & Live Reading Room Preview */}
        <section className="lg:col-span-8 space-y-4">
          <form onSubmit={handleSave} className="rounded-xl bg-li-surface shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-li-accent-strong">
                <Feather className="w-4 h-4" />
                <span>{isNewDraft ? 'Upload New Poem' : 'Edit Selected Poem'}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDraftPublished((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    draftPublished
                      ? 'bg-li-accent/18 text-li-accent-strong'
                      : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#6f6a62] dark:text-white/65'
                  }`}
                >
                  {draftPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{draftPublished ? 'Published' : 'Draft'}</span>
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving…' : isNewDraft ? 'Upload Poem' : 'Save Changes'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <label className="sm:col-span-2 block">
                <span className="text-[11px] font-medium text-[#6f6a62] dark:text-white/60">No.</span>
                <input
                  type="text"
                  maxLength={10}
                  value={draftNumber}
                  onChange={(e) => setDraftNumber(e.target.value)}
                  placeholder="04"
                  className="mt-1 w-full rounded-lg px-3 py-2 text-xs font-mono bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                />
              </label>
              <label className="sm:col-span-6 block">
                <span className="text-[11px] font-medium text-[#6f6a62] dark:text-white/60">
                  Poem Title
                </span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Echoes Between Raindrops"
                  className="mt-1 w-full rounded-lg px-3.5 py-2 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                />
              </label>
              <label className="sm:col-span-4 block">
                <span className="text-[11px] font-medium text-[#6f6a62] dark:text-white/60">
                  Byline / Collection
                </span>
                <input
                  type="text"
                  maxLength={100}
                  value={draftByline}
                  onChange={(e) => setDraftByline(e.target.value)}
                  placeholder="M.L."
                  className="mt-1 w-full rounded-lg px-3.5 py-2 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                />
              </label>
            </div>

            <label className="block">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#6f6a62] dark:text-white/60">
                  Verse &amp; Stanzas
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[#6f6a62] dark:text-white/50">
                  {lineCount} lines · {wordCount} words
                </span>
              </div>
              <textarea
                required
                rows={10}
                value={draftLines}
                onChange={(e) => setDraftLines(e.target.value)}
                placeholder={'Write your poem here.\nSeparate stanzas with a blank line…'}
                className="mt-1.5 w-full rounded-xl p-4 font-serif text-lg leading-relaxed bg-black/[0.035] dark:bg-white/[0.06] text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-li-accent/40 resize-y"
              />
            </label>
          </form>

          {/* Live Reading Room Preview */}
          <div className="rounded-xl bg-li-surface shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#6f6a62] dark:text-white/60">
                Live Poetry Room Preview
              </span>
              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
                {(['midnight', 'paper', 'sepia'] as const).map((paper) => (
                  <button
                    key={paper}
                    type="button"
                    onClick={() => setPreviewPaper(paper)}
                    className={`rounded-full px-3 py-1 text-[11px] capitalize cursor-pointer ${
                      previewPaper === paper
                        ? 'bg-li-accent text-li-accent-fg font-semibold'
                        : 'text-[#6f6a62] dark:text-white/65'
                    }`}
                  >
                    {paper === 'midnight' ? 'Black' : paper}
                  </button>
                ))}
              </div>
            </div>

            <article className={`rounded-xl p-6 sm:p-8 transition-colors ${PREVIEW_PAPER_CLASS[previewPaper]}`}>
              <p className="text-[11px] font-mono tracking-[0.14em] uppercase opacity-65">
                {draftNumber || '01'} · {draftByline || 'M.L.'}
              </p>
              <h3 className="mt-2 font-serif text-3xl font-medium leading-tight">
                {draftTitle || 'Untitled Poem'}
              </h3>
              <div className="w-10 h-px my-5 bg-li-accent/50" />
              <p className="font-serif text-lg leading-[1.85] whitespace-pre-line max-w-prose">
                {draftLines || 'Your stanzas will appear here exactly as readers see them.'}
              </p>
            </article>
          </div>
        </section>
      </div>
    </div>
  );
}
