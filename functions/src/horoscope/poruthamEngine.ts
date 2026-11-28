import type {
  CompatibilityOverallStatus,
  HoroscopeCompatibilityReport,
  HoroscopeRulesDocument,
  MemberHoroscopeSummary,
  PoruthamRuleConfig,
  PoruthamRuleResult,
} from '../types/domain';
import {
  createDefaultPoruthamRule,
  DEFAULT_HOROSCOPE_DISCLAIMER_EN,
  DEFAULT_HOROSCOPE_DISCLAIMER_TA,
  PORUTHAM_ORDER,
  VALID_NAKSHATRAS,
  VALID_RASIS,
} from './constants';

const RASI_INDEX = new Map<string, number>(
  VALID_RASIS.map((r, idx) => [r.toLowerCase(), idx])
);
const NAKSHATRA_INDEX = new Map<string, number>(
  VALID_NAKSHATRAS.map((n, idx) => [n.toLowerCase(), idx])
);

export function normalizeRasi(value: string | null | undefined): string | null {
  if (!value) return null;
  const idx = RASI_INDEX.get(value.trim().toLowerCase());
  return idx !== undefined ? VALID_RASIS[idx] : null;
}

export function normalizeNakshatra(value: string | null | undefined): string | null {
  if (!value) return null;
  const idx = NAKSHATRA_INDEX.get(value.trim().toLowerCase());
  return idx !== undefined ? VALID_NAKSHATRAS[idx] : null;
}

/**
 * Computes inclusive 1-based circular distance across the 27 Nakshatras.
 */
export function getNakshatraForwardCount(fromNakshatra: string, toNakshatra: string): number | null {
  const fromIdx = NAKSHATRA_INDEX.get(fromNakshatra.trim().toLowerCase());
  const toIdx = NAKSHATRA_INDEX.get(toNakshatra.trim().toLowerCase());
  if (fromIdx === undefined || toIdx === undefined) return null;
  return ((toIdx - fromIdx + 27) % 27) + 1;
}

/**
 * Computes inclusive 1-based circular distance across the 12 Rasis.
 */
export function getRasiForwardCount(fromRasi: string, toRasi: string): number | null {
  const fromIdx = RASI_INDEX.get(fromRasi.trim().toLowerCase());
  const toIdx = RASI_INDEX.get(toRasi.trim().toLowerCase());
  if (fromIdx === undefined || toIdx === undefined) return null;
  return ((toIdx - fromIdx + 12) % 12) + 1;
}

function pairMatches(
  pairs: Array<[string, string]> | undefined,
  a: string,
  b: string,
  symmetric = false
): boolean {
  if (!Array.isArray(pairs)) return false;
  const aLow = a.toLowerCase();
  const bLow = b.toLowerCase();
  return pairs.some(([x, y]) => {
    const xLow = String(x).toLowerCase();
    const yLow = String(y).toLowerCase();
    if (xLow === aLow && yLow === bLow) return true;
    return symmetric && xLow === bLow && yLow === aLow;
  });
}

function lookupCaseInsensitive<T>(record: Record<string, T> | undefined, key: string): T | undefined {
  if (!record) return undefined;
  if (key in record) return record[key];
  const lower = key.toLowerCase();
  const matchedKey = Object.keys(record).find((k) => k.toLowerCase() === lower);
  return matchedKey !== undefined ? record[matchedKey] : undefined;
}

function buildResult(
  rule: PoruthamRuleConfig,
  status: PoruthamRuleResult['status'],
  explanationEn: string,
  explanationTa: string
): PoruthamRuleResult {
  const interpretationEn =
    status === 'PASS'
      ? rule.interpretationPassEn ?? null
      : status === 'FAIL'
        ? rule.interpretationFailEn ?? null
        : null;
  const interpretationTa =
    status === 'PASS'
      ? rule.interpretationPassTa ?? null
      : status === 'FAIL'
        ? rule.interpretationFailTa ?? null
        : null;

  return {
    key: rule.key,
    nameEn: rule.nameEn,
    nameTa: rule.nameTa,
    status,
    enabled: rule.enabled,
    configured: rule.configured,
    source: rule.source,
    version: rule.version,
    explanationEn,
    explanationTa,
    traditionalInterpretationEn: interpretationEn,
    traditionalInterpretationTa: interpretationTa,
  };
}

