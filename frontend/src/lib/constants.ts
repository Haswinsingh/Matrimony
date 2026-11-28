export interface BilingualOption {
  value: string;
  en: string;
  ta: string;
}

export const TAMIL_RASIS: BilingualOption[] = [
  { value: 'Mesham', en: 'Mesham (Aries)', ta: 'மேஷம்' },
  { value: 'Rishabam', en: 'Rishabam (Taurus)', ta: 'ரிஷபம்' },
  { value: 'Mithunam', en: 'Mithunam (Gemini)', ta: 'மிதுனம்' },
  { value: 'Kadagam', en: 'Kadagam (Cancer)', ta: 'கடகம்' },
  { value: 'Simmam', en: 'Simmam (Leo)', ta: 'சிம்மம்' },
  { value: 'Kanni', en: 'Kanni (Virgo)', ta: 'கன்னி' },
  { value: 'Thulam', en: 'Thulam (Libra)', ta: 'துலாம்' },
  { value: 'Viruchigam', en: 'Viruchigam (Scorpio)', ta: 'விருச்சிகம்' },
  { value: 'Dhanusu', en: 'Dhanusu (Sagittarius)', ta: 'தனுசு' },
  { value: 'Magaram', en: 'Magaram (Capricorn)', ta: 'மகரம்' },
  { value: 'Kumbam', en: 'Kumbam (Aquarius)', ta: 'கும்பம்' },
  { value: 'Meenam', en: 'Meenam (Pisces)', ta: 'மீனம்' },
];

export const TAMIL_NAKSHATRAS: BilingualOption[] = [
  { value: 'Ashwini', en: 'Ashwini', ta: 'அஸ்வினி' },
  { value: 'Bharani', en: 'Bharani', ta: 'பரணி' },
  { value: 'Krithigai', en: 'Krithigai', ta: 'கார்த்திகை' },
  { value: 'Rohini', en: 'Rohini', ta: 'ரோகிணி' },
  { value: 'Mrigashirsham', en: 'Mrigashirsham', ta: 'மிருகசீரிஷம்' },
  { value: 'Thiruvathirai', en: 'Thiruvathirai', ta: 'திருவாதிரை' },
  { value: 'Punarpoosam', en: 'Punarpoosam', ta: 'புனர்பூசம்' },
  { value: 'Poosam', en: 'Poosam', ta: 'பூசம்' },
  { value: 'Ayilyam', en: 'Ayilyam', ta: 'ஆயில்யம்' },
  { value: 'Magam', en: 'Magam', ta: 'மகம்' },
  { value: 'Pooram', en: 'Pooram', ta: 'பூரம்' },
  { value: 'Uthiram', en: 'Uthiram', ta: 'உத்திரம்' },
  { value: 'Hastham', en: 'Hastham', ta: 'அஸ்தம்' },
  { value: 'Chithirai', en: 'Chithirai', ta: 'சித்திரை' },
  { value: 'Swathi', en: 'Swathi', ta: 'சுவாதி' },
  { value: 'Visakam', en: 'Visakam', ta: 'விசாகம்' },
  { value: 'Anusham', en: 'Anusham', ta: 'அனுஷம்' },
  { value: 'Kettai', en: 'Kettai', ta: 'கேட்டை' },
  { value: 'Moolam', en: 'Moolam', ta: 'மூலம்' },
  { value: 'Pooradam', en: 'Pooradam', ta: 'பூராடம்' },
  { value: 'Uthiradam', en: 'Uthiradam', ta: 'உத்திராடம்' },
  { value: 'Thiruvonam', en: 'Thiruvonam', ta: 'திருவோணம்' },
  { value: 'Avittam', en: 'Avittam', ta: 'அவிட்டம்' },
  { value: 'Sathayam', en: 'Sathayam', ta: 'சதயம்' },
  { value: 'Poorattathi', en: 'Poorattathi', ta: 'பூரட்டாதி' },
  { value: 'Uthirattathi', en: 'Uthirattathi', ta: 'உத்திரட்டாதி' },
  { value: 'Revathi', en: 'Revathi', ta: 'ரேவதி' },
];

export const HOROSCOPE_PLANETS: BilingualOption[] = [
  { value: 'Lag', en: 'Lagnam (ல)', ta: 'லக்னம் (ல)' },
  { value: 'Sun', en: 'Suriyan (சூ)', ta: 'சூரியன் (சூ)' },
  { value: 'Moo', en: 'Chandran (ச)', ta: 'சந்திரன் (ச)' },
  { value: 'Mar', en: 'Sevvai (செ)', ta: 'செவ்வாய் (செ)' },
  { value: 'Mer', en: 'Budhan (பு)', ta: 'புதன் (பு)' },
  { value: 'Jup', en: 'Guru (கு)', ta: 'குரு (கு)' },
  { value: 'Ven', en: 'Sukran (சு)', ta: 'சுக்கிரன் (சு)' },
  { value: 'Sat', en: 'Sani (சனி)', ta: 'சனி (சனி)' },
  { value: 'Rah', en: 'Rahu (ரா)', ta: 'ராகு (ரா)' },
  { value: 'Ket', en: 'Ketu (கே)', ta: 'கேது (கே)' },
  { value: 'Man', en: 'Maandhi (மா)', ta: 'மாந்தி (மா)' },
];

