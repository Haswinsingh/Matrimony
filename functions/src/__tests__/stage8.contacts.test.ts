import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpsError } from 'firebase-functions/v2/https';

let seqCounter = 0;

const store = {
  users: new Map<string, Record<string, unknown>>(),
  admins: new Map<string, Record<string, unknown>>(),
  profiles: new Map<string, Record<string, unknown>>(),
  profilePrivate: new Map<string, Record<string, unknown>>(),
  contactRequests: new Map<string, Record<string, unknown>>(),
  conversations: new Map<string, Record<string, unknown>>(),
  whatsappConsents: new Map<string, Record<string, unknown>>(),
  privacySettings: new Map<string, Record<string, unknown>>(),
  notifications: new Map<string, Record<string, unknown>>(),
  notificationPreferences: new Map<string, Record<string, unknown>>(),
  reports: new Map<string, Record<string, unknown>>(),
  rateLimits: new Map<string, Record<string, unknown>>(),
  auditLogs: new Map<string, Record<string, unknown>>(),
};

function getMap(col: string) {
  switch (col) {
    case 'users':
      return store.users;
    case 'admins':
      return store.admins;
    case 'profiles':
      return store.profiles;
    case 'profilePrivate':
      return store.profilePrivate;
    case 'contactRequests':
      return store.contactRequests;
    case 'conversations':
      return store.conversations;
    case 'whatsappConsents':
      return store.whatsappConsents;
    case 'privacySettings':
      return store.privacySettings;
    case 'notifications':
      return store.notifications;
    case 'notificationPreferences':
      return store.notificationPreferences;
    case 'reports':
      return store.reports;
    case 'rateLimits':
      return store.rateLimits;
    case 'auditLogs':
      return store.auditLogs;
    default:
      return new Map<string, Record<string, unknown>>();
  }
}

function makeDocRef(col: string, providedId?: string) {
  const id = providedId ?? `auto_${++seqCounter}`;
  return {
    id,
    col,
    async get() {
      const data = getMap(col).get(id);
      return { exists: Boolean(data), data: () => data, id, ref: makeDocRef(col, id) };
    },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
      const map = getMap(col);
      const prev = opts?.merge ? map.get(id) ?? {} : {};
      map.set(id, { ...prev, ...data });
    },
    async update(data: Record<string, unknown>) {
      const map = getMap(col);
      const prev = map.get(id);
      if (!prev) {
        throw new Error(`Document ${col}/${id} does not exist for update`);
      }
      map.set(id, { ...prev, ...data });
    },
    async delete() {
      getMap(col).delete(id);
    },
  };
}

function makeQuery(col: string) {
  const filters: Array<{ field: string; op: string; val: unknown }> = [];
  let sortField: string | null = null;
  let sortDir: 'asc' | 'desc' = 'asc';
  let maxLimit = 100;

  const q = {
    where(field: string, op: string, val: unknown) {
      filters.push({ field, op, val });
      return q;
    },
    orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
      sortField = field;
      sortDir = dir;
      return q;
    },
    limit(n: number) {
      maxLimit = n;
      return q;
    },
    async get() {
      const entries = Array.from(getMap(col).entries()).filter(([, doc]) =>
        filters.every((f) => {
          if (f.op === '==') return doc[f.field] === f.val;
          if (f.op === 'in' && Array.isArray(f.val)) return f.val.includes(doc[f.field]);
          return true;
        })
      );

      if (sortField) {
        entries.sort(([, a], [, b]) => {
          const av = (a[sortField!] as number | string | undefined) ?? 0;
          const bv = (b[sortField!] as number | string | undefined) ?? 0;
          if (av < bv) return sortDir === 'asc' ? -1 : 1;
          if (av > bv) return sortDir === 'asc' ? 1 : -1;
          return 0;
        });
      }

      const sliced = entries.slice(0, maxLimit);
      return {
        empty: sliced.length === 0,
        docs: sliced.map(([id, data]) => ({
          id,
          data: () => data,
          ref: makeDocRef(col, id),
        })),
      };
    },
  };

  return q;
}

