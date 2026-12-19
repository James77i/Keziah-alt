import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  Send,
  Sparkles,
  Star
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SelectMenu } from '../components/SelectMenu';
import {
  FEEDBACK_AREAS,
  FEEDBACK_DEVICES,
  FEEDBACK_PRIORITIES,
  FEEDBACK_RECOMMENDS,
  FEEDBACK_TYPES,
  RATING_LABELS,
  detectDefaultDevice,
  fetchMyFeedback,
  submitAppFeedback,
  type AppFeedbackEntry,
  type FeedbackAreaOption,
  type FeedbackDeviceOption,
  type FeedbackPriorityOption,
  type FeedbackRecommendOption,
  type FeedbackTypeOption
} from '../lib/feedback';

export function FeedbackPage() {
  const { user, displayName } = useAuth();

  const [rating, setRating] = useState<number>(5);
  const [feedbackType, setFeedbackType] = useState<FeedbackTypeOption>('Overall App Experience');
  const [appArea, setAppArea] = useState<FeedbackAreaOption>('Entire App / General');
  const [improvePriority, setImprovePriority] = useState<FeedbackPriorityOption>(
    'Speed & Smoothness'
  );
  const [deviceUsed, setDeviceUsed] = useState<FeedbackDeviceOption>(detectDefaultDevice);
  const [wouldRecommend, setWouldRecommend] =
    useState<FeedbackRecommendOption>('Definitely yes');
  const [comment, setComment] = useState('');
  const [responderName, setResponderName] = useState('');
  const [responderEmail, setResponderEmail] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submittedEntry, setSubmittedEntry] = useState<AppFeedbackEntry | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [history, setHistory] = useState<AppFeedbackEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const effectiveName = responderName || (user ? displayName : '');
  const effectiveEmail = responderEmail || user?.email || '';
  const userId = user?.id ?? null;

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    const list = await fetchMyFeedback(userId);
    setHistory(list);
    setLoadingHistory(false);
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    async function initHistory() {
      const list = await fetchMyFeedback(userId);
      if (!cancelled) {
        setHistory(list);
      }
    }
    void initHistory();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedEmail = effectiveEmail.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address, or leave the email field blank.');
      return;
    }

    setSubmitting(true);
    try {
      const { entry } = await submitAppFeedback({
        userId,
        responderName: effectiveName.trim() || 'First-User Reader',
        responderEmail: trimmedEmail || undefined,
        rating,
        feedbackType,
        appArea,
        improvePriority,
        deviceUsed,
        wouldRecommend,
        comment: comment.trim()
      });

      setSubmittedEntry(entry);
      setHistory((prev) => [entry, ...prev.filter((item) => item.id !== entry.id)]);
      setComment('');
    } catch {
      setErrorMsg('Unable to send feedback right now. Please try again in a moment.');
    } finally {
      setSubmitting(false);
    }
  }

  const activeRatingLabel =
    RATING_LABELS.find((item) => item.value === rating)?.label || 'Great';

  return (
    <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 space-y-6">
      {/* Standalone Brand & Page Header */}
      <header className="animate-enter text-center max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-2.5 mb-4">
          <img src="/logo.png" alt="Luminous Ink" className="w-7 h-7 object-contain" />
          <span className="font-serif text-lg font-semibold text-[#8a642f] dark:text-[#dfb777]">
            Luminous Ink by M.L.
          </span>
        </div>
        <p className="text-xs font-medium text-[#6f6a62] dark:text-white/55">
          First-User Insights
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white">
          App Feedback
        </h1>
        <p className="mt-3 font-serif italic text-xl text-[#6E675F] dark:text-white/60">
          Pick quick dropdown choices below to tell us what shines and what we should refine next.
        </p>
      </header>

      <div className="animate-enter-1 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Main Feedback Form */}
        <section className="lg:col-span-7 rounded-xl bg-li-surface p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#6f6a62] dark:text-white/55">
                <Sparkles className="w-3.5 h-3.5 text-li-accent-strong" />
                <span>Takes under 30 seconds</span>
              </div>
              <h2 className="mt-1.5 font-serif text-3xl font-medium text-[#111111] dark:text-white">
                Share Your Experience
              </h2>
            </div>

            {submittedEntry && (
              <button
                type="button"
                onClick={() => setSubmittedEntry(null)}
                className="text-xs font-medium text-li-accent-strong hover:underline cursor-pointer"
              >
                Send another response
              </button>
            )}
          </div>

          {submittedEntry && (
            <div
              role="status"
              className="rounded-xl bg-li-accent/12 p-5 space-y-2"
            >
              <div className="flex items-center gap-2 text-li-accent-strong">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <p className="text-sm font-semibold">
                  Thank you! Feedback {submittedEntry.feedback_code} sent to the Super Admin.
                </p>
              </div>
              <p className="text-xs leading-relaxed text-[#44403c] dark:text-white/75">
                Your {submittedEntry.rating}/5 rating on{' '}
                <span className="font-medium">{submittedEntry.app_area}</span> has been routed to
                the Super Admin inbox so we can prioritize{' '}
                <span className="font-medium">{submittedEntry.improve_priority}</span>.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Step 1: 1-5 Experience Rating */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#44403c] dark:text-white/80">
                  1. How has your experience been so far?
                </span>
                <span className="text-xs font-semibold text-li-accent-strong">
                  {rating}/5 · {activeRatingLabel}
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label="Overall experience rating"
                className="grid grid-cols-5 gap-2"
              >
                {RATING_LABELS.map((item) => {
                  const selected = rating === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setRating(item.value)}
                      className={`rounded-lg py-2.5 px-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                        selected
                          ? 'bg-li-accent text-li-accent-fg shadow-xs'
                          : 'bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-[#44403c] dark:text-white/75'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 text-sm font-semibold tabular-nums">
                        <Star
                          className={`w-3.5 h-3.5 ${
                            selected ? 'fill-current' : 'text-li-accent-strong'
                          }`}
                        />
                        {item.value}
                      </span>
                      <span className="text-[10px] leading-tight truncate max-w-full">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-px bg-black/[0.06] dark:bg-white/[0.08]" />

            {/* Step 2: Structured Dropdown Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="feedbackType"
                  className="block text-xs font-medium text-[#44403c] dark:text-white/80 mb-1.5"
                >
                  2. What type of feedback is this?
                </label>
                <SelectMenu
                  id="feedbackType"
                  ariaLabel="Feedback type"
                  value={feedbackType}
                  onChange={(val) => setFeedbackType(val as FeedbackTypeOption)}
                  options={FEEDBACK_TYPES.map((opt) => ({ value: opt, label: opt }))}
                />
              </div>

              <div>
                <label
                  htmlFor="feedbackArea"
                  className="block text-xs font-medium text-[#44403c] dark:text-white/80 mb-1.5"
                >
                  3. Which part of the app?
                </label>
                <SelectMenu
                  id="feedbackArea"
                  ariaLabel="App section"
                  value={appArea}
                  onChange={(val) => setAppArea(val as FeedbackAreaOption)}
                  options={FEEDBACK_AREAS.map((opt) => ({ value: opt, label: opt }))}
                />
              </div>

              <div>
                <label
                  htmlFor="feedbackPriority"
                  className="block text-xs font-medium text-[#44403c] dark:text-white/80 mb-1.5"
                >
                  4. What should we improve first?
                </label>
                <SelectMenu
                  id="feedbackPriority"
                  ariaLabel="Top improvement priority"
                  value={improvePriority}
                  onChange={(val) => setImprovePriority(val as FeedbackPriorityOption)}
                  options={FEEDBACK_PRIORITIES.map((opt) => ({ value: opt, label: opt }))}
                />
              </div>

              <div>
                <label
                  htmlFor="feedbackDevice"
                  className="block text-xs font-medium text-[#44403c] dark:text-white/80 mb-1.5"
                >
                  5. Device you used
                </label>
                <SelectMenu
                  id="feedbackDevice"
                  ariaLabel="Device used"
                  value={deviceUsed}
                  onChange={(val) => setDeviceUsed(val as FeedbackDeviceOption)}
                  options={FEEDBACK_DEVICES.map((opt) => ({ value: opt, label: opt }))}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="feedbackRecommend"
                className="block text-xs font-medium text-[#44403c] dark:text-white/80 mb-1.5"
              >
                6. Would you recommend Luminous Ink to another reader?
              </label>
              <SelectMenu
                id="feedbackRecommend"
                ariaLabel="Recommendation likelihood"
                value={wouldRecommend}
                onChange={(val) => setWouldRecommend(val as FeedbackRecommendOption)}
                options={FEEDBACK_RECOMMENDS.map((opt) => ({ value: opt, label: opt }))}
              />
            </div>

            {/* Step 3: Optional Written Details */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="feedbackComment"
                  className="block text-xs font-medium text-[#44403c] dark:text-white/80"
                >
                  Anything else you noticed or want us to add?{' '}
                  <span className="text-[#8e887f] dark:text-white/45 font-normal">(Optional)</span>
                </label>
                <span className="text-[11px] tabular-nums text-[#8e887f] dark:text-white/45">
                  {comment.length}/2500
                </span>
              </div>
              <textarea
                id="feedbackComment"
                rows={4}
                maxLength={2500}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Tell us what felt smooth, what confused you, or one feature you wish Luminous Ink had…"
                className="w-full rounded-lg px-3.5 py-3 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-li-accent/40 resize-y"
              />
            </div>

            {/* Optional Reader Contact */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="feedbackName"
                  className="block text-xs font-medium text-[#44403c] dark:text-white/80 mb-1.5"
                >
                  Your Name{' '}
                  <span className="text-[#8e887f] dark:text-white/45 font-normal">(Optional)</span>
                </label>
                <input
                  id="feedbackName"
                  type="text"
                  maxLength={80}
                  value={effectiveName}
                  onChange={(e) => setResponderName(e.target.value)}
                  placeholder="First-User Reader"
                  className="w-full rounded-lg px-3.5 py-2.5 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                />
              </div>
              <div>
                <label
                  htmlFor="feedbackEmail"
                  className="block text-xs font-medium text-[#44403c] dark:text-white/80 mb-1.5"
                >
                  Email for Follow-up{' '}
                  <span className="text-[#8e887f] dark:text-white/45 font-normal">(Optional)</span>
                </label>
                <input
                  id="feedbackEmail"
                  type="email"
                  maxLength={254}
                  value={effectiveEmail}
                  onChange={(e) => setResponderEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg px-3.5 py-2.5 text-sm bg-black/[0.04] dark:bg-white/[0.07] text-[#111111] dark:text-white placeholder:text-[#8e887f] dark:placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-li-accent/40"
                />
              </div>
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="rounded-lg px-4 py-3 text-xs leading-relaxed bg-red-500/10 text-[#9b3d35] dark:text-[#f0c1b9]"
              >
                {errorMsg}
              </p>
            )}

            <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all active:scale-95 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Sending Feedback…' : 'Submit Feedback'}</span>
              </button>

              <span className="text-xs text-[#6f6a62] dark:text-white/55">
                Delivered directly to the Super Admin
              </span>
            </div>
          </form>
        </section>

        {/* Right Column: Live Selection Summary & Past Submissions */}
        <aside className="lg:col-span-5 space-y-5">
          {/* Why Your Feedback Matters + Live Snapshot */}
          <div className="rounded-xl bg-li-surface p-6 sm:p-7 shadow-xs space-y-4">
            <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
              Your Selection Summary
            </h2>
            <p className="text-xs leading-relaxed text-[#6f6a62] dark:text-white/60">
              Every early response directly shapes our next release—from reading room typography to
              mobile alerts and encrypted chats.
            </p>

            <dl className="space-y-2.5 pt-1 text-xs">
              <div className="flex items-center justify-between gap-3 py-1.5 bg-black/[0.03] dark:bg-white/[0.045] rounded-lg px-3">
                <dt className="text-[#6f6a62] dark:text-white/55">Rating</dt>
                <dd className="font-semibold text-li-accent-strong tabular-nums">
                  {rating}/5 · {activeRatingLabel}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5 bg-black/[0.03] dark:bg-white/[0.045] rounded-lg px-3">
                <dt className="text-[#6f6a62] dark:text-white/55">Topic</dt>
                <dd className="font-medium text-[#111111] dark:text-white text-right truncate">
                  {feedbackType}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5 bg-black/[0.03] dark:bg-white/[0.045] rounded-lg px-3">
                <dt className="text-[#6f6a62] dark:text-white/55">Section</dt>
                <dd className="font-medium text-[#111111] dark:text-white text-right truncate">
                  {appArea}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5 bg-black/[0.03] dark:bg-white/[0.045] rounded-lg px-3">
                <dt className="text-[#6f6a62] dark:text-white/55">Improve First</dt>
                <dd className="font-medium text-[#111111] dark:text-white text-right truncate">
                  {improvePriority}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5 bg-black/[0.03] dark:bg-white/[0.045] rounded-lg px-3">
                <dt className="text-[#6f6a62] dark:text-white/55">Device</dt>
                <dd className="font-medium text-[#111111] dark:text-white text-right truncate">
                  {deviceUsed}
                </dd>
              </div>
            </dl>
          </div>

          {/* Submitted Feedback History */}
          <div className="rounded-xl bg-li-surface p-6 sm:p-7 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#111111] dark:text-white">
                  Your Recent Feedback
                </h2>
                <p className="mt-0.5 text-xs text-[#6f6a62] dark:text-white/55">
                  Track status updates as improvements roll out
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadHistory()}
                disabled={loadingHistory}
                aria-label="Refresh feedback history"
                className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-[#111111] dark:text-white cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {loadingHistory && history.length === 0 ? (
              <p className="py-5 text-xs text-[#6f6a62] dark:text-white/55">
                Loading your submitted feedback…
              </p>
            ) : history.length === 0 ? (
              <div className="rounded-lg bg-black/[0.03] dark:bg-white/[0.045] p-5 text-center space-y-1.5">
                <Clock className="w-5 h-5 mx-auto text-li-accent-strong" />
                <p className="text-sm font-medium text-[#111111] dark:text-white">
                  No feedback sent yet
                </p>
                <p className="text-xs leading-relaxed text-[#6f6a62] dark:text-white/55">
                  Once you submit, your reference code and review status appear right here.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-0.5">
                {history.map((item) => {
                  const statusLabel =
                    item.status === 'done'
                      ? 'Shipped'
                      : item.status === 'planned'
                        ? 'Planned'
                        : item.status === 'reviewed'
                          ? 'Reviewed'
                          : 'New';
                  return (
                    <article
                      key={item.id}
                      className="rounded-lg bg-black/[0.03] dark:bg-white/[0.045] p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono tabular-nums font-medium text-li-accent-strong">
                          {item.feedback_code} · {item.rating}/5 ★
                        </span>
                        <span
                          className={`font-semibold ${
                            item.status === 'done'
                              ? 'text-[#16a34a] dark:text-[#4ade80]'
                              : 'text-li-accent-strong'
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-[#111111] dark:text-white">
                        {item.feedback_type} · {item.app_area}
                      </p>

                      <p className="text-[11px] text-[#6f6a62] dark:text-white/60">
                        Priority: {item.improve_priority}
                      </p>

                      {item.comment && (
                        <p className="text-xs leading-relaxed text-[#44403c] dark:text-white/75 whitespace-pre-line">
                          {item.comment}
                        </p>
                      )}

                      {item.admin_note && (
                        <div className="rounded-lg bg-li-accent/12 p-2.5 space-y-0.5">
                          <p className="text-[10px] font-semibold text-li-accent-strong">
                            Team Note
                          </p>
                          <p className="text-xs leading-relaxed text-[#111111] dark:text-white/90">
                            {item.admin_note}
                          </p>
                        </div>
                      )}

                      <p className="text-[10px] text-[#8e887f] dark:text-white/45">
                        {new Date(item.created_at).toLocaleDateString()} · {item.device_used}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
