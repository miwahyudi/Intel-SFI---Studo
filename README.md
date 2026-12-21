# Intel SFI Module Studio

**Intel SFI Module Studio** adalah aplikasi web berbasis React, TypeScript, Express, dan Gemini AI yang membantu pendidik mengonversi RPP, LKPD (Student Worksheet), bahan ajar, maupun ide pembelajaran mentah menjadi paket modul pembelajaran berstandar **Intel® Skills for Innovation (SFI)** — lengkap dengan **Panduan Pendidik (A4)**, **Teacher Deck (16:9)**, **Student Worksheet (LKPD Adaptif)**, **Working Files**, serta ekspor ke **ZIP**, **PDF/Print**, dan **Google Workspace (Drive, Docs, Slides)**.

> **Prinsip Pengembangan**:
> - **Free Tier Only**: Seluruh pemrosesan AI dirancang untuk kuota gratis Gemini API tanpa layanan berbayar atau fallback otomatis ke API berbayar.
> - **Pedagogical Reconstruction**: Konversi LKPD menjadi Panduan Pendidik dilakukan melalui rekonstruksi kebutuhan fasilitasi guru dengan pemisahan tegas antara bukti dokumen sumber dan hasil interpretasi AI.

---

## 1. Status Implementasi Fitur

| Kategori | Fitur | Status |
|---|---|---|
| **Input & Ekstraksi** | Upload PDF (ekstraksi lokal di browser via `pdfjs-dist`, batas 25.000 karakter) | **Implemented** |
| **Input & Ekstraksi** | Upload DOCX, TXT, MD, CSV, JSON (`mammoth` / UTF-8 di Express) | **Implemented** |
| **Audit & Rekonstruksi** | Klasifikasi 4 tipe sumber (`RPP`, `LKPD`, `Bahan Ajar`, `Ide Mentah`) | **Implemented** |
| **Audit & Rekonstruksi** | Ekstraksi sumber + lokasi bukti (`provenance`) + 20 elemen rekonstruksi pedagogis | **Implemented** |
| **Audit & Rekonstruksi** | Skor Kesiapan Dokumen untuk Rekonstruksi (deterministik TypeScript, 0 panggilan AI) | **Implemented** |
| **Audit & Rekonstruksi** | Pemisahan 4 lapisan (Bukti Sumber, Interpretasi AI, Info Kurang, Rekomendasi) | **Implemented** |
| **Generator Modul** | Mode **Panduan Pendidik Saja** (1 panggilan AI, re-use hasil Audit) | **Implemented** |
| **Generator Modul** | Mode **Paket Lengkap 3 Tahap** & Generate On-Demand (Stage 2 & Stage 3) | **Implemented** |
| **Validasi & Konsistensi** | JSON Schema `2.0-SFI-COMPLETE` & `computeSyncAudit` (`VALID` / `PARTIAL` / `INVALID`) | **Implemented** |
| **Knowledge Base & Kurikulum** | Pemisahan 4 lapisan provenans KB & struktur opsional CP Kurikulum Indonesia | **Implemented** |
| **Pratinjau & Ekspor Lokal** | Panduan Pendidik A4, Teacher Deck 16:9, LKPD A4, Print Preview, Arsip `localStorage`, ZIP | **Implemented** |
| **Google Workspace** | Multi-Account OAuth Client ID resolver, error mapping, session store di memori | **Implemented** |
| **Google Workspace** | Live Google OAuth login & ekspor Drive/Docs/Slides di Vercel | **Partially implemented** *(unit test lulus; live login memerlukan konfigurasi Google Cloud + `VITE_GOOGLE_CLIENT_ID` di Vercel)* |
| **Kurikulum** | Database otomatis Capaian Pembelajaran (CP) Kemendikbudristek bawaan | **Planned** *(saat ini bersifat input opsional manual agar tidak mengarang CP)* |

---

## 2. Arsitektur Aplikasi

