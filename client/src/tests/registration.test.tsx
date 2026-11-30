import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { RegistrationWizard } from '../components/registration/RegistrationWizard';
import { AuthProvider } from '../contexts/AuthContext';
import { api } from '../services/api';

vi.mock('../services/api', () => ({
  setAccessToken: vi.fn(),
  getAccessToken: vi.fn(() => 'mock-token'),
  api: {
    post: vi.fn(),
    get: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Client Phase 5: RegistrationWizard', () => {
  it('loads registration status, displays StepProgress, and validates Step 2', async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: {
        data: {
          matrimonyId: 'TM202600001',
          fullName: 'Ananya',
          gender: 'FEMALE',
          registrationStep: 2,
          registrationCompleted: false,
          approvalStatus: 'PENDING',
          profileCompletion: 15,
          photos: [],
          termsAccepted: false,
        },
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter>
          <RegistrationWizard />
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Step 2 of 8/)).toBeInTheDocument();
    });

    expect(screen.getByText('15% Complete')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Save & Continue' }));

    await waitFor(() => {
      expect(screen.getByText('Date of birth is required')).toBeInTheDocument();
    });
  });
});
