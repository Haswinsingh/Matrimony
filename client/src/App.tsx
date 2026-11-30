import { useTranslation } from 'react-i18next';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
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
import { DashboardSectionEmptyPage } from './pages/dashboard/DashboardSectionEmptyPage';
import { HoroscopePage } from './pages/dashboard/HoroscopePage';
import { MyProfilePage } from './pages/dashboard/MyProfilePage';
import { OverviewPage } from './pages/dashboard/OverviewPage';
import { PhotosPage } from './pages/dashboard/PhotosPage';
import { PreferencesPage } from './pages/dashboard/PreferencesPage';
import { PrivacySettingsPage } from './pages/dashboard/PrivacySettingsPage';
import { AdvancedSearchPage } from './pages/discovery/AdvancedSearchPage';
import { BlockedProfilesPage } from './pages/discovery/BlockedProfilesPage';
import { ProfileDetailsPage } from './pages/discovery/ProfileDetailsPage';
import { ReceivedInterestsPage } from './pages/discovery/ReceivedInterestsPage';
import { RecommendedMatchesPage } from './pages/discovery/RecommendedMatchesPage';
import { SentInterestsPage } from './pages/discovery/SentInterestsPage';
import { ShortlistedProfilesPage } from './pages/discovery/ShortlistedProfilesPage';
import { AboutPage } from './pages/public/AboutPage';
import { ContactPage } from './pages/public/ContactPage';
import { FaqPage } from './pages/public/FaqPage';
import { HowItWorksPage } from './pages/public/HowItWorksPage';
import { MembershipPlansPage } from './pages/public/MembershipPlansPage';
import { PrivacyPolicyPage } from './pages/public/PrivacyPolicyPage';
import { TermsPage } from './pages/public/TermsPage';
import { GuestRoute, ProtectedRoute } from './routes/ProtectedRoute';

function DashboardRoutes() {
  const { t } = useTranslation();
  return (
    <Routes>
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
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/verify-account" element={<VerifyAccountPage />} />
          <Route path="/complete-registration" element={<RegistrationWizardPage />} />

          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="search" element={<AdvancedSearchPage />} />
            <Route path="matches" element={<RecommendedMatchesPage />} />
            <Route path="profile" element={<MyProfilePage />} />
            <Route path="profile/:id" element={<ProfileDetailsPage />} />
            <Route path="preferences" element={<PreferencesPage />} />
            <Route path="horoscope" element={<HoroscopePage />} />
            <Route path="photos" element={<PhotosPage />} />
            <Route path="shortlists" element={<ShortlistedProfilesPage />} />
            <Route path="interests" element={<SentInterestsPage />} />
            <Route path="interests/received" element={<ReceivedInterestsPage />} />
            <Route path="blocks" element={<BlockedProfilesPage />} />
            <Route
              path="notifications"
              element={
                <DashboardSectionEmptyPage
                  title={t('dash.nav.notifications')}
                  description={t('dash.emptySections.notificationsDesc')}
                />
              }
            />
            <Route path="privacy" element={<PrivacySettingsPage />} />
            <Route path="settings" element={<AccountSettingsPage />} />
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
