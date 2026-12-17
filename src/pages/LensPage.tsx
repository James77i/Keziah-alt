import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { PHOTO_ALBUMS, PHOTOS, type PhotoAlbum } from '../data/catalog';
import { ImageWithFallback } from '../components/ImageWithFallback';

type AlbumFilter = 'albums' | PhotoAlbum['id'];

export function LensPage() {
  const [view, setView] = useState<AlbumFilter>('albums');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const visiblePhotos = useMemo(() => {
    if (view === 'albums') return [];
    return PHOTOS.filter((p) => p.album === view);
  }, [view]);

  const activeAlbum = PHOTO_ALBUMS.find((a) => a.id === view);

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
    lightboxIndex !== null && visiblePhotos[lightboxIndex] ? visiblePhotos[lightboxIndex] : null;

  return (
    <div className="max-w-[1140px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="animate-enter text-center max-w-2xl mx-auto">
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-[#6E675F] dark:text-white/55">
          Visual Fragments
        </p>
        <h1 className="mt-3 font-serif italic text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white">
          Through My Lens
        </h1>
        <p className="mt-3 text-xs font-medium tracking-[0.18em] uppercase text-[#6E675F] dark:text-white/60">
          The World, As I See It
        </p>
        <p className="mt-4 font-serif italic text-lg leading-relaxed text-[#6E675F] dark:text-white/60">
          Fragments of beauty captured along the way. Little moments of the world, just as I found
          them.
        </p>
      </div>

      {/* Rounded Album Filter Bar */}
      <div className="animate-enter-1 mt-10 pb-6 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            setView('albums');
            setLightboxIndex(null);
          }}
          className={`rounded-full px-4 py-2 text-xs font-medium transition-all duration-200 active:scale-95 cursor-pointer whitespace-nowrap ${
            view === 'albums'
              ? 'bg-[#111111] text-white dark:bg-white dark:text-black shadow-sm'
              : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#44403c] dark:text-white/75 hover:bg-black/[0.09] dark:hover:bg-white/[0.14]'
          }`}
        >
          All Albums ({PHOTO_ALBUMS.length})
        </button>

        {PHOTO_ALBUMS.map((album) => (
          <button
            key={album.id}
            type="button"
            onClick={() => {
              setView(album.id);
              setLightboxIndex(null);
            }}
            className={`rounded-full px-4 py-2 text-xs font-medium transition-all duration-200 active:scale-95 cursor-pointer whitespace-nowrap ${
              view === album.id
                ? 'bg-[#111111] text-white dark:bg-white dark:text-black shadow-sm'
                : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#44403c] dark:text-white/75 hover:bg-black/[0.09] dark:hover:bg-white/[0.14]'
            }`}
          >
            {album.title}
          </button>
        ))}
      </div>

      {/* Album Grid or Selected Album Photos */}
      {view === 'albums' ? (
        <section
          aria-label="Photography albums"
          className="animate-enter-2 mt-10 grid grid-cols-1 sm:grid-cols-2 gap-6"
        >
          {PHOTO_ALBUMS.map((album) => (
            <button
              key={album.id}
              type="button"
              onClick={() => setView(album.id)}
              className="group text-left rounded-3xl border border-black/[0.07] dark:border-white/[0.08] bg-white/85 dark:bg-[#121212]/85 backdrop-blur-xl overflow-hidden shadow-sm hover:-translate-y-1 hover:shadow-lg transition-all duration-300 cursor-pointer"
            >
              <div className="aspect-[16/10] overflow-hidden bg-[#EAE5DC] dark:bg-[#181818]">
                <ImageWithFallback
                  src={album.cover}
                  alt={album.title}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                  containerClassName="w-full h-full"
                />
              </div>
              <div className="p-6 flex items-baseline justify-between gap-4">
                <div>
                  <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
                    {album.title}
                  </h2>
                  <p className="mt-1 text-xs text-[#6E675F] dark:text-white/55">
                    {album.subtitle}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#6E675F] dark:text-white/55 whitespace-nowrap">
                  {album.count} frames
                </span>
              </div>
            </button>
          ))}
        </section>
      ) : (
        <section aria-label={activeAlbum?.title || 'Photographs'} className="animate-enter mt-10">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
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
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-all active:scale-95 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Albums</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {visiblePhotos.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxIndex(index)}
                className="group text-left rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white/85 dark:bg-[#121212]/85 backdrop-blur-xl overflow-hidden shadow-sm hover:-translate-y-1 hover:shadow-lg transition-all duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-black dark:focus-visible:outline-white"
              >
                <div className="aspect-[4/5] overflow-hidden bg-[#EAE5DC] dark:bg-[#181818]">
                  <ImageWithFallback
                    src={photo.src}
                    alt={photo.alt}
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                    containerClassName="w-full h-full"
                  />
                </div>
                <p className="px-4 py-3.5 text-sm text-[#6E675F] dark:text-white/75 font-serif italic">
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
                className="max-h-[78vh] max-w-full rounded-2xl object-contain shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
                containerClassName="w-72 h-72 rounded-2xl"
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
