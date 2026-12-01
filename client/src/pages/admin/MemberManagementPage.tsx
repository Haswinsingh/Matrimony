import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GlassBadge, GlassFilterPanel, GlassTable } from '../../components/ui/Glass';
import { Input } from '../../components/ui/Input';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Select } from '../../components/ui/Select';
import { api } from '../../services/api';

interface AdminMemberRow {
  userId: string;
  matrimonyId: string;
  fullName: string;
  gender: string;
  location: string;
  approvalStatus: string;
  isVerified: boolean;
  isSuspended: boolean;
}

export function MemberManagementPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const initialStatus = searchParams.get('status') ?? '';

  const [q, setQ] = useState('');
  const [gender, setGender] = useState('');
  const [approvalStatus, setApprovalStatus] = useState(initialStatus);
  const [location, setLocation] = useState('');
  const [items, setItems] = useState<AdminMemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchMembers = async (statusOverride?: string) => {
    setLoading(true);
    setError(false);
    try {
      const params: Record<string, string> = {};
      if (q.trim()) params.q = q.trim();
      if (gender) params.gender = gender;
      const effStatus = statusOverride !== undefined ? statusOverride : approvalStatus;
      if (effStatus) params.approvalStatus = effStatus;
      if (location.trim()) params.location = location.trim();

      const res = await api.get('/admin/members', { params });
      setItems(res.data.data ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const paramStatus = searchParams.get('status') ?? '';
    setApprovalStatus(paramStatus);
    void fetchMembers(paramStatus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleFilter = (e: FormEvent) => {
    e.preventDefault();
    void fetchMembers();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-[#8B2452]">
        {t('admin.nav.members')}
      </h1>

      <GlassFilterPanel>
        <form
          onSubmit={handleFilter}
          className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3.5 items-end"
        >
          <Input
            label={t('admin.searchIdOrName')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <Select
            label={t('search.lookingFor')}
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            options={[
              { value: '', label: t('discovery.any') },
              { value: 'FEMALE', label: t('search.bride') },
              { value: 'MALE', label: t('search.groom') },
            ]}
          />
          <Select
            label={t('dash.overview.approvalStatus')}
            value={approvalStatus}
            onChange={(e) => setApprovalStatus(e.target.value)}
            options={[
              { value: '', label: t('discovery.any') },
              { value: 'PENDING', label: 'PENDING' },
              { value: 'APPROVED', label: 'APPROVED' },
              { value: 'REJECTED', label: 'REJECTED' },
              { value: 'SUSPENDED', label: 'SUSPENDED' },
            ]}
          />
          <Input
            label={t('search.location')}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <Button type="submit">{t('search.searchButton')}</Button>
        </form>
      </GlassFilterPanel>

      {loading ? (
        <LoadingSkeleton count={3} />
      ) : error ? (
        <ErrorState onRetry={() => void fetchMembers()} />
      ) : items.length === 0 ? (
        <EmptyState />
      ) : (
        <GlassTable>
          <thead className="bg-white/60 text-xs uppercase text-[#8B2452]">
            <tr>
              <th className="px-4 py-3.5">Matrimony ID</th>
              <th className="px-4 py-3.5">{t('auth.fullName')}</th>
              <th className="px-4 py-3.5">{t('search.location')}</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/60">
            {items.map((m) => (
              <tr key={m.userId} className="hover:bg-white/35 transition-colors">
                <td className="px-4 py-3.5 font-semibold text-[#8B2452]">{m.matrimonyId}</td>
                <td className="px-4 py-3.5 font-medium text-[#25212A]">{m.fullName}</td>
                <td className="px-4 py-3.5 text-[#77717D]">{m.location}</td>
                <td className="px-4 py-3.5">
                  <GlassBadge
                    tone={
                      m.approvalStatus === 'APPROVED'
                        ? 'success'
                        : m.approvalStatus === 'REJECTED' || m.approvalStatus === 'SUSPENDED'
                          ? 'danger'
                          : 'gold'
                    }
                  >
                    {m.approvalStatus}
                  </GlassBadge>
                </td>
                <td className="px-4 py-3.5">
                  <Link to={`/admin/members/${m.userId}`}>
                    <Button variant="outline" size="sm">
                      {t('admin.inspect')}
                    </Button>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </GlassTable>
      )}
    </div>
  );
}
