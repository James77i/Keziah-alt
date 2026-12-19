import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, Compass, Home } from 'lucide-react';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-5 sm:px-8 py-16">
      <div className="animate-enter max-w-xl w-full text-center space-y-6">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-li-accent/15 text-li-accent-strong mx-auto shadow-xs">
          <Compass className="w-8 h-8 animate-pulse" />
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6f6a62] dark:text-white/55">
            Error 404 · Page Not Found
          </p>
          <h1 className="font-serif text-5xl sm:text-6xl font-medium text-[#111111] dark:text-white">
            This Page Has Turned the Page
          </h1>
          <p className="font-serif italic text-xl text-[#6E675F] dark:text-white/60 max-w-md mx-auto">
            The chapter or story you are looking for may have been moved, renamed, or is waiting in an upcoming release.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all active:scale-95 cursor-pointer shadow-xs"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Return to Today</span>
          </Link>
          <Link
            to="/library"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-semibold bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-[#111111] dark:text-white transition-all cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-li-accent-strong" />
            <span>Browse Library</span>
          </Link>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-medium bg-black/[0.03] dark:bg-white/[0.04] text-[#6f6a62] dark:text-white/70 hover:text-[#111111] dark:hover:text-white transition-all cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Go Back</span>
          </button>
        </div>

        <div className="pt-6 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-center gap-5 text-xs text-[#6f6a62] dark:text-white/55">
          <Link to="/poetry" className="hover:text-li-accent-strong transition-colors">
            Poetry Room
          </Link>
          <Link to="/lens" className="hover:text-li-accent-strong transition-colors">
            Through My Lens
          </Link>
          <Link to="/community" className="hover:text-li-accent-strong transition-colors">
            Community Chats
          </Link>
          <Link to="/support" className="hover:text-li-accent-strong transition-colors">
            Help &amp; FAQs
          </Link>
        </div>
      </div>
    </div>
  );
}
