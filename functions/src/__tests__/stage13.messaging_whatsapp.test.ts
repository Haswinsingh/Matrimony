import { beforeEach, describe, expect, it, vi } from 'vitest';

let seqCounter = 0;

const store = {
  users: new Map<string, Record<string, unknown>>(),
  profiles: new Map<string, Record<string, unknown>>(),
  profilePrivate: new Map<string, Record<string, unknown>>(),
  contactRequests: new Map<string, Record<string, unknown>>(),
  conversations: new Map<string, Record<string, unknown>>(),
  messages: new Map<string, Record<string, unknown>>(),
  whatsappConsents: new Map<string, Record<string, unknown>>(),
  privacySettings: new Map<string, Record<string, unknown>>(),
  presence: new Map<string, Record<string, unknown>>(),
  notifications: new Map<string, Record<string, unknown>>(),
  notificationPreferences: new Map<string, Record<string, unknown>>(),
  rateLimits: new Map<string, Record<string, unknown>>(),
  auditLogs: new Map<string, Record<string, unknown>>(),
};

function getMap(col: string) {
  const m = (store as Record<string, Map<string, Record<string, unknown>>>)[col];
  if (!m) {
    const fallback = new Map<string, Record<string, unknown>>();
    (store as Record<string, Map<string, Record<string, unknown>>>)[col] = fallback;
    return fallback;
  }
  return m;
}

function makeDocRef(col: string, providedId?: string) {
  const id = providedId ?? `doc_${++seqCounter}`;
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
      if (!prev) throw new Error(`Doc ${col}/${id} does not exist for update`);
      map.set(id, { ...prev, ...data });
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
          if (f.op === 'array-contains') return Array.isArray(doc[f.field]) && (doc[f.field] as unknown[]).includes(f.val);
          if (f.op === 'in' && Array.isArray(f.val)) return f.val.includes(doc[f.field]);
          return true;
        })
      );

      if (sortField) {
        entries.sort((a, b) => {
          const av = String(a[1][sortField!] ?? '');
          const bv = String(b[1][sortField!] ?? '');
          return sortDir === 'desc' ? bv.localeCompare(av) : av.localeCompare(bv);
        });
      }

      const sliced = entries.slice(0, maxLimit);
      return {
        empty: sliced.length === 0,
        size: sliced.length,
        docs: sliced.map(([id, data]) => ({
          id,
          exists: true,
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
    serverTimestamp: () => new Date().toISOString(),
  },
  Timestamp: {
    now: () => ({ toDate: () => new Date() }),
  },
  adminMessaging: {
    sendEachForMulticast: vi.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })),
  },
  adminDb: {
    collection: (col: string) => ({
      doc: (id?: string) => makeDocRef(col, id),
      where: (field: string, op: string, val: unknown) => makeQuery(col).where(field, op, val),
      orderBy: (field: string, dir?: 'asc' | 'desc') => makeQuery(col).orderBy(field, dir),
      limit: (n: number) => makeQuery(col).limit(n),
    }),
    async runTransaction<T>(
      fn: (tx: {
        get: (ref: ReturnType<typeof makeDocRef>) => ReturnType<ReturnType<typeof makeDocRef>['get']>;
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>, opts?: { merge?: boolean }) => void;
        update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => void;
      }) => Promise<T>
    ) {
      const tx = {
        get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>, opts?: { merge?: boolean }) => {
          const map = getMap(ref.col);
          const prev = opts?.merge ? map.get(ref.id) ?? {} : {};
          map.set(ref.id, { ...prev, ...data });
        },
        update: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => {
          const map = getMap(ref.col);
          const prev = map.get(ref.id);
          if (!prev) throw new Error(`Missing doc ${ref.col}/${ref.id} in tx.update`);
          map.set(ref.id, { ...prev, ...data });
        },
      };
      return fn(tx);
    },
  },
}));

import {
  blockMemberHandler,
  respondToContactRequestHandler,
  sendContactRequestHandler,
} from '../contacts/contactService';
import {
  deleteMessageHandler,
  endConversationHandler,
  getAuthorizedWhatsAppChannelHandler,
  getConversationMessagesHandler,
  getConversationsHandler,
  markMessageDeliveredHandler,
  markMessageReadHandler,
  requestWhatsAppConsentHandler,
  respondWhatsAppConsentHandler,
  revokeWhatsAppConsentHandler,
  sendMessageHandler,
  updatePresenceStatusHandler,
  updatePrivacySettingsHandler,
} from '../messaging/messagingService';
import { sendWhatsAppCloudTemplate } from '../messaging/whatsappCloudService';

