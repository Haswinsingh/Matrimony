import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nProvider, useI18n } from '@/i18n/I18nContext';
import { ToastProvider, useToast } from '@/context/ToastContext';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { ErrorState } from '@/components/ui/StateBlocks';
import { RequireAdmin, RequireMember } from '@/app/ProtectedRoute';
import { LoginPage } from '@/pages/auth/LoginPage';
import { AdminLoginPage } from '@/pages/auth/AdminLoginPage';
import { validateFrontendFirebaseEnv } from '@/lib/firebase';

const mockAuthState = {
  user: null as { uid: string; email?: string } | null,
  role: null as 'BRIDE' | 'GROOM' | 'ADMIN' | null,
  accountStatus: null as 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | null,
  adminActive: false,
  emailVerified: false,
  loading: false,
  isFirebaseConfigured: false,
  authNotice: null as string | null,
  signInWithEmail: vi.fn(),
  registerMemberWithEmail: vi.fn(),
  sendOtpToPhone: vi.fn(),
  confirmPhoneOtp: vi.fn(),
  resendVerificationEmail: vi.fn(),
  verifyAdminSession: vi.fn(),
  resetPassword: vi.fn(),
  refreshSession: vi.fn(),
  logout: vi.fn(),
};

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

function LangHarness() {
  const { lang, t, toggleLang } = useI18n();
  return (
    <div>
      <span data-testid="lang-code">{lang}</span>
      <span data-testid="brand-title">{t.brand.name}</span>
      <button type="button" onClick={toggleLang}>
        Switch Lang
      </button>
    </div>
  );
}

function ToastHarness() {
  const { showToast } = useToast();
  return (
    <button type="button" onClick={() => showToast('Saved successfully', 'success')}>
      Trigger Toast
    </button>
  );
}

function Bomb({ explode }: { explode: boolean }) {
  if (explode) throw new Error('Simulated render crash');
  return <div>Healthy UI</div>;
}

describe('Stage 10 – Auth, RBAC Guards, I18n, ErrorBoundary & Toast', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockAuthState.user = null;
    mockAuthState.role = null;
    mockAuthState.accountStatus = null;
    mockAuthState.adminActive = false;
    mockAuthState.isFirebaseConfigured = false;
  });

  it('switches Tamil and English dictionaries and persists preference in localStorage', () => {
    render(
      <I18nProvider>
        <LangHarness />
      </I18nProvider>
    );
    expect(screen.getByTestId('lang-code')).toHaveTextContent('en');
    expect(screen.getByTestId('brand-title')).toHaveTextContent('Thirumana Sangamam');

    fireEvent.click(screen.getByText('Switch Lang'));
    expect(screen.getByTestId('lang-code')).toHaveTextContent('ta');
    expect(screen.getByTestId('brand-title')).toHaveTextContent('திருமண சங்கமம்');
    expect(window.localStorage.getItem('tm_ui_lang')).toBe('ta');
  });

  it('validates Member Login tabs (Email, Sign Up, Mobile OTP, Reset) and Admin Login portal notice', async () => {
    render(
      <I18nProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </I18nProvider>
    );

    expect(screen.getByText('Member Sign In')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Forgot password?'));
    expect(screen.getByText('Reset Your Password')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Mobile OTP'));
    expect(screen.getByText('Send OTP')).toBeInTheDocument();

    render(
      <I18nProvider>
        <MemoryRouter>
          <AdminLoginPage />
        </MemoryRouter>
      </I18nProvider>
    );
    expect(screen.getByText('Administrator Portal Login')).toBeInTheDocument();
    expect(screen.getByText('Authenticate to Admin Console')).toBeInTheDocument();
  });

  it('enforces RequireMember and RequireAdmin route boundaries when Firebase is configured', () => {
    mockAuthState.isFirebaseConfigured = true;
    mockAuthState.user = { uid: 'member_1' };
    mockAuthState.role = 'BRIDE';
    mockAuthState.accountStatus = 'ACTIVE';
    mockAuthState.adminActive = false;

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin/login" element={<div>Admin Login Redirected</div>} />
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <div>Secret Admin Panel</div>
              </RequireAdmin>
            }
          />
          <Route
            path="/member"
            element={
              <RequireMember>
                <div>Member Dashboard Content</div>
              </RequireMember>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText('Secret Admin Panel')).not.toBeInTheDocument();
    expect(screen.getByText('Admin Login Redirected')).toBeInTheDocument();
  });

  it('renders ErrorBoundary fallback, ErrorState retry action, and Toast notifications', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onRetry = vi.fn();

    render(
      <ToastProvider>
        <ErrorBoundary>
          <Bomb explode />
        </ErrorBoundary>
        <ErrorState message="Network timeout" onRetry={onRetry} retryLabel="Retry Now" />
        <ToastHarness />
      </ToastProvider>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry Now'));
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('Trigger Toast'));
    await waitFor(() => {
      expect(screen.getByText('Saved successfully')).toBeInTheDocument();
    });
    spy.mockRestore();
  });

  it('validates startup Firebase environment configuration and detects incomplete/placeholder values', () => {
    const empty = validateFrontendFirebaseEnv({});
    expect(empty.configured).toBe(false);
    expect(empty.hasAnyValue).toBe(false);
    expect(empty.diagnosticMessage).toBeNull();

    const partial = validateFrontendFirebaseEnv({
      VITE_FIREBASE_API_KEY: 'AIzaRealKeyExample12345',
      VITE_FIREBASE_PROJECT_ID: 'your_project_id',
    });
    expect(partial.configured).toBe(false);
    expect(partial.diagnosticMessage).toContain('missing:');
    expect(partial.diagnosticMessage).toContain('placeholder values: VITE_FIREBASE_PROJECT_ID');

    const valid = validateFrontendFirebaseEnv({
      VITE_FIREBASE_API_KEY: 'AIzaRealKeyExample12345',
      VITE_FIREBASE_AUTH_DOMAIN: 'staging-example.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'staging-example',
      VITE_FIREBASE_STORAGE_BUCKET: 'staging-example.firebasestorage.app',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '1234567890',
      VITE_FIREBASE_APP_ID: '1:1234567890:web:abcdef',
    });
    expect(valid.configured).toBe(true);
    expect(valid.diagnosticMessage).toBeNull();
  });
});