/**
 * Traditional South Indian 4x4 Horoscope Box Grid:
 * Outer 12 houses arranged clockwise starting from top-left (houseIndex 0 = Meenam).
 * Center 2x2 cells (rows 1..2, cols 1..2) form the chart title block.
 */
export interface SouthIndianGridSlot {
  row: number;
  col: number;
  houseIndex: number;
  signEn: string;
  signTa: string;
}

export const SOUTH_INDIAN_HOUSES: SouthIndianGridSlot[] = [
  { row: 0, col: 0, houseIndex: 0, signEn: 'Meenam', signTa: 'மீனம்' },
  { row: 0, col: 1, houseIndex: 1, signEn: 'Mesham', signTa: 'மேஷம்' },
  { row: 0, col: 2, houseIndex: 2, signEn: 'Rishabam', signTa: 'ரிஷபம்' },
  { row: 0, col: 3, houseIndex: 3, signEn: 'Mithunam', signTa: 'மிதுனம்' },
  { row: 1, col: 3, houseIndex: 4, signEn: 'Kadagam', signTa: 'கடகம்' },
  { row: 2, col: 3, houseIndex: 5, signEn: 'Simmam', signTa: 'சிம்மம்' },
  { row: 3, col: 3, houseIndex: 6, signEn: 'Kanni', signTa: 'கன்னி' },
  { row: 3, col: 2, houseIndex: 7, signEn: 'Thulam', signTa: 'துலாம்' },
  { row: 3, col: 1, houseIndex: 8, signEn: 'Viruchigam', signTa: 'விருச்சிகம்' },
  { row: 3, col: 0, houseIndex: 9, signEn: 'Dhanusu', signTa: 'தனுசு' },
  { row: 2, col: 0, houseIndex: 10, signEn: 'Magaram', signTa: 'மகரம்' },
  { row: 1, col: 0, houseIndex: 11, signEn: 'Kumbam', signTa: 'கும்பம்' },
];

export const HEIGHT_OPTIONS: { cm: number; label: string }[] = Array.from(
  { length: 56 },
  (_, idx) => {
    const cm = 140 + idx;
    const totalInches = Math.round(cm / 2.54);
    const feet = Math.floor(totalInches / 12);
    const inches = totalInches % 12;
    return { cm, label: `${feet}'${inches}" (${cm} cm)` };
  }
);

export const TAMIL_DISTRICTS: string[] = [
  'Chennai',
  'Coimbatore',
  'Madurai',
  'Tiruchirappalli',
  'Salem',
  'Tirunelveli',
  'Erode',
  'Vellore',
  'Thanjavur',
  'Thoothukudi',
  'Dindigul',
  'Kancheepuram',
  'Nagercoil (Kanyakumari)',
  'Tiruppur',
  'Karur',
  'Cuddalore',
  'Nagapattinam',
  'Bengaluru',
  'Overseas / NRI',
];

export const EDUCATION_LEVELS: BilingualOption[] = [
  { value: 'DIPLOMA', en: 'Diploma / ITI', ta: 'டிப்ளமோ' },
  { value: 'BACHELORS', en: "Bachelor's Degree (B.E / B.Tech / B.Sc / B.A)", ta: 'இளங்கலை பட்டம்' },
  { value: 'MASTERS', en: "Master's Degree (M.E / M.Tech / MBA / M.Sc)", ta: 'முதுகலை பட்டம்' },
  { value: 'DOCTORATE', en: 'Doctorate (Ph.D)', ta: 'முனைவர் பட்டம்' },
  { value: 'PROFESSIONAL', en: 'Professional (MBBS / CA / Law)', ta: 'தொழில்முறை பட்டம்' },
  { value: 'OTHER', en: 'Other Qualification', ta: 'பிற கல்வித்தகுதி' },
];

export const MARITAL_STATUSES: BilingualOption[] = [
  { value: 'NEVER_MARRIED', en: 'Never Married', ta: 'திருமணமாகாதவர்' },
  { value: 'DIVORCED', en: 'Divorced', ta: 'விவாகரத்து பெற்றவர்' },
  { value: 'WIDOWED', en: 'Widowed', ta: 'துணைவரை இழந்தவர்' },
  { value: 'AWAITING_DIVORCE', en: 'Awaiting Divorce', ta: 'விவாகரத்து நிலுவையில்' },
];
