import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../contexts/AuthContext';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import { api } from '../services/api';

vi.mock('../services/api', () => ({
  setAccessToken: vi.fn(),
  getAccessToken: vi.fn(() => null),
  api: {
    post: vi.fn(),
    get: vi.fn(),
  },
}));

describe('Client Phase 3: Auth UI & Route Protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.post).mockRejectedValue(new Error('No session'));
    vi.mocked(api.get).mockRejectedValue(new Error('No session'));
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div>Secret Dashboard</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Member Login')).toBeInTheDocument();
    });
    expect(screen.queryByText('Secret Dashboard')).not.toBeInTheDocument();
  });

  it('validates registration form password strength on submit', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/register']}>
          <RegisterPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    const submitBtn = screen.getByRole('button', { name: 'Create Account' });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('Full name is required')).toBeInTheDocument();
    });
  });

  it('submits Male portal login to /auth/login/male and redirects to /dashboard/male', async () => {
    vi.mocked(api.post).mockImplementation(async (url: string) => {
      if (url === '/auth/refresh') throw new Error('No session');
      if (url === '/auth/login/male') {
        return {
          data: {
            data: {
              accessToken: 'male-jwt',
              user: {
                id: 'u-male',
                matrimonyId: 'TM202600101',
                fullName: 'Karthik Rajan',
                role: 'USER',
                gender: 'MALE',
                isEmailVerified: true,
                isMobileVerified: false,
                registrationStep: 6,
                registrationCompleted: true,
              },
            },
          },
        };
      }
      throw new Error(`Unexpected POST ${url}`);
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login/male']}>
          <Routes>
            <Route
              path="/login/male"
              element={<LoginPage defaultPortal="MALE" lockedPortal />}
            />
            <Route path="/dashboard/male" element={<div>Male Dashboard Home</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    fireEvent.change(screen.getByLabelText(/Email or Mobile Number/i), {
      target: { value: 'karthik@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'StrongPassword@2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));

    await waitFor(() => {
      expect(screen.getByText('Male Dashboard Home')).toBeInTheDocument();
    });
  });

  it('blocks logged-in Male member from Female portal route with restriction notice', async () => {
    vi.mocked(api.post).mockImplementation(async (url: string) => {
      if (url === '/auth/refresh') {
        return {
          data: {
            data: {
              accessToken: 'male-jwt',
              user: {
                id: 'u-male',
                matrimonyId: 'TM202600101',
                fullName: 'Karthik Rajan',
                role: 'USER',
                gender: 'MALE',
                isEmailVerified: true,
                isMobileVerified: false,
                registrationStep: 6,
                registrationCompleted: true,
              },
            },
          },
        };
      }
      throw new Error(`Unexpected POST ${url}`);
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard/female']}>
          <Routes>
            <Route element={<ProtectedRoute allowedGenders={['FEMALE']} />}>
              <Route path="/dashboard/female" element={<div>Female Secret Portal</div>} />
            </Route>
            <Route path="/dashboard/male" element={<div>Male Dashboard Home</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Portal Access Restricted')).toBeInTheDocument();
    });
    expect(screen.queryByText('Female Secret Portal')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Male Member Dashboard/i })).toHaveAttribute(
      'href',
      '/dashboard/male',
    );
  });
});
