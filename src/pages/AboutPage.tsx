import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ImageWithFallback } from '../components/ImageWithFallback';

export function AboutPage() {
  return (
    <div className="max-w-[820px] mx-auto px-5 sm:px-8 lg:px-12 py-10 sm:py-16 space-y-12">
      <header className="animate-enter space-y-3">
        <h1 className="font-serif text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white tracking-tight">
          About Luminous Ink
        </h1>
        <p className="font-serif italic text-xl sm:text-2xl leading-relaxed text-[#5c564e] dark:text-white/65">
          Every story begins somewhere. Some begin with a thought that refuses to remain silent.
        </p>
      </header>

      <div className="h-px bg-black/[0.08] dark:bg-white/[0.1]" />

      <section className="animate-enter-1 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 items-start">
        <div className="md:col-span-4 flex md:justify-start justify-center">
          <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-lg bg-li-surface flex items-center justify-center p-6">
            <ImageWithFallback
              src="/logo.png"
              alt="Luminous Ink monogram"
              priority
              className="w-full h-full object-contain"
              containerClassName="w-full h-full"
            />
          </div>
        </div>

        <div className="md:col-span-8 space-y-4">
          <h2 className="font-serif text-3xl font-medium text-[#111111] dark:text-white">
            Where Silence Finds Voice
          </h2>
          <div className="space-y-4 text-[16px] leading-[1.85] text-[#3a352f] dark:text-white/75 max-w-[65ch]">
            <p>
              Luminous Ink is a home for stories, imagination and the worlds that exist between written lines.
            </p>
            <p>
              Created by M.L., Luminous Ink brings together stories shaped by curiosity, emotion, mystery and the endless possibilities of imagination.
            </p>
            <p>
              From quiet reflections to worlds filled with secrets and unexpected discoveries, every story has a place here.
            </p>
            <p>
              This is more than a collection of written words. It is a space where ideas find expression and imagination finds a home.
            </p>
          </div>
        </div>
      </section>

      <div className="h-px bg-black/[0.08] dark:bg-white/[0.1]" />

      <section className="animate-enter-2 space-y-4">
        <blockquote className="font-serif italic text-3xl sm:text-4xl leading-snug text-[#111111] dark:text-white">
          “Silence, Put Into Words.”
        </blockquote>
        <p className="text-sm text-[#6f6a62] dark:text-white/55">M.L.</p>
        <div className="pt-2 flex flex-wrap items-center gap-3">
          <Link
            to="/library"
            className="inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-colors"
          >
            <span>Explore the Library</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/author"
            className="inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.08] dark:hover:bg-white/[0.12] transition-colors"
          >
            <span>Meet the Author</span>
          </Link>
          <Link
            to="/dedication"
            className="px-3 py-2.5 text-xs font-medium text-li-accent-strong hover:underline"
          >
            Read dedication →
          </Link>
        </div>
      </section>
    </div>
  );
}
