import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { POEMS } from '../data/catalog';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

type PoetryCanvas = 'midnight' | 'paper' | 'sepia';

const CANVAS_SURFACE: Record<PoetryCanvas, string> = {
  midnight: 'bg-black text-white',
  paper: 'bg-[#F2F3F5] text-[#111111]',
  sepia: 'bg-[#F2E7D3] text-[#433422]'
};

const CARD_SURFACE: Record<PoetryCanvas, string> = {
  midnight: 'bg-[#121212] backdrop-blur-xl',
  paper: 'bg-white shadow-xs',
  sepia: 'bg-[#EAE0CC]/90 backdrop-blur-xl'
};

const SOFT_BTN: Record<PoetryCanvas, string> = {
  midnight: 'bg-white/[0.08] hover:bg-white/[0.14] text-white/80',
  paper: 'bg-black/[0.05] hover:bg-black/[0.09] text-[#44403c]',
  sepia: 'bg-[#433422]/[0.08] hover:bg-[#433422]/[0.14] text-[#433422]'
};

const ACTIVE_BTN: Record<PoetryCanvas, string> = {
  midnight: 'bg-[#dfb777] text-black font-semibold shadow-sm',
  paper: 'bg-[#b98b4d] text-white font-semibold shadow-sm',
  sepia: 'bg-[#9a6b2f] text-white font-semibold shadow-sm'
};

const MUTED_COLOR: Record<PoetryCanvas, string> = {
  midnight: 'text-white/55',
  paper: 'text-[#6E675F]',
  sepia: 'text-[#735c42]'
};

const ACCENT_COLOR: Record<PoetryCanvas, string> = {
  midnight: 'text-[#dfb777]',
  paper: 'text-[#8a642f]',
  sepia: 'text-[#8a642f]'
};