```
[Browser Client — React 19 + TypeScript + Vite + Tailwind CSS]
 ├── PDF Extractor (pdfjs-dist, lokal di browser, maks 25.000 karakter)
 ├── Audit & Consistency Engine (TypeScript deterministik, 0 panggilan AI)
 ├── Knowledge Base (src/data/sfiKnowledgeBase.ts — 4 lapisan provenans)
 ├── Multi-Page Workflow: Landing -> Audit -> Configure -> Workspace
 ├── Preview & Print: Educator Guide (A4), Teacher Deck (16:9), LKPD (A4)
 ├── ZIP Exporter (jszip) & localStorage Archive (V2.0 compatible)
 ├── Google OAuth & Workspace Client (GIS + Firebase Auth fallback, Drive/Docs/Slides)
 └── Dual-Mode AI Client (src/services/geminiApiClient.ts)
       ├── Jika backend Express tersedia -> POST /api/audit-material, /api/generate/stage-1..3
       └── Jika static hosting (GitHub Pages / Vercel static) -> Direct Gemini REST API
```

### Alur Kerja (Workflow)
1. **Landing**: Masuk melalui **Login dengan Google** atau **Mode Tamu (Guest Mode)** tanpa hambatan.
2. **Audit (`AuditPage.tsx`)**: Unggah/tempel materi sumber → 1 panggilan AI melakukan klasifikasi, ekstraksi bukti + provenance, dan 20 elemen rekonstruksi → engine TypeScript menghitung **Skor Kesiapan Dokumen untuk Rekonstruksi** secara deterministik dan memisahkan 4 lapisan transparansi.
3. **Configure (`ConfigureGeneratePage.tsx`)**: Tinjau/edit rekomendasi kategori SFI, lengkapi catatan pendidik atau referensi CP Kurikulum Indonesia (opsional), dan pilih mode **Panduan Pendidik Saja (1 Panggilan AI)** atau **Paket Lengkap 3 Tahap**.
4. **Workspace (`App.tsx`)**: Tinjau hasil pada 4 tab (`Panduan Pendidik A4`, `Teacher Deck 16:9`, `Student Worksheet A4`, `Working Files & JSON`), buat Stage 2/3 secara **on-demand** jika masih `NOT_GENERATED`, cetak PDF, unduh ZIP, atau ekspor ke Google Docs/Slides.

---

## 3. Metodologi Rekonstruksi LKPD → Panduan Pendidik

Ketika sumber terdeteksi sebagai `WORKSHEET_SISWA_LKPD`, sistem tidak sekadar menyalin teks, melainkan melakukan rekayasa balik (*pedagogical reconstruction*) terhadap **20 elemen desain pembelajaran**:
1. Konteks Pembelajaran · 2. Konsep Kunci · 3. Tujuan Pembelajaran · 4. Hasil Pembelajaran · 5. Aplikasi Dunia Nyata · 6. Pengetahuan Prasyarat · 7. Persiapan Guru · 8. Alat & Bahan · 9. Aktivitas Pendahuluan · 10. Aktivitas Pengembangan · 11. Aktivitas Kesimpulan · 12. Instruksi Fasilitasi Guru · 13. Deskripsi Aktivitas Siswa · 14. Pertanyaan Pemantik · 15. Strategi Asesmen · 16. Rubrik Penilaian · 17. Pertanyaan Refleksi · 18. Peluang Pembelajaran Sosial-Emosional (SEL) · 19. Pola Pikir (Mindset) Intel SFI Relevan · 20. Keterampilan (Skillset) Intel SFI Relevan.

Setiap elemen wajib memiliki status transparansi:
- **`DITEMUKAN_DI_SUMBER`**: Tertulis eksplisit pada dokumen sumber (disertai `provenance`: nama file, halaman, bagian, kutipan bila tersedia).
- **`DIREKONSTRUKSI_AGENT`**: Disimpulkan oleh AI dari konteks aktivitas siswa di sumber.
- **`PERLU_DILENGKAPI`**: Tidak tersedia pada dokumen sumber dan tidak dipaksakan/dikarang oleh AI.

---

## 4. Knowledge Base & Provenans

