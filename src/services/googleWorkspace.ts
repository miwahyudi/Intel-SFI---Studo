import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { SfiModulePackageV2 } from '../types/sfi';
import {
  pushEducatorGuideToGoogleDocs,
  pushStudentWorksheetToGoogleDocs,
} from './googleDocsSfiExporter';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/presentations',
];

export const ROOT_DRIVE_FOLDER_NAME = 'Intel SFI Module Studio';
const GOOGLE_CLIENT_ID_STORAGE_KEY = 'intel_sfi_google_client_id';
export const DEFAULT_CONFIGURED_OAUTH_CLIENT_ID = firebaseConfig.oAuthClientId || '';

export interface GoogleUserProfile {
  displayName: string;
  email: string;
  photoURL?: string;
}

export interface WorkspaceExportResult {
  id: string;
  title: string;
  url: string;
  kind: 'drive' | 'drive_bundle' | 'docs' | 'worksheet_docs' | 'slides';
  folderId?: string;
  folderName?: string;
  folderUrl?: string;
}

export interface DriveDraftFileItem {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink?: string;
}

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
  expires_in?: number;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: GisTokenResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => GisTokenClient;
          revoke?: (accessToken: string, done?: () => void) => void;
        };
      };
    };
  }
}

// Keep Firebase Auth initialized as graceful fallback when GIS CDN is unavailable
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const firebaseGoogleProvider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => firebaseGoogleProvider.addScope(scope));

// Access token & user session are held STRICTLY in JS memory (never localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedUserProfile: GoogleUserProfile | null = null;
let cachedRootFolder: { id: string; webViewLink: string } | null = null;
const cachedModuleSubFolders = new Map<string, { id: string; name: string; webViewLink: string }>();

// ================= GOOGLE_CLIENT_ID SETTINGS (localStorage + ENV fallback) =================