export function PoetryPage() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [canvasOverride, setCanvasOverride] = useState<{
    theme: string;
    value: PoetryCanvas;
  } | null>(null);
  const [selectedPoemId, setSelectedPoemId] = useState<string>('all');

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

  const previewPoem = POEMS[0];
  const lockedPoems = POEMS.slice(1);
  const visiblePoems = user
    ? selectedPoemId === 'all'
      ? POEMS
      : POEMS.filter((p) => p.id === selectedPoemId)
    : [previewPoem];

  return (
    <div className={`min-h-screen transition-colors duration-300 ${CANVAS_SURFACE[canvas]}`}>
      <div className="max-w-[1040px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10">
        <div className="animate-enter text-center max-w-xl mx-auto">
          <p className={`text-xs font-medium tracking-[0.2em] uppercase ${ACCENT_COLOR[canvas]}`}>
            Selected Verse
          </p>
          <h1 className="mt-3 font-serif text-4xl sm:text-6xl font-medium tracking-tight">
            The Poetry Room
          </h1>
          <p className={`mt-4 font-serif italic text-xl leading-relaxed ${ACCENT_COLOR[canvas]}`}>
            Some thoughts become stories. Others find their way into verse.
          </p>
        </div>

        {/* Rounded Filter & Paper Controls */}
        <section
          aria-label="Poetry reading controls"
          className={`animate-enter-1 mt-6 p-4 sm:p-5 rounded-xl flex flex-col lg:flex-row items-center justify-between gap-4 ${CARD_SURFACE[canvas]}`}
        >
          {user ? (
            <div
              className="flex flex-wrap items-center justify-center gap-2"
              role="tablist"
              aria-label="Select poem"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedPoemId === 'all'}
                onClick={() => setSelectedPoemId('all')}
                className={`rounded-full px-4 py-2 text-xs transition-all duration-200 active:scale-95 cursor-pointer whitespace-nowrap ${
                  selectedPoemId === 'all' ? ACTIVE_BTN[canvas] : SOFT_BTN[canvas]
                }`}
              >
                All ({POEMS.length})
              </button>
              {POEMS.map((poem) => (
                <button
                  key={poem.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedPoemId === poem.id}
                  onClick={() => setSelectedPoemId(poem.id)}
                  className={`rounded-full px-4 py-2 text-xs transition-all duration-200 active:scale-95 cursor-pointer whitespace-nowrap ${
                    selectedPoemId === poem.id ? ACTIVE_BTN[canvas] : SOFT_BTN[canvas]
                  }`}
                >
                  {poem.number}. {poem.title}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className={`rounded-full px-4 py-2 text-xs ${ACTIVE_BTN[canvas]}`}>
                Preview Poem (1 of {POEMS.length})
              </span>
              <Link
                to="/account?redirect=%2Fpoetry"
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs transition-all ${SOFT_BTN[canvas]}`}
              >
                <Lock className="w-3 h-3" />
                <span>Sign in to unlock all {POEMS.length} poems</span>
              </Link>
            </div>
          )}

          <div className="flex items-center gap-1.5 p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.06]">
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
                className={`rounded-full px-3.5 py-1.5 text-xs transition-all duration-200 active:scale-95 cursor-pointer whitespace-nowrap ${
                  canvas === opt.id ? ACTIVE_BTN[canvas] : `${MUTED_COLOR[canvas]} hover:opacity-80`
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Poems */}
        <div className="animate-enter-2 mt-4 space-y-3">
          {visiblePoems.map((poem) => (
            <article
              key={poem.id}
              onContextMenu={(e) => e.preventDefault()}
              className={`p-7 sm:p-12 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 ${CARD_SURFACE[canvas]}`}
            >
              <p className={`text-xs font-mono tracking-[0.14em] uppercase ${ACCENT_COLOR[canvas]}`}>
                {poem.number} · {poem.byline}
                {!user && ' · Free Preview'}
              </p>
              <h2 className="mt-3 font-serif text-3xl sm:text-5xl font-medium leading-[1.12]">
                {poem.title}
              </h2>
              <div className={`w-10 h-px my-7 ${canvas === 'midnight' ? 'bg-[#dfb777]/45' : 'bg-[#b98b4d]/45'}`} />
              <p className="protected-prose font-serif text-xl sm:text-[21px] leading-[1.88] whitespace-pre-line max-w-prose">
                {poem.lines}
              </p>
            </article>
          ))}

          {!user && lockedPoems.length > 0 && (
            <div className={`p-8 sm:p-10 rounded-xl text-center space-y-4 ${CARD_SURFACE[canvas]}`}>
              <div className="w-11 h-11 rounded-full mx-auto bg-[#b98b4d]/12 dark:bg-[#dfb777]/15 flex items-center justify-center text-[#8a642f] dark:text-[#dfb777]">
                <Lock className="w-4 h-4" />
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-medium">
                Unlock All {POEMS.length} Poems
              </h2>
              <p className={`max-w-md mx-auto text-sm leading-relaxed ${MUTED_COLOR[canvas]}`}>
                Sign in or create a free Reader Account to read the rest of the Poetry Room, including{' '}
                {lockedPoems.map((p) => p.title).join(' and ')}.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/account?redirect=%2Fpoetry"
                  className={`rounded-full px-6 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90 ${ACTIVE_BTN[canvas]}`}
                >
                  Sign In to Read All
                </Link>
                <Link
                  to="/account?mode=signup&redirect=%2Fpoetry"
                  className={`rounded-full px-6 py-2.5 text-xs font-medium transition-all ${SOFT_BTN[canvas]}`}
                >
                  Create Free Account
                </Link>
              </div>
            </div>
          )}

          {user && (
            <div className={`p-8 sm:p-10 rounded-xl text-center ${CARD_SURFACE[canvas]}`}>
              <p className={`text-xs font-medium tracking-[0.2em] uppercase ${ACCENT_COLOR[canvas]}`}>
                More verses, in their own time
              </p>
              <p className={`mt-3 font-serif italic text-xl ${MUTED_COLOR[canvas]}`}>
                A home for the poems still finding their place.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
