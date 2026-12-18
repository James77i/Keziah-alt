import { supabase } from './supabase';

export type FaqCategory = 'all' | 'reading' | 'account' | 'community' | 'appearance';

export interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'all'>;
  question: string;
  answer: string;
}

export const FAQ_CATEGORIES: Array<{ id: FaqCategory; label: string }> = [
  { id: 'all', label: 'All Topics' },
  { id: 'reading', label: 'Books & Reading Room' },
  { id: 'account', label: 'Accounts & Security' },
  { id: 'community', label: 'Community & Chat' },
  { id: 'appearance', label: 'Settings & Palettes' }
];

export const SUPPORT_FAQS: FaqItem[] = [
  {
    id: 'faq-locked-chapters',
    category: 'reading',
    question: 'Why are book chapters and the full Reading Room locked for guests?',
    answer:
      'Luminous Ink keeps book covers, titles, and short teasers public so visitors can browse freely. Full chapters, full poetry collections, and photography albums unlock as soon as you sign in with a free Reader Account, protecting each work and syncing your bookmarks across devices.'
  },
  {
    id: 'faq-save-bookmarks',
    category: 'reading',
    question: 'How do I save a book to my shelf or bookmark a passage?',
    answer:
      'Open any book page and select Save to Shelf to add it to your Want to Read list. Inside the Reading Room, tap the Bookmark icon in the top reader bar to save your exact paragraph and add an optional private note—everything appears in your User Dashboard.'
  },
  {
    id: 'faq-reading-controls',
    category: 'reading',
    question: 'Can I customize font size, reading layout, and page theme while reading?',
    answer:
      'Yes. Tap the Aa display button in the Reading Room header to switch between Vertical Scroll and Horizontal Page Turns, adjust typography scale from 15px to 24px, or pick Black, Paper, or Sepia paper. You can also set your preferred defaults permanently on the Settings page.'
  },
  {
    id: 'faq-upcoming-books',
    category: 'reading',
    question: 'When will upcoming titles like Deadly Alliance be released?',
    answer:
      'Upcoming titles are actively in progress by M.L. You can save them to your shelf from The Library and follow Announcements inside Community Channels to receive immediate updates when new chapters go live.'
  },
  {
    id: 'faq-account-recovery',
    category: 'account',
    question: 'What should I do if I forgot my password or did not receive a confirmation email?',
    answer:
      'On the Reader Account page, enter your email address and click Forgot your password? to request a recovery link. For new registrations, please also check your spam or promotions folder; if your link expired, submit a Customer Service ticket below and we will help you verify access.'
  },
  {
    id: 'faq-profile-picture',
    category: 'account',
    question: 'How do I add or change my profile picture and display name?',
    answer:
      'Visit your User Dashboard while signed in. Tap your profile avatar or the Add Photo / Change Photo button to upload an image directly from your device or save a secure HTTPS image link. Tap the pencil icon beside your name to update how other readers see you.'
  },
  {
    id: 'faq-community-ticks',
    category: 'community',
    question: 'What do the single tick, double tick, and blue double tick mean in chats?',
    answer:
      'Just like WhatsApp and Telegram: a clock means sending, a single tick means saved and sent, two grey ticks mean delivered to the recipient, and two blue ticks confirm the recipient has opened and read your message.'
  },
  {
    id: 'faq-community-channels',
    category: 'community',
    question: 'What is the difference between Feed, Chats & DMs, and Author Channels?',
    answer:
      'Feed lets readers post reflections, react, comment, and vote in polls. Chats & DMs provides real-time direct conversations and group chats with reply, edit, pin, forward, typing indicators, and unread bubbles. Author Channels delivers official announcements and chapter alerts from M.L.'
  },
  {
    id: 'faq-custom-palette',
    category: 'appearance',
    question: 'How do I choose a custom color palette for the entire website?',
    answer:
      'Sign in to your Reader Account, open your User Dashboard, and click Account Settings inside your profile card. From there you can switch between curated literary palettes (such as Luminous Gold, Midnight Sapphire, Crimson Velvet, Emerald Botanical, or Amethyst Dusk) or enter Custom Palette mode to choose your own accent and background colors for both Dark and Light themes.'
  },
  {
    id: 'faq-contact-support',
    category: 'account',
    question: 'How fast does Customer Service respond to submitted requests?',
    answer:
      'Most reader inquiries, bug reports, and account requests receive a response directly in your My Support Requests thread within 24 hours. Urgent issues are prioritized first.'
  }
];

