import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';

const LibraryPage = lazy(() =>
  import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage }))
);
const BookDetailPage = lazy(() =>
  import('./pages/BookDetailPage').then((m) => ({ default: m.BookDetailPage }))
);
const ReadingRoomPage = lazy(() =>
  import('./pages/ReadingRoomPage').then((m) => ({ default: m.ReadingRoomPage }))
);
const PoetryPage = lazy(() =>
  import('./pages/PoetryPage').then((m) => ({ default: m.PoetryPage }))
);
const LensPage = lazy(() =>
  import('./pages/LensPage').then((m) => ({ default: m.LensPage }))
);
const CommunityPage = lazy(() =>
  import('./pages/CommunityPage').then((m) => ({ default: m.CommunityPage }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const AuthorPage = lazy(() =>
  import('./pages/AuthorPage').then((m) => ({ default: m.AuthorPage }))
);
const DedicationPage = lazy(() =>
  import('./pages/DedicationPage').then((m) => ({ default: m.DedicationPage }))
);
const AccountPage = lazy(() =>
  import('./pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const SupportPage = lazy(() =>
  import('./pages/SupportPage').then((m) => ({ default: m.SupportPage }))
);
const FeedbackPage = lazy(() =>
  import('./pages/FeedbackPage').then((m) => ({ default: m.FeedbackPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const PrivacyPage = lazy(() =>
  import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = lazy(() =>
  import('./pages/TermsPage').then((m) => ({ default: m.TermsPage }))
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <div className="max-w-[900px] mx-auto px-5 py-24 text-center text-sm text-[#6f6a62] dark:text-[#b9b2a7]">
      Turning the page…
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Layout>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/library" element={<LibraryPage />} />
                <Route path="/books/:slug" element={<BookDetailPage />} />
                <Route path="/read/:bookSlug/:chapterSlug" element={<ReadingRoomPage />} />
                <Route path="/poetry" element={<PoetryPage />} />
                <Route path="/lens" element={<LensPage />} />
                <Route path="/community" element={<CommunityPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/author" element={<AuthorPage />} />
                <Route path="/dedication" element={<DedicationPage />} />
                <Route path="/support" element={<SupportPage />} />
                <Route path="/feedback" element={<FeedbackPage />} />
                <Route path="/faq" element={<Navigate to="/support" replace />} />
                <Route path="/help" element={<Navigate to="/support" replace />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/terms-of-service" element={<Navigate to="/terms" replace />} />
                <Route path="/settings" element={<Navigate to="/account?tab=settings" replace />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/admin" element={<AdminDashboardPage />} />
                {/* Legacy HTML route redirects for bookmarks/links */}
                <Route path="/index.html" element={<Navigate to="/" replace />} />
                <Route path="/library.html" element={<Navigate to="/library" replace />} />
                <Route path="/poetry.html" element={<Navigate to="/poetry" replace />} />
                <Route path="/through-my-lens.html" element={<Navigate to="/lens" replace />} />
                <Route path="/about.html" element={<Navigate to="/about" replace />} />
                <Route path="/dedication.html" element={<Navigate to="/dedication" replace />} />
                <Route path="/privacy.html" element={<Navigate to="/privacy" replace />} />
                <Route path="/terms.html" element={<Navigate to="/terms" replace />} />
                <Route path="/account.html" element={<Navigate to="/account" replace />} />
                <Route path="/crimson-trails.html" element={<Navigate to="/books/crimson-trails" replace />} />
                <Route path="/broken-hearts.html" element={<Navigate to="/books/broken-hearts" replace />} />
                <Route path="/deadly-alliance.html" element={<Navigate to="/books/deadly-alliance" replace />} />
                <Route path="/reading-room.html" element={<Navigate to="/read/crimson-trails/chapter-1" replace />} />
                <Route path="/chapter-1.html" element={<Navigate to="/read/crimson-trails/chapter-1" replace />} />
                <Route path="/chapter-2.html" element={<Navigate to="/read/crimson-trails/chapter-2" replace />} />
                <Route path="/chapter-3.html" element={<Navigate to="/read/crimson-trails/chapter-3" replace />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </Layout>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
