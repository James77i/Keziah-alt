import { Link } from 'react-router-dom';
import { ImageWithFallback } from '../components/ImageWithFallback';

export function AboutPage() {
  return (
    <div className="max-w-[1000px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 lg:py-12">
      <div className="animate-enter text-center max-w-2xl mx-auto">
        <p className="text-xs font-medium tracking-[0.22em] uppercase text-[#8a642f] dark:text-[#dfb777]">
          Behind the words
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white">
          About Luminous Ink
        </h1>
        <p className="mt-5 font-serif italic text-xl sm:text-2xl leading-relaxed text-[#8a642f] dark:text-[#dfb777]">
          Every story begins somewhere. Some begin with a thought that refuses to remain silent.
        </p>
      </div>

      <div className="animate-enter-1 mt-6 rounded-xl bg-white dark:bg-[#121212] backdrop-blur-xl shadow-xs p-7 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-5 flex items-center justify-center p-8 rounded-lg bg-[#F2F3F5] dark:bg-black/60">
          <ImageWithFallback
            src="/logo.png"
            alt="Luminous Ink monogram"
            className="w-40 h-40 object-contain"
            containerClassName="w-40 h-40"
          />
        </div>

        <div className="md:col-span-7 space-y-4 text-[15px] leading-[1.85] text-[#44403c] dark:text-white/75">
          <p>
            Luminous Ink is a home for stories, imagination and the worlds that exist between
            written lines.
          </p>
          <p>
            Created by M.L., Luminous Ink brings together stories shaped by curiosity, emotion,
            mystery and the endless possibilities of imagination.
          </p>
          <p>
            From quiet reflections to worlds filled with secrets and unexpected discoveries, every
            story has a place here.
          </p>
          <p>
            This is more than a collection of written words. It is a space where ideas find
            expression and imagination finds a home.
          </p>
        </div>
      </div>

      <div className="animate-enter-2 mt-12 text-center">
        <p className="font-serif text-2xl font-medium text-[#8a642f] dark:text-[#dfb777]">M.L.</p>
        <p className="mt-1.5 text-xs tracking-[0.2em] uppercase text-[#6f6a62] dark:text-white/55">
          Silence, Put Into Words.
        </p>
        <div className="mt-8 flex justify-center gap-4 text-xs font-semibold">
          <Link
            to="/library"
            className="px-5 py-2.5 rounded-full bg-[#b98b4d] text-white hover:bg-[#a67a3e] dark:bg-[#dfb777] dark:text-black dark:hover:bg-[#e7c793] hover:-translate-y-0.5 transition-all"
          >
            Explore the Library
          </Link>
          <Link
            to="/dedication"
            className="px-5 py-2.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-all"
          >
            Read Dedication
          </Link>
        </div>
      </div>
    </div>
  );
}