function seedMember(
  uid: string,
  role: 'BRIDE' | 'GROOM',
  fullName: string,
  matrimonyId: string
) {
  const numericSuffix = String(matrimonyId.replace(/\D/g, '').slice(-5)).padStart(5, '0');
  store.users.set(uid, {
    uid,
    role,
    accountStatus: 'ACTIVE',
    blockedUids: [],
    fcmTokens: [],
  });
  store.profiles.set(uid, {
    uid,
    matrimonyId,
    role,
    gender: role === 'BRIDE' ? 'FEMALE' : 'MALE',
    status: 'APPROVED',
    isDiscoverable: true,
    fullName,
    mainPhotoUrl: null,
    currentCity: 'Chennai',
  });
  store.profilePrivate.set(uid, {
    uid,
    mobileNumber: `+9198400${numericSuffix}`,
    whatsappNumber: `+9198400${numericSuffix}`,
    email: `${uid}@example.com`,
    contactVisibility: 'AUTHORIZED_ONLY',
    allowWhatsAppOnAccept: true,
  });
}

describe('Stage 13 – Private Messaging, Granular Privacy & Mutual WhatsApp Consent', () => {
  beforeEach(() => {
    seqCounter = 0;
    Object.values(store).forEach((m) => m.clear());
    delete process.env.WHATSAPP_CLOUD_ACCESS_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;

    seedMember('groom_a', 'GROOM', 'Arjun Natarajan', 'TM20261001');
    seedMember('bride_b', 'BRIDE', 'Kavya Ramanathan', 'TM20261002');
    seedMember('outsider_c', 'GROOM', 'Surya Kumar', 'TM20261003');
  });

  it('creates conversation only upon accepted contact request, enforces participant-only messaging, tracks receipts, and supports deletion & ending', async () => {
    const req = await sendContactRequestHandler('groom_a', {
      targetUid: 'bride_b',
      message: 'Vanakkam! Seeking respected family connection.',
    });

    // Outsider cannot fabricate or access a conversation without acceptance
    await expect(
      getConversationMessagesHandler('outsider_c', { conversationId: 'bride_b__groom_a' })
    ).rejects.toThrow(/not found|permission|not a participant/i);

    const acc = await respondToContactRequestHandler('bride_b', {
      requestId: req.requestId,
      action: 'ACCEPT',
    });
    expect(acc.status).toBe('ACCEPTED');
    expect(acc.conversationId).toBe('bride_b__groom_a');

    // Outsider still blocked from reading or sending inside pair conversation
    await expect(
      sendMessageHandler('outsider_c', {
        conversationId: 'bride_b__groom_a',
        messageType: 'TEXT',
        messageText: 'Intruder hello',
      })
    ).rejects.toThrow(/participant/i);

    // Groom sends a message -> SENT
    const msgRes = await sendMessageHandler('groom_a', {
      conversationId: 'bride_b__groom_a',
      messageType: 'TEXT',
      messageText: 'Vanakkam! Glad to connect.',
    });
    expect(msgRes.ok).toBe(true);

    // Recipient marks delivered -> DELIVERED, then read -> READ & clears unread count
    await markMessageDeliveredHandler('bride_b', { conversationId: 'bride_b__groom_a' });
    let thread = await getConversationMessagesHandler('bride_b', { conversationId: 'bride_b__groom_a' });
    expect(thread.items[0].deliveryStatus).toBe('DELIVERED');

    await markMessageReadHandler('bride_b', { conversationId: 'bride_b__groom_a' });
    thread = await getConversationMessagesHandler('groom_a', { conversationId: 'bride_b__groom_a' });
    expect(thread.items[0].deliveryStatus).toBe('READ');

    // Only sender can delete for everyone; receiver can delete for self
    await expect(
      deleteMessageHandler('bride_b', { messageId: msgRes.messageId, mode: 'FOR_EVERYONE' })
    ).rejects.toThrow(/Only the sender/i);

    await deleteMessageHandler('groom_a', { messageId: msgRes.messageId, mode: 'FOR_EVERYONE' });
    thread = await getConversationMessagesHandler('bride_b', { conversationId: 'bride_b__groom_a' });
    expect(thread.items[0].deletedForAll).toBe(true);

    // Ending conversation stops future messages
    await endConversationHandler('bride_b', { conversationId: 'bride_b__groom_a' });
    await expect(
      sendMessageHandler('groom_a', {
        conversationId: 'bride_b__groom_a',
        messageType: 'TEXT',
        messageText: 'Trying after end',
      })
    ).rejects.toThrow(/ended/i);
  });

  it('enforces granular privacy controls (whoCanSendRequests, online status masking, allowChatPhotos)', async () => {
    await updatePrivacySettingsHandler('bride_b', {
      whoCanSendRequests: 'NONE',
      showOnlineStatus: false,
      showLastSeen: false,
      allowChatPhotos: false,
    });

    await expect(
      sendContactRequestHandler('outsider_c', {
        targetUid: 'bride_b',
        message: 'Testing closed incoming requests.',
      })
    ).rejects.toThrow(/disabled/i);

    // Re-enable opposite gender requests and verify accepted pair respects presence masking and chat photo block
    await updatePrivacySettingsHandler('bride_b', {
      whoCanSendRequests: 'OPPOSITE_GENDER_ONLY',
      showOnlineStatus: false,
      showLastSeen: false,
      allowChatPhotos: false,
    });
    const req = await sendContactRequestHandler('groom_a', {
      targetUid: 'bride_b',
      message: 'Opposite gender request check.',
    });
    await respondToContactRequestHandler('bride_b', { requestId: req.requestId, action: 'ACCEPT' });
    await updatePresenceStatusHandler('bride_b', { online: true });

    const convs = await getConversationsHandler('groom_a');
    expect(convs.items[0].presence.online).toBe(false);
    expect(convs.items[0].presence.lastSeenAt).toBeNull();

    await expect(
      sendMessageHandler('groom_a', {
        conversationId: 'bride_b__groom_a',
        messageType: 'IMAGE',
        messageText: '',
        attachmentPath: 'chat-attachments/bride_b__groom_a/groom_a/photo.jpg',
      })
    ).rejects.toThrow(/disabled/i);
  });

  it('gates WhatsApp channel strictly behind explicit mutual consent, supports revocation/blocking, and does not fake WhatsApp Cloud API delivery', async () => {
    const req = await sendContactRequestHandler('groom_a', {
      targetUid: 'bride_b',
      message: 'Vanakkam for marriage alliance discussion.',
    });
    await respondToContactRequestHandler('bride_b', { requestId: req.requestId, action: 'ACCEPT' });

    // One-sided consent is insufficient
    await requestWhatsAppConsentHandler('groom_a', { conversationId: 'bride_b__groom_a' });
    const partial = await getAuthorizedWhatsAppChannelHandler('groom_a', {
      conversationId: 'bride_b__groom_a',
    });
    expect(partial.allowed).toBe(false);
    expect(partial.whatsappLink).toBeNull();

    // Mutual consent unlocks redirect link
    await respondWhatsAppConsentHandler('bride_b', {
      conversationId: 'bride_b__groom_a',
      action: 'ACCEPT',
    });
    const granted = await getAuthorizedWhatsAppChannelHandler('groom_a', {
      conversationId: 'bride_b__groom_a',
    });
    expect(granted.allowed).toBe(true);
    expect(granted.whatsappLink).toContain('https://wa.me/9198400');

    // Revoking immediately locks WhatsApp access
    await revokeWhatsAppConsentHandler('bride_b', { conversationId: 'bride_b__groom_a' });
    const revoked = await getAuthorizedWhatsAppChannelHandler('groom_a', {
      conversationId: 'bride_b__groom_a',
    });
    expect(revoked.allowed).toBe(false);
    expect(revoked.whatsappLink).toBeNull();

    // Re-grant then block member revokes conversation & WhatsApp access
    await respondWhatsAppConsentHandler('bride_b', {
      conversationId: 'bride_b__groom_a',
      action: 'ACCEPT',
    });
    await blockMemberHandler('bride_b', { targetUid: 'groom_a' });
    await expect(
      getAuthorizedWhatsAppChannelHandler('groom_a', { conversationId: 'bride_b__groom_a' })
    ).rejects.toThrow(/blocked/i);

    // WhatsApp Cloud Business API returns unconfigured cleanly without fabricating external send
    const cloudRes = await sendWhatsAppCloudTemplate({
      rawPhone: '+919840010002',
      templateName: 'matrimony_event_alert',
      bodyParameters: ['Manamalai 2026'],
    });
    expect(cloudRes).toEqual({
      configured: false,
      sent: false,
      providerMessageId: null,
      reason: 'WHATSAPP_CLOUD_NOT_CONFIGURED',
    });
  });
});
