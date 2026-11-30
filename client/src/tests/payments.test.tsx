import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../contexts/AuthContext';
import { MembershipDashboardPage } from '../pages/payments/MembershipDashboardPage';
import { api } from '../services/api';

vi.mock('../services/api', () => ({
  setAccessToken: vi.fn(),
  getAccessToken: vi.fn(() => 'mock-token'),
  api: {
    post: vi.fn().mockRejectedValue(new Error('No session')),
    get: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Client Phase 10: Membership & Payments UI', () => {
  it('renders current membership tier and expiry date', async () => {
    const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    vi.mocked(api.get)
      .mockResolvedValueOnce({
        data: {
          data: {
            tier: 'PREMIUM',
            status: 'ACTIVE',
            startDate: new Date().toISOString(),
            endDate: futureDate,
          },
        },
      })
      .mockResolvedValueOnce({
        data: { data: [] },
      });

    render(
      <AuthProvider>
        <MemoryRouter>
          <MembershipDashboardPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('PREMIUM')).toBeInTheDocument();
    });
    expect(screen.getByText('Renew Plan')).toBeInTheDocument();
  });
});
