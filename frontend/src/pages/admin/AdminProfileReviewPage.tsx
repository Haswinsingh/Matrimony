import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { ArrowLeft, Check, ExternalLink, Lock, ShieldOff, X } from 'lucide-react';
import type {
  HoroscopeDetailsDocument,
  PartnerPreferencesDocument,
  PaymentDocument,
  ProfilePrivateDocument,
  PublicProfileDocument,
  UserDocument,
} from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SouthIndianChart, createEmptyHoroscopeHouses } from '@/components/horoscope/SouthIndianChart';
import { ErrorState, LoadingState, SampleDataBanner } from '@/components/ui/StateBlocks';

interface AdminProfilePacket {
  user: UserDocument | null;
  profile: PublicProfileDocument;
  profilePrivate: ProfilePrivateDocument | null;
  partnerPreferences: PartnerPreferencesDocument | null;
  horoscopeDetails: HoroscopeDetailsDocument | null;
  horoscopeSignedUrl: string | null;
  payments: PaymentDocument[];
}

export const AdminProfileReviewPage: React.FC = () => {
  const { uid } = useParams<{ uid: string }>();
  const { isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [packet, setPacket] = useState<AdminProfilePacket | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const loadPacket = useCallback(async () => {
    if (!isFirebaseConfigured || !functions || !uid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const fn = httpsCallable<unknown, AdminProfilePacket>(functions, 'getAdminProfileDetails');
      const res = await fn({ targetUid: uid });
      setPacket(res.data);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [isFirebaseConfigured, uid]);

  useEffect(() => {
    void loadPacket();
  }, [loadPacket]);

  const handleApprove = async () => {
    if (!functions || !uid) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'approveProfile');
      await fn({ targetUid: uid });
      await loadPacket();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!functions || !uid) return;
    if (reason.trim().length < 5) {
      setErrorMsg('Enter a mandatory rejection reason (minimum 5 characters).');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'rejectProfile');
      await fn({ targetUid: uid, reason: reason.trim() });
      await loadPacket();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSuspend = async () => {
    if (!functions || !uid) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'moderateMemberAccount');
      await fn({
        targetUid: uid,
        accountStatus: 'SUSPENDED',
        reason: reason.trim() || 'Suspended by administrator during profile review',
      });
      await loadPacket();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading authorized profile review packet..." />;

  if (!isFirebaseConfigured) {
    return (
      <div className="space-y-6">
        <Link to="/admin/approvals" className="inline-flex items-center gap-1.5 text-sm text-maroon-700 hover:underline">
          <ArrowLeft className="h-4 w-4" />
          Back to Approval Queue
        </Link>
        <SampleDataBanner message="Connect Firebase (.env.local) to load live member review packets, signed Jathagam URLs, and payment verification logs." />
      </div>
    );
  }

  if (!packet) {
    return (
      <div className="space-y-4">
        <ErrorState message={errorMsg || 'Profile review packet could not be loaded.'} />
        <Button variant="outline" onClick={() => navigate('/admin/approvals')}>
          Back to Queue
        </Button>
      </div>
    );
  }

  const { profile, profilePrivate, horoscopeDetails, horoscopeSignedUrl, payments } = packet;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin/approvals" className="inline-flex items-center gap-1.5 text-xs text-maroon-700 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Approval Queue
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant="maroon">{profile.matrimonyId ?? 'Pending ID'}</Badge>
            <Badge variant={profile.paymentStatus === 'PAID' ? 'green' : 'red'}>
              Payment: {profile.paymentStatus}
            </Badge>
            <Badge variant={profile.status === 'APPROVED' ? 'green' : 'amber'}>
              {profile.status}
            </Badge>
          </div>
          <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            Admin Review: {profile.fullName}
          </h1>
        </div>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-2 text-sm">
          <h2 className="font-serif text-lg font-semibold text-maroon-700 dark:text-gold-300">
            Personal &amp; Career
          </h2>
          <p><strong>Role / Gender:</strong> {profile.role} / {profile.gender}</p>
          <p><strong>Age / Height:</strong> {profile.age} yrs • {profile.heightLabel}</p>
          <p><strong>Community / Caste:</strong> {profile.religion}, {profile.community} — {profile.caste}</p>
          <p><strong>Native / Current:</strong> {profile.nativePlace}, {profile.nativeDistrict} → {profile.currentLocation}</p>
          <p><strong>Education:</strong> {profile.qualification} ({profile.institution})</p>
          <p><strong>Career:</strong> {profile.occupation} at {profile.company} ({profile.workLocation})</p>
          <p><strong>Annual Salary:</strong> ₹{profile.annualSalaryInr.toLocaleString('en-IN')}</p>
        </Card>

        <Card className="p-5 space-y-2 text-sm">
          <h2 className="font-serif text-lg font-semibold text-maroon-700 dark:text-gold-300 flex items-center gap-2">
            <Lock className="h-4 w-4" />
            Private Contact &amp; Family Details (Admin Authorized)
          </h2>
          <p><strong>Mobile:</strong> {profilePrivate?.mobileNumber ?? '—'}</p>
          <p><strong>Email:</strong> {profilePrivate?.email ?? '—'}</p>
          <p><strong>Exact DOB:</strong> {profilePrivate?.exactDob ?? '—'}</p>
          <p><strong>Father:</strong> {profilePrivate?.fatherName ?? '—'} ({profile.fatherOccupation})</p>
          <p><strong>Mother:</strong> {profilePrivate?.motherName ?? '—'} ({profile.motherOccupation})</p>
          <p><strong>Family Address:</strong> {profilePrivate?.familyAddress ?? '—'}</p>
          <p><strong>Visibility Setting:</strong> {profilePrivate?.contactVisibility ?? 'ON_REQUEST'}</p>
        </Card>
      </div>

      {/* Photos & Horoscope Docs */}
      <Card className="p-5 space-y-4">
        <h2 className="font-serif text-lg font-semibold text-maroon-700 dark:text-gold-300">
          Photos, Payment Receipt &amp; Short-Lived Signed Jathagam Access
        </h2>
        <div className="flex flex-wrap gap-4 items-start">
          {profile.mainPhotoUrl && (
            <img src={profile.mainPhotoUrl} alt="Main" loading="lazy" decoding="async" className="h-40 w-32 object-cover rounded-xl border border-gold-400" />
          )}
          {profile.additionalPhotoUrls.map((url, idx) => (
            <img key={idx} src={url} alt={`Extra ${idx + 1}`} loading="lazy" decoding="async" className="h-32 w-28 object-cover rounded-xl border" />
          ))}
        </div>

        <div className="flex flex-wrap gap-3 items-center text-xs">
          {horoscopeSignedUrl ? (
            <a
              href={horoscopeSignedUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-700 text-white px-3.5 py-2 font-medium"
            >
              Open Horoscope Document (5-min Signed URL)
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : (
            <span className="text-charcoal-light">No horoscope document uploaded.</span>
          )}
          {payments.map((pay) => (
            <Badge key={pay.razorpayOrderId} variant={pay.status === 'SUCCESS' ? 'green' : 'amber'}>
              {pay.receiptNumber ?? pay.razorpayOrderId}: ₹{pay.amountInr} ({pay.status})
            </Badge>
          ))}
        </div>
      </Card>

      {/* Horoscope Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SouthIndianChart
          title="ராசி (Rasi)"
          subtitle={`${horoscopeDetails?.rasi ?? profile.rasi} • ${horoscopeDetails?.nakshatra ?? profile.nakshatra}`}
          houses={horoscopeDetails?.rasiChart?.length === 12 ? horoscopeDetails.rasiChart : createEmptyHoroscopeHouses()}
        />
        <SouthIndianChart
          title="நவாம்சம் (Navamsam)"
          subtitle={`Lagnam: ${horoscopeDetails?.lagnam ?? profile.lagnam}`}
          houses={horoscopeDetails?.navamsamChart?.length === 12 ? horoscopeDetails.navamsamChart : createEmptyHoroscopeHouses()}
        />
      </div>

      {/* Decision Panel */}
      <Card goldAccent className="p-6 space-y-4">
        <h2 className="font-serif text-lg font-semibold text-maroon-700 dark:text-gold-300">
          Administrator Moderation Decision
        </h2>
        <textarea
          rows={2}
          placeholder="Rejection or suspension reason (mandatory for Reject/Suspend)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2 text-sm"
        />
        <div className="flex flex-wrap gap-3">
          {profile.status === 'PENDING_APPROVAL' && (
            <Button
              variant="primary"
              loading={busy}
              onClick={() => void handleApprove()}
              leftIcon={<Check className="h-4 w-4" />}
            >
              Approve Profile
            </Button>
          )}
          {['PENDING_APPROVAL', 'APPROVED'].includes(profile.status) && (
            <Button
              variant="danger"
              loading={busy}
              onClick={() => void handleReject()}
              leftIcon={<X className="h-4 w-4" />}
            >
              Reject Profile
            </Button>
          )}
          <Button
            variant="outline"
            loading={busy}
            onClick={() => void handleSuspend()}
            leftIcon={<ShieldOff className="h-4 w-4" />}
          >
            Suspend Account
          </Button>
        </div>
      </Card>
    </div>
  );
};