export type SupportCategory =
  | 'Account & Sign-In'
  | 'Books & Reading Room'
  | 'Community & Messaging'
  | 'Technical Issue / Bug'
  | 'General Inquiry';

export type SupportPriority = 'standard' | 'urgent';
export type SupportStatus = 'open' | 'in_progress' | 'resolved';

export const SUPPORT_CATEGORIES: SupportCategory[] = [
  'Account & Sign-In',
  'Books & Reading Room',
  'Community & Messaging',
  'Technical Issue / Bug',
  'General Inquiry'
];

export interface SupportTicket {
  id: string;
  ticket_code: string;
  user_id: string | null;
  requester_name: string;
  requester_email: string;
  category: SupportCategory;
  priority: SupportPriority;
  subject: string;
  message: string;
  status: SupportStatus;
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
  updated_at: string;
  storageSource?: 'supabase' | 'local';
}

const LOCAL_TICKETS_KEY = 'luminous-support-tickets-v1';

export function sanitizeSupportInput(raw: string, maxLength: number): string {
  return raw
    .split('')
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code === 10 || code >= 32;
    })
    .join('')
    .replace(/\r/g, '')
    .trim()
    .slice(0, maxLength);
}

function generateTicketCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `LI-${num}`;
}

export function loadLocalTickets(): SupportTicket[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_TICKETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SupportTicket[]) : [];
  } catch {
    return [];
  }
}

function saveLocalTickets(tickets: SupportTicket[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_TICKETS_KEY, JSON.stringify(tickets.slice(0, 60)));
  } catch {
    // ignore storage errors
  }
}

export async function submitSupportTicket(input: {
  userId: string | null;
  requesterName: string;
  requesterEmail: string;
  category: SupportCategory;
  priority: SupportPriority;
  subject: string;
  message: string;
}): Promise<{ ticket: SupportTicket; syncedToServer: boolean }> {
  const now = new Date().toISOString();
  const ticketCode = generateTicketCode();
  const cleanName = sanitizeSupportInput(input.requesterName, 80) || 'Reader';
  const cleanEmail = sanitizeSupportInput(input.requesterEmail, 254).toLowerCase();
  const cleanSubject = sanitizeSupportInput(input.subject, 140);
  const cleanMessage = sanitizeSupportInput(input.message, 2500);

  const localFallback: SupportTicket = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ticket_code: ticketCode,
    user_id: input.userId,
    requester_name: cleanName,
    requester_email: cleanEmail,
    category: input.category,
    priority: input.priority,
    subject: cleanSubject,
    message: cleanMessage,
    status: 'open',
    admin_reply: null,
    replied_at: null,
    created_at: now,
    updated_at: now,
    storageSource: 'local'
  };

  try {
    const { data, error } = await supabase
      .from('support_tickets')
      .insert({
        ticket_code: ticketCode,
        user_id: input.userId,
        requester_name: cleanName,
        requester_email: cleanEmail,
        category: input.category,
        priority: input.priority,
        subject: cleanSubject,
        message: cleanMessage,
        status: 'open'
      })
      .select()
      .maybeSingle();

    if (!error && data) {
      const serverTicket: SupportTicket = {
        ...(data as SupportTicket),
        storageSource: 'supabase'
      };
      const existing = loadLocalTickets();
      saveLocalTickets([serverTicket, ...existing.filter((t) => t.id !== serverTicket.id)]);
      return { ticket: serverTicket, syncedToServer: true };
    }
  } catch {
    // Table not created yet; fall back cleanly to local ticket archive
  }

  const existing = loadLocalTickets();
  saveLocalTickets([localFallback, ...existing]);
  return { ticket: localFallback, syncedToServer: false };
}

export async function fetchMySupportTickets(
  userId: string | null
): Promise<{ tickets: SupportTicket[]; remoteAvailable: boolean }> {
  if (!userId) {
    return { tickets: [], remoteAvailable: false };
  }
  const local = loadLocalTickets().filter((t) => !t.user_id || t.user_id === userId);

  try {
    const { data, error } = await supabase
      .from('support_tickets')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error || !data) {
      return { tickets: local, remoteAvailable: false };
    }

    const remoteTickets = (data as SupportTicket[]).map((t) => ({
      ...t,
      storageSource: 'supabase' as const
    }));
    const remoteCodes = new Set(remoteTickets.map((t) => t.ticket_code));
    const merged = [
      ...remoteTickets,
      ...local.filter((t) => !remoteCodes.has(t.ticket_code))
    ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return { tickets: merged, remoteAvailable: true };
  } catch {
    return { tickets: local, remoteAvailable: false };
  }
}

