import { Printer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/Button';

export interface PlanetaryPositionItem {
  planet: string;
  rasi: string;
}

interface HoroscopeChartProps {
  rasi: string;
  nakshatra: string;
  lagnam?: string;
  dosham: string;
  birthDate: string;
  birthTime: string;
  birthPlace: string;
  planetaryPositions?: PlanetaryPositionItem[];
}

// Traditional South Indian Rasi Chart clockwise layout (4x4 outer ring)
const SOUTH_INDIAN_GRID: Array<Array<string | 'CENTER'>> = [
  ['MEENA', 'MESHA', 'RISHABA', 'MITHUNA'],
  ['KUMBHA', 'CENTER', 'CENTER', 'KATAKA'],
  ['MAKARA', 'CENTER', 'CENTER', 'SIMHA'],
  ['DHANUS', 'VRISCHIKA', 'THULA', 'KANNI'],
];

export function HoroscopeChart({
  rasi,
  nakshatra,
  lagnam,
  dosham,
  birthDate,
  birthTime,
  birthPlace,
  planetaryPositions = [],
}: HoroscopeChartProps) {
  const { t } = useTranslation();

  const planetsInRasi = (rasiName: string) =>
    planetaryPositions.filter((p) => p.rasi === rasiName).map((p) => p.planet);

  return (
    <div className="bg-white rounded-2xl border border-[#D4AF37]/40 p-5 sm:p-7 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#6B1D2F]">
            {t('horoscope.chartTitle')}
          </h2>
          <p className="text-xs text-[#221F1F]/70">{t('horoscope.chartSubtitle')}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.print()}
          className="print:hidden"
        >
          <Printer className="w-4 h-4" />
          <span>{t('horoscope.printChart')}</span>
        </Button>
      </div>

      {/* 4x4 South Indian Rasi Grid */}
      <div className="grid grid-cols-4 border-2 border-[#6B1D2F] rounded-xl overflow-hidden bg-[#FAF6F0]">
        {SOUTH_INDIAN_GRID.map((row, rIdx) =>
          row.map((cell, cIdx) => {
            if (cell === 'CENTER') {
              // Render single merged 2x2 center panel at (1,1)
              if (rIdx === 1 && cIdx === 1) {
                return (
                  <div
                    key="center-panel"
                    className="col-span-2 row-span-2 bg-white border border-[#D4AF37]/40 p-3 sm:p-4 flex flex-col justify-center items-center text-center space-y-1.5"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B1D2F]">
                      {t('horoscope.rasiChartCenter')}
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-[#221F1F]">
                      {t(`horoscope.rasis.${rasi}`)}
                    </p>
                    <p className="text-xs text-[#6B1D2F]">
                      {t(`horoscope.nakshatras.${nakshatra}`)}
                    </p>
                    {lagnam && (
                      <p className="text-[11px] text-[#221F1F]/75">
                        {t('horoscope.lagnam')}: {lagnam}
                      </p>
                    )}
                    <p className="text-[11px] text-[#221F1F]/75">
                      {t(`horoscope.doshams.${dosham}`)}
                    </p>
                    <p className="text-[11px] text-stone-500 pt-1">
                      {birthDate} • {birthTime} • {birthPlace}
                    </p>
                  </div>
                );
              }
              return null;
            }

            const isMoonRasi = cell === rasi;
            const planets = planetsInRasi(cell);

            return (
              <div
                key={cell}
                className={`min-h-[84px] sm:min-h-[104px] border border-[#D4AF37]/40 p-2 flex flex-col justify-between ${
                  isMoonRasi ? 'bg-[#6B1D2F]/10' : 'bg-[#FAF6F0]'
                }`}
              >
                <span className="text-[10px] sm:text-[11px] font-semibold text-[#6B1D2F] leading-tight">
                  {t(`horoscope.rasis.${cell}`)}
                </span>

                <div className="flex flex-wrap gap-1 mt-1">
                  {isMoonRasi && (
                    <span className="px-1.5 py-0.5 rounded bg-[#6B1D2F] text-white text-[10px] font-medium">
                      {t('horoscope.moonMark')}
                    </span>
                  )}
                  {planets.map((pl) => (
                    <span
                      key={pl}
                      className="px-1.5 py-0.5 rounded bg-[#D4AF37]/30 text-[#221F1F] text-[10px] font-medium"
                    >
                      {t(`horoscope.planets.${pl}`)}
                    </span>
                  ))}
                </div>
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}
