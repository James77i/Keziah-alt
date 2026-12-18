import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { clearLocalReadingSnapshot } from '../lib/readingActivity';
import { sanitizeAvatarUrl } from '../lib/avatar';
import { getCommunityPreferences, sanitizePaletteConfig } from '../lib/palette';

export type UserRole = 'super_admin' | 'admin' | 'reader';

export interface IncomingChatToast {
  id: string;
  roomId: string;
  senderName: string;
  senderAvatar: string | null;
  preview: string;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  loading: boolean;
  onlineUserIds: string[];
  unreadMessageCount: number;
  incomingToast: IncomingChatToast | null;
  dismissIncomingToast: () => void;
  setActiveChatRoomId: (roomId: string | null) => void;
  refreshUnreadCount: () => Promise<void>;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const CONFIGURED_ADMIN_EMAIL = (
  import.meta.env.VITE_ADMIN_EMAIL || 'iamimohjames@gmail.com'
).toLowerCase();

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [displayName, setDisplayName] = useState<string>('Reader');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole>('reader');
  const [loading, setLoading] = useState<boolean>(true);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [unreadMessageCount, setUnreadMessageCount] = useState<number>(0);
  const [incomingToast, setIncomingToast] = useState<IncomingChatToast | null>(null);
  const [activeChatRoomId, setActiveChatRoomIdState] = useState<string | null>(null);
  const activeChatRoomIdRef = React.useRef<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);

  const setActiveChatRoomId = useCallback((roomId: string | null) => {
    activeChatRoomIdRef.current = roomId;
    setActiveChatRoomIdState(roomId);
  }, []);

  const dismissIncomingToast = useCallback(() => {
    setIncomingToast(null);
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!user) {
      setUnreadMessageCount(0);
      return;
    }
    try {
      const [membersRes, recentRes] = await Promise.all([
        supabase
          .from('community_room_members')
          .select('room_id, joined_at, last_read_at')
          .eq('user_id', user.id),
        supabase
          .from('community_messages')
          .select('id, room_id, author_id, created_at')
          .neq('author_id', user.id)
          .order('created_at', { ascending: false })
          .limit(120)
      ]);

      if (membersRes.error || recentRes.error || !recentRes.data) {
        return;
      }

      const memberRows = (membersRes.data as Array<{
        room_id: string;
        joined_at: string;
        last_read_at?: string | null;
      }>) || [];
      const readAtByRoom = new Map<string, number>();
      memberRows.forEach((m) => {
        const ts = Date.parse(m.last_read_at || m.joined_at || '');
        if (!Number.isNaN(ts)) {
          readAtByRoom.set(m.room_id, ts);
        }
      });

      let unread = 0;
      (recentRes.data as Array<{ room_id: string; created_at: string }>).forEach((msg) => {
        const lastReadMs = readAtByRoom.get(msg.room_id) ?? 0;
        const msgMs = Date.parse(msg.created_at);
        if (!Number.isNaN(msgMs) && msgMs > lastReadMs && msg.room_id !== activeChatRoomIdRef.current) {
          unread += 1;
        }
      });
      setUnreadMessageCount(unread);
    } catch {
      // Community tables not provisioned yet; silently ignore
    }
  }, [user]);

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

    const syncedPalette = sanitizePaletteConfig(activeUser.user_metadata?.color_palette);
    if (syncedPalette && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('luminous-palette-sync', { detail: syncedPalette }));
    }

    const hasVerifiedEmail = Boolean(activeUser.email_confirmed_at || activeUser.confirmed_at);
    const emailIsSuperAdmin =
      hasVerifiedEmail && activeUser.email?.toLowerCase() === CONFIGURED_ADMIN_EMAIL;
    const appMetaRole = activeUser.app_metadata?.role;
    const appMetaSuperAdmin = appMetaRole === 'super_admin';
    const appMetaAdmin = appMetaRole === 'admin';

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

      const resolvedAvatar = sanitizeAvatarUrl(profileRecord?.avatar_url) || rawMetaAvatar;
      setDisplayName(resolvedName);
      setAvatarUrl(resolvedAvatar);
      if (!profileRecord) {
        void supabase
          .from('profiles')
          .upsert(
            {
              id: activeUser.id,
              display_name: resolvedName,
              role: emailIsSuperAdmin ? 'super_admin' : 'reader',
              ...(resolvedAvatar ? { avatar_url: resolvedAvatar } : {})
            },
            { onConflict: 'id' }
          );
      } else if (!profileRecord.avatar_url && rawMetaAvatar) {
        void supabase
          .from('profiles')
          .update({ avatar_url: rawMetaAvatar })
          .eq('id', activeUser.id);
      }

      const resolvedSuperAdmin =
        emailIsSuperAdmin || appMetaSuperAdmin || profileRecord?.role === 'super_admin';
      const resolvedAdmin =
        resolvedSuperAdmin || profileRecord?.role === 'admin' || appMetaAdmin;
      setRole(resolvedSuperAdmin ? 'super_admin' : resolvedAdmin ? 'admin' : 'reader');
    } catch {
      setDisplayName(rawMetaName || 'Reader');
      setAvatarUrl(rawMetaAvatar);
      setRole(emailIsSuperAdmin || appMetaSuperAdmin ? 'super_admin' : appMetaAdmin ? 'admin' : 'reader');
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
        setOnlineUserIds([]);
        setUnreadMessageCount(0);
        setIncomingToast(null);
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

  // Global app-wide online presence + incoming chat notification bubbles
  useEffect(() => {
    if (!user) return;

    const runInitial = async () => {
      await refreshUnreadCount();
      try {
        await supabase.from('community_presence').upsert(
          { user_id: user.id, last_seen_at: new Date().toISOString(), is_online: true },
          { onConflict: 'user_id' }
        );
      } catch {
        // Presence table optional before SQL migration
      }
    };
    void runInitial();

    const channel = supabase.channel('luminous-global-presence', {
      config: { presence: { key: user.id } }
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        setOnlineUserIds(Object.keys(state));
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void channel.track({
            user_id: user.id,
            online_at: new Date().toISOString()
          });
        }
      });

    const notifChannel = supabase
      .channel('luminous-global-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'community_messages' },
        (payload) => {
          const msg = payload.new as {
            id?: string;
            room_id?: string;
            author_id?: string;
            author_name?: string;
            author_avatar?: string | null;
            content?: string;
          };
          if (!msg?.id || !msg.room_id || msg.author_id === user.id) return;
          if (activeChatRoomIdRef.current !== msg.room_id) {
            setUnreadMessageCount((prev) => prev + 1);
            if (getCommunityPreferences().incomingNotifications) {
              setIncomingToast({
                id: msg.id,
                roomId: msg.room_id,
                senderName: (msg.author_name || 'Reader').slice(0, 50),
                senderAvatar: sanitizeAvatarUrl(msg.author_avatar),
                preview: (msg.content || 'Sent a message').slice(0, 110)
              });
            }
          }
        }
      )
      .subscribe();

    const handleVisibilityOrUnload = () => {
      try {
        void supabase
          .from('community_presence')
          .upsert(
            {
              user_id: user.id,
              last_seen_at: new Date().toISOString(),
              is_online: document.visibilityState === 'visible'
            },
            { onConflict: 'user_id' }
          );
      } catch {
        // ignore
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityOrUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrUnload);
      void supabase.removeChannel(channel);
      void supabase.removeChannel(notifChannel);
    };
  }, [refreshUnreadCount, user]);

  // Auto-dismiss incoming toast after 5 seconds
  useEffect(() => {
    if (!incomingToast) return;
    const timer = window.setTimeout(() => {
      setIncomingToast(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [incomingToast]);

  const refreshProfile = useCallback(async () => {
    await loadProfile(user);
  }, [loadProfile, user]);

  const signOut = useCallback(async () => {
    if (user) {
      try {
        await supabase
          .from('community_presence')
          .upsert(
            { user_id: user.id, last_seen_at: new Date().toISOString(), is_online: false },
            { onConflict: 'user_id' }
          );
      } catch {
        // ignore
      }
    }
    const { error } = await supabase.auth.signOut();
    if (!error) {
      setIsPasswordRecovery(false);
      setOnlineUserIds([]);
      setUnreadMessageCount(0);
      setIncomingToast(null);
      clearLocalReadingSnapshot();
    }
    return { error: error ? new Error(error.message) : null };
  }, [user]);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  void activeChatRoomId;

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        displayName,
        avatarUrl,
        role,
        isAdmin: role === 'admin' || role === 'super_admin',
        isSuperAdmin: role === 'super_admin',
        loading,
        onlineUserIds,
        unreadMessageCount,
        incomingToast,
        dismissIncomingToast,
        setActiveChatRoomId,
        refreshUnreadCount,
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
