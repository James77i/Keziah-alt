import { Link } from 'react-router-dom';

export function DedicationPage() {
  return (
    <div className="max-w-[740px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-20 space-y-12 text-center">
      <header className="animate-enter">
        <h1 className="font-serif text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white tracking-tight">
          Dedication
        </h1>
      </header>

      <div className="h-px bg-black/[0.08] dark:bg-white/[0.1] max-w-[120px] mx-auto" />

      <section className="animate-enter-1 space-y-5">
        <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#111111] dark:text-white">
          For My Father
        </h2>
        <blockquote className="font-serif italic text-2xl sm:text-3xl leading-snug text-li-accent-strong max-w-xl mx-auto">
          “In loving memory of my first love, my dad, Maxwell.”
        </blockquote>
        <p className="text-[16px] leading-[1.85] text-[#3a352f] dark:text-white/75 max-w-lg mx-auto">
          Your memory lives on in the words I write, the dreams I pursue and the stories I bring to life.
        </p>
      </section>

      <div className="h-px bg-black/[0.08] dark:bg-white/[0.1] max-w-[120px] mx-auto" />

      <section className="animate-enter-2 space-y-4">
        <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#111111] dark:text-white">
          A Note of Gratitude
        </h2>
        <p className="font-serif italic text-xl text-li-accent-strong">
          To Elizabeth, my mother.
        </p>
        <p className="text-[16px] leading-[1.85] text-[#3a352f] dark:text-white/75 max-w-xl mx-auto">
          Thank you for standing by me, believing in me and continuing to encourage me. Your support, patience and constant presence mean more than words can express. I carry your love and encouragement with me in everything I create and every dream I pursue.
        </p>
      </section>

      <div className="animate-enter-3 pt-4">
        <Link
          to="/library"
          className="inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-colors"
        >
          <span>← Return to The Library</span>
        </Link>
      </div>
    </div>
  );
}
