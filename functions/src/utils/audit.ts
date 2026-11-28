import { adminDb, FieldValue } from '../config/firebase';
import { COLLECTIONS } from '../config/constants';
import type { UserRole } from '../types/domain';

export interface WriteAuditInput {
  actorUid: string;
  actorRole: UserRole | 'SYSTEM';
  action: string;
  targetCollection: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}

/**
 * Appends an immutable audit log record in Firestore.
 * Uses Admin SDK; client writes to `auditLogs` are blocked by Security Rules.
 */
export async function writeAuditLog(input: WriteAuditInput): Promise<string> {
  const ref = adminDb.collection(COLLECTIONS.AUDIT_LOGS).doc();
  await ref.set({
    logId: ref.id,
    actorUid: input.actorUid,
    actorRole: input.actorRole,
    action: input.action,
    targetCollection: input.targetCollection,
    targetId: input.targetId,
    metadata: input.metadata ?? {},
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}
