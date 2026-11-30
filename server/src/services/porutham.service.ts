import { TAMIL_NAKSHATRAS, TAMIL_RASIS } from '../models';

export type RasiName = (typeof TAMIL_RASIS)[number];
export type NakshatraName = (typeof TAMIL_NAKSHATRAS)[number];

export interface HoroscopeComparableInput {
  rasi?: RasiName;
  nakshatra?: NakshatraName;
  dosham?: string;
}

export interface PoruthamRuleResult {
  key:
    | 'DINA'
    | 'GANA'
    | 'MAHENDRA'
    | 'STHREE_DEERGHA'
    | 'YONI'
    | 'RASI'
    | 'RASI_ATHIPATHI'
    | 'VASYA'
    | 'RAJJU'
    | 'VEDHA';
  name: string;
  compatible: boolean | null;
  rating: 'COMPATIBLE' | 'INCOMPATIBLE' | 'UNAVAILABLE';
  explanation: string;
  methodology: string;
}

export interface TenPoruthamReport {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  compatibleCount: number;
  totalEvaluated: number;
  missingInformation: string[];
  results: PoruthamRuleResult[];
  compatibleCriteria: string[];
  incompatibleCriteria: string[];
  summary: string;
  disclaimer: string;
}

type GanaType = 'DEVA' | 'MANUSHYA' | 'RAKSHASA';
type RajjuType = 'PAADHA' | 'KATI' | 'NABHI' | 'KANDA' | 'SIRO';
type YoniAnimal =
  | 'HORSE'
  | 'ELEPHANT'
  | 'SHEEP'
  | 'SERPENT'
  | 'DOG'
  | 'CAT'
  | 'RAT'
  | 'COW'
  | 'BUFFALO'
  | 'TIGER'
  | 'DEER'
  | 'MONKEY'
  | 'MONGOOSE'
  | 'LION';

const NAKSHATRA_GANA: Record<NakshatraName, GanaType> = {
  ASHWINI: 'DEVA',
  BHARANI: 'MANUSHYA',
  KRITHIKA: 'RAKSHASA',
  ROHINI: 'MANUSHYA',
  MRIGASHIRA: 'DEVA',
  THIRUVATHIRAI: 'MANUSHYA',
  PUNARVASU: 'DEVA',
  POOSAM: 'DEVA',
  AYILYAM: 'RAKSHASA',
  MAGAM: 'RAKSHASA',
  POORAM: 'MANUSHYA',
  UTHIRAM: 'MANUSHYA',
  HASTHAM: 'DEVA',
  CHITHIRAI: 'RAKSHASA',
  SWATHI: 'DEVA',
  VISAGAM: 'RAKSHASA',
  ANUSHAM: 'DEVA',
  KETTAI: 'RAKSHASA',
  MOOLAM: 'RAKSHASA',
  POORADAM: 'MANUSHYA',
  UTHIRADAM: 'MANUSHYA',
  THIRUVONAM: 'DEVA',
  AVITTAM: 'RAKSHASA',
  SATHAYAM: 'RAKSHASA',
  POORATTATHI: 'MANUSHYA',
  UTHIRATTATHI: 'MANUSHYA',
  REVATHI: 'DEVA',
};

const NAKSHATRA_RAJJU: Record<NakshatraName, RajjuType> = {
  ASHWINI: 'PAADHA',
  AYILYAM: 'PAADHA',
  MAGAM: 'PAADHA',
  KETTAI: 'PAADHA',
  MOOLAM: 'PAADHA',
  REVATHI: 'PAADHA',
  BHARANI: 'KATI',
  POOSAM: 'KATI',
  POORAM: 'KATI',
  ANUSHAM: 'KATI',
  POORADAM: 'KATI',
  UTHIRATTATHI: 'KATI',
  KRITHIKA: 'NABHI',
  PUNARVASU: 'NABHI',
  UTHIRAM: 'NABHI',
  VISAGAM: 'NABHI',
  UTHIRADAM: 'NABHI',
  POORATTATHI: 'NABHI',
  ROHINI: 'KANDA',
  THIRUVATHIRAI: 'KANDA',
  HASTHAM: 'KANDA',
  SWATHI: 'KANDA',
  THIRUVONAM: 'KANDA',
  SATHAYAM: 'KANDA',
  MRIGASHIRA: 'SIRO',
  CHITHIRAI: 'SIRO',
  AVITTAM: 'SIRO',
};

