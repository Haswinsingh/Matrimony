import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';

export interface FirebaseEnvStatus {
  configured: boolean;
  hasAnyValue: boolean;
  missingVars: string[];
  placeholderVars: string[];
  usingEmulators: boolean;
  appCheckConfigured: boolean;
  diagnosticMessage: string | null;
}

const REQUIRED_CLIENT_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

function isPlaceholderValue(val: string): boolean {
  const lower = val.trim().toLowerCase();
  return (
    !lower ||
    lower.startsWith('your_') ||
    lower.startsWith('your-') ||
    lower.includes('<your') ||
    lower === 'xxxxxxxxxxxx'
  );
}

export function validateFrontendFirebaseEnv(
  env: Record<string, string | boolean | undefined> = import.meta.env
): FirebaseEnvStatus {
  const missingVars: string[] = [];
  const placeholderVars: string[] = [];
  let hasAnyValue = false;

  for (const key of REQUIRED_CLIENT_KEYS) {
    const raw = typeof env[key] === 'string' ? (env[key] as string).trim() : '';
    if (raw.length > 0) hasAnyValue = true;
    if (!raw) {
      missingVars.push(key);
    } else if (isPlaceholderValue(raw)) {
      placeholderVars.push(key);
    }
  }

  const configured = missingVars.length === 0 && placeholderVars.length === 0;
  const usingEmulators = env.VITE_USE_FIREBASE_EMULATORS === 'true';
  const appCheckKey =
    typeof env.VITE_FIREBASE_APPCHECK_SITE_KEY === 'string'
      ? env.VITE_FIREBASE_APPCHECK_SITE_KEY.trim()
      : '';
  const appCheckConfigured = Boolean(appCheckKey && !isPlaceholderValue(appCheckKey));

  let diagnosticMessage: string | null = null;
  if (!configured && hasAnyValue) {
    const parts: string[] = [];
    if (missingVars.length > 0) parts.push(`missing: ${missingVars.join(', ')}`);
    if (placeholderVars.length > 0) parts.push(`placeholder values: ${placeholderVars.join(', ')}`);
    diagnosticMessage = `Incomplete Firebase configuration in frontend/.env.local (${parts.join('; ')}).`;
  }

  return {
    configured,
    hasAnyValue,
    missingVars,
    placeholderVars,
    usingEmulators,
    appCheckConfigured,
    diagnosticMessage,
  };
}

export const firebaseConfigStatus = validateFrontendFirebaseEnv();

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '',
};

export const isFirebaseConfigured = firebaseConfigStatus.configured;

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;
let functionsInstance: Functions | null = null;
let emulatorsConnected = false;

if (isFirebaseConfigured) {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  authInstance = getAuth(app);
  void setPersistence(authInstance, browserLocalPersistence);
  dbInstance = getFirestore(app);
  storageInstance = getStorage(app);
  functionsInstance = getFunctions(app, 'asia-south1');

  if (firebaseConfigStatus.appCheckConfigured && !firebaseConfigStatus.usingEmulators) {
    const siteKey = String(import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY || '').trim();
    void import('firebase/app-check')
      .then(({ initializeAppCheck, ReCaptchaV3Provider }) => {
        if (app && siteKey) {
          initializeAppCheck(app, {
            provider: new ReCaptchaV3Provider(siteKey),
            isTokenAutoRefreshEnabled: true,
          });
        }
      })
      .catch(() => {
        // Optional App Check failure should not crash startup unless enforced in Console
      });
  }

  if (firebaseConfigStatus.usingEmulators && !emulatorsConnected) {
    connectAuthEmulator(authInstance, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(dbInstance, '127.0.0.1', 8080);
    connectStorageEmulator(storageInstance, '127.0.0.1', 9199);
    connectFunctionsEmulator(functionsInstance, '127.0.0.1', 5001);
    emulatorsConnected = true;
  }
} else if (firebaseConfigStatus.diagnosticMessage) {
  console.warn(`[Firebase Init] ${firebaseConfigStatus.diagnosticMessage}`);
}

export const firebaseApp = app;
export const auth = authInstance;
export const db = dbInstance;
export const storage = storageInstance;
export const functions = functionsInstance;