export function getSavedCustomGoogleClientId(): string {
  try {
    return (localStorage.getItem(GOOGLE_CLIENT_ID_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveCustomGoogleClientId(clientId: string): void {
  try {
    const trimmed = clientId.trim();
    if (trimmed) {
      localStorage.setItem(GOOGLE_CLIENT_ID_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(GOOGLE_CLIENT_ID_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getEnvGoogleClientId(): string {
  const envVal = (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string | undefined) || '';
  return envVal.trim();
}

export function getEffectiveGoogleClientId(): string {
  return (
    getSavedCustomGoogleClientId() ||
    getEnvGoogleClientId() ||
    DEFAULT_CONFIGURED_OAUTH_CLIENT_ID
  );
}

export function getGoogleClientIdSource(): 'localStorage' | 'env' | 'default' | 'none' {
  if (getSavedCustomGoogleClientId()) return 'localStorage';
  if (getEnvGoogleClientId()) return 'env';
  if (DEFAULT_CONFIGURED_OAUTH_CLIENT_ID) return 'default';
  return 'none';
}

// ================= AUTHENTICATION (Google Identity Services + Profile Fetch) =================

export function initGoogleAuth(
  onAuthSuccess?: (user: GoogleUserProfile, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (fbUser: User | null) => {
    if (cachedUserProfile && cachedAccessToken) {
      onAuthSuccess?.(cachedUserProfile, cachedAccessToken);
      return;
    }
    if (fbUser && cachedAccessToken) {
      cachedUserProfile = {
        displayName: fbUser.displayName || 'Pengguna Google',
        email: fbUser.email || '',
        photoURL: fbUser.photoURL || undefined,
      };
      onAuthSuccess?.(cachedUserProfile, cachedAccessToken);
    } else if (!isSigningIn && !cachedAccessToken) {
      onAuthFailure?.();
    }
  });
}

async function fetchGoogleProfileFromDrive(accessToken: string): Promise<GoogleUserProfile> {
  try {
    const res = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)',
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (res.ok) {
      const data = await res.json();
      const u = data?.user;
      if (u) {
        return {
          displayName: u.displayName || u.emailAddress || 'Pengguna Google',
          email: u.emailAddress || '',
          photoURL: u.photoLink || undefined,
        };
      }
    }
  } catch {
    // Fallback below
  }
  return {
    displayName: 'Akun Google Terhubung',
    email: 'Google Workspace Aktif',
  };
}

function requestGisAccessToken(clientId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2?.initTokenClient) {
      reject(new Error('GIS_UNAVAILABLE'));
      return;
    }

    let settled = false;
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: WORKSPACE_SCOPES.join(' '),
      callback: (response: GisTokenResponse) => {
        if (settled) return;
        settled = true;
        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'Otorisasi Google dibatalkan atau gagal memperoleh access token.'
            )
          );
          return;
        }
        resolve(response.access_token);
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        if (err?.type === 'popup_closed') {
          reject(new Error('Jendela login Google ditutup sebelum proses selesai.'));
        } else if (err?.type === 'popup_failed_to_open') {
          reject(new Error('Popup login Google diblokir oleh browser. Izinkan popup untuk situs ini.'));
        } else {
          reject(new Error(err?.message || 'Gagal membuka autentikasi Google Identity Services.'));
        }
      },
    });

    tokenClient.requestAccessToken({ prompt: cachedAccessToken ? '' : 'select_account' });
  });
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: GoogleUserProfile;
  accessToken: string;
}> {
  const clientId = getEffectiveGoogleClientId();
  if (!clientId) {
    throw new Error(
      'Google Client ID belum diatur. Klik ikon gerigi di samping tombol Login untuk memasukkan GOOGLE_CLIENT_ID.'
    );
  }

  try {
    isSigningIn = true;

    // Prefer official Google Identity Services (google.accounts.oauth2.initTokenClient)
    if (window.google?.accounts?.oauth2?.initTokenClient) {
      const accessToken = await requestGisAccessToken(clientId);
      const profile = await fetchGoogleProfileFromDrive(accessToken);
      cachedAccessToken = accessToken;
      cachedUserProfile = profile;
      cachedRootFolder = null;
      cachedModuleSubFolders.clear();
      return { user: profile, accessToken };
    }

    // Graceful fallback to Firebase Auth Google Popup when GIS script hasn't loaded yet
    const result = await signInWithPopup(auth, firebaseGoogleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Gagal memperoleh token akses Google Workspace. Coba masuk kembali.');
    }
    const profile: GoogleUserProfile = {
      displayName: result.user.displayName || 'Pengguna Google',
      email: result.user.email || '',
      photoURL: result.user.photoURL || undefined,
    };
    cachedAccessToken = credential.accessToken;
    cachedUserProfile = profile;
    cachedRootFolder = null;
    cachedModuleSubFolders.clear();
    return { user: profile, accessToken: credential.accessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getGoogleAccessToken(): string | null {
  return cachedAccessToken;
}

export function getCachedGoogleUser(): GoogleUserProfile | null {
  return cachedUserProfile;
}

export async function signOutGoogleWorkspace(): Promise<void> {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  cachedUserProfile = null;
  cachedRootFolder = null;
  cachedModuleSubFolders.clear();

  if (tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(tokenToRevoke);
    } catch {
      // Ignore revoke errors
    }
  }
  try {
    await auth.signOut();
  } catch {
    // Ignore Firebase signOut errors if signed in via GIS only
  }
}

function requireToken(): string {
  if (!cachedAccessToken) {
    throw new Error('Silakan klik "Login dengan Google" terlebih dahulu untuk menghubungkan Google Drive, Docs, dan Slides.');
  }
  return cachedAccessToken;
}

// ================= GOOGLE DRIVE FOLDER & FILE MANAGEMENT =================

function sanitizeDriveFilename(raw: string): string {
  return (raw || 'Modul_Intel_SFI')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90);
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getWorkingFileMimeType(
  fileType: SfiModulePackageV2['working_files_bundle'][number]['file_type']
): string {
  switch (fileType) {
    case 'CSV_DATASET':
      return 'text/csv';
    case 'JUPYTER_NOTEBOOK_JSON':
      return 'application/json';
    case 'MARKDOWN_GUIDE':
      return 'text/markdown';
    default:
      return 'text/plain';
  }
}

async function ensureRootSfiFolder(
  token: string
): Promise<{ id: string; webViewLink: string }> {
  if (cachedRootFolder) return cachedRootFolder;

  const query = `mimeType = 'application/vnd.google-apps.folder' and name = '${ROOT_DRIVE_FOLDER_NAME}' and trashed = false`;
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)&spaces=drive&pageSize=5`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (searchRes.ok) {
    const searchData = await searchRes.json();
    const existing = searchData?.files?.[0];
    if (existing?.id) {
      cachedRootFolder = {
        id: existing.id,
        webViewLink: existing.webViewLink || `https://drive.google.com/drive/folders/${existing.id}`,
      };
      return cachedRootFolder;
    }
  }

  // Create root folder "Intel SFI Module Studio"
  const createRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: ROOT_DRIVE_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
        description: 'Folder utama proyek dan paket modul Intel® Skills for Innovation (SFI)',
      }),
    }
  );

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Gagal membuat folder utama "${ROOT_DRIVE_FOLDER_NAME}" (${createRes.status}): ${errText.slice(0, 180)}`);
  }

  const created = await createRes.json();
  cachedRootFolder = {
    id: created.id,
    webViewLink: created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`,
  };
  return cachedRootFolder;
}