const NAKSHATRA_YONI: Record<NakshatraName, YoniAnimal> = {
  ASHWINI: 'HORSE',
  BHARANI: 'ELEPHANT',
  KRITHIKA: 'SHEEP',
  ROHINI: 'SERPENT',
  MRIGASHIRA: 'SERPENT',
  THIRUVATHIRAI: 'DOG',
  PUNARVASU: 'CAT',
  POOSAM: 'SHEEP',
  AYILYAM: 'CAT',
  MAGAM: 'RAT',
  POORAM: 'RAT',
  UTHIRAM: 'COW',
  HASTHAM: 'BUFFALO',
  CHITHIRAI: 'TIGER',
  SWATHI: 'BUFFALO',
  VISAGAM: 'TIGER',
  ANUSHAM: 'DEER',
  KETTAI: 'DEER',
  MOOLAM: 'DOG',
  POORADAM: 'MONKEY',
  UTHIRADAM: 'MONGOOSE',
  THIRUVONAM: 'MONKEY',
  AVITTAM: 'LION',
  SATHAYAM: 'HORSE',
  POORATTATHI: 'LION',
  UTHIRATTATHI: 'COW',
  REVATHI: 'ELEPHANT',
};

const YONI_ENEMIES: Array<[YoniAnimal, YoniAnimal]> = [
  ['COW', 'TIGER'],
  ['ELEPHANT', 'LION'],
  ['HORSE', 'BUFFALO'],
  ['DOG', 'DEER'],
  ['RAT', 'CAT'],
  ['SERPENT', 'MONGOOSE'],
  ['MONKEY', 'SHEEP'],
];

const VEDHA_PAIRS: Array<[NakshatraName, NakshatraName]> = [
  ['ASHWINI', 'KETTAI'],
  ['BHARANI', 'ANUSHAM'],
  ['KRITHIKA', 'VISAGAM'],
  ['ROHINI', 'SWATHI'],
  ['THIRUVATHIRAI', 'THIRUVONAM'],
  ['PUNARVASU', 'UTHIRADAM'],
  ['POOSAM', 'POORADAM'],
  ['AYILYAM', 'MOOLAM'],
  ['MAGAM', 'REVATHI'],
  ['POORAM', 'UTHIRATTATHI'],
  ['UTHIRAM', 'POORATTATHI'],
  ['HASTHAM', 'SATHAYAM'],
];

const RASI_LORD: Record<RasiName, string> = {
  MESHA: 'SEVVA',
  RISHABA: 'SUKRAN',
  MITHUNA: 'BUDHAN',
  KATAKA: 'CHANDRAN',
  SIMHA: 'SURYAN',
  KANNI: 'BUDHAN',
  THULA: 'SUKRAN',
  VRISCHIKA: 'SEVVA',
  DHANUS: 'GURU',
  MAKARA: 'SANI',
  KUMBHA: 'SANI',
  MEENA: 'GURU',
};

const PLANET_FRIENDS: Record<string, string[]> = {
  SURYAN: ['CHANDRAN', 'SEVVA', 'GURU'],
  CHANDRAN: ['SURYAN', 'BUDHAN'],
  SEVVA: ['SURYAN', 'CHANDRAN', 'GURU'],
  BUDHAN: ['SURYAN', 'SUKRAN'],
  GURU: ['SURYAN', 'CHANDRAN', 'SEVVA'],
  SUKRAN: ['BUDHAN', 'SANI'],
  SANI: ['BUDHAN', 'SUKRAN'],
};

const VASYA_MAP: Record<RasiName, RasiName[]> = {
  MESHA: ['SIMHA', 'VRISCHIKA'],
  RISHABA: ['KATAKA', 'THULA'],
  MITHUNA: ['KANNI'],
  KATAKA: ['VRISCHIKA', 'DHANUS'],
  SIMHA: ['THULA'],
  KANNI: ['MITHUNA', 'MEENA'],
  THULA: ['MAKARA', 'KANNI'],
  VRISCHIKA: ['KATAKA'],
  DHANUS: ['MEENA'],
  MAKARA: ['MESHA', 'KUMBHA'],
  KUMBHA: ['MESHA'],
  MEENA: ['MAKARA'],
};

/**
 * Evaluates Traditional Tamil 10-Porutham rules between Bride and Groom horoscopes.
 * Uses documented Tamil Panchangam star/rasi tables. Never invents data if missing.
 */
