import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Lock, Shield, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CmsDragBuilder } from '../components/CmsDragBuilder';

export function AdminBuilderPage() {
  const { user, isAdmin, loading, hasPermission } = useAuth();
  const [statusBanner, setStatusBanner] = useState<{ text: string; isError: boolean } | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-li-canvas text-sm text-[#6f6a62] dark:text-white/60">
        Opening full-width visual editor…
      </div>
    );
  }

  const canEditPages = hasPermission('manage_pages');
  const canEditMenu = hasPermission('manage_menu');

  if (!user || !isAdmin || (!canEditPages && !canEditMenu)) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center p-6 bg-li-canvas">
        <div className="max-w-md w-full rounded-2xl bg-li-surface p-8 text-center shadow-lg space-y-4">
          <div className="w-12 h-12 rounded-full bg-li-accent/15 text-li-accent-strong inline-flex items-center justify-center mx-auto">
            {user && isAdmin ? <Lock className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
          </div>
          <h1 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
            {!user
              ? 'Admin Sign-In Required'
              : !isAdmin
                ? 'Restricted Studio'
                : 'Page Builder Restricted'}
          </h1>
          <p className="text-xs text-[#6f6a62] dark:text-white/65 leading-relaxed">
            {user && isAdmin
              ? 'The Super Admin has not enabled Page Builder CMS or Site Menu & Branding access for your account yet.'
              : 'Sign in with an authorized administrator account to open the full-width Luminous Ink editor.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <Link
              to={user && isAdmin ? '/admin' : '/account?redirect=%2Fadmin%2Fbuilder'}
              className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{user && isAdmin ? 'Back to Admin' : 'Sign In'}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-li-canvas flex flex-col">
      {statusBanner && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-[60] max-w-md rounded-xl px-4 py-3 text-xs font-medium shadow-xl flex items-center gap-3 animate-enter ${
            statusBanner.isError
              ? 'bg-red-600 text-white'
              : 'bg-[#141210] text-[#dfb777]'
          }`}
        >
          <span className="flex-1">{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss status message"
            className="p-1 rounded-full hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <CmsDragBuilder
        userId={user.id}
        canEdit={canEditPages}
        canManageMenu={canEditMenu}
        standaloneFullWidth
        onStatusBanner={(banner) => {
          setStatusBanner(banner);
          window.setTimeout(() => {
            setStatusBanner((prev) => (prev?.text === banner.text ? null : prev));
          }, 5500);
        }}
      />
    </div>
  );
}
