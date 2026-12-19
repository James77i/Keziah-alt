import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWAInstall';

type InstallVariant = 'header' | 'sidebar' | 'card' | 'banner';

const BANNER_DISMISSED_KEY = 'li-pwa-banner-dismissed-v1';

export const PWAInstallButton: React.FC<{
  variant?: InstallVariant;
  onAction?: () => void;
}> = ({ variant = 'header', onAction }) => {
  const { isInstallable, isInstalled, isIOS, isMobile, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (isInstalled) {
    return null;
  }

  // On desktop without native prompt, only show if installable; on mobile always offer install/guide
  if (!isInstallable && !isMobile) {
    return null;
  }

  if (variant === 'banner' && bannerDismissed) {
    return null;
  }

  async function handlePress() {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        onAction?.();
        return;
      }
    }
    setShowGuide(true);
  }

  function handleDismissBanner() {
    setBannerDismissed(true);
    try {
      window.localStorage.setItem(BANNER_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage failures
    }
  }

  const guideModal = showGuide ? (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={() => setShowGuide(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pwa-install-guide-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-enter w-full max-w-sm rounded-xl bg-white dark:bg-[#141414] p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/apple-touch-icon.png"
              alt="Luminous Ink App Icon"
              className="w-11 h-11 rounded-xl object-cover shrink-0"
            />
            <div>
              <h3
                id="pwa-install-guide-title"
                className="font-serif text-xl font-medium text-[#111111] dark:text-white leading-tight"
              >
                Install Luminous Ink
              </h3>
              <p className="text-xs text-[#6f6a62] dark:text-white/55">
                {isIOS ? 'iPhone & iPad · Home Screen App' : 'Android · Direct App Download'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            aria-label="Close install instructions"
            className="w-8 h-8 rounded-lg bg-black/[0.05] dark:bg-white/[0.08] inline-flex items-center justify-center text-[#5c564e] dark:text-white/75 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIOS ? (
          <div className="space-y-2.5 text-xs text-[#44403c] dark:text-white/80 leading-relaxed">
            <p className="rounded-lg bg-li-canvas/70 p-3 flex items-start gap-2.5">
              <Share className="w-4 h-4 text-li-accent-strong shrink-0 mt-0.5" />
              <span>
                1. Open this page in <strong>Safari</strong>, then tap the <strong>Share</strong>{' '}
                button at the bottom of your screen.
              </span>
            </p>
            <p className="rounded-lg bg-li-canvas/70 p-3 flex items-start gap-2.5">
              <PlusSquare className="w-4 h-4 text-li-accent-strong shrink-0 mt-0.5" />
              <span>
                2. Scroll down and tap <strong>Add to Home Screen</strong>, then tap{' '}
                <strong>Add</strong>.
              </span>
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 text-xs text-[#44403c] dark:text-white/80 leading-relaxed">
            <p className="rounded-lg bg-li-canvas/70 p-3 flex items-start gap-2.5">
              <Smartphone className="w-4 h-4 text-li-accent-strong shrink-0 mt-0.5" />
              <span>
                1. Open this page in <strong>Chrome</strong> or <strong>Edge</strong> and tap the{' '}
                <strong>⋮ menu</strong> at the top right.
              </span>
            </p>
            <p className="rounded-lg bg-li-canvas/70 p-3 flex items-start gap-2.5">
              <Download className="w-4 h-4 text-li-accent-strong shrink-0 mt-0.5" />
              <span>
                2. Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) to
                install it directly like a Play Store app with offline reading.
              </span>
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowGuide(false)}
          className="w-full rounded-lg bg-li-accent py-2.5 text-xs font-semibold text-li-accent-fg hover:bg-li-accent-hover transition-colors cursor-pointer"
        >
          Got it
        </button>
      </div>
    </div>
  ) : null;

  if (variant === 'banner') {
    return (
      <>
        <div className="lg:hidden fixed bottom-[4.5rem] inset-x-3 z-30 animate-enter">
          <div className="rounded-xl bg-[#141414] dark:bg-[#191919] text-white px-3.5 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.35)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/apple-touch-icon.png"
                alt="Luminous Ink"
                className="w-9 h-9 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">Luminous Ink App</p>
                <p className="text-[11px] text-white/65 truncate">
                  {isIOS ? 'Add to iPhone Home Screen' : 'Install for offline reading & fast access'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handlePress()}
                className="inline-flex items-center gap-1 rounded-lg bg-li-accent text-li-accent-fg px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isInstallable ? 'Install' : 'Get App'}</span>
              </button>
              <button
                type="button"
                onClick={handleDismissBanner}
                aria-label="Dismiss install banner"
                className="p-1.5 rounded-lg text-white/60 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
        {guideModal}
      </>
    );
  }

  if (variant === 'card') {
    return (
      <>
        <button
          type="button"
          onClick={() => void handlePress()}
          className="w-full text-left flex items-center gap-3.5 p-3 rounded-lg bg-li-accent/14 hover:bg-li-accent/22 transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-full bg-li-accent text-li-accent-fg inline-flex items-center justify-center shrink-0">
            <Download className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-[#111111] dark:text-white truncate">
              Install Mobile App
            </span>
            <span className="block text-xs text-[#5c564e] dark:text-white/65 truncate">
              {isIOS ? 'Add to Home Screen on iOS' : 'Download directly with offline access'}
            </span>
          </div>
        </button>
        {guideModal}
      </>
    );
  }

  if (variant === 'sidebar') {
    return (
      <>
        <button
          type="button"
          onClick={() => void handlePress()}
          className="mt-3 w-full rounded-lg bg-li-accent/14 hover:bg-li-accent/22 px-3 py-2.5 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4 text-li-accent-strong shrink-0" />
          <div className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-li-accent-strong truncate">
              Install App
            </span>
            <span className="block text-[11px] text-[#6f6a62] dark:text-white/55 truncate">
              Read &amp; chat offline
            </span>
          </div>
        </button>
        {guideModal}
      </>
    );
  }

  // 'header' variant
  return (
    <>
      <button
        type="button"
        onClick={() => void handlePress()}
        aria-label="Install Luminous Ink app"
        title="Install Luminous Ink app"
        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-medium bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-[#111111] dark:text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 text-li-accent-strong shrink-0" />
        <span className="hidden sm:inline">{isInstallable ? 'Install App' : 'Get App'}</span>
      </button>
      {guideModal}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#9a3412] px-3 py-2 text-xs font-medium text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Cached chapters &amp; pages available</span>
    </div>
  );
};
