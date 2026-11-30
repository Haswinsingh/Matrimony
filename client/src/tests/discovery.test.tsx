import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../contexts/AuthContext';
import { AdvancedSearchPage } from '../pages/discovery/AdvancedSearchPage';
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

describe('Client Phase 7: Advanced Search & Discovery UI', () => {
  it('renders search filters and displays returned profiles', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 'p1',
            matrimonyId: 'TM202600002',
            gender: 'FEMALE',
            fullName: 'Divya',
            age: 26,
            heightCm: 162,
            religion: 'Hindu',
            caste: 'Mudaliar',
            motherTongue: 'Tamil',
            currentLocation: { city: 'Chennai', state: 'Tamil Nadu', country: 'India' },
            education: 'B.Tech',
            occupation: 'Software Engineer',
            annualIncomeInr: 1200000,
            photos: [],
            isVerified: true,
            membershipTier: 'FREE',
          },
        ],
        meta: { page: 1, totalPages: 1 },
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter>
          <AdvancedSearchPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('TM202600002')).toBeInTheDocument();
    });
    expect(screen.getByText('Advanced Partner Search')).toBeInTheDocument();
    expect(screen.getByText(/Divya/)).toBeInTheDocument();
  });
});
