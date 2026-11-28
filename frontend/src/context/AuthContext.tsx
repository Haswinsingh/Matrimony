import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signOut,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { doc, getDoc } from 'firebase/firestore';
import {
  auth,
  db,
  firebaseConfigStatus,
  functions,
  isFirebaseConfigured,
} from '@/lib/firebase';
import { mapFirebaseAuthError, normalizeIndianPhoneNumber } from '@/lib/authErrors';
import type { UserDocument, UserRole } from '@shared/types/domain';

interface CurrentUserResponse {
  initialized: boolean;
  uid: string;
  role: UserRole | null;
  accountStatus: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  adminActive: boolean;
  adminLevel: 'SUPER_ADMIN' | 'MODERATOR' | null;
  user: UserDocument | null;
}

interface AuthState {
  user: User | null;
  role: UserRole | null;
  accountStatus: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | null;
  adminActive: boolean;
  emailVerified: boolean;
  loading: boolean;
  isFirebaseConfigured: boolean;
  authNotice: string | null;
  signInWithEmail: (email: string, password: string) => Promise<UserRole | null>;
  registerMemberWithEmail: (
    email: string,
    password: string,
    memberRole: 'BRIDE' | 'GROOM',
    displayName: string
  ) => Promise<void>;
  sendOtpToPhone: (rawPhone: string, recaptchaContainerId: string) => Promise<ConfirmationResult>;
  confirmPhoneOtp: (
    confirmation: ConfirmationResult,
    otpCode: string,
    memberRole: 'BRIDE' | 'GROOM',
    displayName?: string
  ) => Promise<UserRole | null>;
  resendVerificationEmail: () => Promise<void>;
  verifyAdminSession: () => Promise<boolean>;
  resetPassword: (email: string) => Promise<void>;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

async function fetchBackendUserState(firebaseUser: User): Promise<CurrentUserResponse | null> {
  await firebaseUser.getIdToken(true);

  if (functions) {
    const getCurrentUserFn = httpsCallable<unknown, CurrentUserResponse>(
      functions,
      'getCurrentUser'
    );
    const res = await getCurrentUserFn({});
    return res.data;
  }

  // Fallback check if functions instance is unavailable
  const tokenResult = await firebaseUser.getIdTokenResult(true);
  const claimRole = tokenResult.claims.role as UserRole | undefined;
  if (claimRole === 'ADMIN' && db) {
    const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
    const active = adminSnap.exists() && adminSnap.data()?.active === true;
    return {
      initialized: true,
      uid: firebaseUser.uid,
      role: active ? 'ADMIN' : null,
      accountStatus: active ? 'ACTIVE' : 'SUSPENDED',
      emailVerified: firebaseUser.emailVerified,
      phoneVerified: Boolean(firebaseUser.phoneNumber),
      adminActive: active,
      adminLevel: active ? (adminSnap.data()?.adminLevel ?? 'MODERATOR') : null,
      user: null,
    };
  }

  return null;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [accountStatus, setAccountStatus] = useState<'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | null>(
    null
  );
  const [adminActive, setAdminActive] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(
    firebaseConfigStatus?.diagnosticMessage ?? null
  );
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  const syncUserState = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setUser(null);
      setRole(null);
      setAccountStatus(null);
      setAdminActive(false);
      setEmailVerified(false);
      setLoading(false);
      return;
    }

    setUser(firebaseUser);
    setEmailVerified(firebaseUser.emailVerified);

    try {
      const state = await fetchBackendUserState(firebaseUser);
      if (state) {
        setRole(state.role);
        setAccountStatus(state.accountStatus);
        setAdminActive(state.adminActive);
        setEmailVerified(state.emailVerified);
        setAuthNotice(null);
      } else {
        setRole(null);
        setAccountStatus(null);
        setAdminActive(false);
      }
    } catch (err) {
      const msg = mapFirebaseAuthError(err);
      setAuthNotice(msg);
      setRole(null);
      setAdminActive(false);
      if (msg.toLowerCase().includes('suspended') || msg.toLowerCase().includes('deactivated')) {
        setAccountStatus('SUSPENDED');
        if (auth) await signOut(auth);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      void syncUserState(firebaseUser);
    });
    return () => unsub();
  }, [syncUserState]);

  const signInWithEmail = async (email: string, password: string): Promise<UserRole | null> => {
    if (!auth) {
      throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* variables to .env.local.');
    }
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const state = await fetchBackendUserState(cred.user);
      setUser(cred.user);
      setRole(state?.role ?? null);
      setAccountStatus(state?.accountStatus ?? null);
      setAdminActive(Boolean(state?.adminActive));
      setEmailVerified(cred.user.emailVerified);
      return state?.role ?? null;
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const registerMemberWithEmail = async (
    email: string,
    password: string,
    memberRole: 'BRIDE' | 'GROOM',
    displayName: string
  ): Promise<void> => {
    if (!auth || !functions) {
      throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* variables to .env.local.');
    }
    if (memberRole !== 'BRIDE' && memberRole !== 'GROOM') {
      throw new Error('Invalid registration role. Only BRIDE or GROOM is allowed.');
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(cred.user);
      const initFn = httpsCallable(functions, 'initializeMemberAccount');
      await initFn({
        role: memberRole,
        displayName,
        preferredLanguage: window.localStorage.getItem('tm_ui_lang') === 'ta' ? 'ta' : 'en',
      });
      await cred.user.getIdToken(true);
      await syncUserState(cred.user);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const sendOtpToPhone = async (
    rawPhone: string,
    recaptchaContainerId: string
  ): Promise<ConfirmationResult> => {
    if (!auth) {
      throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* variables to .env.local.');
    }
    const phoneE164 = normalizeIndianPhoneNumber(rawPhone);
    try {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
      const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
        size: 'invisible',
      });
      recaptchaRef.current = verifier;
      return await signInWithPhoneNumber(auth, phoneE164, verifier);
    } catch (err) {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const confirmPhoneOtp = async (
    confirmation: ConfirmationResult,
    otpCode: string,
    memberRole: 'BRIDE' | 'GROOM',
    displayName = 'Community Member'
  ): Promise<UserRole | null> => {
    if (!functions) {
      throw new Error('Firebase Functions are not configured.');
    }
    if (memberRole !== 'BRIDE' && memberRole !== 'GROOM') {
      throw new Error('Invalid member role.');
    }
    try {
      const cred = await confirmation.confirm(otpCode.trim());
      let state = await fetchBackendUserState(cred.user);

      if (state && !state.initialized) {
        const initFn = httpsCallable(functions, 'initializeMemberAccount');
        await initFn({
          role: memberRole,
          displayName,
          phoneNumber: cred.user.phoneNumber ?? undefined,
          preferredLanguage: window.localStorage.getItem('tm_ui_lang') === 'ta' ? 'ta' : 'en',
        });
        state = await fetchBackendUserState(cred.user);
      }

      if (state?.role === 'ADMIN') {
        await signOut(auth!);
        throw new Error('Administrators must sign in through the dedicated Admin Login page.');
      }

      setUser(cred.user);
      setRole(state?.role ?? null);
      setAccountStatus(state?.accountStatus ?? null);
      setAdminActive(false);
      return state?.role ?? null;
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const resendVerificationEmail = async () => {
    if (!auth?.currentUser) {
      throw new Error('No signed-in user.');
    }
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const verifyAdminSession = async (): Promise<boolean> => {
    if (!auth?.currentUser) return false;
    try {
      const state = await fetchBackendUserState(auth.currentUser);
      const isValidAdmin = Boolean(state && state.role === 'ADMIN' && state.adminActive);
      setAdminActive(isValidAdmin);
      if (isValidAdmin) {
        setRole('ADMIN');
        setAccountStatus(state?.accountStatus ?? 'ACTIVE');
      }
      return isValidAdmin;
    } catch {
      return false;
    }
  };

  const resetPassword = async (email: string) => {
    if (!auth) {
      throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* variables to .env.local.');
    }
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const refreshSession = async () => {
    if (!auth?.currentUser) return;
    await auth.currentUser.reload();
    await syncUserState(auth.currentUser);
  };

  const logout = async () => {
    if (auth) {
      await signOut(auth);
    }
    setUser(null);
    setRole(null);
    setAccountStatus(null);
    setAdminActive(false);
    setEmailVerified(false);
    setAuthNotice(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        accountStatus,
        adminActive,
        emailVerified,
        loading,
        isFirebaseConfigured,
        authNotice,
        signInWithEmail,
        registerMemberWithEmail,
        sendOtpToPhone,
        confirmPhoneOtp,
        resendVerificationEmail,
        verifyAdminSession,
        resetPassword,
        refreshSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
