import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import {
  POETRY_UPDATED_EVENT,
  fetchPoems,
  getCachedPoems,
  type ManagedPoem
} from '../lib/poetry';

type PoetryCanvas = 'midnight' | 'paper' | 'sepia';

const CANVAS_SURFACE: Record<PoetryCanvas, string> = {
  midnight: 'bg-li-canvas text-white',
  paper: 'bg-li-canvas text-[#111111]',
  sepia: 'bg-[#F2E7D3] text-[#433422]'
};

const CARD_SURFACE: Record<PoetryCanvas, string> = {
  midnight: 'bg-li-surface',
  paper: 'bg-li-surface',
  sepia: 'bg-[#EAE0CC]'
};

const SOFT_BTN: Record<PoetryCanvas, string> = {
  midnight: 'bg-white/[0.08] hover:bg-white/[0.14] text-white/80',
  paper: 'bg-black/[0.05] hover:bg-black/[0.09] text-[#44403c]',
  sepia: 'bg-[#433422]/[0.08] hover:bg-[#433422]/[0.14] text-[#433422]'
};

const ACTIVE_BTN: Record<PoetryCanvas, string> = {
  midnight: 'bg-li-accent text-li-accent-fg font-semibold shadow-sm',
  paper: 'bg-li-accent text-li-accent-fg font-semibold shadow-sm',
  sepia: 'bg-[#9a6b2f] text-white font-semibold shadow-sm'
};

const MUTED_COLOR: Record<PoetryCanvas, string> = {
  midnight: 'text-white/55',
  paper: 'text-[#6E675F]',
  sepia: 'text-[#735c42]'
};

const ACCENT_COLOR: Record<PoetryCanvas, string> = {
  midnight: 'text-li-accent-strong',
  paper: 'text-li-accent-strong',
  sepia: 'text-[#8a642f]'
};