async function ensureModuleSubFolder(
  token: string,
  pkg: SfiModulePackageV2
): Promise<{ id: string; name: string; webViewLink: string }> {
  const safeTitle = sanitizeDriveFilename(pkg.metadata.title);
  const subFolderName = `${safeTitle} - Intel SFI (${getTodayIsoDate()})`;
  const cacheKey = `${safeTitle}__${pkg.metadata.age_group}`;

  const cached = cachedModuleSubFolders.get(cacheKey);
  if (cached) return cached;

  const rootFolder = await ensureRootSfiFolder(token);

  // Check if a sub-folder for today with the exact same name already exists inside root folder
  const escapedName = subFolderName.replace(/'/g, "\\'");
  const query = `mimeType = 'application/vnd.google-apps.folder' and name = '${escapedName}' and '${rootFolder.id}' in parents and trashed = false`;
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)&spaces=drive&pageSize=5`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (searchRes.ok) {
    const searchData = await searchRes.json();
    const existing = searchData?.files?.[0];
    if (existing?.id) {
      const info = {
        id: existing.id,
        name: existing.name || subFolderName,
        webViewLink: existing.webViewLink || `https://drive.google.com/drive/folders/${existing.id}`,
      };
      cachedModuleSubFolders.set(cacheKey, info);
      return info;
    }
  }

  // Create new module sub-folder inside "Intel SFI Module Studio"
  const createRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: subFolderName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [rootFolder.id],
        description: `Paket Modul Intel® SFI: ${pkg.metadata.title} (${pkg.metadata.age_group})`,
      }),
    }
  );

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Gagal membuat sub-folder modul di Google Drive (${createRes.status}): ${errText.slice(0, 180)}`);
  }

  const created = await createRes.json();
  const info = {
    id: created.id,
    name: created.name || subFolderName,
    webViewLink: created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`,
  };
  cachedModuleSubFolders.set(cacheKey, info);
  return info;
}

