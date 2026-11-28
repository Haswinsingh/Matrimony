import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '@/i18n/I18nContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { AuthProvider } from '@/context/AuthContext';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { RequireAdmin, RequireMember } from '@/app/ProtectedRoute';

// Public Pages
import { HomePage } from '@/pages/public/HomePage';
import { AboutPage } from '@/pages/public/AboutPage';
import { HowItWorksPage } from '@/pages/public/HowItWorksPage';
import { MembershipPage } from '@/pages/public/MembershipPage';
import { ContactPage } from '@/pages/public/ContactPage';
import { PrivacyPolicyPage } from '@/pages/public/PrivacyPolicyPage';
import { TermsPage } from '@/pages/public/TermsPage';

// Auth & Registration Pages
import { LoginPage } from '@/pages/auth/LoginPage';
import { AdminLoginPage } from '@/pages/auth/AdminLoginPage';
import { RegistrationWizardPage } from '@/features/registration/RegistrationWizardPage';

// Member Dashboard Pages
import { MemberLayout } from '@/pages/member/MemberLayout';
import { MemberOverviewPage } from '@/pages/member/MemberOverviewPage';
import { MyProfilePage } from '@/pages/member/MyProfilePage';
import { ProfileSearchPage } from '@/pages/member/ProfileSearchPage';
import { SearchPage } from '@/pages/member/SearchPage';
import { MemberProfileDetailPage } from '@/pages/member/MemberProfileDetailPage';
import { RecommendedMatchesPage } from '@/pages/member/RecommendedMatchesPage';
import { ShortlistedProfilesPage } from '@/pages/member/ShortlistedProfilesPage';
import { ContactRequestsPage } from '@/pages/member/ContactRequestsPage';
import { NotificationsPage } from '@/pages/member/NotificationsPage';
import { AccountSettingsPage } from '@/pages/member/AccountSettingsPage';
import { HoroscopeDetailsPage } from '@/pages/member/HoroscopeDetailsPage';
import { HoroscopeCompatibilityPage } from '@/pages/member/HoroscopeCompatibilityPage';

// Admin Dashboard Pages
import { AdminLayout } from '@/pages/admin/AdminLayout';
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminApprovalsPage } from '@/pages/admin/AdminApprovalsPage';
import { AdminMembersPage } from '@/pages/admin/AdminMembersPage';
import { AdminPaymentsPage } from '@/pages/admin/AdminPaymentsPage';
import { AdminComplaintsPage } from '@/pages/admin/AdminComplaintsPage';
import { AdminProfileReviewPage } from '@/pages/admin/AdminProfileReviewPage';
import { AdminReportsPage } from '@/pages/admin/AdminReportsPage';
import { AdminHoroscopeRulesPage } from '@/pages/admin/AdminHoroscopeRulesPage';
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <BrowserRouter>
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
          </BrowserRouter>
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  );
};

export default App;