/**
 * Evaluates a single Porutham strictly from owner-configured rule definitions.
 * Never fabricates rules or returns PASS/FAIL when verification tables are missing.
 */
export function evaluateSinglePorutham(
  rule: PoruthamRuleConfig,
  brideInput: { rasi: string; nakshatra: string },
  groomInput: { rasi: string; nakshatra: string }
): PoruthamRuleResult {
  if (!rule.configured || !rule.table || !rule.source || !rule.version) {
    return buildResult(
      rule,
      'NOT_CONFIGURED',
      'Verified rule table is not configured by platform administration.',
      'நிர்வாகத்தால் சரிபார்க்கப்பட்ட விதி அட்டவணை இன்னும் கட்டமைக்கப்படவில்லை.'
    );
  }

  if (!rule.enabled) {
    return buildResult(
      rule,
      'NOT_CONFIGURED',
      'This Porutham rule is currently disabled in administrator configuration.',
      'இந்தப் பொருத்த விதி தற்போது நிர்வாக அமைப்பில் முடக்கப்பட்டுள்ளது.'
    );
  }

  const brideRasi = normalizeRasi(brideInput.rasi);
  const groomRasi = normalizeRasi(groomInput.rasi);
  const brideNak = normalizeNakshatra(brideInput.nakshatra);
  const groomNak = normalizeNakshatra(groomInput.nakshatra);

  if (!brideRasi || !groomRasi || !brideNak || !groomNak) {
    return buildResult(
      rule,
      'INDETERMINATE',
      'Valid Tamil Rasi and Nakshatra values are required for both members.',
      'இரு உறுப்பினர்களுக்கும் சரியான ராசி மற்றும் நட்சத்திர விவரங்கள் தேவை.'
    );
  }

  const table = rule.table;

  switch (rule.mode) {
    case 'NAKSHATRA_COUNT_DISTANCES': {
      if (pairMatches(table.exceptionPairs, brideNak, groomNak, false)) {
        return buildResult(
          rule,
          'PASS',
          `Matched documented exception pair (${brideNak} & ${groomNak}).`,
          `ஆவணப்படுத்தப்பட்ட விதிவிலக்கு இணையாக (${brideNak} & ${groomNak}) பொருந்துகிறது.`
        );
      }

      const direction = table.countDirection ?? 'BRIDE_TO_GROOM';
      const count =
        direction === 'GROOM_TO_BRIDE'
          ? getNakshatraForwardCount(groomNak, brideNak)
          : getNakshatraForwardCount(brideNak, groomNak);

      if (count === null) {
        return buildResult(
          rule,
          'INDETERMINATE',
          'Unable to compute Nakshatra count from provided values.',
          'கொடுக்கப்பட்ட நட்சத்திர மதிப்புகளிலிருந்து எண்ணிக்கையைக் கணக்கிட முடியவில்லை.'
        );
      }

      if (Array.isArray(table.passValues) && table.passValues.length > 0) {
        const passed = table.passValues.includes(count);
        return buildResult(
          rule,
          passed ? 'PASS' : 'FAIL',
          `Configured count is ${count} (${direction}); rule criteria ${passed ? 'met' : 'not met'}.`,
          `கணக்கிடப்பட்ட எண்ணிக்கை ${count}; விதி நிபந்தனை ${passed ? 'பொருந்துகிறது' : 'பொருந்தவில்லை'}.`
        );
      }

      if (typeof table.passMinCount === 'number') {
        const passed = count >= table.passMinCount;
        return buildResult(
          rule,
          passed ? 'PASS' : 'FAIL',
          `Count ${count} compared against configured minimum threshold ${table.passMinCount}.`,
          `எண்ணிக்கை ${count} குறைந்தபட்ச வரம்பு ${table.passMinCount} உடன் ஒப்பிடப்பட்டது.`
        );
      }

      return buildResult(
        rule,
        'INDETERMINATE',
        'Rule table is missing count criteria (passValues or passMinCount).',
        'விதி அட்டவணையில் எண்ணிக்கை நிபந்தனைகள் இல்லை.'
      );
    }

    case 'CATEGORY_PAIR_MATRIX': {
      const by = table.categoryBy ?? 'NAKSHATRA';
      const brideItem = by === 'RASI' ? brideRasi : brideNak;
      const groomItem = by === 'RASI' ? groomRasi : groomNak;

      const brideCat = lookupCaseInsensitive(table.itemCategoryMap, brideItem);
      const groomCat = lookupCaseInsensitive(table.itemCategoryMap, groomItem);
      if (!brideCat || !groomCat) {
        return buildResult(
          rule,
          'INDETERMINATE',
          `Configured table lacks classification for ${brideItem} or ${groomItem}.`,
          `${brideItem} அல்லது ${groomItem} க்கான வகைப்பாடு அட்டவணையில் இல்லை.`
        );
      }

      const row = lookupCaseInsensitive(table.pairOutcomes, brideCat);
      const outcome = lookupCaseInsensitive(row, groomCat);
      if (!outcome) {
        return buildResult(
          rule,
          'INDETERMINATE',
          `Matrix outcome not defined for pair (${brideCat} / ${groomCat}).`,
          `(${brideCat} / ${groomCat}) இணைக்கான முடிவு அட்டவணையில் வரையறுக்கப்படவில்லை.`
        );
      }

      return buildResult(
        rule,
        outcome,
        `Evaluated (${brideCat} / ${groomCat}) via configured matrix: ${outcome}.`,
        `(${brideCat} / ${groomCat}) இணை மதிப்பீடு: ${outcome}.`
      );
    }

    case 'RASI_PAIR_OR_DISTANCE': {
      if (table.allowedRasiPairs && Object.keys(table.allowedRasiPairs).length > 0) {
        const allowed = lookupCaseInsensitive(table.allowedRasiPairs, brideRasi);
        if (!Array.isArray(allowed)) {
          return buildResult(
            rule,
            'INDETERMINATE',
            `No Rasi compatibility entry configured for ${brideRasi}.`,
            `${brideRasi} ராசிக்கான விதி அட்டவணை பதிவு இல்லை.`
          );
        }
        const passed = allowed.some((r) => r.toLowerCase() === groomRasi.toLowerCase());
        return buildResult(
          rule,
          passed ? 'PASS' : 'FAIL',
          `Rasi pair (${brideRasi} & ${groomRasi}) ${passed ? 'matched' : 'not matched'} in configured table.`,
          `(${brideRasi} & ${groomRasi}) ராசி இணை ${passed ? 'பொருந்துகிறது' : 'பொருந்தவில்லை'}.`
        );
      }

      if (Array.isArray(table.rasiPassDistances) && table.rasiPassDistances.length > 0) {
        const direction = table.countDirection ?? 'BRIDE_TO_GROOM';
        const dist =
          direction === 'GROOM_TO_BRIDE'
            ? getRasiForwardCount(groomRasi, brideRasi)
            : getRasiForwardCount(brideRasi, groomRasi);
        if (dist === null) {
          return buildResult(rule, 'INDETERMINATE', 'Invalid Rasi distance calculation.', 'தவறான ராசி கணக்கீடு.');
        }
        const passed = table.rasiPassDistances.includes(dist);
        return buildResult(
          rule,
          passed ? 'PASS' : 'FAIL',
          `Rasi distance ${dist} (${direction}) is ${passed ? 'included' : 'excluded'} in configured table.`,
          `ராசி இடைவெளி ${dist}: ${passed ? 'பொருந்துகிறது' : 'பொருந்தவில்லை'}.`
        );
      }

      return buildResult(
        rule,
        'INDETERMINATE',
        'Rasi rule table has neither allowedRasiPairs nor rasiPassDistances.',
        'ராசி அட்டவணை நிபந்தனைகள் முழுமையடையவில்லை.'
      );
    }

    case 'DISJOINT_GROUP_RULE': {
      if (pairMatches(table.exceptionPairs, brideNak, groomNak, true)) {
        return buildResult(
          rule,
          'PASS',
          `Matched configured exception pair (${brideNak} & ${groomNak}).`,
          `விதிவிலக்கு இணையாக (${brideNak} & ${groomNak}) பொருந்துகிறது.`
        );
      }

      const brideGroup = lookupCaseInsensitive(table.groupMap, brideNak);
      const groomGroup = lookupCaseInsensitive(table.groupMap, groomNak);
      if (!brideGroup || !groomGroup) {
        return buildResult(
          rule,
          'INDETERMINATE',
          `Group mapping missing for ${brideNak} or ${groomNak}.`,
          `${brideNak} அல்லது ${groomNak} க்கான குழு வகைப்பாடு இல்லை.`
        );
      }

      const disallowSame = table.disallowSameGroup ?? true;
      const sameGroup = brideGroup.toLowerCase() === groomGroup.toLowerCase();
      const passed = disallowSame ? !sameGroup : sameGroup;
      return buildResult(
        rule,
        passed ? 'PASS' : 'FAIL',
        `Groups (${brideGroup} vs ${groomGroup}) evaluated under disjoint group rule: ${passed ? 'PASS' : 'FAIL'}.`,
        `குழுக்கள் (${brideGroup} vs ${groomGroup}) மதிப்பீடு: ${passed ? 'பொருந்துகிறது' : 'பொருந்தவில்லை'}.`
      );
    }

    case 'FORBIDDEN_PAIR_LIST': {
      if (!Array.isArray(table.incompatiblePairs)) {
        return buildResult(
          rule,
          'INDETERMINATE',
          'Incompatible pair list is missing from rule configuration.',
          'பொருந்தாத இணை பட்டியல் அட்டவணையில் இல்லை.'
        );
      }

      if (Array.isArray(table.verifiedNakshatras) && table.verifiedNakshatras.length > 0) {
        const verifiedSet = new Set(table.verifiedNakshatras.map((n) => n.toLowerCase()));
        if (!verifiedSet.has(brideNak.toLowerCase()) || !verifiedSet.has(groomNak.toLowerCase())) {
          return buildResult(
            rule,
            'INDETERMINATE',
            'One or both Nakshatras are not listed in verifiedNakshatras for this rule.',
            'ஒன்று அல்லது இரண்டு நட்சத்திரங்களும் சரிபார்க்கப்பட்ட பட்டியலில் இல்லை.'
          );
        }
      }

      const isForbidden = pairMatches(table.incompatiblePairs, brideNak, groomNak, true);
      return buildResult(
        rule,
        isForbidden ? 'FAIL' : 'PASS',
        isForbidden
          ? `Pair (${brideNak} & ${groomNak}) appears in configured incompatible pairs.`
          : `Pair (${brideNak} & ${groomNak}) is clear of configured incompatible pairs.`,
        isForbidden
          ? `(${brideNak} & ${groomNak}) பொருந்தாத இணை பட்டியலில் உள்ளது.`
          : `(${brideNak} & ${groomNak}) பொருந்தாத இணை பட்டியலில் இல்லை.`
      );
    }
  }
}

