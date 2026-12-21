import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/drive.readonly');
provider.addScope('https://www.googleapis.com/auth/drive.file');

// Flag to indicate if we are in the middle of a sign-in flow.
let isSigningIn = false;
// Cache the access token in memory (never in localStorage/sessionStorage).
let cachedAccessToken: string | null = null;
// Google OAuth 2.0 access tokens expire after 3600s (1 hour). Track expiry with a 5-minute safety margin.
const TOKEN_TTL_MS = 55 * 60 * 1000;
let tokenExpiresAt = 0;
let activeRefreshPromise: Promise<{ user: User; accessToken: string } | null> | null = null;

const PENDING_REDIRECT_KEY = 'dts_auth_redirect_pending_ts';
const PENDING_REDIRECT_TTL_MS = 5 * 60 * 1000;

export const isInEmbeddedIframe = (): boolean => {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
};

export const hasPendingAuthRedirect = (): boolean => {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    const raw = window.sessionStorage.getItem(PENDING_REDIRECT_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || Date.now() - ts > PENDING_REDIRECT_TTL_MS) {
      window.sessionStorage.removeItem(PENDING_REDIRECT_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

export const clearPendingAuthRedirect = (): void => {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(PENDING_REDIRECT_KEY);
    }
  } catch {
    // ignore
  }
};

type RedirectResolution = {
  user: User | null;
  accessToken: string | null;
  hadPendingRedirect: boolean;
  error?: any;
};

let redirectCheckPromise: Promise<RedirectResolution> | null = null;

export const resolveRedirectSignIn = (): Promise<RedirectResolution> => {
  if (redirectCheckPromise) {
    return redirectCheckPromise;
  }
  const hadPending = hasPendingAuthRedirect();
  redirectCheckPromise = (async () => {
    try {
      await auth.authStateReady();
      const result = await getRedirectResult(auth);
      if (result?.user) {
        clearPendingAuthRedirect();
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (credential?.accessToken) {
          cachedAccessToken = credential.accessToken;
          tokenExpiresAt = Date.now() + TOKEN_TTL_MS;
          notifyTokenListeners(cachedAccessToken, result.user);
          return {
            user: result.user,
            accessToken: cachedAccessToken,
            hadPendingRedirect: hadPending,
          };
        }
      }
      if (hadPending) {
        clearPendingAuthRedirect();
      }
      return {
        user: null,
        accessToken: null,
        hadPendingRedirect: hadPending,
      };
    } catch (error: any) {
      console.error('Redirect sign-in resolution error:', error);
      clearPendingAuthRedirect();
      return {
        user: null,
        accessToken: null,
        hadPendingRedirect: hadPending,
        error,
      };
    }
  })();
  return redirectCheckPromise;
};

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

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void,
  onAuthRedirectIncomplete?: (error?: any) => void
) => {
  let isDisposed = false;
  let authEventSeq = 0;

  // Warm up Firebase Auth & resolve any returning Google OAuth redirect immediately on load
  void resolveRedirectSignIn();

  const unsubscribe = onAuthStateChanged(auth, async (user: User | null) => {
    const seq = ++authEventSeq;
    const redirectOutcome = await resolveRedirectSignIn();
    if (isDisposed || seq !== authEventSeq) return;

    const activeUser = user || redirectOutcome.user || auth.currentUser;
    if (activeUser) {
      const validToken = getLatestAccessTokenSync();
      if (validToken) {
        if (onAuthSuccess) onAuthSuccess(activeUser, validToken);
      } else if (!isSigningIn) {
        // Token has not been acquired through popup/redirect in this session yet or has expired
        if (onAuthFailure) onAuthFailure();
        if (redirectOutcome.hadPendingRedirect) {
          onAuthRedirectIncomplete?.(redirectOutcome.error);
        }
      }
    } else {
      cachedAccessToken = null;
      tokenExpiresAt = 0;
      if (onAuthFailure) onAuthFailure();
      if (redirectOutcome.hadPendingRedirect) {
        onAuthRedirectIncomplete?.(redirectOutcome.error);
      }
    }
  });

  return () => {
    isDisposed = true;
    unsubscribe();
  };
};

export interface GoogleSignInOptions {
  allowRedirectFallback?: boolean;
}

export const googleSignIn = async (
  options: GoogleSignInOptions = { allowRedirectFallback: true }
): Promise<{ user: User; accessToken: string } | null> => {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  const allowRedirectFallback = options.allowRedirectFallback !== false;

  activeRefreshPromise = (async () => {
    try {
      isSigningIn = true;
      const currentEmail = auth.currentUser?.email;
      if (currentEmail) {
        provider.setCustomParameters({ login_hint: currentEmail });
      } else {
        provider.setCustomParameters({ prompt: 'select_account' });
      }

      const result = await signInWithPopup(auth, provider);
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
      const isPopupBlocked =
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment';

      if (isPopupBlocked) {
        if (allowRedirectFallback && !isInEmbeddedIframe()) {
          // Top-level browser blocked popup (common on mobile Safari/Chrome/Edge or strict popup blockers).
          // Fall back automatically to full-page redirect login.
          try {
            if (typeof window !== 'undefined' && window.sessionStorage) {
              window.sessionStorage.setItem(PENDING_REDIRECT_KEY, String(Date.now()));
            }
          } catch {
            // ignore
          }
          await signInWithRedirect(auth, provider);
          return null;
        }

        const friendlyErr: any = new Error(
          'Your browser blocked the Google Sign-In popup window. Allow popups or open the app in a new tab to sign in.'
        );
        friendlyErr.code = 'auth/popup-blocked';
        friendlyErr.isPopupBlocked = true;
        friendlyErr.isEmbeddedIframe = isInEmbeddedIframe();
        throw friendlyErr;
      }

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        const cancelErr: any = new Error('Google sign-in popup was closed before completing authentication.');
        cancelErr.code = code;
        cancelErr.isCancelled = true;
        throw cancelErr;
      }

      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        const domainErr: any = new Error(
          `Domain "${host}" is not authorized for Firebase Google Sign-In.`
        );
        domainErr.code = code;
        throw domainErr;
      }

      console.error('Google Sign-in error:', error);
      throw error;
    } finally {
      isSigningIn = false;
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
};

export const refreshGoogleAccessToken = async (): Promise<string | null> => {
  const res = await googleSignIn({ allowRedirectFallback: false });
  return res?.accessToken ?? null;
};

export const getAccessToken = async (): Promise<string | null> => {
  return getLatestAccessTokenSync();
};

export const logout = async () => {
  clearPendingAuthRedirect();
  await signOut(auth);
  cachedAccessToken = null;
  tokenExpiresAt = 0;
  notifyTokenListeners(null, null);
};

