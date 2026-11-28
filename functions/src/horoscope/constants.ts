import type {
  HoroscopeRulesDocument,
  PoruthamEvaluationMode,
  PoruthamKey,
  PoruthamRuleConfig,
} from '../types/domain';

export const VALID_RASIS = [
  'Mesham',
  'Rishabam',
  'Mithunam',
  'Kadagam',
  'Simmam',
  'Kanni',
  'Thulam',
  'Viruchigam',
  'Dhanusu',
  'Magaram',
  'Kumbam',
  'Meenam',
] as const;

export const VALID_NAKSHATRAS = [
  'Ashwini',
  'Bharani',
  'Krithigai',
  'Rohini',
  'Mrigashirsham',
  'Thiruvathirai',
  'Punarpoosam',
  'Poosam',
  'Ayilyam',
  'Magam',
  'Pooram',
  'Uthiram',
  'Hastham',
  'Chithirai',
  'Swathi',
  'Visakam',
  'Anusham',
  'Kettai',
  'Moolam',
  'Pooradam',
  'Uthiradam',
  'Thiruvonam',
  'Avittam',
  'Sathayam',
  'Poorattathi',
  'Uthirattathi',
  'Revathi',
] as const;

export const PORUTHAM_ORDER: PoruthamKey[] = [
  'DINA',
  'GANA',
  'MAHENDRA',
  'STHREE_DHEERGAM',
  'YONI',
  'RASI',
  'RASI_ATHIPATHI',
  'VASYA',
  'RAJJU',
  'VEDHA',
];

export const PORUTHAM_METADATA: Record<
  PoruthamKey,
  { nameEn: string; nameTa: string; defaultMode: PoruthamEvaluationMode }
> = {
  DINA: { nameEn: 'Dina Porutham', nameTa: 'தினப் பொருத்தம்', defaultMode: 'NAKSHATRA_COUNT_DISTANCES' },
  GANA: { nameEn: 'Gana Porutham', nameTa: 'கணப் பொருத்தம்', defaultMode: 'CATEGORY_PAIR_MATRIX' },
  MAHENDRA: { nameEn: 'Mahendra Porutham', nameTa: 'மகேந்திரப் பொருத்தம்', defaultMode: 'NAKSHATRA_COUNT_DISTANCES' },
  STHREE_DHEERGAM: { nameEn: 'Sthree Dheergam', nameTa: 'ஸ்திரீ தீர்க்கம்', defaultMode: 'NAKSHATRA_COUNT_DISTANCES' },
  YONI: { nameEn: 'Yoni Porutham', nameTa: 'யோனிப் பொருத்தம்', defaultMode: 'CATEGORY_PAIR_MATRIX' },
  RASI: { nameEn: 'Rasi Porutham', nameTa: 'ராசிப் பொருத்தம்', defaultMode: 'RASI_PAIR_OR_DISTANCE' },
  RASI_ATHIPATHI: {
    nameEn: 'Rasi Athipathi Porutham',
    nameTa: 'ராசி அதிபதி பொருத்தம்',
    defaultMode: 'CATEGORY_PAIR_MATRIX',
  },
  VASYA: { nameEn: 'Vasya Porutham', nameTa: 'வசியப் பொருத்தம்', defaultMode: 'RASI_PAIR_OR_DISTANCE' },
  RAJJU: { nameEn: 'Rajju Porutham', nameTa: 'ரஜ்ஜுப் பொருத்தம்', defaultMode: 'DISJOINT_GROUP_RULE' },
  VEDHA: { nameEn: 'Vedha Porutham', nameTa: 'வேதைப் பொருத்தம்', defaultMode: 'FORBIDDEN_PAIR_LIST' },
};

export const DEFAULT_HOROSCOPE_DISCLAIMER_EN =
  'Traditional Tamil Porutham indicators reflect owner-configured reference rules for cultural guidance only. They are not scientific fact and do not guarantee marital harmony or success.';

export const DEFAULT_HOROSCOPE_DISCLAIMER_TA =
  'பாரம்பரிய தமிழ் பொருத்த முடிவுகள் நிர்வாகியால் அங்கீகரிக்கப்பட்ட விதிகளின் அடிப்படையில் கலாச்சார வழிகாட்டுதலுக்காக மட்டுமே வழங்கப்படுகின்றன. இவை அறிவியல் உண்மையோ திருமண வெற்றிக்கான உத்தரவாதமோ அல்ல.';

export function createDefaultPoruthamRule(key: PoruthamKey): PoruthamRuleConfig {
  const meta = PORUTHAM_METADATA[key];
  return {
    key,
    nameEn: meta.nameEn,
    nameTa: meta.nameTa,
    enabled: true,
    configured: false,
    source: null,
    version: null,
    mode: meta.defaultMode,
    interpretationPassEn: null,
    interpretationPassTa: null,
    interpretationFailEn: null,
    interpretationFailTa: null,
    table: null,
  };
}

export function createDefaultHoroscopeRulesDocument(): HoroscopeRulesDocument {
  const rules = {} as Record<PoruthamKey, PoruthamRuleConfig>;
  for (const key of PORUTHAM_ORDER) {
    rules[key] = createDefaultPoruthamRule(key);
  }
  return {
    ruleSetVersion: 'unconfigured-v0',
    versionNumber: 0,
    minimumPassCount: 6,
    minimumScore: 6,
    rules,
    disclaimerEn: DEFAULT_HOROSCOPE_DISCLAIMER_EN,
    disclaimerTa: DEFAULT_HOROSCOPE_DISCLAIMER_TA,
    updatedAt: '',
    updatedBy: null,
  };
}
