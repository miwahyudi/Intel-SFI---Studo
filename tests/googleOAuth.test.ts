import { describe, expect, test } from 'bun:test';
import {
  classifyGoogleOAuthErrorCode,
  createWorkspaceSessionStore,
  DEFAULT_CONFIGURED_OAUTH_CLIENT_ID,
  mapGoogleOAuthError,
  resolveGoogleClientId,
  validateGoogleClientIdFormat,
} from '../src/services/googleOAuthConfig';
import { SAMPLE_PLANT_FOOD_MODULE } from '../src/data/sampleModules';
import { computeSyncAudit } from '../src/types/sfi';

describe('Workstream B — Google OAuth Client ID Resolution & Error Mapping', () => {
  test('1. Client ID tersedia & valid dari VITE_GOOGLE_CLIENT_ID', () => {
    const validEnv = '123456789012-validclientid999.apps.googleusercontent.com';
    const res = resolveGoogleClientId({
      envClientId: validEnv,
      localStorageClientId: '',
      defaultClientId: DEFAULT_CONFIGURED_OAUTH_CLIENT_ID,
    });

    expect(res.clientId).toBe(validEnv);
    expect(res.source).toBe('env');
    expect(res.validation.valid).toBe(true);
    expect(res.staleLocalStorageIgnored).toBe(false);
  });

  test('2. Client ID tidak tersedia menghasilkan source "none" dan validation.valid = false', () => {
    const res = resolveGoogleClientId({
      envClientId: '',
      localStorageClientId: '',
      defaultClientId: '',
    });

    expect(res.clientId).toBe('');
    expect(res.source).toBe('none');
    expect(res.validation.valid).toBe(false);
    expect(res.validation.reason).toContain('kosong');
  });

  test('3. Client ID tidak valid formatnya ditolak oleh validateGoogleClientIdFormat sebelum login', () => {
    const bad1 = validateGoogleClientIdFormat('not-a-valid-client-id');
    const bad2 = validateGoogleClientIdFormat('12345-abc .apps.googleusercontent.com');
    const ok = validateGoogleClientIdFormat('987654321-xyz_123.apps.googleusercontent.com');

    expect(bad1.valid).toBe(false);
    expect(bad2.valid).toBe(false);
    expect(ok.valid).toBe(true);
  });

  test('4. Client ID lama di localStorage tidak mengalahkan VITE_GOOGLE_CLIENT_ID deployment yang valid', () => {
    const validEnv = '111222333444-vercelprod.apps.googleusercontent.com';
    const staleLocal = '999888777666-oldstaleclient.apps.googleusercontent.com';
    const res = resolveGoogleClientId({
      envClientId: validEnv,
      localStorageClientId: staleLocal,
      defaultClientId: DEFAULT_CONFIGURED_OAUTH_CLIENT_ID,
    });

    expect(res.clientId).toBe(validEnv);
    expect(res.source).toBe('env');
    expect(res.staleLocalStorageIgnored).toBe(true);
  });

  test('5. Client ID format rusak di localStorage diabaikan dan jatuh ke fallback yang valid', () => {
    const res = resolveGoogleClientId({
      envClientId: '',
      localStorageClientId: 'corrupted-value',
      defaultClientId: DEFAULT_CONFIGURED_OAUTH_CLIENT_ID,
    });

    expect(res.clientId).toBe(DEFAULT_CONFIGURED_OAUTH_CLIENT_ID);
    expect(res.source).toBe('default');
    expect(res.staleLocalStorageIgnored).toBe(true);
  });

  test('6. Seluruh 7 kode error OAuth dipetakan dengan pesan yang jelas dan tidak menyesatkan', () => {
    const cases: Array<{ raw: string; expectedCode: ReturnType<typeof classifyGoogleOAuthErrorCode>; mustContain: string }> = [
      {
        raw: 'Error 401: invalid_client The OAuth client was not found.',
        expectedCode: 'invalid_client',
        mustContain: 'invalid_client',
      },
      {
        raw: 'unauthorized_client',
        expectedCode: 'unauthorized_client',
        mustContain: 'unauthorized_client',
      },
      {
        raw: 'origin_mismatch',
        expectedCode: 'origin_mismatch',
        mustContain: 'origin_mismatch',
      },
      {
        raw: 'popup_failed_to_open',
        expectedCode: 'popup_blocked',
        mustContain: 'popup_blocked',
      },
      {
        raw: 'popup_closed',
        expectedCode: 'popup_closed',
        mustContain: 'popup_closed',
      },
      {
        raw: 'access_denied',
        expectedCode: 'access_denied',
        mustContain: 'access_denied',
      },
      {
        raw: 'GIS_UNAVAILABLE',
        expectedCode: 'GIS_UNAVAILABLE',
        mustContain: 'GIS_UNAVAILABLE',
      },
    ];

    for (const tc of cases) {
      expect(classifyGoogleOAuthErrorCode(tc.raw)).toBe(tc.expectedCode);
      const err = mapGoogleOAuthError(tc.raw, {
        clientId: DEFAULT_CONFIGURED_OAUTH_CLIENT_ID,
        source: 'default',
        origin: 'https://intel-sfi-studo.vercel.app',
      });
      expect(err.message).toContain(tc.mustContain);
    }
  });
});

