import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { HoroscopeHouse } from '@shared/types/domain';
import { HOROSCOPE_PLANETS, SOUTH_INDIAN_HOUSES } from '@/lib/constants';
import { useI18n } from '@/i18n/I18nContext';
import { Badge } from '@/components/ui/Badge';

interface SouthIndianChartProps {
  title: string;
  subtitle?: string;
  houses: HoroscopeHouse[];
  editable?: boolean;
  onChange?: (updated: HoroscopeHouse[]) => void;
}

export function createEmptyHoroscopeHouses(): HoroscopeHouse[] {
  return Array.from({ length: 12 }, (_, houseIndex) => ({
    houseIndex,
    planets: [],
  }));
}

export const SouthIndianChart: React.FC<SouthIndianChartProps> = ({
  title,
  subtitle,
  houses,
  editable = false,
  onChange,
}) => {
  const { lang, t } = useI18n();
  const [selectedHouse, setSelectedHouse] = useState<number | null>(null);

  const getHousePlanets = (houseIndex: number) =>
    houses.find((h) => h.houseIndex === houseIndex)?.planets ?? [];

  const togglePlanetInHouse = (houseIndex: number, planetCode: string) => {
    if (!editable || !onChange) return;
    const base = houses.length === 12 ? houses : createEmptyHoroscopeHouses();
    const updated = base.map((h) => {
      if (h.houseIndex !== houseIndex) return h;
      const exists = h.planets.includes(planetCode);
      return {
        ...h,
        planets: exists
          ? h.planets.filter((p) => p !== planetCode)
          : [...h.planets, planetCode],
      };
    });
    onChange(updated);
  };

  const activeSlot = SOUTH_INDIAN_HOUSES.find((s) => s.houseIndex === selectedHouse);

  return (
    <div className="space-y-3">
      {/* 4x4 Traditional South Indian Square Grid */}
      <div className="relative mx-auto max-w-md aspect-square border-2 border-maroon-700 dark:border-gold-400 bg-warm-white dark:bg-stone-900 rounded-lg overflow-hidden shadow-card">
        <div className="grid grid-cols-4 grid-rows-4 h-full w-full">
          {Array.from({ length: 16 }).map((_, cellIdx) => {
            const row = Math.floor(cellIdx / 4);
            const col = cellIdx % 4;

            // Center 2x2 block: render only at (1,1) spanning 2x2
            if (row >= 1 && row <= 2 && col >= 1 && col <= 2) {
              if (row === 1 && col === 1) {
                return (
                  <div
                    key="center-block"
                    className="col-span-2 row-span-2 border border-maroon-700/40 dark:border-gold-400/40 bg-warm-cream/80 dark:bg-stone-800/70 flex flex-col items-center justify-center p-3 text-center"
                  >
                    <span className="font-serif text-base sm:text-lg font-bold text-maroon-700 dark:text-gold-300">
                      {title}
                    </span>
                    {subtitle && (
                      <span className="mt-1 text-[11px] text-charcoal-muted dark:text-stone-300">
                        {subtitle}
                      </span>
                    )}
                    {editable && (
                      <span className="mt-2 text-[10px] text-charcoal-light dark:text-stone-400 leading-tight">
                        {t.horoscope.clickHouseHint}
                      </span>
                    )}
                  </div>
                );
              }
              return null;
            }

            const slot = SOUTH_INDIAN_HOUSES.find((s) => s.row === row && s.col === col);
            if (!slot) return null;
            const planets = getHousePlanets(slot.houseIndex);
            const isSelected = selectedHouse === slot.houseIndex;

            return (
              <button
                key={slot.houseIndex}
                type="button"
                disabled={!editable}
                onClick={() => editable && setSelectedHouse(slot.houseIndex)}
                className={`border border-maroon-700/40 dark:border-gold-400/40 p-1.5 flex flex-col justify-between text-left transition ${
                  editable
                    ? 'hover:bg-maroon-50 dark:hover:bg-stone-800 cursor-pointer'
                    : 'cursor-default'
                } ${isSelected ? 'ring-2 ring-inset ring-gold-500 bg-gold-50/70 dark:bg-gold-700/20' : ''}`}
              >
                <span className="text-[9px] sm:text-[10px] font-medium text-charcoal-light dark:text-stone-400 truncate w-full">
                  {lang === 'ta' ? slot.signTa : slot.signEn}
                </span>
                <div className="flex flex-wrap gap-0.5 justify-center items-center my-auto">
                  {planets.length === 0 ? (
                    <span className="text-[10px] text-stone-300 dark:text-stone-700">—</span>
                  ) : (
                    planets.map((p) => (
                      <span
                        key={p}
                        className="rounded bg-maroon-700 text-gold-200 dark:bg-gold-400 dark:text-maroon-900 px-1 py-0.5 text-[9px] sm:text-[10px] font-bold leading-none"
                      >
                        {p}
                      </span>
                    ))
                  )}
                </div>
                <span className="text-[8px] text-stone-400 self-end">#{slot.houseIndex + 1}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Planet selector popover panel when a house is active */}
      {editable && activeSlot && (
        <div className="mx-auto max-w-md rounded-xl border border-gold-400/50 bg-warm-cream/80 dark:bg-stone-900 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-maroon-700 dark:text-gold-300">
              {t.horoscope.selectPlanetsForHouse}: #{activeSlot.houseIndex + 1} (
              {lang === 'ta' ? activeSlot.signTa : activeSlot.signEn})
            </span>
            <button
              type="button"
              onClick={() => setSelectedHouse(null)}
              className="text-charcoal-light hover:text-charcoal p-0.5"
              aria-label="Close house editor"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {HOROSCOPE_PLANETS.map((planet) => {
              const active = getHousePlanets(activeSlot.houseIndex).includes(planet.value);
              return (
                <button
                  key={planet.value}
                  type="button"
                  onClick={() => togglePlanetInHouse(activeSlot.houseIndex, planet.value)}
                  className={`rounded-lg border px-2 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-maroon-700 text-white border-maroon-700'
                      : 'bg-white dark:bg-stone-800 border-stone-300 dark:border-stone-700 text-charcoal dark:text-stone-200'
                  }`}
                >
                  {lang === 'ta' ? planet.ta : planet.en}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-1 pt-1">
            {getHousePlanets(activeSlot.houseIndex).map((p) => (
              <Badge key={p} variant="gold">
                {p}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
