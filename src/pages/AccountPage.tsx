import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Camera,
  Check,
  Clock,
  Flame,
  HelpCircle,
  Pencil,
  Shield,
  SlidersHorizontal,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { BOOKS, getBookBySlug } from '../data/catalog';
import { getStreakSnapshot } from '../lib/readingActivity';
import {
  supabase,
  type BookmarkRow,
  type ReadingProgressRow,
  type SavedBookRow
} from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { AccountSettingsPanel } from '../components/AccountSettingsPanel';
import { processAvatarFile, sanitizeAvatarUrl } from '../lib/avatar';
import readingBackdrop from '../assets/images/reading_room_backdrop_1797472538830.jpg';

type AuthMode = 'login' | 'signup';

function getSafeRedirect(raw: string | null): string | null {
  if (!raw || raw.length > 512) return null;
  if (
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    raw.includes('\\') ||
    /[\r\n\t\0]/.test(raw) ||
    /%2f|%5c/i.test(raw) ||
    raw.startsWith('/account')
  ) {
    return null;
  }
  return raw;
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'Sign-in was canceled or access was denied. Please try again.',
  unauthorized_client: 'This sign-in method is not currently authorized.',
  server_error: 'Authentication service encountered a temporary error. Please try again.',
  temporarily_unavailable: 'Authentication is temporarily unavailable. Please try again shortly.',
  invalid_request: 'The sign-in request was invalid or expired. Please try again.',
  otp_expired: 'Your verification link has expired. Please request a new one.'
};

function getSafeAuthErrorMessage(errCode: string | null, errDesc: string | null): string | null {
  const code = errCode?.trim().toLowerCase() || '';
  const desc = errDesc?.trim().toLowerCase() || '';
  if (desc.includes('database error saving new user') || desc.includes('saving new user')) {
    return 'Registration is blocked by a Supabase database profile trigger. Sign in as Admin and run the SQL Fix under Website Admin Dashboard → Readers & Access in Supabase SQL Editor.';
  }
  if (code && AUTH_ERROR_MESSAGES[code]) {
    return AUTH_ERROR_MESSAGES[code];
  }
  if (errCode || errDesc) {
    return 'Sign-in could not be completed. Please try again.';
  }
  return null;
}

function getSafeSiteOrigin(): string {
  const configured = import.meta.env.VITE_SITE_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // fallback to window.location.origin
    }
  }
  return window.location.origin;
}

function getChapterMeta(bookSlug: string, chapterSlug: string) {
  const book = getBookBySlug(bookSlug);
  const staticCh = book?.chapters.find((c) => c.slug === chapterSlug);
  if (staticCh) {
    return {
      title: `Chapter ${staticCh.chapterNumber}: ${staticCh.title}`,
      href: `/read/${bookSlug}/${chapterSlug}`
    };
  }
  return {
    title: chapterSlug.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
    href: `/read/${bookSlug}/${chapterSlug}`
  };
}

