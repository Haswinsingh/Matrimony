import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { CheckCircle2, FileJson, History, Save, ShieldCheck } from 'lucide-react';
import type {
  AuditLogDocument,
  PoruthamEvaluationMode,
  PoruthamKey,
  PoruthamRuleConfig,
} from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FormInput, FormSelect } from '@/components/ui/Input';
import { ErrorState, LoadingState, SampleDataBanner } from '@/components/ui/StateBlocks';

interface RulesStatusAdminResponse {
  ruleSetVersion: string;
  versionNumber: number;
  minimumPassCount: number;
  configuredCount: number;
  totalRules: number;
  disclaimerEn: string;
  disclaimerTa: string;
  rules: PoruthamRuleConfig[];
}

const MODE_SKELETONS: Record<PoruthamEvaluationMode, string> = {
  NAKSHATRA_COUNT_DISTANCES: JSON.stringify(
    { countDirection: 'BRIDE_TO_GROOM', passValues: [], exceptionPairs: [] },
    null,
    2
  ),
  CATEGORY_PAIR_MATRIX: JSON.stringify(
    { categoryBy: 'NAKSHATRA', itemCategoryMap: {}, pairOutcomes: {} },
    null,
    2
  ),
  RASI_PAIR_OR_DISTANCE: JSON.stringify(
    { allowedRasiPairs: {}, rasiPassDistances: [] },
    null,
    2
  ),
  DISJOINT_GROUP_RULE: JSON.stringify(
    { groupMap: {}, disallowSameGroup: true, exceptionPairs: [] },
    null,
    2
  ),
  FORBIDDEN_PAIR_LIST: JSON.stringify(
    { incompatiblePairs: [], verifiedNakshatras: [] },
    null,
    2
  ),
};

