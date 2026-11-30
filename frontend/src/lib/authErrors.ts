/**
 * Normalizes 10-digit or +91 Indian mobile numbers to E.164 (`+91XXXXXXXXXX`).
 */
export function normalizeIndianPhoneNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
    return `+${digits}`;
  }
  throw new Error('Enter a valid 10-digit Indian mobile number (starting with 6-9).');
}

export function mapFirebaseAuthError(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return 'Authentication failed. Please try again.';
  }

  const code = 'code' in error ? String((error as { code?: string }).code) : '';
  const message = 'message' in error ? String((error as { message?: string }).message) : '';

  switch (code) {
    case 'auth/invalid-verification-code':
      return 'The OTP entered is invalid. Please check the 6-digit code and try again.';
    case 'auth/code-expired':
      return 'Your OTP has expired. Please request a new OTP after the cooldown.';
    case 'auth/too-many-requests':
      return 'Too many attempts detected. Please wait a few minutes before retrying.';
    case 'auth/quota-exceeded':
    case 'auth/internal-error':
      return 'SMS delivery is temporarily unavailable. Please try again shortly.';
    case 'auth/captcha-check-failed':
      return 'reCAPTCHA verification failed. Refresh and try again.';
    case 'auth/invalid-phone-number':
      return 'Invalid mobile number format. Use a valid 10-digit Indian mobile number.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password.';
    case 'auth/user-not-found':
      return 'No account found with this email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled or suspended. Please contact support.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters.';
    case 'auth/configuration-not-found':
      return 'Firebase Authentication is not enabled yet in Firebase Console (Authentication -> Get Started -> enable Email/Password and Phone providers).';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider (Email/Password or Phone) is disabled in Firebase Console -> Authentication -> Sign-in method.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Firebase Auth. Add it in Firebase Console -> Authentication -> Settings -> Authorized domains.';
    case 'auth/network-request-failed':
      return 'Network request failed. If VITE_USE_FIREBASE_EMULATORS=true is set, ensure local Firebase Emulators are running (ports 9099/5001/8080/9199).';
    case 'functions/permission-denied':
    case 'permission-denied':
      return message || 'Access denied for this account.';
    case 'functions/already-exists':
      return message || 'This account is already initialized.';
    case 'functions/failed-precondition':
      return message || 'Account role conflict detected.';
    default:
      return message || 'Authentication failed. Please try again.';
  }
}