describe('Phase 5 — Multi-Account Google OAuth Session & Guest Mode', () => {
  test('1-6. Multi-account switching: Akun A -> Logout -> Akun B mengisolasi profil, token, dan cache Drive', () => {
    const store = createWorkspaceSessionStore();

    // 1. Login Akun A (personal Gmail)
    store.setSession(
      { displayName: 'Guru A', email: 'guru.a@gmail.com' },
      'token-account-A-111'
    );
    store.setRootFolder({ id: 'root-A', webViewLink: 'https://drive.google.com/drive/folders/root-A' });
    store.setModuleSubFolder('modul_1', {
      id: 'sub-A',
      name: 'Modul A',
      webViewLink: 'https://drive.google.com/drive/folders/sub-A',
    });
    expect(store.getUserProfile()?.email).toBe('guru.a@gmail.com');
    expect(store.requireToken()).toBe('token-account-A-111');
    expect(store.getRootFolder()?.id).toBe('root-A');

    // 2. Logout Akun A
    store.clearSession();
    expect(store.getAccessToken()).toBeNull();
    expect(store.getUserProfile()).toBeNull();
    expect(store.getRootFolder()).toBeNull();
    expect(store.getModuleSubFolder('modul_1')).toBeUndefined();

    // 3. Login Akun B (Google Workspace sekolah)
    store.setSession(
      { displayName: 'Guru B', email: 'guru.b@sekolah.sch.id' },
      'token-account-B-222'
    );

    // 4. Profil berubah menjadi Akun B
    expect(store.getUserProfile()?.email).toBe('guru.b@sekolah.sch.id');
    expect(store.getUserProfile()?.displayName).toBe('Guru B');

    // 5. Cache Akun A tidak digunakan kembali
    expect(store.getRootFolder()).toBeNull();
    expect(store.getModuleSubFolder('modul_1')).toBeUndefined();

    // 6. Token aktif hanya milik Akun B (tidak membaca token/data Akun A)
    expect(store.requireToken()).toBe('token-account-B-222');
    expect(store.requireToken()).not.toBe('token-account-A-111');
  });

  test('7. Guest Mode: pesan autentikasi jelas saat Google Workspace belum terhubung', () => {
    const store = createWorkspaceSessionStore();
    expect(store.getAccessToken()).toBeNull();
    expect(() => store.requireToken()).toThrow('Google Workspace belum terhubung');
  });

  test('8. Pengguna tanpa koneksi Google tetap dapat menggunakan fitur modul & validasi non-Workspace', () => {
    const store = createWorkspaceSessionStore();
    expect(store.getAccessToken()).toBeNull();
    const audit = computeSyncAudit(SAMPLE_PLANT_FOOD_MODULE);
    expect(audit.isValid).toBe(true);
    expect(audit.validationStatus).toBe('VALID');
  });
});
