import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Lock, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ImageWithFallback } from '../components/ImageWithFallback';
import {
  LENS_UPDATED_EVENT,
  fetchLensLibrary,
  getCachedLensLibrary,
  type LensLibraryData
} from '../lib/lens';

type AlbumFilter = string;

export function LensPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [library, setLibrary] = useState<LensLibraryData>(() => getCachedLensLibrary());
  const [view, setView] = useState<AlbumFilter>('albums');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const sync = async () => {
      const res = await fetchLensLibrary();
      if (active) setLibrary(res.data);
    };
    const timer = window.setTimeout(() => {
      void sync();
    }, 0);
    const onUpdated = () => {
      setLibrary(getCachedLensLibrary());
    };
    window.addEventListener(LENS_UPDATED_EVENT, onUpdated);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener(LENS_UPDATED_EVENT, onUpdated);
    };
  }, []);

  const albums = library.albums;
  const photos = library.photos;

  const effectiveView: AlbumFilter =
    user && (view === 'albums' || albums.some((a) => a.id === view)) ? view : 'albums';
  const visibleAlbums = user ? albums : albums.slice(0, 2);
  const lockedAlbumsCount = Math.max(0, albums.length - visibleAlbums.length);

  const visiblePhotos = useMemo(() => {
    if (!user || effectiveView === 'albums') return [];
    return photos.filter((p) => p.album === effectiveView);
  }, [effectiveView, photos, user]);

  const activeAlbum = albums.find((a) => a.id === effectiveView);

  const closeLightbox = useCallback(() => setLightboxIndex(null), []);
  const prevPhoto = useCallback(() => {
    setLightboxIndex((idx) => {
      if (idx === null || visiblePhotos.length === 0) return null;
      return (idx - 1 + visiblePhotos.length) % visiblePhotos.length;
    });
  }, [visiblePhotos.length]);

  const nextPhoto = useCallback(() => {
    setLightboxIndex((idx) => {
      if (idx === null || visiblePhotos.length === 0) return null;
      return (idx + 1) % visiblePhotos.length;
    });
  }, [visiblePhotos.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') prevPhoto();
      else if (e.key === 'ArrowRight') nextPhoto();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeLightbox, lightboxIndex, nextPhoto, prevPhoto]);

  const activeLightboxPhoto =
    user && lightboxIndex !== null && visiblePhotos[lightboxIndex]
      ? visiblePhotos[lightboxIndex]
      : null;

  return (
    <div className="max-w-[1220px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10">
      <div className="animate-enter text-center max-w-2xl mx-auto">
        <h1 className="font-serif italic text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white tracking-tight">
          Through My Lens
        </h1>
        <p className="mt-3 font-serif italic text-lg leading-relaxed text-[#6E675F] dark:text-white/60">
          Fragments of beauty captured along the way. Little moments of the world, just as I found them.
        </p>
      </div>

      {/* Album Filter Bar */}
      {user ? (
        <div className="animate-enter-1 mt-8 pb-4 flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setView('albums');
              setLightboxIndex(null);
            }}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              effectiveView === 'albums'
                ? 'bg-li-accent text-li-accent-fg'
                : 'bg-black/[0.045] dark:bg-white/[0.06] text-[#44403c] dark:text-white/75 hover:bg-black/[0.08] dark:hover:bg-white/[0.11]'
            }`}
          >
            All albums ({albums.length})
          </button>

          {albums.map((album) => (
            <button
              key={album.id}
              type="button"
              onClick={() => {
                setView(album.id);
                setLightboxIndex(null);
              }}
              className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                effectiveView === album.id
                  ? 'bg-li-accent text-li-accent-fg'
                  : 'bg-black/[0.045] dark:bg-white/[0.06] text-[#44403c] dark:text-white/75 hover:bg-black/[0.08] dark:hover:bg-white/[0.11]'
              }`}
            >
              {album.title}
            </button>
          ))}
        </div>
      ) : (
        <div className="animate-enter-1 mt-6 pb-4 flex flex-wrap items-center justify-center gap-3 text-xs">
          <span className="font-medium text-[#111111] dark:text-white">
            Cover preview ({visibleAlbums.length} of {albums.length} albums)
          </span>
          <span aria-hidden="true" className="text-[#6E675F] dark:text-white/40">·</span>
          <Link
            to="/account?redirect=%2Flens"
            className="inline-flex items-center gap-1.5 font-medium text-li-accent-strong hover:underline"
          >
            <Lock className="w-3 h-3" />
            <span>Sign in to open all albums</span>
          </Link>
        </div>
      )}

      {/* Album Grid or Selected Album Photos */}
      {effectiveView === 'albums' ? (
        <div className="animate-enter-2 mt-4 space-y-6">
          <section aria-label="Photography albums" className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {visibleAlbums.map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={() => {
                  if (!user) {
                    navigate('/account?redirect=%2Flens');
                    return;
                  }
                  setView(album.id);
                }}
                className="group text-left rounded-lg bg-li-surface overflow-hidden cursor-pointer"
              >
                <div className="aspect-[16/10] overflow-hidden bg-[#EAE5DC] dark:bg-[#181818]">
                  <ImageWithFallback
                    src={album.cover}
                    alt={album.title}
                    className="w-full h-full object-cover"
                    containerClassName="w-full h-full"
                  />
                </div>
                <div className="p-5 flex items-baseline justify-between gap-4">
                  <div>
                    <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white group-hover:underline">
                      {album.title}
                    </h2>
                    <p className="mt-1 text-xs text-[#6E675F] dark:text-white/55">
                      {album.subtitle}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs tabular-nums text-[#6E675F] dark:text-white/55 whitespace-nowrap">
                    {!user && <Lock className="w-3 h-3 text-li-accent-strong" />}
                    <span>{user ? `${album.count} frames` : 'Sign in'}</span>
                  </span>
                </div>
              </button>
            ))}
          </section>

          {!user && (
            <div className="rounded-lg bg-li-surface p-8 text-center space-y-3">
              <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
                Explore all {albums.length} albums
              </h2>
              <p className="max-w-md mx-auto text-sm text-[#6E675F] dark:text-white/60">
                Sign in or create a free reader account to unlock {lockedAlbumsCount} more photography
                albums and view every full-size frame.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/account?redirect=%2Flens"
                  className="rounded-md px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-colors"
                >
                  Sign in to unlock
                </Link>
                <Link
                  to="/account?mode=signup&redirect=%2Flens"
                  className="rounded-md px-5 py-2.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white"
                >
                  Create free account
                </Link>
              </div>
            </div>
          )}
        </div>
      ) : (
        <section aria-label={activeAlbum?.title || 'Photographs'} className="animate-enter mt-5">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-serif text-3xl font-medium text-[#111111] dark:text-white">
                {activeAlbum?.title}
              </h2>
              <p className="mt-1 text-xs text-[#6E675F] dark:text-white/55">
                {activeAlbum?.subtitle} · Tap any photograph to view full screen
              </p>
            </div>
            <button
              type="button"
              onClick={() => setView('albums')}
              className="inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.08] dark:hover:bg-white/[0.12] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All albums</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {visiblePhotos.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxIndex(index)}
                className="group text-left rounded-lg bg-li-surface overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-li-accent"
              >
                <div className="aspect-[4/5] overflow-hidden bg-[#EAE5DC] dark:bg-[#181818]">
                  <ImageWithFallback
                    src={photo.src}
                    alt={photo.alt}
                    className="w-full h-full object-cover"
                    containerClassName="w-full h-full"
                  />
                </div>
                <p className="px-4 py-3 text-sm text-[#6E675F] dark:text-white/75 font-serif italic">
                  {photo.caption}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Pure Black Lightbox Modal */}
      {activeLightboxPhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxPhoto.caption}
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-2xl flex flex-col justify-between p-4 sm:p-8"
          onClick={closeLightbox}
        >
          <div
            className="flex items-center justify-between text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-xs font-mono tabular-nums text-white/60">
              {lightboxIndex + 1} / {visiblePhotos.length} · {activeLightboxPhoto.caption}
            </span>
            <button
              type="button"
              onClick={closeLightbox}
              aria-label="Close lightbox"
              className="w-10 h-10 rounded-full inline-flex items-center justify-center bg-white/[0.1] backdrop-blur-md text-white hover:bg-white/[0.2] transition-all active:scale-95 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="animate-enter flex-1 flex items-center justify-center gap-3 sm:gap-6 my-4 min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={prevPhoto}
              aria-label="Previous photograph"
              className="w-11 h-11 rounded-full shrink-0 inline-flex items-center justify-center bg-white/[0.1] backdrop-blur-md text-white hover:bg-white/[0.2] transition-all active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="max-h-[78vh] max-w-[82vw] flex items-center justify-center">
              <ImageWithFallback
                src={activeLightboxPhoto.src}
                alt={activeLightboxPhoto.alt}
                priority
                className="max-h-[78vh] max-w-full rounded-lg object-contain shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
                containerClassName="w-72 h-72 rounded-lg"
              />
            </div>

            <button
              type="button"
              onClick={nextPhoto}
              aria-label="Next photograph"
              className="w-11 h-11 rounded-full shrink-0 inline-flex items-center justify-center bg-white/[0.1] backdrop-blur-md text-white hover:bg-white/[0.2] transition-all active:scale-95 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
