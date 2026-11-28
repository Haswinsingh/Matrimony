import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import {
  Ban,
  Check,
  Flag,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  AuthorizedContactDetails,
  ContactRequestDocument,
  MemberDiscoveryProfile,
} from '@shared/types/domain';
import { functions } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { mapFirebaseAuthError } from '@/lib/authErrors';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState, SampleDataBanner } from '@/components/ui/StateBlocks';

interface RequestPairItem {
  request: ContactRequestDocument;
  peerProfile: MemberDiscoveryProfile | null;
}

interface BlockedItem {
  uid: string;
  matrimonyId: string | null;
  fullName: string;
}

interface SubmittedReportItem {
  reportId: string;
  reportedMatrimonyId: string;
  reason: string;
  description: string;
  status: string;
}

export const ContactRequestsPage: React.FC = () => {
  const { t } = useI18n();
  const { isFirebaseConfigured } = useAuth();

  const [tab, setTab] = useState<'INCOMING' | 'OUTGOING' | 'BLOCKED' | 'REPORTS'>('INCOMING');
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [incoming, setIncoming] = useState<RequestPairItem[]>([]);
  const [outgoing, setOutgoing] = useState<RequestPairItem[]>([]);
  const [blocked, setBlocked] = useState<BlockedItem[]>([]);
  const [reports, setReports] = useState<SubmittedReportItem[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [revealedContact, setRevealedContact] = useState<AuthorizedContactDetails | null>(null);
  const [reportTarget, setReportTarget] = useState<{ uid: string; label: string } | null>(null);
  const [reportReason, setReportReason] = useState('FAKE_PROFILE');
  const [reportDesc, setReportDesc] = useState('');

  const loadAll = useCallback(async () => {
    if (!isFirebaseConfigured || !functions) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const [inFn, outFn, blkFn, repFn] = [
        httpsCallable<unknown, { items: RequestPairItem[] }>(functions, 'getIncomingContactRequests'),
        httpsCallable<unknown, { items: RequestPairItem[] }>(functions, 'getOutgoingContactRequests'),
        httpsCallable<unknown, { items: BlockedItem[] }>(functions, 'getBlockedMembers'),
        httpsCallable<unknown, { items: SubmittedReportItem[] }>(functions, 'getMySubmittedReports'),
      ];
      const [inRes, outRes, blkRes, repRes] = await Promise.all([
        inFn({ status: 'ALL', limit: 30, offset: 0 }),
        outFn({ status: 'ALL', limit: 30, offset: 0 }),
        blkFn({}),
        repFn({}),
      ]);
      setIncoming(inRes.data.items);
      setOutgoing(outRes.data.items);
      setBlocked(blkRes.data.items);
      setReports(repRes.data.items);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [isFirebaseConfigured]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRespond = async (requestId: string, action: 'ACCEPT' | 'REJECT') => {
    if (!functions) return;
    setBusyId(requestId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const fn = httpsCallable(functions, 'respondToContactRequest');
      await fn({ requestId, action });
      setSuccessMsg(action === 'ACCEPT' ? 'Contact request accepted.' : 'Contact request declined.');
      await loadAll();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (requestId: string) => {
    if (!functions) return;
    if (!window.confirm('Cancel this pending contact request?')) return;
    setBusyId(requestId);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'cancelContactRequest');
      await fn({ requestId });
      setSuccessMsg('Contact request cancelled.');
      await loadAll();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleRevealContact = async (targetUid: string) => {
    if (!functions) return;
    setBusyId(targetUid);
    setErrorMsg(null);
    try {
      const fn = httpsCallable<unknown, AuthorizedContactDetails>(
        functions,
        'getAuthorizedContactDetails'
      );
      const res = await fn({ targetUid });
      setRevealedContact(res.data);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleBlock = async (targetUid: string, label: string) => {
    if (!functions) return;
    if (!window.confirm(`Block ${label}? This immediately revokes contact access.`)) return;
    setBusyId(targetUid);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'blockMember');
      await fn({ targetUid });
      setSuccessMsg('Member blocked and existing contact access revoked.');
      await loadAll();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleUnblock = async (targetUid: string) => {
    if (!functions) return;
    setBusyId(targetUid);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'unblockMember');
      await fn({ targetUid });
      setSuccessMsg('Member unblocked.');
      await loadAll();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!functions || !reportTarget) return;
    setBusyId(reportTarget.uid);
    setErrorMsg(null);
    try {
      const fn = httpsCallable(functions, 'reportMember');
      await fn({ targetUid: reportTarget.uid, reason: reportReason, description: reportDesc });
      setReportTarget(null);
      setReportDesc('');
      setSuccessMsg('Report submitted confidentially for moderator review.');
      await loadAll();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {!isFirebaseConfigured && <Badge variant="gold">{t.common.sampleBadge}</Badge>}
          <h1 className="mt-1 font-serif text-2xl font-bold text-maroon-700 dark:text-gold-300">
            {t.member.contactRequests} &amp; Privacy Controls
          </h1>
          <p className="text-sm text-charcoal-muted dark:text-stone-400">
            Phone numbers, email, and WhatsApp links stay private until a request is mutually accepted.
          </p>
        </div>
        {isFirebaseConfigured && (
          <Button size="sm" variant="outline" onClick={() => void loadAll()} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
            Refresh
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-stone-200 dark:border-stone-800 pb-3">
        {(
          [
            ['INCOMING', `Incoming (${incoming.length})`],
            ['OUTGOING', `Outgoing (${outgoing.length})`],
            ['BLOCKED', `Blocked (${blocked.length})`],
            ['REPORTS', `My Reports (${reports.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
              tab === key
                ? 'bg-maroon-700 text-white'
                : 'bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-charcoal-muted dark:text-stone-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}
      {successMsg && <SampleDataBanner message={successMsg} />}

      {loading ? (
        <LoadingState label="Loading contact requests..." />
      ) : !isFirebaseConfigured ? (
        <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="maroon">TM-SAMPLE-201</Badge>
              <Badge variant="amber">PREVIEW</Badge>
            </div>
            <h2 className="font-serif text-lg font-semibold">Sample Request Preview</h2>
            <p className="text-xs text-charcoal-muted">
              Connect Firebase (.env.local) to send, accept, cancel, block, report, and reveal authorized contacts.
            </p>
          </div>
          <Lock className="h-5 w-5 text-maroon-700" />
        </Card>
      ) : (
        <>
          {tab === 'INCOMING' &&
            (incoming.length === 0 ? (
              <EmptyState title="No incoming contact requests" description="Approved members interested in your profile will appear here." />
            ) : (
              <div className="space-y-4">
                {incoming.map(({ request, peerProfile }) => (
                  <Card key={request.requestId} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="maroon">{request.senderMatrimonyId}</Badge>
                        <Badge variant={request.status === 'ACCEPTED' ? 'green' : request.status === 'PENDING' ? 'amber' : 'neutral'}>
                          {request.status}
                        </Badge>
                      </div>
                      <Link to={`/member/profile/${request.senderUid}`} className="font-serif text-lg font-semibold hover:underline block">
                        {peerProfile?.fullName ?? 'Member'}
                      </Link>
                      <p className="text-xs text-charcoal-muted dark:text-stone-400">“{request.message}”</p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {request.status === 'PENDING' && (
                        <>
                          <Button
                            size="sm"
                            loading={busyId === request.requestId}
                            onClick={() => void handleRespond(request.requestId, 'ACCEPT')}
                            leftIcon={<Check className="h-3.5 w-3.5" />}
                          >
                            Accept
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            loading={busyId === request.requestId}
                            onClick={() => void handleRespond(request.requestId, 'REJECT')}
                          >
                            Decline
                          </Button>
                        </>
                      )}
                      {request.status === 'ACCEPTED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={busyId === request.senderUid}
                          onClick={() => void handleRevealContact(request.senderUid)}
                          leftIcon={<Phone className="h-3.5 w-3.5" />}
                        >
                          View Contact
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleBlock(request.senderUid, request.senderMatrimonyId)}
                        leftIcon={<Ban className="h-3.5 w-3.5" />}
                      >
                        Block
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setReportTarget({ uid: request.senderUid, label: request.senderMatrimonyId })
                        }
                        leftIcon={<Flag className="h-3.5 w-3.5" />}
                      >
                        Report
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            ))}

          {tab === 'OUTGOING' &&
            (outgoing.length === 0 ? (
              <EmptyState title="No outgoing contact requests" description="Browse approved Brides or Grooms to send your first request." />
            ) : (
              <div className="space-y-4">
                {outgoing.map(({ request, peerProfile }) => (
                  <Card key={request.requestId} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="maroon">{request.receiverMatrimonyId}</Badge>
                        <Badge variant={request.status === 'ACCEPTED' ? 'green' : request.status === 'PENDING' ? 'amber' : 'neutral'}>
                          {request.status}
                        </Badge>
                      </div>
                      <Link to={`/member/profile/${request.receiverUid}`} className="font-serif text-lg font-semibold hover:underline block">
                        {peerProfile?.fullName ?? 'Member'}
                      </Link>
                      <p className="text-xs text-charcoal-muted dark:text-stone-400">“{request.message}”</p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {request.status === 'PENDING' && (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={busyId === request.requestId}
                          onClick={() => void handleCancel(request.requestId)}
                        >
                          Cancel Request
                        </Button>
                      )}
                      {request.status === 'ACCEPTED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={busyId === request.receiverUid}
                          onClick={() => void handleRevealContact(request.receiverUid)}
                          leftIcon={<Phone className="h-3.5 w-3.5" />}
                        >
                          View Contact
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            ))}

          {tab === 'BLOCKED' &&
            (blocked.length === 0 ? (
              <EmptyState title="No blocked members" description="Members you block cannot view your profile or contact you." />
            ) : (
              <div className="space-y-3">
                {blocked.map((b) => (
                  <Card key={b.uid} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-sm">{b.fullName}</p>
                      <p className="text-xs text-charcoal-light">{b.matrimonyId ?? b.uid}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      loading={busyId === b.uid}
                      onClick={() => void handleUnblock(b.uid)}
                    >
                      Unblock
                    </Button>
                  </Card>
                ))}
              </div>
            ))}

          {tab === 'REPORTS' &&
            (reports.length === 0 ? (
              <EmptyState title="No submitted reports" description="Your confidential safety reports appear here." />
            ) : (
              <div className="space-y-3">
                {reports.map((r) => (
                  <Card key={r.reportId} className="p-4 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="red">{r.reason}</Badge>
                      <Badge variant="amber">{r.status}</Badge>
                      <span className="text-xs font-semibold">{r.reportedMatrimonyId}</span>
                    </div>
                    <p className="text-xs text-charcoal-muted">{r.description}</p>
                  </Card>
                ))}
              </div>
            ))}
        </>
      )}

      {/* Revealed Authorized Contact Details Modal */}
      {revealedContact && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <Card goldAccent className="w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Badge variant="maroon">{revealedContact.matrimonyId}</Badge>
                <h2 className="mt-1 font-serif text-xl font-bold text-maroon-700 dark:text-gold-300">
                  {revealedContact.fullName}
                </h2>
              </div>
              <button type="button" onClick={() => setRevealedContact(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 text-sm">
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-maroon-700" />
                <span>{revealedContact.mobileNumber}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-maroon-700" />
                <span>{revealedContact.email}</span>
              </p>
            </div>

            {revealedContact.whatsappAllowed && revealedContact.whatsappLink ? (
              <a
                href={revealedContact.whatsappLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <MessageCircle className="h-4 w-4" />
                Message on WhatsApp
              </a>
            ) : (
              <p className="text-xs text-charcoal-light">
                WhatsApp sharing is disabled by this member’s privacy settings.
              </p>
            )}
          </Card>
        </div>
      )}

      {/* Report Dialog */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <Card className="w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-maroon-700 flex items-center gap-2">
                <ShieldAlert className="h-5 w-5" />
                Report {reportTarget.label}
              </h2>
              <button type="button" onClick={() => setReportTarget(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-charcoal-light">
              Your identity as a reporter is kept strictly confidential from the reported member.
            </p>
            <form onSubmit={handleSubmitReport} className="space-y-3">
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
              >
                <option value="FAKE_PROFILE">Fake Profile</option>
                <option value="INAPPROPRIATE_CONTENT">Inappropriate Content</option>
                <option value="HARASSMENT">Harassment</option>
                <option value="SCAM">Scam / Financial Request</option>
                <option value="OTHER">Other</option>
              </select>
              <textarea
                rows={3}
                required
                minLength={10}
                placeholder="Describe the concern (min 10 characters)..."
                value={reportDesc}
                onChange={(e) => setReportDesc(e.target.value)}
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setReportTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="danger">
                  Submit Report
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
};
