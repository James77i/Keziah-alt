import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { BOOKS, PHOTO_ALBUMS, POEMS } from '../data/catalog';
import { fetchBookPriceMap, formatNairaFromKobo, getBookPriceKobo } from '../lib/payments';
import { ImageWithFallback } from '../components/ImageWithFallback';

export function AuthorPage() {
  const [priceMap, setPriceMap] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;
    fetchBookPriceMap().then((map) => {
      if (active) setPriceMap(map);
    });
    return () => {
      active = false;
    };
  }, []);

  const totalPreviewChapters = BOOKS.reduce((sum, b) => sum + b.chapters.length, 0);

  return (
    <div className="max-w-[1060px] mx-auto px-5 sm:px-8 lg:px-12 py-10 sm:py-16 space-y-12">
      {/* Author Introduction */}
      <section className="animate-enter grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-4 flex lg:justify-start justify-center">
          <div className="w-44 h-44 sm:w-52 sm:h-52 rounded-lg bg-li-surface flex items-center justify-center p-8">
            <ImageWithFallback
              src="/logo.png"
              alt="M.L. Luminous Ink emblem"
              priority
              className="w-full h-full object-contain"
              containerClassName="w-full h-full"
            />
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <h1 className="font-serif text-5xl sm:text-6xl font-medium leading-[1.04] text-[#111111] dark:text-white">
            M.L.
          </h1>
          <p className="font-serif italic text-xl sm:text-2xl text-li-accent-strong">
            “Silence, Put Into Words.”
          </p>
          <p className="text-[16px] leading-[1.85] text-[#3a352f] dark:text-white/75 max-w-[65ch]">
            Created by M.L., Luminous Ink brings together stories shaped by curiosity, emotion, mystery and the endless possibilities of imagination.
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#6f6a62] dark:text-white/60 tabular-nums">
            <span>{BOOKS.length} books</span>
            <span aria-hidden="true">·</span>
            <span>{totalPreviewChapters}+ chapters</span>
            <span aria-hidden="true">·</span>
            <span>{POEMS.length} poems</span>
            <span aria-hidden="true">·</span>
            <span>{PHOTO_ALBUMS.length} photo albums</span>
          </div>

          <div className="pt-3 flex flex-wrap items-center gap-3">
            <Link
              to="/library"
              className="inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-colors"
            >
              <span>Browse books</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/dedication"
              className="rounded-md px-5 py-2.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.08] dark:hover:bg-white/[0.12] transition-colors"
            >
              Read dedication
            </Link>
          </div>
        </div>
      </section>

      <div className="h-px bg-black/[0.08] dark:bg-white/[0.1]" />

      {/* Bibliography */}
      <section className="animate-enter-1 space-y-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#111111] dark:text-white">
            Books by M.L.
          </h2>
          <Link to="/library" className="text-xs font-medium text-li-accent-strong hover:underline">
            Full library →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {BOOKS.map((book) => {
            const formattedPrice = formatNairaFromKobo(getBookPriceKobo(book.slug, priceMap));
            return (
              <Link
                key={book.slug}
                to={`/books/${book.slug}`}
                className="group flex flex-col justify-between"
              >
                <div>
                  <div className="rounded overflow-hidden shadow-[0_12px_26px_rgba(0,0,0,0.26)] mb-4">
                    <ImageWithFallback
                      src={book.cover}
                      alt={`${book.title} cover`}
                      className="w-full aspect-[2/3] object-cover"
                      containerClassName="aspect-[2/3]"
                    />
                  </div>
                  <p className="text-xs text-[#6f6a62] dark:text-white/55">
                    {book.statusLabel}
                    {book.status === 'available' ? ` · ${formattedPrice}` : ''}
                  </p>
                  <h3 className="mt-1 font-serif text-2xl font-medium text-[#111111] dark:text-white group-hover:underline">
                    {book.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#5c564e] dark:text-white/65 line-clamp-3">
                    {book.tagline}
                  </p>
                </div>

                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-li-accent-strong">
                  <span>{book.status === 'available' ? 'Read chapters' : 'Preview details'}</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="h-px bg-black/[0.08] dark:bg-white/[0.1]" />

      {/* Poetry & Photography */}
      <section className="animate-enter-2 grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-12">
        <Link to="/poetry" className="group block space-y-2">
          <h3 className="font-serif text-3xl font-medium text-[#111111] dark:text-white group-hover:underline">
            The Poetry Room
          </h3>
          <p className="text-sm leading-relaxed text-[#5c564e] dark:text-white/65 max-w-md">
            Intimate verses collected by M.L., readable in Black, Paper, or Sepia.
          </p>
          <span className="pt-1 inline-flex items-center gap-1.5 text-xs font-medium text-li-accent-strong">
            <span>Open Poetry Room</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
          </span>
        </Link>

        <Link to="/lens" className="group block space-y-2">
          <h3 className="font-serif text-3xl font-medium text-[#111111] dark:text-white group-hover:underline">
            Through My Lens
          </h3>
          <p className="text-sm leading-relaxed text-[#5c564e] dark:text-white/65 max-w-md">
            {PHOTO_ALBUMS.length} photography albums capturing quiet moments across the world.
          </p>
          <span className="pt-1 inline-flex items-center gap-1.5 text-xs font-medium text-li-accent-strong">
            <span>Explore gallery</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
          </span>
        </Link>
      </section>
    </div>
  );
}
