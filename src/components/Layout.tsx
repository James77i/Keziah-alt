import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookMarked,
  BookOpen,
  Camera,
  Feather,
  Heart,
  Home,
  Info,
  Lock,
  Moon,
  MoreHorizontal,
  Search,
  Shield,
  Sun,
  User,
  X
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

export function Layout({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const { user, displayName, isAdmin } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [searchValue, setSearchValue] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);

  const isReadingRoom = pathname.startsWith('/read/');

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = searchValue.trim();
    navigate(trimmed ? `/library?q=${encodeURIComponent(trimmed)}` : '/library');
    setMoreOpen(false);
  }

  if (isReadingRoom) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] text-[#111111] dark:bg-black dark:text-white">
        <main>{children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#FAF8F5] text-[#111111] dark:bg-black dark:text-white transition-colors duration-300">
      {/* Desktop Left Sidebar Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 sticky top-0 h-screen border-r border-black/[0.06] dark:border-white/[0.08] bg-[#FAF8F5]/85 dark:bg-black/85 backdrop-blur-2xl px-4 py-6 justify-between">
        <div>
          <Link
            to="/"
            className="flex items-center gap-3 px-3 py-2 rounded-2xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-all duration-200 group"
          >
            <img
              src="/logo.png"
              alt="Luminous Ink monogram"
              className="w-9 h-9 object-contain shrink-0 transition-transform duration-300 group-hover:scale-105"
            />
            <div className="min-w-0">
              <span className="block font-serif text-xl font-semibold tracking-[0.04em] text-[#b98b4d] dark:text-[#dfb777] leading-none">
                Luminous Ink
              </span>
              <span className="block mt-1 text-[10px] tracking-[0.22em] uppercase text-[#6f6a62] dark:text-white/55">
                By M.L.
              </span>
            </div>
          </Link>

          <nav aria-label="Sidebar navigation" className="mt-7 space-y-1.5">
            {[
              { to: '/', label: 'Today', icon: Home, end: true },
              { to: '/library', label: 'Library', icon: BookMarked, end: false },
              { to: '/poetry', label: 'Poetry', icon: Feather, end: false },
              { to: '/lens', label: 'Through My Lens', icon: Camera, end: false },
              { to: '/about', label: 'About', icon: Info, end: false },
              { to: '/dedication', label: 'Dedication', icon: Heart, end: false },
              {
                to: '/account',
                label: user ? 'User Dashboard' : 'Reader Account',
                icon: User,
                end: false
              },
              ...(isAdmin
                ? [{ to: '/admin', label: 'Admin Dashboard', icon: Shield, end: false }]
                : [])
            ].map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[14px] font-medium transition-all duration-200 active:scale-[0.98] ${
                      isActive
                        ? 'bg-[#111111] text-white dark:bg-white dark:text-black shadow-sm'
                        : 'text-[#5c564e] hover:bg-black/[0.04] hover:text-[#111111] dark:text-white/60 dark:hover:bg-white/[0.07] dark:hover:text-white'
                    }`
                  }
                >
                  <Icon className="w-[17px] h-[17px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Quick-Resume Card */}
        <Link
          to={
            user
              ? '/read/crimson-trails/chapter-1'
              : '/account?redirect=%2Fread%2Fcrimson-trails%2Fchapter-1'
          }
          className="group rounded-2xl bg-white/85 dark:bg-[#121212]/85 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.08] p-3.5 flex items-center gap-3 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300"
        >
          <img
            src="/crimson-trails-cover.png"
            alt="Crimson Trails cover"
            className="w-10 aspect-[2/3] rounded-lg object-cover shrink-0 shadow-sm group-hover:scale-105 transition-transform duration-300"
          />
          <div className="min-w-0 flex-1">
            <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#6f6a62] dark:text-white/55">
              {!user && <Lock className="w-2.5 h-2.5" />}
              <span>{user ? 'Reading Room' : 'Account Required'}</span>
            </span>
            <span className="block text-xs font-medium text-[#111111] dark:text-white truncate">
              Crimson Trails
            </span>
            <span className="block text-[11px] text-[#6f6a62] dark:text-white/60">
              {user ? 'Open Chapter 1 →' : 'Sign in to read →'}
            </span>
          </div>
        </Link>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Search & Utility Bar */}
        <header className="sticky top-0 z-30 border-b border-black/[0.06] dark:border-white/[0.08] bg-[#FAF8F5]/75 dark:bg-black/75 backdrop-blur-2xl">
          <div className="max-w-[1160px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
            {/* Mobile Brand */}
            <Link to="/" className="lg:hidden flex items-center gap-2.5 shrink-0">
              <img src="/logo.png" alt="Luminous Ink" className="w-8 h-8 object-contain" />
              <span className="font-serif text-[21px] font-semibold text-[#b98b4d] dark:text-[#dfb777] whitespace-nowrap">
                Luminous Ink
              </span>
            </Link>

            {/* Desktop & Tablet Search Bar */}
            <form onSubmit={handleSearchSubmit} className="hidden sm:block flex-1 max-w-md relative">
              <Search className="w-4 h-4 text-[#8e887f] dark:text-white/45 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Search stories, genres, or chapters..."
                aria-label="Search stories, genres, or chapters"
                className="w-full pl-10 pr-4 py-2 rounded-full text-sm bg-black/[0.04] dark:bg-white/[0.07] backdrop-blur-md border border-black/[0.05] dark:border-white/[0.08] text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-black/15 dark:focus:ring-white/25 transition-all"
              />
            </form>

            {/* Right Controls */}
            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                to="/library"
                aria-label="Search library"
                className="sm:hidden w-9 h-9 rounded-full inline-flex items-center justify-center bg-black/[0.04] dark:bg-white/[0.08] text-[#5c564e] dark:text-white/80"
              >
                <Search className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.15] text-[#5c564e] hover:text-[#111111] dark:text-white/80 dark:hover:text-white transition-all duration-200 active:scale-95 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <Link
                to="/account"
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium bg-[#111111] text-white hover:bg-[#2a2a2a] dark:bg-white dark:text-black dark:hover:bg-white/90 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 whitespace-nowrap max-w-[160px] truncate"
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{user ? displayName : 'Sign In'}</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1 pb-24 lg:pb-12">{children}</main>

        <footer className="hidden lg:block border-t border-black/[0.06] dark:border-white/[0.08] bg-[#F3EFE8]/75 dark:bg-black/60 backdrop-blur-md">
          <div className="max-w-[1160px] mx-auto px-8 py-8 flex items-center justify-between gap-6">
            <p className="text-xs text-[#6f6a62] dark:text-white/50">
              © {new Date().getFullYear()} Luminous Ink by M.L. · Silence, Put Into Words.
            </p>
            <div className="flex items-center gap-5 text-xs text-[#5c564e] dark:text-white/60">
              <Link to="/about" className="hover:text-[#111111] dark:hover:text-white transition-colors">
                About
              </Link>
              <Link to="/dedication" className="hover:text-[#111111] dark:hover:text-white transition-colors">
                Dedication
              </Link>
              <Link to="/library" className="hover:text-[#111111] dark:hover:text-white transition-colors">
                Library
              </Link>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile Floating Bottom App Bar with Frosted Blur */}
      <nav
        aria-label="Mobile app navigation"
        className="lg:hidden fixed bottom-4 inset-x-4 z-40 max-w-md mx-auto rounded-full bg-white/85 dark:bg-[#141414]/85 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.1] shadow-[0_14px_38px_rgba(0,0,0,0.3)] px-3 h-16 flex items-center justify-around"
      >
        <NavLink
          to="/"
          end
          onClick={() => setMoreOpen(false)}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-2xl text-[10px] font-medium transition-all ${
              isActive ? 'text-[#111111] dark:text-white' : 'text-[#6f6a62] dark:text-white/50'
            }`
          }
        >
          <Home className="w-[18px] h-[18px]" />
          <span>Home</span>
        </NavLink>

        <NavLink
          to="/library"
          onClick={() => setMoreOpen(false)}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-2xl text-[10px] font-medium transition-all ${
              isActive ? 'text-[#111111] dark:text-white' : 'text-[#6f6a62] dark:text-white/50'
            }`
          }
        >
          <BookMarked className="w-[18px] h-[18px]" />
          <span>Library</span>
        </NavLink>

        {/* Center Raised Reader Action Button */}
        <Link
          to={
            user
              ? '/read/crimson-trails/chapter-1'
              : '/account?redirect=%2Fread%2Fcrimson-trails%2Fchapter-1'
          }
          onClick={() => setMoreOpen(false)}
          aria-label="Open Reading Room"
          className="-mt-6 w-12 h-12 rounded-full bg-[#111111] dark:bg-white text-white dark:text-black shadow-lg inline-flex items-center justify-center hover:scale-105 active:scale-95 transition-transform duration-200"
        >
          <BookOpen className="w-5 h-5" />
        </Link>

        <NavLink
          to="/poetry"
          onClick={() => setMoreOpen(false)}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-2xl text-[10px] font-medium transition-all ${
              isActive ? 'text-[#111111] dark:text-white' : 'text-[#6f6a62] dark:text-white/50'
            }`
          }
        >
          <Feather className="w-[18px] h-[18px]" />
          <span>Poetry</span>
        </NavLink>

        <button
          type="button"
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-label="More pages"
          aria-expanded={moreOpen}
          className={`flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-2xl text-[10px] font-medium transition-all cursor-pointer ${
            moreOpen ? 'text-[#111111] dark:text-white' : 'text-[#6f6a62] dark:text-white/50'
          }`}
        >
          <MoreHorizontal className="w-[18px] h-[18px]" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Drawer Sheet */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-end justify-center p-4"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="animate-enter w-full max-w-md rounded-3xl bg-white/95 dark:bg-[#141414]/95 backdrop-blur-2xl border border-black/[0.08] dark:border-white/[0.1] p-5 shadow-2xl space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-2 pb-2">
              <span className="text-xs font-medium uppercase tracking-[0.16em] text-[#6f6a62] dark:text-white/60">
                Explore Luminous Ink
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="w-8 h-8 rounded-full bg-black/[0.05] dark:bg-white/[0.08] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {[
              { to: '/lens', label: 'Through My Lens', sub: 'Curated photography albums', icon: Camera },
              { to: '/about', label: 'About M.L.', sub: 'The world behind the words', icon: Info },
              { to: '/dedication', label: 'Dedication', sub: 'In loving memory of Maxwell', icon: Heart },
              {
                to: '/account',
                label: user ? 'User Dashboard' : 'Reader Account',
                sub: user ? `${displayName} · Saved shelf & bookmarks` : 'Sign in to unlock books',
                icon: User
              },
              ...(isAdmin
                ? [
                    {
                      to: '/admin',
                      label: 'Website Admin Dashboard',
                      sub: 'Manage books, chapters & readers',
                      icon: Shield
                    }
                  ]
                : [])
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#FAF8F5] dark:bg-black/60 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-all active:scale-[0.98]"
                >
                  <div className="w-10 h-10 rounded-full bg-black/[0.06] dark:bg-white/[0.1] text-[#111111] dark:text-white inline-flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-[#111111] dark:text-white">
                      {item.label}
                    </span>
                    <span className="block text-xs text-[#6f6a62] dark:text-white/55">
                      {item.sub}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
