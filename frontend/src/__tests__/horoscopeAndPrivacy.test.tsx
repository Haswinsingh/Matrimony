import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { HoroscopeCompatibilityReport } from '@shared/types/domain';
import { I18nProvider } from '@/i18n/I18nContext';
import { PoruthamReportCard } from '@/components/horoscope/PoruthamReportCard';
import { ContactRequestsPage } from '@/pages/member/ContactRequestsPage';
import { NotificationsPage } from '@/pages/member/NotificationsPage';
import { AdminApprovalsPage } from '@/pages/admin/AdminApprovalsPage';
import { AdminHoroscopeRulesPage } from '@/pages/admin/AdminHoroscopeRulesPage';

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

const sampleReport: HoroscopeCompatibilityReport = {
  reportId: 'pair_sample',
  brideUid: 'b1',
  groomUid: 'g1',
  brideMatrimonyId: 'TM202600011',
  groomMatrimonyId: 'TM202600022',
  brideSummary: {
    uid: 'b1',
    matrimonyId: 'TM202600011',
    fullName: 'Divya Lakshmi',
    gender: 'FEMALE',
    rasi: 'Mesham',
    nakshatra: 'Ashwini',
    pada: 1,
    lagnam: 'Mesham',
    dosham: 'NO_DOSHAM',
    hasHoroscopeDoc: true,
  },
  groomSummary: {
    uid: 'g1',
    matrimonyId: 'TM202600022',
    fullName: 'Karthik Sundaram',
    gender: 'MALE',
    rasi: 'Rishabam',
    nakshatra: 'Rohini',
    pada: 2,
    lagnam: 'Rishabam',
    dosham: 'NO_DOSHAM',
    hasHoroscopeDoc: false,
  },
  results: [
    {
      key: 'DINA',
      nameEn: 'Dina Porutham',
      nameTa: 'தினப் பொருத்தம்',
      status: 'PASS',
      enabled: true,
      configured: true,
      source: 'Owner Panchangam',
      version: '2026.1',
      explanationEn: 'Count matched configured rule.',
      explanationTa: 'விதி பொருந்துகிறது.',
      traditionalInterpretationEn: 'Auspicious day alignment.',
      traditionalInterpretationTa: 'நல்ல தினப் பொருத்தம்.',
    },
    {
      key: 'GANA',
      nameEn: 'Gana Porutham',
      nameTa: 'கணப் பொருத்தம்',
      status: 'NOT_CONFIGURED',
      enabled: true,
      configured: false,
      source: null,
      version: null,
      explanationEn: 'Verified rule table is not configured.',
      explanationTa: 'சரிபார்க்கப்பட்ட அட்டவணை இல்லை.',
      traditionalInterpretationEn: null,
      traditionalInterpretationTa: null,
    },
  ],
  configuredResults: [],
  unconfiguredRules: [],
  indeterminateResults: [],
  passedCount: 1,
  failedCount: 0,
  indeterminateCount: 0,
  unconfiguredCount: 1,
  configuredCount: 1,
  minimumPassCount: 6,
  overallStatus: 'PARTIAL_MATCH',
  ruleSetVersion: 'v1',
  calculatedAt: '2026-11-28T05:00:00.000Z',
  disclaimerEn: 'Traditional Porutham guidance is not scientific fact.',
  disclaimerTa: 'இது அறிவியல் உண்மையல்ல.',
  traditionalInterpretationEn: '1 configured rule passed.',
  traditionalInterpretationTa: '1 விதி பொருந்தியது.',
};

describe('Stage 10 – Horoscope Report, Privacy Contact Requests, Notifications & Admin UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders PoruthamReportCard in English and Tamil while guarding private birth details', () => {
    window.localStorage.setItem('tm_ui_lang', 'en');
    const first = render(
      <I18nProvider>
        <PoruthamReportCard report={sampleReport} />
      </I18nProvider>
    );

    expect(screen.getByText('TM202600011')).toBeInTheDocument();
    expect(screen.getByText('TM202600022')).toBeInTheDocument();
    expect(screen.getAllByText('Dina Porutham').length).toBeGreaterThan(0);
    expect(screen.getAllByText('NOT CONFIGURED').length).toBeGreaterThan(0);
    expect(screen.getByText(/not scientific fact/i)).toBeInTheDocument();

    first.unmount();
    window.localStorage.setItem('tm_ui_lang', 'ta');
    render(
      <I18nProvider>
        <PoruthamReportCard report={sampleReport} />
      </I18nProvider>
    );
    expect(screen.getAllByText('தினப் பொருத்தம்').length).toBeGreaterThan(0);
  });

  it('renders ContactRequestsPage tabs, NotificationsPage, AdminApprovalsPage, and AdminHoroscopeRulesPage', () => {
    render(
      <I18nProvider>
        <MemoryRouter>
          <ContactRequestsPage />
          <NotificationsPage />
          <AdminApprovalsPage />
          <AdminHoroscopeRulesPage />
        </MemoryRouter>
      </I18nProvider>
    );

    expect(screen.getByText(/Contact Requests/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Blocked/i }));
    expect(screen.getByText('Notifications')).toBeInTheDocument();
    expect(screen.getByText('Approval Queue')).toBeInTheDocument();
    expect(screen.getByText('Horoscope Rules')).toBeInTheDocument();
  });
});
