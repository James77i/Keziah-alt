import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Copy,
  Lock,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Pin,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import {
  COMMUNITY_SQL_SETUP,
  FEED_REACTION_EMOJIS,
  FEED_TOPICS,
  formatRelativeTime,
  sanitizeCommunityAvatar,
  sanitizeCommunityText,
  type CommunityComment,
  type CommunityMessage,
  type CommunityPollVote,
  type CommunityPost,
  type CommunityReaction,
  type CommunityReader,
  type CommunityRoom,
  type CommunityRoomMember
} from '../lib/community';

type CommunityMode = 'feed' | 'chats' | 'channels';

function AvatarBadge({
  name,
  avatarUrl,
  sizeClass = 'w-9 h-9 text-xs'
}: {
  name: string;
  avatarUrl?: string | null;
  sizeClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  const safeAvatar = sanitizeCommunityAvatar(avatarUrl);
  const initial = (name || 'R').trim().charAt(0).toUpperCase();

  if (safeAvatar && !failed) {
    return (
      <img
        src={safeAvatar}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} rounded-full bg-[#b98b4d] dark:bg-[#dfb777] text-white dark:text-black font-bold inline-flex items-center justify-center shrink-0`}
    >
      {initial}
    </span>
  );
}

export function CommunityPage() {
  const { user, displayName, avatarUrl, isAdmin, loading: authLoading } = useAuth();

  const [mode, setMode] = useState<CommunityMode>('feed');
  const [loading, setLoading] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [sqlCopied, setSqlCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Shared Directory & Rooms
  const [rooms, setRooms] = useState<CommunityRoom[]>([]);
  const [memberships, setMemberships] = useState<CommunityRoomMember[]>([]);
  const [readers, setReaders] = useState<CommunityReader[]>([]);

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
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});

  // New DM / New Room modals
  const [showNewDmPicker, setShowNewDmPicker] = useState<boolean>(false);
  const [creatingDmUserId, setCreatingDmUserId] = useState<string | null>(null);
  const [showNewRoomForm, setShowNewRoomForm] = useState<boolean>(false);
  const [newRoomName, setNewRoomName] = useState<string>('');
  const [newRoomDesc, setNewRoomDesc] = useState<string>('');
  const [newRoomKind, setNewRoomKind] = useState<'group' | 'channel'>('group');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const realtimeChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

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
      readersRes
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
      supabase.rpc('list_community_readers')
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

    setRooms(fetchedRooms);
    setMemberships((membersRes.data as CommunityRoomMember[] | null) || []);
    setPosts(fetchedPosts);
    setComments((commentsRes.data as CommunityComment[] | null) || []);
    setReactions((reactionsRes.data as CommunityReaction[] | null) || []);
    setPollVotes((votesRes.data as CommunityPollVote[] | null) || []);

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

    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const run = async () => {
      await loadCommunityData();
    };
    void run();
  }, [loadCommunityData, user]);

  // Select sensible default room when switching between Chats & Channels
  const chatRooms = useMemo(
    () => rooms.filter((r) => r.kind === 'group' || r.kind === 'dm'),
    [rooms]
  );
  const broadcastChannels = useMemo(
    () => rooms.filter((r) => r.kind === 'channel'),
    [rooms]
  );

  const visibleRoomList = useMemo(() => {
    const base = mode === 'channels' ? broadcastChannels : chatRooms;
    const q = roomSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) => r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)
    );
  }, [broadcastChannels, chatRooms, mode, roomSearch]);

  const activeRoom = useMemo(() => {
    if (mode === 'feed') return null;
    const list = mode === 'channels' ? broadcastChannels : chatRooms;
    const match = list.find((r) => r.id === selectedRoomId);
    return match || list[0] || null;
  }, [broadcastChannels, chatRooms, mode, selectedRoomId]);

  // Load messages + reactions for the active Chat/Channel room
  const loadRoomMessages = useCallback(async (roomId: string) => {
    setLoadingMessages(true);
    const { data, error } = await supabase
      .from('community_messages')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true })
      .limit(150);

    setReplyTarget(null);
    setTypingUsers({});
    if (!error && data) {
      setMessages(data as CommunityMessage[]);
    }
    setLoadingMessages(false);
  }, []);

  useEffect(() => {
    if (!user || !activeRoom) return;
    const run = async () => {
      await loadRoomMessages(activeRoom.id);
    };
    void run();
  }, [activeRoom, loadRoomMessages, user]);

  // Auto-scroll chat thread on new messages
  useEffect(() => {
    if (mode === 'feed' || !activeRoom) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, mode, activeRoom]);

  // Real-time subscriptions for Feed (Posts, Comments, Reactions, Poll Votes) & Rooms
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
      .subscribe();

    return () => {
      void supabase.removeChannel(feedChannel);
    };
  }, [setupError, user]);

  // Real-time Room Messages, Presence, and Typing Indicators for Active Chat / Channel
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
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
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
        setOnlineUserIds(Object.keys(state));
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
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void roomChannel.track({
            user_id: user.id,
            name: displayName,
            online_at: new Date().toISOString()
          });
        }
      });

    return () => {
      realtimeChannelRef.current = null;
      void supabase.removeChannel(roomChannel);
    };
  }, [activeRoom, displayName, setupError, user]);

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

    const { data: createdRoom, error: roomErr } = await supabase
      .from('community_rooms')
      .insert({
        slug: dmSlug,
        name: `${displayName} & ${targetReader.display_name}`,
        description: 'Private direct message',
        kind: 'dm',
        created_by: user.id
      })
      .select('*')
      .single();

    if (roomErr || !createdRoom) {
      setActionError(roomErr?.message || 'Could not start direct message.');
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
    if (!user || !isAdmin) return;
    const cleanName = sanitizeCommunityText(newRoomName, 80);
    const cleanDesc = sanitizeCommunityText(newRoomDesc, 200);
    if (!cleanName) return;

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
        description: cleanDesc || 'Community space',
        kind: newRoomKind,
        created_by: user.id
      })
      .select('*')
      .single();

    if (error) {
      setActionError(error.message);
    } else if (data) {
      const created = data as CommunityRoom;
      setRooms((prev) => (prev.some((r) => r.id === created.id) ? prev : [...prev, created]));
      setNewRoomName('');
      setNewRoomDesc('');
      setShowNewRoomForm(false);
      setMode(created.kind === 'channel' ? 'channels' : 'chats');
      setSelectedRoomId(created.id);
      setMobileShowThread(true);
    }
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

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !activeRoom) return;
    if (activeRoom.kind === 'channel' && !isAdmin) return;

    const clean = sanitizeCommunityText(messageDraft, 1500);
    if (!clean) return;

    setSendingMessage(true);
    setActionError(null);

    const { data, error } = await supabase
      .from('community_messages')
      .insert({
        room_id: activeRoom.id,
        author_id: user.id,
        author_name: displayName || 'Reader',
        author_avatar: sanitizeCommunityAvatar(avatarUrl),
        content: clean,
        reply_to_id: replyTarget?.id || null
      })
      .select('*')
      .single();

    if (error) {
      setActionError(error.message);
    } else if (data) {
      const created = data as CommunityMessage;
      setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      setMessageDraft('');
      setReplyTarget(null);
    }
    setSendingMessage(false);
  }

  async function handleTogglePinMessage(msg: CommunityMessage) {
    if (!isAdmin) return;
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
    }
  }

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

  const pinnedRoomMessage = useMemo(
    () => [...messages].reverse().find((m) => m.is_pinned) || null,
    [messages]
  );

  const typingList = Object.values(typingUsers);

  if (authLoading) {
    return (
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-12">
        <div className="rounded-xl bg-white dark:bg-[#121212] p-10 text-center text-sm text-[#6f6a62] dark:text-white/60">
          Loading community…
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-[1040px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 space-y-5">
        <header className="animate-enter text-center max-w-2xl mx-auto">
          <p className="text-xs font-medium tracking-[0.2em] uppercase text-[#8a642f] dark:text-[#dfb777]">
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
                className="rounded-xl bg-white dark:bg-[#121212] p-6 shadow-xs space-y-3"
              >
                <div className="w-10 h-10 rounded-lg bg-[#b98b4d]/12 dark:bg-[#dfb777]/15 text-[#8a642f] dark:text-[#dfb777] flex items-center justify-center">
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

        <section className="animate-enter-2 rounded-xl bg-white dark:bg-[#121212] p-8 sm:p-10 text-center shadow-sm">
          <div className="w-11 h-11 rounded-full mx-auto bg-[#b98b4d]/12 dark:bg-[#dfb777]/15 flex items-center justify-center text-[#8a642f] dark:text-[#dfb777]">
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
              className="rounded-full px-6 py-2.5 text-xs font-semibold bg-[#b98b4d] text-white hover:bg-[#a67a3e] dark:bg-[#dfb777] dark:text-black dark:hover:bg-[#e7c793] transition-all"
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
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#8a642f] dark:text-[#dfb777]">
            Reader Community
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
                { id: 'feed', label: 'Feed', icon: MessageSquare },
                { id: 'chats', label: 'Chats & DMs', icon: MessageCircle },
                { id: 'channels', label: 'Channels', icon: Megaphone }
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
                      ? 'bg-[#b98b4d] text-white dark:bg-[#dfb777] dark:text-black shadow-sm'
                      : 'text-[#6f6a62] dark:text-white/65 hover:text-[#111111] dark:hover:text-[#dfb777]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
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

      {/* Database Setup Prompt if community tables aren't created yet */}
      {setupError && (
        <section className="rounded-xl bg-white dark:bg-[#121212] p-6 sm:p-8 shadow-xs space-y-4">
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
                className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold bg-[#b98b4d] text-white hover:bg-[#a67a3e] dark:bg-[#dfb777] dark:text-black dark:hover:bg-[#e7c793] shrink-0 cursor-pointer"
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
              className="rounded-xl bg-white dark:bg-[#121212] p-5 sm:p-6 shadow-xs space-y-4"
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
                    className="w-full rounded-lg px-4 py-3 text-sm bg-black/[0.04] dark:bg-white/[0.06] text-[#111111] dark:text-white placeholder:text-[#6f6a62] dark:placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-[#b98b4d]/40 dark:focus:ring-[#dfb777]/40 resize-y"
                  />

                  {showPollBuilder && (
                    <div className="rounded-lg bg-[#F2F3F5] dark:bg-black/50 p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#8a642f] dark:text-[#dfb777]">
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
                          className="text-xs font-medium text-[#8a642f] dark:text-[#dfb777] hover:underline cursor-pointer"
                        >
                          + Add option
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Post topic"
                        value={postTopic}
                        onChange={(e) => setPostTopic(e.target.value)}
                        className="rounded-full px-3.5 py-1.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white focus:outline-none cursor-pointer"
                      >
                        {FEED_TOPICS.filter((t) => t !== 'All').map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => setShowPollBuilder((prev) => !prev)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          showPollBuilder
                            ? 'bg-[#b98b4d]/15 text-[#8a642f] dark:bg-[#dfb777]/20 dark:text-[#dfb777]'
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
                      className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold bg-[#b98b4d] text-white hover:bg-[#a67a3e] dark:bg-[#dfb777] dark:text-black dark:hover:bg-[#e7c793] transition-all cursor-pointer disabled:opacity-50"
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
                        ? 'bg-[#b98b4d] text-white dark:bg-[#dfb777] dark:text-black shadow-sm'
                        : 'text-[#6f6a62] dark:text-white/65 hover:text-[#111111] dark:hover:text-[#dfb777]'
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
                  className="w-full pl-9 pr-3.5 py-2 rounded-full text-xs bg-white dark:bg-[#121212] text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/40 focus:outline-none"
                />
              </label>
            </div>

            {/* Feed Posts */}
            {filteredPosts.length === 0 ? (
              <div className="rounded-xl bg-white dark:bg-[#121212] p-10 text-center shadow-xs">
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
                      className="rounded-xl bg-white dark:bg-[#121212] p-5 sm:p-6 shadow-xs space-y-4"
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
                                  <span className="text-[#8a642f] dark:text-[#dfb777] font-medium">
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
                                  ? 'bg-[#b98b4d]/15 text-[#8a642f] dark:bg-[#dfb777]/20 dark:text-[#dfb777]'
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
                        {post.content}
                      </p>

                      {/* Poll Block */}
                      {post.poll_question &&
                        Array.isArray(post.poll_options) &&
                        post.poll_options.length >= 2 && (
                          <div className="rounded-lg bg-[#F2F3F5] dark:bg-black/55 p-4 space-y-2.5">
                            <p className="text-xs font-semibold text-[#111111] dark:text-white">
                              {post.poll_question}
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
                                        ? 'bg-[#b98b4d]/15 dark:bg-[#dfb777]/20 font-semibold text-[#111111] dark:text-white'
                                        : 'bg-white dark:bg-[#161616] text-[#44403c] dark:text-white/80 hover:opacity-90'
                                    }`}
                                  >
                                    {myVote && (
                                      <span
                                        aria-hidden="true"
                                        className="absolute inset-y-0 left-0 bg-[#b98b4d]/18 dark:bg-[#dfb777]/22 transition-all duration-300"
                                        style={{ width: `${pct}%` }}
                                      />
                                    )}
                                    <span className="relative flex items-center justify-between gap-3">
                                      <span className="truncate">{optionText}</span>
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
                                    ? 'bg-[#b98b4d]/18 text-[#8a642f] dark:bg-[#dfb777]/22 dark:text-[#dfb777] font-semibold'
                                    : 'bg-black/[0.04] dark:bg-white/[0.06] text-[#5c564e] dark:text-white/70 hover:bg-black/[0.08] dark:hover:bg-white/[0.12]'
                                }`}
                              >
                                <span>{item.emoji}</span>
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
                                  className="rounded-lg bg-[#F2F3F5] dark:bg-black/55 px-3.5 py-2.5 flex items-start justify-between gap-2"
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
                                        {comment.content}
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
                              className="rounded-full px-4 py-2 text-xs font-semibold bg-[#b98b4d] text-white dark:bg-[#dfb777] dark:text-black cursor-pointer shrink-0"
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
            <div className="rounded-xl bg-white dark:bg-[#121212] p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                  Broadcast Channels
                </h2>
                <button
                  type="button"
                  onClick={() => setMode('channels')}
                  className="text-xs font-medium text-[#8a642f] dark:text-[#dfb777] hover:underline cursor-pointer"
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
                      className="w-full text-left rounded-lg bg-[#F2F3F5] dark:bg-black/55 p-3.5 hover:opacity-90 transition-opacity cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                          {ch.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6f6a62] dark:text-white/55 truncate">
                          {subscribed ? 'Subscribed' : 'Author channel'}
                        </p>
                      </div>
                      <Megaphone className="w-4 h-4 text-[#8a642f] dark:text-[#dfb777] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#121212] p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                  Live Book Club Chats
                </h2>
                <button
                  type="button"
                  onClick={() => setMode('chats')}
                  className="text-xs font-medium text-[#8a642f] dark:text-[#dfb777] hover:underline cursor-pointer"
                >
                  Open →
                </button>
              </div>
              <div className="space-y-2">
                {chatRooms.slice(0, 4).map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      setMode('chats');
                      setSelectedRoomId(room.id);
                      setMobileShowThread(true);
                    }}
                    className="w-full text-left rounded-lg bg-[#F2F3F5] dark:bg-black/55 p-3.5 hover:opacity-90 transition-opacity cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                        {room.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6f6a62] dark:text-white/55 truncate">
                        {room.kind === 'dm' ? 'Direct message' : 'Group circle'}
                      </p>
                    </div>
                    <Users className="w-4 h-4 text-[#8a642f] dark:text-[#dfb777] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ==================== TAB 2 & 3: WHATSAPP CHATS & TELEGRAM CHANNELS ==================== */}
      {!setupError && (mode === 'chats' || mode === 'channels') && (
        <div className="animate-enter-1 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch min-h-[540px]">
          {/* Room / Channel List Sidebar */}
          <aside
            className={`lg:col-span-4 min-w-0 rounded-xl bg-white dark:bg-[#121212] p-4 shadow-xs flex flex-col gap-3 ${
              mobileShowThread ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
                {mode === 'channels' ? 'Channels' : 'Conversations'}
              </h2>
              <div className="flex items-center gap-1.5">
                {mode === 'chats' && (
                  <button
                    type="button"
                    onClick={() => setShowNewDmPicker((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold bg-[#b98b4d] text-white dark:bg-[#dfb777] dark:text-black cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>New DM</span>
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewRoomKind(mode === 'channels' ? 'channel' : 'group');
                      setShowNewRoomForm((prev) => !prev);
                    }}
                    aria-label="Create room or channel"
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {showNewDmPicker && mode === 'chats' && (
              <div className="rounded-lg bg-[#F2F3F5] dark:bg-black/60 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#8a642f] dark:text-[#dfb777]">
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
                  <div className="max-h-48 overflow-y-auto space-y-1.5">
                    {readers.map((reader) => (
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
                            sizeClass="w-7 h-7 text-[11px]"
                          />
                          <span className="text-xs font-medium text-[#111111] dark:text-white truncate">
                            {reader.display_name}
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-[#8a642f] dark:text-[#dfb777] shrink-0">
                          {creatingDmUserId === reader.id ? 'Opening…' : 'Message'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {showNewRoomForm && isAdmin && (
              <form
                onSubmit={handleCreateRoom}
                className="rounded-lg bg-[#F2F3F5] dark:bg-black/60 p-3 space-y-2.5"
              >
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
                    className="rounded-full px-4 py-1.5 text-xs font-semibold bg-[#b98b4d] text-white dark:bg-[#dfb777] dark:text-black cursor-pointer"
                  >
                    Create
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
                placeholder={mode === 'channels' ? 'Search channels…' : 'Search chats…'}
                className="w-full pl-9 pr-3 py-2 rounded-full text-xs bg-[#F2F3F5] dark:bg-white/[0.06] text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/45 focus:outline-none"
              />
            </label>

            <div className="flex-1 overflow-y-auto space-y-1.5">
              {visibleRoomList.map((room) => {
                const isActive = activeRoom?.id === room.id;
                const isMember = memberships.some(
                  (m) => m.room_id === room.id && m.user_id === user.id
                );
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      setSelectedRoomId(room.id);
                      setMobileShowThread(true);
                    }}
                    className={`w-full text-left rounded-lg p-3 transition-all cursor-pointer flex items-center gap-3 ${
                      isActive
                        ? 'bg-[#b98b4d]/15 dark:bg-[#dfb777]/18'
                        : 'bg-[#F2F3F5]/75 dark:bg-white/[0.04] hover:bg-[#F2F3F5] dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-[#b98b4d] text-white dark:bg-[#dfb777] dark:text-black'
                          : 'bg-black/[0.06] dark:bg-white/[0.09] text-[#8a642f] dark:text-[#dfb777]'
                      }`}
                    >
                      {room.kind === 'channel' ? (
                        <Megaphone className="w-4 h-4" />
                      ) : room.kind === 'dm' ? (
                        <MessageCircle className="w-4 h-4" />
                      ) : (
                        <Users className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                          {room.name}
                        </span>
                        {isMember && (
                          <span className="text-[10px] font-medium text-[#8a642f] dark:text-[#dfb777] shrink-0">
                            Joined
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#6f6a62] dark:text-white/55 truncate">
                        {room.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Chat / Channel Stream */}
          <section
            className={`lg:col-span-8 min-w-0 rounded-xl bg-white dark:bg-[#121212] shadow-xs flex flex-col overflow-hidden min-h-[520px] max-h-[74vh] ${
              mobileShowThread ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {activeRoom ? (
              <>
                {/* Room Header */}
                <div className="px-4 sm:px-6 py-4 bg-black/[0.02] dark:bg-white/[0.03] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileShowThread(false)}
                      aria-label="Back to conversations"
                      className="lg:hidden w-8 h-8 rounded-full inline-flex items-center justify-center bg-black/[0.05] dark:bg-white/[0.08] cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                      <h2 className="font-serif text-xl sm:text-2xl font-medium text-[#111111] dark:text-white truncate">
                        {activeRoom.name}
                      </h2>
                      <p className="text-[11px] text-[#6f6a62] dark:text-white/55 truncate">
                        {activeRoom.kind === 'channel'
                          ? 'Official Broadcast Channel'
                          : activeRoom.kind === 'dm'
                            ? 'Private Direct Message'
                            : 'Reader Circle'}
                        {onlineUserIds.length > 0 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="tabular-nums">{onlineUserIds.length} online</span>
                          </>
                        )}
                        {typingList.length > 0 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-[#8a642f] dark:text-[#dfb777] font-medium">
                              {typingList[0]} is typing…
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {activeRoom.kind !== 'dm' && (
                    <button
                      type="button"
                      onClick={() => void handleToggleSubscribe(activeRoom)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium shrink-0 cursor-pointer transition-colors ${
                        memberships.some(
                          (m) => m.room_id === activeRoom.id && m.user_id === user.id
                        )
                          ? 'bg-[#b98b4d]/15 text-[#8a642f] dark:bg-[#dfb777]/20 dark:text-[#dfb777]'
                          : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white'
                      }`}
                    >
                      {memberships.some(
                        (m) => m.room_id === activeRoom.id && m.user_id === user.id
                      ) ? (
                        <>
                          <BellOff className="w-3.5 h-3.5" />
                          <span>Joined</span>
                        </>
                      ) : (
                        <>
                          <Bell className="w-3.5 h-3.5" />
                          <span>{activeRoom.kind === 'channel' ? 'Subscribe' : 'Join'}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Pinned Message Banner (Telegram-style) */}
                {pinnedRoomMessage && (
                  <div className="px-4 sm:px-6 py-2.5 bg-[#b98b4d]/10 dark:bg-[#dfb777]/12 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0 text-xs">
                      <Pin className="w-3.5 h-3.5 text-[#8a642f] dark:text-[#dfb777] shrink-0" />
                      <span className="font-semibold text-[#8a642f] dark:text-[#dfb777] shrink-0">
                        Pinned:
                      </span>
                      <span className="text-[#111111] dark:text-white/85 truncate">
                        {pinnedRoomMessage.content}
                      </span>
                    </div>
                  </div>
                )}

                {/* Messages Area */}
                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3">
                  {loadingMessages ? (
                    <p className="text-xs text-[#6f6a62] dark:text-white/55 text-center py-8">
                      Loading messages…
                    </p>
                  ) : messages.length === 0 ? (
                    <div className="text-center py-12 space-y-2">
                      <p className="font-serif text-xl text-[#111111] dark:text-white">
                        No messages yet
                      </p>
                      <p className="text-xs text-[#6f6a62] dark:text-white/55">
                        {activeRoom.kind === 'channel'
                          ? 'Official dispatches from M.L. will appear here.'
                          : 'Send the first message to start chatting live.'}
                      </p>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.author_id === user.id;
                      const replied = msg.reply_to_id
                        ? messages.find((m) => m.id === msg.reply_to_id)
                        : null;
                      const msgReactions = reactions.filter(
                        (r) => r.target_type === 'message' && r.target_id === msg.id
                      );

                      if (activeRoom.kind === 'channel') {
                        return (
                          <article
                            key={msg.id}
                            className="rounded-xl bg-[#F2F3F5] dark:bg-black/55 p-4 sm:p-5 space-y-3 max-w-2xl"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <AvatarBadge
                                  name={msg.author_name}
                                  avatarUrl={msg.author_avatar}
                                  sizeClass="w-8 h-8 text-xs"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#8a642f] dark:text-[#dfb777] truncate">
                                    {msg.author_name} · Broadcast
                                  </p>
                                  <p className="text-[11px] text-[#6f6a62] dark:text-white/50">
                                    {formatRelativeTime(msg.created_at)}
                                    {msg.is_pinned && ' · Pinned'}
                                  </p>
                                </div>
                              </div>
                              {isAdmin && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => void handleTogglePinMessage(msg)}
                                    aria-label="Pin broadcast"
                                    className="p-1.5 rounded-full text-[#8a642f] dark:text-[#dfb777] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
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
                                </div>
                              )}
                            </div>

                            <p className="text-sm leading-relaxed text-[#111111] dark:text-white/90 whitespace-pre-wrap break-words">
                              {msg.content}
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
                                        ? 'bg-[#b98b4d] text-white dark:bg-[#dfb777] dark:text-black font-semibold'
                                        : 'bg-white dark:bg-[#161616] text-[#5c564e] dark:text-white/75'
                                    }`}
                                  >
                                    <span>{item.emoji}</span>
                                    {count > 0 && <span className="tabular-nums">{count}</span>}
                                  </button>
                                );
                              })}
                            </div>
                          </article>
                        );
                      }

                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`group max-w-[85%] sm:max-w-[72%] rounded-xl px-4 py-2.5 space-y-1.5 ${
                              isMine
                                ? 'bg-[#b98b4d] text-white dark:bg-[#dfb777] dark:text-black'
                                : 'bg-[#F2F3F5] text-[#111111] dark:bg-white/[0.08] dark:text-white'
                            }`}
                          >
                            {!isMine && (
                              <p className="text-[11px] font-semibold text-[#8a642f] dark:text-[#dfb777]">
                                {msg.author_name}
                              </p>
                            )}

                            {replied && (
                              <div
                                className={`rounded-lg px-2.5 py-1.5 text-[11px] ${
                                  isMine
                                    ? 'bg-black/15 text-white/90 dark:text-black/80'
                                    : 'bg-black/[0.06] dark:bg-black/40 text-[#5c564e] dark:text-white/70'
                                }`}
                              >
                                <span className="font-semibold">{replied.author_name}: </span>
                                <span className="line-clamp-1">{replied.content}</span>
                              </div>
                            )}

                            <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                              {msg.content}
                            </p>

                            <div className="flex items-center justify-end gap-2 text-[10px] opacity-75">
                              <span>{formatRelativeTime(msg.created_at)}</span>
                              {isMine && <CheckCheck className="w-3 h-3" />}
                            </div>
                          </div>

                          <div className="mt-1 flex items-center gap-2 px-1">
                            <button
                              type="button"
                              onClick={() => setReplyTarget(msg)}
                              className="inline-flex items-center gap-1 text-[11px] text-[#6f6a62] dark:text-white/50 hover:text-[#111111] dark:hover:text-white cursor-pointer"
                            >
                              <Reply className="w-3 h-3" />
                              <span>Reply</span>
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => void handleTogglePinMessage(msg)}
                                className="text-[11px] text-[#6f6a62] dark:text-white/50 hover:text-[#8a642f] dark:hover:text-[#dfb777] cursor-pointer"
                              >
                                {msg.is_pinned ? 'Unpin' : 'Pin'}
                              </button>
                            )}
                            {(isMine || isAdmin) && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteMessage(msg.id)}
                                className="text-[11px] text-[#9b3d35] dark:text-[#f0c1b9] hover:underline cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Reply Quote Bar */}
                {replyTarget && (
                  <div className="px-4 sm:px-6 py-2 bg-[#F2F3F5] dark:bg-black/55 flex items-center justify-between gap-3">
                    <div className="min-w-0 text-xs">
                      <span className="font-semibold text-[#8a642f] dark:text-[#dfb777]">
                        Replying to {replyTarget.author_name}:{' '}
                      </span>
                      <span className="text-[#5c564e] dark:text-white/65 truncate">
                        {replyTarget.content}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTarget(null)}
                      aria-label="Cancel reply"
                      className="p-1 rounded-full hover:bg-black/[0.06] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Composer */}
                {activeRoom.kind === 'channel' && !isAdmin ? (
                  <div className="px-4 sm:px-6 py-3.5 bg-black/[0.02] dark:bg-white/[0.03] text-center text-xs text-[#6f6a62] dark:text-white/55">
                    Only M.L. and administrators can post broadcasts in this channel. Use reactions
                    above to respond.
                  </div>
                ) : (
                  <form
                    onSubmit={handleSendMessage}
                    className="px-4 sm:px-6 py-3.5 bg-black/[0.02] dark:bg-white/[0.03] flex items-center gap-2.5"
                  >
                    <input
                      type="text"
                      maxLength={1500}
                      value={messageDraft}
                      onChange={(e) => handleTypingChange(e.target.value)}
                      placeholder={
                        activeRoom.kind === 'channel'
                          ? 'Write an official channel broadcast…'
                          : 'Message…'
                      }
                      className="flex-1 min-w-0 rounded-full px-4 py-2.5 text-sm bg-[#F2F3F5] dark:bg-white/[0.08] text-[#111111] dark:text-white placeholder:text-[#6f6a62] dark:placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-[#b98b4d]/40 dark:focus:ring-[#dfb777]/40"
                    />
                    <button
                      type="submit"
                      disabled={sendingMessage || !messageDraft.trim()}
                      aria-label="Send message"
                      className="w-10 h-10 rounded-full inline-flex items-center justify-center bg-[#b98b4d] text-white hover:bg-[#a67a3e] dark:bg-[#dfb777] dark:text-black dark:hover:bg-[#e7c793] transition-all shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-center text-sm text-[#6f6a62] dark:text-white/55">
                Select a conversation or channel to begin.
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