export function PoetryPage() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [canvasOverride, setCanvasOverride] = useState<{
    theme: string;
    value: PoetryCanvas;
  } | null>(null);
  const [poems, setPoems] = useState<ManagedPoem[]>(() => getCachedPoems(false));
  const [selectedPoemId, setSelectedPoemId] = useState<string>('all');

  useEffect(() => {
    let active = true;
    const sync = async () => {
      const res = await fetchPoems({ includeDrafts: false });
      if (active) setPoems(res.poems);
    };
    const timer = window.setTimeout(() => {
      void sync();
    }, 0);
    const onUpdated = () => {
      setPoems(getCachedPoems(false));
    };
    window.addEventListener(POETRY_UPDATED_EVENT, onUpdated);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener(POETRY_UPDATED_EVENT, onUpdated);
    };
  }, []);

  const canvas: PoetryCanvas =
    canvasOverride && canvasOverride.theme === theme
      ? canvasOverride.value
      : theme === 'light'
        ? 'paper'
        : 'midnight';

  const setCanvas = (value: PoetryCanvas) => {
    setCanvasOverride({ theme, value });
  };

  useEffect(() => {
    function onCopy(e: ClipboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.protected-prose')) {
        e.preventDefault();
      }
    }
    document.addEventListener('copy', onCopy);
    return () => document.removeEventListener('copy', onCopy);
  }, []);

  const effectiveSelectedId =
    selectedPoemId === 'all' || poems.some((p) => p.id === selectedPoemId)
      ? selectedPoemId
      : 'all';
  const previewPoem = poems[0];
  const lockedPoems = poems.slice(1);
  const visiblePoems = user
    ? effectiveSelectedId === 'all'
      ? poems
      : poems.filter((p) => p.id === effectiveSelectedId)
    : previewPoem
      ? [previewPoem]
      : [];

  return (
    <div className={`min-h-screen transition-colors duration-300 ${CANVAS_SURFACE[canvas]}`}>
      <div className="max-w-[1040px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10">
        <div className="animate-enter text-center max-w-xl mx-auto">
          <h1 className="font-serif text-4xl sm:text-6xl font-medium tracking-tight">
            The Poetry Room
          </h1>
          <p className={`mt-3 font-serif italic text-xl leading-relaxed ${ACCENT_COLOR[canvas]}`}>
            Some thoughts become stories. Others find their way into verse.
          </p>
        </div>

        {/* Filter & Paper Controls */}
        <section
          aria-label="Poetry reading controls"
          className={`animate-enter-1 mt-8 p-4 rounded-lg flex flex-col lg:flex-row items-center justify-between gap-4 ${CARD_SURFACE[canvas]}`}
        >
          {user ? (
            <div
              className="flex flex-wrap items-center justify-center gap-1.5"
              role="tablist"
              aria-label="Select poem"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveSelectedId === 'all'}
                onClick={() => setSelectedPoemId('all')}
                className={`rounded-md px-3.5 py-1.5 text-xs transition-colors cursor-pointer whitespace-nowrap ${
                  effectiveSelectedId === 'all' ? ACTIVE_BTN[canvas] : SOFT_BTN[canvas]
                }`}
              >
                All ({poems.length})
              </button>
              {poems.map((poem) => (
                <button
                  key={poem.id}
                  type="button"
                  role="tab"
                  aria-selected={effectiveSelectedId === poem.id}
                  onClick={() => setSelectedPoemId(poem.id)}
                  className={`rounded-md px-3.5 py-1.5 text-xs transition-colors cursor-pointer whitespace-nowrap ${
                    effectiveSelectedId === poem.id ? ACTIVE_BTN[canvas] : SOFT_BTN[canvas]
                  }`}
                >
                  {poem.number}. {poem.title}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
              <span className={`font-medium ${ACCENT_COLOR[canvas]}`}>
                Preview poem (1 of {poems.length})
              </span>
              <span aria-hidden="true" className={MUTED_COLOR[canvas]}>·</span>
              <Link
                to="/account?redirect=%2Fpoetry"
                className={`inline-flex items-center gap-1.5 font-medium hover:underline ${MUTED_COLOR[canvas]}`}
              >
                <Lock className="w-3 h-3" />
                <span>Sign in to read all {poems.length}</span>
              </Link>
            </div>
          )}

          <div className="flex items-center gap-1 p-1 rounded-lg bg-black/[0.05] dark:bg-white/[0.06]">
            {(
              [
                { id: 'midnight', label: 'Black' },
                { id: 'paper', label: 'Paper' },
                { id: 'sepia', label: 'Sepia' }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCanvas(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs transition-colors cursor-pointer whitespace-nowrap ${
                  canvas === opt.id ? ACTIVE_BTN[canvas] : `${MUTED_COLOR[canvas]} hover:opacity-80`
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Poems */}
        <div className="animate-enter-2 mt-6 space-y-6">
          {visiblePoems.map((poem) => (
            <article
              key={poem.id}
              onContextMenu={(e) => e.preventDefault()}
              className={`p-7 sm:p-12 rounded-lg ${CARD_SURFACE[canvas]}`}
            >
              <p className={`text-xs ${MUTED_COLOR[canvas]}`}>
                {poem.number} · {poem.byline}
                {!user && ' · Free preview'}
              </p>
              <h2 className="mt-2.5 font-serif text-3xl sm:text-5xl font-medium leading-[1.12]">
                {poem.title}
              </h2>
              <div className="w-10 h-px my-7 bg-li-accent/45" />
              <p className="protected-prose font-serif text-xl sm:text-[21px] leading-[1.9] whitespace-pre-line max-w-prose">
                {poem.lines}
              </p>
            </article>
          ))}

          {!user && lockedPoems.length > 0 && (
            <div className={`p-8 sm:p-10 rounded-lg text-center space-y-4 ${CARD_SURFACE[canvas]}`}>
              <h2 className="font-serif text-2xl sm:text-3xl font-medium">
                Unlock all {poems.length} poems
              </h2>
              <p className={`max-w-md mx-auto text-sm leading-relaxed ${MUTED_COLOR[canvas]}`}>
                Sign in or create a free reader account to read the rest of the Poetry Room, including{' '}
                {lockedPoems.slice(0, 3).map((p) => p.title).join(', ')}
                {lockedPoems.length > 3 ? `, and ${lockedPoems.length - 3} more` : ''}.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/account?redirect=%2Fpoetry"
                  className={`rounded-md px-5 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90 ${ACTIVE_BTN[canvas]}`}
                >
                  Sign in to read all
                </Link>
                <Link
                  to="/account?mode=signup&redirect=%2Fpoetry"
                  className={`rounded-md px-5 py-2.5 text-xs font-medium transition-colors ${SOFT_BTN[canvas]}`}
                >
                  Create free account
                </Link>
              </div>
            </div>
          )}

          {user && (
            <div className="py-10 text-center">
              <p className={`font-serif italic text-xl ${MUTED_COLOR[canvas]}`}>
                A home for the poems still finding their place.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
