import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

const PRIVACY_SECTIONS = [
  {
    id: 'information-collected',
    num: '01',
    title: 'Information We Collect',
    paragraphs: [
      'When you browse Luminous Ink without an account, you can explore book covers, synopses, and public pages without submitting personal information. Only essential local display preferences (such as dark or light appearance) are stored in your browser.',
      'When you create a Reader Account or sign in with Google, we collect the details needed to operate your account and reading experience:'
    ],
    bullets: [
      'Account Details: Your email address, display name, and optional profile picture (uploaded by you or provided through Google Sign-In).',
      'Reading & Library Activity: Saved books, reading progress positions, personal bookmarks, and reading streaks synced to your account.',
      'Community Activity: Feed posts, comments, poll votes, direct/group/channel messages, reactions, and online presence status when you participate in the Community.',
      'Customer Service Requests: Support inquiries, categories, and replies you submit through Help & FAQs.',
      'Appearance & Reading Preferences: Custom color palette choices, default font size, and notification settings stored locally and synced to your account metadata.'
    ]
  },
  {
    id: 'google-oauth',
    num: '02',
    title: 'How We Use Google Sign-In Data',
    paragraphs: [
      'If you choose "Continue with Google," Luminous Ink requests only basic identity scopes (email address, public profile name, and profile photo) through Google OAuth.',
      'We use this Google Account data strictly to create and authenticate your Reader Account, personalize your display name, and show your profile picture inside the Reading Room and Community. We never sell your Google data, never use it for third-party advertising, and never request access to your Gmail, Drive, Contacts, or Calendar.'
    ]
  },
  {
    id: 'how-we-use',
    num: '03',
    title: 'How We Use & Protect Your Information',
    paragraphs: [
      'Your information is used solely to deliver, secure, and improve Luminous Ink:'
    ],
    bullets: [
      'Unlock full chapters, poetry, photography albums, and personal shelf synchronization across devices.',
      'Power real-time Community conversations, read indicators, and unread message notifications.',
      'Respond to your support questions and protect accounts with authentication verification and Row-Level Security.',
      'Maintain site security, prevent spam or abuse, and enforce platform rules.'
    ]
  },
  {
    id: 'storage-sharing',
    num: '04',
    title: 'Data Storage, Security & Sharing',
    paragraphs: [
      'Account authentication, reader shelves, community messages, and support tickets are hosted on Supabase with encrypted HTTPS transport, PKCE authentication flows, and database Row-Level Security so private records (bookmarks, reading progress, 1-on-1 direct messages, and support tickets) are restricted to authorized participants.',
      'We do not sell, rent, or trade personal information. Public Community feed posts and messages inside open rooms are visible to other signed-in members of Luminous Ink. Local cached reading snapshots are cleared automatically when you sign out.'
    ]
  },
  {
    id: 'your-rights',
    num: '05',
    title: 'Your Choices & Account Deletion',
    paragraphs: [
      'You can update your display name, profile photo, color palette, and community notification settings at any time inside User Dashboard → Account Settings.',
      'To request a copy of your account data or permanent deletion of your Reader Account and associated records, contact us at iamimohjames@gmail.com or submit a request via Help & FAQs while signed in.'
    ]
  },
  {
    id: 'age-updates',
    num: '06',
    title: 'Eligibility & Policy Updates',
    paragraphs: [
      'Luminous Ink is intended for readers aged 13 and older (or the minimum digital consent age required in your region). If we learn an account was created in violation of age requirements, we will remove it promptly.',
      'We may update this Privacy Policy periodically as Luminous Ink grows. Any changes take effect when posted on this page with an updated revision date.'
    ]
  }
];

export function PrivacyPage() {
  return (
    <div className="max-w-[980px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 lg:py-12 space-y-6">
      <header className="animate-enter text-center max-w-2xl mx-auto">
        <p className="text-xs font-medium tracking-[0.22em] uppercase text-li-accent-strong">
          Privacy &amp; Reader Trust
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white">
          Privacy Policy
        </h1>
        <p className="mt-3 font-serif italic text-xl text-[#6E675F] dark:text-white/60">
          How Luminous Ink collects, uses, and protects your reader information.
        </p>
        <p className="mt-3 text-xs text-[#6f6a62] dark:text-white/50">
          Effective December 18, 2026 · Luminous Ink by M.L.
        </p>
      </header>

      {/* Quick Navigation Strip */}
      <nav
        aria-label="Privacy policy sections"
        className="animate-enter-1 rounded-xl bg-li-surface p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {PRIVACY_SECTIONS.map((sec) => (
            <a
              key={sec.id}
              href={`#${sec.id}`}
              className="rounded-full px-3 py-1.5 text-xs font-medium bg-black/[0.045] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-[#44403c] dark:text-white/80 transition-colors"
            >
              {sec.num}. {sec.title.split(' ')[0]}
            </a>
          ))}
        </div>
        <Link
          to="/terms"
          className="text-xs font-semibold text-li-accent-strong hover:underline shrink-0"
        >
          Read Terms of Service →
        </Link>
      </nav>

      {/* Sections */}
      <div className="animate-enter-2 space-y-4">
        {PRIVACY_SECTIONS.map((sec) => (
          <section
            key={sec.id}
            id={sec.id}
            className="scroll-mt-24 rounded-xl bg-li-surface p-6 sm:p-8 shadow-xs space-y-3.5"
          >
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-xs font-semibold text-li-accent-strong">
                {sec.num}
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#111111] dark:text-white">
                {sec.title}
              </h2>
            </div>

            {sec.paragraphs.map((p, idx) => (
              <p
                key={idx}
                className="text-[15px] leading-[1.8] text-[#44403c] dark:text-white/75"
              >
                {p}
              </p>
            ))}

            {sec.bullets && (
              <ul className="space-y-2 pt-1">
                {sec.bullets.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-[#44403c] dark:text-white/75"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2 w-1.5 h-1.5 rounded-full bg-li-accent shrink-0"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      {/* Contact Card */}
      <section className="animate-enter-3 rounded-xl bg-li-surface p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="w-10 h-10 rounded-lg bg-li-accent/15 text-li-accent-strong inline-flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
              Privacy Questions &amp; Contact
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#6f6a62] dark:text-white/60">
              Reach out anytime at{' '}
              <a
                href="mailto:iamimohjames@gmail.com"
                className="font-medium text-li-accent-strong hover:underline"
              >
                iamimohjames@gmail.com
              </a>{' '}
              for privacy inquiries or data removal requests.
            </p>
          </div>
        </div>
        <Link
          to="/terms"
          className="rounded-full px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all shrink-0 text-center"
        >
          Terms of Service
        </Link>
      </section>
    </div>
  );
}
