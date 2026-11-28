import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { adminDb } from '../config/firebase';
import { COLLECTIONS } from '../config/constants';
import type { AdminDocument, UserRole } from '../types/domain';

export function requireAuth(request: CallableRequest<unknown>): string {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Authentication is required to perform this action.');
  }
  return request.auth.uid;
}

export async function requireActiveAdmin(
  request: CallableRequest<unknown>
): Promise<{ uid: string; admin: AdminDocument }> {
  const uid = requireAuth(request);
  const tokenRole = request.auth?.token?.role;
  if (tokenRole !== 'ADMIN') {
    throw new HttpsError('permission-denied', 'Administrator custom claim is required.');
  }

  const adminSnap = await adminDb.collection(COLLECTIONS.ADMINS).doc(uid).get();
  if (!adminSnap.exists) {
    throw new HttpsError('permission-denied', 'Administrator record does not exist.');
  }

  const adminData = adminSnap.data() as AdminDocument;
  if (adminData.active !== true) {
    throw new HttpsError('permission-denied', 'Administrator account is inactive.');
  }

  return { uid, admin: adminData };
}

export function assertMemberRole(role: unknown): asserts role is Extract<UserRole, 'BRIDE' | 'GROOM'> {
  if (role !== 'BRIDE' && role !== 'GROOM') {
    throw new HttpsError('invalid-argument', 'Role must be either BRIDE or GROOM.');
  }
}
