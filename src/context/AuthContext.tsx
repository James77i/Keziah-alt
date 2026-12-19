import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { clearLocalReadingSnapshot } from '../lib/readingActivity';
import { sanitizeAvatarUrl } from '../lib/avatar';
import { getCommunityPreferences, sanitizePaletteConfig } from '../lib/palette';
import {
  FULL_ADMIN_PERMISSIONS,
  READER_NO_PERMISSIONS,
  getAppRoleLabel,
  resolveAppRole,
  sanitizeAdminPermissions,
  type AdminPermissionKey,
  type AdminPermissions,
  type AppRoleKey
} from '../lib/permissions';
import {
  decryptMessageContentForUser,
  ensureUserIdentityKeys,
  type MessageDecryptionResolver
} from '../lib/e2ee';
import { showDeviceNotification, syncAppBadge } from '../lib/deviceNotifications';
import {
  fetchMyNotifications,
  markAllNotificationsRead as markAllNotificationsReadApi,
  markNotificationRead as markNotificationReadApi,
  type UserNotification
} from '../lib/notifications';

export type UserRole = 'super_admin' | 'admin' | 'reader';

export interface IncomingChatToast {
  id: string;
  roomId: string;
  roomName?: string;
  roomKind?: string;
  senderName: string;
  senderAvatar: string | null;
  preview: string;
}

