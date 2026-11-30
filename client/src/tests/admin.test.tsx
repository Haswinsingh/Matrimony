import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../contexts/AuthContext';
import { AdminLayout } from '../layouts/AdminLayout';
import { AdminOverviewPage } from '../pages/admin/AdminOverviewPage';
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
            id: 'admin-1',
            matrimonyId: 'TM202600001',
            fullName: 'Chief Admin',
            role: 'SUPER_ADMIN',
            gender: 'MALE',
            isEmailVerified: true,
            isMobileVerified: true,
            registrationStep: 8,
            registrationCompleted: true,
          },
        },
      },
    }),
    get: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Client Phase 9: AdminLayout & AdminOverviewPage', () => {
  it('renders admin sidebar and live analytics cards', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        data: {
          stats: {
            totalMembers: 42,
            maleMembers: 20,
            femaleMembers: 22,
            pendingApprovals: 5,
            approvedProfiles: 35,
            rejectedProfiles: 2,
            suspendedMembers: 0,
            newRegistrations: 12,
            activeMemberships: 8,
            pendingReports: 1,
          },
          recentActivities: [],
        },
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverviewPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('42')).toBeInTheDocument();
    });

    expect(screen.getByText('Member Management')).toBeInTheDocument();
    expect(screen.getAllByText('Pending Approvals').length).toBeGreaterThan(0);
    expect(screen.getByText('Admin Management')).toBeInTheDocument();
  });
});
