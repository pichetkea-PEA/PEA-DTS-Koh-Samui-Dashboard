import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  getRedirectResult,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const createGoogleProvider = (loginHint?: string | null): GoogleAuthProvider => {
  const googleProvider = new GoogleAuthProvider();
  googleProvider.addScope('https://www.googleapis.com/auth/drive.readonly');
  googleProvider.addScope('https://www.googleapis.com/auth/drive.file');
  if (loginHint) {
    googleProvider.setCustomParameters({ login_hint: loginHint });
  } else {
    googleProvider.setCustomParameters({ prompt: 'select_account' });
  }
  return googleProvider;
};

// Flag to indicate if we are in the middle of a sign-in flow.
let isSigningIn = false;
// Cache the access token in memory (never in localStorage/sessionStorage).
let cachedAccessToken: string | null = null;
// Google OAuth 2.0 access tokens expire after 3600s (1 hour). Track expiry with a 5-minute safety margin.
const TOKEN_TTL_MS = 55 * 60 * 1000;
let tokenExpiresAt = 0;

export type GoogleSignInResult =
  | { user: User; accessToken: string }
  | { cancelled: true }
  | null;

let activeRefreshPromise: Promise<GoogleSignInResult> | null = null;

// Clean up any stale redirect marker from earlier versions
const LEGACY_PENDING_REDIRECT_KEY = 'dts_auth_redirect_pending_ts';
try {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.removeItem(LEGACY_PENDING_REDIRECT_KEY);
  }
} catch {
  // ignore
}

export const isInEmbeddedIframe = (): boolean => {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
};

/**
 * Proactively initializes Firebase Auth's internal gapi + hidden auth iframe on ALL browsers
 * (Firebase only does this automatically on iOS/Safari, which causes desktop Chrome/Edge to
 * spend 1–4 seconds loading the auth iframe during the first click and expire browser user
 * activation, triggering false auth/popup-blocked errors).
 */
export const warmUpAuthPopupResolver = (): void => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const runWarmUp = () => {
    if (!document.body) return;
    try {
      const authInternal = auth as any;
      const resolver = authInternal?._popupRedirectResolver;
      if (resolver && typeof resolver._initialize === 'function') {
        void Promise.resolve(resolver._initialize(authInternal)).catch(() => {
          // Safe to ignore; signInWithPopup will retry initialization if needed.
        });
      }
    } catch {
      // ignore
    }
  };

  if (document.body) {
    runWarmUp();
  } else {
    window.addEventListener('DOMContentLoaded', runWarmUp, { once: true });
  }
};

// Begin warming up immediately so the hidden auth iframe is ready well before the user clicks ADMIN ACCESS
warmUpAuthPopupResolver();

type TokenChangeListener = (token: string | null, user: User | null) => void;
const tokenListeners = new Set<TokenChangeListener>();

export const onAccessTokenChange = (listener: TokenChangeListener): (() => void) => {
  tokenListeners.add(listener);
  return () => {
    tokenListeners.delete(listener);
  };
};

const notifyTokenListeners = (token: string | null, user: User | null) => {
  tokenListeners.forEach((listener) => {
    try {
      listener(token, user);
    } catch (err) {
      console.warn('Error in token listener:', err);
    }
  });
};

export const getLatestAccessTokenSync = (): string | null => {
  if (!cachedAccessToken) return null;
  if (tokenExpiresAt > 0 && Date.now() > tokenExpiresAt) {
    return null;
  }
  return cachedAccessToken;
};

export const isAccessTokenExpired = (): boolean => {
  if (!cachedAccessToken) return true;
  if (tokenExpiresAt > 0 && Date.now() > tokenExpiresAt) return true;
  return false;
};

export const markAccessTokenInvalid = (): void => {
  cachedAccessToken = null;
  tokenExpiresAt = 0;
};

let redirectCheckPromise: Promise<void> | null = null;
const checkAnyRedirectResultSilently = (): Promise<void> => {
  if (redirectCheckPromise) return redirectCheckPromise;
  redirectCheckPromise = (async () => {
    try {
      const result = await getRedirectResult(auth, browserPopupRedirectResolver);
      if (result?.user) {
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (credential?.accessToken) {
          cachedAccessToken = credential.accessToken;
          tokenExpiresAt = Date.now() + TOKEN_TTL_MS;
          notifyTokenListeners(cachedAccessToken, result.user);
        }
      }
    } catch {
      // Ignore redirect check errors silently
    }
  })();
  return redirectCheckPromise;
};

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  let isDisposed = false;

  // Ensure the popup resolver is warmed up once mounted
  warmUpAuthPopupResolver();
  void checkAnyRedirectResultSilently();

  const unsubscribe = onAuthStateChanged(auth, async (user: User | null) => {
    await checkAnyRedirectResultSilently();
    if (isDisposed) return;

    const activeUser = user || auth.currentUser;
    if (activeUser) {
      const validToken = getLatestAccessTokenSync();
      if (validToken) {
        if (onAuthSuccess) onAuthSuccess(activeUser, validToken);
      } else if (!isSigningIn) {
        // Token has not been acquired through popup in this session yet or has expired
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      tokenExpiresAt = 0;
      if (onAuthFailure) onAuthFailure();
    }
  });

  return () => {
    isDisposed = true;
    unsubscribe();
  };
};

export const googleSignIn = async (): Promise<GoogleSignInResult> => {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  // Keep everything before signInWithPopup 100% synchronous so browser user-gesture activation stays intact
  const currentEmail = auth.currentUser?.email;
  const signInProvider = createGoogleProvider(currentEmail);

  activeRefreshPromise = (async (): Promise<GoogleSignInResult> => {
    try {
      isSigningIn = true;
      const result = await signInWithPopup(auth, signInProvider, browserPopupRedirectResolver);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('Failed to obtain Google Drive access token');
      }

      cachedAccessToken = credential.accessToken;
      tokenExpiresAt = Date.now() + TOKEN_TTL_MS;
      notifyTokenListeners(cachedAccessToken, result.user);
      return { user: result.user, accessToken: cachedAccessToken };
    } catch (error: any) {
      const code = String(error?.code || '');

      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        // Re-trigger resolver warm-up so a retry click opens the popup immediately
        warmUpAuthPopupResolver();
        const friendlyErr: any = new Error(
          'Your browser blocked the Google Sign-In popup window. Please allow popups for this site and click Retry Sign-In.'
        );
        friendlyErr.code = 'auth/popup-blocked';
        friendlyErr.isPopupBlocked = true;
        friendlyErr.isEmbeddedIframe = isInEmbeddedIframe();
        throw friendlyErr;
      }

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        // User dismissed the popup before completing login; handle cleanly without throwing an error
        return { cancelled: true };
      }

      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        const domainErr: any = new Error(
          `Domain "${host}" is not authorized for Firebase Google Sign-In.`
        );
        domainErr.code = code;
        throw domainErr;
      }

      console.warn('Google Sign-in error:', error);
      throw error;
    } finally {
      isSigningIn = false;
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
};

export const refreshGoogleAccessToken = async (): Promise<string | null> => {
  try {
    const res = await googleSignIn();
    return res && 'accessToken' in res ? res.accessToken : null;
  } catch {
    return null;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return getLatestAccessTokenSync();
};

export const logout = async () => {
  await signOut(auth);
  cachedAccessToken = null;
  tokenExpiresAt = 0;
  notifyTokenListeners(null, null);
};

