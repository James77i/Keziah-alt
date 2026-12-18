import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  HelpCircle,
  LifeBuoy,
  Lock,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  SlidersHorizontal,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SelectMenu } from '../components/SelectMenu';
import {
  FAQ_CATEGORIES,
  SUPPORT_CATEGORIES,
  SUPPORT_FAQS,
  fetchMySupportTickets,
  markMyTicketResolved,
  submitSupportTicket,
  type FaqCategory,
  type SupportCategory,
  type SupportPriority,
  type SupportTicket
} from '../lib/support';

export function SupportPage() {
  const { user, displayName, loading: authLoading } = useAuth();

  // FAQ state
  const [faqCategory, setFaqCategory] = useState<FaqCategory>('all');
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaqIds, setOpenFaqIds] = useState<Set<string>>(() => new Set([SUPPORT_FAQS[0].id]));

  // Customer service form state
  const [category, setCategory] = useState<SupportCategory>('Account & Sign-In');
  const [priority, setPriority] = useState<SupportPriority>('standard');
  const [requesterName, setRequesterName] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitNotice, setSubmitNotice] = useState<{ text: string; isError: boolean } | null>(null);

  // User tickets state
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);

  const effectiveName = requesterName || (user ? displayName : '');
  const effectiveEmail = requesterEmail || user?.email || '';

  const userId = user?.id ?? null;

  const loadTickets = useCallback(async () => {
    if (!userId) {
      setTickets([]);
      setLoadingTickets(false);
      return;
    }
    setLoadingTickets(true);
    const { tickets: list } = await fetchMySupportTickets(userId);
    setTickets(list);
    setLoadingTickets(false);
  }, [userId]);

  useEffect(() => {
    const run = async () => {
      await loadTickets();
    };
    void run();
  }, [loadTickets]);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    return SUPPORT_FAQS.filter((item) => {
      if (faqCategory !== 'all' && item.category !== faqCategory) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q)
      );
    });
  }, [faqCategory, faqQuery]);

  function toggleFaq(id: string) {
    setOpenFaqIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleExpandCollapseAll() {
    const allOpen =
      filteredFaqs.length > 0 && filteredFaqs.every((item) => openFaqIds.has(item.id));
    if (allOpen) {
      setOpenFaqIds(new Set());
    } else {
      setOpenFaqIds(new Set(filteredFaqs.map((item) => item.id)));
    }
  }

  async function handleSubmitTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!user?.id) {
      setSubmitNotice({
        text: 'Please sign in with a registered Reader Account to submit a support request.',
        isError: true
      });
      return;
    }

    const cleanEmail = effectiveEmail.trim();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setSubmitNotice({
        text: 'Please provide a valid contact email address so we can respond.',
        isError: true
      });
      return;
    }
    if (cleanSubject.length < 4) {
      setSubmitNotice({
        text: 'Please enter a brief subject (at least 4 characters).',
        isError: true
      });
      return;
    }
    if (cleanMessage.length < 10) {
      setSubmitNotice({
        text: 'Please describe how we can help (at least 10 characters).',
        isError: true
      });
      return;
    }

    setSubmitting(true);
    setSubmitNotice(null);

    const { ticket, syncedToServer } = await submitSupportTicket({
      userId: user.id,
      requesterName: effectiveName || 'Reader',
      requesterEmail: cleanEmail,
      category,
      priority,
      subject: cleanSubject,
      message: cleanMessage
    });

    setTickets((prev) => [ticket, ...prev]);
    setSubject('');
    setMessage('');
    setPriority('standard');
    setSubmitting(false);
    setSubmitNotice({
      text: syncedToServer
        ? `Request ${ticket.ticket_code} sent to Customer Service. Expect a response in your ticket tracker below.`
        : `Request ${ticket.ticket_code} logged to your support tracker.`,
      isError: false
    });
  }

  async function handleResolveTicket(ticket: SupportTicket) {
    const updated = await markMyTicketResolved(ticket);
    setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  }

  if (authLoading) {
    return (
      <div className="max-w-[780px] mx-auto px-5 sm:px-8 py-14">
        <div className="rounded-xl bg-li-surface p-10 text-center shadow-xs">
          <p className="font-serif text-xl italic text-[#6E675F] dark:text-white/60">
            Verifying your reader account…
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-[780px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="animate-enter rounded-xl bg-li-surface p-8 sm:p-12 text-center shadow-xs space-y-6">
          <span className="w-14 h-14 mx-auto rounded-full bg-li-accent/15 text-li-accent-strong inline-flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </span>

          <div className="space-y-3 max-w-lg mx-auto">
            <p className="text-xs font-medium tracking-[0.22em] uppercase text-li-accent-strong">
              Reader Account Required
            </p>
            <h1 className="font-serif text-3xl sm:text-5xl font-medium text-[#111111] dark:text-white">
              Members-Only Help &amp; FAQs
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-[#5c564e] dark:text-white/65">
              Our Help guide, Frequently Asked Questions, and Customer Service Desk are available
              exclusively to registered Reader Accounts.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/account?redirect=%2Fsupport"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-full px-6 py-3 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all active:scale-95"
            >
              Sign In to Open Help &amp; FAQs
            </Link>
            <Link
              to="/account?mode=signup&redirect=%2Fsupport"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-full px-6 py-3 text-xs font-semibold bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-[#111111] dark:text-white transition-all"
            >
              Create Free Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 space-y-6">
      {/* Header */}
      <header className="animate-enter text-center max-w-2xl mx-auto">
        <p className="text-xs font-medium tracking-[0.22em] uppercase text-li-accent-strong">
          Reader Guidance &amp; Care
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white">
          Help, FAQs &amp; Customer Service
        </h1>
        <p className="mt-3 font-serif italic text-xl text-[#6E675F] dark:text-white/60">
          Answers to common questions and direct reader assistance whenever you need a hand.
        </p>
      </header>

      {/* Quick Self-Service Cards */}
      <section
        aria-label="Quick help shortcuts"
        className="animate-enter-1 grid grid-cols-1 md:grid-cols-3 gap-3"
      >
        <Link
          to="/account"
          className="group rounded-xl bg-li-surface p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all flex items-start gap-3.5"
        >
          <span className="w-10 h-10 rounded-lg bg-li-accent/15 text-li-accent-strong inline-flex items-center justify-center shrink-0">
            <UserCheck className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#111111] dark:text-white group-hover:text-li-accent-strong transition-colors">
              Account &amp; Password Help
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#6f6a62] dark:text-white/60">
              Reset your password, update your profile photo, or review bookmarks.
            </p>
          </div>
        </Link>

        <Link
          to="/account?tab=settings"
          className="group rounded-xl bg-li-surface p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all flex items-start gap-3.5"
        >
          <span className="w-10 h-10 rounded-lg bg-li-accent/15 text-li-accent-strong inline-flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#111111] dark:text-white group-hover:text-li-accent-strong transition-colors">
              Profile Palette &amp; Reading Setup
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#6f6a62] dark:text-white/60">
              Open Account Settings inside your profile to customize colors &amp; alerts.
            </p>
          </div>
        </Link>

        <Link
          to="/community"
          className="group rounded-xl bg-li-surface p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all flex items-start gap-3.5"
        >
          <span className="w-10 h-10 rounded-lg bg-li-accent/15 text-li-accent-strong inline-flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#111111] dark:text-white group-hover:text-li-accent-strong transition-colors">
              Community &amp; Announcements
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#6f6a62] dark:text-white/60">
              Check release announcements or message readers in real time.
            </p>
          </div>
        </Link>
      </section>

      {/* Frequently Asked Questions */}
      <section className="animate-enter-2 rounded-xl bg-li-surface p-6 sm:p-8 shadow-xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-li-accent-strong">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Frequently Asked Questions</span>
            </div>
            <h2 className="mt-1.5 font-serif text-3xl font-medium text-[#111111] dark:text-white">
              Quick Answers
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <label className="relative block sm:w-64">
              <span className="sr-only">Search FAQs</span>
              <Search className="w-4 h-4 text-[#8e887f] dark:text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Search FAQs…"
                className="w-full pl-9 pr-4 py-2 rounded-full text-xs bg-black/[0.045] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
            </label>

            <button
              type="button"
              onClick={handleExpandCollapseAll}
              className="rounded-full px-4 py-2 text-xs font-medium bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-[#111111] dark:text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              {filteredFaqs.length > 0 && filteredFaqs.every((f) => openFaqIds.has(f.id))
                ? 'Collapse All'
                : 'Expand All'}
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter FAQs by category"
          className="flex flex-wrap items-center gap-1.5"
        >
          {FAQ_CATEGORIES.map((cat) => {
            const active = faqCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFaqCategory(cat.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-li-accent text-li-accent-fg shadow-xs'
                    : 'bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-[#5c564e] dark:text-white/70'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Accordion Items */}
        {filteredFaqs.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="font-serif text-xl text-[#111111] dark:text-white">
              No FAQ matched &ldquo;{faqQuery}&rdquo;.
            </p>
            <p className="text-xs text-[#6f6a62] dark:text-white/55">
              Send us a message in the Customer Service Desk below and we will gladly assist you.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {filteredFaqs.map((item) => {
              const isOpen = openFaqIds.has(item.id);
              return (
                <div key={item.id} className="py-4 first:pt-1 last:pb-1">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleFaq(item.id)}
                    className="w-full flex items-center justify-between gap-4 text-left py-1 cursor-pointer group"
                  >
                    <span className="font-serif text-xl sm:text-2xl font-medium text-[#111111] dark:text-white group-hover:text-li-accent-strong transition-colors">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[#6f6a62] dark:text-white/55 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-li-accent-strong' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 pr-6 text-sm leading-[1.8] text-[#44403c] dark:text-white/75">
                      {item.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Customer Service Desk & Ticket Tracker */}
      <div className="animate-enter-3 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Submit Request Form */}
        <section className="lg:col-span-7 rounded-xl bg-li-surface p-6 sm:p-8 shadow-xs space-y-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-li-accent-strong">
              <LifeBuoy className="w-3.5 h-3.5" />
              <span>Customer Service Desk</span>
            </div>
            <h2 className="mt-1.5 font-serif text-3xl font-medium text-[#111111] dark:text-white">
              Submit a Support Request
            </h2>
            <p className="mt-1 text-xs text-[#6f6a62] dark:text-white/60">
              Typical response within 24 hours · Replies appear in your request tracker
            </p>
          </div>

          <form onSubmit={handleSubmitTicket} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="supportName"
                  className="block text-xs font-medium text-[#44403c] dark:text-white/75 mb-1.5"
                >
                  Your Name
                </label>
                <input
                  id="supportName"
                  type="text"
                  maxLength={80}
                  value={effectiveName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  placeholder="Reader name"
                  className="w-full rounded-lg px-3.5 py-2.5 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:opacity-50 focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                />
              </div>
              <div>
                <label
                  htmlFor="supportEmail"
                  className="block text-xs font-medium text-[#44403c] dark:text-white/75 mb-1.5"
                >
                  Contact Email
                </label>
                <input
                  id="supportEmail"
                  type="email"
                  required
                  maxLength={254}
                  value={effectiveEmail}
                  onChange={(e) => setRequesterEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg px-3.5 py-2.5 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:opacity-50 focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="supportCategory"
                  className="block text-xs font-medium text-[#44403c] dark:text-white/75 mb-1.5"
                >
                  Topic
                </label>
                <SelectMenu
                  id="supportCategory"
                  value={category}
                  onChange={(val) => setCategory(val as SupportCategory)}
                  options={SUPPORT_CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[#44403c] dark:text-white/75 mb-1.5">
                  Urgency
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.07]">
                  {(
                    [
                      { id: 'standard', label: 'Standard' },
                      { id: 'urgent', label: 'Urgent' }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPriority(opt.id)}
                      className={`py-2 rounded-md text-xs font-medium transition-all cursor-pointer ${
                        priority === opt.id
                          ? 'bg-li-accent text-li-accent-fg shadow-xs'
                          : 'text-[#5c564e] dark:text-white/70 hover:text-[#111111] dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="supportSubject"
                className="block text-xs font-medium text-[#44403c] dark:text-white/75 mb-1.5"
              >
                Subject
              </label>
              <input
                id="supportSubject"
                type="text"
                required
                maxLength={140}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your question or issue"
                className="w-full rounded-lg px-3.5 py-2.5 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:opacity-50 focus:outline-none focus:ring-2 focus:ring-li-accent/40"
              />
            </div>

            <div>
              <label
                htmlFor="supportMessage"
                className="block text-xs font-medium text-[#44403c] dark:text-white/75 mb-1.5"
              >
                How can we help?
              </label>
              <textarea
                id="supportMessage"
                rows={5}
                required
                maxLength={2500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Include any helpful details, chapter name, or device info…"
                className="w-full rounded-lg px-3.5 py-3 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:opacity-50 focus:outline-none focus:ring-2 focus:ring-li-accent/40 resize-y"
              />
            </div>

            {submitNotice && (
              <p
                role="status"
                className={`rounded-lg px-4 py-3 text-xs leading-relaxed ${
                  submitNotice.isError
                    ? 'bg-red-500/10 text-[#9b3d35] dark:text-[#f0c1b9]'
                    : 'bg-li-accent/15 text-li-accent-strong'
                }`}
              >
                {submitNotice.text}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all active:scale-95 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Sending Request…' : 'Send to Customer Service'}</span>
            </button>
          </form>
        </section>

        {/* My Support Requests Tracker */}
        <section className="lg:col-span-5 rounded-xl bg-li-surface p-6 sm:p-7 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                My Support Requests
              </h2>
              <p className="mt-0.5 text-xs text-[#6f6a62] dark:text-white/55">
                Track status &amp; customer service replies
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadTickets()}
              disabled={loadingTickets}
              aria-label="Refresh support requests"
              className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-[#111111] dark:text-white cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingTickets ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {loadingTickets && tickets.length === 0 ? (
            <p className="py-6 text-xs text-[#6f6a62] dark:text-white/55">
              Loading your requests…
            </p>
          ) : tickets.length === 0 ? (
            <div className="rounded-lg bg-black/[0.03] dark:bg-white/[0.04] p-6 text-center space-y-2">
              <Clock className="w-5 h-5 mx-auto text-li-accent-strong" />
              <p className="text-sm font-medium text-[#111111] dark:text-white">
                No requests submitted yet
              </p>
              <p className="text-xs leading-relaxed text-[#6f6a62] dark:text-white/55">
                Any message you send through the Customer Service Desk will appear here with its
                reference code and live status.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-0.5">
              {tickets.map((ticket) => {
                const statusLabel =
                  ticket.status === 'resolved'
                    ? 'Resolved'
                    : ticket.status === 'in_progress'
                      ? 'In Progress'
                      : 'Open';
                return (
                  <article
                    key={ticket.id}
                    className="rounded-lg bg-black/[0.03] dark:bg-white/[0.045] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6f6a62] dark:text-white/55">
                      <span className="font-mono tabular-nums font-medium text-li-accent-strong">
                        {ticket.ticket_code} · {ticket.category}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          ticket.status === 'resolved'
                            ? 'text-[#16a34a] dark:text-[#4ade80]'
                            : 'text-li-accent-strong'
                        }`}
                      >
                        {ticket.status === 'resolved' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        <span>{statusLabel}</span>
                      </span>
                    </div>

                    <h3 className="font-serif text-xl font-medium text-[#111111] dark:text-white leading-snug">
                      {ticket.subject}
                    </h3>

                    <p className="text-xs leading-relaxed text-[#44403c] dark:text-white/75 whitespace-pre-line">
                      {ticket.message}
                    </p>

                    {ticket.admin_reply && (
                      <div className="rounded-lg bg-li-accent/12 p-3 space-y-1">
                        <p className="text-[11px] font-semibold text-li-accent-strong">
                          Customer Service Reply
                          {ticket.replied_at
                            ? ` · ${new Date(ticket.replied_at).toLocaleDateString()}`
                            : ''}
                        </p>
                        <p className="text-xs leading-relaxed text-[#111111] dark:text-white/90 whitespace-pre-line">
                          {ticket.admin_reply}
                        </p>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-[#6f6a62] dark:text-white/50">
                      <span>
                        {new Date(ticket.created_at).toLocaleDateString()} ·{' '}
                        {ticket.priority === 'urgent' ? 'Urgent priority' : 'Standard'}
                      </span>
                      {ticket.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() => void handleResolveTicket(ticket)}
                          className="font-medium text-li-accent-strong hover:underline cursor-pointer"
                        >
                          Mark resolved
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
