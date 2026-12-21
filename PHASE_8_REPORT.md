# PHASE 8 REPORT — GOOGLE OAUTH REPAIR & VERIFICATION

## 1. Ringkasan Audit Konfigurasi & Implementasi
- **Client ID Aktif Saat Ini (Lokal, tanpa `.env` / `VITE_GOOGLE_CLIENT_ID`)**:
  - `429321967531-1ipnt5jag6aqc7lu7nnas4em98o2b686.apps.googleusercontent.com`
  - Sumber: `Bawaan AI Studio (firebase-applet-config.json)` (`projectId: gen-lang-client-0601877453`, `authDomain: gen-lang-client-0601877453.firebaseapp.com`).
- **Mekanisme Kode Aplikasi (Sudah Diterapkan & Dipertahankan)**:
  - Prioritas resolusi Client ID di [googleOAuthConfig.ts](file:///Users/user/Intel-SFI---Studo/src/services/googleOAuthConfig.ts): `VITE_GOOGLE_CLIENT_ID` (env) → Client ID kustom valid (`localStorage`) → bawaan `firebase-applet-config.json`.
  - Isolasi sesi multi-akun di memori melalui `createWorkspaceSessionStore()` (token, profil, dan cache folder Google Drive dibersihkan otomatis saat logout / pergantian akun).
  - `prompt: 'select_account'` diaktifkan pada Google Identity Services maupun Firebase Auth fallback ([googleWorkspace.ts](file:///Users/user/Intel-SFI---Studo/src/services/googleWorkspace.ts)).
  - Tidak ada perubahan kode, tidak ada perubahan OAuth Consent Screen ke Production, tidak ada deployment produksi, dan tetap **Free Tier Only**.

---

## 2. Hasil Pengujian Aktual di Browser (`http://localhost:3000`, Chrome)

| Skenario | Status | Hasil Aktual yang Diamati |
|---|---|---|
| `GoogleSettingsModal` — Indikator Sumber & Validasi Format | **PASS** | Menampilkan sumber `Bawaan AI Studio (firebase-applet-config.json)`, Client ID aktif, dan 3 scopes (`drive.file`, `documents`, `presentations`). Input `invalid-format` ditolak inline sebelum disimpan. |
| Tombol `Masuk dengan Google` — Popup OAuth & Penanganan Error | **PARTIAL / BLOCKED (Google Config)** | Popup Google OAuth terbuka dengan `client_id=429321967531-...`, namun Google menolak dengan **`Error 400: origin_mismatch`** karena `http://localhost:3000` tidak terdaftar pada Authorized JavaScript Origins Client ID bawaan AI Studio. Saat popup ditutup, LandingPage menampilkan pesan jelas: `Jendela login Google ditutup sebelum proses otorisasi selesai (popup_closed).` |
| `Guest Mode` (`Lanjutkan sebagai Tamu`) | **PASS** | Masuk ke Step 1 (`1. Upload & Audit Dokumen`) dengan `0` console error dan toast Mode Tamu. |
| `GoogleWorkspaceModal` dalam Guest Mode | **PASS** | Menampilkan pesan `Login dengan Google untuk Menyimpan & Mengekspor` dan menonaktifkan 4 tombol ekspor (`Simpan Paket`, `Export Docs`, `Export LKPD`, `Export Slides`). |

---

## 3. Hasil Pengujian Multi-Akun & Google Workspace

| Skenario | Status | Keterangan |
|---|---|---|
| Unit Test Isolasi Sesi Multi-Akun (`tests/googleOAuth.test.ts`) | **PASS** | **9 pass, 0 fail** (resolusi Client ID, 7 pemetaan error, simulasi Login Akun A → Logout → Login Akun B dengan isolasi profil/token/cache Drive, Guest Mode guard). |
| Live Google Account Selector | **NOT VERIFIED** | Terhalang oleh `Error 400: origin_mismatch` pada Client ID bawaan AI Studio (membutuhkan `VITE_GOOGLE_CLIENT_ID` Web Client ID milik pengembang/proyek). |
| Live Login Akun Gmail Pribadi | **NOT VERIFIED** | Membutuhkan Web Client ID aktif + akun Gmail penguji. |
| Live Login Akun Google Workspace | **NOT VERIFIED** | Membutuhkan Web Client ID aktif + akun Google Workspace penguji. |
| Live Login, Logout & Account Switching di Browser | **NOT VERIFIED** | Bergantung pada verifikasi login live di atas. |
| Live Google Drive, Google Docs & Google Slides Export | **NOT VERIFIED** | Bergantung pada token OAuth live. |

---

## 4. Bukti Screenshot Aktual
- [P8_OAuth_Settings.png](file:///Users/user/Intel-SFI---Studo/QA_REPORT/screenshots/P8_OAuth/P8_OAuth_Settings.png) — `GoogleSettingsModal` menampilkan sumber Client ID dan validasi format `invalid-format`.
- [P8_OAuth_Login_Popup.png](file:///Users/user/Intel-SFI---Studo/QA_REPORT/screenshots/P8_OAuth/P8_OAuth_Login_Popup.png) — Popup Google OAuth menampilkan `Error 400: origin_mismatch` untuk Client ID bawaan AI Studio pada `http://localhost:3000`.
- [P8_OAuth_Error_Banner.png](file:///Users/user/Intel-SFI---Studo/QA_REPORT/screenshots/P8_OAuth/P8_OAuth_Error_Banner.png) — Pesan error terpetakan di `LandingPage` setelah popup ditutup.
- [P8_Guest_Mode_Guard.png](file:///Users/user/Intel-SFI---Studo/QA_REPORT/screenshots/P8_OAuth/P8_Guest_Mode_Guard.png) — `GoogleWorkspaceModal` pada Guest Mode menonaktifkan tombol ekspor saat belum login.
- **Rekaman Sesi Browser**: `/Users/user/.gemini/antigravity/brain/b9e77c62-4aa1-42e9-937b-172cf2c2523a/recording.mp4`

---

## 5. Langkah Konfigurasi Manual yang Diperlukan untuk Mengaktifkan Live OAuth
1. Di **Google Cloud Console**, buat/gunakan OAuth 2.0 Client ID bertipe **Web application** dan daftarkan `https://intel-sfi-studo.vercel.app` serta `http://localhost:3000` pada **Authorized JavaScript origins**.
2. Pada **OAuth consent screen**, atur **User Type: External**, aktifkan API (`Google Drive API`, `Google Docs API`, `Google Slides API`), dan tambahkan akun Gmail pribadi + Google Workspace penguji ke **Test Users** (selama status masih *Testing*).
3. Di **Firebase Console** (`gen-lang-client-0601877453`), pastikan `intel-sfi-studo.vercel.app` terdaftar di **Authorized domains**.
4. Isi `VITE_GOOGLE_CLIENT_ID` pada `.env` lokal dan Environment Variables Vercel (lalu redeploy Vercel setelah disetujui), atau tempelkan Web Client ID melalui ikon Pengaturan (gerigi) di aplikasi untuk verifikasi live login Gmail pribadi, Google Workspace, Account Switching, Drive, Docs, dan Slides.