Basis pengetahuan dipisahkan dari UI di `src/data/sfiKnowledgeBase.ts` dengan 4 lapisan provenans:
1. **`OFFICIAL_INTEL_REFERENCE`**: Referensi program Intel® SFI; item yang belum memiliki dokumen referensi resmi terverifikasi ditandai `REQUIRES_VERIFICATION`.
2. **`INTERNAL_APP_TAXONOMY`**: 6 pilar topik aplikasi, sub-skill, hex warna, `icon_key`, kelompok usia, dan rumpun mata pelajaran (`VERIFIED_IN_REPO_BASELINE`).
3. **`EXTERNAL_EDUCATION_FRAMEWORK`**: Struktur opsional Kurikulum Merdeka (CP, Fase, Kelas, TP, Indikator) dan kerangka SEL/inkuiri.
4. **`AI_RECOMMENDATION`**: Saran kontekstual per dokumen dari model AI.

---

## 5. Audit Deterministik & Validasi Konsistensi

- **Skor Kesiapan Dokumen untuk Rekonstruksi (`src/services/auditEngine.ts`)**: Dihitung 100% di TypeScript (0–100 poin) dari 6 kriteria berbobot (Identitas/Konteks 15, Aktivitas/Instruksi/Alat 25, Tujuan/Asesmen Eksplisit 20, Durasi Eksplisit 10, Keterisian 20 Elemen 20, Provenance & Konsistensi Sumber 10). Skor ini **bukan** penilaian kualitas pembelajaran.
- **Deteksi Temuan Audit**: Membedakan `CONTRADICTION` (pertentangan fakta sumber-ke-sumber), `POTENTIAL_MISMATCH` (perlu verifikasi pendidik), dan `MISSING_INFORMATION`.
- **Validasi Lintas-Artefak (`src/services/consistencyValidator.ts`)**: Memeriksa Tujuan vs Rubrik, Hasil Belajar vs Tugas LKPD, Struktur/Urutan Slide vs Overview, Referensi Slide LKPD, Topik/Mindset/Skillset vs Knowledge Base, dan Total Durasi vs Fase. Menghasilkan status `VALID`, `PARTIAL` (artefak sekunder `NOT_GENERATED` tetap lolos secara struktural), atau `INVALID`.
- **Proteksi Ekspor `NOT_GENERATED`**: Artefak berstatus `NOT_GENERATED` tidak dimasukkan ke bundel ZIP dan ditolak sebelum panggilan API Google Docs/Slides. Kegagalan Stage 2 atau Stage 3 tidak menghapus hasil Stage 1.

---

## 6. Kebijakan Free Tier Only & Estimasi Token

Aplikasi ini beroperasi dengan kebijakan **Free Tier Only** (menggunakan kuota gratis Gemini API `gemini-2.5-flash` dengan fallback `gemini-3.1-flash-lite` / `gemini-4-hydrogen` dan tanpa fallback otomatis ke layanan berbayar).

| Tahap | Panggilan AI | Estimasi Token Input | Estimasi Token Output | Catatan |
|---|---:|---:|---:|---|
| **Audit Dokumen** | 1 | ~1.500 – 7.500 | ~1.200 – 2.500 | Input teks dibatasi maks 25.000 karakter |
| **Stage 1 (Educator Guide)** | 1 | ~1.800 – 4.500 | ~2.000 – 3.500 | Memanfaatkan ringkasan terstruktur Audit (tanpa analisis ulang teks mentah) |
| **Stage 2 (Teacher Deck)** *(On-Demand)* | 1 | ~2.000 – 5.000 | ~2.500 – 4.500 | Hanya dijalankan jika pengguna meminta Teacher Deck |
| **Stage 3 (LKPD & Working Files)** *(On-Demand)* | 1 | ~2.000 – 5.000 | ~2.500 – 5.000 | Hanya dijalankan jika pengguna meminta LKPD & Working Files |

- **Perbandingan Mode**:
  - **Educator Guide Only**: **2 panggilan AI total** (Audit + Stage 1). Hemat kuota harian gratis dan ideal untuk konversi LKPD → Panduan Pendidik.
  - **Full Package**: **4 panggilan AI total** (Audit + Stage 1 + Stage 2 + Stage 3).
