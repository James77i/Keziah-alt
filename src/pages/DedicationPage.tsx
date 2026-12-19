import { Link } from 'react-router-dom';
import { Heart, Quote } from 'lucide-react';

export function DedicationPage() {
  return (
    <div className="max-w-[920px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 lg:py-12 space-y-5">
      <header className="animate-enter text-center max-w-xl mx-auto">
        <p className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.2em] uppercase text-li-accent-strong">
          <Heart className="w-3.5 h-3.5" />
          <span>A place of love and gratitude</span>
        </p>
        <h1 className="mt-2.5 font-serif text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white">
          Dedication
        </h1>
      </header>

      <section className="animate-enter-1 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-8 sm:p-11 text-center space-y-4">
        <p className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.18em] uppercase text-li-accent-strong">
          <Quote className="w-3.5 h-3.5" />
          <span>Forever remembered</span>
        </p>
        <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#111111] dark:text-white">
          For My Father
        </h2>
        <blockquote className="font-serif italic text-2xl sm:text-3xl leading-snug text-li-accent-strong max-w-2xl mx-auto">
          “In loving memory of my first love, my dad, Maxwell.”
        </blockquote>
        <p className="text-[15px] leading-[1.85] text-[#44403c] dark:text-white/75 max-w-xl mx-auto">
          Your memory lives on in the words I write, the dreams I pursue and the stories I bring to life.
        </p>
      </section>

      <section className="animate-enter-2 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-8 sm:p-11 space-y-3 text-center">
        <p className="text-xs font-medium tracking-[0.18em] uppercase text-li-accent-strong">
          With love and appreciation
        </p>
        <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#111111] dark:text-white">
          A Note of Gratitude
        </h2>
        <p className="font-serif italic text-xl text-li-accent-strong">
          To Elizabeth, my mother.
        </p>
        <p className="text-[15px] leading-[1.85] text-[#44403c] dark:text-white/75 max-w-2xl mx-auto">
          Thank you for standing by me, believing in me and continuing to encourage me. Your support, patience and constant presence mean more than words can express. I carry your love and encouragement with me in everything I create and every dream I pursue.
        </p>
      </section>

      <div className="animate-enter-3 flex justify-center pt-2">
        <Link
          to="/library"
          className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all"
        >
          <span>← Return to The Library</span>
        </Link>
      </div>
    </div>
  );
}
