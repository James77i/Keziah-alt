import { Link } from 'react-router-dom';
import { ArrowRight, Feather } from 'lucide-react';
import { ImageWithFallback } from '../components/ImageWithFallback';

export function AboutPage() {
  return (
    <div className="max-w-[1000px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 lg:py-12 space-y-6">
      <header className="animate-enter text-center max-w-2xl mx-auto">
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-li-accent-strong">
          Behind the words
        </p>
        <h1 className="mt-2.5 font-serif text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white">
          About Luminous Ink
        </h1>
        <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#5c564e] dark:text-white/65">
          Every story begins somewhere. Some begin with a thought that refuses to remain silent.
        </p>
      </header>

      <section className="animate-enter-1 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-7 sm:p-11 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-5 flex justify-center">
          <div className="w-44 h-44 sm:w-52 sm:h-52 rounded-2xl bg-li-canvas/80 shadow-md flex items-center justify-center p-7">
            <ImageWithFallback
              src="/logo.png"
              alt="Luminous Ink monogram"
              priority
              className="w-full h-full object-contain"
              containerClassName="w-full h-full"
            />
          </div>
        </div>

        <div className="md:col-span-7 space-y-4">
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-li-accent-strong">
            The Writing Desk
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#111111] dark:text-white">
            Where Silence Finds Voice
          </h2>
          <div className="space-y-3 text-[15px] leading-[1.85] text-[#44403c] dark:text-white/75">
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

      <section className="animate-enter-2 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-7 sm:p-10 text-center space-y-4">
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-li-accent-strong">
          Author Signature
        </p>
        <blockquote className="font-serif italic text-3xl sm:text-4xl leading-snug text-[#111111] dark:text-white">
          “Silence, Put Into Words.”
        </blockquote>
        <p className="text-xs text-[#6f6a62] dark:text-white/55">M.L.</p>
        <div className="pt-2">
          <Link
            to="/author"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-li-accent-strong hover:underline"
          >
            <Feather className="w-3.5 h-3.5" />
            <span>Meet the Author →</span>
          </Link>
        </div>
      </section>

      <div className="animate-enter-2 flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          to="/library"
          className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all"
        >
          <span>Explore the Library</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
        <Link
          to="/dedication"
          className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-all"
        >
          <span>Read Dedication</span>
        </Link>
      </div>
    </div>
  );
}
