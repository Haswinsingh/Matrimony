import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../contexts/AuthContext';
import { MainLayout } from '../layouts/MainLayout';
import { HomePage } from '../pages/HomePage';
import { AboutPage } from '../pages/public/AboutPage';
import { ContactPage } from '../pages/public/ContactPage';
import { MembershipPlansPage } from '../pages/public/MembershipPlansPage';

vi.mock('../services/api', () => ({
  setAccessToken: vi.fn(),
  getAccessToken: vi.fn(() => null),
  api: {
    post: vi.fn().mockRejectedValue(new Error('No session')),
    get: vi.fn().mockRejectedValue(new Error('No session')),
  },
}));

describe('Client Phase 4: Design System, Navigation, i18n & Public Pages', () => {
  it('renders homepage sections and switches between English and Tamil', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByText('Connecting Hearts, Honouring Tradition')).toBeInTheDocument();
    expect(screen.getByText('Recently Joined Profiles')).toBeInTheDocument();
    expect(screen.getByText('Featured Profiles')).toBeInTheDocument();

    const langButtons = screen.getAllByRole('button', { name: 'Switch language' });
    fireEvent.click(langButtons[0]);

    await waitFor(() => {
      expect(
        screen.getByText('இதயங்களை இணைத்து, பாரம்பரியத்தை போற்றுவோம்'),
      ).toBeInTheDocument();
    });

    // Switch back to English so subsequent tests start in English
    fireEvent.click(langButtons[0]);
    await waitFor(() => {
      expect(screen.getByText('Connecting Hearts, Honouring Tradition')).toBeInTheDocument();
    });
  });

  it('navigates across public pages (About & Membership Plans)', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/about']}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/about" element={<AboutPage />} />
              <Route path="/plans" element={<MembershipPlansPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByText('About Tamil Matrimony')).toBeInTheDocument();
    const plansLinks = screen.getAllByRole('link', { name: 'Membership Plans' });
    fireEvent.click(plansLinks[0]);

    await waitFor(() => {
      expect(screen.getByText('Most Popular')).toBeInTheDocument();
    });
  });

  it('validates contact form fields before submission', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/contact']}>
          <ContactPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));

    await waitFor(() => {
      expect(
        screen.getByText('Please enter your name (at least 2 characters)'),
      ).toBeInTheDocument();
    });
  });
});
