import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '@/i18n/I18nContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { RequireAdmin, RequireMember } from '@/app/ProtectedRoute';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { LoadingState } from '@/components/ui/StateBlocks';
import { HomePage } from '@/pages/public/HomePage';

// Lazy-loaded Public Pages
const AboutPage = lazy(() =>
  import('@/pages/public/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const HowItWorksPage = lazy(() =>
  import('@/pages/public/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage }))
);
const MembershipPage = lazy(() =>
  import('@/pages/public/MembershipPage').then((m) => ({ default: m.MembershipPage }))
);
const ContactPage = lazy(() =>
  import('@/pages/public/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('@/pages/public/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = lazy(() =>
  import('@/pages/public/TermsPage').then((m) => ({ default: m.TermsPage }))
);

// Lazy-loaded Auth & Registration Wizard (isolates Razorpay + Zod schemas + charts)
const LoginPage = lazy(() =>
  import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const AdminLoginPage = lazy(() =>
  import('@/pages/auth/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const RegistrationWizardPage = lazy(() =>
  import('@/features/registration/RegistrationWizardPage').then((m) => ({
    default: m.RegistrationWizardPage,
  }))
);

// Lazy-loaded Member Portal Pages
const MemberLayout = lazy(() =>
  import('@/pages/member/MemberLayout').then((m) => ({ default: m.MemberLayout }))
);
const MemberOverviewPage = lazy(() =>
  import('@/pages/member/MemberOverviewPage').then((m) => ({ default: m.MemberOverviewPage }))
);
const MyProfilePage = lazy(() =>
  import('@/pages/member/MyProfilePage').then((m) => ({ default: m.MyProfilePage }))
);
const ProfileSearchPage = lazy(() =>
  import('@/pages/member/ProfileSearchPage').then((m) => ({ default: m.ProfileSearchPage }))
);
const SearchPage = lazy(() =>
  import('@/pages/member/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const MemberProfileDetailPage = lazy(() =>
  import('@/pages/member/MemberProfileDetailPage').then((m) => ({
    default: m.MemberProfileDetailPage,
  }))
);
const RecommendedMatchesPage = lazy(() =>
  import('@/pages/member/RecommendedMatchesPage').then((m) => ({
    default: m.RecommendedMatchesPage,
  }))
);
const ShortlistedProfilesPage = lazy(() =>
  import('@/pages/member/ShortlistedProfilesPage').then((m) => ({
    default: m.ShortlistedProfilesPage,
  }))
);
const ContactRequestsPage = lazy(() =>
  import('@/pages/member/ContactRequestsPage').then((m) => ({ default: m.ContactRequestsPage }))
);
const NotificationsPage = lazy(() =>
  import('@/pages/member/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const AccountSettingsPage = lazy(() =>
  import('@/pages/member/AccountSettingsPage').then((m) => ({ default: m.AccountSettingsPage }))
);
const HoroscopeDetailsPage = lazy(() =>
  import('@/pages/member/HoroscopeDetailsPage').then((m) => ({ default: m.HoroscopeDetailsPage }))
);
const HoroscopeCompatibilityPage = lazy(() =>
  import('@/pages/member/HoroscopeCompatibilityPage').then((m) => ({
    default: m.HoroscopeCompatibilityPage,
  }))
);

// Lazy-loaded Admin Portal (isolated from member initial bundle)
const AdminLayout = lazy(() =>
  import('@/pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const AdminOverviewPage = lazy(() =>
  import('@/pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage }))
);
const AdminApprovalsPage = lazy(() =>
  import('@/pages/admin/AdminApprovalsPage').then((m) => ({ default: m.AdminApprovalsPage }))
);
const AdminMembersPage = lazy(() =>
  import('@/pages/admin/AdminMembersPage').then((m) => ({ default: m.AdminMembersPage }))
);
const AdminPaymentsPage = lazy(() =>
  import('@/pages/admin/AdminPaymentsPage').then((m) => ({ default: m.AdminPaymentsPage }))
);
const AdminComplaintsPage = lazy(() =>
  import('@/pages/admin/AdminComplaintsPage').then((m) => ({ default: m.AdminComplaintsPage }))
);
const AdminProfileReviewPage = lazy(() =>
  import('@/pages/admin/AdminProfileReviewPage').then((m) => ({
    default: m.AdminProfileReviewPage,
  }))
);
const AdminReportsPage = lazy(() =>
  import('@/pages/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage }))
);
const AdminHoroscopeRulesPage = lazy(() =>
  import('@/pages/admin/AdminHoroscopeRulesPage').then((m) => ({
    default: m.AdminHoroscopeRulesPage,
  }))
);
const AdminSettingsPage = lazy(() =>
  import('@/pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);

const PwaManager = lazy(() =>
  import('@/components/pwa/PwaManager').then((m) => ({ default: m.PwaManager }))
);

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>
            <ErrorBoundary>
              <BrowserRouter>
                <Suspense fallback={<LoadingState label="Loading page..." />}>
                  <Routes>
                    {/* Public Routes */}
                    <Route element={<PublicLayout />}>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/about" element={<AboutPage />} />
                      <Route path="/how-it-works" element={<HowItWorksPage />} />
                      <Route path="/membership" element={<MembershipPage />} />
                      <Route path="/contact" element={<ContactPage />} />
                      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                      <Route path="/terms" element={<TermsPage />} />
                      <Route path="/login" element={<LoginPage />} />
                      <Route path="/register" element={<RegistrationWizardPage />} />
                    </Route>

                    {/* Separate Protected Admin Login */}
                    <Route path="/admin/login" element={<AdminLoginPage />} />

                    {/* Member Protected Area */}
                    <Route
                      path="/member"
                      element={
                        <RequireMember>
                          <MemberLayout />
                        </RequireMember>
                      }
                    >
                      <Route index element={<MemberOverviewPage />} />
                      <Route path="profile" element={<MyProfilePage />} />
                      <Route path="edit-profile" element={<RegistrationWizardPage />} />
                      <Route path="search" element={<SearchPage />} />
                      <Route path="profile/:uid" element={<MemberProfileDetailPage />} />
                      <Route path="brides" element={<ProfileSearchPage mode="BRIDES" />} />
                      <Route path="grooms" element={<ProfileSearchPage mode="GROOMS" />} />
                      <Route path="matches" element={<RecommendedMatchesPage />} />
                      <Route path="shortlisted" element={<ShortlistedProfilesPage />} />
                      <Route path="requests" element={<ContactRequestsPage />} />
                      <Route path="horoscope" element={<HoroscopeDetailsPage />} />
                      <Route path="horoscope-match" element={<HoroscopeCompatibilityPage />} />
                      <Route path="horoscope-match/:targetUid" element={<HoroscopeCompatibilityPage />} />
                      <Route path="notifications" element={<NotificationsPage />} />
                      <Route path="settings" element={<AccountSettingsPage />} />
                    </Route>

                    {/* Admin Protected Area */}
                    <Route
                      path="/admin"
                      element={
                        <RequireAdmin>
                          <AdminLayout />
                        </RequireAdmin>
                      }
                    >
                      <Route index element={<AdminOverviewPage />} />
                      <Route path="approvals" element={<AdminApprovalsPage />} />
                      <Route path="review/:uid" element={<AdminProfileReviewPage />} />
                      <Route path="members" element={<AdminMembersPage />} />
                      <Route path="payments" element={<AdminPaymentsPage />} />
                      <Route path="complaints" element={<AdminComplaintsPage />} />
                      <Route path="reports" element={<AdminReportsPage />} />
                      <Route path="horoscope-rules" element={<AdminHoroscopeRulesPage />} />
                      <Route path="settings" element={<AdminSettingsPage />} />
                    </Route>

                    {/* Fallback */}
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
                <Suspense fallback={null}>
                  <PwaManager />
                </Suspense>
              </BrowserRouter>
            </ErrorBoundary>
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>
    </ThemeProvider>
  );
};

export default App;