export function evaluateTenPoruthams(params: {
  reportId: string;
  brideSummary: MemberHoroscopeSummary;
  groomSummary: MemberHoroscopeSummary;
  rulesDoc: HoroscopeRulesDocument;
  calculatedAtIso?: string;
}): HoroscopeCompatibilityReport {
  const { reportId, brideSummary, groomSummary, rulesDoc } = params;
  const calculatedAt = params.calculatedAtIso ?? new Date().toISOString();

  const results: PoruthamRuleResult[] = PORUTHAM_ORDER.map((key) => {
    const rule = rulesDoc.rules?.[key] ?? createDefaultPoruthamRule(key);
    return evaluateSinglePorutham(
      rule,
      { rasi: brideSummary.rasi, nakshatra: brideSummary.nakshatra },
      { rasi: groomSummary.rasi, nakshatra: groomSummary.nakshatra }
    );
  });

  const configuredResults = results.filter((r) => r.status !== 'NOT_CONFIGURED');
  const unconfiguredRules = results.filter((r) => r.status === 'NOT_CONFIGURED');
  const indeterminateResults = results.filter((r) => r.status === 'INDETERMINATE');

  const passedCount = configuredResults.filter((r) => r.status === 'PASS').length;
  const failedCount = configuredResults.filter((r) => r.status === 'FAIL').length;
  const indeterminateCount = indeterminateResults.length;
  const unconfiguredCount = unconfiguredRules.length;
  const configuredCount = configuredResults.length;
  const minimumPassCount = Number(rulesDoc.minimumPassCount || 6);

  const rajju = results.find((r) => r.key === 'RAJJU');
  const vedha = results.find((r) => r.key === 'VEDHA');

  let overallStatus: CompatibilityOverallStatus;
  if (configuredCount === 0) {
    overallStatus = 'NOT_CONFIGURED';
  } else if (rajju?.status === 'FAIL' || vedha?.status === 'FAIL') {
    overallStatus = 'NOT_COMPATIBLE';
  } else if (indeterminateCount > 0 && failedCount === 0) {
    overallStatus = 'INSUFFICIENT_DATA';
  } else if (unconfiguredCount === 0 && passedCount < minimumPassCount) {
    overallStatus = 'NOT_COMPATIBLE';
  } else if (unconfiguredCount > 0) {
    overallStatus = 'PARTIAL_MATCH';
  } else if (passedCount >= minimumPassCount) {
    overallStatus = 'MATCHED';
  } else {
    overallStatus = 'PARTIAL_MATCH';
  }

  // Generate traditional interpretation ONLY when configured rules actually evaluated PASS/FAIL
  const evaluatedPassOrFail = passedCount + failedCount;
  let traditionalInterpretationEn: string | null = null;
  let traditionalInterpretationTa: string | null = null;

  if (evaluatedPassOrFail > 0) {
    traditionalInterpretationEn =
      `Based on ${configuredCount} owner-configured Porutham rules (${rulesDoc.ruleSetVersion}), ` +
      `${passedCount} passed and ${failedCount} did not match` +
      (indeterminateCount > 0 ? `, with ${indeterminateCount} indeterminate` : '') +
      (unconfiguredCount > 0 ? ` and ${unconfiguredCount} not yet configured` : '') +
      '.';
    traditionalInterpretationTa =
      `நிர்வாகியால் கட்டமைக்கப்பட்ட ${configuredCount} பொருத்த விதிகளின் (${rulesDoc.ruleSetVersion}) அடிப்படையில், ` +
      `${passedCount} பொருந்தியுள்ளன, ${failedCount} பொருந்தவில்லை` +
      (indeterminateCount > 0 ? `, ${indeterminateCount} தீர்மானிக்க இயலவில்லை` : '') +
      (unconfiguredCount > 0 ? `, ${unconfiguredCount} இன்னும் கட்டமைக்கப்படவில்லை` : '') +
      '.';
  }

  return {
    reportId,
    brideUid: brideSummary.uid,
    groomUid: groomSummary.uid,
    brideMatrimonyId: brideSummary.matrimonyId,
    groomMatrimonyId: groomSummary.matrimonyId,
    brideSummary,
    groomSummary,
    results,
    configuredResults,
    unconfiguredRules,
    indeterminateResults,
    passedCount,
    failedCount,
    indeterminateCount,
    unconfiguredCount,
    configuredCount,
    minimumPassCount,
    overallStatus,
    ruleSetVersion: rulesDoc.ruleSetVersion || 'unconfigured-v0',
    calculatedAt,
    disclaimerEn: rulesDoc.disclaimerEn || DEFAULT_HOROSCOPE_DISCLAIMER_EN,
    disclaimerTa: rulesDoc.disclaimerTa || DEFAULT_HOROSCOPE_DISCLAIMER_TA,
    traditionalInterpretationEn,
    traditionalInterpretationTa,
  };
}
