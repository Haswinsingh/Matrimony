import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../contexts/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { OverviewPage } from '../pages/dashboard/OverviewPage';
import { api } from '../services/api';

vi.mock('../services/api', () => ({
  setAccessToken: vi.fn(),
  getAccessToken: vi.fn(() => 'mock-token'),
  api: {
    post: vi.fn().mockResolvedValue({
      data: {
        data: {
          accessToken: 'mock-token',
          user: {
            id: '1',
            matrimonyId: 'TM202600001',
            fullName: 'Ananya',
            role: 'USER',
            gender: 'FEMALE',
            isEmailVerified: true,
            isMobileVerified: true,
            registrationStep: 8,
            registrationCompleted: true,
          },
        },
      },
    }),
    get: vi.fn().mockResolvedValue({
      data: {
        data: {
          matrimonyId: 'TM202600001',
          fullName: 'Ananya',
          profileCompletion: 90,
          approvalStatus: 'PENDING',
          membershipTier: 'FREE',
          registrationCompleted: true,
          photos: [],
          privacySettings: { profileVisibility: 'MEMBERS_ONLY' },
          updatedAt: new Date().toISOString(),
        },
      },
    }),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Client Phase 6: Member Dashboard & Sidebar Navigation', () => {
  it('renders DashboardLayout sidebar items and OverviewPage stats', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        data: {
          matrimonyId: 'TM202600001',
          fullName: 'Ananya',
          profileCompletion: 90,
          approvalStatus: 'PENDING',
          membershipTier: 'FREE',
          registrationCompleted: true,
          photos: [],
          privacySettings: { profileVisibility: 'MEMBERS_ONLY' },
          updatedAt: new Date().toISOString(),
        },
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<OverviewPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Welcome, Ananya')).toBeInTheDocument();
    });

    expect(screen.getByText('90%')).toBeInTheDocument();
    expect(screen.getByText('Partner Preferences')).toBeInTheDocument();
    expect(screen.getByText('Privacy Settings')).toBeInTheDocument();
    expect(screen.getByText('Account Settings')).toBeInTheDocument();
  });
});
