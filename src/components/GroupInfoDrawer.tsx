import { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Copy,
  Crown,
  Link2,
  Lock,
  LogOut,
  RefreshCw,
  Shield,
  UserMinus,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import {
  buildGroupInviteUrl,
  sanitizeCommunityAvatar,
  type CommunityReader,
  type CommunityRoom,
  type CommunityRoomMember
} from '../lib/community';

interface GroupInfoDrawerProps {
  room: CommunityRoom;
  currentUserId: string;
  currentUserName: string;
  currentUserAvatar: string | null;
  members: CommunityRoomMember[];
  readers: CommunityReader[];
  onlineUserIds: string[];
  onClose: () => void;
  onUpdateInfo: (updates: {
    name: string;
    description: string;
    is_private: boolean;
    only_admins_send: boolean;
  }) => Promise<void>;
  onAddMembers: (userIds: string[]) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
  onToggleMemberRole: (userId: string, nextRole: 'member' | 'admin') => Promise<void>;
  onRotateInvite: () => Promise<void>;
  onToggleMute: () => Promise<void>;
  onLeaveGroup: () => Promise<void>;
  onOpenSecurity: () => void;
}

export function GroupInfoDrawer({
  room,
  currentUserId,
  currentUserName,
  currentUserAvatar,
  members,
  readers,
  onlineUserIds,
  onClose,
  onUpdateInfo,
  onAddMembers,
  onRemoveMember,
  onToggleMemberRole,
  onRotateInvite,
  onToggleMute,
  onLeaveGroup,
  onOpenSecurity
}: GroupInfoDrawerProps) {
  const myMember = members.find((m) => m.user_id === currentUserId);
  const amGroupAdmin =
    myMember?.role === 'admin' ||
    myMember?.role === 'moderator' ||
    room.created_by === currentUserId;

  const [editingInfo, setEditingInfo] = useState(false);
  const [nameDraft, setNameDraft] = useState(room.name);
  const [descDraft, setDescDraft] = useState(room.description);
  const [savingInfo, setSavingInfo] = useState(false);

  const [showAddPicker, setShowAddPicker] = useState(false);
  const [selectedToAdd, setSelectedToAdd] = useState<string[]>([]);
  const [addingBusy, setAddingBusy] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [rotatingInvite, setRotatingInvite] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const inviteUrl = room.invite_code ? buildGroupInviteUrl(room.invite_code) : '';

  const nonMemberReaders = useMemo(() => {
    const memberSet = new Set(members.map((m) => m.user_id));
    return readers.filter((r) => !memberSet.has(r.id));
  }, [members, readers]);

  const sortedMembers = useMemo(() => {
    return members.slice().sort((a, b) => {
      const aAdmin = a.role === 'admin' || a.role === 'moderator' ? 0 : 1;
      const bAdmin = b.role === 'admin' || b.role === 'moderator' ? 0 : 1;
      if (aAdmin !== bAdmin) return aAdmin - bAdmin;
      if (a.user_id === currentUserId) return -1;
      if (b.user_id === currentUserId) return 1;
      return a.joined_at.localeCompare(b.joined_at);
    });
  }, [currentUserId, members]);

  function resolveMemberMeta(userId: string) {
    if (userId === currentUserId) {
      return { name: `${currentUserName} (You)`, avatar: currentUserAvatar, hasKey: true };
    }
    const found = readers.find((r) => r.id === userId);
    return {
      name: found?.display_name || 'Reader',
      avatar: found?.avatar_url || null,
      hasKey: Boolean(found?.public_key_jwk)
    };
  }

  async function handleSaveInfo(e: React.FormEvent) {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    setSavingInfo(true);
    await onUpdateInfo({
      name: nameDraft.trim(),
      description: descDraft.trim(),
      is_private: Boolean(room.is_private),
      only_admins_send: Boolean(room.only_admins_send)
    });
    setSavingInfo(false);
    setEditingInfo(false);
  }

  async function handleAddSelected() {
    if (selectedToAdd.length === 0) return;
    setAddingBusy(true);
    await onAddMembers(selectedToAdd);
    setSelectedToAdd([]);
    setShowAddPicker(false);
    setAddingBusy(false);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Group info and members"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-white dark:bg-[#141414] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-black/[0.025] dark:bg-white/[0.03] flex items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
            Group Info
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close group info"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Identity Card */}
          <div className="text-center space-y-2.5">
            <div className="w-20 h-20 rounded-full mx-auto bg-li-accent/18 text-li-accent-strong flex items-center justify-center">
              <Users className="w-8 h-8" />
            </div>

            {editingInfo && amGroupAdmin ? (
              <form onSubmit={handleSaveInfo} className="space-y-2.5 text-left">
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm bg-black/[0.045] dark:bg-white/[0.08] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                />
                <textarea
                  rows={2}
                  maxLength={200}
                  value={descDraft}
                  onChange={(e) => setDescDraft(e.target.value)}
                  placeholder="Group description…"
                  className="w-full rounded-lg px-3 py-2 text-xs bg-black/[0.045] dark:bg-white/[0.08] text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-li-accent/40 resize-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingInfo(false)}
                    className="rounded-full px-3 py-1.5 text-xs text-[#6f6a62] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingInfo}
                    className="rounded-full px-4 py-1.5 text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer"
                  >
                    {savingInfo ? 'Saving…' : 'Save'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h3 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                  {room.name}
                </h3>
                <p className="text-xs text-[#6f6a62] dark:text-white/60">
                  {room.is_private ? 'Invite-only group' : 'Public group'} ·{' '}
                  <span className="tabular-nums">{members.length} members</span>
                </p>
                {room.description && (
                  <p className="text-xs leading-relaxed text-[#44403c] dark:text-white/75 max-w-xs mx-auto">
                    {room.description}
                  </p>
                )}
                {amGroupAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(room.name);
                      setDescDraft(room.description);
                      setEditingInfo(true);
                    }}
                    className="rounded-full px-3.5 py-1.5 text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-white cursor-pointer"
                  >
                    Edit Group Info
                  </button>
                )}
              </>
            )}
          </div>

          {/* Quick Actions Row */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setShowAddPicker((prev) => !prev)}
              className="rounded-xl bg-black/[0.035] dark:bg-white/[0.05] py-3 px-2 flex flex-col items-center gap-1.5 text-[11px] font-medium text-[#111111] dark:text-white hover:bg-li-accent/14 cursor-pointer transition-colors"
            >
              <UserPlus className="w-4 h-4 text-li-accent-strong" />
              <span>Add</span>
            </button>

            <button
              type="button"
              onClick={() => void onToggleMute()}
              className="rounded-xl bg-black/[0.035] dark:bg-white/[0.05] py-3 px-2 flex flex-col items-center gap-1.5 text-[11px] font-medium text-[#111111] dark:text-white hover:bg-li-accent/14 cursor-pointer transition-colors"
            >
              {myMember?.muted ? (
                <BellOff className="w-4 h-4 text-li-accent-strong" />
              ) : (
                <Bell className="w-4 h-4 text-li-accent-strong" />
              )}
              <span>{myMember?.muted ? 'Unmute' : 'Mute'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSecurity}
              className="rounded-xl bg-black/[0.035] dark:bg-white/[0.05] py-3 px-2 flex flex-col items-center gap-1.5 text-[11px] font-medium text-[#111111] dark:text-white hover:bg-li-accent/14 cursor-pointer transition-colors"
            >
              <Lock className="w-4 h-4 text-li-accent-strong" />
              <span>Encryption</span>
            </button>
          </div>

          {/* Invite Link (WhatsApp-style) */}
          {inviteUrl && (
            <div className="rounded-xl bg-black/[0.035] dark:bg-white/[0.05] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-white">
                  <Link2 className="w-3.5 h-3.5 text-li-accent-strong" />
                  <span>Invite via Link</span>
                </span>
                {amGroupAdmin && (
                  <button
                    type="button"
                    disabled={rotatingInvite}
                    onClick={async () => {
                      setRotatingInvite(true);
                      await onRotateInvite();
                      setRotatingInvite(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6f6a62] dark:text-white/60 hover:text-li-accent-strong cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${rotatingInvite ? 'animate-spin' : ''}`} />
                    <span>Reset link</span>
                  </button>
                )}
              </div>
              <p className="rounded-lg bg-white dark:bg-[#1b1b1b] px-3 py-2 text-[11px] font-mono text-[#44403c] dark:text-white/80 truncate">
                {inviteUrl}
              </p>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(inviteUrl);
                  setInviteCopied(true);
                  window.setTimeout(() => setInviteCopied(false), 1800);
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full py-2 text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer"
              >
                {inviteCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{inviteCopied ? 'Invite Link Copied!' : 'Copy Invite Link'}</span>
              </button>
            </div>
          )}

          {/* Group Settings (Admins) */}
          {amGroupAdmin && (
            <div className="rounded-xl bg-black/[0.035] dark:bg-white/[0.05] p-4 space-y-3">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-white">
                <Shield className="w-3.5 h-3.5 text-li-accent-strong" />
                <span>Group Permissions</span>
              </p>

              <button
                type="button"
                onClick={() =>
                  void onUpdateInfo({
                    name: room.name,
                    description: room.description,
                    is_private: !room.is_private,
                    only_admins_send: Boolean(room.only_admins_send)
                  })
                }
                className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div>
                  <p className="text-xs font-medium text-[#111111] dark:text-white">
                    Invite-only group
                  </p>
                  <p className="text-[11px] text-[#6f6a62] dark:text-white/55">
                    Only people with the link or added by members can join
                  </p>
                </div>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 inline-flex items-center shrink-0 transition-colors ${
                    room.is_private ? 'bg-li-accent justify-end' : 'bg-black/20 dark:bg-white/20 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void onUpdateInfo({
                    name: room.name,
                    description: room.description,
                    is_private: Boolean(room.is_private),
                    only_admins_send: !room.only_admins_send
                  })
                }
                className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div>
                  <p className="text-xs font-medium text-[#111111] dark:text-white">
                    Only admins can send messages
                  </p>
                  <p className="text-[11px] text-[#6f6a62] dark:text-white/55">
                    Restrict chat to group admins like a WhatsApp announcement group
                  </p>
                </div>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 inline-flex items-center shrink-0 transition-colors ${
                    room.only_admins_send ? 'bg-li-accent justify-end' : 'bg-black/20 dark:bg-white/20 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                </span>
              </button>
            </div>
          )}

          {/* Add Members Picker */}
          {showAddPicker && (
            <div className="rounded-xl bg-li-accent/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#111111] dark:text-white">
                  Add Members
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddPicker(false)}
                  className="text-xs text-[#6f6a62] cursor-pointer"
                >
                  Close
                </button>
              </div>
              {nonMemberReaders.length === 0 ? (
                <p className="text-xs text-[#6f6a62] dark:text-white/60">
                  Every registered reader is already in this group. Share the invite link to bring in new readers.
                </p>
              ) : (
                <>
                  <div className="max-h-48 overflow-y-auto space-y-1.5">
                    {nonMemberReaders.map((r) => {
                      const checked = selectedToAdd.includes(r.id);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() =>
                            setSelectedToAdd((prev) =>
                              prev.includes(r.id) ? prev.filter((id) => id !== r.id) : [...prev, r.id]
                            )
                          }
                          className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs cursor-pointer ${
                            checked
                              ? 'bg-li-accent text-li-accent-fg font-semibold'
                              : 'bg-white dark:bg-[#1a1a1a] text-[#111111] dark:text-white'
                          }`}
                        >
                          <span className="truncate">{r.display_name}</span>
                          {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={addingBusy || selectedToAdd.length === 0}
                    onClick={() => void handleAddSelected()}
                    className="w-full rounded-full py-2 text-xs font-semibold bg-li-accent text-li-accent-fg cursor-pointer disabled:opacity-50"
                  >
                    {addingBusy
                      ? 'Adding…'
                      : `Add ${selectedToAdd.length || ''} Selected Member${selectedToAdd.length === 1 ? '' : 's'}`}
                  </button>
                </>
              )}
            </div>
          )}

          {/* Member List */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-[#6f6a62] dark:text-white/60 uppercase tracking-wider">
              {members.length} Participants
            </h4>
            <div className="space-y-1.5">
              {sortedMembers.map((member) => {
                const meta = resolveMemberMeta(member.user_id);
                const safeAvatar = sanitizeCommunityAvatar(meta.avatar);
                const isMemberAdmin =
                  member.role === 'admin' || member.role === 'moderator';
                const isOnline = onlineUserIds.includes(member.user_id);
                const isSelf = member.user_id === currentUserId;
                const busy = busyUserId === member.user_id;

                return (
                  <div
                    key={member.user_id}
                    className="rounded-xl bg-black/[0.03] dark:bg-white/[0.045] px-3 py-2.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="relative shrink-0">
                        {safeAvatar ? (
                          <img
                            src={safeAvatar}
                            alt={meta.name}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover"
                          />
                        ) : (
                          <span className="w-9 h-9 rounded-full bg-li-accent text-li-accent-fg text-xs font-bold inline-flex items-center justify-center">
                            {meta.name.charAt(0).toUpperCase()}
                          </span>
                        )}
                        {isOnline && (
                          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22c55e] ring-2 ring-white dark:ring-[#141414]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#111111] dark:text-white truncate">
                          {meta.name}
                        </p>
                        <p className="text-[10px] text-[#6f6a62] dark:text-white/55 flex items-center gap-1.5">
                          {isMemberAdmin && (
                            <span className="inline-flex items-center gap-0.5 text-li-accent-strong font-medium">
                              <Crown className="w-2.5 h-2.5" />
                              Group admin
                            </span>
                          )}
                          {!isMemberAdmin && <span>{isOnline ? 'Online' : 'Member'}</span>}
                        </p>
                      </div>
                    </div>

                    {amGroupAdmin && !isSelf && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusyUserId(member.user_id);
                            await onToggleMemberRole(
                              member.user_id,
                              isMemberAdmin ? 'member' : 'admin'
                            );
                            setBusyUserId(null);
                          }}
                          title={isMemberAdmin ? 'Dismiss as admin' : 'Make group admin'}
                          className="rounded-full px-2.5 py-1 text-[10px] font-medium bg-black/[0.06] dark:bg-white/[0.09] text-[#111111] dark:text-white hover:bg-li-accent hover:text-li-accent-fg cursor-pointer"
                        >
                          {isMemberAdmin ? 'Dismiss' : 'Admin'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusyUserId(member.user_id);
                            await onRemoveMember(member.user_id);
                            setBusyUserId(null);
                          }}
                          aria-label={`Remove ${meta.name}`}
                          className="p-1.5 rounded-full text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/10 cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer: Leave Group */}
        {myMember && (
          <div className="p-4 bg-black/[0.025] dark:bg-white/[0.03]">
            <button
              type="button"
              onClick={() => void onLeaveGroup()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold bg-red-500/10 text-[#9b3d35] dark:text-[#f0c1b9] hover:bg-red-500/18 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Leave Group</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