export function AccountPage() {
  const {
    user,
    displayName,
    avatarUrl,
    role,
    isAdmin,
    loading: authLoading,
    isPasswordRecovery,
    clearPasswordRecovery,
    refreshProfile,
    signOut
  } = useAuth();

  const [searchParams] = useSearchParams();
  const safeRedirect = useMemo(() => getSafeRedirect(searchParams.get('redirect')), [searchParams]);
  const initialMode: AuthMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login';

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [nameInput, setNameInput] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(() => {
    const safeErr = getSafeAuthErrorMessage(
      searchParams.get('error_code') || searchParams.get('error'),
      searchParams.get('error_description')
    );
    return safeErr ? { text: safeErr, isError: true } : null;
  });

  // Inline profile name & photo editor
  const [editingName, setEditingName] = useState(false);
  const [editNameValue, setEditNameValue] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [editingAvatar, setEditingAvatar] = useState(false);
  const [showSettings, setShowSettings] = useState<boolean>(
    () => searchParams.get('tab') === 'settings'
  );
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [signupAvatarUrl, setSignupAvatarUrl] = useState<string | null>(null);
  const [signupAvatarError, setSignupAvatarError] = useState<string | null>(null);
  const avatarFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const signupAvatarInputRef = React.useRef<HTMLInputElement | null>(null);

  // Recovery form
  const [newPassword, setNewPassword] = useState('');
  const [recoveryMsg, setRecoveryMsg] = useState<{ text: string; isError: boolean } | null>(null);

  // User dashboard state
  const [savedBooks, setSavedBooks] = useState<SavedBookRow[]>([]);
  const [progressRows, setProgressRows] = useState<ReadingProgressRow[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkRow[]>([]);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  const streak = useMemo(() => getStreakSnapshot(), []);

  const loadReaderData = useCallback(async () => {
    if (!user) return;
    setDashboardLoading(true);
    setStatusNote('');

    const [savedRes, progressRes, bookmarkRes] = await Promise.all([
      supabase
        .from('saved_books')
        .select('id, book_slug, added_at')
        .eq('user_id', user.id)
        .order('added_at', { ascending: false }),
      supabase
        .from('reading_progress')
        .select('id, book_slug, chapter_slug, last_position, updated_at')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false }),
      supabase
        .from('bookmarks')
        .select('id, book_slug, chapter_slug, position, note, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
    ]);

    if (savedRes.error || progressRes.error || bookmarkRes.error) {
      setStatusNote(
        savedRes.error?.message ||
          progressRes.error?.message ||
          bookmarkRes.error?.message ||
          'Some reading records could not be loaded.'
      );
    }

    setSavedBooks((savedRes.data || []).filter((r) => BOOKS.some((b) => b.slug === r.book_slug)));
    setProgressRows((progressRes.data || []).filter((r) => getBookBySlug(r.book_slug)));
    setBookmarks((bookmarkRes.data || []).filter((r) => getBookBySlug(r.book_slug)));
    setDashboardLoading(false);
  }, [user]);

  useEffect(() => {
    if (!user || isPasswordRecovery || safeRedirect) return;
    const run = async () => {
      await loadReaderData();
    };
    void run();
  }, [isPasswordRecovery, loadReaderData, safeRedirect, user]);

  if (user && !authLoading && !isPasswordRecovery && safeRedirect) {
    return <Navigate to={safeRedirect} replace />;
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setMessage({ text: 'Please enter a valid email address.', isError: true });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setMessage({ text: 'Password must be between 8 and 128 characters.', isError: true });
      return;
    }

    setSubmitting(true);
    setMessage(null);

    try {
      if (mode === 'signup') {
        const redirectBase = getSafeSiteOrigin();
        const redirectSuffix = safeRedirect
          ? `?redirect=${encodeURIComponent(safeRedirect)}`
          : '';
        const cleanDisplayName = nameInput.replace(/[\r\n\t\0]/g, '').trim().slice(0, 60) || 'Reader';
        const { error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              display_name: cleanDisplayName,
              ...(signupAvatarUrl ? { avatar_url: signupAvatarUrl } : {})
            },
            emailRedirectTo: `${redirectBase}/account${redirectSuffix}`
          }
        });
        if (error) {
          const msg = error.message.toLowerCase().includes('database error saving new user')
            ? 'Database error saving new user: a Supabase signup trigger on auth.users is failing under RLS. Sign in as Admin and run the updated SQL Fix from Website Admin Dashboard → Readers & Access in Supabase SQL Editor.'
            : error.message;
          setMessage({ text: msg, isError: true });
        } else {
          setMessage({
            text: 'Your registration has been received. Check your email and follow the confirmation link before signing in.',
            isError: false
          });
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password
        });
        if (error) {
          setMessage({ text: error.message, isError: true });
        }
      }
    } catch {
      setMessage({
        text: "We couldn't complete that request. Please check your connection and try again.",
        isError: true
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setGoogleLoading(true);
    setMessage(null);
    const redirectBase = getSafeSiteOrigin();
    const redirectSuffix = safeRedirect
      ? `?redirect=${encodeURIComponent(safeRedirect)}`
      : '';

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${redirectBase}/account${redirectSuffix}`
        }
      });

      if (error) {
        const friendly =
          error.message.toLowerCase().includes('not enabled') ||
          error.message.toLowerCase().includes('unsupported provider')
            ? "Google sign-in isn't enabled in Supabase yet. Turn it on under Authentication → Providers."
            : error.message;
        setMessage({ text: friendly, isError: true });
        setGoogleLoading(false);
      }
    } catch {
      setMessage({
        text: "We couldn't start Google sign-in. Please check your connection and try again.",
        isError: true
      });
      setGoogleLoading(false);
    }
  }

  async function handlePasswordReset() {
    const cleanEmail = email.trim();
    if (!cleanEmail || cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setMessage({
        text: 'Enter a valid email address above first, then select password recovery.',
        isError: true
      });
      return;
    }
    const redirectBase = getSafeSiteOrigin();
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${redirectBase}/account`
    });
    if (error && error.message.toLowerCase().includes('rate')) {
      setMessage({
        text: 'Please wait a moment before requesting another recovery link.',
        isError: true
      });
    } else {
      setMessage({
        text: 'If an account exists for that email, a password recovery link will be sent.',
        isError: false
      });
    }
  }

  async function handleRecoverySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8 || newPassword.length > 128) {
      setRecoveryMsg({ text: 'Password must be between 8 and 128 characters.', isError: true });
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setRecoveryMsg({ text: error.message, isError: true });
    } else {
      setRecoveryMsg({
        text: 'Your password has been updated. You can now sign in with your new password.',
        isError: false
      });
      await signOut();
      clearPasswordRecovery();
      setMode('login');
    }
  }

  async function handleSaveDisplayName(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const trimmed = editNameValue.replace(/[\r\n\t\0]/g, '').trim().slice(0, 60);
    if (!trimmed) return;
    setSavingName(true);
    setStatusNote('');

    const [{ error: authErr }, { error: profileErr }] = await Promise.all([
      supabase.auth.updateUser({ data: { display_name: trimmed } }),
      supabase.from('profiles').upsert({ id: user.id, display_name: trimmed }, { onConflict: 'id' })
    ]);

    if (authErr && profileErr) {
      setStatusNote(authErr.message || profileErr.message);
    } else {
      await refreshProfile();
      setEditingName(false);
    }
    setSavingName(false);
  }

  async function saveAvatarValue(nextAvatar: string | null) {
    if (!user) return;
    setSavingAvatar(true);
    setStatusNote('');

    const [{ error: authErr }, { error: profileErr }] = await Promise.all([
      supabase.auth.updateUser({ data: { avatar_url: nextAvatar } }),
      supabase
        .from('profiles')
        .upsert(
          { id: user.id, display_name: displayName || 'Reader', avatar_url: nextAvatar },
          { onConflict: 'id' }
        )
    ]);

    if (authErr && profileErr) {
      setStatusNote(authErr.message || profileErr.message);
    } else {
      setFailedAvatarUrl(null);
      await refreshProfile();
      setEditingAvatar(false);
      setAvatarUrlInput('');
    }
    setSavingAvatar(false);
  }

  async function handleAvatarFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSavingAvatar(true);
    setStatusNote('');
    try {
      const processed = await processAvatarFile(file);
      await saveAvatarValue(processed);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Could not process profile photo.');
      setSavingAvatar(false);
    }
  }

  async function handleSaveAvatarUrl(e: React.FormEvent) {
    e.preventDefault();
    const safe = sanitizeAvatarUrl(avatarUrlInput);
    if (!safe) {
      setStatusNote('Please enter a valid https:// image link or upload a photo.');
      return;
    }
    await saveAvatarValue(safe);
  }

  async function handleSignupAvatarFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSignupAvatarError(null);
    try {
      const processed = await processAvatarFile(file);
      setSignupAvatarUrl(processed);
    } catch (err) {
      setSignupAvatarError(err instanceof Error ? err.message : 'Could not process image.');
    }
  }

  async function removeSavedBook(bookSlug: string) {
    if (!user) return;
    const { error } = await supabase
      .from('saved_books')
      .delete()
      .eq('user_id', user.id)
      .eq('book_slug', bookSlug);

    if (error) {
      setStatusNote("We couldn't remove that book. Please try again.");
    } else {
      setSavedBooks((prev) => prev.filter((item) => item.book_slug !== bookSlug));
    }
  }

  async function removeBookmark(id: string) {
    if (!user) return;
    const { error } = await supabase
      .from('bookmarks')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) {
      setStatusNote("We couldn't remove that bookmark. Please try again.");
    } else {
      setBookmarks((prev) => prev.filter((item) => item.id !== id));
    }
  }

  return (
    <div className="max-w-[1040px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 lg:py-12">
      <div className="animate-enter text-center">
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-li-accent-strong">
          {user ? 'Personal Reading Space' : 'Members-Only Reading Room'}
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white">
          {user ? 'User Dashboard' : 'Reader Account'}
        </h1>
        <p className="mt-3 font-serif italic text-xl text-[#6E675F] dark:text-white/60">
          {user
            ? 'Your books, saved shelves, reading progress, and private bookmarks.'
            : 'Sign in or create an account to unlock every book and chapter.'}
        </p>
      </div>

      {authLoading ? (
        <div className="animate-enter-1 mt-10 p-10 rounded-xl bg-li-surface backdrop-blur-xl shadow-xs text-center text-sm text-[#6E675F] dark:text-white/60">
          Loading your dashboard…
        </div>
      ) : isPasswordRecovery ? (
        <section className="animate-enter-1 max-w-[540px] mx-auto mt-10 p-7 sm:p-10 rounded-xl bg-li-surface backdrop-blur-xl shadow-sm">
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-li-accent-strong text-center">
            Account Security
          </p>
          <h2 className="mt-2 font-serif text-3xl text-center text-[#111111] dark:text-white">
            Choose a New Password
          </h2>
          <form onSubmit={handleRecoverySubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="newPassword"
                className="block text-xs font-medium text-[#44403c] dark:text-white/75 mb-2"
              >
                New Password
              </label>
              <input
                id="newPassword"
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-lg px-4 py-3 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:opacity-50 focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-full py-3.5 text-sm font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer transition-all active:scale-95"
            >
              Update Password
            </button>
          </form>
          {recoveryMsg && (
            <p
              role="status"
              className={`mt-4 p-3.5 rounded-lg text-xs ${
                recoveryMsg.isError
                  ? 'bg-red-500/10 text-[#9b3d35] dark:text-[#f0c1b9]'
                  : 'bg-black/[0.04] dark:bg-white/[0.06] text-[#111111] dark:text-white'
              }`}
            >
              {recoveryMsg.text}
            </p>
          )}
        </section>
      ) : user ? (
        <div className="animate-enter-1 mt-6 space-y-3">
          {/* Profile Summary Card */}
          <section className="p-7 sm:p-9 rounded-xl bg-li-surface backdrop-blur-xl shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="flex items-start sm:items-center gap-4">
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingAvatar((prev) => !prev)}
                    aria-label={avatarUrl ? 'Change profile picture' : 'Add profile picture'}
                    title={avatarUrl ? 'Change profile picture' : 'Add profile picture'}
                    className="group relative block rounded-full cursor-pointer focus:outline-none focus:ring-2 focus:ring-li-accent/50"
                  >
                    {avatarUrl && failedAvatarUrl !== avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedAvatarUrl(avatarUrl)}
                        className="w-16 h-16 rounded-full object-cover shadow-sm"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-li-accent text-li-accent-fg text-xl font-bold inline-flex items-center justify-center">
                        {(displayName || user.email || 'R').trim().charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white dark:bg-[#1e1e1e] text-li-accent-strong shadow-md inline-flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Camera className="w-3 h-3" />
                    </span>
                  </button>
                  <input
                    ref={avatarFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/*"
                    onChange={(e) => void handleAvatarFileSelected(e)}
                    className="hidden"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full px-3 py-1 text-[11px] font-medium bg-li-accent/15 text-li-accent-strong">
                      {role === 'super_admin'
                        ? 'Super Admin'
                        : role === 'admin'
                          ? 'Admin'
                          : 'Reader'}{' '}
                      Account
                    </span>
                    <span className="text-xs text-[#6E675F] dark:text-white/55">{user.email}</span>
                  </div>

                  {editingName ? (
                    <form
                      onSubmit={handleSaveDisplayName}
                      className="mt-3 flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        maxLength={60}
                        required
                        value={editNameValue}
                        onChange={(e) => setEditNameValue(e.target.value)}
                        placeholder="Display name"
                        className="rounded-full px-4 py-2 text-sm bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                      />
                      <button
                        type="submit"
                        disabled={savingName}
                        aria-label="Save display name"
                        className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-li-accent text-li-accent-fg cursor-pointer disabled:opacity-60"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingName(false)}
                        aria-label="Cancel editing display name"
                        className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </form>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                      <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#111111] dark:text-white">
                        {displayName}
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setEditNameValue(displayName);
                          setEditingName(true);
                        }}
                        aria-label="Edit display name"
                        className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-li-accent/15 hover:bg-li-accent/22 text-li-accent-strong transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingAvatar((prev) => !prev)}
                        className="rounded-full px-3 py-1 text-[11px] font-medium bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#5c564e] dark:text-white/75 transition-colors cursor-pointer"
                      >
                        {avatarUrl ? 'Change Photo' : 'Add Photo'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover hover:-translate-y-0.5 transition-all active:scale-95"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Website Admin Dashboard</span>
                  </Link>
                )}
                <Link
                  to="/library"
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold hover:-translate-y-0.5 transition-all active:scale-95 ${
                    isAdmin
                      ? 'bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14]'
                      : 'bg-li-accent text-li-accent-fg hover:bg-li-accent-hover'
                  }`}
                >
                  <span>Browse Library</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setShowSettings((prev) => !prev)}
                  aria-expanded={showSettings}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium transition-all active:scale-95 cursor-pointer ${
                    showSettings
                      ? 'bg-li-accent text-li-accent-fg shadow-xs'
                      : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14]'
                  }`}
                >
                  <SlidersHorizontal
                    className={`w-3.5 h-3.5 ${showSettings ? '' : 'text-li-accent-strong'}`}
                  />
                  <span>Account Settings</span>
                </button>
                <Link
                  to="/support"
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-all active:scale-95"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-li-accent-strong" />
                  <span>Help &amp; FAQs</span>
                </Link>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="rounded-full px-5 py-2.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-all active:scale-95 cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>

            {editingAvatar && (
              <div className="mt-5 rounded-xl bg-li-canvas/55 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-li-accent-strong">
                    Profile Picture
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingAvatar(false)}
                    aria-label="Close profile picture editor"
                    className="p-1 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={savingAvatar}
                    onClick={() => avatarFileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer disabled:opacity-60"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{savingAvatar ? 'Saving…' : 'Upload Photo'}</span>
                  </button>

                  {avatarUrl && (
                    <button
                      type="button"
                      disabled={savingAvatar}
                      onClick={() => void saveAvatarValue(null)}
                      className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium bg-red-500/10 text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/15 cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Photo</span>
                    </button>
                  )}
                </div>

                <form onSubmit={handleSaveAvatarUrl} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    maxLength={2048}
                    value={avatarUrlInput}
                    onChange={(e) => setAvatarUrlInput(e.target.value)}
                    placeholder="Or paste an https:// image link…"
                    className="flex-1 min-w-0 rounded-full px-4 py-2 text-xs bg-white dark:bg-[#161616] text-[#111111] dark:text-white placeholder:text-[#6f6a62] dark:placeholder:text-white/45 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingAvatar || !avatarUrlInput.trim()}
                    className="rounded-full px-4 py-2 text-xs font-semibold bg-black/[0.06] dark:bg-white/[0.1] text-[#111111] dark:text-white hover:opacity-85 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    Save Link
                  </button>
                </form>
              </div>
            )}

            {statusNote && (
              <p role="status" className="mt-4 text-xs text-[#9b3d35] dark:text-[#f0c1b9]">
                {statusNote}
              </p>
            )}
          </section>

          {showSettings && (
            <AccountSettingsPanel onClose={() => setShowSettings(false)} />
          )}

          {/* Reader Stats Overview */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'In Progress', value: progressRows.length, icon: Clock },
              { label: 'Want to Read', value: savedBooks.length, icon: BookOpen },
              { label: 'Bookmarks', value: bookmarks.length, icon: Bookmark },
              { label: 'Day Streak', value: streak.streakDays, icon: Flame }
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="rounded-xl bg-li-surface backdrop-blur-xl shadow-xs p-5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-medium text-[#6E675F] dark:text-white/55">
                      {stat.label}
                    </p>
                    <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#111111] dark:text-white">
                      {stat.value}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
              );
            })}
          </section>

          {/* Reading Progress */}
          <section className="p-6 sm:p-8 rounded-xl bg-li-surface backdrop-blur-xl shadow-sm">
            <div className="flex items-center gap-2.5 mb-4">
              <Clock className="w-4 h-4 text-li-accent-strong" />
              <h3 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                Currently Reading
              </h3>
            </div>
            {dashboardLoading ? (
              <p className="text-xs text-[#6E675F] dark:text-white/55">
                Loading your reading progress…
              </p>
            ) : progressRows.length === 0 ? (
              <p className="text-sm leading-relaxed text-[#6E675F] dark:text-white/60">
                Your reading journey will appear here. Open a chapter while signed in and your place
                will be saved automatically.
              </p>
            ) : (
              <div className="space-y-3">
                {progressRows.map((row) => {
                  const book = getBookBySlug(row.book_slug);
                  if (!book) return null;
                  const meta = getChapterMeta(row.book_slug, row.chapter_slug);
                  return (
                    <article
                      key={row.id}
                      className="p-4 rounded-lg bg-black/[0.03] dark:bg-white/[0.05] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <h4 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                          {book.title}
                        </h4>
                        <p className="mt-0.5 text-xs text-[#6E675F] dark:text-white/55">
                          {meta.title} · {new Date(row.updated_at).toLocaleDateString()}
                        </p>
                      </div>
                      <Link
                        to={`${meta.href}?position=${encodeURIComponent(row.last_position)}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all active:scale-95 shrink-0"
                      >
                        <span>Continue</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* My Library Shelf */}
            <section className="p-6 sm:p-8 rounded-xl bg-li-surface backdrop-blur-xl shadow-sm">
              <div className="flex items-center gap-2.5 mb-4">
                <BookOpen className="w-4 h-4 text-li-accent-strong" />
                <h3 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                  Want to Read
                </h3>
              </div>
              {dashboardLoading ? (
                <p className="text-xs text-[#6E675F] dark:text-white/55">
                  Loading your saved books…
                </p>
              ) : savedBooks.length === 0 ? (
                <p className="text-sm leading-relaxed text-[#6E675F] dark:text-white/60">
                  Your personal shelf is waiting for its first story. Browse the library and save a
                  book to see it here.
                </p>
              ) : (
                <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                  {savedBooks.map((row) => {
                    const book = getBookBySlug(row.book_slug);
                    if (!book) return null;
                    return (
                      <article key={row.id} className="py-4 first:pt-1 last:pb-1 flex items-center gap-4">
                        <ImageWithFallback
                          src={book.cover}
                          alt={`${book.title} cover`}
                          className="w-14 aspect-[2/3] rounded-md object-cover shadow-sm"
                          containerClassName="w-14 aspect-[2/3] rounded-md shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <h4 className="font-serif text-2xl font-medium text-[#111111] dark:text-white truncate">
                            {book.title}
                          </h4>
                          <p className="text-xs text-[#6E675F] dark:text-white/55">{book.statusLabel}</p>
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <Link
                              to={`/books/${book.slug}`}
                              className="rounded-full px-3.5 py-1.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-colors"
                            >
                              {book.status === 'available' ? 'Open Book' : 'View Details'}
                            </Link>
                            <button
                              type="button"
                              onClick={() => removeSavedBook(book.slug)}
                              aria-label={`Remove ${book.title} from Want to Read`}
                              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs text-[#9b3d35] dark:text-[#e6a89e] hover:bg-red-500/10 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Bookmarks */}
            <section className="p-6 sm:p-8 rounded-xl bg-li-surface backdrop-blur-xl shadow-sm">
              <div className="flex items-center gap-2.5 mb-1">
                <Bookmark className="w-4 h-4 text-li-accent-strong" />
                <h3 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                  Bookmarks
                </h3>
              </div>
              <p className="text-xs text-[#6E675F] dark:text-white/55 mb-4">
                Your saved passages and private notes.
              </p>
              {dashboardLoading ? (
                <p className="text-xs text-[#6E675F] dark:text-white/55">
                  Loading your bookmarks…
                </p>
              ) : bookmarks.length === 0 ? (
                <p className="text-sm leading-relaxed text-[#6E675F] dark:text-white/60">
                  You haven&apos;t saved any passages yet. Tap the bookmark icon in the reader to
                  save a passage here.
                </p>
              ) : (
                <div className="space-y-3">
                  {bookmarks.map((row) => {
                    const book = getBookBySlug(row.book_slug);
                    if (!book) return null;
                    const meta = getChapterMeta(row.book_slug, row.chapter_slug);
                    return (
                      <article
                        key={row.id}
                        className="p-4 rounded-lg bg-black/[0.03] dark:bg-white/[0.05]"
                      >
                        <h4 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                          {book.title}
                        </h4>
                        <p className="mt-1 text-xs text-[#6E675F] dark:text-white/55">
                          {meta.title} · Passage {row.position + 1}
                          {row.note ? ` — “${row.note}”` : ''}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <Link
                            to={`${meta.href}?position=${encodeURIComponent(row.position)}`}
                            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium bg-li-accent/15 text-li-accent-strong hover:bg-li-accent/22 transition-colors"
                          >
                            <span>Return to Passage</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeBookmark(row.id)}
                            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs text-[#9b3d35] dark:text-[#e6a89e] hover:bg-red-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        <div className="animate-enter-1 relative overflow-hidden rounded-xl mt-5 p-5 sm:p-10 md:p-14 shadow-2xl">
          <img
            src={readingBackdrop}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#F2F3F5]/72 via-[#F2F3F5]/56 to-[#F2F3F5]/78 dark:from-black/72 dark:via-black/58 dark:to-black/82"
          />
          <section className="relative z-10 max-w-[500px] mx-auto p-6 sm:p-9 rounded-xl bg-white/88 dark:bg-[#0a0a0a]/82 backdrop-blur-2xl shadow-2xl">
          {safeRedirect && (
            <div className="mb-6 rounded-lg px-4 py-3 bg-li-accent/15 text-xs font-medium text-li-accent-strong text-center">
              Sign in or create a free reader account to unlock that chapter. You will be taken right
              back once signed in.
            </div>
          )}

          {/* Segmented Auth Tabs */}
          <div
            role="tablist"
            aria-label="Account options"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.07] mb-7"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setMessage(null);
              }}
              className={`rounded-full py-2.5 text-xs font-medium transition-all duration-200 cursor-pointer ${
                mode === 'login'
                  ? 'bg-li-accent text-li-accent-fg shadow-sm'
                  : 'text-[#6E675F] dark:text-white/60 hover:text-[#111111] dark:hover:text-li-accent-strong'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setMessage(null);
              }}
              className={`rounded-full py-2.5 text-xs font-medium transition-all duration-200 cursor-pointer ${
                mode === 'signup'
                  ? 'bg-li-accent text-li-accent-fg shadow-sm'
                  : 'text-[#6E675F] dark:text-white/60 hover:text-[#111111] dark:hover:text-li-accent-strong'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Social Auth: Google */}
          <div className="mb-6">
            <button
              type="button"
              disabled={submitting || googleLoading}
              onClick={handleGoogleSignIn}
              className="w-full h-11 rounded-full px-4 flex items-center justify-center gap-3 text-sm font-medium bg-black/[0.045] hover:bg-black/[0.08] text-[#111111] dark:bg-white/[0.08] dark:hover:bg-white/[0.13] dark:text-white transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>
                {googleLoading
                  ? 'Connecting to Google…'
                  : mode === 'signup'
                    ? 'Sign up with Google'
                    : 'Continue with Google'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-3 mb-6">
            <span className="flex-1 h-px bg-black/10 dark:bg-white/10" aria-hidden="true" />
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#6E675F] dark:text-white/50">
              or with email
            </span>
            <span className="flex-1 h-px bg-black/10 dark:bg-white/10" aria-hidden="true" />
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="space-y-4">
                <div className="flex items-center gap-3.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] p-3.5">
                  <button
                    type="button"
                    onClick={() => signupAvatarInputRef.current?.click()}
                    aria-label="Choose profile picture"
                    className="relative w-12 h-12 rounded-full shrink-0 cursor-pointer group focus:outline-none"
                  >
                    {signupAvatarUrl ? (
                      <img
                        src={signupAvatarUrl}
                        alt="Profile preview"
                        className="w-12 h-12 rounded-full object-cover"
                      />
                    ) : (
                      <span className="w-12 h-12 rounded-full bg-li-accent text-li-accent-fg text-base font-bold inline-flex items-center justify-center">
                        {(nameInput.trim().charAt(0) || 'R').toUpperCase()}
                      </span>
                    )}
                    <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white dark:bg-[#1e1e1e] text-li-accent-strong shadow-sm inline-flex items-center justify-center">
                      <Camera className="w-2.5 h-2.5" />
                    </span>
                  </button>
                  <input
                    ref={signupAvatarInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/*"
                    onChange={(e) => void handleSignupAvatarFile(e)}
                    className="hidden"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#111111] dark:text-white">
                      Profile Picture (Optional)
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => signupAvatarInputRef.current?.click()}
                        className="text-[11px] font-semibold text-li-accent-strong hover:underline cursor-pointer"
                      >
                        {signupAvatarUrl ? 'Change photo' : 'Upload photo'}
                      </button>
                      {signupAvatarUrl && (
                        <button
                          type="button"
                          onClick={() => setSignupAvatarUrl(null)}
                          className="text-[11px] text-[#9b3d35] dark:text-[#f0c1b9] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    {signupAvatarError && (
                      <p className="mt-1 text-[11px] text-[#9b3d35] dark:text-[#f0c1b9]">
                        {signupAvatarError}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="displayName"
                    className="block text-xs font-medium text-[#44403c] dark:text-white/75 mb-1.5"
                  >
                    Display Name
                  </label>
                  <input
                    id="displayName"
                    type="text"
                    maxLength={60}
                    autoComplete="nickname"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="How should we address you?"
                    className="w-full rounded-lg px-4 py-3 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:opacity-50 focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-[#44403c] dark:text-white/75 mb-1.5"
              >
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg px-4 py-3 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:opacity-50 focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium text-[#44403c] dark:text-white/75 mb-1.5"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-lg px-4 py-3 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:opacity-50 focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 rounded-full py-3.5 text-sm font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all active:scale-95 cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? mode === 'signup'
                  ? 'Creating Account…'
                  : 'Signing In…'
                : mode === 'signup'
                  ? 'Create My Account'
                  : 'Sign In'}
            </button>
          </form>

          {mode === 'login' && (
            <button
              type="button"
              onClick={handlePasswordReset}
              className="block mx-auto mt-5 text-xs font-medium text-li-accent-strong hover:underline cursor-pointer"
            >
              Forgot your password?
            </button>
          )}

          {message && (
            <div
              role="status"
              className={`mt-5 p-4 rounded-lg text-xs leading-relaxed ${
                message.isError
                  ? 'bg-red-500/10 text-[#9b3d35] dark:text-[#f0c1b9]'
                  : 'bg-black/[0.04] dark:bg-white/[0.06] text-[#111111] dark:text-white'
              }`}
            >
              {message.text}
            </div>
          )}

          <p className="mt-5 text-center text-xs leading-relaxed text-[#6E675F] dark:text-white/55">
            {mode === 'signup'
              ? 'Use an email address you can access. We will send a confirmation link before your account is ready.'
              : 'Sign in to access the Reading Room, sync your shelf, and save bookmarks.'}
          </p>
          <p className="mt-2 text-center text-[11px] text-[#6E675F] dark:text-white/50">
            By continuing, you agree to our{' '}
            <Link to="/terms" className="text-li-accent-strong hover:underline">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link to="/privacy" className="text-li-accent-strong hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
          </section>
        </div>
      )}
    </div>
  );
}