export interface UnreadChatPreview {
  id: string;
  roomId: string;
  roomName: string;
  roomKind: string;
  senderName: string;
  senderAvatar: string | null;
  preview: string;
  createdAt: string;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  appRole: AppRoleKey;
  appRoleLabel: string;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  adminPermissions: AdminPermissions;
  hasPermission: (key: AdminPermissionKey) => boolean;
  loading: boolean;
  onlineUserIds: string[];
  unreadMessageCount: number;
  unreadChatPreviews: UnreadChatPreview[];
  incomingToast: IncomingChatToast | null;
  dismissIncomingToast: () => void;
  notifications: UserNotification[];
  unreadNotificationCount: number;
  alertToast: UserNotification | null;
  dismissAlertToast: () => void;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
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
  const [appRole, setAppRole] = useState<AppRoleKey>('subscriber');
  const [adminPermissions, setAdminPermissions] = useState<AdminPermissions>(READER_NO_PERMISSIONS);
  const [loading, setLoading] = useState<boolean>(true);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [unreadMessageCount, setUnreadMessageCount] = useState<number>(0);
  const [unreadChatPreviews, setUnreadChatPreviews] = useState<UnreadChatPreview[]>([]);
  const [incomingToast, setIncomingToast] = useState<IncomingChatToast | null>(null);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [alertToast, setAlertToast] = useState<UserNotification | null>(null);
  const [activeChatRoomId, setActiveChatRoomIdState] = useState<string | null>(null);
  const activeChatRoomIdRef = React.useRef<string | null>(null);
  const notifiedAlertIdsRef = React.useRef<Set<string>>(new Set());
  const notifiedMessageIdsRef = React.useRef<Set<string>>(new Set());
  const roomMetaCacheRef = React.useRef<Record<string, { kind: string; name: string; slug: string }>>({});
  const pubKeyCacheRef = React.useRef<Record<string, JsonWebKey>>({});
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);

  const createDecryptionResolver = useCallback((currentUserId: string): MessageDecryptionResolver => {
    return {
      getRoomMeta: async (roomId: string) => {
        if (roomMetaCacheRef.current[roomId]) return roomMetaCacheRef.current[roomId];
        const { data } = await supabase
          .from('community_rooms')
          .select('id, kind, name, slug')
          .eq('id', roomId)
          .maybeSingle();
        if (data) {
          const meta = {
            kind: String(data.kind || 'group'),
            name: String(data.name || 'Community Chat'),
            slug: String(data.slug || roomId)
          };
          roomMetaCacheRef.current[roomId] = meta;
          return meta;
        }
        return null;
      },
      getPublicKeyJwk: async (targetUserId: string) => {
        if (pubKeyCacheRef.current[targetUserId]) return pubKeyCacheRef.current[targetUserId];
        const { data } = await supabase
          .from('user_public_keys')
          .select('public_key_jwk')
          .eq('user_id', targetUserId)
          .maybeSingle();
        const jwk = (data as { public_key_jwk?: JsonWebKey } | null)?.public_key_jwk;
        if (jwk) {
          pubKeyCacheRef.current[targetUserId] = jwk;
          return jwk;
        }
        return null;
      },
      getRoomKeyRecords: async (roomId: string) => {
        const { data } = await supabase
          .from('community_room_keys')
          .select('encrypted_key, iv, sender_id')
          .eq('room_id', roomId)
          .eq('user_id', currentUserId)
          .order('key_version', { ascending: false })
          .limit(6);
        return (data as Array<{ encrypted_key: string; iv: string; sender_id: string }> | null) || [];
      }
    };
  }, []);

  const setActiveChatRoomId = useCallback((roomId: string | null) => {
    activeChatRoomIdRef.current = roomId;
    setActiveChatRoomIdState(roomId);
  }, []);

  const dismissIncomingToast = useCallback(() => {
    setIncomingToast(null);
  }, []);

  const dismissAlertToast = useCallback(() => {
    setAlertToast(null);
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      return;
    }
    const rawList = await fetchMyNotifications(40);
    // Keep role, order, support, and system alerts here; chat alerts use real decrypted messages below
    const list = rawList.filter((item) => item.type !== 'message');
    setNotifications(list);

    const watermarkKey = `li-notif-watermark-v1:${user.id}`;
    let watermarkMs = 0;
    try {
      const stored = window.localStorage.getItem(watermarkKey);
      if (stored) {
        watermarkMs = Number(stored) || 0;
      } else {
        watermarkMs = Date.now();
        window.localStorage.setItem(watermarkKey, String(watermarkMs));
      }
    } catch {
      watermarkMs = Date.now();
    }

    const missedUnread = list.filter((item) => {
      if (item.read || notifiedAlertIdsRef.current.has(item.id)) return false;
      const createdMs = Date.parse(item.created_at);
      return !Number.isNaN(createdMs) && createdMs > watermarkMs;
    });

    if (missedUnread.length > 0) {
      const latest = missedUnread[0];
      let maxSeen = watermarkMs;
      missedUnread.forEach((item) => {
        notifiedAlertIdsRef.current.add(item.id);
        const ts = Date.parse(item.created_at);
        if (!Number.isNaN(ts) && ts > maxSeen) maxSeen = ts;
      });
      try {
        window.localStorage.setItem(watermarkKey, String(maxSeen));
      } catch {
        // Ignore storage errors
      }
      void showDeviceNotification({
        title:
          missedUnread.length > 1
            ? `${missedUnread.length} new alerts — ${latest.title}`
            : latest.title,
        body: latest.body,
        url: latest.link || '/account',
        tag: `luminous-alert-${latest.id}`
      });
    }
  }, [user]);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await markNotificationReadApi(id);
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await markAllNotificationsReadApi(user.id);
  }, [user]);

  const refreshUnreadCount = useCallback(async () => {
    if (!user) {
      setUnreadMessageCount(0);
      setUnreadChatPreviews([]);
      return;
    }
    try {
      const [membersRes, recentRes] = await Promise.all([
        supabase
          .from('community_room_members')
          .select('room_id, joined_at, last_read_at, muted')
          .eq('user_id', user.id),
        supabase
          .from('community_messages')
          .select('id, room_id, author_id, author_name, author_avatar, content, is_system, created_at')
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
        muted?: boolean | null;
      }>) || [];
      const readAtByRoom = new Map<string, number>();
      const mutedByRoom = new Map<string, boolean>();
      memberRows.forEach((m) => {
        const ts = Date.parse(m.last_read_at || m.joined_at || '');
        if (!Number.isNaN(ts)) {
          readAtByRoom.set(m.room_id, ts);
        }
        mutedByRoom.set(m.room_id, Boolean(m.muted));
      });

      const unreadRows = (
        recentRes.data as Array<{
          id: string;
          room_id: string;
          author_id: string;
          author_name: string | null;
          author_avatar: string | null;
          content: string | null;
          is_system?: boolean | null;
          created_at: string;
        }>
      ).filter((msg) => {
        if (msg.is_system) return false;
        const lastReadMs = readAtByRoom.get(msg.room_id);
        if (lastReadMs === undefined) return false;
        const msgMs = Date.parse(msg.created_at);
        return !Number.isNaN(msgMs) && msgMs > lastReadMs && msg.room_id !== activeChatRoomIdRef.current;
      });

      setUnreadMessageCount(unreadRows.length);

      const resolver = createDecryptionResolver(user.id);
      const previewTargets = unreadRows.slice(0, 8);
      const resolvedPreviews = await Promise.all(
        previewTargets.map(async (msg) => {
          const dec = await decryptMessageContentForUser(
            user.id,
            msg.room_id,
            msg.author_id,
            msg.content,
            resolver
          );
          const roomKind = dec.roomKind || 'group';
          const roomName = dec.roomName || (roomKind === 'dm' ? 'Direct Message' : 'Community Chat');
          return {
            id: msg.id,
            roomId: msg.room_id,
            roomName,
            roomKind,
            senderName: (msg.author_name || 'Reader').slice(0, 50),
            senderAvatar: sanitizeAvatarUrl(msg.author_avatar),
            preview: dec.text,
            createdAt: msg.created_at
          } satisfies UnreadChatPreview;
        })
      );
      setUnreadChatPreviews(resolvedPreviews);

      // Alert device notification bar for any new unread messages that arrived while suspended/away
      const msgWatermarkKey = `li-msg-watermark-v1:${user.id}`;
      let msgWatermarkMs = 0;
      try {
        const stored = window.localStorage.getItem(msgWatermarkKey);
        if (stored) {
          msgWatermarkMs = Number(stored) || 0;
        } else {
          msgWatermarkMs = Date.now();
          window.localStorage.setItem(msgWatermarkKey, String(msgWatermarkMs));
        }
      } catch {
        msgWatermarkMs = Date.now();
      }

      const prefs = getCommunityPreferences();
      const missedToAlert = resolvedPreviews.filter((item) => {
        if (mutedByRoom.get(item.roomId) || notifiedMessageIdsRef.current.has(item.id)) return false;
        const ts = Date.parse(item.createdAt);
        return !Number.isNaN(ts) && ts > msgWatermarkMs;
      });

      if (missedToAlert.length > 0 && prefs.incomingNotifications && prefs.deviceNotifications) {
        const latest = missedToAlert[0];
        let maxMsgTs = msgWatermarkMs;
        missedToAlert.forEach((item) => {
          notifiedMessageIdsRef.current.add(item.id);
          const ts = Date.parse(item.createdAt);
          if (!Number.isNaN(ts) && ts > maxMsgTs) maxMsgTs = ts;
        });
        try {
          window.localStorage.setItem(msgWatermarkKey, String(maxMsgTs));
        } catch {
          // Ignore storage errors
        }
        const isGroupLike = latest.roomKind !== 'dm';
        void showDeviceNotification({
          title: isGroupLike ? latest.roomName : latest.senderName,
          body: isGroupLike ? `${latest.senderName}: ${latest.preview}` : latest.preview,
          url: `/community?room=${encodeURIComponent(latest.roomId)}`,
          tag: `luminous-chat-${latest.roomId}`
        });
      }
    } catch {
      // Community tables not provisioned yet; silently ignore
    }
  }, [createDecryptionResolver, user]);

  const loadProfile = useCallback(async (activeUser: User | null) => {
    if (!activeUser) {
      setDisplayName('Reader');
      setAvatarUrl(null);
      setRole('reader');
      setAppRole('subscriber');
      setAdminPermissions(READER_NO_PERMISSIONS);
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
      type ProfileRecord = {
        display_name?: string;
        role?: string;
        avatar_url?: string;
        admin_permissions?: unknown;
      };
      let profileRecord: ProfileRecord | null = null;

      const withPermsRes = await supabase
        .from('profiles')
        .select('display_name, role, avatar_url, admin_permissions')
        .eq('id', activeUser.id)
        .maybeSingle();

      if (withPermsRes.error && withPermsRes.error.message.includes('admin_permissions')) {
        const fallbackRes = await supabase
          .from('profiles')
          .select('display_name, role, avatar_url')
          .eq('id', activeUser.id)
          .maybeSingle();
        profileRecord = (fallbackRes.data as ProfileRecord | null) ?? null;
      } else {
        profileRecord = (withPermsRes.data as ProfileRecord | null) ?? null;
      }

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

      // Ensure user's E2EE public key is always published for group/DM key wrapping
      void (async () => {
        try {
          const identity = await ensureUserIdentityKeys(activeUser.id);
          await supabase.from('user_public_keys').upsert(
            {
              user_id: activeUser.id,
              public_key_jwk: identity.publicKeyJwk,
              fingerprint: identity.fingerprint,
              updated_at: new Date().toISOString()
            },
            { onConflict: 'user_id' }
          );
        } catch {
          // Ignore if Web Crypto or user_public_keys table is unavailable
        }
      })();

      const resolvedSuperAdmin =
        emailIsSuperAdmin || appMetaSuperAdmin || profileRecord?.role === 'super_admin';
      const resolvedAdmin =
        resolvedSuperAdmin || profileRecord?.role === 'admin' || appMetaAdmin;
      const resolvedDbRole: UserRole = resolvedSuperAdmin
        ? 'super_admin'
        : resolvedAdmin
          ? 'admin'
          : 'reader';
      setRole(resolvedDbRole);
      setAppRole(
        resolveAppRole(resolvedDbRole, profileRecord?.admin_permissions, activeUser.email)
      );
      if (resolvedSuperAdmin) {
        setAdminPermissions(FULL_ADMIN_PERMISSIONS);
      } else if (resolvedAdmin) {
        setAdminPermissions(sanitizeAdminPermissions(profileRecord?.admin_permissions));
      } else {
        setAdminPermissions(READER_NO_PERMISSIONS);
      }
    } catch {
      setDisplayName(rawMetaName || 'Reader');
      setAvatarUrl(rawMetaAvatar);
      const isSuperFallback = emailIsSuperAdmin || appMetaSuperAdmin;
      const fallbackRole: UserRole = isSuperFallback
        ? 'super_admin'
        : appMetaAdmin
          ? 'admin'
          : 'reader';
      setRole(fallbackRole);
      setAppRole(
        isSuperFallback ? 'super_admin' : appMetaAdmin ? 'administrator' : 'subscriber'
      );
      setAdminPermissions(
        isSuperFallback || appMetaAdmin ? FULL_ADMIN_PERMISSIONS : READER_NO_PERMISSIONS
      );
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
        setUnreadChatPreviews([]);
        setIncomingToast(null);
        setNotifications([]);
        setAlertToast(null);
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
      await Promise.all([refreshUnreadCount(), refreshNotifications()]);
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
            is_system?: boolean;
            created_at?: string;
          };
          if (!msg?.id || !msg.room_id || msg.author_id === user.id || msg.is_system) return;
          const isDifferentRoom = activeChatRoomIdRef.current !== msg.room_id;
          const isTabHidden =
            typeof document !== 'undefined' && document.visibilityState !== 'visible';
          if (isDifferentRoom || isTabHidden) {
            void (async () => {
              const { data: memberRow } = await supabase
                .from('community_room_members')
                .select('room_id, muted')
                .eq('room_id', msg.room_id!)
                .eq('user_id', user.id)
                .maybeSingle();
              if (!memberRow) return;

              const resolver = createDecryptionResolver(user.id);
              const dec = await decryptMessageContentForUser(
                user.id,
                msg.room_id!,
                msg.author_id || '',
                msg.content,
                resolver
              );
              const senderName = (msg.author_name || 'Reader').slice(0, 50);
              const senderAvatar = sanitizeAvatarUrl(msg.author_avatar);
              const roomKind = dec.roomKind || 'group';
              const roomName =
                dec.roomName || (roomKind === 'dm' ? senderName : 'Community Chat');

              if (isDifferentRoom) {
                setUnreadMessageCount((prev) => prev + 1);
                setUnreadChatPreviews((prev) => {
                  const nextItem: UnreadChatPreview = {
                    id: msg.id!,
                    roomId: msg.room_id!,
                    roomName,
                    roomKind,
                    senderName,
                    senderAvatar,
                    preview: dec.text,
                    createdAt: msg.created_at || new Date().toISOString()
                  };
                  return [nextItem, ...prev.filter((p) => p.id !== msg.id)].slice(0, 10);
                });
              }

              const prefs = getCommunityPreferences();
              if (!memberRow.muted && prefs.incomingNotifications) {
                if (isDifferentRoom) {
                  setIncomingToast({
                    id: msg.id!,
                    roomId: msg.room_id!,
                    roomName,
                    roomKind,
                    senderName,
                    senderAvatar,
                    preview: dec.text
                  });
                }
                if (prefs.deviceNotifications && !notifiedMessageIdsRef.current.has(msg.id!)) {
                  notifiedMessageIdsRef.current.add(msg.id!);
                  const msgTs = Date.parse(msg.created_at || '');
                  try {
                    window.localStorage.setItem(
                      `li-msg-watermark-v1:${user.id}`,
                      String(!Number.isNaN(msgTs) ? msgTs : Date.now())
                    );
                  } catch {
                    // Ignore storage errors
                  }
                  const isGroupLike = roomKind !== 'dm';
                  void showDeviceNotification({
                    title: isGroupLike ? roomName : senderName,
                    body: isGroupLike ? `${senderName}: ${dec.text}` : dec.text,
                    url: `/community?room=${encodeURIComponent(msg.room_id!)}`,
                    tag: `luminous-chat-${msg.room_id}-${msg.id}`
                  });
                }
              }
            })();
          }
        }
      )
      .subscribe();

    const userAlertsChannel = supabase
      .channel(`luminous-user-alerts-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_notifications',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          const row = payload.new as UserNotification;
          if (!row?.id || !row.title || row.type === 'message') return;
          setNotifications((prev) => {
            if (prev.some((n) => n.id === row.id)) return prev;
            return [row, ...prev].slice(0, 40);
          });
          setAlertToast(row);
          if (!notifiedAlertIdsRef.current.has(row.id)) {
            notifiedAlertIdsRef.current.add(row.id);
            const ts = Date.parse(row.created_at || '');
            try {
              window.localStorage.setItem(
                `li-notif-watermark-v1:${user.id}`,
                String(!Number.isNaN(ts) ? ts : Date.now())
              );
            } catch {
              // Ignore storage errors
            }
            void showDeviceNotification({
              title: row.title,
              body: row.body,
              url: row.link || '/account',
              tag: `luminous-alert-${row.id}`
            });
          }
          if (row.type === 'admin_role') {
            void loadProfile(user);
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
      if (document.visibilityState === 'visible') {
        void Promise.all([refreshUnreadCount(), refreshNotifications()]);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityOrUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrUnload);
      void supabase.removeChannel(channel);
      void supabase.removeChannel(notifChannel);
      void supabase.removeChannel(userAlertsChannel);
    };
  }, [createDecryptionResolver, loadProfile, refreshNotifications, refreshUnreadCount, user]);

  // Auto-dismiss incoming toast after 5 seconds
  useEffect(() => {
    if (!incomingToast) return;
    const timer = window.setTimeout(() => {
      setIncomingToast(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [incomingToast]);

  // Auto-dismiss alert toast after 7 seconds
  useEffect(() => {
    if (!alertToast) return;
    const timer = window.setTimeout(() => {
      setAlertToast(null);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [alertToast]);

  const unreadAlertCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    void syncAppBadge(user ? unreadAlertCount + unreadMessageCount : 0);
  }, [unreadAlertCount, unreadMessageCount, user]);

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
      setUnreadChatPreviews([]);
      setIncomingToast(null);
      setNotifications([]);
      setAlertToast(null);
      clearLocalReadingSnapshot();
    }
    return { error: error ? new Error(error.message) : null };
  }, [user]);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const hasPermission = useCallback(
    (key: AdminPermissionKey) => {
      if (role === 'super_admin') return true;
      if (role !== 'admin') return false;
      return Boolean(adminPermissions[key]);
    },
    [adminPermissions, role]
  );

  void activeChatRoomId;

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        displayName,
        avatarUrl,
        role,
        appRole,
        appRoleLabel: getAppRoleLabel(appRole),
        isAdmin: role === 'admin' || role === 'super_admin',
        isSuperAdmin: role === 'super_admin',
        adminPermissions,
        hasPermission,
        loading,
        onlineUserIds,
        unreadMessageCount,
        unreadChatPreviews,
        incomingToast,
        dismissIncomingToast,
        notifications,
        unreadNotificationCount: unreadAlertCount,
        alertToast,
        dismissAlertToast,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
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
