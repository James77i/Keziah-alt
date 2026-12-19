import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  BarChart3,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  Copy,
  Edit3,
  Eye,
  Forward,
  Globe,
  Link2,
  Lock,
  LogIn,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Pin,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  ShieldCheck,
  Smile,
  Trash2,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { SelectMenu } from '../components/SelectMenu';
import { E2eeKeyModal } from '../components/E2eeKeyModal';
import { GroupInfoDrawer } from '../components/GroupInfoDrawer';
import { EmojiText, WhatsAppEmoji } from '../components/WhatsAppEmoji';
import {
  decryptDmMessage,
  decryptGroupMessage,
  encryptDmMessage,
  encryptGroupMessage,
  ensureUserIdentityKeys,
  exportRawRoomKeyBase64,
  generateGroupRoomKey,
  isEncryptedEnvelope,
  loadStoredRoomKeys,
  saveStoredRoomKey,
  unwrapGroupKeyFromSender,
  unwrapInlineGroupKeyFromEnvelope,
  wrapGroupKeyForMember,
  type StoredIdentityKeys,
  type WrappedGroupKeyEntry
} from '../lib/e2ee';
import { createInAppNotification, sendEmailNotification } from '../lib/notifications';
import {
  CHAT_QUICK_REACTIONS,
  COMMUNITY_SQL_SETUP,
  FEED_REACTION_EMOJIS,
  FEED_TOPICS,
  formatChatDateDivider,
  formatChatTime,
  formatLastSeen,
  formatRelativeTime,
  generateInviteCode,
  getDmPartnerId,
  sanitizeCommunityAvatar,
  sanitizeCommunityText,
  type CommunityComment,
  type CommunityMessage,
  type CommunityPollVote,
  type CommunityPost,
  type CommunityPresenceRow,
  type CommunityReaction,
  type CommunityReader,
  type CommunityRoom,
  type CommunityRoomKeyRow,
  type CommunityRoomMember,
  type DiscoverableGroup
} from '../lib/community';

const WhatsAppEmojiPicker = lazy(() =>
  import('../components/WhatsAppEmojiPicker').then((mod) => ({
    default: mod.WhatsAppEmojiPicker
  }))
);

type CommunityMode = 'feed' | 'chats' | 'channels';

function AvatarBadge({
  name,
  avatarUrl,
  sizeClass = 'w-9 h-9 text-xs',
  isOnline = false
}: {
  name: string;
  avatarUrl?: string | null;
  sizeClass?: string;
  isOnline?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const safeAvatar = sanitizeCommunityAvatar(avatarUrl);
  const initial = (name || 'R').trim().charAt(0).toUpperCase();

  return (
    <span className="relative inline-flex shrink-0">
      {safeAvatar && !failed ? (
        <img
          src={safeAvatar}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`${sizeClass} rounded-full object-cover shrink-0`}
        />
      ) : (
        <span
          className={`${sizeClass} rounded-full bg-li-accent text-li-accent-fg font-bold inline-flex items-center justify-center shrink-0`}
        >
          {initial}
        </span>
      )}
      {isOnline && (
        <span
          aria-label="Online"
          className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22c55e] ring-2 ring-white dark:ring-[#121212]"
        />
      )}
    </span>
  );
}

