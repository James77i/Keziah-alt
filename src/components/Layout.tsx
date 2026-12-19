import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookMarked,
  BookOpen,
  Camera,
  CheckCheck,
  Compass,
  Feather,
  Globe,
  Heart,
  HelpCircle,
  Home,
  Info,
  Lock,
  MessageSquare,
  Moon,
  MoreHorizontal,
  Search,
  Shield,
  Sparkles,
  Sun,
  User,
  X
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { BOOKS } from '../data/catalog';
import {
  fetchSiteMenu,
  getCachedSiteMenu,
  SITE_MENU_UPDATED_EVENT,
  type SiteMenuConfig,
  type SiteNavIconKey
} from '../lib/siteMenu';

function resolveNavIcon(icon: SiteNavIconKey) {
  switch (icon) {
    case 'home':
      return Home;
    case 'library':
      return BookMarked;
    case 'poetry':
      return Feather;
    case 'camera':
      return Camera;
    case 'community':
      return MessageSquare;
    case 'info':
      return Info;
    case 'author':
      return Feather;
    case 'heart':
      return Heart;
    case 'help':
      return HelpCircle;
    case 'user':
      return User;
    case 'sparkles':
      return Sparkles;
    case 'compass':
      return Compass;
    case 'globe':
    default:
      return Globe;
  }
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const {
    user,
    displayName,
    avatarUrl,
    isAdmin,
    unreadMessageCount,
    incomingToast,
    dismissIncomingToast,
    notifications,
    unreadNotificationCount,
    alertToast,
    dismissAlertToast,
    markNotificationRead,
    markAllNotificationsRead
  } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [searchValue, setSearchValue] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [featuredBookIndex, setFeaturedBookIndex] = useState(0);
  const [siteMenu, setSiteMenu] = useState<SiteMenuConfig>(() => getCachedSiteMenu());
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  const isReadingRoom = pathname.startsWith('/read/');
  const isFullWidthStudio = pathname.startsWith('/admin/builder');

  useEffect(() => {
    let active = true;
    fetchSiteMenu().then((loaded) => {
      if (active) setSiteMenu(loaded);
    });
    const onMenuUpdated = (e: Event) => {
      const detail = (e as CustomEvent<SiteMenuConfig>).detail;
      if (detail) setSiteMenu(detail);
    };
    window.addEventListener(SITE_MENU_UPDATED_EVENT, onMenuUpdated);
    return () => {
      active = false;
      window.removeEventListener(SITE_MENU_UPDATED_EVENT, onMenuUpdated);
    };
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setFeaturedBookIndex((prev) => (prev + 1) % BOOKS.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const featuredBook = BOOKS[featuredBookIndex % BOOKS.length];
  const featuredBookHref =
    featuredBook.status === 'coming-soon'
      ? `/books/${featuredBook.slug}`
      : user
        ? featuredBook.chapters[0]
          ? `/read/${featuredBook.slug}/${featuredBook.chapters[0].slug}`
          : `/books/${featuredBook.slug}`
        : `/account?redirect=${encodeURIComponent(`/books/${featuredBook.slug}`)}`;

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = searchValue.trim().slice(0, 120);
    navigate(trimmed ? `/library?q=${encodeURIComponent(trimmed)}` : '/library');
    setMoreOpen(false);
  }

  // Full-width bare viewport for Reading Room & WordPress-style Page Builder
  if (isReadingRoom || isFullWidthStudio) {
    return (
      <div className="min-h-screen w-full overflow-x-clip bg-li-canvas text-[#111111] dark:text-white">
        <main className="w-full min-h-screen">{children}</main>
      </div>
    );
  }

  const userInitial = (displayName || user?.email || 'R').trim().charAt(0).toUpperCase();
  const visibleDynamicNav = siteMenu.items.filter(
    (item) => item.visible && (!item.requiresAuth || Boolean(user))
  );

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-li-canvas text-[#111111] dark:text-white transition-colors duration-300">
      {/* Full-Width Top Bar (Frosted Glass on Scroll) */}
      <header
        className={`sticky top-0 z-40 h-16 transition-all duration-300 ${
          isScrolled
            ? 'bg-li-canvas/75 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_8px_32px_rgba(0,0,0,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.65)]'
            : 'bg-li-canvas'
        }`}
      >
        <div className="h-full px-5 sm:px-8 lg:px-10 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Brand Lockup */}
          <Link
            to="/"
            className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink rounded-full pr-1 sm:pr-2 py-1 hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <img
              src="/logo.png"
              alt={siteMenu.brandName}
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0"
            />
            <span className="font-serif text-[19px] sm:text-[21px] font-semibold tracking-[0.03em] text-[#8a642f] dark:text-[#dfb777] whitespace-nowrap truncate">
              {siteMenu.brandName}
            </span>
          </Link>

          {/* Center: Circular Home Button + Pill Search Bar with Browse Library Shortcut */}
          <div className="hidden sm:flex flex-1 max-w-[540px] items-center justify-center gap-2.5 mx-auto">
            <Link
              to="/"
              aria-label="Home"
              title="Home"
              className={`w-11 h-11 rounded-full inline-flex items-center justify-center shrink-0 transition-all duration-200 active:scale-95 ${
                pathname === '/'
                  ? 'bg-li-accent text-li-accent-fg'
                  : isScrolled
                    ? 'bg-black/[0.07] hover:bg-black/[0.12] text-[#111111] dark:bg-white/[0.1] dark:hover:bg-white/[0.16] dark:text-white backdrop-blur-md'
                    : 'bg-black/[0.06] hover:bg-black/[0.1] text-[#111111] dark:bg-[#1a1a1a] dark:hover:bg-[#242424] dark:text-white'
              }`}
            >
              <Home className="w-[18px] h-[18px]" />
            </Link>

            <form
              onSubmit={handleSearchSubmit}
              className={`flex-1 min-w-0 flex items-center h-11 rounded-full px-4 transition-all duration-300 focus-within:ring-2 focus-within:ring-black/20 dark:focus-within:ring-white/30 ${
                isScrolled
                  ? 'bg-black/[0.07] hover:bg-black/[0.11] dark:bg-white/[0.09] dark:hover:bg-white/[0.14] backdrop-blur-md'
                  : 'bg-black/[0.05] hover:bg-black/[0.08] dark:bg-[#1a1a1a] dark:hover:bg-[#222222]'
              }`}
            >
              <Search className="w-[18px] h-[18px] text-[#6f6a62] dark:text-white/60 shrink-0 pointer-events-none" />
              <input
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="What do you want to read?"
                aria-label="What do you want to read?"
                className="flex-1 min-w-0 bg-transparent px-3 text-sm text-[#111111] dark:text-white placeholder:text-[#6f6a62] dark:placeholder:text-white/55 focus:outline-none"
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => setSearchValue('')}
                  aria-label="Clear search"
                  className="p-1 rounded-full text-[#6f6a62] hover:text-[#111111] dark:text-white/55 dark:hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <span
                aria-hidden="true"
                className="h-5 w-px bg-black/15 dark:bg-white/15 mx-2 shrink-0"
              />
              <Link
                to="/library"
                aria-label="Browse Library"
                title="Browse Library"
                className={`p-1 rounded-full transition-colors shrink-0 ${
                  pathname === '/library'
                    ? 'text-li-accent-strong'
                    : 'text-[#6f6a62] hover:text-[#111111] dark:text-white/65 dark:hover:text-white'
                }`}
              >
                <BookMarked className="w-[18px] h-[18px]" />
              </Link>
            </form>
          </div>

          {/* Right: Action & Profile Zone */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              to="/library"
              aria-label="Search library"
              className={`sm:hidden w-9 h-9 rounded-full inline-flex items-center justify-center text-[#5c564e] dark:text-white/85 transition-colors ${
                isScrolled
                  ? 'bg-black/[0.07] dark:bg-white/[0.1] backdrop-blur-md'
                  : 'bg-black/[0.05] dark:bg-[#1a1a1a]'
              }`}
            >
              <Search className="w-4 h-4" />
            </Link>

            {isAdmin && (
              <Link
                to="/admin"
                title="Website Admin Dashboard"
                className={`hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium text-[#111111] dark:text-white whitespace-nowrap shrink-0 transition-colors ${
                  isScrolled
                    ? 'bg-black/[0.07] hover:bg-black/[0.12] dark:bg-white/[0.09] dark:hover:bg-white/[0.15] backdrop-blur-md'
                    : 'bg-black/[0.05] hover:bg-black/[0.09] dark:bg-[#1a1a1a] dark:hover:bg-[#242424]'
                }`}
              >
                <Shield className="w-3.5 h-3.5 text-li-accent-strong" />
                <span>Admin</span>
              </Link>
            )}

            {/* In-App Notifications Bell */}
            {user && (
              <div ref={notifContainerRef} className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                  title="Notifications"
                  className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full inline-flex items-center justify-center text-[#5c564e] hover:text-[#111111] dark:text-white/80 dark:hover:text-white transition-all duration-200 active:scale-95 cursor-pointer shrink-0 ${
                    isScrolled
                      ? 'bg-black/[0.07] hover:bg-black/[0.12] dark:bg-white/[0.09] dark:hover:bg-white/[0.15] backdrop-blur-md'
                      : 'bg-black/[0.05] hover:bg-black/[0.09] dark:bg-[#1a1a1a] dark:hover:bg-[#242424]'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotificationCount + unreadMessageCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-li-accent text-li-accent-fg text-[10px] font-bold inline-flex items-center justify-center tabular-nums shadow-sm">
                      {unreadNotificationCount + unreadMessageCount > 99
                        ? '99+'
                        : unreadNotificationCount + unreadMessageCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="animate-enter absolute right-0 mt-2 w-[320px] sm:w-[360px] rounded-2xl bg-white dark:bg-[#161616] shadow-[0_18px_48px_rgba(0,0,0,0.22)] dark:shadow-[0_18px_52px_rgba(0,0,0,0.8)] overflow-hidden z-50">
                    <div className="px-4 py-3 bg-black/[0.025] dark:bg-white/[0.03] flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#111111] dark:text-white">
                          Notifications
                        </p>
                        <p className="text-[11px] text-[#6f6a62] dark:text-white/55">
                          {unreadNotificationCount > 0
                            ? `${unreadNotificationCount} unread alert${unreadNotificationCount === 1 ? '' : 's'}`
                            : 'All caught up'}
                        </p>
                      </div>
                      {unreadNotificationCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllNotificationsRead()}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-li-accent-strong hover:bg-li-accent/12 cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>Mark all</span>
                        </button>
                      )}
                    </div>

                    <div className="max-h-[360px] overflow-y-auto divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                      {unreadMessageCount > 0 && (
                        <Link
                          to="/community"
                          onClick={() => setNotifOpen(false)}
                          className="flex items-start gap-3 px-4 py-3 bg-emerald-500/8 hover:bg-emerald-500/14 transition-colors"
                        >
                          <span className="w-8 h-8 rounded-full bg-[#22c55e] text-white dark:text-black inline-flex items-center justify-center shrink-0 mt-0.5">
                            <MessageSquare className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#111111] dark:text-white">
                              {unreadMessageCount} unread encrypted message
                              {unreadMessageCount === 1 ? '' : 's'}
                            </p>
                            <p className="text-[11px] text-[#5c564e] dark:text-white/65">
                              Open Community inbox to decrypt and reply
                            </p>
                          </div>
                        </Link>
                      )}

                      {notifications.length === 0 ? (
                        <div className="px-4 py-10 text-center text-xs text-[#6f6a62] dark:text-white/55">
                          Role assignments, order updates, and messages will appear here.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.read) void markNotificationRead(n.id);
                              setNotifOpen(false);
                              if (n.link && n.link.startsWith('/')) {
                                navigate(n.link);
                              }
                            }}
                            className={`w-full text-left flex items-start gap-3 px-4 py-3 hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition-colors cursor-pointer ${
                              n.read ? 'opacity-75' : 'bg-li-accent/[0.07]'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                                n.read ? 'bg-transparent' : 'bg-li-accent'
                              }`}
                            />
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                                  {n.title}
                                </p>
                                <span className="text-[10px] text-[#8c857a] shrink-0">
                                  {new Date(n.created_at).toLocaleDateString(undefined, {
                                    month: 'short',
                                    day: 'numeric'
                                  })}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#5c564e] dark:text-white/65 leading-snug line-clamp-2">
                                {n.body}
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full inline-flex items-center justify-center text-[#5c564e] hover:text-[#111111] dark:text-white/80 dark:hover:text-white transition-all duration-200 active:scale-95 cursor-pointer shrink-0 ${
                isScrolled
                  ? 'bg-black/[0.07] hover:bg-black/[0.12] dark:bg-white/[0.09] dark:hover:bg-white/[0.15] backdrop-blur-md'
                  : 'bg-black/[0.05] hover:bg-black/[0.09] dark:bg-[#1a1a1a] dark:hover:bg-[#242424]'
              }`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <Link
                to="/account"
                aria-label={`${displayName} · User Dashboard`}
                title={`${displayName} · User Dashboard`}
                className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full p-1 sm:p-1.5 inline-flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 shrink-0 ${
                  isScrolled
                    ? 'bg-black/[0.08] hover:bg-black/[0.13] dark:bg-white/[0.12] dark:hover:bg-white/[0.18] backdrop-blur-md'
                    : 'bg-black/[0.06] hover:bg-black/[0.1] dark:bg-[#1f1f1f] dark:hover:bg-[#2a2a2a]'
                }`}
              >
                {avatarUrl && failedAvatarUrl !== avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedAvatarUrl(avatarUrl)}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <span className="w-full h-full rounded-full bg-li-accent text-li-accent-fg text-xs font-bold inline-flex items-center justify-center">
                    {userInitial}
                  </span>
                )}
              </Link>
            ) : (
              <Link
                to="/account"
                aria-label="Sign In or Create Account"
                title="Sign In / Reader Account"
                className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full p-1 sm:p-1.5 inline-flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 shrink-0 ${
                  isScrolled
                    ? 'bg-black/[0.08] hover:bg-black/[0.13] dark:bg-white/[0.12] dark:hover:bg-white/[0.18] backdrop-blur-md'
                    : 'bg-black/[0.06] hover:bg-black/[0.1] dark:bg-[#1f1f1f] dark:hover:bg-[#2a2a2a]'
                }`}
              >
                <span className="w-full h-full rounded-full bg-li-accent text-li-accent-fg inline-flex items-center justify-center">
                  <User className="w-4 h-4" />
                </span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Body Row Below Full-Width Header */}
      <div className="flex-1 flex min-h-0">
        {/* Desktop Left Sidebar Rail */}
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 sticky top-16 h-[calc(100vh-4rem)] p-4 pr-0">
          <div className="h-full rounded-xl bg-li-sidebar shadow-xs dark:shadow-none px-3.5 py-5 flex flex-col justify-between overflow-y-auto">
            <div>
              <p className="px-3 text-[11px] font-medium uppercase tracking-[0.16em] text-li-accent-strong">
                {siteMenu.sidebarTitle}
              </p>

              <nav aria-label="Sidebar navigation" className="mt-3 space-y-1">
                {visibleDynamicNav.map((item) => {
                  const Icon = resolveNavIcon(item.icon);
                  const isExternal = /^https?:\/\//i.test(item.to);
                  if (isExternal) {
                    return (
                      <a
                        key={item.id}
                        href={item.to}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[14px] font-medium transition-all duration-200 text-[#5c564e] hover:bg-black/[0.04] hover:text-[#111111] dark:text-white/65 dark:hover:bg-white/[0.07] dark:hover:text-li-accent-strong"
                      >
                        <Icon className="w-[17px] h-[17px] shrink-0" />
                        <span className="truncate flex-1">{item.label}</span>
                      </a>
                    );
                  }
                  return (
                    <NavLink
                      key={item.id}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[14px] font-medium transition-all duration-200 active:scale-[0.98] ${
                          isActive
                            ? 'bg-li-accent text-li-accent-fg shadow-sm'
                            : 'text-[#5c564e] hover:bg-black/[0.04] hover:text-[#111111] dark:text-white/65 dark:hover:bg-white/[0.07] dark:hover:text-li-accent-strong'
                        }`
                      }
                    >
                      <Icon className="w-[17px] h-[17px] shrink-0" />
                      <span className="truncate flex-1">{item.label}</span>
                      {item.to === '/community' && unreadMessageCount > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#22c55e] text-white dark:text-black text-[11px] font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                          {unreadMessageCount > 99 ? '99+' : unreadMessageCount}
                        </span>
                      )}
                    </NavLink>
                  );
                })}

                {/* Always keep Account & Admin pinned so owners never lose access */}
                <NavLink
                  to="/account"
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[14px] font-medium transition-all duration-200 active:scale-[0.98] ${
                      isActive
                        ? 'bg-li-accent text-li-accent-fg shadow-sm'
                        : 'text-[#5c564e] hover:bg-black/[0.04] hover:text-[#111111] dark:text-white/65 dark:hover:bg-white/[0.07] dark:hover:text-li-accent-strong'
                    }`
                  }
                >
                  <User className="w-[17px] h-[17px] shrink-0" />
                  <span className="truncate flex-1">
                    {user ? 'User Dashboard' : 'Reader Account'}
                  </span>
                </NavLink>

                {isAdmin && (
                  <NavLink
                    to="/admin"
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[14px] font-medium transition-all duration-200 active:scale-[0.98] ${
                        isActive
                          ? 'bg-li-accent text-li-accent-fg shadow-sm'
                          : 'text-[#5c564e] hover:bg-black/[0.04] hover:text-[#111111] dark:text-white/65 dark:hover:bg-white/[0.07] dark:hover:text-li-accent-strong'
                      }`
                    }
                  >
                    <Shield className="w-[17px] h-[17px] shrink-0" />
                    <span className="truncate flex-1">Admin Dashboard</span>
                  </NavLink>
                )}
              </nav>
            </div>

            {/* Sidebar Alternating Featured Book Card */}
            <Link
              to={featuredBookHref}
              className="mt-4 group rounded-lg bg-[#F2F3F5] dark:bg-[#161616] p-3.5 flex items-center gap-3 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300"
            >
              <img
                src={featuredBook.cover}
                alt={`${featuredBook.title} cover`}
                className="w-10 aspect-[2/3] rounded-md object-cover shrink-0 shadow-sm group-hover:scale-105 transition-transform duration-300"
              />
              <div className="min-w-0 flex-1">
                <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.12em] text-li-accent-strong">
                  {!user && featuredBook.status === 'available' && <Lock className="w-2.5 h-2.5" />}
                  <span>
                    {featuredBook.status === 'coming-soon'
                      ? 'Upcoming'
                      : user
                        ? 'Reading Room'
                        : 'Account Required'}
                  </span>
                </span>
                <span className="block text-xs font-medium text-[#111111] dark:text-white truncate">
                  {featuredBook.title}
                </span>
                <span className="block text-[11px] font-medium text-li-accent-strong">
                  {featuredBook.status === 'coming-soon'
                    ? 'Preview book →'
                    : user
                      ? 'Open book →'
                      : 'Sign in to read →'}
                </span>
              </div>
            </Link>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          <main className="flex-1 min-w-0 pb-24 lg:pb-12">{children}</main>

          <footer className="hidden lg:block bg-li-footer/80 backdrop-blur-md">
            <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-8 flex items-center justify-between gap-6">
              <p className="text-xs text-[#6f6a62] dark:text-white/50">
                © {new Date().getFullYear()}{' '}
                <span className="font-medium text-[#8a642f] dark:text-[#dfb777]">
                  {siteMenu.brandName} by M.L.
                </span>{' '}
                · {siteMenu.tagline}
              </p>
              <div className="flex flex-wrap items-center gap-5 text-xs text-[#5c564e] dark:text-white/60">
                {visibleDynamicNav.slice(0, 5).map((item) =>
                  /^https?:\/\//i.test(item.to) ? (
                    <a
                      key={item.id}
                      href={item.to}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-li-accent-strong transition-colors"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <Link
                      key={item.id}
                      to={item.to}
                      className="hover:text-li-accent-strong transition-colors"
                    >
                      {item.label}
                    </Link>
                  )
                )}
                <Link to="/privacy" className="hover:text-li-accent-strong transition-colors">
                  Privacy Policy
                </Link>
                <Link to="/terms" className="hover:text-li-accent-strong transition-colors">
                  Terms of Service
                </Link>
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* Mobile Floating Bottom App Bar with Frosted Blur */}
      <nav
        aria-label="Mobile app navigation"
        className="lg:hidden fixed bottom-4 inset-x-4 z-40 max-w-md mx-auto rounded-xl bg-white dark:bg-[#141414]/90 backdrop-blur-2xl shadow-[0_14px_38px_rgba(0,0,0,0.3)] px-3 h-16 flex items-center justify-around"
      >
        <NavLink
          to="/"
          end
          onClick={() => setMoreOpen(false)}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-lg text-[10px] font-medium transition-all ${
              isActive ? 'text-li-accent-strong' : 'text-[#6f6a62] dark:text-white/50'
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
            `flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-lg text-[10px] font-medium transition-all ${
              isActive ? 'text-li-accent-strong' : 'text-[#6f6a62] dark:text-white/50'
            }`
          }
        >
          <BookMarked className="w-[18px] h-[18px]" />
          <span>Library</span>
        </NavLink>

        <Link
          to={featuredBookHref}
          onClick={() => setMoreOpen(false)}
          aria-label="Open Reading Room"
          className="-mt-6 w-12 h-12 rounded-full bg-li-accent text-li-accent-fg shadow-lg inline-flex items-center justify-center hover:scale-105 active:scale-95 transition-transform duration-200"
        >
          <BookOpen className="w-5 h-5" />
        </Link>

        <NavLink
          to="/poetry"
          onClick={() => setMoreOpen(false)}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-lg text-[10px] font-medium transition-all ${
              isActive ? 'text-li-accent-strong' : 'text-[#6f6a62] dark:text-white/50'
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
          className={`relative flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-lg text-[10px] font-medium transition-all cursor-pointer ${
            moreOpen ? 'text-li-accent-strong' : 'text-[#6f6a62] dark:text-white/50'
          }`}
        >
          <span className="relative inline-flex">
            <MoreHorizontal className="w-[18px] h-[18px]" />
            {unreadMessageCount + unreadNotificationCount > 0 && (
              <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#22c55e] text-white dark:text-black text-[9px] font-bold inline-flex items-center justify-center tabular-nums">
                {unreadMessageCount + unreadNotificationCount > 9
                  ? '9+'
                  : unreadMessageCount + unreadNotificationCount}
              </span>
            )}
          </span>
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
            className="animate-enter w-full max-w-md rounded-xl bg-white/95 dark:bg-[#141414]/95 backdrop-blur-2xl p-5 shadow-2xl space-y-2 max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-2 pb-2">
              <span className="text-xs font-medium uppercase tracking-[0.16em] text-li-accent-strong">
                Explore {siteMenu.brandName}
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

            {visibleDynamicNav.map((item) => {
              const Icon = resolveNavIcon(item.icon);
              const isExternal = /^https?:\/\//i.test(item.to);
              const content = (
                <>
                  <div className="w-10 h-10 rounded-full bg-li-accent/15 text-li-accent-strong inline-flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-[#111111] dark:text-white truncate">
                      {item.label}
                    </span>
                    <span className="block text-xs text-[#6f6a62] dark:text-white/55 truncate">
                      {item.to}
                    </span>
                  </div>
                  {item.to === '/community' && unreadMessageCount > 0 && (
                    <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#22c55e] text-white dark:text-black text-[11px] font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                      {unreadMessageCount > 99 ? '99+' : unreadMessageCount}
                    </span>
                  )}
                </>
              );
              return isExternal ? (
                <a
                  key={item.id}
                  href={item.to}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-3.5 p-3 rounded-lg bg-li-canvas/60 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-all"
                >
                  {content}
                </a>
              ) : (
                <Link
                  key={item.id}
                  to={item.to}
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-3.5 p-3 rounded-lg bg-li-canvas/60 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-all"
                >
                  {content}
                </Link>
              );
            })}

            <Link
              to="/account"
              onClick={() => setMoreOpen(false)}
              className="flex items-center gap-3.5 p-3 rounded-lg bg-li-canvas/60 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-all"
            >
              <div className="w-10 h-10 rounded-full bg-li-accent/15 text-li-accent-strong inline-flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-[#111111] dark:text-white">
                  {user ? 'User Dashboard' : 'Reader Account'}
                </span>
                <span className="block text-xs text-[#6f6a62] dark:text-white/55">
                  {user ? `${displayName} · Saved shelf & bookmarks` : 'Sign in to unlock books'}
                </span>
              </div>
            </Link>

            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3.5 p-3 rounded-lg bg-li-canvas/60 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-all"
              >
                <div className="w-10 h-10 rounded-full bg-li-accent/15 text-li-accent-strong inline-flex items-center justify-center shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-[#111111] dark:text-white">
                    Website Admin Dashboard
                  </span>
                  <span className="block text-xs text-[#6f6a62] dark:text-white/55">
                    Manage books, chapters, pages &amp; readers
                  </span>
                </div>
              </Link>
            )}

            <div className="pt-2 flex items-center justify-center gap-4 text-xs text-[#6f6a62] dark:text-white/55">
              <Link
                to="/privacy"
                onClick={() => setMoreOpen(false)}
                className="hover:text-li-accent-strong transition-colors"
              >
                Privacy Policy
              </Link>
              <span aria-hidden="true">·</span>
              <Link
                to="/terms"
                onClick={() => setMoreOpen(false)}
                className="hover:text-li-accent-strong transition-colors"
              >
                Terms of Service
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Floating Role / System / Alert Notification Toast */}
      {user && alertToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-4 sm:right-6 z-50 w-[calc(100%-2rem)] max-w-sm animate-enter"
        >
          <div className="rounded-xl bg-[#141210] text-white shadow-[0_16px_44px_rgba(0,0,0,0.45)] p-3.5 flex items-start gap-3">
            <span className="w-9 h-9 rounded-full bg-li-accent text-li-accent-fg inline-flex items-center justify-center shrink-0">
              {alertToast.type === 'admin_role' ? (
                <Shield className="w-4 h-4" />
              ) : (
                <Bell className="w-4 h-4" />
              )}
            </span>
            <button
              type="button"
              onClick={() => {
                void markNotificationRead(alertToast.id);
                const link = alertToast.link;
                dismissAlertToast();
                if (link && link.startsWith('/')) navigate(link);
              }}
              className="min-w-0 flex-1 text-left cursor-pointer"
            >
              <p className="text-xs font-semibold text-[#dfb777] truncate">{alertToast.title}</p>
              <p className="mt-0.5 text-xs text-white/80 line-clamp-2 leading-snug">
                {alertToast.body}
              </p>
            </button>
            <button
              type="button"
              onClick={dismissAlertToast}
              aria-label="Dismiss notification"
              className="p-1 rounded-full text-white/60 hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Floating WhatsApp/Telegram-style Incoming Message Notification Bubble */}
      {user && incomingToast && !alertToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-4 sm:right-6 z-50 w-[calc(100%-2rem)] max-w-sm animate-enter"
        >
          <div className="rounded-xl bg-white dark:bg-[#181818] shadow-[0_14px_40px_rgba(0,0,0,0.22)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.75)] p-3.5 flex items-center gap-3">
            <Link
              to={`/community?room=${encodeURIComponent(incomingToast.roomId)}`}
              onClick={dismissIncomingToast}
              className="flex items-center gap-3 min-w-0 flex-1"
            >
              {incomingToast.senderAvatar ? (
                <img
                  src={incomingToast.senderAvatar}
                  alt={incomingToast.senderName}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover shrink-0"
                />
              ) : (
                <span className="w-10 h-10 rounded-full bg-[#22c55e] text-white dark:text-black text-xs font-bold inline-flex items-center justify-center shrink-0">
                  {incomingToast.senderName.charAt(0).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                    {incomingToast.senderName}
                  </p>
                  <span className="text-[10px] font-semibold text-[#16a34a] dark:text-[#4ade80] shrink-0">
                    New message
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#5c564e] dark:text-white/70 truncate">
                  {incomingToast.preview}
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={dismissIncomingToast}
              aria-label="Dismiss message notification"
              className="p-1.5 rounded-full text-[#6f6a62] hover:bg-black/[0.06] dark:text-white/55 dark:hover:bg-white/[0.1] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