vi.mock('../config/firebase', () => ({
  FieldValue: {
    serverTimestamp: () => Date.now(),
  },
  adminAuth: {
    updateUser: vi.fn().mockResolvedValue(undefined),
    revokeRefreshTokens: vi.fn().mockResolvedValue(undefined),
    setCustomUserClaims: vi.fn().mockResolvedValue(undefined),
  },
  adminDb: {
    collection(col: string) {
      return {
        doc: (id?: string) => makeDocRef(col, id),
        where: (field: string, op: string, val: unknown) => makeQuery(col).where(field, op, val),
        orderBy: (field: string, dir: 'asc' | 'desc' = 'asc') => makeQuery(col).orderBy(field, dir),
      };
    },
    async runTransaction<T>(fn: (tx: {
      get: (ref: ReturnType<typeof makeDocRef>) => ReturnType<ReturnType<typeof makeDocRef>['get']>;
      set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>, opts?: { merge?: boolean }) => void;
      update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => void;
    }) => Promise<T>): Promise<T> {
      const tx = {
        get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>, opts?: { merge?: boolean }) => {
          void ref.set(data, opts);
        },
        update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => {
          void ref.update(data);
        },
      };
      return fn(tx);
    },
  },
}));

import {
  blockMemberHandler,
  cancelContactRequestHandler,
  getAuthorizedContactDetailsHandler,
  getBlockedMembersHandler,
  getContactAccessStatusHandler,
  getIncomingContactRequestsHandler,
  getMySubmittedReportsHandler,
  getOutgoingContactRequestsHandler,
  reportMemberHandler,
  respondToContactRequestHandler,
  sendContactRequestHandler,
  unblockMemberHandler,
} from '../contacts/contactService';
import {
  createServerNotification,
  deleteNotificationHandler,
  getNotificationsHandler,
  getUnreadNotificationCountHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
} from '../notifications/notificationService';
import { updateAccountStatusHandler } from '../auth/authService';
import { requireAuth } from '../utils/errors';

function seedMember(
  uid: string,
  opts: {
    role?: 'BRIDE' | 'GROOM';
    fullName?: string;
    matrimonyId?: string;
    accountStatus?: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
    profileStatus?: 'APPROVED' | 'PENDING_APPROVAL' | 'SUSPENDED';
    isDiscoverable?: boolean;
    contactVisibility?: 'AUTHORIZED_ONLY' | 'HIDDEN';
    allowWhatsAppOnAccept?: boolean;
    blockedUids?: string[];
  } = {}
) {
  const role = opts.role ?? 'GROOM';
  store.users.set(uid, {
    uid,
    role,
    displayName: opts.fullName ?? `Member ${uid}`,
    accountStatus: opts.accountStatus ?? 'ACTIVE',
    blockedUids: opts.blockedUids ?? [],
  });
  store.profiles.set(uid, {
    uid,
    matrimonyId: opts.matrimonyId ?? `TM2026_${uid}`,
    fullName: opts.fullName ?? `Member ${uid}`,
    gender: role === 'BRIDE' ? 'FEMALE' : 'MALE',
    age: 27,
    heightCm: 170,
    status: opts.profileStatus ?? 'APPROVED',
    isDiscoverable: opts.isDiscoverable ?? true,
    photoUrls: [],
    primaryPhotoUrl: null,
  });
  store.profilePrivate.set(uid, {
    uid,
    mobileNumber: `+919876543${uid.slice(-3).padStart(3, '0')}`,
    whatsappNumber: `+919876543${uid.slice(-3).padStart(3, '0')}`,
    email: `${uid}@example.com`,
    contactVisibility: opts.contactVisibility ?? 'AUTHORIZED_ONLY',
    allowWhatsAppOnAccept: opts.allowWhatsAppOnAccept ?? true,
  });
}

import {
  requestWhatsAppConsentHandler,
  respondWhatsAppConsentHandler,
} from '../messaging/messagingService';