export function CommunityPage() {
  const {
    user,
    session,
    displayName,
    avatarUrl,
    isAdmin,
    loading: authLoading,
    onlineUserIds: globalOnlineUserIds,
    setActiveChatRoomId,
    refreshUnreadCount
  } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mode, setMode] = useState<CommunityMode>('feed');
  const [loading, setLoading] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [needsSqlUpgrade, setNeedsSqlUpgrade] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Shared Directory & Rooms
  const [rooms, setRooms] = useState<CommunityRoom[]>([]);
  const [memberships, setMemberships] = useState<CommunityRoomMember[]>([]);
  const [readers, setReaders] = useState<CommunityReader[]>([]);
  const [presenceByUser, setPresenceByUser] = useState<Record<string, CommunityPresenceRow>>({});
  const [recentMessages, setRecentMessages] = useState<CommunityMessage[]>([]);

  // Facebook-style Feed State
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [reactions, setReactions] = useState<CommunityReaction[]>([]);
  const [pollVotes, setPollVotes] = useState<CommunityPollVote[]>([]);
  const [topicFilter, setTopicFilter] = useState<string>('All');
  const [feedSearch, setFeedSearch] = useState<string>('');
  const [postDraft, setPostDraft] = useState<string>('');
  const [postTopic, setPostTopic] = useState<string>('General');
  const [showPollBuilder, setShowPollBuilder] = useState<boolean>(false);
  const [pollQuestion, setPollQuestion] = useState<string>('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [publishingPost, setPublishingPost] = useState<boolean>(false);
  const [expandedPostIds, setExpandedPostIds] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // WhatsApp & Telegram Chats / Channels State
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [mobileShowThread, setMobileShowThread] = useState<boolean>(false);
  const [roomSearch, setRoomSearch] = useState<string>('');
  const [messages, setMessages] = useState<CommunityMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);
  const [messageDraft, setMessageDraft] = useState<string>('');
  const [sendingMessage, setSendingMessage] = useState<boolean>(false);
  const [replyTarget, setReplyTarget] = useState<CommunityMessage | null>(null);
  const [editingTarget, setEditingTarget] = useState<CommunityMessage | null>(null);
  const [forwardTarget, setForwardTarget] = useState<CommunityMessage | null>(null);
  const [roomOnlineUserIds, setRoomOnlineUserIds] = useState<string[]>([]);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [readBroadcastByRoom, setReadBroadcastByRoom] = useState<Record<string, string>>({});
  const [deliveredBroadcastByRoom, setDeliveredBroadcastByRoom] = useState<Record<string, string>>({});

  // In-chat UX state
  const [openMenuMsgId, setOpenMenuMsgId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [highlightMsgId, setHighlightMsgId] = useState<string | null>(null);
  const [showInChatSearch, setShowInChatSearch] = useState<boolean>(false);
  const [inChatQuery, setInChatQuery] = useState<string>('');
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [showScrollBottom, setShowScrollBottom] = useState<boolean>(false);

  // New DM / New Group / Discover / Security / Group Info state
  const [showNewDmPicker, setShowNewDmPicker] = useState<boolean>(false);
  const [creatingDmUserId, setCreatingDmUserId] = useState<string | null>(null);
  const [showNewRoomForm, setShowNewRoomForm] = useState<boolean>(false);
  const [newRoomName, setNewRoomName] = useState<string>('');
  const [newRoomDesc, setNewRoomDesc] = useState<string>('');
  const [newRoomKind, setNewRoomKind] = useState<'group' | 'channel'>('group');
  const [newGroupIsPrivate, setNewGroupIsPrivate] = useState<boolean>(false);
  const [newGroupAdminsOnly, setNewGroupAdminsOnly] = useState<boolean>(false);
  const [newGroupMemberIds, setNewGroupMemberIds] = useState<string[]>([]);
  const [discoverableGroups, setDiscoverableGroups] = useState<DiscoverableGroup[]>([]);
  const [showDiscoverModal, setShowDiscoverModal] = useState<boolean>(false);
  const [inviteCodeInput, setInviteCodeInput] = useState<string>('');
  const [joiningBusy, setJoiningBusy] = useState<boolean>(false);
  const [showGroupInfoDrawer, setShowGroupInfoDrawer] = useState<boolean>(false);
  const [showSecurityModal, setShowSecurityModal] = useState<boolean>(false);

  // E2EE State (private keys and decrypted messages stay strictly in browser memory / localStorage)
  const [myE2eeKeys, setMyE2eeKeys] = useState<StoredIdentityKeys | null>(null);
  const [peerKeysByUser, setPeerKeysByUser] = useState<
    Record<string, { jwk: JsonWebKey; fingerprint: string }>
  >({});
  const [roomKeysByRoom, setRoomKeysByRoom] = useState<Record<string, CryptoKey[]>>({});
  const [decryptedByMsgId, setDecryptedByMsgId] = useState<
    Record<string, { text: string; decrypted: boolean; reason?: string }>
  >({});

  const messagesScrollRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const realtimeChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  const myE2eeKeysRef = useRef<StoredIdentityKeys | null>(null);
  const peerKeysRef = useRef<Record<string, { jwk: JsonWebKey; fingerprint: string }>>({});
  const roomKeysRef = useRef<Record<string, CryptoKey[]>>({});
  const roomKeyB64CacheRef = useRef<Record<string, Set<string>>>({});
  const membershipsRef = useRef<CommunityRoomMember[]>([]);

  useEffect(() => {
    myE2eeKeysRef.current = myE2eeKeys;
  }, [myE2eeKeys]);
  useEffect(() => {
    peerKeysRef.current = peerKeysByUser;
  }, [peerKeysByUser]);
  useEffect(() => {
    roomKeysRef.current = roomKeysByRoom;
  }, [roomKeysByRoom]);
  useEffect(() => {
    membershipsRef.current = memberships;
  }, [memberships]);

  const registerRoomKey = useCallback(
    async (roomId: string, key: CryptoKey) => {
      if (!user) return;
      try {
        const b64 = await exportRawRoomKeyBase64(key);
        const existingSet = roomKeyB64CacheRef.current[roomId] || new Set<string>();
        if (existingSet.has(b64)) return;
        existingSet.add(b64);
        roomKeyB64CacheRef.current[roomId] = existingSet;
        await saveStoredRoomKey(user.id, roomId, key);
      } catch {
        // Proceed in-memory if export fails
      }
      const current = roomKeysRef.current[roomId] || [];
      const updated = [key, ...current].slice(0, 10);
      roomKeysRef.current = { ...roomKeysRef.current, [roomId]: updated };
      setRoomKeysByRoom((prev) => ({ ...prev, [roomId]: updated }));
    },
    [user]
  );

  const refreshMissingPeerKeys = useCallback(async (userIds: string[]) => {
    const missing = Array.from(new Set(userIds)).filter(
      (uid) => uid && !peerKeysRef.current[uid]?.jwk
    );
    if (missing.length === 0) return;
    const { data, error } = await supabase
      .from('user_public_keys')
      .select('user_id, public_key_jwk, fingerprint')
      .in('user_id', missing);
    if (error || !Array.isArray(data) || data.length === 0) return;

    const additions: Record<string, { jwk: JsonWebKey; fingerprint: string }> = {};
    (data as Array<{ user_id: string; public_key_jwk: JsonWebKey; fingerprint?: string }>).forEach(
      (row) => {
        if (row.user_id && row.public_key_jwk?.x) {
          additions[row.user_id] = {
            jwk: row.public_key_jwk,
            fingerprint: row.fingerprint || ''
          };
        }
      }
    );
    if (Object.keys(additions).length > 0) {
      peerKeysRef.current = { ...peerKeysRef.current, ...additions };
      setPeerKeysByUser((prev) => ({ ...prev, ...additions }));
    }
  }, []);

  const loadCommunityData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setSetupError(null);
    setActionError(null);

    const [
      roomsRes,
      membersRes,
      postsRes,
      commentsRes,
      reactionsRes,
      votesRes,
      readersRes,
      recentMsgsRes,
      presenceRes,
      pubKeysRes,
      roomKeysRes,
      discoverRes
    ] = await Promise.all([
      supabase.from('community_rooms').select('*').order('created_at', { ascending: true }),
      supabase.from('community_room_members').select('*'),
      supabase
        .from('community_posts')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(80),
      supabase
        .from('community_comments')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(300),
      supabase.from('community_reactions').select('*').limit(500),
      supabase.from('community_poll_votes').select('*').limit(500),
      supabase.rpc('list_community_readers'),
      supabase
        .from('community_messages')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(300),
      supabase.from('community_presence').select('*'),
      supabase.from('user_public_keys').select('user_id, public_key_jwk, fingerprint'),
      supabase
        .from('community_room_keys')
        .select('room_id, user_id, sender_id, wrapped_key, iv, key_version')
        .eq('user_id', user.id),
      supabase.rpc('list_discoverable_groups')
    ]);

    const firstError =
      roomsRes.error ||
      postsRes.error ||
      commentsRes.error ||
      reactionsRes.error ||
      votesRes.error;

    if (firstError) {
      const msg = firstError.message.toLowerCase();
      if (
        msg.includes('does not exist') ||
        msg.includes('could not find the table') ||
        msg.includes('permission denied')
      ) {
        setSetupError(firstError.message);
      } else {
        setActionError(firstError.message);
      }
      setLoading(false);
      return;
    }

    const fetchedRooms = (roomsRes.data as CommunityRoom[] | null) || [];
    const fetchedPosts = (postsRes.data as CommunityPost[] | null) || [];
    const fetchedMembers = (membersRes.data as CommunityRoomMember[] | null) || [];
    const fetchedRecent = ((recentMsgsRes.data as CommunityMessage[] | null) || []).slice().reverse();

    // Ensure local Web Crypto E2EE identity keypair exists & publish public key ONLY
    let activeKeys = myE2eeKeysRef.current;
    try {
      activeKeys = await ensureUserIdentityKeys(user.id);
      setMyE2eeKeys(activeKeys);
      myE2eeKeysRef.current = activeKeys;
      if (!pubKeysRes.error) {
        await supabase.from('user_public_keys').upsert(
          {
            user_id: user.id,
            public_key_jwk: activeKeys.publicKeyJwk,
            fingerprint: activeKeys.fingerprint,
            updated_at: new Date().toISOString()
          },
          { onConflict: 'user_id' }
        );
      }
    } catch {
      // Browser without subtle crypto
    }

    // Build peer public key lookup map
    const nextPeerKeys: Record<string, { jwk: JsonWebKey; fingerprint: string }> = {};
    if (activeKeys) {
      nextPeerKeys[user.id] = { jwk: activeKeys.publicKeyJwk, fingerprint: activeKeys.fingerprint };
    }
    if (!pubKeysRes.error && Array.isArray(pubKeysRes.data)) {
      (pubKeysRes.data as Array<{ user_id: string; public_key_jwk: JsonWebKey; fingerprint?: string }>).forEach((row) => {
        if (row.user_id && row.public_key_jwk?.x) {
          nextPeerKeys[row.user_id] = {
            jwk: row.public_key_jwk,
            fingerprint: row.fingerprint || ''
          };
        }
      });
    }
    if (!readersRes.error && Array.isArray(readersRes.data)) {
      (readersRes.data as CommunityReader[]).forEach((r) => {
        if (r.id && r.public_key_jwk?.x && !nextPeerKeys[r.id]) {
          nextPeerKeys[r.id] = {
            jwk: r.public_key_jwk,
            fingerprint: r.fingerprint || ''
          };
        }
      });
    }
    setPeerKeysByUser(nextPeerKeys);
    peerKeysRef.current = nextPeerKeys;

    // Hydrate cached group keys from local browser keyring, then merge unwrapped DB keys
    const storedRing = await loadStoredRoomKeys(user.id);
    const mergedRing: Record<string, CryptoKey[]> = { ...roomKeysRef.current };
    const b64Sets: Record<string, Set<string>> = { ...roomKeyB64CacheRef.current };

    for (const [rId, keys] of Object.entries(storedRing)) {
      const set = b64Sets[rId] || new Set<string>();
      const list = [...(mergedRing[rId] || [])];
      for (const k of keys) {
        try {
          const b64 = await exportRawRoomKeyBase64(k);
          if (!set.has(b64)) {
            set.add(b64);
            list.push(k);
          }
        } catch {
          list.push(k);
        }
      }
      b64Sets[rId] = set;
      mergedRing[rId] = list.slice(0, 10);
    }

    if (activeKeys && !roomKeysRes.error && Array.isArray(roomKeysRes.data)) {
      for (const rk of roomKeysRes.data as CommunityRoomKeyRow[]) {
        const senderKey = nextPeerKeys[rk.sender_id];
        if (!senderKey) continue;
        try {
          const unwrappedKey = await unwrapGroupKeyFromSender(
            activeKeys.privateKeyJwk,
            senderKey.jwk,
            rk.room_id,
            rk.wrapped_key,
            rk.iv
          );
          const b64 = await exportRawRoomKeyBase64(unwrappedKey);
          const set = b64Sets[rk.room_id] || new Set<string>();
          if (!set.has(b64)) {
            set.add(b64);
            b64Sets[rk.room_id] = set;
            mergedRing[rk.room_id] = [unwrappedKey, ...(mergedRing[rk.room_id] || [])].slice(0, 10);
            await saveStoredRoomKey(user.id, rk.room_id, unwrappedKey);
          }
        } catch {
          // Will retry via inline message envelope or live broadcast if sender rotated
        }
      }
    }
    roomKeyB64CacheRef.current = b64Sets;
    roomKeysRef.current = mergedRing;
    setRoomKeysByRoom(mergedRing);

    // Discoverable public groups
    if (!discoverRes.error && Array.isArray(discoverRes.data)) {
      setDiscoverableGroups(discoverRes.data as DiscoverableGroup[]);
    } else {
      setDiscoverableGroups(
        fetchedRooms
          .filter((r) => r.kind === 'group' && !r.is_private)
          .map((r) => ({
            id: r.id,
            slug: r.slug,
            name: r.name,
            description: r.description,
            member_count: fetchedMembers.filter((m) => m.room_id === r.id).length,
            is_member: fetchedMembers.some((m) => m.room_id === r.id && m.user_id === user.id),
            only_admins_send: Boolean(r.only_admins_send),
            group_avatar_url: r.group_avatar_url
          }))
      );
    }

    // Detect if upgraded E2EE / receipt / presence tables exist yet
    if (presenceRes.error || pubKeysRes.error || roomKeysRes.error) {
      setNeedsSqlUpgrade(true);
    } else {
      setNeedsSqlUpgrade(false);
    }
    if (!presenceRes.error) {
      const nextPresence: Record<string, CommunityPresenceRow> = {};
      ((presenceRes.data as CommunityPresenceRow[] | null) || []).forEach((row) => {
        nextPresence[row.user_id] = row;
      });
      setPresenceByUser(nextPresence);
    }

    setRooms(fetchedRooms);
    setMemberships(fetchedMembers);
    setPosts(fetchedPosts);
    setComments((commentsRes.data as CommunityComment[] | null) || []);
    setReactions((reactionsRes.data as CommunityReaction[] | null) || []);
    setPollVotes((votesRes.data as CommunityPollVote[] | null) || []);
    setRecentMessages(fetchedRecent);

    // Build selectable reader directory from RPC + post authors (deduped, excluding self)
    const dirMap = new Map<string, CommunityReader>();
    if (!readersRes.error && Array.isArray(readersRes.data)) {
      (readersRes.data as CommunityReader[]).forEach((r) => {
        if (r.id && r.id !== user.id) {
          dirMap.set(r.id, r);
        }
      });
    }
    fetchedPosts.forEach((p) => {
      if (p.author_id && p.author_id !== user.id && !dirMap.has(p.author_id)) {
        dirMap.set(p.author_id, {
          id: p.author_id,
          display_name: p.author_name,
          avatar_url: p.author_avatar
        });
      }
    });
    setReaders(Array.from(dirMap.values()));

    // Mark all joined rooms delivered when entering Community
    const nowIso = new Date().toISOString();
    const myMemberRooms = fetchedMembers.filter((m) => m.user_id === user.id);
    if (myMemberRooms.length > 0) {
      void supabase
        .from('community_room_members')
        .update({ last_delivered_at: nowIso })
        .eq('user_id', user.id)
        .then(({ error }) => {
          if (error && error.message.toLowerCase().includes('last_delivered_at')) {
            setNeedsSqlUpgrade(true);
          }
        });
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const run = async () => {
      await loadCommunityData();
    };
    void run();
  }, [loadCommunityData, user]);

  // Handle deep-link /community?room=<id> from floating notification toast
  useEffect(() => {
    const targetRoomId = searchParams.get('room');
    if (!targetRoomId || rooms.length === 0) return;
    const target = rooms.find((r) => r.id === targetRoomId);
    if (!target) return;

    const applyTarget = async () => {
      await Promise.resolve();
      setMode(target.kind === 'channel' ? 'channels' : 'chats');
      setSelectedRoomId(target.id);
      setMobileShowThread(true);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('room');
      setSearchParams(nextParams, { replace: true });
    };
    void applyTarget();
  }, [rooms, searchParams, setSearchParams]);

  // Handle WhatsApp-style deep-link /community?invite=<code>
  useEffect(() => {
    const inviteCode = searchParams.get('invite');
    if (!inviteCode || !user) return;
    const joinInvite = async () => {
      setJoiningBusy(true);
      const { data: joinedRoomId, error } = await supabase.rpc('join_group_by_invite', {
        p_invite_code: inviteCode.trim()
      });
      if (error) {
        setActionError(error.message || 'Could not join group from invite link.');
      } else if (joinedRoomId) {
        await loadCommunityData();
        setMode('chats');
        setSelectedRoomId(String(joinedRoomId));
        setMobileShowThread(true);
      }
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('invite');
      setSearchParams(nextParams, { replace: true });
      setJoiningBusy(false);
    };
    const timer = window.setTimeout(() => {
      void joinInvite();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadCommunityData, searchParams, setSearchParams, user]);

  // Map latest message + unread count per room
  const lastMessageByRoom = useMemo(() => {
    const map: Record<string, CommunityMessage> = {};
    recentMessages.forEach((msg) => {
      const existing = map[msg.room_id];
      if (!existing || msg.created_at >= existing.created_at) {
        map[msg.room_id] = msg;
      }
    });
    return map;
  }, [recentMessages]);

  // STRICT PRIVACY: Only list DMs & Groups where current user is actually a member
  const chatRooms = useMemo(() => {
    if (!user) return [];
    const myRoomIds = new Set(
      memberships.filter((m) => m.user_id === user.id).map((m) => m.room_id)
    );
    return rooms
      .filter(
        (r) =>
          (r.kind === 'group' || r.kind === 'dm') &&
          (myRoomIds.has(r.id) || r.created_by === user.id)
      )
      .slice()
      .sort((a, b) => {
        const aTime = lastMessageByRoom[a.id]?.created_at || a.created_at;
        const bTime = lastMessageByRoom[b.id]?.created_at || b.created_at;
        return bTime.localeCompare(aTime);
      });
  }, [lastMessageByRoom, memberships, rooms, user]);

  const broadcastChannels = useMemo(() => {
    return rooms
      .filter((r) => r.kind === 'channel')
      .slice()
      .sort((a, b) => {
        const aTime = lastMessageByRoom[a.id]?.created_at || a.created_at;
        const bTime = lastMessageByRoom[b.id]?.created_at || b.created_at;
        return bTime.localeCompare(aTime);
      });
  }, [lastMessageByRoom, rooms]);

  const resolveDmPartner = useCallback(
    (room: CommunityRoom): { id: string | null; name: string; avatar: string | null } => {
      if (!user || room.kind !== 'dm') {
        return { id: null, name: room.name, avatar: null };
      }
      const partnerId = getDmPartnerId(room.slug, user.id);
      if (partnerId) {
        const reader = readers.find((r) => r.id === partnerId);
        if (reader) {
          return { id: partnerId, name: reader.display_name, avatar: reader.avatar_url };
        }
        const msgFromPartner =
          recentMessages.find((m) => m.room_id === room.id && m.author_id === partnerId) ||
          messages.find((m) => m.room_id === room.id && m.author_id === partnerId);
        if (msgFromPartner) {
          return {
            id: partnerId,
            name: msgFromPartner.author_name,
            avatar: msgFromPartner.author_avatar
          };
        }
      }
      const parts = room.name.split(' & ');
      const otherName = parts.find((p) => p.trim() !== displayName.trim()) || room.name;
      return { id: partnerId, name: otherName, avatar: null };
    },
    [displayName, messages, readers, recentMessages, user]
  );

  const resolveDisplayContent = useCallback(
    (msg: CommunityMessage | null | undefined): string => {
      if (!msg) return '';
      if (msg.is_system) return msg.content;
      const decrypted = decryptedByMsgId[msg.id];
      if (decrypted) return decrypted.text;
      if (isEncryptedEnvelope(msg.content)) return '🔒 End-to-end encrypted message';
      return msg.content;
    },
    [decryptedByMsgId]
  );

  const visibleRoomList = useMemo(() => {
    const base = mode === 'channels' ? broadcastChannels : chatRooms;
    const q = roomSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((r) => {
      const resolvedName = r.kind === 'dm' ? resolveDmPartner(r).name : r.name;
      const lastPreview = resolveDisplayContent(lastMessageByRoom[r.id]);
      return (
        resolvedName.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        lastPreview.toLowerCase().includes(q)
      );
    });
  }, [broadcastChannels, chatRooms, lastMessageByRoom, mode, resolveDisplayContent, resolveDmPartner, roomSearch]);

  const activeRoom = useMemo(() => {
    if (mode === 'feed') return null;
    const list = mode === 'channels' ? broadcastChannels : chatRooms;
    const match = list.find((r) => r.id === selectedRoomId);
    return match || list[0] || null;
  }, [broadcastChannels, chatRooms, mode, selectedRoomId]);

  // Sync activeRoom ID to AuthContext so floating toasts don't fire for the room currently open
  useEffect(() => {
    const currentId = activeRoom?.id || null;
    activeRoomIdRef.current = currentId;
    setActiveChatRoomId(currentId);
    return () => {
      setActiveChatRoomId(null);
    };
  }, [activeRoom?.id, setActiveChatRoomId]);

  const unreadByRoom = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!user) return counts;

    rooms.forEach((room) => {
      if (room.id === activeRoom?.id) {
        counts[room.id] = 0;
        return;
      }
      const myMember = memberships.find((m) => m.room_id === room.id && m.user_id === user.id);
      const lastReadIso = myMember?.last_read_at || myMember?.joined_at || '';
      const lastReadMs = lastReadIso ? Date.parse(lastReadIso) : 0;

      const unreadCount = recentMessages.filter((msg) => {
        if (msg.room_id !== room.id || msg.author_id === user.id) return false;
        const msgMs = Date.parse(msg.created_at);
        return !Number.isNaN(msgMs) && msgMs > lastReadMs;
      }).length;
      counts[room.id] = unreadCount;
    });
    return counts;
  }, [activeRoom?.id, memberships, recentMessages, rooms, user]);

  const chatsUnreadTotal = useMemo(
    () => chatRooms.reduce((sum, r) => sum + (unreadByRoom[r.id] || 0), 0),
    [chatRooms, unreadByRoom]
  );

  const channelsUnreadTotal = useMemo(
    () => broadcastChannels.reduce((sum, r) => sum + (unreadByRoom[r.id] || 0), 0),
    [broadcastChannels, unreadByRoom]
  );

  // Mark room as read (DB + realtime broadcast for zero-latency blue double ticks)
  const markRoomRead = useCallback(
    async (room: CommunityRoom) => {
      if (!user) return;
      const nowIso = new Date().toISOString();

      // Broadcast immediate read receipt to active room peers
      if (realtimeChannelRef.current) {
        void realtimeChannelRef.current.send({
          type: 'broadcast',
          event: 'read_receipt',
          payload: { userId: user.id, roomId: room.id, readAt: nowIso }
        });
      }

      // Optimistically update local membership timestamp
      setMemberships((prev) => {
        const exists = prev.some((m) => m.room_id === room.id && m.user_id === user.id);
        if (exists) {
          return prev.map((m) =>
            m.room_id === room.id && m.user_id === user.id
              ? { ...m, last_delivered_at: nowIso, last_read_at: nowIso }
              : m
          );
        }
        return [
          ...prev,
          {
            room_id: room.id,
            user_id: user.id,
            role: 'member',
            muted: false,
            joined_at: nowIso,
            last_delivered_at: nowIso,
            last_read_at: nowIso
          }
        ];
      });

      const { error } = await supabase.from('community_room_members').upsert(
        {
          room_id: room.id,
          user_id: user.id,
          role: 'member',
          last_delivered_at: nowIso,
          last_read_at: nowIso
        },
        { onConflict: 'room_id,user_id' }
      );

      if (error && error.message.toLowerCase().includes('last_read_at')) {
        setNeedsSqlUpgrade(true);
      }
      await refreshUnreadCount();
    },
    [refreshUnreadCount, user]
  );

  // Decrypt a batch of messages for a given room (keeps plaintext strictly in memory)
  const decryptMessagesForRoom = useCallback(
    async (room: CommunityRoom, msgList: CommunityMessage[]) => {
      if (!user || room.kind === 'channel') return;
      const myKeys = myE2eeKeysRef.current;
      if (!myKeys) return;

      const encrypted = msgList.filter((m) => !m.is_system && isEncryptedEnvelope(m.content));
      if (encrypted.length === 0) return;

      const updates: Record<string, { text: string; decrypted: boolean; reason?: string }> = {};
      if (room.kind === 'dm') {
        const partnerId = getDmPartnerId(room.slug, user.id);
        if (partnerId && !peerKeysRef.current[partnerId]) {
          await refreshMissingPeerKeys([partnerId]);
        }
        const partnerKey = partnerId ? peerKeysRef.current[partnerId] : undefined;
        if (!partnerKey) {
          encrypted.forEach((m) => {
            updates[m.id] = {
              text: 'Encrypted chat — Waiting for recipient device key',
              decrypted: false,
              reason: 'missing_peer_key'
            };
          });
        } else {
          await Promise.all(
            encrypted.map(async (m) => {
              updates[m.id] = await decryptDmMessage(myKeys, partnerKey.jwk, room.slug, m.content);
            })
          );
        }
      } else if (room.kind === 'group') {
        await refreshMissingPeerKeys(encrypted.map((m) => m.author_id));

        // 1. Extract any WhatsApp-style inline sender-key envelopes carried inside the messages
        for (const m of encrypted) {
          const inlineKey = await unwrapInlineGroupKeyFromEnvelope(
            user.id,
            myKeys.privateKeyJwk,
            peerKeysRef.current,
            room.id,
            m.content,
            m.author_id
          );
          if (inlineKey) {
            await registerRoomKey(room.id, inlineKey);
          }
        }

        // 2. If room keys are still missing/incomplete, check community_room_keys DB rows
        let keyRing = roomKeysRef.current[room.id] || [];
        if (keyRing.length === 0) {
          const { data: rkRows } = await supabase
            .from('community_room_keys')
            .select('room_id, user_id, sender_id, wrapped_key, iv, key_version')
            .eq('room_id', room.id)
            .eq('user_id', user.id);
          if (Array.isArray(rkRows) && rkRows.length > 0) {
            const typedRows = rkRows as CommunityRoomKeyRow[];
            await refreshMissingPeerKeys(typedRows.map((r) => r.sender_id));
            for (const rk of typedRows) {
              const senderKey = peerKeysRef.current[rk.sender_id];
              if (!senderKey) continue;
              try {
                const unwrapped = await unwrapGroupKeyFromSender(
                  myKeys.privateKeyJwk,
                  senderKey.jwk,
                  room.id,
                  rk.wrapped_key,
                  rk.iv
                );
                await registerRoomKey(room.id, unwrapped);
              } catch {
                // Skip mismatched sender row
              }
            }
            keyRing = roomKeysRef.current[room.id] || [];
          }
        }

        await Promise.all(
          encrypted.map(async (m) => {
            updates[m.id] = await decryptGroupMessage(keyRing, m.content);
          })
        );

        // 3. If any message couldn't decrypt yet, ask online group members to live-sync keys
        const needsSync = Object.values(updates).some((u) => !u.decrypted);
        if (needsSync && realtimeChannelRef.current) {
          void realtimeChannelRef.current.send({
            type: 'broadcast',
            event: 'request_room_key',
            payload: {
              roomId: room.id,
              userId: user.id,
              publicKeyJwk: myKeys.publicKeyJwk,
              fingerprint: myKeys.fingerprint
            }
          });
        }
      }

      if (Object.keys(updates).length > 0) {
        setDecryptedByMsgId((prev) => ({ ...prev, ...updates }));
      }
    },
    [refreshMissingPeerKeys, registerRoomKey, user]
  );

  // Wrap a group's AES-256-GCM key for one or more members (used on group create / member add / auto-sync)
  const wrapAndShareGroupKey = useCallback(
    async (roomId: string, roomKey: CryptoKey, memberIds: string[]) => {
      if (!user || !myE2eeKeysRef.current) return;
      const myKeys = myE2eeKeysRef.current;
      const uniqueTargets = Array.from(new Set([user.id, ...memberIds]));
      await refreshMissingPeerKeys(uniqueTargets);

      const rows: Array<{
        room_id: string;
        user_id: string;
        sender_id: string;
        wrapped_key: string;
        iv: string;
        key_version: number;
      }> = [];

      for (const targetId of uniqueTargets) {
        const pubInfo = peerKeysRef.current[targetId];
        if (!pubInfo?.jwk) continue;
        try {
          const wrapped = await wrapGroupKeyForMember(
            myKeys.privateKeyJwk,
            pubInfo.jwk,
            roomId,
            roomKey
          );
          rows.push({
            room_id: roomId,
            user_id: targetId,
            sender_id: user.id,
            wrapped_key: wrapped.wrappedKey,
            iv: wrapped.iv,
            key_version: 1
          });
        } catch {
          // Skip invalid key
        }
      }
      if (rows.length > 0) {
        await supabase
          .from('community_room_keys')
          .upsert(rows, { onConflict: 'room_id,user_id,key_version' });
      }
    },
    [refreshMissingPeerKeys, user]
  );

  // Ensure a group room has an active encryption key
  const ensureGroupKey = useCallback(
    async (room: CommunityRoom): Promise<CryptoKey | null> => {
      const existing = roomKeysRef.current[room.id]?.[0];
      if (existing) return existing;
      const myKeys = myE2eeKeysRef.current;
      if (!myKeys || !user) return null;

      // Try fetching from DB first in case another member already initialized it
      const { data: rkRows } = await supabase
        .from('community_room_keys')
        .select('room_id, user_id, sender_id, wrapped_key, iv, key_version')
        .eq('room_id', room.id)
        .eq('user_id', user.id);

      if (Array.isArray(rkRows) && rkRows.length > 0) {
        const typed = rkRows as CommunityRoomKeyRow[];
        await refreshMissingPeerKeys(typed.map((r) => r.sender_id));
        for (const rkRow of typed) {
          const senderKey = peerKeysRef.current[rkRow.sender_id];
          if (!senderKey) continue;
          try {
            const key = await unwrapGroupKeyFromSender(
              myKeys.privateKeyJwk,
              senderKey.jwk,
              room.id,
              rkRow.wrapped_key,
              rkRow.iv
            );
            await registerRoomKey(room.id, key);
            return key;
          } catch {
            // Try next row
          }
        }
      }

      // Generate fresh AES-256-GCM room key and distribute wrapped copies to current members
      const newKey = await generateGroupRoomKey();
      await registerRoomKey(room.id, newKey);
      const memberIds = memberships.filter((m) => m.room_id === room.id).map((m) => m.user_id);
      await wrapAndShareGroupKey(room.id, newKey, memberIds);
      return newKey;
    },
    [memberships, refreshMissingPeerKeys, registerRoomKey, user, wrapAndShareGroupKey]
  );

  // Load messages + decrypt for the active Chat/Channel room
  const loadRoomMessages = useCallback(
    async (room: CommunityRoom) => {
      setLoadingMessages(true);
      const { data, error } = await supabase
        .from('community_messages')
        .select('*')
        .eq('room_id', room.id)
        .order('created_at', { ascending: true })
        .limit(150);

      setReplyTarget(null);
      setEditingTarget(null);
      setOpenMenuMsgId(null);
      setShowEmojiPicker(false);
      setTypingUsers({});
      setShowScrollBottom(false);

      if (!error && data) {
        const list = data as CommunityMessage[];
        setMessages(list);
        await decryptMessagesForRoom(room, list);
      }
      setLoadingMessages(false);
      await markRoomRead(room);
    },
    [decryptMessagesForRoom, markRoomRead]
  );

  useEffect(() => {
    if (!user || !activeRoom) return;
    const run = async () => {
      await loadRoomMessages(activeRoom);
    };
    void run();
  }, [activeRoom, loadRoomMessages, user]);

  // Re-decrypt messages whenever room keys or identity keys finish loading/importing
  useEffect(() => {
    if (!activeRoom || messages.length === 0 || !myE2eeKeys) return;
    const timer = window.setTimeout(() => {
      void decryptMessagesForRoom(activeRoom, messages);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeRoom, decryptMessagesForRoom, messages, myE2eeKeys, peerKeysByUser, roomKeysByRoom]);

  // Auto-scroll chat thread on new messages unless user scrolled up
  useEffect(() => {
    if (mode === 'feed' || !activeRoom || showScrollBottom) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, mode, activeRoom, showScrollBottom]);

  // Global real-time subscriptions for Feed, All Messages (sorting + unread badges), Memberships (read ticks), & Presence
  useEffect(() => {
    if (!user || setupError) return;

    const feedChannel = supabase
      .channel('luminous-community-global')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'community_posts' },
        (payload) => {
          const incoming = payload.new as CommunityPost;
          setPosts((prev) => (prev.some((p) => p.id === incoming.id) ? prev : [incoming, ...prev]));
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'community_posts' },
        (payload) => {
          const updated = payload.new as CommunityPost;
          setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'community_posts' },
        (payload) => {
          const oldRow = payload.old as { id?: string };
          if (oldRow?.id) {
            setPosts((prev) => prev.filter((p) => p.id !== oldRow.id));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'community_comments' },
        (payload) => {
          const incoming = payload.new as CommunityComment;
          setComments((prev) =>
            prev.some((c) => c.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'community_comments' },
        (payload) => {
          const oldRow = payload.old as { id?: string };
          if (oldRow?.id) {
            setComments((prev) => prev.filter((c) => c.id !== oldRow.id));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'community_reactions' },
        (payload) => {
          const incoming = payload.new as CommunityReaction;
          setReactions((prev) =>
            prev.some((r) => r.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'community_reactions' },
        (payload) => {
          const oldRow = payload.old as { id?: string };
          if (oldRow?.id) {
            setReactions((prev) => prev.filter((r) => r.id !== oldRow.id));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'community_poll_votes' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const incoming = payload.new as CommunityPollVote;
            setPollVotes((prev) => {
              const filtered = prev.filter(
                (v) => !(v.post_id === incoming.post_id && v.user_id === incoming.user_id)
              );
              return [...filtered, incoming];
            });
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as Partial<CommunityPollVote>;
            if (oldRow.post_id && oldRow.user_id) {
              setPollVotes((prev) =>
                prev.filter(
                  (v) => !(v.post_id === oldRow.post_id && v.user_id === oldRow.user_id)
                )
              );
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'community_rooms' },
        (payload) => {
          const incoming = payload.new as CommunityRoom;
          setRooms((prev) =>
            prev.some((r) => r.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'community_messages' },
        (payload) => {
          const incoming = payload.new as CommunityMessage;
          setRecentMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
          if (incoming.author_id !== user.id) {
            const nowIso = new Date().toISOString();
            setDeliveredBroadcastByRoom((prev) => ({ ...prev, [incoming.room_id]: nowIso }));
            void supabase
              .from('community_room_members')
              .update({ last_delivered_at: nowIso })
              .eq('room_id', incoming.room_id)
              .eq('user_id', user.id);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'community_messages' },
        (payload) => {
          const updated = payload.new as CommunityMessage;
          setRecentMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'community_messages' },
        (payload) => {
          const oldRow = payload.old as { id?: string };
          if (oldRow?.id) {
            setRecentMessages((prev) => prev.filter((m) => m.id !== oldRow.id));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'community_room_members' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new as CommunityRoomMember;
            setMemberships((prev) => {
              const filtered = prev.filter(
                (m) => !(m.room_id === row.room_id && m.user_id === row.user_id)
              );
              return [...filtered, row];
            });
            // Auto-share active group encryption key whenever a new member joins
            if (payload.eventType === 'INSERT' && row.user_id !== user.id) {
              const activeGroupKey = roomKeysRef.current[row.room_id]?.[0];
              if (activeGroupKey) {
                void wrapAndShareGroupKey(row.room_id, activeGroupKey, [row.user_id]);
              }
            }
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as Partial<CommunityRoomMember>;
            if (oldRow.room_id && oldRow.user_id) {
              setMemberships((prev) =>
                prev.filter(
                  (m) => !(m.room_id === oldRow.room_id && m.user_id === oldRow.user_id)
                )
              );
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_public_keys' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new as {
              user_id?: string;
              public_key_jwk?: JsonWebKey;
              fingerprint?: string;
            };
            if (row.user_id && row.public_key_jwk?.x) {
              const additions = {
                [row.user_id]: {
                  jwk: row.public_key_jwk,
                  fingerprint: row.fingerprint || ''
                }
              };
              peerKeysRef.current = { ...peerKeysRef.current, ...additions };
              setPeerKeysByUser((prev) => ({ ...prev, ...additions }));
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'community_room_keys',
          filter: `user_id=eq.${user.id}`
        },
        async (payload) => {
          if (payload.eventType !== 'INSERT' && payload.eventType !== 'UPDATE') return;
          const rk = payload.new as CommunityRoomKeyRow;
          const myKeys = myE2eeKeysRef.current;
          if (!myKeys || !rk?.room_id || !rk.sender_id) return;
          await refreshMissingPeerKeys([rk.sender_id]);
          const senderKey = peerKeysRef.current[rk.sender_id];
          if (!senderKey?.jwk) return;
          try {
            const unwrapped = await unwrapGroupKeyFromSender(
              myKeys.privateKeyJwk,
              senderKey.jwk,
              rk.room_id,
              rk.wrapped_key,
              rk.iv
            );
            await registerRoomKey(rk.room_id, unwrapped);
          } catch {
            // Skip key if mismatched
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'community_presence' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new as CommunityPresenceRow;
            setPresenceByUser((prev) => ({ ...prev, [row.user_id]: row }));
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(feedChannel);
    };
  }, [refreshMissingPeerKeys, registerRoomKey, setupError, user, wrapAndShareGroupKey]);

  // Real-time Room Messages, Presence, Read Receipts, E2EE Key Sync, and Typing Indicators
  useEffect(() => {
    if (!user || !activeRoom || setupError) return;

    const roomChannel = supabase.channel(`luminous-room-${activeRoom.id}`, {
      config: { presence: { key: user.id } }
    });
    realtimeChannelRef.current = roomChannel;

    roomChannel
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'community_messages',
          filter: `room_id=eq.${activeRoom.id}`
        },
        (payload) => {
          const incoming = payload.new as CommunityMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            const filtered = prev.filter(
              (m) =>
                !(
                  m.id.startsWith('temp-') &&
                  m.author_id === incoming.author_id &&
                  m.content === incoming.content
                )
            );
            return [...filtered, incoming];
          });
          void decryptMessagesForRoom(activeRoom, [incoming]);
          if (incoming.author_id !== user.id && activeRoomIdRef.current === activeRoom.id) {
            void markRoomRead(activeRoom);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'community_messages',
          filter: `room_id=eq.${activeRoom.id}`
        },
        (payload) => {
          const updated = payload.new as CommunityMessage;
          setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'community_messages',
          filter: `room_id=eq.${activeRoom.id}`
        },
        (payload) => {
          const oldRow = payload.old as { id?: string };
          if (oldRow?.id) {
            setMessages((prev) => prev.filter((m) => m.id !== oldRow.id));
          }
        }
      )
      .on('presence', { event: 'sync' }, () => {
        const state = roomChannel.presenceState();
        setRoomOnlineUserIds(Object.keys(state));
      })
      .on('broadcast', { event: 'typing' }, (payload) => {
        const data = payload.payload as { userId?: string; name?: string } | undefined;
        if (!data?.userId || data.userId === user.id) return;
        const senderId = data.userId;
        const senderName = sanitizeCommunityText(data.name || 'Reader', 40) || 'Reader';
        setTypingUsers((prev) => ({ ...prev, [senderId]: senderName }));
        window.setTimeout(() => {
          setTypingUsers((prev) => {
            if (!prev[senderId]) return prev;
            const next = { ...prev };
            delete next[senderId];
            return next;
          });
        }, 2500);
      })
      .on('broadcast', { event: 'read_receipt' }, (payload) => {
        const data = payload.payload as
          | { userId?: string; roomId?: string; readAt?: string }
          | undefined;
        if (!data?.userId || data.userId === user.id || !data.roomId || !data.readAt) return;
        setReadBroadcastByRoom((prev) => ({ ...prev, [data.roomId!]: data.readAt! }));
        setDeliveredBroadcastByRoom((prev) => ({ ...prev, [data.roomId!]: data.readAt! }));
      })
      .on('broadcast', { event: 'request_room_key' }, async (payload) => {
        const req = payload.payload as
          | { roomId?: string; userId?: string; publicKeyJwk?: JsonWebKey; fingerprint?: string }
          | undefined;
        if (!req?.roomId || req.roomId !== activeRoom.id || !req.userId || req.userId === user.id) {
          return;
        }
        const myKeys = myE2eeKeysRef.current;
        const keysHeld = roomKeysRef.current[activeRoom.id] || [];
        if (!myKeys || keysHeld.length === 0) return;

        if (req.publicKeyJwk?.x) {
          const added = {
            [req.userId]: { jwk: req.publicKeyJwk, fingerprint: req.fingerprint || '' }
          };
          peerKeysRef.current = { ...peerKeysRef.current, ...added };
          setPeerKeysByUser((prev) => ({ ...prev, ...added }));
        } else {
          await refreshMissingPeerKeys([req.userId]);
        }

        const requesterPub = peerKeysRef.current[req.userId]?.jwk;
        if (!requesterPub) return;

        // Share primary key in DB + deliver all held keys immediately over realtime broadcast
        void wrapAndShareGroupKey(activeRoom.id, keysHeld[0], [req.userId]);
        const items: Array<{ wrappedKey: string; iv: string }> = [];
        for (const k of keysHeld) {
          try {
            items.push(
              await wrapGroupKeyForMember(myKeys.privateKeyJwk, requesterPub, activeRoom.id, k)
            );
          } catch {
            // Skip invalid
          }
        }
        if (items.length > 0) {
          void roomChannel.send({
            type: 'broadcast',
            event: 'deliver_room_key',
            payload: {
              roomId: activeRoom.id,
              targetUserId: req.userId,
              senderId: user.id,
              senderPublicKeyJwk: myKeys.publicKeyJwk,
              senderFingerprint: myKeys.fingerprint || '',
              items
            }
          });
        }
      })
      .on('broadcast', { event: 'deliver_room_key' }, async (payload) => {
        const msg = payload.payload as
          | {
              roomId?: string;
              targetUserId?: string;
              senderId?: string;
              senderPublicKeyJwk?: JsonWebKey;
              senderFingerprint?: string;
              items?: Array<{ wrappedKey: string; iv: string }>;
            }
          | undefined;
        if (
          !msg?.roomId ||
          msg.roomId !== activeRoom.id ||
          msg.targetUserId !== user.id ||
          !msg.senderId ||
          !Array.isArray(msg.items)
        ) {
          return;
        }
        const myKeys = myE2eeKeysRef.current;
        if (!myKeys) return;
        if (msg.senderPublicKeyJwk?.x) {
          const added = {
            [msg.senderId]: {
              jwk: msg.senderPublicKeyJwk,
              fingerprint: msg.senderFingerprint || ''
            }
          };
          peerKeysRef.current = { ...peerKeysRef.current, ...added };
          setPeerKeysByUser((prev) => ({ ...prev, ...added }));
        } else {
          await refreshMissingPeerKeys([msg.senderId]);
        }
        const senderPub = peerKeysRef.current[msg.senderId]?.jwk;
        if (!senderPub) return;

        for (const item of msg.items) {
          try {
            const unwrapped = await unwrapGroupKeyFromSender(
              myKeys.privateKeyJwk,
              senderPub,
              activeRoom.id,
              item.wrappedKey,
              item.iv
            );
            await registerRoomKey(activeRoom.id, unwrapped);
          } catch {
            // Skip mismatched entry
          }
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void roomChannel.track({
            user_id: user.id,
            name: displayName,
            online_at: new Date().toISOString()
          });
          void roomChannel.send({
            type: 'broadcast',
            event: 'read_receipt',
            payload: { userId: user.id, roomId: activeRoom.id, readAt: new Date().toISOString() }
          });

          if (activeRoom.kind === 'group') {
            const keysHeld = roomKeysRef.current[activeRoom.id] || [];
            const memberIds = membershipsRef.current
              .filter((m) => m.room_id === activeRoom.id)
              .map((m) => m.user_id);

            if (keysHeld.length > 0 && memberIds.length > 0) {
              void wrapAndShareGroupKey(activeRoom.id, keysHeld[0], memberIds);
            }
            const myKeys = myE2eeKeysRef.current;
            if (keysHeld.length === 0 && myKeys) {
              void roomChannel.send({
                type: 'broadcast',
                event: 'request_room_key',
                payload: {
                  roomId: activeRoom.id,
                  userId: user.id,
                  publicKeyJwk: myKeys.publicKeyJwk,
                  fingerprint: myKeys.fingerprint
                }
              });
            }
          }
        }
      });

    return () => {
      realtimeChannelRef.current = null;
      void supabase.removeChannel(roomChannel);
    };
  }, [
    activeRoom,
    decryptMessagesForRoom,
    displayName,
    markRoomRead,
    refreshMissingPeerKeys,
    registerRoomKey,
    setupError,
    user,
    wrapAndShareGroupKey
  ]);

  // Feed Actions
  async function handlePublishPost(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const cleanContent = sanitizeCommunityText(postDraft, 2000);
    if (!cleanContent) return;

    let cleanQuestion: string | null = null;
    let cleanOptions: string[] | null = null;
    if (showPollBuilder) {
      cleanQuestion = sanitizeCommunityText(pollQuestion, 140);
      const filteredOpts = pollOptions
        .map((opt) => sanitizeCommunityText(opt, 80))
        .filter(Boolean);
      if (!cleanQuestion || filteredOpts.length < 2) {
        setActionError('A poll needs a question and at least 2 options.');
        return;
      }
      cleanOptions = filteredOpts.slice(0, 4);
    }

    setPublishingPost(true);
    setActionError(null);

    const { data, error } = await supabase
      .from('community_posts')
      .insert({
        author_id: user.id,
        author_name: displayName || 'Reader',
        author_avatar: sanitizeCommunityAvatar(avatarUrl),
        topic: postTopic,
        content: cleanContent,
        poll_question: cleanQuestion,
        poll_options: cleanOptions
      })
      .select('*')
      .single();

    if (error) {
      setActionError(error.message);
    } else if (data) {
      const created = data as CommunityPost;
      setPosts((prev) => (prev.some((p) => p.id === created.id) ? prev : [created, ...prev]));
      setPostDraft('');
      setShowPollBuilder(false);
      setPollQuestion('');
      setPollOptions(['', '']);
    }
    setPublishingPost(false);
  }

  async function handleTogglePinPost(post: CommunityPost) {
    if (!isAdmin) return;
    const nextPinned = !post.is_pinned;
    const { error } = await supabase
      .from('community_posts')
      .update({ is_pinned: nextPinned })
      .eq('id', post.id);
    if (!error) {
      setPosts((prev) =>
        prev
          .map((p) => (p.id === post.id ? { ...p, is_pinned: nextPinned } : p))
          .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned))
      );
    }
  }

  async function handleDeletePost(postId: string) {
    const { error } = await supabase.from('community_posts').delete().eq('id', postId);
    if (!error) {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    }
  }

  async function handleToggleReaction(
    targetType: 'post' | 'message',
    targetId: string,
    emoji: string
  ) {
    if (!user) return;
    const existing = reactions.find(
      (r) =>
        r.target_type === targetType &&
        r.target_id === targetId &&
        r.user_id === user.id &&
        r.emoji === emoji
    );

    if (existing) {
      const { error } = await supabase.from('community_reactions').delete().eq('id', existing.id);
      if (!error) {
        setReactions((prev) => prev.filter((r) => r.id !== existing.id));
      }
    } else {
      const { data, error } = await supabase
        .from('community_reactions')
        .insert({
          target_type: targetType,
          target_id: targetId,
          user_id: user.id,
          emoji
        })
        .select('*')
        .single();
      if (!error && data) {
        const created = data as CommunityReaction;
        setReactions((prev) =>
          prev.some((r) => r.id === created.id) ? prev : [...prev, created]
        );
      }
    }
  }

  async function handleVotePoll(postId: string, optionIndex: number) {
    if (!user) return;
    const { data, error } = await supabase
      .from('community_poll_votes')
      .upsert(
        { post_id: postId, user_id: user.id, option_index: optionIndex },
        { onConflict: 'post_id,user_id' }
      )
      .select('*')
      .single();

    if (!error && data) {
      const vote = data as CommunityPollVote;
      setPollVotes((prev) => [
        ...prev.filter((v) => !(v.post_id === postId && v.user_id === user.id)),
        vote
      ]);
    }
  }

  async function handleAddComment(e: React.FormEvent, postId: string) {
    e.preventDefault();
    if (!user) return;
    const clean = sanitizeCommunityText(commentDrafts[postId] || '', 600);
    if (!clean) return;

    const { data, error } = await supabase
      .from('community_comments')
      .insert({
        post_id: postId,
        author_id: user.id,
        author_name: displayName || 'Reader',
        author_avatar: sanitizeCommunityAvatar(avatarUrl),
        content: clean
      })
      .select('*')
      .single();

    if (!error && data) {
      const created = data as CommunityComment;
      setComments((prev) => (prev.some((c) => c.id === created.id) ? prev : [...prev, created]));
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    }
  }

  async function handleDeleteComment(commentId: string) {
    const { error } = await supabase.from('community_comments').delete().eq('id', commentId);
    if (!error) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    }
  }

  // Room / Chat / Channel Actions
  async function handleToggleSubscribe(room: CommunityRoom) {
    if (!user) return;
    const existing = memberships.find((m) => m.room_id === room.id && m.user_id === user.id);
    if (existing) {
      const { error } = await supabase
        .from('community_room_members')
        .delete()
        .eq('room_id', room.id)
        .eq('user_id', user.id);
      if (!error) {
        setMemberships((prev) =>
          prev.filter((m) => !(m.room_id === room.id && m.user_id === user.id))
        );
      }
    } else {
      const { data, error } = await supabase
        .from('community_room_members')
        .insert({ room_id: room.id, user_id: user.id, role: 'member' })
        .select('*')
        .single();
      if (!error && data) {
        setMemberships((prev) => [...prev, data as CommunityRoomMember]);
      }
    }
  }

  async function handleStartDm(targetReader: CommunityReader) {
    if (!user) return;
    setCreatingDmUserId(targetReader.id);
    setActionError(null);

    const pairSlug = [user.id, targetReader.id].sort().join('--');
    const dmSlug = `dm-${pairSlug}`;
    const existing = rooms.find((r) => r.slug === dmSlug);

    if (existing) {
      setMode('chats');
      setSelectedRoomId(existing.id);
      setMobileShowThread(true);
      setShowNewDmPicker(false);
      setCreatingDmUserId(null);
      return;
    }

    // Prefer atomic create_dm_room RPC (strictly adds only the 2 addressed users)
    const { data: rpcRoomId, error: rpcErr } = await supabase.rpc('create_dm_room', {
      p_partner_id: targetReader.id,
      p_name: `${displayName} & ${targetReader.display_name}`
    });

    if (!rpcErr && rpcRoomId) {
      await loadCommunityData();
      setMode('chats');
      setSelectedRoomId(String(rpcRoomId));
      setMobileShowThread(true);
      setShowNewDmPicker(false);
      setCreatingDmUserId(null);
      return;
    }

    const { data: createdRoom, error: roomErr } = await supabase
      .from('community_rooms')
      .insert({
        slug: dmSlug,
        name: `${displayName} & ${targetReader.display_name}`,
        description: 'End-to-end encrypted direct message',
        kind: 'dm',
        is_private: true,
        created_by: user.id
      })
      .select('*')
      .single();

    if (roomErr || !createdRoom) {
      setActionError(roomErr?.message || rpcErr?.message || 'Could not start direct message.');
      setCreatingDmUserId(null);
      return;
    }

    const newRoom = createdRoom as CommunityRoom;
    await supabase.from('community_room_members').upsert(
      [
        { room_id: newRoom.id, user_id: user.id, role: 'member' },
        { room_id: newRoom.id, user_id: targetReader.id, role: 'member' }
      ],
      { onConflict: 'room_id,user_id', ignoreDuplicates: true }
    );

    setRooms((prev) => (prev.some((r) => r.id === newRoom.id) ? prev : [...prev, newRoom]));
    setMode('chats');
    setSelectedRoomId(newRoom.id);
    setMobileShowThread(true);
    setShowNewDmPicker(false);
    setCreatingDmUserId(null);
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (newRoomKind === 'channel' && !isAdmin) return;
    const cleanName = sanitizeCommunityText(newRoomName, 80);
    const cleanDesc = sanitizeCommunityText(newRoomDesc, 200);
    if (!cleanName) return;

    setActionError(null);

    if (newRoomKind === 'group') {
      const { data: rpcGroupId, error: rpcErr } = await supabase.rpc('create_group_room', {
        p_name: cleanName,
        p_description: cleanDesc || 'Encrypted group circle',
        p_is_private: newGroupIsPrivate,
        p_only_admins_send: newGroupAdminsOnly,
        p_member_ids: newGroupMemberIds
      });

      if (!rpcErr && rpcGroupId) {
        const newId = String(rpcGroupId);
        // Generate & distribute E2EE group key immediately for initial members
        try {
          const roomKey = await generateGroupRoomKey();
          await registerRoomKey(newId, roomKey);
          await wrapAndShareGroupKey(newId, roomKey, newGroupMemberIds);
        } catch {
          // Will retry on first send
        }
        await loadCommunityData();
        setNewRoomName('');
        setNewRoomDesc('');
        setNewGroupIsPrivate(false);
        setNewGroupAdminsOnly(false);
        setNewGroupMemberIds([]);
        setShowNewRoomForm(false);
        setMode('chats');
        setSelectedRoomId(newId);
        setMobileShowThread(true);
        return;
      }
      if (rpcErr && !rpcErr.message.toLowerCase().includes('create_group_room')) {
        setActionError(rpcErr.message);
        return;
      }
    }

    const slugBase = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
    const slug = `${slugBase || 'room'}-${Date.now().toString(36)}`;

    const { data, error } = await supabase
      .from('community_rooms')
      .insert({
        slug,
        name: cleanName,
        description: cleanDesc || (newRoomKind === 'channel' ? 'Author channel' : 'Encrypted group circle'),
        kind: newRoomKind,
        created_by: user.id,
        ...(newRoomKind === 'group'
          ? {
              is_private: newGroupIsPrivate,
              only_admins_send: newGroupAdminsOnly,
              invite_code: generateInviteCode(12)
            }
          : {})
      })
      .select('*')
      .single();

    if (error) {
      setActionError(error.message);
    } else if (data) {
      const created = data as CommunityRoom;
      if (created.kind === 'group') {
        await supabase.from('community_room_members').upsert(
          [
            { room_id: created.id, user_id: user.id, role: 'admin' },
            ...newGroupMemberIds.map((uid) => ({
              room_id: created.id,
              user_id: uid,
              role: 'member' as const
            }))
          ],
          { onConflict: 'room_id,user_id' }
        );
        try {
          const roomKey = await generateGroupRoomKey();
          await registerRoomKey(created.id, roomKey);
          await wrapAndShareGroupKey(created.id, roomKey, newGroupMemberIds);
        } catch {
          // Will retry on first send
        }
      }
      setRooms((prev) => (prev.some((r) => r.id === created.id) ? prev : [...prev, created]));
      setNewRoomName('');
      setNewRoomDesc('');
      setNewGroupIsPrivate(false);
      setNewGroupAdminsOnly(false);
      setNewGroupMemberIds([]);
      setShowNewRoomForm(false);
      setMode(created.kind === 'channel' ? 'channels' : 'chats');
      setSelectedRoomId(created.id);
      setMobileShowThread(true);
      await loadCommunityData();
    }
  }

  async function handleJoinPublicGroup(groupId: string) {
    if (!user) return;
    setJoiningBusy(true);
    setActionError(null);
    const { error } = await supabase.rpc('join_public_group', { target_room_id: groupId });
    if (error) {
      // Fallback insert if RPC not migrated yet
      const { error: fbErr } = await supabase
        .from('community_room_members')
        .upsert({ room_id: groupId, user_id: user.id, role: 'member' }, { onConflict: 'room_id,user_id' });
      if (fbErr) {
        setActionError(error.message || fbErr.message);
        setJoiningBusy(false);
        return;
      }
    }
    await loadCommunityData();
    setShowDiscoverModal(false);
    setMode('chats');
    setSelectedRoomId(groupId);
    setMobileShowThread(true);
    setJoiningBusy(false);
  }

  async function handleJoinByInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    const raw = inviteCodeInput.trim();
    if (!raw) return;
    let code = raw;
    if (raw.includes('invite=')) {
      try {
        const parsed = new URL(raw);
        code = parsed.searchParams.get('invite') || raw;
      } catch {
        code = raw.split('invite=')[1]?.split('&')[0] || raw;
      }
    }
    setJoiningBusy(true);
    setActionError(null);
    const { data: roomId, error } = await supabase.rpc('join_group_by_invite', {
      p_invite_code: code.trim()
    });
    if (error || !roomId) {
      setActionError(error?.message || 'Invite link is invalid or has been reset.');
    } else {
      setInviteCodeInput('');
      setShowDiscoverModal(false);
      await loadCommunityData();
      setMode('chats');
      setSelectedRoomId(String(roomId));
      setMobileShowThread(true);
    }
    setJoiningBusy(false);
  }

  async function handleUpdateGroupInfo(updates: {
    name: string;
    description: string;
    is_private: boolean;
    only_admins_send: boolean;
  }) {
    if (!activeRoom || activeRoom.kind !== 'group') return;
    const { error } = await supabase
      .from('community_rooms')
      .update(updates)
      .eq('id', activeRoom.id);
    if (error) {
      setActionError(error.message);
      return;
    }
    setRooms((prev) => prev.map((r) => (r.id === activeRoom.id ? { ...r, ...updates } : r)));
  }

  async function handleAddGroupMembers(userIds: string[]) {
    if (!activeRoom || activeRoom.kind !== 'group' || !user) return;
    setActionError(null);
    for (const uid of userIds) {
      const { error } = await supabase.rpc('add_group_member', {
        target_room_id: activeRoom.id,
        target_user_id: uid
      });
      if (error) {
        setActionError(error.message);
      }
    }
    const roomKey = await ensureGroupKey(activeRoom);
    if (roomKey) {
      await wrapAndShareGroupKey(activeRoom.id, roomKey, userIds);
    }
    await loadCommunityData();
    await loadRoomMessages(activeRoom);
  }

  async function handleRemoveGroupMember(targetUserId: string) {
    if (!activeRoom || activeRoom.kind !== 'group') return;
    const { error } = await supabase.rpc('remove_group_member', {
      target_room_id: activeRoom.id,
      target_user_id: targetUserId
    });
    if (error) {
      setActionError(error.message);
      return;
    }
    await loadCommunityData();
    await loadRoomMessages(activeRoom);
  }

  async function handleToggleGroupMemberRole(targetUserId: string, nextRole: 'member' | 'admin') {
    if (!activeRoom || activeRoom.kind !== 'group') return;
    const { error } = await supabase.rpc('set_group_member_role', {
      target_room_id: activeRoom.id,
      target_user_id: targetUserId,
      next_role: nextRole
    });
    if (error) {
      setActionError(error.message);
      return;
    }
    await loadCommunityData();
    await loadRoomMessages(activeRoom);
  }

  async function handleRotateGroupInvite() {
    if (!activeRoom || activeRoom.kind !== 'group') return;
    const { data: newCode, error } = await supabase.rpc('rotate_group_invite_code', {
      target_room_id: activeRoom.id
    });
    if (error) {
      setActionError(error.message);
      return;
    }
    if (newCode) {
      setRooms((prev) =>
        prev.map((r) => (r.id === activeRoom.id ? { ...r, invite_code: String(newCode) } : r))
      );
    }
  }

  async function handleToggleGroupMute() {
    if (!activeRoom || !user) return;
    const existing = memberships.find((m) => m.room_id === activeRoom.id && m.user_id === user.id);
    if (!existing) return;
    const nextMuted = !existing.muted;
    const { error } = await supabase
      .from('community_room_members')
      .update({ muted: nextMuted })
      .eq('room_id', activeRoom.id)
      .eq('user_id', user.id);
    if (!error) {
      setMemberships((prev) =>
        prev.map((m) =>
          m.room_id === activeRoom.id && m.user_id === user.id ? { ...m, muted: nextMuted } : m
        )
      );
    }
  }

  async function handleLeaveActiveGroup() {
    if (!activeRoom || activeRoom.kind !== 'group' || !user) return;
    const { error } = await supabase.rpc('remove_group_member', {
      target_room_id: activeRoom.id,
      target_user_id: user.id
    });
    if (error) {
      await supabase
        .from('community_room_members')
        .delete()
        .eq('room_id', activeRoom.id)
        .eq('user_id', user.id);
    }
    setShowGroupInfoDrawer(false);
    setSelectedRoomId(null);
    setMobileShowThread(false);
    await loadCommunityData();
  }

  function handleSyncActiveRoomKeys() {
    if (!user || !activeRoom) return;
    const myKeys = myE2eeKeysRef.current;
    if (activeRoom.kind === 'group' && myKeys && realtimeChannelRef.current) {
      void realtimeChannelRef.current.send({
        type: 'broadcast',
        event: 'request_room_key',
        payload: {
          roomId: activeRoom.id,
          userId: user.id,
          publicKeyJwk: myKeys.publicKeyJwk,
          fingerprint: myKeys.fingerprint
        }
      });
    }
    void loadCommunityData().then(() => loadRoomMessages(activeRoom));
  }

  function handleTypingChange(nextValue: string) {
    setMessageDraft(nextValue);
    if (!user || !realtimeChannelRef.current || activeRoom?.kind === 'channel') return;
    const now = Date.now();
    if (now - lastTypingEmitRef.current > 1500) {
      lastTypingEmitRef.current = now;
      void realtimeChannelRef.current.send({
        type: 'broadcast',
        event: 'typing',
        payload: { userId: user.id, name: displayName }
      });
    }
  }

  async function encryptPayloadForRoom(
    room: CommunityRoom,
    plaintext: string
  ): Promise<{ content: string; isEncrypted: boolean } | { error: string }> {
    if (room.kind === 'channel') {
      return { content: plaintext, isEncrypted: false };
    }
    const myKeys = myE2eeKeysRef.current || (user ? await ensureUserIdentityKeys(user.id) : null);
    if (!myKeys) {
      return { error: 'Browser encryption keys are not ready yet. Please refresh and try again.' };
    }
    if (room.kind === 'dm') {
      const partnerId = user ? getDmPartnerId(room.slug, user.id) : null;
      const partnerKey = partnerId ? peerKeysRef.current[partnerId] : undefined;
      if (!partnerKey?.jwk) {
        return {
          error:
            'This reader has not initialized their end-to-end encryption key yet. Ask them to open Community once before messaging privately.'
        };
      }
      const ciphertext = await encryptDmMessage(myKeys, partnerKey.jwk, room.slug, plaintext);
      return { content: ciphertext, isEncrypted: true };
    }

    const roomKey = await ensureGroupKey(room);
    if (!roomKey) {
      return { error: 'Could not initialize the group encryption key. Please run the updated SQL first.' };
    }

    // Collect latest group members and embed inline WhatsApp-style wrapped keys so no member is ever stuck waiting
    const memberIds = Array.from(
      new Set([
        user!.id,
        ...membershipsRef.current.filter((m) => m.room_id === room.id).map((m) => m.user_id)
      ])
    );
    await refreshMissingPeerKeys(memberIds);

    const inlineSenderKeys: Record<string, WrappedGroupKeyEntry> = {};
    for (const targetId of memberIds.slice(0, 40)) {
      const pub = peerKeysRef.current[targetId]?.jwk;
      if (!pub) continue;
      try {
        const wrapped = await wrapGroupKeyForMember(myKeys.privateKeyJwk, pub, room.id, roomKey);
        inlineSenderKeys[targetId] = { iv: wrapped.iv, wk: wrapped.wrappedKey };
      } catch {
        // Skip invalid member key
      }
    }

    // Also persist wrapped DB key copies in the background for offline members
    void wrapAndShareGroupKey(room.id, roomKey, memberIds);

    const ciphertext = await encryptGroupMessage(roomKey, plaintext, 1, {
      senderId: user!.id,
      senderKeys: inlineSenderKeys
    });
    return { content: ciphertext, isEncrypted: true };
  }

  async function handleSendMessage(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!user || !activeRoom) return;
    if (activeRoom.kind === 'channel' && !isAdmin) return;

    const myMember = memberships.find((m) => m.room_id === activeRoom.id && m.user_id === user.id);
    const amGroupAdmin =
      myMember?.role === 'admin' ||
      myMember?.role === 'moderator' ||
      activeRoom.created_by === user.id;
    if (activeRoom.kind === 'group' && activeRoom.only_admins_send && !amGroupAdmin) {
      setActionError('Only group admins can send messages in this group.');
      return;
    }

    const clean = sanitizeCommunityText(messageDraft, 1500);
    if (!clean) return;

    setSendingMessage(true);
    setActionError(null);
    setShowEmojiPicker(false);

    const encryptedPayload = await encryptPayloadForRoom(activeRoom, clean);
    if ('error' in encryptedPayload) {
      setActionError(encryptedPayload.error);
      setSendingMessage(false);
      return;
    }

    // If editing an existing message
    if (editingTarget) {
      const editedIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('community_messages')
        .update({
          content: encryptedPayload.content,
          is_encrypted: encryptedPayload.isEncrypted,
          edited_at: editedIso
        })
        .eq('id', editingTarget.id)
        .select('*')
        .single();

      if (error) {
        setActionError(error.message);
      } else if (data) {
        const updated = data as CommunityMessage;
        setDecryptedByMsgId((prev) => ({
          ...prev,
          [updated.id]: { text: clean, decrypted: true }
        }));
        setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        setRecentMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        setMessageDraft('');
        setEditingTarget(null);
      }
      setSendingMessage(false);
      return;
    }

    const tempId = `temp-${crypto.randomUUID()}`;
    const optimisticMsg: CommunityMessage = {
      id: tempId,
      room_id: activeRoom.id,
      author_id: user.id,
      author_name: displayName || 'Reader',
      author_avatar: sanitizeCommunityAvatar(avatarUrl),
      content: encryptedPayload.content,
      is_encrypted: encryptedPayload.isEncrypted,
      reply_to_id: replyTarget?.id || null,
      is_pinned: false,
      created_at: new Date().toISOString()
    };

    setDecryptedByMsgId((prev) => ({
      ...prev,
      [tempId]: { text: clean, decrypted: true }
    }));
    setMessages((prev) => [...prev, optimisticMsg]);
    setMessageDraft('');
    const currentReplyId = replyTarget?.id || null;
    setReplyTarget(null);

    const { data, error } = await supabase
      .from('community_messages')
      .insert({
        room_id: activeRoom.id,
        author_id: user.id,
        author_name: displayName || 'Reader',
        author_avatar: sanitizeCommunityAvatar(avatarUrl),
        content: encryptedPayload.content,
        is_encrypted: encryptedPayload.isEncrypted,
        reply_to_id: currentReplyId
      })
      .select('*')
      .single();

    if (error) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setActionError(error.message);
    } else if (data) {
      const created = data as CommunityMessage;
      setDecryptedByMsgId((prev) => ({
        ...prev,
        [created.id]: { text: clean, decrypted: true }
      }));
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => m.id !== tempId && m.id !== created.id);
        return [...withoutTemp, created];
      });
      setRecentMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created]
      );

      // Best-effort privacy-safe in-app + Gmail/email alert (never sends E2EE plaintext/ciphertext)
      if (activeRoom.kind === 'dm' || activeRoom.kind === 'group') {
        const recipients = memberships
          .filter((m) => m.room_id === activeRoom.id && m.user_id !== user.id && !m.muted)
          .slice(0, 6);
        const senderLabel = (displayName || 'A reader').slice(0, 48);
        const roomLabel = activeRoom.kind === 'group' ? ` in ${activeRoom.name}` : '';
        recipients.forEach((recipient) => {
          void createInAppNotification({
            targetUserId: recipient.user_id,
            type: 'message',
            title: `New encrypted message from ${senderLabel}`,
            body: `You have a new end-to-end encrypted message${roomLabel}. Open Community to read it securely.`,
            link: `/community?room=${encodeURIComponent(activeRoom.id)}`
          });
          void sendEmailNotification({
            accessToken: session?.access_token,
            targetUserId: recipient.user_id,
            type: 'message',
            title: 'New encrypted message on Luminous Ink',
            body: 'Someone sent you an end-to-end encrypted message.',
            roomId: activeRoom.id,
            actionLabel: 'Open Messages',
            actionPath: `/community?room=${encodeURIComponent(activeRoom.id)}`
          });
        });
      }
    }
    setSendingMessage(false);
  }

  async function handleForwardToRoom(targetRoom: CommunityRoom) {
    if (!user || !forwardTarget) return;
    if (targetRoom.kind === 'channel' && !isAdmin) return;
    const plain = resolveDisplayContent(forwardTarget);
    const encryptedPayload = await encryptPayloadForRoom(targetRoom, plain);
    if ('error' in encryptedPayload) {
      setActionError(encryptedPayload.error);
      return;
    }

    const { data, error } = await supabase
      .from('community_messages')
      .insert({
        room_id: targetRoom.id,
        author_id: user.id,
        author_name: displayName || 'Reader',
        author_avatar: sanitizeCommunityAvatar(avatarUrl),
        content: encryptedPayload.content,
        is_encrypted: encryptedPayload.isEncrypted,
        forwarded_from: forwardTarget.author_name
      })
      .select('*')
      .single();

    if (!error && data) {
      const created = data as CommunityMessage;
      setDecryptedByMsgId((prev) => ({
        ...prev,
        [created.id]: { text: plain, decrypted: true }
      }));
      setRecentMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created]
      );
      setForwardTarget(null);
      setMode(targetRoom.kind === 'channel' ? 'channels' : 'chats');
      setSelectedRoomId(targetRoom.id);
      setMobileShowThread(true);
    }
  }

  async function handleTogglePinMessage(msg: CommunityMessage) {
    if (activeRoom?.kind !== 'channel' && msg.author_id !== user?.id) return;
    if (activeRoom?.kind === 'channel' && !isAdmin) return;
    const nextPinned = !msg.is_pinned;
    const { error } = await supabase
      .from('community_messages')
      .update({ is_pinned: nextPinned })
      .eq('id', msg.id);
    if (!error) {
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, is_pinned: nextPinned } : m))
      );
    }
  }

  async function handleDeleteMessage(msgId: string) {
    const { error } = await supabase.from('community_messages').delete().eq('id', msgId);
    if (!error) {
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      setRecentMessages((prev) => prev.filter((m) => m.id !== msgId));
    }
  }

  function getMessageReceiptStatus(msg: CommunityMessage): 'sending' | 'sent' | 'delivered' | 'read' {
    if (!user) return 'sent';
    if (msg.id.startsWith('temp-')) return 'sending';

    const room = rooms.find((r) => r.id === msg.room_id);
    const otherMembers = memberships.filter(
      (m) => m.room_id === msg.room_id && m.user_id !== user.id
    );

    const msgMs = Date.parse(msg.created_at);
    const broadcastReadIso = readBroadcastByRoom[msg.room_id];
    const hasReadFromDb = otherMembers.some(
      (m) => m.last_read_at && Date.parse(m.last_read_at) >= msgMs
    );
    const hasReadFromBroadcast =
      Boolean(broadcastReadIso) && Date.parse(broadcastReadIso!) >= msgMs;

    if (hasReadFromDb || hasReadFromBroadcast) {
      return 'read';
    }

    const dmPartnerId = room?.kind === 'dm' ? getDmPartnerId(room.slug, user.id) : null;
    const partnerCurrentlyOnline = dmPartnerId
      ? globalOnlineUserIds.includes(dmPartnerId)
      : globalOnlineUserIds.some((uid) => uid !== user.id);

    const broadcastDelivIso = deliveredBroadcastByRoom[msg.room_id];
    const hasDeliveredFromDb = otherMembers.some(
      (m) => m.last_delivered_at && Date.parse(m.last_delivered_at) >= msgMs
    );
    const hasDeliveredFromBroadcast =
      Boolean(broadcastDelivIso) && Date.parse(broadcastDelivIso!) >= msgMs;

    if (partnerCurrentlyOnline || hasDeliveredFromDb || hasDeliveredFromBroadcast) {
      return 'delivered';
    }

    return 'sent';
  }

  function renderTickIcon(status: 'sending' | 'sent' | 'delivered' | 'read') {
    if (status === 'sending') {
      return <Clock className="w-3 h-3 opacity-65 shrink-0" aria-label="Sending" />;
    }
    if (status === 'read') {
      return (
        <span title="Read" className="inline-flex items-center shrink-0">
          <CheckCheck className="w-3.5 h-3.5 text-[#0284c7] dark:text-[#38bdf8]" aria-label="Read" />
        </span>
      );
    }
    if (status === 'delivered') {
      return (
        <span title="Delivered" className="inline-flex items-center shrink-0">
          <CheckCheck className="w-3.5 h-3.5 opacity-70" aria-label="Delivered" />
        </span>
      );
    }
    return (
      <span title="Sent" className="inline-flex items-center shrink-0">
        <Check className="w-3.5 h-3.5 opacity-65" aria-label="Sent" />
      </span>
    );
  }

  const scrollToMessage = useCallback((targetId: string) => {
    const el = document.getElementById(`chat-msg-${targetId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightMsgId(targetId);
    window.setTimeout(() => {
      setHighlightMsgId((prev) => (prev === targetId ? null : prev));
    }, 1800);
  }, []);

  const filteredPosts = useMemo(() => {
    const q = feedSearch.trim().toLowerCase();
    return posts.filter((post) => {
      const topicMatch = topicFilter === 'All' || post.topic === topicFilter;
      if (!topicMatch) return false;
      if (!q) return true;
      return (
        post.content.toLowerCase().includes(q) ||
        post.author_name.toLowerCase().includes(q) ||
        post.topic.toLowerCase().includes(q) ||
        (post.poll_question?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [feedSearch, posts, topicFilter]);

  const filteredRoomMessages = useMemo(() => {
    const q = inChatQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (m) =>
        resolveDisplayContent(m).toLowerCase().includes(q) ||
        m.author_name.toLowerCase().includes(q)
    );
  }, [inChatQuery, messages, resolveDisplayContent]);

  const pinnedRoomMessage = useMemo(
    () => [...messages].reverse().find((m) => m.is_pinned) || null,
    [messages]
  );

  const typingList = Object.values(typingUsers);

  if (authLoading) {
    return (
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-12">
        <div className="rounded-xl bg-li-surface p-10 text-center text-sm text-[#6f6a62] dark:text-white/60">
          Loading community…
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-[1040px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 space-y-5">
        <header className="animate-enter text-center max-w-2xl mx-auto">
          <p className="text-xs font-medium text-[#6f6a62] dark:text-white/55">
            Luminous Ink Community
          </p>
          <h1 className="mt-3 font-serif text-4xl sm:text-5xl font-medium text-[#111111] dark:text-white">
            Reader Circle, Live Chats &amp; Author Channels
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5c564e] dark:text-white/65">
            Discuss chapters on the reader feed, chat live in book clubs and direct messages, and
            subscribe to official author dispatches.
          </p>
        </header>

        <section className="animate-enter-1 grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              icon: MessageSquare,
              title: 'Reader Feed & Polls',
              desc: 'Share theories, react to posts, vote in story polls, and join threaded discussions.'
            },
            {
              icon: MessageCircle,
              title: 'Live Book Chats & DMs',
              desc: 'Real-time group circles and private direct messages with replies and online presence.'
            },
            {
              icon: Megaphone,
              title: 'Author Channels',
              desc: 'Follow M.L.’s broadcast channels for instant chapter alerts and pinned notes.'
            }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl bg-li-surface p-6 shadow-xs space-y-3"
              >
                <div className="w-10 h-10 rounded-lg bg-li-accent/15 text-li-accent-strong flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                  {item.title}
                </h2>
                <p className="text-xs leading-relaxed text-[#5c564e] dark:text-white/65">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </section>

        <section className="animate-enter-2 rounded-xl bg-li-surface p-8 sm:p-10 text-center shadow-sm">
          <div className="w-11 h-11 rounded-full mx-auto bg-li-accent/15 flex items-center justify-center text-li-accent-strong">
            <Lock className="w-4 h-4" />
          </div>
          <h2 className="mt-4 font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
            Reader Account Required
          </h2>
          <p className="mt-2 max-w-md mx-auto text-sm text-[#5c564e] dark:text-white/65">
            Sign in or create a free Reader Account to enter the community feed, live chats, and
            author broadcast channels.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/account?redirect=%2Fcommunity"
              className="rounded-full px-6 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all"
            >
              Sign In to Join
            </Link>
            <Link
              to="/account?mode=signup&redirect=%2Fcommunity"
              className="rounded-full px-6 py-2.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white"
            >
              Create Free Account
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-[1260px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 space-y-4">
      {/* Header + 3-Mode Switcher */}
      <header className="animate-enter flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6f6a62] dark:text-white/55">
            Reader community
          </p>
          <h1 className="mt-1.5 font-serif text-3xl sm:text-5xl font-medium text-[#111111] dark:text-white">
            Community Hub
          </h1>
          <p className="mt-1 text-sm text-[#5c564e] dark:text-white/65">
            Feed discussions, live book club chats &amp; direct messages, and author channels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Community spaces"
            className="inline-flex flex-wrap max-w-full items-center gap-1 p-1 rounded-2xl sm:rounded-full bg-black/[0.05] dark:bg-white/[0.08]"
          >
            {(
              [
                { id: 'feed', label: 'Feed', icon: MessageSquare, unread: 0 },
                { id: 'chats', label: 'Chats & DMs', icon: MessageCircle, unread: chatsUnreadTotal },
                { id: 'channels', label: 'Channels', icon: Megaphone, unread: channelsUnreadTotal }
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setMode(tab.id);
                    setMobileShowThread(false);
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-li-accent text-li-accent-fg shadow-sm'
                      : 'text-[#6f6a62] dark:text-white/65 hover:text-[#111111] dark:hover:text-li-accent-strong'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.unread > 0 && (
                    <span
                      className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums ${
                        active
                          ? 'bg-black/20 text-white dark:text-black'
                          : 'bg-[#22c55e] text-white dark:text-black'
                      }`}
                    >
                      {tab.unread > 99 ? '99+' : tab.unread}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void loadCommunityData()}
            disabled={loading}
            aria-label="Refresh community"
            className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {actionError && (
        <div
          role="status"
          className="rounded-lg px-4 py-3 text-xs font-medium bg-red-500/10 text-[#9b3d35] dark:text-[#f0c1b9]"
        >
          {actionError}
        </div>
      )}

      {/* Optional Non-Blocking Upgrade Banner for Admin when receipt/presence columns aren't in DB yet */}
      {!setupError && needsSqlUpgrade && isAdmin && (
        <section className="rounded-xl bg-li-surface p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-li-accent-strong">
              Upgrade Community to End-to-End Encryption &amp; WhatsApp Groups
            </p>
            <p className="mt-0.5 text-xs text-[#5c564e] dark:text-white/65">
              Run the updated SQL script in Supabase Dashboard → SQL Editor to activate E2EE key exchange, strict member-only privacy (zero admin backdoor), invite links, and group admin controls.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(COMMUNITY_SQL_SETUP);
              setSqlCopied(true);
              window.setTimeout(() => setSqlCopied(false), 2500);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover shrink-0 cursor-pointer"
          >
            {sqlCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{sqlCopied ? 'Copied SQL' : 'Copy Updated SQL'}</span>
          </button>
        </section>
      )}

      {/* Database Setup Prompt if community tables aren't created yet */}
      {setupError && (
        <section className="rounded-xl bg-li-surface p-6 sm:p-8 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                {isAdmin ? 'Activate Community Database' : 'Community Setup In Progress'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5c564e] dark:text-white/65">
                {isAdmin
                  ? 'Run this SQL script once in Supabase Dashboard → SQL Editor to create the community feed, live chat rooms, channels, and security policies, then click Refresh.'
                  : 'The site administrator is activating the community tables. Please check back shortly.'}
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(COMMUNITY_SQL_SETUP);
                  setSqlCopied(true);
                  window.setTimeout(() => setSqlCopied(false), 2500);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover shrink-0 cursor-pointer"
              >
                {sqlCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{sqlCopied ? 'Copied SQL' : 'Copy Community SQL'}</span>
              </button>
            )}
          </div>
          {isAdmin && (
            <pre className="rounded-lg bg-black/[0.04] dark:bg-black/60 p-4 text-[11px] leading-relaxed text-[#111111] dark:text-white/80 overflow-x-auto max-h-60">
              <code>{COMMUNITY_SQL_SETUP}</code>
            </pre>
          )}
        </section>
      )}

      {/* ==================== TAB 1: FACEBOOK-STYLE FEED ==================== */}
      {!setupError && mode === 'feed' && (
        <div className="animate-enter-1 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* Left Main Feed Column */}
          <div className="lg:col-span-8 min-w-0 space-y-3">
            {/* Post & Poll Composer */}
            <form
              onSubmit={handlePublishPost}
              className="rounded-xl bg-li-surface p-5 sm:p-6 shadow-xs space-y-4"
            >
              <div className="flex items-start gap-3">
                <AvatarBadge name={displayName} avatarUrl={avatarUrl} sizeClass="w-10 h-10 text-xs" />
                <div className="flex-1 min-w-0 space-y-3">
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={postDraft}
                    onChange={(e) => setPostDraft(e.target.value)}
                    placeholder={`Share a story thought, theory, or poem reflection, ${displayName}…`}
                    className="w-full rounded-lg px-4 py-3 text-sm bg-black/[0.04] dark:bg-white/[0.06] text-[#111111] dark:text-white placeholder:text-[#6f6a62] dark:placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-li-accent/40 resize-y"
                  />

                  {showPollBuilder && (
                    <div className="rounded-lg bg-li-canvas/50 p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-li-accent-strong">
                          Community Poll
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowPollBuilder(false)}
                          className="text-xs text-[#6f6a62] hover:text-[#111111] dark:text-white/55 dark:hover:text-white cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        type="text"
                        maxLength={140}
                        value={pollQuestion}
                        onChange={(e) => setPollQuestion(e.target.value)}
                        placeholder="Ask a question..."
                        className="w-full rounded-lg px-3.5 py-2 text-xs bg-white dark:bg-[#161616] text-[#111111] dark:text-white focus:outline-none"
                      />
                      <div className="space-y-2">
                        {pollOptions.map((opt, idx) => (
                          <input
                            key={idx}
                            type="text"
                            maxLength={80}
                            value={opt}
                            onChange={(e) => {
                              const next = [...pollOptions];
                              next[idx] = e.target.value;
                              setPollOptions(next);
                            }}
                            placeholder={`Option ${idx + 1}`}
                            className="w-full rounded-lg px-3.5 py-2 text-xs bg-white dark:bg-[#161616] text-[#111111] dark:text-white focus:outline-none"
                          />
                        ))}
                      </div>
                      {pollOptions.length < 4 && (
                        <button
                          type="button"
                          onClick={() => setPollOptions((prev) => [...prev, ''])}
                          className="text-xs font-medium text-li-accent-strong hover:underline cursor-pointer"
                        >
                          + Add option
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <SelectMenu
                        ariaLabel="Post topic"
                        variant="pill"
                        value={postTopic}
                        onChange={setPostTopic}
                        options={FEED_TOPICS.filter((t) => t !== 'All').map((t) => ({
                          value: t,
                          label: t
                        }))}
                      />

                      <button
                        type="button"
                        onClick={() => setShowPollBuilder((prev) => !prev)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          showPollBuilder
                            ? 'bg-li-accent/18 text-li-accent-strong'
                            : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#5c564e] dark:text-white/75'
                        }`}
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>Poll</span>
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={publishingPost || !postDraft.trim()}
                      className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{publishingPost ? 'Posting…' : 'Post'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </form>

            {/* Feed Filter & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Filter feed topics"
                className="inline-flex flex-wrap max-w-full items-center gap-1 p-1 rounded-2xl sm:rounded-full bg-black/[0.05] dark:bg-white/[0.08]"
              >
                {FEED_TOPICS.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    role="tab"
                    aria-selected={topicFilter === topic}
                    onClick={() => setTopicFilter(topic)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                      topicFilter === topic
                        ? 'bg-li-accent text-li-accent-fg shadow-sm'
                        : 'text-[#6f6a62] dark:text-white/65 hover:text-[#111111] dark:hover:text-li-accent-strong'
                    }`}
                  >
                    {topic}
                  </button>
                ))}
              </div>

              <label className="relative block sm:w-60">
                <span className="sr-only">Search community posts</span>
                <Search className="w-3.5 h-3.5 text-[#8e887f] dark:text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={feedSearch}
                  onChange={(e) => setFeedSearch(e.target.value.slice(0, 120))}
                  placeholder="Search discussions…"
                  className="w-full pl-9 pr-3.5 py-2 rounded-full text-xs bg-li-surface text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/40 focus:outline-none"
                />
              </label>
            </div>

            {/* Feed Posts */}
            {filteredPosts.length === 0 ? (
              <div className="rounded-xl bg-li-surface p-10 text-center shadow-xs">
                <p className="font-serif text-2xl text-[#111111] dark:text-white">
                  Start the first conversation
                </p>
                <p className="mt-2 text-xs text-[#6f6a62] dark:text-white/60">
                  Share a reading reflection, character theory, or poll above.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredPosts.map((post) => {
                  const postComments = comments.filter((c) => c.post_id === post.id);
                  const postReactions = reactions.filter(
                    (r) => r.target_type === 'post' && r.target_id === post.id
                  );
                  const postVotesList = pollVotes.filter((v) => v.post_id === post.id);
                  const myVote = postVotesList.find((v) => v.user_id === user.id);
                  const isCommentsOpen = Boolean(expandedPostIds[post.id]);
                  const canDelete = post.author_id === user.id || isAdmin;

                  return (
                    <article
                      key={post.id}
                      className="rounded-xl bg-li-surface p-5 sm:p-6 shadow-xs space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <AvatarBadge
                            name={post.author_name}
                            avatarUrl={post.author_avatar}
                            sizeClass="w-10 h-10 text-xs"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#111111] dark:text-white truncate">
                              {post.author_name}
                            </p>
                            <p className="text-xs text-[#6f6a62] dark:text-white/55">
                              <span>{post.topic}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{formatRelativeTime(post.created_at)}</span>
                              {post.is_pinned && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span className="text-li-accent-strong font-medium">
                                    Pinned
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => void handleTogglePinPost(post)}
                              aria-label={post.is_pinned ? 'Unpin post' : 'Pin post'}
                              className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                                post.is_pinned
                                  ? 'bg-li-accent/18 text-li-accent-strong'
                                  : 'text-[#6f6a62] hover:bg-black/[0.05] dark:text-white/55 dark:hover:bg-white/[0.08]'
                              }`}
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDeletePost(post.id)}
                              aria-label="Delete post"
                              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-[#22201d] dark:text-white/85 whitespace-pre-wrap break-words">
                        <EmojiText text={post.content} emojiSize={18} />
                      </p>

                      {/* Poll Block */}
                      {post.poll_question &&
                        Array.isArray(post.poll_options) &&
                        post.poll_options.length >= 2 && (
                          <div className="rounded-lg bg-li-canvas/55 p-4 space-y-2.5">
                            <p className="text-xs font-semibold text-[#111111] dark:text-white">
                              <EmojiText text={post.poll_question} emojiSize={16} />
                            </p>
                            <div className="space-y-2">
                              {post.poll_options.map((optionText, idx) => {
                                const count = postVotesList.filter(
                                  (v) => v.option_index === idx
                                ).length;
                                const total = postVotesList.length;
                                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                                const picked = myVote?.option_index === idx;

                                return (
                                  <button
                                    key={`${post.id}-opt-${idx}`}
                                    type="button"
                                    onClick={() => void handleVotePoll(post.id, idx)}
                                    className={`relative w-full overflow-hidden rounded-lg px-3.5 py-2.5 text-left text-xs transition-all cursor-pointer ${
                                      picked
                                        ? 'bg-li-accent/18 font-semibold text-[#111111] dark:text-white'
                                        : 'bg-white dark:bg-[#161616] text-[#44403c] dark:text-white/80 hover:opacity-90'
                                    }`}
                                  >
                                    {myVote && (
                                      <span
                                        aria-hidden="true"
                                        className="absolute inset-y-0 left-0 bg-li-accent/20 transition-all duration-300"
                                        style={{ width: `${pct}%` }}
                                      />
                                    )}
                                    <span className="relative flex items-center justify-between gap-3">
                                      <span className="truncate">
                                        <EmojiText text={optionText} emojiSize={15} />
                                      </span>
                                      {myVote && (
                                        <span className="font-mono tabular-nums text-[11px] shrink-0">
                                          {pct}%
                                        </span>
                                      )}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                            <p className="text-[11px] text-[#6f6a62] dark:text-white/50 tabular-nums">
                              {postVotesList.length}{' '}
                              {postVotesList.length === 1 ? 'vote' : 'votes'}
                            </p>
                          </div>
                        )}

                      {/* Reaction Buttons + Comment Toggle */}
                      <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {FEED_REACTION_EMOJIS.map((item) => {
                            const count = postReactions.filter(
                              (r) => r.emoji === item.emoji
                            ).length;
                            const reacted = postReactions.some(
                              (r) => r.emoji === item.emoji && r.user_id === user.id
                            );
                            return (
                              <button
                                key={item.emoji}
                                type="button"
                                aria-label={`${item.label} (${count})`}
                                onClick={() =>
                                  void handleToggleReaction('post', post.id, item.emoji)
                                }
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-all cursor-pointer ${
                                  reacted
                                    ? 'bg-li-accent/20 text-li-accent-strong font-semibold'
                                    : 'bg-black/[0.04] dark:bg-white/[0.06] text-[#5c564e] dark:text-white/70 hover:bg-black/[0.08] dark:hover:bg-white/[0.12]'
                                }`}
                              >
                                <WhatsAppEmoji emoji={item.emoji} size={16} />
                                {count > 0 && <span className="tabular-nums">{count}</span>}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPostIds((prev) => ({
                              ...prev,
                              [post.id]: !prev[post.id]
                            }))
                          }
                          className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium bg-black/[0.04] dark:bg-white/[0.06] text-[#5c564e] dark:text-white/75 hover:bg-black/[0.08] dark:hover:bg-white/[0.12] cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span className="tabular-nums">
                            {postComments.length}{' '}
                            {postComments.length === 1 ? 'Comment' : 'Comments'}
                          </span>
                        </button>
                      </div>

                      {/* Threaded Comments */}
                      {isCommentsOpen && (
                        <div className="pt-3 space-y-3">
                          {postComments.length > 0 && (
                            <div className="space-y-2">
                              {postComments.map((comment) => (
                                <div
                                  key={comment.id}
                                  className="rounded-lg bg-li-canvas/55 px-3.5 py-2.5 flex items-start justify-between gap-2"
                                >
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <AvatarBadge
                                      name={comment.author_name}
                                      avatarUrl={comment.author_avatar}
                                      sizeClass="w-7 h-7 text-[11px]"
                                    />
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-[#111111] dark:text-white">
                                        {comment.author_name}{' '}
                                        <span className="font-normal text-[#6f6a62] dark:text-white/50">
                                          · {formatRelativeTime(comment.created_at)}
                                        </span>
                                      </p>
                                      <p className="mt-0.5 text-xs leading-relaxed text-[#3a3632] dark:text-white/80 break-words">
                                        <EmojiText text={comment.content} emojiSize={15} />
                                      </p>
                                    </div>
                                  </div>
                                  {(comment.author_id === user.id || isAdmin) && (
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteComment(comment.id)}
                                      aria-label="Delete comment"
                                      className="p-1 rounded-full text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/10 cursor-pointer shrink-0"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          <form
                            onSubmit={(e) => void handleAddComment(e, post.id)}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="text"
                              maxLength={600}
                              value={commentDrafts[post.id] || ''}
                              onChange={(e) =>
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [post.id]: e.target.value
                                }))
                              }
                              placeholder="Write a comment…"
                              className="flex-1 min-w-0 rounded-full px-4 py-2 text-xs bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:text-[#6f6a62] dark:placeholder:text-white/45 focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="rounded-full px-4 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer shrink-0"
                            >
                              Reply
                            </button>
                          </form>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Discovery Sidebar (Quick Jump to Book Clubs & Channels) */}
          <aside className="lg:col-span-4 min-w-0 space-y-3">
            <div className="rounded-xl bg-li-surface p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                  Broadcast Channels
                </h2>
                <button
                  type="button"
                  onClick={() => setMode('channels')}
                  className="text-xs font-medium text-li-accent-strong hover:underline cursor-pointer"
                >
                  Open →
                </button>
              </div>
              <div className="space-y-2">
                {broadcastChannels.slice(0, 3).map((ch) => {
                  const subscribed = memberships.some(
                    (m) => m.room_id === ch.id && m.user_id === user.id
                  );
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setMode('channels');
                        setSelectedRoomId(ch.id);
                        setMobileShowThread(true);
                      }}
                      className="w-full text-left rounded-lg bg-li-canvas/55 p-3.5 hover:opacity-90 transition-opacity cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                          {ch.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6f6a62] dark:text-white/55 truncate">
                          {subscribed ? 'Subscribed' : 'Author channel'}
                        </p>
                      </div>
                      <Megaphone className="w-4 h-4 text-li-accent-strong shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-li-surface p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                  Live Book Club Chats
                </h2>
                <button
                  type="button"
                  onClick={() => setMode('chats')}
                  className="text-xs font-medium text-li-accent-strong hover:underline cursor-pointer"
                >
                  Open →
                </button>
              </div>
              <div className="space-y-2">
                {chatRooms.slice(0, 4).map((room) => {
                  const partner = room.kind === 'dm' ? resolveDmPartner(room) : null;
                  const unread = unreadByRoom[room.id] || 0;
                  const isPartnerOnline = Boolean(
                    partner?.id && globalOnlineUserIds.includes(partner.id)
                  );
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => {
                        setMode('chats');
                        setSelectedRoomId(room.id);
                        setMobileShowThread(true);
                      }}
                      className="w-full text-left rounded-lg bg-li-canvas/55 p-3.5 hover:opacity-90 transition-opacity cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                          {partner ? partner.name : room.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6f6a62] dark:text-white/55 truncate">
                          {isPartnerOnline
                            ? 'Online now'
                            : room.kind === 'dm'
                              ? 'Direct message'
                              : 'Group circle'}
                        </p>
                      </div>
                      {unread > 0 ? (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#22c55e] text-white dark:text-black text-[10px] font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                          {unread}
                        </span>
                      ) : (
                        <Users className="w-4 h-4 text-li-accent-strong shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ==================== TAB 2 & 3: WHATSAPP CHATS & TELEGRAM CHANNELS ==================== */}
      {!setupError && (mode === 'chats' || mode === 'channels') && (
        <div className="animate-enter-1 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch min-h-[580px]">
          {/* Room / Channel List Sidebar */}
          <aside
            className={`lg:col-span-4 min-w-0 rounded-xl bg-li-surface p-4 shadow-xs flex flex-col gap-3 max-h-[76vh] ${
              mobileShowThread ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                {mode === 'channels' ? 'Channels' : 'Chats'}
              </h2>
              <div className="flex items-center gap-1.5">
                {mode === 'chats' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowDiscoverModal(true)}
                      aria-label="Discover or join groups"
                      title="Discover or join groups"
                      className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] cursor-pointer"
                    >
                      <Globe className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewDmPicker((prev) => !prev);
                        setShowNewRoomForm(false);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>New DM</span>
                    </button>
                  </>
                )}
                {(mode === 'chats' || isAdmin) && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewRoomKind(mode === 'channels' ? 'channel' : 'group');
                      setShowNewRoomForm((prev) => !prev);
                      setShowNewDmPicker(false);
                    }}
                    aria-label={mode === 'channels' ? 'Create channel' : 'Create new group'}
                    title={mode === 'channels' ? 'Create channel' : 'Create new group'}
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {showNewDmPicker && mode === 'chats' && (
              <div className="rounded-lg bg-li-canvas/60 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-li-accent-strong">
                    Start a Direct Message
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNewDmPicker(false)}
                    className="text-xs text-[#6f6a62] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                {readers.length === 0 ? (
                  <p className="text-xs text-[#6f6a62] dark:text-white/55">
                    Other registered readers will appear here once they join.
                  </p>
                ) : (
                  <div className="max-h-52 overflow-y-auto space-y-1.5">
                    {readers.map((reader) => {
                      const online = globalOnlineUserIds.includes(reader.id);
                      const presence = presenceByUser[reader.id];
                      return (
                        <button
                          key={reader.id}
                          type="button"
                          disabled={creatingDmUserId === reader.id}
                          onClick={() => void handleStartDm(reader)}
                          className="w-full flex items-center justify-between gap-2.5 rounded-lg bg-white dark:bg-[#161616] px-3 py-2 text-left hover:opacity-90 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AvatarBadge
                              name={reader.display_name}
                              avatarUrl={reader.avatar_url}
                              sizeClass="w-8 h-8 text-[11px]"
                              isOnline={online}
                            />
                            <div className="min-w-0">
                              <span className="block text-xs font-medium text-[#111111] dark:text-white truncate">
                                {reader.display_name}
                              </span>
                              <span
                                className={`block text-[10px] truncate ${
                                  online
                                    ? 'text-[#16a34a] dark:text-[#4ade80] font-medium'
                                    : 'text-[#6f6a62] dark:text-white/45'
                                }`}
                              >
                                {online ? 'Online' : formatLastSeen(presence?.last_seen_at)}
                              </span>
                            </div>
                          </div>
                          <span className="text-[11px] font-medium text-li-accent-strong shrink-0">
                            {creatingDmUserId === reader.id ? 'Opening…' : 'Message'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {showNewRoomForm && (newRoomKind === 'group' || isAdmin) && (
              <form
                onSubmit={handleCreateRoom}
                className="rounded-lg bg-li-canvas/60 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-li-accent-strong">
                    {newRoomKind === 'channel' ? 'Create Broadcast Channel' : 'Create Encrypted Group'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNewRoomForm(false)}
                    className="text-[11px] text-[#6f6a62] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder={newRoomKind === 'channel' ? 'Channel name' : 'Group name'}
                  className="w-full rounded-lg px-3 py-2 text-xs bg-white dark:bg-[#161616] text-[#111111] dark:text-white focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={200}
                  value={newRoomDesc}
                  onChange={(e) => setNewRoomDesc(e.target.value)}
                  placeholder="Short description"
                  className="w-full rounded-lg px-3 py-2 text-xs bg-white dark:bg-[#161616] text-[#111111] dark:text-white focus:outline-none"
                />
                {newRoomKind === 'group' && (
                  <div className="space-y-2">
                    <div className="flex flex-col gap-1.5 text-[11px] text-[#111111] dark:text-white/85">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newGroupIsPrivate}
                          onChange={(e) => setNewGroupIsPrivate(e.target.checked)}
                          className="accent-li-accent"
                        />
                        <span>Invite-only group (hidden from discovery)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newGroupAdminsOnly}
                          onChange={(e) => setNewGroupAdminsOnly(e.target.checked)}
                          className="accent-li-accent"
                        />
                        <span>Only group admins can send messages</span>
                      </label>
                    </div>
                    {readers.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6f6a62] dark:text-white/50">
                          Add Initial Members ({newGroupMemberIds.length})
                        </p>
                        <div className="max-h-32 overflow-y-auto space-y-1 rounded-lg bg-white/70 dark:bg-[#161616] p-1.5">
                          {readers.map((reader) => {
                            const checked = newGroupMemberIds.includes(reader.id);
                            return (
                              <label
                                key={reader.id}
                                className="flex items-center gap-2 rounded-md px-2 py-1 text-[11px] text-[#111111] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setNewGroupMemberIds((prev) =>
                                      checked
                                        ? prev.filter((id) => id !== reader.id)
                                        : [...prev, reader.id]
                                    )
                                  }
                                  className="accent-li-accent"
                                />
                                <span className="truncate">{reader.display_name}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewRoomForm(false)}
                    className="rounded-full px-3 py-1.5 text-xs text-[#6f6a62] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-full px-4 py-1.5 text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer"
                  >
                    {newRoomKind === 'channel' ? 'Create Channel' : 'Create Group'}
                  </button>
                </div>
              </form>
            )}

            <label className="relative block">
              <span className="sr-only">Filter conversations</span>
              <Search className="w-3.5 h-3.5 text-[#8e887f] dark:text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value.slice(0, 80))}
                placeholder={mode === 'channels' ? 'Search channels…' : 'Search or start new chat…'}
                className="w-full pl-9 pr-3 py-2 rounded-full text-xs bg-[#F2F3F5] dark:bg-white/[0.06] text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/45 focus:outline-none"
              />
            </label>

            <div className="flex-1 overflow-y-auto space-y-1">
              {visibleRoomList.map((room) => {
                const isActive = activeRoom?.id === room.id;
                const partner = room.kind === 'dm' ? resolveDmPartner(room) : null;
                const displayTitle = partner ? partner.name : room.name;
                const isPartnerOnline = Boolean(
                  partner?.id && globalOnlineUserIds.includes(partner.id)
                );
                const lastMsg = lastMessageByRoom[room.id];
                const unread = unreadByRoom[room.id] || 0;
                const isTypingHere = isActive && typingList.length > 0;
                const lastTimeLabel = lastMsg ? formatChatTime(lastMsg.created_at) : '';
                const lastReceipt =
                  lastMsg && lastMsg.author_id === user.id
                    ? getMessageReceiptStatus(lastMsg)
                    : null;

                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      setSelectedRoomId(room.id);
                      setMobileShowThread(true);
                    }}
                    className={`w-full text-left rounded-xl p-3 transition-all cursor-pointer flex items-center gap-3 ${
                      isActive
                        ? 'bg-li-accent/16'
                        : 'hover:bg-[#F2F3F5] dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    {room.kind === 'dm' && partner ? (
                      <AvatarBadge
                        name={partner.name}
                        avatarUrl={partner.avatar}
                        sizeClass="w-11 h-11 text-xs"
                        isOnline={isPartnerOnline}
                      />
                    ) : (
                      <div
                        className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-li-accent text-li-accent-fg'
                            : 'bg-black/[0.06] dark:bg-white/[0.09] text-li-accent-strong'
                        }`}
                      >
                        {room.kind === 'channel' ? (
                          <Megaphone className="w-4 h-4" />
                        ) : (
                          <Users className="w-4 h-4" />
                        )}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                          {displayTitle}
                        </span>
                        {lastTimeLabel && (
                          <span
                            className={`text-[10px] shrink-0 tabular-nums ${
                              unread > 0
                                ? 'text-[#16a34a] dark:text-[#4ade80] font-semibold'
                                : 'text-[#6f6a62] dark:text-white/45'
                            }`}
                          >
                            {lastTimeLabel}
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="flex items-center gap-1 min-w-0 text-[11px] text-[#6f6a62] dark:text-white/55">
                          {isTypingHere ? (
                            <span className="text-[#16a34a] dark:text-[#4ade80] font-medium truncate">
                              {room.kind === 'dm' ? 'typing…' : `${typingList[0]} is typing…`}
                            </span>
                          ) : lastMsg ? (
                            <>
                              {lastReceipt && renderTickIcon(lastReceipt)}
                              <span className="truncate">
                                {room.kind === 'group' && lastMsg.author_id !== user.id
                                  ? `${lastMsg.author_name}: `
                                  : lastMsg.author_id === user.id && room.kind !== 'channel'
                                    ? 'You: '
                                    : ''}
                                <EmojiText text={resolveDisplayContent(lastMsg)} emojiSize={14} />
                              </span>
                            </>
                          ) : (
                            <span className="truncate">{room.description}</span>
                          )}
                        </p>

                        {unread > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#22c55e] text-white dark:text-black text-[10px] font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                            {unread > 99 ? '99+' : unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Chat / Channel Stream */}
          <section
            className={`lg:col-span-8 min-w-0 rounded-xl bg-li-surface shadow-xs flex flex-col overflow-hidden min-h-[540px] max-h-[76vh] relative ${
              mobileShowThread ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {activeRoom ? (
              (() => {
                const activePartner =
                  activeRoom.kind === 'dm' ? resolveDmPartner(activeRoom) : null;
                const partnerOnline = Boolean(
                  activePartner?.id && globalOnlineUserIds.includes(activePartner.id)
                );
                const partnerPresence = activePartner?.id
                  ? presenceByUser[activePartner.id]
                  : undefined;
                const otherGlobalOnlineCount = globalOnlineUserIds.filter(
                  (id) => id !== user.id
                ).length;
                const activeRoomOnlineCount = Math.max(
                  roomOnlineUserIds.length,
                  activeRoom.kind === 'dm' ? (partnerOnline ? 2 : 1) : otherGlobalOnlineCount + 1
                );
                const subscriberCount = memberships.filter(
                  (m) => m.room_id === activeRoom.id
                ).length;
                const myActiveMember = memberships.find(
                  (m) => m.room_id === activeRoom.id && m.user_id === user.id
                );
                const amActiveGroupAdmin =
                  myActiveMember?.role === 'admin' ||
                  myActiveMember?.role === 'moderator' ||
                  activeRoom.created_by === user.id;
                const groupIsReadOnlyForMe =
                  activeRoom.kind === 'group' &&
                  Boolean(activeRoom.only_admins_send) &&
                  !amActiveGroupAdmin;

                return (
                  <>
                    {/* WhatsApp / Telegram Style Room Header */}
                    <div className="px-4 sm:px-5 py-3.5 bg-black/[0.02] dark:bg-white/[0.03] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => setMobileShowThread(false)}
                          aria-label="Back to conversations"
                          className="lg:hidden w-8 h-8 rounded-full inline-flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.08] cursor-pointer shrink-0"
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (activeRoom.kind === 'group') {
                              setShowGroupInfoDrawer(true);
                            } else if (activeRoom.kind === 'dm') {
                              setShowSecurityModal(true);
                            }
                          }}
                          className={`flex items-center gap-3 min-w-0 text-left ${
                            activeRoom.kind === 'channel' ? 'cursor-default' : 'cursor-pointer hover:opacity-85 transition-opacity'
                          }`}
                        >
                          {activePartner ? (
                            <AvatarBadge
                              name={activePartner.name}
                              avatarUrl={activePartner.avatar}
                              sizeClass="w-10 h-10 text-xs"
                              isOnline={partnerOnline}
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-li-accent/16 text-li-accent-strong flex items-center justify-center shrink-0">
                              {activeRoom.kind === 'channel' ? (
                                <Megaphone className="w-4 h-4" />
                              ) : (
                                <Users className="w-4 h-4" />
                              )}
                            </div>
                          )}

                          <div className="min-w-0">
                            <h2 className="font-serif text-lg sm:text-xl font-medium text-[#111111] dark:text-white truncate flex items-center gap-1.5">
                              <span className="truncate">
                                {activePartner ? activePartner.name : activeRoom.name}
                              </span>
                              {activeRoom.kind !== 'channel' && (
                                <Lock
                                  aria-label="End-to-end encrypted"
                                  className="w-3.5 h-3.5 text-[#16a34a] dark:text-[#4ade80] shrink-0"
                                />
                              )}
                            </h2>
                            <p className="text-[11px] truncate flex items-center gap-1.5">
                              {typingList.length > 0 ? (
                                <span className="text-[#16a34a] dark:text-[#4ade80] font-medium">
                                  {activeRoom.kind === 'dm'
                                    ? 'typing…'
                                    : `${typingList[0]} is typing…`}
                                </span>
                              ) : activeRoom.kind === 'dm' ? (
                                partnerOnline ? (
                                  <span className="text-[#16a34a] dark:text-[#4ade80] font-medium">
                                    online · E2EE
                                  </span>
                                ) : (
                                  <span className="text-[#6f6a62] dark:text-white/55">
                                    {formatLastSeen(partnerPresence?.last_seen_at)} · E2EE
                                  </span>
                                )
                              ) : activeRoom.kind === 'channel' ? (
                                <span className="text-[#6f6a62] dark:text-white/55">
                                  Broadcast channel ·{' '}
                                  <span className="tabular-nums">
                                    {Math.max(subscriberCount, 1)} subscribers
                                  </span>
                                </span>
                              ) : (
                                <span className="text-[#6f6a62] dark:text-white/55 truncate">
                                  <span className="tabular-nums">
                                    {Math.max(subscriberCount, 1)} members
                                  </span>
                                  {' · '}
                                  <span className="text-[#16a34a] dark:text-[#4ade80] font-medium tabular-nums">
                                    {activeRoomOnlineCount} online
                                  </span>
                                  {activeRoom.is_private ? ' · Invite-only' : ''}
                                  {activeRoom.only_admins_send ? ' · Admins only' : ''}
                                </span>
                              )}
                            </p>
                          </div>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {activeRoom.kind !== 'channel' && (
                          <button
                            type="button"
                            onClick={() => setShowSecurityModal(true)}
                            aria-label="Encryption & safety number"
                            title="Encryption & safety number"
                            className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.08] text-[#16a34a] dark:text-[#4ade80] hover:bg-black/[0.09] dark:hover:bg-white/[0.14] cursor-pointer transition-colors"
                          >
                            <ShieldCheck className="w-4 h-4" />
                          </button>
                        )}

                        {activeRoom.kind === 'group' && (
                          <button
                            type="button"
                            onClick={() => setShowGroupInfoDrawer(true)}
                            aria-label="Group info & members"
                            title="Group info & members"
                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white hover:bg-black/[0.09] dark:hover:bg-white/[0.14] shrink-0 cursor-pointer transition-colors"
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Group Info</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setShowInChatSearch((prev) => !prev);
                            setInChatQuery('');
                          }}
                          aria-label="Search messages"
                          className={`w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${
                            showInChatSearch
                              ? 'bg-li-accent text-li-accent-fg'
                              : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white'
                          }`}
                        >
                          <Search className="w-3.5 h-3.5" />
                        </button>

                        {activeRoom.kind === 'channel' && (
                          <button
                            type="button"
                            onClick={() => void handleToggleSubscribe(activeRoom)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium shrink-0 cursor-pointer transition-colors ${
                              memberships.some(
                                (m) => m.room_id === activeRoom.id && m.user_id === user.id
                              )
                                ? 'bg-li-accent/18 text-li-accent-strong'
                                : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white'
                            }`}
                          >
                            {memberships.some(
                              (m) => m.room_id === activeRoom.id && m.user_id === user.id
                            ) ? (
                              <>
                                <BellOff className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Joined</span>
                              </>
                            ) : (
                              <>
                                <Bell className="w-3.5 h-3.5" />
                                <span>Subscribe</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* In-Chat Search Bar */}
                    {showInChatSearch && (
                      <div className="px-4 sm:px-6 py-2 bg-li-canvas/50 flex items-center gap-2">
                        <Search className="w-3.5 h-3.5 text-[#6f6a62] shrink-0" />
                        <input
                          type="search"
                          value={inChatQuery}
                          onChange={(e) => setInChatQuery(e.target.value.slice(0, 80))}
                          placeholder="Search in this conversation…"
                          className="flex-1 min-w-0 bg-transparent text-xs text-[#111111] dark:text-white focus:outline-none"
                        />
                        {inChatQuery && (
                          <span className="text-[11px] text-[#6f6a62] dark:text-white/55 tabular-nums shrink-0">
                            {filteredRoomMessages.length} found
                          </span>
                        )}
                      </div>
                    )}

                    {/* Clickable Pinned Message Banner (Telegram-style) */}
                    {pinnedRoomMessage && (
                      <button
                        type="button"
                        onClick={() => scrollToMessage(pinnedRoomMessage.id)}
                        className="w-full text-left px-4 sm:px-6 py-2 bg-li-accent/12 flex items-center justify-between gap-3 hover:bg-li-accent/18 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0 text-xs">
                          <Pin className="w-3.5 h-3.5 text-li-accent-strong shrink-0" />
                          <span className="font-semibold text-li-accent-strong shrink-0">
                            Pinned message:
                          </span>
                          <span className="text-[#111111] dark:text-white/85 truncate">
                            <EmojiText text={resolveDisplayContent(pinnedRoomMessage)} emojiSize={15} />
                          </span>
                        </div>
                      </button>
                    )}

                    {/* Messages Area (Telegram-style Chat Canvas) */}
                    <div
                      ref={messagesScrollRef}
                      onScroll={(e) => {
                        const target = e.currentTarget;
                        const distFromBottom =
                          target.scrollHeight - target.scrollTop - target.clientHeight;
                        setShowScrollBottom(distFromBottom > 160);
                      }}
                      onClick={() => setOpenMenuMsgId(null)}
                      className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-2.5 bg-[#ebe8e1]/55 dark:bg-[#0d0d0d]"
                    >
                      {activeRoom.kind !== 'channel' && (
                        <div className="flex flex-col items-center gap-1.5 pb-2">
                          <button
                            type="button"
                            onClick={() => setShowSecurityModal(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[11px] bg-[#f7efd9] text-[#5c4f33] dark:bg-[#231d10] dark:text-[#e6cf9c] hover:opacity-90 cursor-pointer transition-opacity"
                          >
                            <Lock className="w-3 h-3 text-[#16a34a] dark:text-[#4ade80] shrink-0" />
                            <span>
                              Messages are end-to-end encrypted like WhatsApp. Tap to verify.
                            </span>
                          </button>
                          {filteredRoomMessages.some(
                            (m) => decryptedByMsgId[m.id]?.decrypted === false
                          ) && (
                            <button
                              type="button"
                              onClick={handleSyncActiveRoomKeys}
                              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-medium bg-black/[0.06] dark:bg-white/[0.08] text-[#111111] dark:text-white/85 hover:bg-black/[0.1] cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Sync group keys</span>
                            </button>
                          )}
                        </div>
                      )}

                      {loadingMessages ? (
                        <p className="text-xs text-[#6f6a62] dark:text-white/55 text-center py-8">
                          Loading messages…
                        </p>
                      ) : filteredRoomMessages.length === 0 ? (
                        <div className="text-center py-12 space-y-2">
                          <p className="font-serif text-xl text-[#111111] dark:text-white">
                            {inChatQuery ? 'No matching messages' : 'No messages yet'}
                          </p>
                          <p className="text-xs text-[#6f6a62] dark:text-white/55">
                            {inChatQuery
                              ? 'Try another search keyword.'
                              : activeRoom.kind === 'channel'
                                ? 'Official dispatches from M.L. will appear here.'
                                : 'Send an encrypted message to start chatting live.'}
                          </p>
                        </div>
                      ) : (
                        filteredRoomMessages.map((msg, idx) => {
                          const prevMsg = idx > 0 ? filteredRoomMessages[idx - 1] : null;
                          const currentDayLabel = formatChatDateDivider(msg.created_at);
                          const prevDayLabel = prevMsg ? formatChatDateDivider(prevMsg.created_at) : '';
                          const showDateDivider = currentDayLabel !== prevDayLabel;
                          if (msg.is_system) {
                            return (
                              <React.Fragment key={msg.id}>
                                {showDateDivider && (
                                  <div className="flex justify-center py-2">
                                    <span className="rounded-full px-3 py-1 text-[10px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#6f6a62] dark:text-white/60">
                                      {currentDayLabel}
                                    </span>
                                  </div>
                                )}
                                <div className="flex justify-center py-1">
                                  <span className="rounded-full px-3 py-1 text-[11px] bg-black/[0.05] dark:bg-white/[0.08] text-[#5c564e] dark:text-white/65">
                                    <EmojiText text={msg.content} emojiSize={14} />
                                  </span>
                                </div>
                              </React.Fragment>
                            );
                          }
                          const isMine = msg.author_id === user.id;
                          const isSameAuthorGroup =
                            Boolean(prevMsg) &&
                            !showDateDivider &&
                            prevMsg!.author_id === msg.author_id &&
                            Date.parse(msg.created_at) - Date.parse(prevMsg!.created_at) < 180000;

                          const replied = msg.reply_to_id
                            ? messages.find((m) => m.id === msg.reply_to_id)
                            : null;
                          const msgReactions = reactions.filter(
                            (r) => r.target_type === 'message' && r.target_id === msg.id
                          );
                          const groupedReactions = Array.from(
                            msgReactions.reduce((map, r) => {
                              const entry = map.get(r.emoji) || { count: 0, mine: false };
                              entry.count += 1;
                              if (r.user_id === user.id) entry.mine = true;
                              map.set(r.emoji, entry);
                              return map;
                            }, new Map<string, { count: number; mine: boolean }>())
                          );
                          const isAuthorOnline = globalOnlineUserIds.includes(msg.author_id);
                          const isMenuOpen = openMenuMsgId === msg.id;
                          const receipt = isMine ? getMessageReceiptStatus(msg) : null;

                          if (activeRoom.kind === 'channel') {
                            return (
                              <React.Fragment key={msg.id}>
                                {showDateDivider && (
                                  <div className="flex justify-center py-2">
                                    <span className="rounded-full px-3 py-1 text-[10px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#6f6a62] dark:text-white/60">
                                      {currentDayLabel}
                                    </span>
                                  </div>
                                )}
                                <article
                                  id={`chat-msg-${msg.id}`}
                                  className={`rounded-xl bg-li-canvas/55 p-4 sm:p-5 space-y-3 max-w-2xl transition-all ${
                                    highlightMsgId === msg.id
                                      ? 'ring-2 ring-li-accent'
                                      : ''
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <AvatarBadge
                                        name={msg.author_name}
                                        avatarUrl={msg.author_avatar}
                                        sizeClass="w-8 h-8 text-xs"
                                        isOnline={isAuthorOnline}
                                      />
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-li-accent-strong truncate">
                                          {msg.author_name} · Broadcast
                                        </p>
                                        <p className="text-[11px] text-[#6f6a62] dark:text-white/50 flex items-center gap-1.5">
                                          <span>{formatChatTime(msg.created_at)}</span>
                                          {msg.edited_at && <span>· edited</span>}
                                          {msg.is_pinned && <span>· Pinned</span>}
                                        </p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <span className="inline-flex items-center gap-1 text-[11px] text-[#6f6a62] dark:text-white/45 mr-1 tabular-nums">
                                        <Eye className="w-3 h-3" />
                                        <span>{Math.max(subscriberCount, msgReactions.length + 1)}</span>
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setForwardTarget(msg)}
                                        aria-label="Forward broadcast"
                                        className="p-1.5 rounded-full text-[#6f6a62] dark:text-white/55 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
                                      >
                                        <Forward className="w-3.5 h-3.5" />
                                      </button>
                                      {isAdmin && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => void handleTogglePinMessage(msg)}
                                            aria-label="Pin broadcast"
                                            className="p-1.5 rounded-full text-li-accent-strong hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
                                          >
                                            <Pin className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => void handleDeleteMessage(msg.id)}
                                            aria-label="Delete broadcast"
                                            className="p-1.5 rounded-full text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/10 cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  <p className="text-sm leading-relaxed text-[#111111] dark:text-white/90 whitespace-pre-wrap break-words">
                                    <EmojiText
                                      text={resolveDisplayContent(msg)}
                                      emojiSize={18}
                                      jumboSingleEmoji
                                    />
                                  </p>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {FEED_REACTION_EMOJIS.map((item) => {
                                      const count = msgReactions.filter(
                                        (r) => r.emoji === item.emoji
                                      ).length;
                                      const reacted = msgReactions.some(
                                        (r) => r.emoji === item.emoji && r.user_id === user.id
                                      );
                                      return (
                                        <button
                                          key={item.emoji}
                                          type="button"
                                          onClick={() =>
                                            void handleToggleReaction('message', msg.id, item.emoji)
                                          }
                                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs cursor-pointer transition-colors ${
                                            reacted
                                              ? 'bg-li-accent text-li-accent-fg font-semibold'
                                              : 'bg-white dark:bg-[#161616] text-[#5c564e] dark:text-white/75'
                                          }`}
                                        >
                                          <WhatsAppEmoji emoji={item.emoji} size={16} />
                                          {count > 0 && <span className="tabular-nums">{count}</span>}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </article>
                              </React.Fragment>
                            );
                          }

                          return (
                            <React.Fragment key={msg.id}>
                              {showDateDivider && (
                                <div className="flex justify-center py-2">
                                  <span className="rounded-full px-3 py-1 text-[10px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#6f6a62] dark:text-white/60">
                                    {currentDayLabel}
                                  </span>
                                </div>
                              )}

                              <div
                                id={`chat-msg-${msg.id}`}
                                className={`flex items-end gap-2 ${
                                  isMine ? 'justify-end' : 'justify-start'
                                } ${isSameAuthorGroup ? 'mt-0.5' : 'mt-2'}`}
                              >
                                {!isMine && activeRoom.kind === 'group' && (
                                  <div className="w-7 shrink-0">
                                    {!isSameAuthorGroup && (
                                      <AvatarBadge
                                        name={msg.author_name}
                                        avatarUrl={msg.author_avatar}
                                        sizeClass="w-7 h-7 text-[10px]"
                                        isOnline={isAuthorOnline}
                                      />
                                    )}
                                  </div>
                                )}

                                <div
                                  className={`relative max-w-[85%] sm:max-w-[72%] flex flex-col ${
                                    isMine ? 'items-end' : 'items-start'
                                  }`}
                                >
                                  <div
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenMenuMsgId((prev) =>
                                        prev === msg.id ? null : msg.id
                                      );
                                    }}
                                    className={`group relative rounded-2xl px-3.5 py-2 space-y-1 shadow-[0_1px_1px_rgba(0,0,0,0.06)] transition-all cursor-pointer ${
                                      isMine
                                        ? 'rounded-tr-sm bg-[#f4e6ca] text-[#111111] dark:bg-[#2a2214] dark:text-[#f7f3eb]'
                                        : 'rounded-tl-sm bg-white text-[#111111] dark:bg-[#1e1e1e] dark:text-white'
                                    } ${
                                      highlightMsgId === msg.id
                                        ? 'ring-2 ring-li-accent'
                                        : ''
                                    }`}
                                  >
                                    {/* Subtle corner dropdown trigger */}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenMenuMsgId((prev) =>
                                          prev === msg.id ? null : msg.id
                                        );
                                      }}
                                      aria-label="Message options"
                                      className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded-full bg-black/10 dark:bg-white/10 transition-opacity cursor-pointer"
                                    >
                                      <ChevronDown className="w-3 h-3" />
                                    </button>

                                    {!isMine && activeRoom.kind === 'group' && !isSameAuthorGroup && (
                                      <p className="text-[11px] font-semibold text-li-accent-strong pr-4">
                                        {msg.author_name}
                                      </p>
                                    )}

                                    {msg.forwarded_from && (
                                      <p className="text-[10px] italic opacity-65 flex items-center gap-1 pr-4">
                                        <Forward className="w-2.5 h-2.5" />
                                        <span>Forwarded from {msg.forwarded_from}</span>
                                      </p>
                                    )}

                                    {replied && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          scrollToMessage(replied.id);
                                        }}
                                        className={`w-full text-left rounded-lg pl-2.5 pr-3 py-1.5 text-[11px] flex items-stretch gap-2 cursor-pointer ${
                                          isMine
                                            ? 'bg-black/[0.06] dark:bg-white/[0.07]'
                                            : 'bg-black/[0.05] dark:bg-black/35'
                                        }`}
                                      >
                                        <span
                                          aria-hidden="true"
                                          className="w-0.5 rounded-full bg-li-accent shrink-0"
                                        />
                                        <span className="min-w-0 flex-1">
                                          <span className="block font-semibold text-li-accent-strong truncate">
                                            {replied.author_name}
                                          </span>
                                          <span className="block opacity-75 line-clamp-1">
                                            <EmojiText text={resolveDisplayContent(replied)} emojiSize={14} />
                                          </span>
                                        </span>
                                      </button>
                                    )}

                                    {decryptedByMsgId[msg.id]?.decrypted === false ? (
                                      <p className="text-xs italic opacity-70 flex items-center gap-1.5 pr-3">
                                        <Lock className="w-3 h-3 shrink-0" />
                                        <span>{resolveDisplayContent(msg)}</span>
                                      </p>
                                    ) : (
                                      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words pr-3">
                                        <EmojiText
                                          text={resolveDisplayContent(msg)}
                                          emojiSize={18}
                                          jumboSingleEmoji
                                        />
                                      </p>
                                    )}

                                    <div className="flex items-center justify-end gap-1.5 text-[10px] opacity-65">
                                      {msg.is_pinned && <Pin className="w-2.5 h-2.5 shrink-0" />}
                                      {msg.edited_at && <span>edited</span>}
                                      <span className="tabular-nums">
                                        {formatChatTime(msg.created_at)}
                                      </span>
                                      {receipt && renderTickIcon(receipt)}
                                    </div>
                                  </div>

                                  {/* Inline Emoji Reactions */}
                                  {groupedReactions.length > 0 && (
                                    <div className="mt-1 flex flex-wrap items-center gap-1">
                                      {groupedReactions.map(([emoji, info]) => (
                                        <button
                                          key={emoji}
                                          type="button"
                                          onClick={() =>
                                            void handleToggleReaction('message', msg.id, emoji)
                                          }
                                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] cursor-pointer transition-colors ${
                                            info.mine
                                              ? 'bg-li-accent/22 text-li-accent-strong font-semibold'
                                              : 'bg-[#F2F3F5] dark:bg-[#1b1b1b] text-[#111111] dark:text-white/80'
                                          }`}
                                        >
                                          <WhatsAppEmoji emoji={emoji} size={15} />
                                          {info.count > 1 && (
                                            <span className="tabular-nums">{info.count}</span>
                                          )}
                                        </button>
                                      ))}
                                    </div>
                                  )}

                                  {/* Floating WhatsApp / Telegram Context Menu */}
                                  {isMenuOpen && !msg.id.startsWith('temp-') && (
                                    <div
                                      onClick={(e) => e.stopPropagation()}
                                      className={`mt-1.5 z-20 rounded-xl bg-white dark:bg-[#1a1a1a] shadow-[0_10px_30px_rgba(0,0,0,0.2)] dark:shadow-[0_12px_34px_rgba(0,0,0,0.8)] p-2 space-y-2 w-60 ${
                                        isMine ? 'self-end' : 'self-start'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between px-1">
                                        {CHAT_QUICK_REACTIONS.map((emoji) => (
                                          <button
                                            key={emoji}
                                            type="button"
                                            onClick={() => {
                                              void handleToggleReaction('message', msg.id, emoji);
                                              setOpenMenuMsgId(null);
                                            }}
                                            className="w-8 h-8 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.1] inline-flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                                          >
                                            <WhatsAppEmoji emoji={emoji} size={20} />
                                          </button>
                                        ))}
                                      </div>

                                      <div className="grid grid-cols-2 gap-1 text-xs">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setReplyTarget(msg);
                                            setEditingTarget(null);
                                            setOpenMenuMsgId(null);
                                          }}
                                          className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-[#111111] dark:text-white cursor-pointer"
                                        >
                                          <Reply className="w-3.5 h-3.5" />
                                          <span>Reply</span>
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            setForwardTarget(msg);
                                            setOpenMenuMsgId(null);
                                          }}
                                          className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-[#111111] dark:text-white cursor-pointer"
                                        >
                                          <Forward className="w-3.5 h-3.5" />
                                          <span>Forward</span>
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            void navigator.clipboard.writeText(
                                              resolveDisplayContent(msg)
                                            );
                                            setCopiedMsgId(msg.id);
                                            window.setTimeout(() => setCopiedMsgId(null), 1500);
                                            setOpenMenuMsgId(null);
                                          }}
                                          className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-[#111111] dark:text-white cursor-pointer"
                                        >
                                          <Copy className="w-3.5 h-3.5" />
                                          <span>{copiedMsgId === msg.id ? 'Copied' : 'Copy'}</span>
                                        </button>

                                        {isMine && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingTarget(msg);
                                              setReplyTarget(null);
                                              setMessageDraft(resolveDisplayContent(msg));
                                              setOpenMenuMsgId(null);
                                            }}
                                            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-[#111111] dark:text-white cursor-pointer"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" />
                                            <span>Edit</span>
                                          </button>
                                        )}

                                        {isMine && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              void handleTogglePinMessage(msg);
                                              setOpenMenuMsgId(null);
                                            }}
                                            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-li-accent-strong cursor-pointer"
                                          >
                                            <Pin className="w-3.5 h-3.5" />
                                            <span>{msg.is_pinned ? 'Unpin' : 'Pin'}</span>
                                          </button>
                                        )}

                                        {isMine && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              void handleDeleteMessage(msg.id);
                                              setOpenMenuMsgId(null);
                                            }}
                                            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-red-500/10 text-[#9b3d35] dark:text-[#f0c1b9] cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>Delete</span>
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </React.Fragment>
                          );
                        })
                      )}
                      <div ref={messagesEndRef} />
                    </div>

                    {/* Floating Scroll-to-Bottom Button */}
                    {showScrollBottom && (
                      <button
                        type="button"
                        onClick={() => {
                          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
                          setShowScrollBottom(false);
                        }}
                        aria-label="Scroll to latest messages"
                        className="absolute bottom-20 right-5 w-9 h-9 rounded-full bg-white dark:bg-[#1e1e1e] text-[#111111] dark:text-white shadow-lg inline-flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    )}

                    {/* Reply or Edit Preview Bar */}
                    {(replyTarget || editingTarget) && (
                      <div className="px-4 sm:px-6 py-2 bg-li-canvas/55 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex items-center gap-2.5 text-xs">
                          <span
                            aria-hidden="true"
                            className="w-1 h-7 rounded-full bg-li-accent shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="block font-semibold text-li-accent-strong">
                              {editingTarget
                                ? 'Editing message'
                                : `Replying to ${replyTarget?.author_name}`}
                            </span>
                            <span className="block text-[#5c564e] dark:text-white/65 truncate">
                              {(editingTarget || replyTarget) ? (
                                <EmojiText
                                  text={resolveDisplayContent((editingTarget || replyTarget)!)}
                                  emojiSize={14}
                                />
                              ) : (
                                ''
                              )}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTarget(null);
                            if (editingTarget) {
                              setEditingTarget(null);
                              setMessageDraft('');
                            }
                          }}
                          aria-label="Cancel reply or edit"
                          className="p-1 rounded-full hover:bg-black/[0.06] cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Apple / WhatsApp-Style Emoji Picker */}
                    {showEmojiPicker && (
                      <div className="px-3 sm:px-5 py-2.5 bg-li-canvas/80">
                        <Suspense
                          fallback={
                            <div className="h-[340px] flex items-center justify-center text-xs text-[#6f6a62] dark:text-white/55">
                              Loading emojis…
                            </div>
                          }
                        >
                          <WhatsAppEmojiPicker
                            onSelectEmoji={(emoji) =>
                              setMessageDraft((prev) => `${prev}${emoji}`.slice(0, 1500))
                            }
                          />
                        </Suspense>
                      </div>
                    )}

                    {/* Composer */}
                    {activeRoom.kind === 'channel' && !isAdmin ? (
                      <div className="px-4 sm:px-6 py-3.5 bg-black/[0.02] dark:bg-white/[0.03] text-center text-xs text-[#6f6a62] dark:text-white/55">
                        Only M.L. and administrators can post broadcasts in this channel. Use
                        reactions above to respond.
                      </div>
                    ) : groupIsReadOnlyForMe ? (
                      <div className="px-4 sm:px-6 py-3.5 bg-black/[0.02] dark:bg-white/[0.03] text-center text-xs text-[#6f6a62] dark:text-white/55">
                        Only group admins can send messages in this group.
                      </div>
                    ) : (
                      <form
                        onSubmit={handleSendMessage}
                        className="px-3 sm:px-5 py-3 bg-black/[0.02] dark:bg-white/[0.03] flex items-end gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => setShowEmojiPicker((prev) => !prev)}
                          aria-label="Insert emoji"
                          className={`w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                            showEmojiPicker
                              ? 'bg-li-accent text-li-accent-fg'
                              : 'text-[#6f6a62] hover:bg-black/[0.05] dark:text-white/60 dark:hover:bg-white/[0.08]'
                          }`}
                        >
                          <Smile className="w-5 h-5" />
                        </button>

                        <textarea
                          rows={1}
                          maxLength={1500}
                          value={messageDraft}
                          onChange={(e) => handleTypingChange(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              void handleSendMessage();
                            }
                          }}
                          placeholder={
                            activeRoom.kind === 'channel'
                              ? 'Write an official channel broadcast…'
                              : 'Message…'
                          }
                          className="flex-1 min-w-0 max-h-28 rounded-2xl px-4 py-2.5 text-sm bg-[#F2F3F5] dark:bg-white/[0.08] text-[#111111] dark:text-white placeholder:text-[#6f6a62] dark:placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-li-accent/40 resize-none"
                        />

                        <button
                          type="submit"
                          disabled={sendingMessage || !messageDraft.trim()}
                          aria-label={editingTarget ? 'Save edit' : 'Send message'}
                          className="w-10 h-10 rounded-full inline-flex items-center justify-center bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {editingTarget ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                        </button>
                      </form>
                    )}
                  </>
                );
              })()
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-center text-sm text-[#6f6a62] dark:text-white/55">
                Select a conversation or channel to begin.
              </div>
            )}
          </section>
        </div>
      )}

      {/* Forward Message Modal */}
      {forwardTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setForwardTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-white dark:bg-[#141414] p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                Forward message to…
              </h3>
              <button
                type="button"
                onClick={() => setForwardTarget(null)}
                aria-label="Close forward modal"
                className="p-1.5 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="rounded-lg bg-li-canvas/55 px-3 py-2 text-xs text-[#5c564e] dark:text-white/70 line-clamp-2">
              <EmojiText text={resolveDisplayContent(forwardTarget)} emojiSize={15} />
            </p>
            <div className="max-h-60 overflow-y-auto space-y-1.5">
              {[...chatRooms, ...(isAdmin ? broadcastChannels : [])].map((r) => {
                const partner = r.kind === 'dm' ? resolveDmPartner(r) : null;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => void handleForwardToRoom(r)}
                    className="w-full flex items-center justify-between gap-3 rounded-lg bg-li-canvas/55 px-3 py-2.5 text-left hover:opacity-90 cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#111111] dark:text-white truncate">
                      {partner ? partner.name : r.name}
                    </span>
                    <Forward className="w-3.5 h-3.5 text-li-accent-strong shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Discover & Join Groups Modal */}
      {showDiscoverModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowDiscoverModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl bg-white dark:bg-[#141414] p-5 sm:p-6 shadow-2xl space-y-5 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                  Join a Group
                </h3>
                <p className="text-xs text-[#6f6a62] dark:text-white/55">
                  Join with an invite link or browse public reader groups.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDiscoverModal(false)}
                aria-label="Close join group modal"
                className="p-1.5 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleJoinByInviteSubmit} className="space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#6f6a62] dark:text-white/50">
                Invite Link or Code
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Link2 className="w-3.5 h-3.5 text-[#8e887f] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={inviteCodeInput}
                    onChange={(e) => setInviteCodeInput(e.target.value)}
                    placeholder="Paste invite link or code…"
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#F2F3F5] dark:bg-white/[0.08] text-xs text-[#111111] dark:text-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={joiningBusy || !inviteCodeInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Join</span>
                </button>
              </div>
            </form>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6f6a62] dark:text-white/50">
                Public Reader Groups
              </p>
              {discoverableGroups.length === 0 ? (
                <p className="rounded-lg bg-li-canvas/55 px-3 py-4 text-center text-xs text-[#6f6a62] dark:text-white/55">
                  No public groups available right now. Create one or join with an invite link.
                </p>
              ) : (
                <div className="space-y-2">
                  {discoverableGroups.map((group) => (
                    <div
                      key={group.id}
                      className="rounded-xl bg-li-canvas/55 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                          {group.name}
                        </p>
                        {group.description && (
                          <p className="text-[11px] text-[#6f6a62] dark:text-white/55 line-clamp-1">
                            {group.description}
                          </p>
                        )}
                        <p className="text-[10px] text-[#6f6a62] dark:text-white/45 mt-0.5 tabular-nums">
                          {group.member_count} {group.member_count === 1 ? 'member' : 'members'}
                        </p>
                      </div>
                      {group.is_member ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShowDiscoverModal(false);
                            setMode('chats');
                            setSelectedRoomId(group.id);
                            setMobileShowThread(true);
                          }}
                          className="rounded-full px-3 py-1.5 text-xs font-medium bg-black/[0.06] dark:bg-white/[0.1] text-[#111111] dark:text-white cursor-pointer shrink-0"
                        >
                          Open
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={joiningBusy}
                          onClick={() => void handleJoinPublicGroup(group.id)}
                          className="rounded-full px-3.5 py-1.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          Join
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp-Style Group Info & Member Management Drawer */}
      {showGroupInfoDrawer && activeRoom && activeRoom.kind === 'group' && (
        <GroupInfoDrawer
          room={activeRoom}
          currentUserId={user.id}
          currentUserName={displayName || 'Reader'}
          currentUserAvatar={sanitizeCommunityAvatar(avatarUrl)}
          members={memberships.filter((m) => m.room_id === activeRoom.id)}
          readers={readers}
          onlineUserIds={globalOnlineUserIds}
          onClose={() => setShowGroupInfoDrawer(false)}
          onUpdateInfo={handleUpdateGroupInfo}
          onAddMembers={handleAddGroupMembers}
          onRemoveMember={handleRemoveGroupMember}
          onToggleMemberRole={handleToggleGroupMemberRole}
          onRotateInvite={handleRotateGroupInvite}
          onToggleMute={handleToggleGroupMute}
          onLeaveGroup={handleLeaveActiveGroup}
          onOpenSecurity={() => {
            setShowGroupInfoDrawer(false);
            setShowSecurityModal(true);
          }}
        />
      )}

      {/* E2EE Safety Number & Key Backup Modal */}
      {showSecurityModal && (
        <E2eeKeyModal
          userId={user.id}
          myKeys={myE2eeKeys}
          partnerName={
            activeRoom?.kind === 'dm' ? resolveDmPartner(activeRoom).name : null
          }
          partnerFingerprint={
            activeRoom?.kind === 'dm'
              ? peerKeysByUser[resolveDmPartner(activeRoom).id || '']?.fingerprint || null
              : null
          }
          onKeysImported={(keys) => {
            setMyE2eeKeys(keys);
            myE2eeKeysRef.current = keys;
            void supabase
              .from('user_public_keys')
              .upsert(
                {
                  user_id: user.id,
                  public_key_jwk: keys.publicKeyJwk,
                  fingerprint: keys.fingerprint,
                  updated_at: new Date().toISOString()
                },
                { onConflict: 'user_id' }
              )
              .then(() => loadCommunityData());
          }}
          onClose={() => setShowSecurityModal(false)}
        />
      )}
    </div>
  );
}