async function moveDriveFileToFolder(
  token: string,
  fileId: string,
  targetFolderId: string
): Promise<void> {
  try {
    const metaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?fields=parents`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const meta = metaRes.ok ? await metaRes.json() : null;
    const prevParents = Array.isArray(meta?.parents) ? meta.parents.join(',') : '';

    const params = new URLSearchParams({ addParents: targetFolderId });
    if (prevParents) {
      params.set('removeParents', prevParents);
    }

    await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?${params.toString()}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Non-fatal: document still exists in Drive even if moving parent fails
  }
}

async function uploadMultipartDriveFile(
  token: string,
  options: {
    name: string;
    mimeType: string;
    content: string;
    description?: string;
    parentFolderId?: string;
  }
): Promise<{ id: string; name: string; webViewLink?: string }> {
  const metadata: Record<string, unknown> = {
    name: options.name,
    mimeType: options.mimeType,
  };
  if (options.description) metadata.description = options.description;
  if (options.parentFolderId) metadata.parents = [options.parentFolderId];

  const boundary = 'intel_sfi_boundary_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${options.mimeType}; charset=UTF-8`,
    '',
    options.content,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal menyimpan "${options.name}" ke Google Drive (${res.status}): ${errText.slice(0, 180)}`);
  }

  return res.json();
}

/**
 * Saves the complete module package to Google Drive inside:
 * "Intel SFI Module Studio" / "[Judul Modul] - Intel SFI (YYYY-MM-DD)"
 * containing [Judul_Modul]_Draft.json + all working_files_bundle files.
 */
export async function saveModulePackageToDrive(
  pkg: SfiModulePackageV2
): Promise<WorkspaceExportResult> {
  const token = requireToken();
  const subFolder = await ensureModuleSubFolder(token, pkg);

  const safeSlug = sanitizeDriveFilename(pkg.metadata.title).replace(/\s+/g, '_');
  const draftFilename = `${safeSlug}_Draft.json`;

  // 1. Upload full raw JSON draft so it can be reopened via "Muat Draf dari Google Drive"
  await uploadMultipartDriveFile(token, {
    name: draftFilename,
    mimeType: 'application/json',
    content: JSON.stringify(pkg, null, 2),
    description: `Draf Proyek Intel® SFI (${pkg.metadata.age_group}) - Schema V2.0`,
    parentFolderId: subFolder.id,
  });

  // 2. Upload all practice files from working_files_bundle (.py, .csv, .md, .ipynb)
  const workingFiles = pkg.working_files_bundle || [];
  for (const wf of workingFiles) {
    await uploadMultipartDriveFile(token, {
      name: wf.filename,
      mimeType: getWorkingFileMimeType(wf.file_type),
      content: wf.content,
      description: wf.description,
      parentFolderId: subFolder.id,
    });
  }

  return {
    id: subFolder.id,
    title: `${subFolder.name} (${workingFiles.length + 1} berkas tersimpan)`,
    url: subFolder.webViewLink,
    kind: 'drive_bundle',
    folderId: subFolder.id,
    folderName: subFolder.name,
    folderUrl: subFolder.webViewLink,
  };
}

/**
 * Lists saved Intel SFI JSON drafts created by this app in the user's Google Drive.
 */
export async function listDriveDrafts(): Promise<DriveDraftFileItem[]> {
  const token = requireToken();
  const query =
    "mimeType = 'application/json' and (name contains '_Draft.json' or name contains 'Schema V2.0.json') and trashed = false";
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name,modifiedTime,webViewLink)&orderBy=modifiedTime desc&pageSize=25`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal memuat daftar draf Google Drive (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  return Array.isArray(data?.files) ? data.files : [];
}

/**
 * Downloads and parses a saved Intel SFI JSON draft from Google Drive.
 */
export async function loadDriveDraft(fileId: string): Promise<SfiModulePackageV2> {
  const token = requireToken();
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal mengunduh draf dari Google Drive (${res.status}): ${errText.slice(0, 180)}`);
  }

  const parsed = await res.json();
  if (!parsed?.metadata || !Array.isArray(parsed?.teacher_deck_slides)) {
    throw new Error('Format berkas JSON draf tidak sesuai dengan skema Intel SFI V2.0.');
  }
  return parsed as SfiModulePackageV2;
}

// ================= GOOGLE DOCS EXPORTS (EDUCATOR GUIDE & STUDENT WORKSHEET) =================

export async function exportEducatorGuideToDocs(
  pkg: SfiModulePackageV2
): Promise<WorkspaceExportResult> {
  const token = requireToken();
  const subFolder = await ensureModuleSubFolder(token, pkg);
  const result = await pushEducatorGuideToGoogleDocs(pkg, token);
  await moveDriveFileToFolder(token, result.id, subFolder.id);

  return {
    ...result,
    kind: 'docs',
    folderId: subFolder.id,
    folderName: subFolder.name,
    folderUrl: subFolder.webViewLink,
  };
}

export async function exportStudentWorksheetToDocs(
  pkg: SfiModulePackageV2
): Promise<WorkspaceExportResult> {
  const token = requireToken();
  const subFolder = await ensureModuleSubFolder(token, pkg);
  const result = await pushStudentWorksheetToGoogleDocs(pkg, token);
  await moveDriveFileToFolder(token, result.id, subFolder.id);

  return {
    ...result,
    kind: 'worksheet_docs',
    folderId: subFolder.id,
    folderName: subFolder.name,
    folderUrl: subFolder.webViewLink,
  };
}

// ================= GOOGLE SLIDES EXPORT (SFI THEME COLORS + SPEAKER NOTES) =================

function hexToSlideRgb(hex: string): { red: number; green: number; blue: number } {
  const clean = (hex || '#0068B5').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    red: ((num >> 16) & 255) / 255,
    green: ((num >> 8) & 255) / 255,
    blue: (num & 255) / 255,
  };
}

export async function exportTeacherDeckToSlides(
  pkg: SfiModulePackageV2
): Promise<WorkspaceExportResult> {
  const token = requireToken();
  const subFolder = await ensureModuleSubFolder(token, pkg);
  const deckTitle = `Teacher Deck Intel SFI - ${pkg.metadata.title} (${pkg.metadata.age_group})`;

  const primaryHex = pkg.metadata.theme_styling.primary_topic_hex || '#0068B5';
  const ageHex = pkg.metadata.theme_styling.age_badge_hex || '#00A3E0';
  const sfiNavyHex = '#004A86';
  const sfiBlueHex = '#0068B5';

  const createRes = await fetch('https://slides.googleapis.com/v1/presentations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: deckTitle }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Gagal membuat presentasi Google Slides (${createRes.status}): ${errText.slice(0, 180)}`);
  }

  const presentation = await createRes.json();
  const presentationId: string = presentation.presentationId;
  const initialSlideId: string | undefined = presentation.slides?.[0]?.objectId;

  const createRequests: Record<string, unknown>[] = [];
  const slideMeta: Array<{
    slideId: string;
    titleId: string;
    bodyId: string;
    accentBarId: string;
    isCover: boolean;
    slide: SfiModulePackageV2['teacher_deck_slides'][number];
  }> = [];

  pkg.teacher_deck_slides.forEach((slide, idx) => {
    const slideId = `sfi_slide_${idx + 1}`;
    const titleId = `sfi_title_${idx + 1}`;
    const bodyId = `sfi_body_${idx + 1}`;
    const accentBarId = `sfi_accent_${idx + 1}`;
    const isCover = slide.layout_type === 'TITLE_COVER' || slide.layout_type === 'SECTION_DIVIDER';

    createRequests.push({
      createSlide: {
        objectId: slideId,
        insertionIndex: idx,
        slideLayoutReference: {
          predefinedLayout: isCover ? 'TITLE' : 'TITLE_AND_BODY',
        },
        placeholderIdMappings: [
          {
            layoutPlaceholder: { type: isCover ? 'CENTERED_TITLE' : 'TITLE', index: 0 },
            objectId: titleId,
          },
          {
            layoutPlaceholder: { type: isCover ? 'SUBTITLE' : 'BODY', index: 0 },
            objectId: bodyId,
          },
        ],
      },
    });

    // Apply official Intel SFI theme background color to Cover & Section Dividers
    if (isCover) {
      const bgHex = slide.layout_type === 'TITLE_COVER' ? sfiNavyHex : primaryHex;
      createRequests.push({
        updatePageProperties: {
          objectId: slideId,
          pageProperties: {
            pageBackgroundFill: {
              solidFill: {
                color: { rgbColor: hexToSlideRgb(bgHex) },
              },
            },
          },
          fields: 'pageBackgroundFill.solidFill.color',
        },
      });
    }

    // Add top Intel SFI theme color bar across every slide (10in = 9144000 EMU wide, 0.18in tall)
    createRequests.push({
      createShape: {
        objectId: accentBarId,
        shapeType: 'RECTANGLE',
        elementProperties: {
          pageObjectId: slideId,
          size: {
            width: { magnitude: 9144000, unit: 'EMU' },
            height: { magnitude: 165000, unit: 'EMU' },
          },
          transform: {
            scaleX: 1,
            scaleY: 1,
            translateX: 0,
            translateY: 0,
            unit: 'EMU',
          },
        },
      },
    });

    createRequests.push({
      updateShapeProperties: {
        objectId: accentBarId,
        shapeProperties: {
          shapeBackgroundFill: {
            solidFill: {
              color: { rgbColor: hexToSlideRgb(isCover ? ageHex : primaryHex) },
            },
          },
          outline: { propertyState: 'NOT_RENDERED' },
        },
        fields: 'shapeBackgroundFill.solidFill.color,outline.propertyState',
      },
    });

    slideMeta.push({ slideId, titleId, bodyId, accentBarId, isCover, slide });
  });

  if (initialSlideId) {
    createRequests.push({ deleteObject: { objectId: initialSlideId } });
  }

  // Step 1: Create all slides & apply Intel SFI theme colors
  const createBatchRes = await fetch(
    `https://slides.googleapis.com/v1/presentations/${presentationId}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests: createRequests }),
    }
  );

  if (!createBatchRes.ok) {
    const errText = await createBatchRes.text();
    throw new Error(`Gagal membangun struktur slide (${createBatchRes.status}): ${errText.slice(0, 180)}`);
  }

  // Step 2: Fetch updated presentation to inspect speakerNotesObjectId for every slide
  const refreshedRes = await fetch(`https://slides.googleapis.com/v1/presentations/${presentationId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const refreshed = refreshedRes.ok ? await refreshedRes.json() : null;
  const slidesById = new Map<string, any>();
  for (const s of refreshed?.slides ?? []) {
    slidesById.set(s.objectId, s);
  }

  // Step 3: Populate slide titles, bullet bodies, SFI text styling, and Speaker Notes
  const contentRequests: Record<string, unknown>[] = [];
  for (const item of slideMeta) {
    const { slide, slideId, titleId, bodyId, isCover } = item;
    const bodyLines: string[] = [];

    if (slide.layout_type === 'TITLE_COVER') {
      const topicsSummary = pkg.metadata.topics.map((t) => `${t.topic_name} | ${t.sub_skill}`).join(' · ');
      bodyLines.push(`${pkg.metadata.age_group}  |  ${pkg.metadata.total_duration_minutes} Menit`);
      bodyLines.push(topicsSummary);
      if (slide.bullet_points.length > 0) {
        bodyLines.push('', ...slide.bullet_points);
      }
    } else {
      bodyLines.push(...slide.bullet_points.map((b) => `• ${b}`));
      if (slide.on_screen_question) {
        bodyLines.push(`\nPertanyaan Layar: ${slide.on_screen_question}`);
      }
      if (slide.formula_or_code_snippet) {
        bodyLines.push(`\nKode / Formula:\n${slide.formula_or_code_snippet}`);
      }
    }

    contentRequests.push({
      insertText: {
        objectId: titleId,
        insertionIndex: 0,
        text: slide.slide_title,
      },
    });

    contentRequests.push({
      updateTextStyle: {
        objectId: titleId,
        textRange: { type: 'ALL' },
        style: {
          bold: true,
          foregroundColor: {
            opaqueColor: { rgbColor: hexToSlideRgb(isCover ? '#FFFFFF' : sfiBlueHex) },
          },
        },
        fields: 'bold,foregroundColor',
      },
    });

    if (bodyLines.length > 0) {
      contentRequests.push({
        insertText: {
          objectId: bodyId,
          insertionIndex: 0,
          text: bodyLines.join('\n'),
        },
      });
      contentRequests.push({
        updateTextStyle: {
          objectId: bodyId,
          textRange: { type: 'ALL' },
          style: {
            foregroundColor: {
              opaqueColor: { rgbColor: hexToSlideRgb(isCover ? '#E0F2FE' : '#1E293B') },
            },
          },
          fields: 'foregroundColor',
        },
      });
    }

    const remoteSlide = slidesById.get(slideId);
    const speakerNotesId: string | undefined =
      remoteSlide?.slideProperties?.notesPage?.notesProperties?.speakerNotesObjectId;

    if (speakerNotesId) {
      const phaseLabel = slide.phase === 'Perkenalan' ? 'Pendahuluan' : slide.phase;
      const notesParts: string[] = [
        `[Slide ${slide.slide_number} · ${phaseLabel}${slide.branch_track !== 'ALL' ? ` · ${slide.branch_track}` : ''}]`,
        'Aksi Pendidik (Speaker Notes):',
        ...slide.educator_script_actions.map((a) => `- ${a}`),
      ];
      if (slide.guiding_questions && slide.guiding_questions.length > 0) {
        notesParts.push('', 'Pertanyaan Pemantik:', ...slide.guiding_questions.map((q) => `- ${q}`));
      }
      if (slide.sfi_callout_type && slide.sfi_callout_type !== 'NONE') {
        const prefix = slide.sfi_callout_type === 'Mindset' ? 'Pola pikir' : 'Keahlian';
        notesParts.push(
          '',
          `${prefix}: ${slide.sfi_callout_title || ''} — ${slide.sfi_callout_text || ''}`
        );
      }
      contentRequests.push({
        insertText: {
          objectId: speakerNotesId,
          insertionIndex: 0,
          text: notesParts.join('\n'),
        },
      });
    }
  }

  if (contentRequests.length > 0) {
    const fillRes = await fetch(
      `https://slides.googleapis.com/v1/presentations/${presentationId}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests: contentRequests }),
      }
    );
    if (!fillRes.ok) {
      const errText = await fillRes.text();
      throw new Error(`Slide terbuat namun gagal mengisi teks (${fillRes.status}): ${errText.slice(0, 180)}`);
    }
  }

  // Move presentation into module Drive sub-folder
  await moveDriveFileToFolder(token, presentationId, subFolder.id);

  return {
    id: presentationId,
    title: deckTitle,
    url: `https://docs.google.com/presentation/d/${presentationId}/edit`,
    kind: 'slides',
    folderId: subFolder.id,
    folderName: subFolder.name,
    folderUrl: subFolder.webViewLink,
  };
}
