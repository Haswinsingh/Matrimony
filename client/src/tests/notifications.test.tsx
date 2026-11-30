import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../contexts/AuthContext';
import { NotificationCenterPage } from '../pages/notifications/NotificationCenterPage';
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

describe('Client Phase 11: Notification Center UI', () => {
  it('renders notifications list and mark-all-read action', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 'n1',
            type: 'PROFILE_APPROVED',
            category: 'ACCOUNT',
            title: 'Profile Approved',
            message: 'Your Matrimony profile is now approved.',
            isRead: false,
            createdAt: new Date().toISOString(),
          },
        ],
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter>
          <NotificationCenterPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Profile Approved')).toBeInTheDocument();
    });
    expect(screen.getByText('Mark all as read')).toBeInTheDocument();
  });
});
