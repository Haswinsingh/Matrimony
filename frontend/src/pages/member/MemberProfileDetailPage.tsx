import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import {
  ArrowLeft,
  Ban,
  Flag,
  Heart,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AuthorizedContactDetails,
  HoroscopeHouse,
  MemberDiscoveryProfile,
} from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { SAMPLE_PROFILES } from '@/data/sampleData';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SouthIndianChart, createEmptyHoroscopeHouses } from '@/components/horoscope/SouthIndianChart';
import { ErrorState, LoadingState, SampleDataBanner } from '@/components/ui/StateBlocks';

interface MemberProfilePacket {
  profile: MemberDiscoveryProfile;
  horoscopeSummary: {
    rasi: string;
    nakshatra: string;
    lagnam: string;
    rasiChart: HoroscopeHouse[];
    navamsamChart: HoroscopeHouse[];
    hasHoroscopeDoc: boolean;
  } | null;
  contactStatus: string;
  contactPrivacyNotice: string;
}

export const MemberProfileDetailPage: React.FC = () => {
  const { uid } = useParams<{ uid: string }>();
  const { isFirebaseConfigured } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [packet, setPacket] = useState<MemberProfilePacket | null>(null);
  const [interestDone, setInterestDone] = useState(false);

  const [contactMsg, setContactMsg] = useState(
    'Vanakkam! Our family would like to connect regarding your profile.'
  );
  const [sendingRequest, setSendingRequest] = useState(false);
  const [contactDetails, setContactDetails] = useState<AuthorizedContactDetails | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('FAKE_PROFILE');
  const [reportDesc, setReportDesc] = useState('');

  const loadPacket = useCallback(async () => {
    if (!isFirebaseConfigured || !functions || !uid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const fn = httpsCallable<unknown, MemberProfilePacket>(functions, 'getProfileForMember');
      const res = await fn({ targetUid: uid });
      setPacket(res.data);
      setInterestDone(Boolean(res.data.profile.interestRecorded));
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [isFirebaseConfigured, uid]);

  useEffect(() => {
    void loadPacket();
  }, [loadPacket]);

  const handleToggleShortlist = async () => {
    if (!functions || !packet) return;
    const nextAction = packet.profile.shortlisted ? 'REMOVE' : 'ADD';
    try {
      const fn = httpsCallable(functions, 'toggleShortlist');
      await fn({ targetUid: packet.profile.uid, action: nextAction });
      setPacket((prev) =>
        prev ? { ...prev, profile: { ...prev.profile, shortlisted: nextAction === 'ADD' } } : prev
      );
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  const handleRecordInterest = async () => {
    if (!functions || !packet) return;
    try {
      const fn = httpsCallable(functions, 'recordProfileInterest');
      await fn({ targetUid: packet.profile.uid });
      setInterestDone(true);
      setFeedbackMsg('Interest recorded.');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  const handleSendContactRequest = async () => {
    if (!functions || !packet) return;
    setSendingRequest(true);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'sendContactRequest');
      await fn({ targetUid: packet.profile.uid, message: contactMsg });
      setFeedbackMsg('Contact request sent. Contact details remain hidden until accepted.');
      await loadPacket();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setSendingRequest(false);
    }
  };

  const handleRevealContact = async () => {
    if (!functions || !packet) return;
    setErrorMsg(null);
    try {
      const fn = httpsCallable<unknown, AuthorizedContactDetails>(
        functions,
        'getAuthorizedContactDetails'
      );
      const res = await fn({ targetUid: packet.profile.uid });
      setContactDetails(res.data);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  const handleBlockMember = async () => {
    if (!functions || !packet) return;
    if (!window.confirm(`Block ${packet.profile.matrimonyId ?? packet.profile.fullName}?`)) return;
    try {
      const fn = httpsCallable(functions, 'blockMember');
      await fn({ targetUid: packet.profile.uid });
      navigate('/member/search');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!functions || !packet) return;
    try {
      const fn = httpsCallable(functions, 'reportMember');
      await fn({ targetUid: packet.profile.uid, reason: reportReason, description: reportDesc });
      setReportOpen(false);
      setReportDesc('');
      setFeedbackMsg('Report submitted confidentially for moderator review.');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    }
  };

  if (loading) return <LoadingState label="Loading profile details..." />;

  if (!isFirebaseConfigured) {
    const sample = SAMPLE_PROFILES.find((p) => p.uid === uid) ?? SAMPLE_PROFILES[0];
    return (
      <div className="space-y-6">
        <Link to="/member/brides" className="inline-flex items-center gap-1.5 text-sm text-maroon-700 hover:underline">
          <ArrowLeft className="h-4 w-4" />
          Back to Search
        </Link>
        <SampleDataBanner message="Showing sample profile preview. Live member profiles, contact requests, and horoscope charts activate when Firebase is configured." />
        <Card className="p-6 space-y-3">
          <Badge variant="maroon">{sample.matrimonyId}</Badge>
          <h1 className="font-serif text-2xl font-bold">{sample.fullName}</h1>
          <p className="text-sm text-charcoal-muted">
            {sample.age} yrs • {sample.heightLabel} • {sample.qualification} • {sample.occupation} • {sample.nativeDistrict}
          </p>
        </Card>
      </div>
    );
  }

  if (!packet) {
    return (
      <div className="space-y-4">
        <Link to="/member/search" className="inline-flex items-center gap-1.5 text-sm text-maroon-700 hover:underline">
          <ArrowLeft className="h-4 w-4" />
          Back to Search
        </Link>
        <ErrorState message={errorMsg || 'Profile could not be loaded.'} />
      </div>
    );
  }

  const { profile, horoscopeSummary, contactStatus, contactPrivacyNotice } = packet;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/member/search" className="inline-flex items-center gap-1.5 text-sm text-maroon-700 hover:underline">
          <ArrowLeft className="h-4 w-4" />
          Back to Search
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={profile.shortlisted ? 'secondary' : 'outline'}
            onClick={() => void handleToggleShortlist()}
            leftIcon={<Heart className={`h-4 w-4 ${profile.shortlisted ? 'fill-current' : ''}`} />}
          >
            {profile.shortlisted ? t.search.shortlistAdded : t.search.shortlistRemoved}
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={interestDone}
            onClick={() => void handleRecordInterest()}
            leftIcon={<Sparkles className="h-4 w-4" />}
          >
            {interestDone ? t.search.interestSent : t.search.sendInterest}
          </Button>
          <Link to={`/member/horoscope-match/${profile.uid}`}>
            <Button size="sm" variant="outline">
              {t.horoscope.checkMatchBtn}
            </Button>
          </Link>
          <Button size="sm" variant="ghost" onClick={() => void handleBlockMember()} leftIcon={<Ban className="h-4 w-4" />}>
            Block
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setReportOpen(true)} leftIcon={<Flag className="h-4 w-4" />}>
            Report
          </Button>
        </div>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}
      {feedbackMsg && <SampleDataBanner message={feedbackMsg} />}

      <Card goldAccent className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="space-y-3">
          {profile.mainPhotoUrl ? (
            <img
              src={profile.mainPhotoUrl}
              alt={profile.fullName}
              loading="lazy"
              decoding="async"
              className="w-44 h-52 rounded-2xl object-cover border-2 border-gold-400"
            />
          ) : (
            <div className="w-44 h-52 rounded-2xl maroon-gradient text-gold-300 font-serif text-5xl font-bold flex items-center justify-center">
              {profile.fullName.charAt(0)}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Badge variant="maroon">{profile.matrimonyId}</Badge>
            {profile.isVerified && (
              <Badge variant="green">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t.common.verified}
              </Badge>
            )}
          </div>
        </div>

        <div className="space-y-2 text-sm">
          <h1 className="font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            {profile.fullName}
          </h1>
          <p><strong>Age / Height:</strong> {profile.age} yrs • {profile.heightLabel}</p>
          <p><strong>Marital Status:</strong> {profile.maritalStatus}</p>
          <p><strong>Community / Caste:</strong> {profile.community} • {profile.caste}</p>
          <p><strong>Mother Tongue:</strong> {profile.motherTongue}</p>
          <p><strong>Native Place:</strong> {profile.nativePlace}, {profile.nativeDistrict}, {profile.nativeState}</p>
        </div>

        <div className="space-y-2 text-sm">
          <h2 className="font-serif text-lg font-semibold text-maroon-700 dark:text-gold-300">
            Education, Career &amp; Family
          </h2>
          <p><strong>Education:</strong> {profile.qualification}</p>
          <p><strong>Occupation:</strong> {profile.occupation}</p>
          <p><strong>Work Location:</strong> {profile.workLocation}</p>
          <p><strong>Annual Income:</strong> ₹{profile.annualSalaryInr.toLocaleString('en-IN')}</p>
          <p><strong>Family:</strong> {profile.familyBackground}</p>
        </div>
      </Card>

      {/* Contact Request & Authorized Reveal Section */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-maroon-700 dark:text-gold-300">
          <Lock className="h-4 w-4" />
          Contact Privacy Status: <Badge variant={contactStatus === 'ACCEPTED' ? 'green' : 'amber'}>{contactStatus}</Badge>
        </div>
        <p className="text-xs text-charcoal-muted dark:text-stone-400">{contactPrivacyNotice}</p>

        {contactStatus === 'ACCEPTED' ? (
          contactDetails ? (
            <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 p-4 space-y-2 text-sm">
              <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-emerald-700" /> {contactDetails.mobileNumber}</p>
              <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-emerald-700" /> {contactDetails.email}</p>
              {contactDetails.whatsappAllowed && contactDetails.whatsappLink && (
                <a
                  href={contactDetails.whatsappLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  Connect via WhatsApp
                </a>
              )}
            </div>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => void handleRevealContact()}>
              Reveal Authorized Contact Details
            </Button>
          )
        ) : contactStatus === 'PENDING' ? (
          <p className="text-xs font-medium text-amber-700">
            Contact request is currently pending response in Contact Requests.
          </p>
        ) : (
          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <input
              value={contactMsg}
              onChange={(e) => setContactMsg(e.target.value)}
              className="flex-1 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
            />
            <Button
              size="sm"
              loading={sendingRequest}
              onClick={() => void handleSendContactRequest()}
              leftIcon={<Send className="h-3.5 w-3.5" />}
            >
              Send Contact Request
            </Button>
          </div>
        )}
      </Card>

      {horoscopeSummary && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SouthIndianChart
              title={t.horoscope.rasiChartTitle}
              subtitle={`${horoscopeSummary.rasi} • ${horoscopeSummary.nakshatra}`}
              houses={horoscopeSummary.rasiChart.length === 12 ? horoscopeSummary.rasiChart : createEmptyHoroscopeHouses()}
            />
            <SouthIndianChart
              title={t.horoscope.navamsamChartTitle}
              subtitle={`Lagnam: ${horoscopeSummary.lagnam}`}
              houses={horoscopeSummary.navamsamChart.length === 12 ? horoscopeSummary.navamsamChart : createEmptyHoroscopeHouses()}
            />
          </div>
          <p className="text-xs text-charcoal-light">{t.common.disclaimerHoroscope}</p>
        </div>
      )}

      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <Card className="w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-maroon-700">Report Profile</h2>
              <button type="button" onClick={() => setReportOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="space-y-3">
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
              >
                <option value="FAKE_PROFILE">Fake Profile</option>
                <option value="INAPPROPRIATE_CONTENT">Inappropriate Content</option>
                <option value="HARASSMENT">Harassment</option>
                <option value="SCAM">Scam</option>
                <option value="OTHER">Other</option>
              </select>
              <textarea
                rows={3}
                required
                minLength={10}
                placeholder="Describe the concern..."
                value={reportDesc}
                onChange={(e) => setReportDesc(e.target.value)}
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
                <Button type="submit" variant="danger">Submit Report</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
};
