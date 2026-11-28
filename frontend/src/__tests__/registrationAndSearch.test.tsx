import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '@/i18n/I18nContext';
import { ProfileCard } from '@/components/ui/ProfileCard';
import { SearchPage } from '@/pages/member/SearchPage';
import { RegistrationWizardPage } from '@/features/registration/RegistrationWizardPage';

vi.mock('@/lib/firebase', () => ({
  functions: null,
  storage: null,
  auth: null,
  db: null,
  isFirebaseConfigured: false,
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    role: 'BRIDE',
    accountStatus: 'ACTIVE',
    adminActive: false,
    emailVerified: true,
    loading: false,
    isFirebaseConfigured: false,
    authNotice: null,
  }),
}));

describe('Stage 10 – Registration Wizard, Search Filters & Profile Card Privacy', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders 8-step Registration Wizard and validates Step 1 before advancing', async () => {
    render(
      <I18nProvider>
        <MemoryRouter>
          <RegistrationWizardPage />
        </MemoryRouter>
      </I18nProvider>
    );

    expect(screen.getByText('Matrimony Registration Wizard')).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 8')).toBeInTheDocument();

    // Clear fullName if prefilled and attempt next step -> validation message renders
    const nextBtn = screen.getByRole('button', { name: /Next/i });
    fireEvent.click(nextBtn);

    await waitFor(() => {
      expect(screen.getByText('Step 1 of 8')).toBeInTheDocument();
    });
  });

  it('renders SearchPage with filters, lazy-loaded thumbnails, and contact-protected ProfileCard actions', () => {
    const onToggleShortlist = vi.fn();
    const onSendContactRequest = vi.fn();
    const onViewProfile = vi.fn();

    render(
      <I18nProvider>
        <ProfileCard
          profile={{
            uid: 'u_100',
            matrimonyId: 'TM202600100',
            role: 'GROOM',
            gender: 'MALE',
            fullName: 'Aravind Subramanian',
            age: 29,
            heightCm: 175,
            heightLabel: `5'9" (175 cm)`,
            religion: 'Hindu',
            community: 'Tamil',
            caste: 'Mudaliar',
            motherTongue: 'Tamil',
            maritalStatus: 'NEVER_MARRIED',
            nativePlace: 'Madurai',
            nativeDistrict: 'Madurai',
            nativeState: 'Tamil Nadu',
            currentCity: 'Chennai',
            qualification: 'M.Tech',
            educationLevel: 'MASTERS',
            occupation: 'Software Architect',
            annualSalaryInr: 1800000,
            workLocation: 'Chennai',
            familyBackground: 'Nuclear',
            rasi: 'Mesham',
            nakshatra: 'Ashwini',
            lagnam: 'Mesham',
            hasHoroscopeDoc: true,
            mainPhotoUrl: 'https://example.com/photo.jpg',
            additionalPhotoUrls: [],
            isVerified: true,
            approvedAt: null,
            updatedAt: null,
          }}
          onToggleShortlist={onToggleShortlist}
          onSendContactRequest={onSendContactRequest}
          onViewProfile={onViewProfile}
        />
      </I18nProvider>
    );

    expect(screen.getByText('TM202600100')).toBeInTheDocument();
    expect(screen.getByText('Aravind Subramanian')).toBeInTheDocument();
    expect(screen.getByText('Protected')).toBeInTheDocument();

    const img = screen.getByAltText('Aravind Subramanian');
    expect(img).toHaveAttribute('loading', 'lazy');

    fireEvent.click(screen.getByLabelText('Shortlist profile'));
    expect(onToggleShortlist).toHaveBeenCalledWith('u_100');

    fireEvent.click(screen.getByTitle('Request Contact'));
    expect(onSendContactRequest).toHaveBeenCalledWith('u_100');

    render(
      <I18nProvider>
        <MemoryRouter>
          <SearchPage defaultLookingFor="BRIDE" />
        </MemoryRouter>
      </I18nProvider>
    );
    expect(screen.getByText('Discover Verified Profiles')).toBeInTheDocument();
  });
});