export async function fetchAllSupportTicketsAdmin(): Promise<{
  tickets: SupportTicket[];
  needsSqlSetup: boolean;
}> {
  const local = loadLocalTickets();
  try {
    const { data, error } = await supabase
      .from('support_tickets')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      return { tickets: local, needsSqlSetup: true };
    }

    const remoteTickets = ((data as SupportTicket[]) || []).map((t) => ({
      ...t,
      storageSource: 'supabase' as const
    }));
    const remoteCodes = new Set(remoteTickets.map((t) => t.ticket_code));
    const merged = [
      ...remoteTickets,
      ...local.filter((t) => !remoteCodes.has(t.ticket_code))
    ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return { tickets: merged, needsSqlSetup: false };
  } catch {
    return { tickets: local, needsSqlSetup: true };
  }
}

export async function updateSupportTicketAdmin(
  ticket: SupportTicket,
  updates: { status?: SupportStatus; admin_reply?: string | null }
): Promise<{ updated: SupportTicket; error: string | null }> {
  const now = new Date().toISOString();
  const cleanReply =
    updates.admin_reply !== undefined
      ? updates.admin_reply
        ? sanitizeSupportInput(updates.admin_reply, 2500)
        : null
      : ticket.admin_reply;
  const nextStatus = updates.status ?? ticket.status;
  const repliedAt = updates.admin_reply ? now : ticket.replied_at;

  const nextLocal: SupportTicket = {
    ...ticket,
    status: nextStatus,
    admin_reply: cleanReply,
    replied_at: repliedAt,
    updated_at: now
  };

  if (ticket.storageSource === 'supabase') {
    const { data, error } = await supabase
      .from('support_tickets')
      .update({
        status: nextStatus,
        admin_reply: cleanReply,
        replied_at: repliedAt,
        updated_at: now
      })
      .eq('id', ticket.id)
      .select()
      .maybeSingle();

    if (error) {
      return { updated: ticket, error: error.message };
    }
    if (data) {
      const serverUpdated: SupportTicket = {
        ...(data as SupportTicket),
        storageSource: 'supabase'
      };
      const localList = loadLocalTickets();
      saveLocalTickets(
        localList.map((item) => (item.id === ticket.id ? serverUpdated : item))
      );
      return { updated: serverUpdated, error: null };
    }
  }

  const localList = loadLocalTickets();
  const exists = localList.some((item) => item.id === ticket.id);
  saveLocalTickets(
    exists
      ? localList.map((item) => (item.id === ticket.id ? nextLocal : item))
      : [nextLocal, ...localList]
  );
  return { updated: nextLocal, error: null };
}

export async function markMyTicketResolved(ticket: SupportTicket): Promise<SupportTicket> {
  const { updated } = await updateSupportTicketAdmin(ticket, { status: 'resolved' });
  return updated;
}

export const SUPPORT_SQL_SETUP = `create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_code text not null,
  user_id uuid references auth.users(id) on delete set null,
  requester_name text not null,
  requester_email text not null,
  category text not null,
  priority text not null default 'standard',
  subject text not null,
  message text not null,
  status text not null default 'open',
  admin_reply text,
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

revoke all on table public.support_tickets from anon;
grant select, insert, update on table public.support_tickets to authenticated;

alter table public.support_tickets enable row level security;

drop policy if exists "support_tickets_insert_policy" on public.support_tickets;
create policy "support_tickets_insert_policy" on public.support_tickets
  for insert to authenticated
  with check (
    user_id = auth.uid()
  );

drop policy if exists "support_tickets_select_policy" on public.support_tickets;
create policy "support_tickets_select_policy" on public.support_tickets
  for select to authenticated
  using (user_id = auth.uid() or public.is_luminous_admin());

drop policy if exists "support_tickets_update_policy" on public.support_tickets;
create policy "support_tickets_update_policy" on public.support_tickets
  for update to authenticated
  using (user_id = auth.uid() or public.is_luminous_admin())
  with check (user_id = auth.uid() or public.is_luminous_admin());`;
