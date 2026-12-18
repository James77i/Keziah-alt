import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { clearLocalReadingSnapshot } from '../lib/readingActivity';

export type UserRole = 'admin' | 'reader';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  isAdmin: boolean;
  loading: boolean;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const CONFIGURED_ADMIN_EMAIL = (
  import.meta.env.VITE_ADMIN_EMAIL || 'iamimohjames@gmail.com'
).toLowerCase();

function sanitizeAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [displayName, setDisplayName] = useState<string>('Reader');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole>('reader');
  const [loading, setLoading] = useState<boolean>(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);

  const loadProfile = useCallback(async (activeUser: User | null) => {
    if (!activeUser) {
      setDisplayName('Reader');
      setAvatarUrl(null);
      setRole('reader');
      return;
    }

    const rawMetaName =
      (typeof activeUser.user_metadata?.display_name === 'string' &&
        activeUser.user_metadata.display_name.trim()) ||
      (typeof activeUser.user_metadata?.full_name === 'string' &&
        activeUser.user_metadata.full_name.trim()) ||
      (typeof activeUser.user_metadata?.name === 'string' &&
        activeUser.user_metadata.name.trim()) ||
      '';

    const rawMetaAvatar =
      sanitizeAvatarUrl(activeUser.user_metadata?.avatar_url) ||
      sanitizeAvatarUrl(activeUser.user_metadata?.picture);

    const hasVerifiedEmail = Boolean(activeUser.email_confirmed_at || activeUser.confirmed_at);
    const emailIsAdmin =
      hasVerifiedEmail && activeUser.email?.toLowerCase() === CONFIGURED_ADMIN_EMAIL;
    const appMetaAdmin = activeUser.app_metadata?.role === 'admin';

    try {
      const { data } = await supabase
        .from('profiles')
        .select('display_name, role, avatar_url')
        .eq('id', activeUser.id)
        .maybeSingle();

      const profileRecord = data as {
        display_name?: string;
        role?: string;
        avatar_url?: string;
      } | null;
      const profileName = profileRecord?.display_name?.trim() || '';
      const resolvedName =
        profileName && profileName !== 'Reader'
          ? profileName
          : rawMetaName || profileName || 'Reader';

      setDisplayName(resolvedName);
      setAvatarUrl(sanitizeAvatarUrl(profileRecord?.avatar_url) || rawMetaAvatar);
      const resolvedAdmin =
        profileRecord?.role === 'admin' || appMetaAdmin || emailIsAdmin;
      setRole(resolvedAdmin ? 'admin' : 'reader');
    } catch {
      setDisplayName(rawMetaName || 'Reader');
      setAvatarUrl(rawMetaAvatar);
      setRole(appMetaAdmin || emailIsAdmin ? 'admin' : 'reader');
    }
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      if (!active) return;
      setSession(initialSession);
      const nextUser = initialSession?.user ?? null;
      setUser(nextUser);
      loadProfile(nextUser).finally(() => {
        if (active) setLoading(false);
      });
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
      setSession(nextSession);
      const nextUser = nextSession?.user ?? null;
      setUser(nextUser);
      void loadProfile(nextUser);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    await loadProfile(user);
  }, [loadProfile, user]);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (!error) {
      setIsPasswordRecovery(false);
      clearLocalReadingSnapshot();
    }
    return { error: error ? new Error(error.message) : null };
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        displayName,
        avatarUrl,
        role,
        isAdmin: role === 'admin',
        loading,
        isPasswordRecovery,
        clearPasswordRecovery,
        refreshProfile,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
