import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HoroscopeChart } from '../components/horoscope/HoroscopeChart';
import { HoroscopeComparison } from '../components/horoscope/HoroscopeComparison';

describe('Client Phase 8: South Indian HoroscopeChart & Porutham Comparison', () => {
  it('renders 12 South Indian Rasi houses and planetary positions', () => {
    render(
      <HoroscopeChart
        rasi="RISHABA"
        nakshatra="ROHINI"
        lagnam="Simha"
        dosham="NONE"
        birthDate="1998-01-10"
        birthTime="06:30 AM"
        birthPlace="Chennai"
        planetaryPositions={[{ planet: 'SURYAN', rasi: 'DHANUS' }]}
      />,
    );

    expect(screen.getByText('South Indian Horoscope Chart (Rasi)')).toBeInTheDocument();
    expect(screen.getByText('Suryan (Sun)')).toBeInTheDocument();
    expect(screen.getByText('Print Summary')).toBeInTheDocument();
  });

  it('renders unavailable notice when horoscope details are missing', () => {
    render(
      <HoroscopeComparison
        report={{
          target: {
            userId: '2',
            matrimonyId: 'TM202600002',
            fullName: 'Karthik',
            gender: 'MALE',
          },
          brideHoroscope: null,
          groomHoroscope: { rasi: 'MESHA', nakshatra: 'ASHWINI', dosham: 'NONE' },
          porutham: {
            status: 'UNAVAILABLE',
            compatibleCount: 0,
            totalEvaluated: 0,
            missingInformation: ['Bride Rasi and Nakshatra are required'],
            results: [],
            compatibleCriteria: [],
            incompatibleCriteria: [],
            summary: 'Compatibility calculation is unavailable due to missing horoscope details.',
            disclaimer: 'Traditional Tamil Porutham rules are provided for cultural reference only.',
          },
        }}
      />,
    );

    expect(screen.getByText('Compatibility Calculation Unavailable')).toBeInTheDocument();
    expect(screen.getByText('Bride Rasi and Nakshatra are required')).toBeInTheDocument();
  });
});
