import { Link } from 'react-router-dom';

export function DedicationPage() {
  return (
    <div className="max-w-[920px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 lg:py-12 text-center">
      <div className="animate-enter">
        <p className="text-xs font-medium tracking-[0.22em] uppercase text-[#8a642f] dark:text-[#dfb777]">
          A place of love and gratitude
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white">
          Dedication
        </h1>
      </div>

      <section className="animate-enter-1 mt-6 rounded-xl bg-white dark:bg-[#121212] backdrop-blur-xl shadow-xs p-7 sm:p-10">
        <p className="text-xs tracking-[0.2em] uppercase text-[#8a642f] dark:text-[#dfb777]">
          Forever remembered
        </p>
        <h2 className="mt-3 font-serif text-3xl sm:text-4xl text-[#111111] dark:text-white">
          For My Father
        </h2>
        <blockquote className="mt-6 font-serif italic text-2xl sm:text-3xl leading-relaxed text-[#111111] dark:text-white">
          In loving memory of my first love, my dad, Maxwell.
        </blockquote>
        <p className="mt-4 max-w-lg mx-auto text-[15px] leading-[1.85] text-[#5c564e] dark:text-white/70">
          Your memory lives on in the words I write, the dreams I pursue and the stories I bring to
          life.
        </p>
      </section>

      <section className="animate-enter-2 mt-3 rounded-xl bg-white dark:bg-[#121212] backdrop-blur-xl shadow-xs p-7 sm:p-10">
        <p className="text-xs tracking-[0.2em] uppercase text-[#8a642f] dark:text-[#dfb777]">
          With love and appreciation
        </p>
        <h2 className="mt-3 font-serif text-3xl text-[#111111] dark:text-white">
          A Note of Gratitude
        </h2>
        <p className="mt-5 font-serif text-2xl text-[#111111] dark:text-white">
          To Elizabeth, my mother.
        </p>
        <p className="mt-4 max-w-xl mx-auto text-[15px] leading-[1.85] text-[#44403c] dark:text-white/75">
          Thank you for standing by me, believing in me and continuing to encourage me. Your
          support, patience and constant presence mean more than words can express. I carry your
          love and encouragement with me in everything I create and every dream I pursue.
        </p>
      </section>

      <div className="animate-enter-3 mt-10">
        <Link
          to="/library"
          className="inline-block px-6 py-2.5 rounded-full text-xs font-semibold bg-[#b98b4d] text-white hover:bg-[#a67a3e] dark:bg-[#dfb777] dark:text-black dark:hover:bg-[#e7c793] transition-colors"
        >
          ← Return to The Library
        </Link>
      </div>
    </div>
  );
}