- **Batasan Kuota & Perilaku saat Kuota Habis**: Kuota gratis Google AI Studio memiliki batas RPM/RPD dan dapat berubah sewaktu-waktu sesuai kebijakan Google. Jika terjadi `429 RESOURCE_EXHAUSTED` atau `503 UNAVAILABLE`, aplikasi mencoba retry terbatas lalu menghentikan request dan menampilkan pesan informatif ke pengguna **tanpa** beralih ke layanan berbayar.

---

## 7. Panduan Konfigurasi Google OAuth Multi-Akun (Vercel & Google Cloud)

> **Catatan Penting**: Unit test pada repositori memverifikasi logika resolusi Client ID, isolasi sesi di memori, dan pemetaan error, **bukan** pengganti pengujian OAuth live di browser dengan kredensial Google Cloud aktif.

### A. Google Cloud Console
1. Pilih atau buat project di [Google Cloud Console](https://console.cloud.google.com/).
2. Aktifkan API berikut pada **APIs & Services → Library**:
   - **Google Drive API**
   - **Google Docs API**
   - **Google Slides API**
3. Buka **APIs & Services → OAuth consent screen**:
   - Pilih **User Type: External** agar aplikasi dapat digunakan oleh akun Gmail pribadi maupun Google Workspace sekolah/organisasi di luar satu tenant internal.
   - Selama status masih **Testing**, tambahkan seluruh alamat email penguji pada daftar **Test Users**. *(Catatan: menambahkan Authorized Domains saja tidak otomatis mengizinkan semua akun Google saat status masih Testing.)*
   - Untuk penggunaan publik luas (**Production**), ajukan verifikasi aplikasi Google sesuai scopes yang diminta (`drive.file`, `documents`, `presentations`). **Jangan** mengubah status ke Production tanpa kesiapan verifikasi pemilik aplikasi.
4. Buka **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Pilih **Application type: Web application**.
   - Pada **Authorized JavaScript origins**, tambahkan:
     - `https://intel-sfi-studo.vercel.app` (atau domain deployment Anda)
     - `http://localhost:3000` (untuk pengembangan lokal)

### B. Firebase Console
1. Buka project Firebase yang sesuai dengan `projectId` di `firebase-applet-config.json`.
2. Pastikan **Authentication → Sign-in method → Google** aktif.
3. Tambahkan domain deployment (mis. `intel-sfi-studo.vercel.app`) pada **Authentication → Settings → Authorized domains**.

### C. Vercel Environment Variables
1. Di dashboard Vercel project → **Settings → Environment Variables**, tambahkan:
   - `VITE_GOOGLE_CLIENT_ID` = `<Web_Client_ID>.apps.googleusercontent.com` (dari langkah A.4).
2. Lakukan **Redeploy** agar variabel `VITE_GOOGLE_CLIENT_ID` tersuntik ke build produksi Vite.
3. **Prioritas Resolusi Client ID**: `VITE_GOOGLE_CLIENT_ID` (env) → Client ID kustom valid di `localStorage` → fallback bawaan `firebase-applet-config.json`. Nilai lama/rusak di `localStorage` tidak akan diam-diam mengalahkan `VITE_GOOGLE_CLIENT_ID`.

### D. Multi-Account & Guest Mode
- Login selalu memicu `prompt: 'select_account'` agar pengguna dapat memilih akun Google pribadi maupun sekolah/organisasi.
- Access token disimpan **hanya di memori sesi** (tidak di `localStorage`/`sessionStorage`), dan tombol Logout membersihkan token, profil, serta cache folder Drive.
- Pengguna **Guest Mode** tetap dapat menggunakan seluruh fitur Audit, Generate, Print/PDF, Arsip Lokal, dan ZIP Export tanpa login Google.

---

## 8. Instalasi, Pengembangan Lokal & Build

### Prasyarat
- [Bun](https://bun.sh/) (`>= 1.1`) atau Node.js (`>= 20`)

### Perintah
```bash
# 1. Instal dependensi sesuai lockfile
bun install --frozen-lockfile

# 2. Salin konfigurasi env lokal (opsional jika ingin mengisi key di server)
cp .env.example .env

# 3. Jalankan mode pengembangan (Express + Vite HMR)
bun run dev

# 4. Jalankan seluruh unit test & regresi
bun test

# 5. Pemeriksaan TypeScript & build produksi
bun run lint
bun run build
```
