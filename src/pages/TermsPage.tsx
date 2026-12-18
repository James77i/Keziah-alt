import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

const TERMS_SECTIONS = [
  {
    id: 'acceptance',
    num: '01',
    title: 'Acceptance of These Terms',
    paragraphs: [
      'Welcome to Luminous Ink by M.L. ("Luminous Ink", "we", "our"). By browsing our website, signing in, creating a Reader Account, or participating in the Community, you agree to be bound by these Terms of Service and our Privacy Policy.',
      'If you do not agree with these Terms, please discontinue using the website.'
    ]
  },
  {
    id: 'accounts',
    num: '02',
    title: 'Reader Accounts & Eligibility',
    paragraphs: [
      'Public previews, titles, and informational pages are open to visitors. Accessing full book chapters, complete poetry, curated photography albums, personalized shelves, Community messaging, and Help & FAQs requires a registered Reader Account.',
      'You agree to:'
    ],
    bullets: [
      'Provide accurate account details and verify your email address when prompted.',
      'Be at least 13 years old (or the minimum legal age in your country) to register an account.',
      'Keep your login credentials secure and refrain from impersonating M.L., moderators, or other readers.',
      'Accept responsibility for activity carried out under your signed-in account.'
    ]
  },
  {
    id: 'intellectual-property',
    num: '03',
    title: 'Literary Works & Intellectual Property',
    paragraphs: [
      'All stories, novels, chapters, poems, photography in Through My Lens, illustrations, design elements, and the Luminous Ink name and monogram are the exclusive intellectual property of M.L. / Luminous Ink unless otherwise credited.',
      'You are granted a limited, personal, non-exclusive, non-transferable license to read and enjoy published works on Luminous Ink. Without prior written permission, you may not:'
    ],
    bullets: [
      'Copy, republish, sell, mirror, or redistribute full chapters, poems, or photography.',
      'Use automated scrapers, bots, or bulk harvesting tools to extract content or user profiles.',
      'Use Luminous Ink literary works or visual assets to train AI models or commercial datasets.'
    ]
  },
  {
    id: 'community-conduct',
    num: '04',
    title: 'Community Conduct & Messaging',
    paragraphs: [
      'Luminous Ink Community features (feed posts, comments, polls, private chats, group rooms, and author channels) are built to foster thoughtful literary conversation. When using Community features, you agree not to:'
    ],
    bullets: [
      'Post harassment, hate speech, threats, explicit abuse, or targeted bullying.',
      'Send spam, unsolicited promotions, phishing links, malware, or repetitive flooding messages.',
      'Share private direct messages or another member’s personal information without consent.',
      'Attempt to bypass security controls, access other users’ accounts, or disrupt real-time services.'
    ],
    closing:
      'We reserve the right to remove violating content, moderate rooms, or suspend or terminate accounts that breach these community standards.'
  },
  {
    id: 'user-content',
    num: '05',
    title: 'Your Community Posts & Feedback',
    paragraphs: [
      'You retain ownership of the comments, story theories, polls, and messages you write on Luminous Ink. By posting in the Community, you grant Luminous Ink a non-exclusive, royalty-free license to display and deliver that content to the relevant room participants or community members.',
      'If you share suggestions or ideas through Customer Service or feedback channels, we may use them to improve the platform without obligation.'
    ]
  },
  {
    id: 'availability-liability',
    num: '06',
    title: 'Service Availability & Disclaimers',
    paragraphs: [
      'Luminous Ink is provided on an "as is" and "as available" basis. While we strive to keep your shelves, bookmarks, and messages reliable, we may release new chapters, edit catalog items, update features, or perform maintenance at any time.',
      'To the fullest extent permitted by law, Luminous Ink and M.L. are not liable for indirect, incidental, or consequential damages arising from your use of or inability to access the service.'
    ]
  },
  {
    id: 'changes-contact',
    num: '07',
    title: 'Termination & Contact',
    paragraphs: [
      'You may stop using Luminous Ink or request account removal at any time. We may update these Terms of Service occasionally; continued use after updates are posted constitutes acceptance of the revised Terms.',
      'For questions, permissions, or copyright inquiries, contact M.L. at iamimohjames@gmail.com.'
    ]
  }
];

export function TermsPage() {
  return (
    <div className="max-w-[980px] mx-auto px-5 sm:px-8 lg:px-12 py-7 sm:py-10 lg:py-12 space-y-6">
      <header className="animate-enter text-center max-w-2xl mx-auto">
        <p className="text-xs font-medium tracking-[0.22em] uppercase text-li-accent-strong">
          Reader Agreement
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-6xl font-medium text-[#111111] dark:text-white">
          Terms of Service
        </h1>
        <p className="mt-3 font-serif italic text-xl text-[#6E675F] dark:text-white/60">
          Guidelines for reading, community participation, and respecting creative works.
        </p>
        <p className="mt-3 text-xs text-[#6f6a62] dark:text-white/50">
          Effective December 18, 2026 · Luminous Ink by M.L.
        </p>
      </header>

      {/* Quick Navigation Strip */}
      <nav
        aria-label="Terms of service sections"
        className="animate-enter-1 rounded-xl bg-li-surface p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {TERMS_SECTIONS.map((sec) => (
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
          to="/privacy"
          className="text-xs font-semibold text-li-accent-strong hover:underline shrink-0"
        >
          Read Privacy Policy →
        </Link>
      </nav>

      {/* Sections */}
      <div className="animate-enter-2 space-y-4">
        {TERMS_SECTIONS.map((sec) => (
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

            {sec.closing && (
              <p className="text-[15px] leading-[1.8] text-[#44403c] dark:text-white/75">
                {sec.closing}
              </p>
            )}
          </section>
        ))}
      </div>

      {/* Footer Action Card */}
      <section className="animate-enter-3 rounded-xl bg-li-surface p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="w-10 h-10 rounded-lg bg-li-accent/15 text-li-accent-strong inline-flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-serif text-xl font-medium text-[#111111] dark:text-white">
              Questions or Permissions
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#6f6a62] dark:text-white/60">
              Contact{' '}
              <a
                href="mailto:iamimohjames@gmail.com"
                className="font-medium text-li-accent-strong hover:underline"
              >
                iamimohjames@gmail.com
              </a>{' '}
              for legal, copyright, or licensing questions.
            </p>
          </div>
        </div>
        <Link
          to="/privacy"
          className="rounded-full px-5 py-2.5 text-xs font-semibold bg-li-accent text-li-accent-fg hover:bg-li-accent-hover transition-all shrink-0 text-center"
        >
          Privacy Policy
        </Link>
      </section>
    </div>
  );
}
