import type { IHoroscopeDetails, IPartnerPreferences, IProfile } from '../models';

export interface MatchWeights {
  age: number;
  height: number;
  community: number;
  education: number;
  occupation: number;
  income: number;
  location: number;
  maritalStatus: number;
  horoscope: number;
}

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  age: 20,
  height: 10,
  community: 20,
  education: 10,
  occupation: 10,
  income: 10,
  location: 10,
  maritalStatus: 5,
  horoscope: 5,
};

export interface MatchEvaluation {
  matchPercentage: number;
  matchedCriteria: string[];
  differingCriteria: string[];
  methodologyNote: string;
}

function normalizeList(items?: string[]): string[] {
  return (items ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean);
}

/**
 * Evaluates preference alignment between a viewer's PartnerPreferences and a candidate profile.
 * This is a deterministic weighted preference score, not a marriage probability prediction.
 */
export function evaluatePreferenceMatch(
  prefs: IPartnerPreferences | null,
  candidate: IProfile,
  candidateHoroscope: IHoroscopeDetails | null,
  weights: MatchWeights = DEFAULT_MATCH_WEIGHTS,
): MatchEvaluation {
  if (!prefs) {
    return {
      matchPercentage: 50,
      matchedCriteria: [],
      differingCriteria: ['Partner preferences not configured'],
      methodologyNote:
        'Preference alignment score based on your configured partner preferences.',
    };
  }

  let earned = 0;
  let totalWeight = 0;
  const matchedCriteria: string[] = [];
  const differingCriteria: string[] = [];

  // 1. Age
  totalWeight += weights.age;
  if (
    candidate.age !== undefined &&
    candidate.age >= prefs.ageRange.min &&
    candidate.age <= prefs.ageRange.max
  ) {
    earned += weights.age;
    matchedCriteria.push(`Age (${candidate.age} yrs within ${prefs.ageRange.min}–${prefs.ageRange.max})`);
  } else {
    differingCriteria.push(`Age (${candidate.age ?? 'N/A'} outside ${prefs.ageRange.min}–${prefs.ageRange.max})`);
  }

  // 2. Height
  totalWeight += weights.height;
  if (
    candidate.heightCm !== undefined &&
    candidate.heightCm >= prefs.heightRangeCm.min &&
    candidate.heightCm <= prefs.heightRangeCm.max
  ) {
    earned += weights.height;
    matchedCriteria.push(`Height (${candidate.heightCm} cm)`);
  } else {
    differingCriteria.push(`Height (${candidate.heightCm ?? 'N/A'} cm)`);
  }

  // 3. Community (religion / caste / motherTongue)
  totalWeight += weights.community;
  const prefReligions = normalizeList(prefs.religions);
  const prefCastes = normalizeList(prefs.castes);
  const religionOk =
    prefReligions.length === 0 ||
    (candidate.religion ? prefReligions.includes(candidate.religion.toLowerCase()) : false);
  const casteOk =
    prefCastes.length === 0 ||
    (candidate.caste ? prefCastes.includes(candidate.caste.toLowerCase()) : false);

  if (religionOk && casteOk) {
    earned += weights.community;
    matchedCriteria.push(`Community (${candidate.religion ?? ''} / ${candidate.caste ?? ''})`);
  } else {
    differingCriteria.push(`Community (${candidate.religion ?? 'N/A'} / ${candidate.caste ?? 'N/A'})`);
  }

  // 4. Education
  totalWeight += weights.education;
  const prefEdu = normalizeList(prefs.educations);
  const eduOk =
    prefEdu.length === 0 ||
    (candidate.education
      ? prefEdu.some((e) => candidate.education!.toLowerCase().includes(e))
      : false);
  if (eduOk) {
    earned += weights.education;
    matchedCriteria.push('Education');
  } else {
    differingCriteria.push('Education');
  }

  // 5. Occupation
  totalWeight += weights.occupation;
  const prefOcc = normalizeList(prefs.occupations);
  const occOk =
    prefOcc.length === 0 ||
    (candidate.occupation
      ? prefOcc.some((o) => candidate.occupation!.toLowerCase().includes(o))
      : false);
  if (occOk) {
    earned += weights.occupation;
    matchedCriteria.push('Occupation');
  } else {
    differingCriteria.push('Occupation');
  }

  // 6. Income
  totalWeight += weights.income;
  if ((candidate.annualIncomeInr ?? 0) >= (prefs.minAnnualIncomeInr ?? 0)) {
    earned += weights.income;
    matchedCriteria.push('Annual Income');
  } else {
    differingCriteria.push('Annual Income');
  }

  // 7. Location
  totalWeight += weights.location;
  const prefLocs = normalizeList(prefs.locations);
  const locText = [
    candidate.currentLocation?.city,
    candidate.currentLocation?.state,
    candidate.currentLocation?.country,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const locOk = prefLocs.length === 0 || prefLocs.some((l) => locText.includes(l));
  if (locOk) {
    earned += weights.location;
    matchedCriteria.push('Location');
  } else {
    differingCriteria.push('Location');
  }

  // 8. Marital Status
  totalWeight += weights.maritalStatus;
  if (
    prefs.maritalStatuses.length === 0 ||
    (candidate.maritalStatus && prefs.maritalStatuses.includes(candidate.maritalStatus))
  ) {
    earned += weights.maritalStatus;
    matchedCriteria.push('Marital Status');
  } else {
    differingCriteria.push('Marital Status');
  }

  // 9. Horoscope / Dosham preference
  totalWeight += weights.horoscope;
  const doshamPref = prefs.doshamPreference ?? 'ANY';
  if (doshamPref === 'ANY') {
    earned += weights.horoscope;
    matchedCriteria.push('Horoscope Preference');
  } else if (candidateHoroscope) {
    const hasDosham = candidateHoroscope.dosham !== 'NONE';
    const doshamMatches = (doshamPref === 'YES' && hasDosham) || (doshamPref === 'NO' && !hasDosham);
    if (doshamMatches) {
      earned += weights.horoscope;
      matchedCriteria.push('Dosham Preference');
    } else {
      differingCriteria.push('Dosham Preference');
    }
  } else {
    differingCriteria.push('Horoscope Details Not Provided');
  }

  const matchPercentage = totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0;

  return {
    matchPercentage,
    matchedCriteria,
    differingCriteria,
    methodologyNote:
      'Score reflects weighted alignment with your saved partner preferences (not a marriage probability).',
  };
}
