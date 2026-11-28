import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import type { MemberDiscoveryProfile } from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { SAMPLE_PROFILES } from '@/data/sampleData';
import { useI18n } from '@/i18n/I18nContext';
import { ProfileCard } from '@/components/ui/ProfileCard';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateBlocks';
import { Badge } from '@/components/ui/Badge';

export const ShortlistedProfilesPage: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();

  const [sampleIds, setSampleIds] = useState<string[]>(['sample-bride-1', 'sample-groom-1']);
  const [liveItems, setLiveItems] = useState<MemberDiscoveryProfile[]>([]);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadShortlist = useCallback(async () => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const fn = httpsCallable<unknown, { items: MemberDiscoveryProfile[] }>(
        functions,
        'getShortlistedProfiles'
      );
      const res = await fn({});
      setLiveItems(res.data.items);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [isFirebaseConfigured]);

  useEffect(() => {
    void loadShortlist();
  }, [loadShortlist]);

  const handleRemove = async (targetUid: string) => {
    if (!isFirebaseConfigured || !functions) {
      setSampleIds((prev) => prev.filter((id) => id !== targetUid));
      return;
    }
    try {
      const fn = httpsCallable(functions, 'toggleShortlist');
      await fn({ targetUid, action: 'REMOVE' });
      setLiveItems((prev) => prev.filter((item) => item.uid !== targetUid));
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  const items = isFirebaseConfigured
    ? liveItems
    : SAMPLE_PROFILES.filter((p) => sampleIds.includes(p.uid));

  return (
    <div className="space-y-6">
      <div>
        {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
        <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
          {t.member.shortlisted}
        </h1>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}

      {loading ? (
        <LoadingState label="Loading shortlisted profiles..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No shortlisted profiles yet"
          description="Tap the heart icon on any approved profile card in Bride or Groom Search to save it here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((p) => (
            <ProfileCard
              key={p.uid}
              profile={p}
              shortlisted
              onToggleShortlist={(uid) => void handleRemove(uid)}
              onViewProfile={(prof) => navigate(`/member/profile/${prof.uid}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
