import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Camera, Feather, Heart, Sparkles } from 'lucide-react';
import { BOOKS, PHOTO_ALBUMS, POEMS } from '../data/catalog';
import { fetchBookPriceMap, formatNairaFromKobo, getBookPriceKobo } from '../lib/payments';
import { useCmsPage } from '../components/CmsPageRenderer';
import { ImageWithFallback } from '../components/ImageWithFallback';

export function AuthorPage() {
  const aboutDoc = useCmsPage('about');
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

  const quoteBlock = aboutDoc.blocks.find((b) => b.type === 'quote');
  const featureBlock = aboutDoc.blocks.find((b) => b.type === 'split_feature');
  const totalPreviewChapters = BOOKS.reduce((sum, b) => sum + b.chapters.length, 0);

  return (
    <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-8 sm:py-12 space-y-8">
      {/* Editorial Author Hero */}
      <section className="animate-enter rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-7 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-2xl bg-li-canvas/80 shadow-md flex items-center justify-center p-8">
            <ImageWithFallback
              src="/logo.png"
              alt="M.L. Luminous Ink emblem"
              priority
              className="w-full h-full object-contain"
              containerClassName="w-full h-full"
            />
          </div>
          <p className="mt-4 text-xs font-medium tracking-[0.22em] uppercase text-li-accent-strong">
            Silence, Put Into Words
          </p>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <p className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.2em] uppercase text-li-accent-strong">
            <Feather className="w-3.5 h-3.5" />
            <span>Author Spotlight</span>
          </p>
          <h1 className="font-serif text-4xl sm:text-6xl font-medium leading-[1.06] text-[#111111] dark:text-white">
            M.L.
          </h1>
          <p className="font-serif italic text-xl sm:text-2xl leading-relaxed text-li-accent-strong">
            {quoteBlock?.quote
              ? `“${quoteBlock.quote}”`
              : 'Every story begins somewhere. Some begin with a thought that refuses to remain silent.'}
          </p>
          <p className="text-[15px] leading-[1.85] text-[#44403c] dark:text-white/75 max-w-2xl">
            {featureBlock?.body?.split(/\n{2,}/)[1] ||
              'M.L. is the creator and storyteller behind Luminous Ink — crafting mysteries, emotional fiction, verse, and quiet visual moments shaped by curiosity and imagination.'}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-6 text-xs text-[#6f6a62] dark:text-white/60">
            <span>
              <strong className="text-lg font-bold tabular-nums text-[#111111] dark:text-white mr-1">
                {BOOKS.length}
              </strong>
              Books
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-lg font-bold tabular-nums text-[#111111] dark:text-white mr-1">
                {totalPreviewChapters}+
              </strong>
              Preview Chapters
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-lg font-bold tabular-nums text-[#111111] dark:text-white mr-1">
                {POEMS.length}
              </strong>
              Poems
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-lg font-bold tabular-nums text-[#111111] dark:text-white mr-1">
                {PHOTO_ALBUMS.length}
              </strong>
              Photo Albums
            </span>
          </div>

          <div className="pt-3 flex flex-wrap items-center gap-3">
            <Link
              to="/library"
              className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Explore Bibliography</span>
            </Link>
            <Link
              to="/dedication"
              className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-all"
            >
              <Heart className="w-3.5 h-3.5 text-li-accent-strong" />
              <span>Read Dedication</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Bibliography Showcase */}
      <section className="animate-enter-1 space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-[0.2em] uppercase text-li-accent-strong">
              Selected Works
            </p>
            <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-medium text-[#111111] dark:text-white">
              Books by M.L.
            </h2>
          </div>
          <Link to="/library" className="text-xs font-medium text-li-accent-strong hover:underline">
            Open full library →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {BOOKS.map((book) => {
            const formattedPrice = formatNairaFromKobo(getBookPriceKobo(book.slug, priceMap));
            return (
              <Link
                key={book.slug}
                to={`/books/${book.slug}`}
                className="group rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-5 flex flex-col justify-between hover:-translate-y-1 hover:shadow-lg transition-all duration-300"
              >
                <div>
                  <div className="rounded-lg overflow-hidden shadow-[0_14px_30px_rgba(0,0,0,0.3)] mb-5">
                    <ImageWithFallback
                      src={book.cover}
                      alt={`${book.title} cover`}
                      className="w-full aspect-[2/3] object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      containerClassName="aspect-[2/3]"
                    />
                  </div>
                  <p className="text-[11px] font-medium text-li-accent-strong">
                    {book.statusLabel}
                    {book.status === 'available' ? ` · ${formattedPrice}` : ''}
                  </p>
                  <h3 className="mt-1 font-serif text-2xl font-medium text-[#111111] dark:text-white">
                    {book.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#5c564e] dark:text-white/65 line-clamp-3">
                    {book.tagline}
                  </p>
                </div>

                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-li-accent-strong">
                  <span>{book.status === 'available' ? 'Read chapters' : 'Preview details'}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Creative Rooms Strip */}
      <section className="animate-enter-2 grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          to="/poetry"
          className="group rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-7 hover:-translate-y-0.5 hover:shadow-md transition-all"
        >
          <div className="w-10 h-10 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center mb-4">
            <Sparkles className="w-5 h-5" />
          </div>
          <h3 className="font-serif text-3xl font-medium text-[#111111] dark:text-white">
            The Poetry Room
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#5c564e] dark:text-white/65">
            Intimate verses collected by M.L., styled for calm Black, Paper, or Sepia reading.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-li-accent-strong">
            <span>Enter Poetry Room</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </span>
        </Link>

        <Link
          to="/lens"
          className="group rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-7 hover:-translate-y-0.5 hover:shadow-md transition-all"
        >
          <div className="w-10 h-10 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center mb-4">
            <Camera className="w-5 h-5" />
          </div>
          <h3 className="font-serif text-3xl font-medium text-[#111111] dark:text-white">
            Through My Lens
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#5c564e] dark:text-white/65">
            {PHOTO_ALBUMS.length} curated photography albums capturing quiet moments across the world.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-li-accent-strong">
            <span>Explore Gallery</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </span>
        </Link>
      </section>
    </div>
  );
}
