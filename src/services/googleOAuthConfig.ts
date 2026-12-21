import firebaseConfig from '../../firebase-applet-config.json';

export const GOOGLE_CLIENT_ID_STORAGE_KEY = 'intel_sfi_google_client_id';
export const DEFAULT_CONFIGURED_OAUTH_CLIENT_ID = (firebaseConfig.oAuthClientId || '').trim();

export type GoogleClientIdSource = 'env' | 'localStorage' | 'default' | 'none';

export interface ClientIdValidationResult {
  valid: boolean;
  reason?: string;
}

export interface ResolvedGoogleClientId {
  clientId: string;
  source: GoogleClientIdSource;
  validation: ClientIdValidationResult;
  staleLocalStorageIgnored: boolean;
}

const GOOGLE_WEB_CLIENT_ID_REGEX = /^[0-9]+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i;

export function validateGoogleClientIdFormat(clientId: string): ClientIdValidationResult {
  const trimmed = (clientId || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      reason: 'Google OAuth Client ID kosong. Atur VITE_GOOGLE_CLIENT_ID atau masukkan Client ID di Pengaturan.',
    };
  }
  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      reason: 'Format Google OAuth Client ID tidak valid (mengandung spasi).',
    };
  }
  if (!GOOGLE_WEB_CLIENT_ID_REGEX.test(trimmed)) {
    return {
      valid: false,
      reason: 'Format Google OAuth Client ID tidak valid (harus berakhiran .apps.googleusercontent.com, contoh: 123456-abc.apps.googleusercontent.com).',
    };
  }
  return { valid: true };
}

export function maskClientIdForError(clientId: string): string {
  const clean = (clientId || '').trim();
  if (!clean) return '(kosong)';
  if (clean.length <= 24) return clean;
  return `${clean.slice(0, 14)}...${clean.slice(-26)}`;
}

/**
 * Resolves the active Google OAuth Client ID with explicit precedence:
 * 1. Deployment environment (VITE_GOOGLE_CLIENT_ID) when present & valid — prevents stale localStorage from silently overriding deployment config.
 * 2. Custom browser localStorage override when valid.
 * 3. Default configured Client ID from firebase-applet-config.json (legacy AI Studio baseline).
 */
export function resolveGoogleClientId(options?: {
  envClientId?: string;
  localStorageClientId?: string;
  defaultClientId?: string;
}): ResolvedGoogleClientId {
  const envId = (options?.envClientId ?? '').trim();
  const savedId = (options?.localStorageClientId ?? '').trim();
  const defaultId = (options?.defaultClientId ?? DEFAULT_CONFIGURED_OAUTH_CLIENT_ID).trim();

  if (envId) {
    const envVal = validateGoogleClientIdFormat(envId);
    if (envVal.valid) {
      return {
        clientId: envId,
        source: 'env',
        validation: envVal,
        staleLocalStorageIgnored: Boolean(savedId && savedId !== envId),
      };
    }
  }

  if (savedId) {
    const savedVal = validateGoogleClientIdFormat(savedId);
    if (savedVal.valid) {
      return {
        clientId: savedId,
        source: 'localStorage',
        validation: savedVal,
        staleLocalStorageIgnored: false,
      };
    }
    // Stale/malformed localStorage value is ignored rather than breaking login silently
    if (defaultId) {
      return {
        clientId: defaultId,
        source: 'default',
        validation: validateGoogleClientIdFormat(defaultId),
        staleLocalStorageIgnored: true,
      };
    }
    return {
      clientId: savedId,
      source: 'localStorage',
      validation: savedVal,
      staleLocalStorageIgnored: false,
    };
  }

  if (defaultId) {
    return {
      clientId: defaultId,
      source: 'default',
      validation: validateGoogleClientIdFormat(defaultId),
      staleLocalStorageIgnored: false,
    };
  }

  return {
    clientId: '',
    source: 'none',
    validation: validateGoogleClientIdFormat(''),
    staleLocalStorageIgnored: false,
  };
}

export type GoogleOAuthErrorCode =
  | 'invalid_client'
  | 'unauthorized_client'
  | 'origin_mismatch'
  | 'popup_blocked'
  | 'popup_closed'
  | 'access_denied'
  | 'GIS_UNAVAILABLE'
  | 'unknown';

export function classifyGoogleOAuthErrorCode(rawError: string): GoogleOAuthErrorCode {
  const lower = (rawError || '').toLowerCase();
  if (lower.includes('gis_unavailable')) return 'GIS_UNAVAILABLE';
  if (lower.includes('invalid_client') || lower.includes('oauth client was not found')) return 'invalid_client';
  if (lower.includes('unauthorized_client') || lower.includes('auth/unauthorized-domain')) return 'unauthorized_client';
  if (lower.includes('origin_mismatch') || lower.includes('redirect_uri_mismatch')) return 'origin_mismatch';
  if (lower.includes('popup_failed_to_open') || lower.includes('popup_blocked') || lower.includes('auth/popup-blocked')) {
    return 'popup_blocked';
  }
  if (lower.includes('popup_closed') || lower.includes('auth/popup-closed-by-user')) return 'popup_closed';
  if (lower.includes('access_denied')) return 'access_denied';
  return 'unknown';
}