describe('Stage 8 – Contact Privacy, Contact Requests & Notification System', () => {
  beforeEach(() => {
    seqCounter = 0;
    store.users.clear();
    store.admins.clear();
    store.profiles.clear();
    store.profilePrivate.clear();
    store.contactRequests.clear();
    store.conversations.clear();
    store.whatsappConsents.clear();
    store.privacySettings.clear();
    store.notifications.clear();
    store.notificationPreferences.clear();
    store.reports.clear();
    store.rateLimits.clear();
    store.auditLogs.clear();

    seedMember('groom_1', { role: 'GROOM', fullName: 'Karthik Sundaram', matrimonyId: 'TM202600101' });
    seedMember('bride_1', { role: 'BRIDE', fullName: 'Divya Lakshmi', matrimonyId: 'TM202600202' });
    seedMember('bride_2', { role: 'BRIDE', fullName: 'Meenakshi Raman', matrimonyId: 'TM202600203' });
  });

  it('enforces authentication on callable boundaries', () => {
    expect(() => requireAuth({ auth: undefined })).toThrow(HttpsError);
    expect(() => requireAuth({ auth: undefined })).toThrow('Authentication is required');
    expect(requireAuth({ auth: { uid: 'groom_1' } })).toBe('groom_1');
  });

  it('requires active and approved status on both sender and recipient', async () => {
    seedMember('pending_bride', { role: 'BRIDE', profileStatus: 'PENDING_APPROVAL' });
    seedMember('suspended_groom', { role: 'GROOM', accountStatus: 'SUSPENDED', profileStatus: 'SUSPENDED' });

    await expect(
      sendContactRequestHandler('pending_bride', { targetUid: 'groom_1', message: 'Vanakkam from family.' })
    ).rejects.toThrow('Only approved members');

    await expect(
      sendContactRequestHandler('suspended_groom', { targetUid: 'bride_1', message: 'Vanakkam from family.' })
    ).rejects.toThrow('Suspended or deactivated');

    await expect(
      sendContactRequestHandler('groom_1', { targetUid: 'pending_bride', message: 'Vanakkam from family.' })
    ).rejects.toThrow('not accepting requests');
  });

  it('prevents self-requests and duplicate requests in either direction', async () => {
    await expect(
      sendContactRequestHandler('groom_1', { targetUid: 'groom_1', message: 'Self request test.' })
    ).rejects.toThrow('cannot send a contact request to yourself');

    const sent = await sendContactRequestHandler('groom_1', {
      targetUid: 'bride_1',
      message: 'Vanakkam! Interested in connecting our families.',
    });
    expect(sent.ok).toBe(true);
    expect(sent.status).toBe('PENDING');

    await expect(
      sendContactRequestHandler('groom_1', {
        targetUid: 'bride_1',
        message: 'Duplicate request attempt.',
      })
    ).rejects.toThrow('already exists');

    await expect(
      sendContactRequestHandler('bride_1', {
        targetUid: 'groom_1',
        message: 'Reverse direction while pending.',
      })
    ).rejects.toThrow('already exists');
  });

  it('enforces accept, reject, cancel state transitions and blocks unauthorized actors', async () => {
    const req1 = await sendContactRequestHandler('groom_1', {
      targetUid: 'bride_1',
      message: 'Vanakkam! Connecting for marriage alliance.',
    });

    // Sender cannot respond to own request; third party cannot respond or cancel
    await expect(
      respondToContactRequestHandler('groom_1', { requestId: req1.requestId, action: 'ACCEPT' })
    ).rejects.toThrow('Only the recipient');
    await expect(
      respondToContactRequestHandler('bride_2', { requestId: req1.requestId, action: 'ACCEPT' })
    ).rejects.toThrow('Only the recipient');
    await expect(cancelContactRequestHandler('bride_1', { requestId: req1.requestId })).rejects.toThrow(
      'Only the sender'
    );

    // Cancel pending request works for sender
    const cancelled = await cancelContactRequestHandler('groom_1', { requestId: req1.requestId });
    expect(cancelled.status).toBe('CANCELLED');
    await expect(
      respondToContactRequestHandler('bride_1', { requestId: req1.requestId, action: 'ACCEPT' })
    ).rejects.toThrow('already CANCELLED');

    // New request rejected then cannot be cancelled
    const req2 = await sendContactRequestHandler('groom_1', {
      targetUid: 'bride_1',
      message: 'Second attempt with parents approval.',
    });
    const rejected = await respondToContactRequestHandler('bride_1', {
      requestId: req2.requestId,
      action: 'REJECT',
    });
    expect(rejected.status).toBe('REJECTED');
    await expect(cancelContactRequestHandler('groom_1', { requestId: req2.requestId })).rejects.toThrow(
      'Only PENDING'
    );
  });

  it('hides contact details before acceptance and reveals them + WhatsApp link only on acceptance & consent', async () => {
    const req = await sendContactRequestHandler('groom_1', {
      targetUid: 'bride_1',
      message: 'Vanakkam! We liked your horoscope and family background.',
    });

    // Hidden while PENDING
    await expect(getAuthorizedContactDetailsHandler('groom_1', { targetUid: 'bride_1' })).rejects.toThrow(
      'only be viewed after a contact request is accepted'
    );
    const pendingStatus = await getContactAccessStatusHandler('groom_1', { targetUid: 'bride_1' });
    expect(pendingStatus).toMatchObject({ status: 'PENDING', canRevealContact: false, direction: 'SENT' });

    // Accept creates conversation, unlocks phone/email ONLY — WhatsApp link stays locked until mutual consent
    const acceptRes = await respondToContactRequestHandler('bride_1', {
      requestId: req.requestId,
      action: 'ACCEPT',
    });

    const detailsBeforeWaConsent = await getAuthorizedContactDetailsHandler('groom_1', {
      targetUid: 'bride_1',
    });
    expect(detailsBeforeWaConsent.mobileNumber).toContain('+919876543');
    expect(detailsBeforeWaConsent.email).toBe('bride_1@example.com');
    expect(detailsBeforeWaConsent.whatsappAllowed).toBe(false);
    expect(detailsBeforeWaConsent.whatsappLink).toBeNull();

    // Mutual WhatsApp consent grants WhatsApp channel link
    await requestWhatsAppConsentHandler('groom_1', { conversationId: acceptRes.conversationId });
    await respondWhatsAppConsentHandler('bride_1', {
      conversationId: acceptRes.conversationId,
      action: 'ACCEPT',
    });

    const details = await getAuthorizedContactDetailsHandler('groom_1', { targetUid: 'bride_1' });
    expect(details.mobileNumber).toContain('+919876543');
    expect(details.email).toBe('bride_1@example.com');
    expect(details.whatsappAllowed).toBe(true);
    expect(details.whatsappLink).toContain('https://wa.me/');

    // Respect allowWhatsAppOnAccept = false
    store.profilePrivate.set('bride_1', {
      ...store.profilePrivate.get('bride_1'),
      allowWhatsAppOnAccept: false,
    });
    const noWaDetails = await getAuthorizedContactDetailsHandler('groom_1', { targetUid: 'bride_1' });
    expect(noWaDetails.whatsappAllowed).toBe(false);
    expect(noWaDetails.whatsappLink).toBeNull();

    // Respect contactVisibility = HIDDEN
    store.profilePrivate.set('bride_1', {
      ...store.profilePrivate.get('bride_1'),
      contactVisibility: 'HIDDEN',
    });
    await expect(getAuthorizedContactDetailsHandler('groom_1', { targetUid: 'bride_1' })).rejects.toThrow(
      /Hidden/i
    );

    // Audit logs recorded contact reveals
    const accessAudits = Array.from(store.auditLogs.values()).filter(
      (a) => a.action === 'CONTACT_DETAILS_ACCESSED'
    );
    expect(accessAudits.length).toBeGreaterThanOrEqual(2);
  });

  it('immediately revokes contact access and blocks future requests upon blocking', async () => {
    const req = await sendContactRequestHandler('groom_1', {
      targetUid: 'bride_1',
      message: 'Vanakkam! Please review our profile.',
    });
    await respondToContactRequestHandler('bride_1', { requestId: req.requestId, action: 'ACCEPT' });

    // Verified authorized initially
    const initial = await getAuthorizedContactDetailsHandler('groom_1', { targetUid: 'bride_1' });
    expect(initial.email).toBe('bride_1@example.com');

    // Recipient blocks sender
    await blockMemberHandler('bride_1', { targetUid: 'groom_1' });

    await expect(getAuthorizedContactDetailsHandler('groom_1', { targetUid: 'bride_1' })).rejects.toThrow(
      'revoked due to a block'
    );
    const statusAfterBlock = await getContactAccessStatusHandler('groom_1', { targetUid: 'bride_1' });
    expect(statusAfterBlock).toMatchObject({ status: 'BLOCKED', canRevealContact: false });

    await expect(
      sendContactRequestHandler('groom_1', {
        targetUid: 'bride_1',
        message: 'Blocked request attempt.',
      })
    ).rejects.toThrow('block restriction');

    const incomingForBride = await getIncomingContactRequestsHandler('bride_1', {});
    expect(incomingForBride.items).toHaveLength(0);
    const outgoingForGroom = await getOutgoingContactRequestsHandler('groom_1', {});
    expect(outgoingForGroom.items).toHaveLength(0);

    const blockedList = await getBlockedMembersHandler('bride_1');
    expect(blockedList.items.map((i) => i.uid)).toContain('groom_1');

    // Unblock removes from block list, but previous accepted access remains revoked
    await unblockMemberHandler('bride_1', { targetUid: 'groom_1' });
    const afterUnblockList = await getBlockedMembersHandler('bride_1');
    expect(afterUnblockList.items).toHaveLength(0);
    await expect(getAuthorizedContactDetailsHandler('groom_1', { targetUid: 'bride_1' })).rejects.toThrow(
      'only be viewed after a contact request is accepted'
    );
  });

  it('revokes contact access and emits notification when a member is suspended by admin', async () => {
    const req = await sendContactRequestHandler('groom_1', {
      targetUid: 'bride_1',
      message: 'Vanakkam! Sharing family request.',
    });
    await respondToContactRequestHandler('bride_1', { requestId: req.requestId, action: 'ACCEPT' });

    await updateAccountStatusHandler(
      'admin_1',
      { uid: 'admin_1', adminLevel: 'SUPER_ADMIN', active: true },
      { targetUid: 'bride_1', accountStatus: 'SUSPENDED', reason: 'Admin moderation suspension test.' }
    );

    await expect(getAuthorizedContactDetailsHandler('groom_1', { targetUid: 'bride_1' })).rejects.toThrow(
      'inactive or unapproved'
    );

    const brideNotifications = await getNotificationsHandler('bride_1', {});
    expect(brideNotifications.items.some((n) => n.type === 'PROFILE_SUSPENDED')).toBe(true);
  });

  it('enforces notification ownership, soft delete, deduplication, and zero contact PII leakage', async () => {
    const id1 = await createServerNotification({
      uid: 'groom_1',
      type: 'PROFILE_APPROVED',
      titleEn: 'Profile Approved',
      titleTa: 'சுயவிவரம் அங்கீகரிக்கப்பட்டது',
      bodyEn: 'Your profile TM202600101 is now visible in verified search.',
      bodyTa: 'உங்கள் சுயவிவரம் TM202600101 இப்போது தேடலில் தெரியும்.',
      link: '/member/profile',
      dedupeKey: 'approved_groom_1',
    });
    expect(id1).toBeTruthy();

    // Duplicate dedupeKey suppressed
    const dupId = await createServerNotification({
      uid: 'groom_1',
      type: 'PROFILE_APPROVED',
      titleEn: 'Profile Approved',
      titleTa: 'சுயவிவரம் அங்கீகரிக்கப்பட்டது',
      bodyEn: 'Duplicate body',
      bodyTa: 'Duplicate',
      dedupeKey: 'approved_groom_1',
    });
    expect(dupId).toBeNull();

    // Second unread notification
    const id2 = await createServerNotification({
      uid: 'groom_1',
      type: 'SYSTEM',
      titleEn: 'Safety Tip',
      titleTa: 'பாதுகாப்பு குறிப்பு',
      bodyEn: 'Only share personal phone after mutual acceptance.',
      bodyTa: 'இருதரப்பு ஒப்புதலுக்குப் பின்னரே தொடர்பு எண்ணைப் பகிரவும்.',
    });

    // Cross-user access denied
    await expect(markNotificationReadHandler('bride_1', { notificationId: id1! })).rejects.toThrow(
      'Cannot modify another member'
    );
    await expect(deleteNotificationHandler('bride_1', { notificationId: id1! })).rejects.toThrow(
      'Cannot delete another member'
    );

    // Soft delete hides id2 and decrements unread count
    const beforeCount = await getUnreadNotificationCountHandler('groom_1');
    expect(beforeCount.unreadCount).toBe(2);

    await deleteNotificationHandler('groom_1', { notificationId: id2! });
    const rawDeleted = store.notifications.get(id2!);
    expect(rawDeleted?.deleted).toBe(true);

    const listAfterDelete = await getNotificationsHandler('groom_1', {});
    expect(listAfterDelete.items).toHaveLength(1);
    expect(listAfterDelete.unreadCount).toBe(1);

    await markAllNotificationsReadHandler('groom_1');
    const finalCount = await getUnreadNotificationCountHandler('groom_1');
    expect(finalCount.unreadCount).toBe(0);

    // Ensure no phone/email leaks in generated notifications after send/accept flow
    await sendContactRequestHandler('groom_1', {
      targetUid: 'bride_2',
      message: 'Vanakkam! Requesting contact.',
    });
    const allNotifs = Array.from(store.notifications.values());
    const serialized = JSON.stringify(allNotifs);
    expect(serialized).not.toContain('+919876543');
    expect(serialized).not.toContain('@example.com');
  });

  it('enforces 10 contact requests per 24 hours rate limit', async () => {
    for (let i = 1; i <= 10; i++) {
      const target = `bride_rl_${i}`;
      seedMember(target, { role: 'BRIDE', fullName: `Bride RL ${i}`, matrimonyId: `TM2026RL${i}` });
      const res = await sendContactRequestHandler('groom_1', {
        targetUid: target,
        message: `Vanakkam family #${i}`,
      });
      expect(res.ok).toBe(true);
    }

    seedMember('bride_rl_11', { role: 'BRIDE', fullName: 'Bride RL 11', matrimonyId: 'TM2026RL11' });
    await expect(
      sendContactRequestHandler('groom_1', {
        targetUid: 'bride_rl_11',
        message: '11th request should be rate limited.',
      })
    ).rejects.toThrow('Daily contact request limit reached (10 per 24 hours)');
  });

  it('handles member profile reports safely and blocks duplicates', async () => {
    await expect(
      reportMemberHandler('groom_1', {
        targetUid: 'groom_1',
        reason: 'FAKE_PROFILE',
        description: 'Cannot report myself here.',
      })
    ).rejects.toThrow('cannot report your own profile');

    const report = await reportMemberHandler('groom_1', {
      targetUid: 'bride_1',
      reason: 'INAPPROPRIATE_CONTENT',
      description: 'Misleading career statement noticed in bio.',
    });
    expect(report.ok).toBe(true);

    await expect(
      reportMemberHandler('groom_1', {
        targetUid: 'bride_1',
        reason: 'SCAM',
        description: 'Second duplicate open report should fail.',
      })
    ).rejects.toThrow('already have an open report');

    const myReports = await getMySubmittedReportsHandler('groom_1');
    expect(myReports.items).toHaveLength(1);
    expect(myReports.items[0].reportedMatrimonyId).toBe('TM202600202');
    expect(myReports.items[0].status).toBe('OPEN');
    expect((myReports.items[0] as Record<string, unknown>).adminNotes).toBeUndefined();
  });
});