export function evaluateTenPorutham(
  bride: HoroscopeComparableInput | null,
  groom: HoroscopeComparableInput | null,
): TenPoruthamReport {
  const missingInformation: string[] = [];
  if (!bride?.rasi || !bride?.nakshatra) {
    missingInformation.push('Bride Rasi and Nakshatra are required');
  }
  if (!groom?.rasi || !groom?.nakshatra) {
    missingInformation.push('Groom Rasi and Nakshatra are required');
  }

  const disclaimer =
    'Traditional Tamil Porutham rules are provided for cultural reference only and are not scientifically validated predictions.';

  if (missingInformation.length > 0 || !bride?.rasi || !bride?.nakshatra || !groom?.rasi || !groom?.nakshatra) {
    return {
      status: 'UNAVAILABLE',
      compatibleCount: 0,
      totalEvaluated: 0,
      missingInformation,
      results: [],
      compatibleCriteria: [],
      incompatibleCriteria: [],
      summary: 'Compatibility calculation is unavailable due to missing horoscope details.',
      disclaimer,
    };
  }

  const bStarIdx = TAMIL_NAKSHATRAS.indexOf(bride.nakshatra);
  const gStarIdx = TAMIL_NAKSHATRAS.indexOf(groom.nakshatra);
  const starDiff = ((gStarIdx - bStarIdx + 27) % 27) + 1;

  const bRasiIdx = TAMIL_RASIS.indexOf(bride.rasi);
  const gRasiIdx = TAMIL_RASIS.indexOf(groom.rasi);
  const rasiDiff = ((gRasiIdx - bRasiIdx + 12) % 12) + 1;

  const results: PoruthamRuleResult[] = [];

  // 1. Dina Porutham
  const dinaRem = starDiff % 9;
  const dinaOk = [2, 4, 6, 8, 0].includes(dinaRem);
  results.push({
    key: 'DINA',
    name: 'Dina Porutham',
    compatible: dinaOk,
    rating: dinaOk ? 'COMPATIBLE' : 'INCOMPATIBLE',
    explanation: `Star count from Bride to Groom is ${starDiff} (remainder ${dinaRem === 0 ? 9 : dinaRem} mod 9).`,
    methodology: 'Traditional rule: count from Bride Nakshatra to Groom Nakshatra mod 9; remainders 2, 4, 6, 8, 9 are compatible.',
  });

  // 2. Gana Porutham
  const bGana = NAKSHATRA_GANA[bride.nakshatra];
  const gGana = NAKSHATRA_GANA[groom.nakshatra];
  const ganaOk =
    bGana === gGana || (bGana !== 'RAKSHASA' && gGana !== 'RAKSHASA');
  results.push({
    key: 'GANA',
    name: 'Gana Porutham',
    compatible: ganaOk,
    rating: ganaOk ? 'COMPATIBLE' : 'INCOMPATIBLE',
    explanation: `Bride Gana: ${bGana}, Groom Gana: ${gGana}.`,
    methodology: 'Traditional rule: identical Gana or Deva–Manushya pairing is compatible; Rakshasa with Deva/Manushya is avoided.',
  });

  // 3. Mahendra Porutham
  const mahendraOk = [4, 7, 10, 13, 16, 19, 22, 25].includes(starDiff);
  results.push({
    key: 'MAHENDRA',
    name: 'Mahendra Porutham',
    compatible: mahendraOk,
    rating: mahendraOk ? 'COMPATIBLE' : 'INCOMPATIBLE',
    explanation: `Star count from Bride to Groom is ${starDiff}.`,
    methodology: 'Traditional rule: compatible when Groom star is 4th, 7th, 10th, 13th, 16th, 19th, 22nd, or 25th from Bride star.',
  });

  // 4. Sthree Deergha Porutham
  const sthreeOk = starDiff > 13;
  results.push({
    key: 'STHREE_DEERGHA',
    name: 'Sthree Deergha Porutham',
    compatible: sthreeOk,
    rating: sthreeOk ? 'COMPATIBLE' : 'INCOMPATIBLE',
    explanation: `Star count from Bride to Groom is ${starDiff} (threshold > 13).`,
    methodology: 'Traditional rule: compatible when Groom Nakshatra is more than 13 stars ahead of Bride Nakshatra.',
  });

  // 5. Yoni Porutham
  const bYoni = NAKSHATRA_YONI[bride.nakshatra];
  const gYoni = NAKSHATRA_YONI[groom.nakshatra];
  const isEnemyYoni = YONI_ENEMIES.some(
    ([a, b]) => (a === bYoni && b === gYoni) || (a === gYoni && b === bYoni),
  );
  const yoniOk = !isEnemyYoni;
  results.push({
    key: 'YONI',
    name: 'Yoni Porutham',
    compatible: yoniOk,
    rating: yoniOk ? 'COMPATIBLE' : 'INCOMPATIBLE',
    explanation: `Bride Yoni: ${bYoni}, Groom Yoni: ${gYoni}.`,
    methodology: 'Traditional rule: compatible unless the two Nakshatra animal Yonis are mutually inimical pairs.',
  });

  // 6. Rasi Porutham
  const rasiOk = [1, 7, 9, 10, 11, 12].includes(rasiDiff);
  results.push({
    key: 'RASI',
    name: 'Rasi Porutham',
    compatible: rasiOk,
    rating: rasiOk ? 'COMPATIBLE' : 'INCOMPATIBLE',
    explanation: `Rasi count from Bride (${bride.rasi}) to Groom (${groom.rasi}) is ${rasiDiff}.`,
    methodology: 'Traditional rule: compatible when Groom Rasi is 1st, 7th, 9th, 10th, 11th, or 12th from Bride Rasi.',
  });

  // 7. Rasi Athipathi Porutham
  const bLord = RASI_LORD[bride.rasi];
  const gLord = RASI_LORD[groom.rasi];
  const athipathiOk =
    bLord === gLord ||
    PLANET_FRIENDS[bLord]?.includes(gLord) ||
    PLANET_FRIENDS[gLord]?.includes(bLord);
  results.push({
    key: 'RASI_ATHIPATHI',
    name: 'Rasi Athipathi Porutham',
    compatible: Boolean(athipathiOk),
    rating: athipathiOk ? 'COMPATIBLE' : 'INCOMPATIBLE',
    explanation: `Bride Rasi Lord: ${bLord}, Groom Rasi Lord: ${gLord}.`,
    methodology: 'Traditional rule: compatible when the planetary rulers of Bride and Groom Rasis are identical or friendly.',
  });

  // 8. Vasya Porutham
  const vasyaOk =
    bride.rasi === groom.rasi ||
    VASYA_MAP[bride.rasi]?.includes(groom.rasi) ||
    VASYA_MAP[groom.rasi]?.includes(bride.rasi);
  results.push({
    key: 'VASYA',
    name: 'Vasya Porutham',
    compatible: Boolean(vasyaOk),
    rating: vasyaOk ? 'COMPATIBLE' : 'INCOMPATIBLE',
    explanation: `Vasya check between ${bride.rasi} and ${groom.rasi}.`,
    methodology: 'Traditional rule: compatible when either Rasi falls within the traditional Vasya (mutual affinity) table of the other.',
  });

  // 9. Rajju Porutham
  const bRajju = NAKSHATRA_RAJJU[bride.nakshatra];
  const gRajju = NAKSHATRA_RAJJU[groom.nakshatra];
  const rajjuOk = bRajju !== gRajju;
  results.push({
    key: 'RAJJU',
    name: 'Rajju Porutham',
    compatible: rajjuOk,
    rating: rajjuOk ? 'COMPATIBLE' : 'INCOMPATIBLE',
    explanation: `Bride Rajju: ${bRajju}, Groom Rajju: ${gRajju}.`,
    methodology: 'Traditional rule: compatible when Bride and Groom Nakshatras belong to different Rajju groups.',
  });

  // 10. Vedha Porutham
  const isChithiraiGroup =
    ['MRIGASHIRA', 'CHITHIRAI', 'AVITTAM'].includes(bride.nakshatra) &&
    ['MRIGASHIRA', 'CHITHIRAI', 'AVITTAM'].includes(groom.nakshatra) &&
    bride.nakshatra !== groom.nakshatra;
  const isVedhaPair =
    isChithiraiGroup ||
    VEDHA_PAIRS.some(
      ([a, b]) =>
        (a === bride.nakshatra && b === groom.nakshatra) ||
        (b === bride.nakshatra && a === groom.nakshatra),
    );
  const vedhaOk = !isVedhaPair;
  results.push({
    key: 'VEDHA',
    name: 'Vedha Porutham',
    compatible: vedhaOk,
    rating: vedhaOk ? 'COMPATIBLE' : 'INCOMPATIBLE',
    explanation: vedhaOk
      ? `${bride.nakshatra} and ${groom.nakshatra} do not form a Vedha pair.`
      : `${bride.nakshatra} and ${groom.nakshatra} form a traditional Vedha pair.`,
    methodology: 'Traditional rule: compatible when the two Nakshatras are not listed as mutually afflicting Vedha pairs.',
  });

  const compatibleCriteria = results.filter((r) => r.compatible).map((r) => r.name);
  const incompatibleCriteria = results.filter((r) => !r.compatible).map((r) => r.name);
  const compatibleCount = compatibleCriteria.length;

  return {
    status: 'AVAILABLE',
    compatibleCount,
    totalEvaluated: results.length,
    missingInformation: [],
    results,
    compatibleCriteria,
    incompatibleCriteria,
    summary: `${compatibleCount} out of ${results.length} traditional Porutham rules matched.`,
    disclaimer,
  };
}