export const AdminHoroscopeRulesPage: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();

  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [ruleSetVersion, setRuleSetVersion] = useState('unconfigured-v0');
  const [minimumPassCount, setMinimumPassCount] = useState('6');
  const [disclaimerEn, setDisclaimerEn] = useState('');
  const [disclaimerTa, setDisclaimerTa] = useState('');
  const [rules, setRules] = useState<PoruthamRuleConfig[]>([]);
  const [tableJsonMap, setTableJsonMap] = useState<Record<string, string>>({});
  const [selectedKey, setSelectedKey] = useState<PoruthamKey>('DINA');
  const [auditLogs, setAuditLogs] = useState<AuditLogDocument[]>([]);
  const [dirtyKeys, setDirtyKeys] = useState<string[]>([]);

  const loadAll = useCallback(async () => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const rulesFn = httpsCallable<unknown, RulesStatusAdminResponse>(
        functions,
        'getHoroscopeRulesStatus'
      );
      const logsFn = httpsCallable<unknown, { items: AuditLogDocument[] }>(
        functions,
        'getAuditLogs'
      );
      const [rulesRes, logsRes] = await Promise.all([
        rulesFn({ includeTables: true }),
        logsFn({}),
      ]);
      const data = rulesRes.data;
      setRuleSetVersion(data.ruleSetVersion);
      setMinimumPassCount(String(data.minimumPassCount));
      setDisclaimerEn(data.disclaimerEn);
      setDisclaimerTa(data.disclaimerTa);
      setRules(data.rules);

      const jsonMap: Record<string, string> = {};
      for (const r of data.rules) {
        jsonMap[r.key] = r.table ? JSON.stringify(r.table, null, 2) : '';
      }
      setTableJsonMap(jsonMap);
      setAuditLogs(logsRes.data.items.filter((a) => a.action === 'HOROSCOPE_RULES_UPDATED'));
      setDirtyKeys([]);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [isFirebaseConfigured]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const activeRule = useMemo(
    () => rules.find((r) => r.key === selectedKey) ?? null,
    [rules, selectedKey]
  );

  const updateRuleField = <K extends keyof PoruthamRuleConfig>(
    key: PoruthamKey,
    field: K,
    value: PoruthamRuleConfig[K]
  ) => {
    setRules((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
    setDirtyKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
  };

  const handleSaveChanges = async () => {
    if (!isFirebaseConfigured || !functions) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const payloadRules: Record<string, unknown> = {};
    try {
      for (const r of rules) {
        const rawJson = (tableJsonMap[r.key] ?? '').trim();
        const parsedTable = rawJson ? JSON.parse(rawJson) : null;
        if (r.configured && (!r.source || r.source.trim().length < 3 || !r.version || !parsedTable)) {
          throw new Error(
            `${r.nameEn}: when marked Configured, valid source citation, version, and JSON rule table are required.`
          );
        }
        payloadRules[r.key] = {
          enabled: r.enabled,
          configured: r.configured,
          source: r.source || null,
          version: r.version || null,
          mode: r.mode,
          interpretationPassEn: r.interpretationPassEn || null,
          interpretationPassTa: r.interpretationPassTa || null,
          interpretationFailEn: r.interpretationFailEn || null,
          interpretationFailTa: r.interpretationFailTa || null,
          table: parsedTable,
        };
      }
    } catch (parseErr) {
      setErrorMsg(parseErr instanceof Error ? parseErr.message : 'Invalid JSON in rule table.');
      return;
    }

    setSaving(true);
    try {
      const fn = httpsCallable<unknown, { ruleSetVersion: string; versionNumber: number }>(
        functions,
        'updateHoroscopeRules'
      );
      const res = await fn({
        minimumPassCount: Number(minimumPassCount),
        disclaimerEn,
        disclaimerTa,
        rules: payloadRules,
      });
      setSuccessMsg(`Saved rules under version ${res.data.ruleSetVersion} and recorded audit log.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading Horoscope Rule Configuration..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            {t.admin.horoscopeRules}
          </h1>
          <p className="text-sm text-charcoal-muted dark:text-stone-400">
            Configure only owner-verified Panchangam Porutham tables with documented sources and versions.
          </p>
        </div>
        <Button
          type="button"
          loading={saving}
          disabled={!isFirebaseConfigured}
          onClick={() => void handleSaveChanges()}
          leftIcon={<Save className="h-4 w-4" />}
        >
          Save &amp; Version Rule Set
        </Button>
      </div>

      <SampleDataBanner message="Strict Anti-Fabrication Policy: Any Porutham without a verified rule table and documented source remains marked NOT_CONFIGURED. Only active Administrators can modify appSettings/horoscopeRules." />

      {errorMsg && <ErrorState message={errorMsg} />}
      {successMsg && <SampleDataBanner message={successMsg} />}

      {dirtyKeys.length > 0 && (
        <Card className="p-4 border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 text-xs">
          <strong>Pending Review Before Save:</strong> Modified rule configurations for{' '}
          <code>{dirtyKeys.join(', ')}</code>. Saving will increment rule-set version beyond{' '}
          <code>{ruleSetVersion}</code>.
        </Card>
      )}

      {/* Global Config Card */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-maroon-700 dark:text-gold-300">
            <ShieldCheck className="h-4 w-4" />
            Rule Set Metadata (<code>appSettings/horoscopeRules</code>)
          </div>
          <Badge variant="maroon">Current Version: {ruleSetVersion}</Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormInput
            label="Minimum Passing Rules Threshold (1-10)"
            type="number"
            min={1}
            max={10}
            value={minimumPassCount}
            onChange={(e) => setMinimumPassCount(e.target.value)}
          />
          <FormInput
            label="Disclaimer (English)"
            value={disclaimerEn}
            onChange={(e) => setDisclaimerEn(e.target.value)}
          />
          <FormInput
            label="Disclaimer (Tamil)"
            value={disclaimerTa}
            onChange={(e) => setDisclaimerTa(e.target.value)}
          />
        </div>
      </Card>

      {/* Rule Selector & Editor */}
      {isFirebaseConfigured && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-4 space-y-2">
            <h2 className="font-serif text-base font-bold text-maroon-700 dark:text-gold-300 mb-2">
              10 Tamil Porutham Rules
            </h2>
            {rules.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setSelectedKey(r.key)}
                className={`w-full text-left rounded-xl border p-3 text-xs transition flex items-center justify-between gap-2 ${
                  selectedKey === r.key
                    ? 'border-maroon-700 bg-maroon-50/70 dark:bg-maroon-950/40'
                    : 'border-stone-200 dark:border-stone-800 hover:bg-warm-cream/40 dark:hover:bg-stone-900'
                }`}
              >
                <div>
                  <p className="font-semibold">{r.nameEn}</p>
                  <p className="text-[11px] text-charcoal-light">{r.nameTa}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge variant={r.configured ? 'green' : 'neutral'}>
                    {r.configured ? 'Configured' : 'NOT CONFIGURED'}
                  </Badge>
                  {!r.enabled && <Badge variant="amber">Disabled</Badge>}
                </div>
              </button>
            ))}
          </Card>

          {activeRule && (
            <Card className="lg:col-span-2 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg font-bold text-maroon-700 dark:text-gold-300">
                    {activeRule.nameEn} ({activeRule.nameTa})
                  </h2>
                  <p className="text-xs text-charcoal-light">Key: <code>{activeRule.key}</code></p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-1.5 font-medium">
                    <input
                      type="checkbox"
                      checked={activeRule.enabled}
                      onChange={(e) => updateRuleField(activeRule.key, 'enabled', e.target.checked)}
                      className="h-4 w-4 accent-maroon-700"
                    />
                    Enabled
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-medium">
                    <input
                      type="checkbox"
                      checked={activeRule.configured}
                      onChange={(e) => updateRuleField(activeRule.key, 'configured', e.target.checked)}
                      className="h-4 w-4 accent-maroon-700"
                    />
                    Verified &amp; Configured
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormInput
                  label="Approved Source Citation"
                  placeholder="e.g. Owner-Approved Thirukanitha Table"
                  value={activeRule.source ?? ''}
                  onChange={(e) => updateRuleField(activeRule.key, 'source', e.target.value)}
                />
                <FormInput
                  label="Rule Version"
                  placeholder="e.g. 2026.1"
                  value={activeRule.version ?? ''}
                  onChange={(e) => updateRuleField(activeRule.key, 'version', e.target.value)}
                />
                <FormSelect
                  label="Evaluation Mode"
                  value={activeRule.mode}
                  onChange={(e) =>
                    updateRuleField(activeRule.key, 'mode', e.target.value as PoruthamEvaluationMode)
                  }
                >
                  <option value="NAKSHATRA_COUNT_DISTANCES">Nakshatra Count Distances</option>
                  <option value="CATEGORY_PAIR_MATRIX">Category Pair Matrix</option>
                  <option value="RASI_PAIR_OR_DISTANCE">Rasi Pair / Distance</option>
                  <option value="DISJOINT_GROUP_RULE">Disjoint Group Rule (Rajju)</option>
                  <option value="FORBIDDEN_PAIR_LIST">Forbidden Pair List (Vedha)</option>
                </FormSelect>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormInput
                  label="Pass Interpretation (English, optional)"
                  value={activeRule.interpretationPassEn ?? ''}
                  onChange={(e) =>
                    updateRuleField(activeRule.key, 'interpretationPassEn', e.target.value)
                  }
                />
                <FormInput
                  label="Pass Interpretation (Tamil, optional)"
                  value={activeRule.interpretationPassTa ?? ''}
                  onChange={(e) =>
                    updateRuleField(activeRule.key, 'interpretationPassTa', e.target.value)
                  }
                />
                <FormInput
                  label="Fail Interpretation (English, optional)"
                  value={activeRule.interpretationFailEn ?? ''}
                  onChange={(e) =>
                    updateRuleField(activeRule.key, 'interpretationFailEn', e.target.value)
                  }
                />
                <FormInput
                  label="Fail Interpretation (Tamil, optional)"
                  value={activeRule.interpretationFailTa ?? ''}
                  onChange={(e) =>
                    updateRuleField(activeRule.key, 'interpretationFailTa', e.target.value)
                  }
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold flex items-center gap-1.5">
                    <FileJson className="h-3.5 w-3.5 text-maroon-700" />
                    Structured Approved Rule Table (JSON)
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setTableJsonMap((prev) => ({
                        ...prev,
                        [activeRule.key]: MODE_SKELETONS[activeRule.mode],
                      }));
                      setDirtyKeys((prev) =>
                        prev.includes(activeRule.key) ? prev : [...prev, activeRule.key]
                      );
                    }}
                  >
                    Insert Empty Mode Schema Skeleton
                  </Button>
                </div>
                <textarea
                  rows={8}
                  value={tableJsonMap[activeRule.key] ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTableJsonMap((prev) => ({ ...prev, [activeRule.key]: val }));
                    setDirtyKeys((prev) =>
                      prev.includes(activeRule.key) ? prev : [...prev, activeRule.key]
                    );
                  }}
                  placeholder="Enter verified rule table JSON matching the selected evaluation mode..."
                  className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 p-3 font-mono text-xs"
                />
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Audit History */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-maroon-700 dark:text-gold-300">
          <History className="h-4 w-4" />
          Horoscope Rule Audit History
        </div>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-charcoal-light">No administrative horoscope rule updates logged yet.</p>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-stone-800 text-xs">
            {auditLogs.map((log) => (
              <div key={log.logId} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>
                    Actor <code>{log.actorUid}</code> updated version{' '}
                    <code>{String(log.metadata?.ruleSetVersion ?? '—')}</code>
                  </span>
                </div>
                <span className="text-charcoal-light">
                  Changed: {Array.isArray(log.metadata?.changedKeys) ? (log.metadata.changedKeys as string[]).join(', ') || 'Metadata' : '—'}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
