import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AdminLayout } from './layouts/AdminLayout';
import { DashboardLayout } from './layouts/DashboardLayout';
import { MainLayout } from './layouts/MainLayout';
import { HomePage } from './pages/HomePage';
import { RegistrationWizardPage } from './pages/RegistrationWizardPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { VerifyAccountPage } from './pages/auth/VerifyAccountPage';
import { AccountSettingsPage } from './pages/dashboard/AccountSettingsPage';
import { MyProfilePage } from './pages/dashboard/MyProfilePage';
import { OverviewPage } from './pages/dashboard/OverviewPage';
import { PhotosPage } from './pages/dashboard/PhotosPage';
import { PreferencesPage } from './pages/dashboard/PreferencesPage';
import { PrivacySettingsPage } from './pages/dashboard/PrivacySettingsPage';
import { CompatibilityReportPage } from './pages/horoscope/CompatibilityReportPage';
import { CompatibilitySearchPage } from './pages/horoscope/CompatibilitySearchPage';
import { HoroscopeDashboardPage } from './pages/horoscope/HoroscopeDashboardPage';
import { AdminActivityLogsPage } from './pages/admin/AdminActivityLogsPage';
import { AdminManagementPage } from './pages/admin/AdminManagementPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminPaymentsPage } from './pages/admin/AdminPaymentsPage';
import { NotificationCenterPage } from './pages/notifications/NotificationCenterPage';
import { NotificationPreferencesPage } from './pages/notifications/NotificationPreferencesPage';
import { MemberDetailsPage } from './pages/admin/MemberDetailsPage';
import { MemberManagementPage } from './pages/admin/MemberManagementPage';
import { PendingApprovalsPage } from './pages/admin/PendingApprovalsPage';
import { ProfileVerificationPage } from './pages/admin/ProfileVerificationPage';
import { ReportManagementPage } from './pages/admin/ReportManagementPage';
import { AdvancedSearchPage } from './pages/discovery/AdvancedSearchPage';
import { BlockedProfilesPage } from './pages/discovery/BlockedProfilesPage';
import { ProfileDetailsPage } from './pages/discovery/ProfileDetailsPage';
import { ReceivedInterestsPage } from './pages/discovery/ReceivedInterestsPage';
import { RecommendedMatchesPage } from './pages/discovery/RecommendedMatchesPage';
import { SentInterestsPage } from './pages/discovery/SentInterestsPage';
import { ShortlistedProfilesPage } from './pages/discovery/ShortlistedProfilesPage';
import { CheckoutPage } from './pages/payments/CheckoutPage';
import { MembershipDashboardPage } from './pages/payments/MembershipDashboardPage';
import { PaymentFailurePage } from './pages/payments/PaymentFailurePage';
import { PaymentHistoryPage } from './pages/payments/PaymentHistoryPage';
import { PaymentSuccessPage } from './pages/payments/PaymentSuccessPage';
import { AboutPage } from './pages/public/AboutPage';
import { ContactPage } from './pages/public/ContactPage';
import { FaqPage } from './pages/public/FaqPage';
import { HowItWorksPage } from './pages/public/HowItWorksPage';
import { MembershipPlansPage } from './pages/public/MembershipPlansPage';
import { PrivacyPolicyPage } from './pages/public/PrivacyPolicyPage';
import { TermsPage } from './pages/public/TermsPage';
import { GuestRoute, ProtectedRoute } from './routes/ProtectedRoute';

function DashboardRoutes() {
  const { user } = useAuth();
  const sessionKey = user?.id ?? 'guest';

  return (
    <Routes key={sessionKey}>
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/plans" element={<MembershipPlansPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />

        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/login/male"
            element={<LoginPage defaultPortal="MALE" lockedPortal />}
          />
          <Route
            path="/login/female"
            element={<LoginPage defaultPortal="FEMALE" lockedPortal />}
          />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/verify-account" element={<VerifyAccountPage />} />
          <Route path="/complete-registration" element={<RegistrationWizardPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/payment/success" element={<PaymentSuccessPage />} />
          <Route path="/payment/failure" element={<PaymentFailurePage />} />

          {/* Gender-enforced member portals */}
          <Route element={<ProtectedRoute allowedGenders={['MALE']} />}>
            <Route path="/dashboard/male" element={<DashboardLayout />}>
              <Route index element={<OverviewPage portalGender="MALE" />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute allowedGenders={['FEMALE']} />}>
            <Route path="/dashboard/female" element={<DashboardLayout />}>
              <Route index element={<OverviewPage portalGender="FEMALE" />} />
            </Route>
          </Route>

          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="search" element={<AdvancedSearchPage />} />
            <Route path="matches" element={<RecommendedMatchesPage />} />
            <Route path="profile" element={<MyProfilePage />} />
            <Route path="profile/:id" element={<ProfileDetailsPage />} />
            <Route path="preferences" element={<PreferencesPage />} />
            <Route path="horoscope" element={<HoroscopeDashboardPage />} />
            <Route path="compatibility" element={<CompatibilitySearchPage />} />
            <Route path="compatibility/:id" element={<CompatibilityReportPage />} />
            <Route path="photos" element={<PhotosPage />} />
            <Route path="shortlists" element={<ShortlistedProfilesPage />} />
            <Route path="interests" element={<SentInterestsPage />} />
            <Route path="interests/received" element={<ReceivedInterestsPage />} />
            <Route path="blocks" element={<BlockedProfilesPage />} />
            <Route path="membership" element={<MembershipDashboardPage />} />
            <Route path="payments" element={<PaymentHistoryPage />} />
            <Route path="notifications" element={<NotificationCenterPage />} />
            <Route path="notification-preferences" element={<NotificationPreferencesPage />} />
            <Route path="privacy" element={<PrivacySettingsPage />} />
            <Route path="settings" element={<AccountSettingsPage />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'SUPER_ADMIN']} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="members" element={<MemberManagementPage />} />
            <Route path="members/:id" element={<MemberDetailsPage />} />
            <Route path="approvals" element={<PendingApprovalsPage />} />
            <Route path="verification" element={<ProfileVerificationPage />} />
            <Route path="reports" element={<ReportManagementPage />} />
            <Route path="payments" element={<AdminPaymentsPage />} />
            <Route path="logs" element={<AdminActivityLogsPage />} />
            <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']} />}>
              <Route path="administrators" element={<AdminManagementPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<HomePage />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <DashboardRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