export function mapGoogleOAuthError(
  rawError: string,
  context?: {
    clientId?: string;
    source?: GoogleClientIdSource;
    origin?: string;
  }
): Error {
  const code = classifyGoogleOAuthErrorCode(rawError);
  const maskedId = maskClientIdForError(context?.clientId || '');
  const sourceName = context?.source || 'unknown';
  const origin = context?.origin || (typeof window !== 'undefined' ? window.location.origin : 'origin saat ini');

  switch (code) {
    case 'invalid_client':
      return new Error(
        `OAuth Client ID tidak ditemukan atau tidak valid (Error 401: invalid_client). Client ID aktif (${maskedId}, sumber: ${sourceName}) ditolak Google. Pastikan VITE_GOOGLE_CLIENT_ID pada deployment sudah benar atau atur/hapus Client ID kustom melalui ikon Pengaturan (gerigi).`
      );
    case 'unauthorized_client':
      return new Error(
        `OAuth Client atau domain belum diotorisasi (unauthorized_client). Pastikan tipe OAuth Client adalah Web application di Google Cloud dan domain "${origin}" terdaftar pada Authorized Domains Firebase.`
      );
    case 'origin_mismatch':
      return new Error(
        `Origin aplikasi "${origin}" belum terdaftar di Authorized JavaScript Origins pada Google Cloud OAuth Client (origin_mismatch).`
      );
    case 'popup_blocked':
      return new Error(
        'Popup login Google diblokir oleh browser (popup_blocked). Izinkan popup untuk situs ini lalu coba lagi.'
      );
    case 'popup_closed':
      return new Error(
        'Jendela login Google ditutup sebelum proses otorisasi selesai (popup_closed).'
      );
    case 'access_denied':
      return new Error(
        'Akses Google Workspace ditolak atau dibatalkan (access_denied). Jika OAuth Consent Screen masih berstatus Testing, pastikan email Anda terdaftar sebagai Test User.'
      );
    case 'GIS_UNAVAILABLE':
      return new Error(
        'Google Identity Services (GIS) tidak tersedia di browser ini (GIS_UNAVAILABLE). Mencoba fallback atau periksa pemblokir skrip/ad-blocker.'
      );
    default:
      return new Error(rawError || 'Gagal melakukan autentikasi Google.');
  }
}

export interface WorkspaceUserProfile {
  displayName: string;
  email: string;
  photoURL?: string;
}

export interface WorkspaceSessionStore {
  getAccessToken: () => string | null;
  getUserProfile: () => WorkspaceUserProfile | null;
  getRootFolder: () => { id: string; webViewLink: string } | null;
  setRootFolder: (folder: { id: string; webViewLink: string } | null) => void;
  getModuleSubFolder: (key: string) => { id: string; name: string; webViewLink: string } | undefined;
  setModuleSubFolder: (key: string, folder: { id: string; name: string; webViewLink: string }) => void;
  setSession: (user: WorkspaceUserProfile, accessToken: string) => void;
  clearSession: () => void;
  requireToken: () => string;
}

/**
 * Pure in-memory session store for multi-account Google Workspace auth.
 * Guarantees access tokens are never written to localStorage/sessionStorage
 * and Drive caches are strictly isolated and cleared on logout/account switch.
 */
export function createWorkspaceSessionStore(): WorkspaceSessionStore {
  let accessToken: string | null = null;
  let userProfile: WorkspaceUserProfile | null = null;
  let rootFolder: { id: string; webViewLink: string } | null = null;
  const moduleSubFolders = new Map<string, { id: string; name: string; webViewLink: string }>();

  return {
    getAccessToken: () => accessToken,
    getUserProfile: () => userProfile,
    getRootFolder: () => rootFolder,
    setRootFolder: (folder) => {
      rootFolder = folder;
    },
    getModuleSubFolder: (key) => moduleSubFolders.get(key),
    setModuleSubFolder: (key, folder) => {
      moduleSubFolders.set(key, folder);
    },
    setSession: (user, token) => {
      // Clear previous account's Drive folder caches on every login/switch
      rootFolder = null;
      moduleSubFolders.clear();
      userProfile = user;
      accessToken = token;
    },
    clearSession: () => {
      accessToken = null;
      userProfile = null;
      rootFolder = null;
      moduleSubFolders.clear();
    },
    requireToken: () => {
      if (!accessToken) {
        throw new Error(
          'Google Workspace belum terhubung. Klik "Login dengan Google" untuk menghubungkan Google Drive, Docs, dan Slides.'
        );
      }
      return accessToken;
    },
  };
}
