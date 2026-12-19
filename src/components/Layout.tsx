import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookMarked,
  BookOpen,
  Camera,
  CheckCheck,
  Feather,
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
  Sun,
  User,
  X
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { BOOKS } from '../data/catalog';
import { EmojiText } from './WhatsAppEmoji';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';
import {
  dismissDeviceNotifPrompt,
  getDeviceNotificationPermission,
  isDeviceNotifPromptDismissed,
  isDeviceNotificationsSupported,
  isMobileDevice,
  requestDeviceNotificationPermission,
  showDeviceNotification,
  subscribePermissionChange,
  type DeviceNotificationStatus
} from '../lib/deviceNotifications';

const BRAND_NAME = 'Luminous Ink';
const BRAND_TAGLINE = 'Silence, Put Into Words';
const SIDEBAR_TITLE = 'Explore';

const NAV_ITEMS: Array<{
  id: string;
  label: string;
  to: string;
  icon: typeof Home;
  requiresAuth?: boolean;
}> = [
  { id: 'home', label: 'Today', to: '/', icon: Home },
  { id: 'library', label: 'Library', to: '/library', icon: BookMarked },
  { id: 'poetry', label: 'Poetry Room', to: '/poetry', icon: Feather },
  { id: 'lens', label: 'Through My Lens', to: '/lens', icon: Camera },
  { id: 'community', label: 'Community', to: '/community', icon: MessageSquare },
  { id: 'about', label: 'About', to: '/about', icon: Info },
  { id: 'author', label: 'Meet the Author', to: '/author', icon: Feather },
  { id: 'dedication', label: 'Dedication', to: '/dedication', icon: Heart },
  { id: 'support', label: 'Help & FAQs', to: '/support', icon: HelpCircle, requiresAuth: true }
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const {
    user,
    displayName,
    avatarUrl,
    isAdmin,
    unreadMessageCount,
    unreadChatPreviews,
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
  const [devicePerm, setDevicePerm] = useState<DeviceNotificationStatus>(
    getDeviceNotificationPermission
  );
  const [notifPromptDismissed, setNotifPromptDismissed] = useState<boolean>(
    isDeviceNotifPromptDismissed
  );
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  const isReadingRoom = pathname.startsWith('/read/');
  const isStandaloneFeedback = pathname === '/feedback';

  useEffect(() => {
    const syncPerm = () => setDevicePerm(getDeviceNotificationPermission());
    const unsub = subscribePermissionChange(syncPerm);
    window.addEventListener('focus', syncPerm);
    return () => {
      unsub();
      window.removeEventListener('focus', syncPerm);
    };
  }, []);

  useEffect(() => {
    const handleSafeNav = (rawUrl: unknown) => {
      if (typeof rawUrl !== 'string') return;
      if (rawUrl.startsWith('/') && !rawUrl.startsWith('//')) {
        setNotifOpen(false);
        setMoreOpen(false);
        navigate(rawUrl);
      }
    };

    const onSwMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'LUMINOUS_NAVIGATE') {
        handleSafeNav(event.data.url);
      }
    };

    const onWindowNav = (event: Event) => {
      const custom = event as CustomEvent<{ url?: string }>;
      handleSafeNav(custom.detail?.url);
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }
    window.addEventListener('luminous-sw-navigate', onWindowNav);

    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
      window.removeEventListener('luminous-sw-navigate', onWindowNav);
    };
  }, [navigate]);

  async function handleEnableDeviceNotifications() {
    const nextPerm = await requestDeviceNotificationPermission();
    setDevicePerm(nextPerm);
    if (nextPerm === 'granted') {
      dismissDeviceNotifPrompt();
      setNotifPromptDismissed(true);
      await showDeviceNotification({
        title: 'Luminous Ink Notifications Active',
        body: 'New messages and updates will now alert your notification bar.',
        url: '/community',
        tag: 'luminous-alerts-ready',
        ignorePreference: true
      });
    }
  }

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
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

  // Full-width bare viewport for Reading Room & standalone /feedback link
  if (isReadingRoom || isStandaloneFeedback) {
    return (
      <div className="min-h-screen w-full overflow-x-clip bg-li-canvas text-[#111111] dark:text-white">
        <main className="w-full min-h-screen">{children}</main>
        {isReadingRoom && <OfflineIndicator />}
      </div>
    );
  }

  const userInitial = (displayName || user?.email || 'R').trim().charAt(0).toUpperCase();
  const visibleNavItems = NAV_ITEMS.filter((item) => !item.requiresAuth || Boolean(user));

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-li-canvas text-[#111111] dark:text-white transition-colors duration-300">
      {/* Full-Width Top Bar */}
      <header
        className={`sticky top-0 z-40 h-16 bg-li-canvas transition-shadow duration-200 ${
          isScrolled
            ? 'shadow-[0_1px_0_rgba(0,0,0,0.08)] dark:shadow-[0_1px_0_rgba(255,255,255,0.08)]'
            : ''
        }`}
      >
        <div className="h-full px-5 sm:px-8 lg:px-10 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Brand Lockup */}
          <Link
            to="/"
            className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink py-1 hover:opacity-85 transition-opacity whitespace-nowrap"
          >
            <img
              src="/logo.png"
              alt={BRAND_NAME}
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0"
            />
            <span className="font-serif text-[20px] sm:text-[22px] font-semibold tracking-[0.01em] text-[#8a642f] dark:text-[#dfb777] whitespace-nowrap truncate">
              {BRAND_NAME}
            </span>
          </Link>

          {/* Center: Clean Editorial Search Field */}
          <div className="hidden sm:flex flex-1 max-w-[460px] items-center justify-center gap-2 mx-auto">
            <form
              onSubmit={handleSearchSubmit}
              className="flex-1 min-w-0 flex items-center h-10 rounded-lg px-3.5 bg-black/[0.045] hover:bg-black/[0.065] dark:bg-white/[0.06] dark:hover:bg-white/[0.09] transition-colors focus-within:ring-2 focus-within:ring-li-accent/35"
            >
              <Search className="w-4 h-4 text-[#6f6a62] dark:text-white/55 shrink-0 pointer-events-none" />
              <input
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Search books, genres, or themes"
                aria-label="Search books, genres, or themes"
                className="flex-1 min-w-0 bg-transparent px-2.5 text-sm text-[#111111] dark:text-white placeholder:text-[#6f6a62] dark:placeholder:text-white/45 focus:outline-none"
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => setSearchValue('')}
                  aria-label="Clear search"
                  className="p-1 rounded-md text-[#6f6a62] hover:text-[#111111] dark:text-white/55 dark:hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <span
                aria-hidden="true"
                className="h-4 w-px bg-black/12 dark:bg-white/12 mx-2 shrink-0"
              />
              <Link
                to="/library"
                aria-label="Browse Library"
                title="Browse Library"
                className={`p-1 rounded-md transition-colors shrink-0 ${
                  pathname === '/library'
                    ? 'text-li-accent-strong'
                    : 'text-[#6f6a62] hover:text-[#111111] dark:text-white/60 dark:hover:text-white'
                }`}
              >
                <BookMarked className="w-4 h-4" />
              </Link>
            </form>
          </div>

          {/* Right: Action & Profile Zone */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/library"
              aria-label="Search library"
              className="sm:hidden w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#5c564e] dark:text-white/80 bg-black/[0.045] dark:bg-white/[0.06] transition-colors"
            >
              <Search className="w-4 h-4" />
            </Link>

            <PWAInstallButton variant="header" />

            {isAdmin && (
              <Link
                to="/admin"
                title="Website Admin Dashboard"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#111111] dark:text-white bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] whitespace-nowrap shrink-0 transition-colors"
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
                  className="relative w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#5c564e] hover:text-[#111111] dark:text-white/75 dark:hover:text-white bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] transition-colors cursor-pointer shrink-0"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotificationCount + unreadMessageCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-li-accent text-li-accent-fg text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                      {unreadNotificationCount + unreadMessageCount > 99
                        ? '99+'
                        : unreadNotificationCount + unreadMessageCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="animate-enter fixed inset-x-3 top-[68px] sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-[360px] rounded-xl sm:rounded-lg bg-white dark:bg-[#161616] shadow-[0_14px_38px_rgba(0,0,0,0.22)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.75)] overflow-hidden z-50">
                    <div className="px-4 py-3 bg-black/[0.025] dark:bg-white/[0.03] flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#111111] dark:text-white">
                          Notifications
                        </p>
                        <p className="text-[11px] text-[#6f6a62] dark:text-white/55">
                          {unreadNotificationCount + unreadMessageCount > 0
                            ? `${unreadNotificationCount + unreadMessageCount} unread notification${
                                unreadNotificationCount + unreadMessageCount === 1 ? '' : 's'
                              }`
                            : 'All caught up'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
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
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          aria-label="Close notifications"
                          className="sm:hidden p-1 rounded-lg text-[#6f6a62] hover:bg-black/[0.06] dark:text-white/55 dark:hover:bg-white/[0.08] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="max-h-[calc(100dvh-13rem)] sm:max-h-[360px] overflow-y-auto divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                      {isDeviceNotificationsSupported() && devicePerm === 'default' && (
                        <div className="px-4 py-2.5 bg-li-accent/12 flex items-center justify-between gap-2.5">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#111111] dark:text-white">
                              Phone notification bar alerts
                            </p>
                            <p className="text-[11px] text-[#5c564e] dark:text-white/65">
                              Get alerted on your device for new chats &amp; updates
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleEnableDeviceNotifications()}
                            className="shrink-0 rounded-lg bg-li-accent text-li-accent-fg px-3 py-1.5 text-[11px] font-semibold hover:bg-li-accent-hover transition-colors cursor-pointer"
                          >
                            Turn on
                          </button>
                        </div>
                      )}

                      {isDeviceNotificationsSupported() && devicePerm === 'denied' && (
                        <div className="px-4 py-2 bg-black/[0.03] dark:bg-white/[0.04] text-[11px] text-[#6f6a62] dark:text-white/55">
                          Device alerts are blocked — allow notifications in browser/app settings.
                        </div>
                      )}

                      {unreadChatPreviews.map((msg) => {
                        const isGroupLike = msg.roomKind !== 'dm';
                        return (
                          <Link
                            key={msg.id}
                            to={`/community?room=${encodeURIComponent(msg.roomId)}`}
                            onClick={() => setNotifOpen(false)}
                            className="flex items-start gap-3 px-4 py-3 bg-emerald-500/[0.07] hover:bg-emerald-500/[0.13] transition-colors"
                          >
                            {msg.senderAvatar ? (
                              <img
                                src={msg.senderAvatar}
                                alt={msg.senderName}
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded-full object-cover shrink-0 mt-0.5"
                              />
                            ) : (
                              <span className="w-8 h-8 rounded-full bg-[#22c55e] text-white dark:text-black text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                                {msg.senderName.charAt(0).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                                  {isGroupLike ? msg.roomName : msg.senderName}
                                </p>
                                <span className="text-[10px] text-[#8c857a] shrink-0">
                                  {new Date(msg.createdAt).toLocaleTimeString(undefined, {
                                    hour: 'numeric',
                                    minute: '2-digit'
                                  })}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#5c564e] dark:text-white/70 leading-snug line-clamp-2">
                                {isGroupLike ? `${msg.senderName}: ` : ''}
                                <EmojiText text={msg.preview} emojiSize={13} />
                              </p>
                            </div>
                          </Link>
                        );
                      })}

                      {unreadMessageCount > unreadChatPreviews.length && (
                        <Link
                          to="/community"
                          onClick={() => setNotifOpen(false)}
                          className="block px-4 py-2 text-center text-[11px] font-medium text-li-accent-strong bg-emerald-500/[0.05] hover:bg-emerald-500/[0.1] transition-colors"
                        >
                          Open Community ({unreadMessageCount} unread messages)
                        </Link>
                      )}

                      {notifications.length === 0 && unreadChatPreviews.length === 0 ? (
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
              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#5c564e] hover:text-[#111111] dark:text-white/75 dark:hover:text-white bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <Link
                to="/account"
                aria-label={`${displayName} · User Dashboard`}
                title={`${displayName} · User Dashboard`}
                className="w-9 h-9 rounded-full overflow-hidden inline-flex items-center justify-center transition-opacity hover:opacity-85 shrink-0"
              >
                {avatarUrl && failedAvatarUrl !== avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedAvatarUrl(avatarUrl)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="w-full h-full bg-li-accent text-li-accent-fg text-xs font-semibold inline-flex items-center justify-center">
                    {userInitial}
                  </span>
                )}
              </Link>
            ) : (
              <Link
                to="/account"
                aria-label="Sign In or Create Account"
                title="Sign In / Reader Account"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-li-accent text-li-accent-fg hover:bg-li-accent-hover text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign in</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Body Row Below Full-Width Header */}
      <div className="flex-1 flex min-h-0">
        {/* Desktop Left Sidebar Rail */}
        <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 sticky top-16 h-[calc(100vh-4rem)] bg-li-sidebar">
          <div className="h-full px-4 py-6 flex flex-col justify-between overflow-y-auto">
            <div>
              <p className="px-3 text-xs font-medium text-[#6f6a62] dark:text-white/45">
                {SIDEBAR_TITLE}
              </p>

              <nav aria-label="Sidebar navigation" className="mt-2.5 space-y-0.5">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.id}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 py-2 rounded-md text-[14px] transition-colors ${
                          isActive
                            ? 'bg-li-accent/14 text-li-accent-strong font-medium'
                            : 'text-[#524c44] hover:bg-black/[0.04] hover:text-[#111111] dark:text-white/65 dark:hover:bg-white/[0.06] dark:hover:text-white'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate flex-1">{item.label}</span>
                      {item.to === '/community' && unreadMessageCount > 0 && (
                        <span className="min-w-[19px] h-[19px] px-1.5 rounded-full bg-[#22c55e] text-white dark:text-black text-[10px] font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                          {unreadMessageCount > 99 ? '99+' : unreadMessageCount}
                        </span>
                      )}
                    </NavLink>
                  );
                })}

                <div className="my-3 h-px bg-black/[0.07] dark:bg-white/[0.08] mx-3" />

                <NavLink
                  to="/account"
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-md text-[14px] transition-colors ${
                      isActive
                        ? 'bg-li-accent/14 text-li-accent-strong font-medium'
                        : 'text-[#524c44] hover:bg-black/[0.04] hover:text-[#111111] dark:text-white/65 dark:hover:bg-white/[0.06] dark:hover:text-white'
                    }`
                  }
                >
                  <User className="w-4 h-4 shrink-0" />
                  <span className="truncate flex-1">
                    {user ? 'User Dashboard' : 'Reader Account'}
                  </span>
                </NavLink>

                {isAdmin && (
                  <NavLink
                    to="/admin"
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-md text-[14px] transition-colors ${
                        isActive
                          ? 'bg-li-accent/14 text-li-accent-strong font-medium'
                          : 'text-[#524c44] hover:bg-black/[0.04] hover:text-[#111111] dark:text-white/65 dark:hover:bg-white/[0.06] dark:hover:text-white'
                      }`
                    }
                  >
                    <Shield className="w-4 h-4 shrink-0" />
                    <span className="truncate flex-1">Admin Dashboard</span>
                  </NavLink>
                )}
              </nav>
            </div>

            {/* Sidebar Featured Book Link */}
            <Link
              to={featuredBookHref}
              className="mt-6 group rounded-lg bg-black/[0.035] dark:bg-white/[0.04] p-3 flex items-center gap-3 hover:bg-black/[0.06] dark:hover:bg-white/[0.07] transition-colors"
            >
              <img
                src={featuredBook.cover}
                alt={`${featuredBook.title} cover`}
                className="w-10 aspect-[2/3] rounded object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <span className="flex items-center gap-1 text-[11px] text-[#6f6a62] dark:text-white/50">
                  {!user && featuredBook.status === 'available' && <Lock className="w-2.5 h-2.5" />}
                  <span>
                    {featuredBook.status === 'coming-soon'
                      ? 'Upcoming'
                      : user
                        ? 'Reading Room'
                        : 'Account required'}
                  </span>
                </span>
                <span className="block text-xs font-medium text-[#111111] dark:text-white truncate">
                  {featuredBook.title}
                </span>
                <span className="block text-[11px] font-medium text-li-accent-strong">
                  {featuredBook.status === 'coming-soon'
                    ? 'Preview →'
                    : user
                      ? 'Open book →'
                      : 'Sign in →'}
                </span>
              </div>
            </Link>

            <PWAInstallButton variant="sidebar" />
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          <main className="flex-1 min-w-0 pb-24 lg:pb-12">{children}</main>

          <footer className="hidden lg:block bg-li-footer">
            <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-8 flex items-center justify-between gap-6">
              <p className="text-xs text-[#6f6a62] dark:text-white/50">
                © {new Date().getFullYear()}{' '}
                <span className="font-medium text-[#8a642f] dark:text-[#dfb777]">
                  {BRAND_NAME} by M.L.
                </span>{' '}
                · {BRAND_TAGLINE}
              </p>
              <div className="flex flex-wrap items-center gap-5 text-xs text-[#5c564e] dark:text-white/60">
                {visibleNavItems.slice(0, 5).map((item) => (
                  <Link
                    key={item.id}
                    to={item.to}
                    className="hover:text-li-accent-strong transition-colors"
                  >
                    {item.label}
                  </Link>
                ))}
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

      {/* Grounded Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile app navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-li-sidebar shadow-[0_-1px_0_rgba(0,0,0,0.08)] dark:shadow-[0_-1px_0_rgba(255,255,255,0.08)] px-2 h-16 flex items-center justify-around"
      >
        <NavLink
          to="/"
          end
          onClick={() => setMoreOpen(false)}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-md text-[10px] font-medium transition-colors ${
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
            `flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-md text-[10px] font-medium transition-colors ${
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
          className="flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-md text-[10px] font-medium text-li-accent-strong"
        >
          <BookOpen className="w-[18px] h-[18px]" />
          <span>Read</span>
        </Link>

        <NavLink
          to="/poetry"
          onClick={() => setMoreOpen(false)}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-md text-[10px] font-medium transition-colors ${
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
          className={`relative flex flex-col items-center justify-center gap-1 px-3 py-1 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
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
          className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end justify-center p-4"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="animate-enter w-full max-w-md rounded-xl bg-white dark:bg-[#141414] p-5 shadow-2xl space-y-2 max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-2 pb-2">
              <span className="text-sm font-medium text-[#111111] dark:text-white">
                {BRAND_NAME}
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="w-8 h-8 rounded-lg bg-black/[0.05] dark:bg-white/[0.08] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-3.5 p-3 rounded-lg bg-li-canvas/60 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-all"
                >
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
                    Manage books, chapters, studios &amp; readers
                  </span>
                </div>
              </Link>
            )}

            <PWAInstallButton variant="card" onAction={() => setMoreOpen(false)} />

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
                    {incomingToast.roomKind && incomingToast.roomKind !== 'dm' && incomingToast.roomName
                      ? incomingToast.roomName
                      : incomingToast.senderName}
                  </p>
                  <span className="text-[10px] font-semibold text-[#16a34a] dark:text-[#4ade80] shrink-0">
                    now
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#5c564e] dark:text-white/75 line-clamp-2 leading-snug">
                  {incomingToast.roomKind && incomingToast.roomKind !== 'dm' && incomingToast.roomName
                    ? `${incomingToast.senderName}: `
                    : ''}
                  <EmojiText text={incomingToast.preview} emojiSize={14} />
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

      {/* Mobile One-Tap Enable Phone Notification Bar Banner */}
      {user &&
        isMobileDevice() &&
        isDeviceNotificationsSupported() &&
        devicePerm === 'default' &&
        !notifPromptDismissed &&
        !notifOpen &&
        !alertToast &&
        !incomingToast && (
          <div className="lg:hidden fixed top-[70px] inset-x-3 z-40 animate-enter">
            <div className="rounded-xl bg-white dark:bg-[#181818] shadow-[0_12px_34px_rgba(0,0,0,0.22)] dark:shadow-[0_14px_38px_rgba(0,0,0,0.75)] px-3.5 py-2.5 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-li-accent/15 text-li-accent-strong inline-flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                    Phone notification bar alerts
                  </p>
                  <p className="text-[11px] text-[#5c564e] dark:text-white/60 truncate">
                    Notify my phone when messages or updates arrive
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleEnableDeviceNotifications()}
                  className="rounded-lg bg-li-accent text-li-accent-fg px-3 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  Allow
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dismissDeviceNotifPrompt();
                    setNotifPromptDismissed(true);
                  }}
                  aria-label="Dismiss phone alert prompt"
                  className="p-1.5 rounded-lg text-[#6f6a62] hover:bg-black/[0.06] dark:text-white/55 dark:hover:bg-white/[0.08] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

      <PWAInstallButton variant="banner" />
      <OfflineIndicator />
    </div>
  );
}
