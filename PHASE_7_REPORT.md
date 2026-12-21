# PHASE 7 REPORT — QA FINDINGS REMEDIATION

## 1. Root Cause
1. **PPTX Upload Ditolak (`C3`)**:
   - `src/components/AuditPage.tsx` hanya menerima `.pdf,.docx,.txt,.md,.csv,.json` pada `<input type="file">` dan `handleFileSelected()`, tanpa parser `.pptx`.
2. **Ketidakakuratan Durasi Sumber (`C2`: `90 menit` → `120 menit`)**:
   - `server.ts` dan `src/services/geminiApiClient.ts` menerima langsung nilai `detected_duration_minutes` dari model AI (yang jatuh ke default `120` pada `gemini-3.1-flash-lite`) tanpa memvalidasi atau memprioritaskan fakta durasi eksplisit dari teks sumber.
3. **Sisa Kartu Audit Lama Saat Ganti Berkas (`C2_01`)**:
   - `App.tsx` tidak mereset `auditResult` ketika `uploadedFileName` berubah pada `AuditPage`.

---

## 2. File yang Berubah
- **Dibuat**:
  - [src/services/pptxClientParser.ts](file:///Users/user/Intel-SFI---Studo/src/services/pptxClientParser.ts) — Parser `.pptx` lokal di browser menggunakan `jszip` (sudah tersedia di `package.json`), mempertahankan urutan slide (`ppt/presentation.xml` + `.rels`), mengekstrak judul, isi, dan *speaker notes* per slide dengan penanda `[Slide N]`.
  - [tests/pptxClientParser.test.ts](file:///Users/user/Intel-SFI---Studo/tests/pptxClientParser.test.ts) — 5 unit test ekstraksi PPTX (sederhana, banyak slide, speaker notes, slide tanpa teks, urutan slide berbeda).
- **Dimodifikasi**:
  - [src/components/AuditPage.tsx](file:///Users/user/Intel-SFI---Studo/src/components/AuditPage.tsx) — Menambahkan `.pptx` pada `accept`, `handleFileSelected()`, dan pemanggilan `extractTextFromPptxClient()`.
  - [src/services/auditEngine.ts](file:///Users/user/Intel-SFI---Studo/src/services/auditEngine.ts) — Menambahkan `extractExplicitSourceFacts(rawText)` dan memperbarui `finalizeAuditResultDeterministic(rawAudit, rawText?)` untuk memprioritaskan fakta sumber eksplisit (durasi, mapel, jenjang, fase), mencatat `POTENTIAL_MISMATCH` bila estimasi AI berbeda dari fakta sumber, dan mencatat `CONTRADICTION` bila sumber memiliki dua durasi total yang bertentangan.
  - [server.ts](file:///Users/user/Intel-SFI---Studo/server.ts) — Meneruskan `cleanRawText` ke `finalizeAuditResultDeterministic(parsed, cleanRawText)` dan menambahkan instruksi prompt agar slide `[Slide N]` dibedakan antara materi, tujuan, aktivitas, pertanyaan, dan instruksi.
  - [src/services/geminiApiClient.ts](file:///Users/user/Intel-SFI---Studo/src/services/geminiApiClient.ts) — Diselaraskan dengan `server.ts` (`finalizeAuditResultDeterministic(parsed, cleanRawText)` + prompt presentasi).
  - [src/App.tsx](file:///Users/user/Intel-SFI---Studo/src/App.tsx) — Mereset `auditResult` saat berkas unggahan baru dipilih.
  - [tests/auditEngine.test.ts](file:///Users/user/Intel-SFI---Studo/tests/auditEngine.test.ts) — Menambahkan 4 unit test *Source Fidelity* (durasi sumber 90 menit vs estimasi AI 120, durasi 120 konsisten, durasi tidak tersedia, dan 2 durasi bertentangan).

---

## 3. Solusi yang Diterapkan
- **Ekstraksi PPTX Lokal**: Menggunakan `JSZip` di browser tanpa API eksternal berbayar dan tanpa mengubah workflow `Landing → Audit → Configure → Workspace`.
- **Source-First Deterministic Fidelity**: Fakta eksplisit dari teks sumber (durasi `Alokasi Waktu: 90 Menit`, `2 x 45 menit`, mapel, jenjang/fase) diekstrak secara deterministik di TypeScript dan selalu diprioritaskan di atas estimasi AI.

---

## 4. Test & Build Results
- **`bun test` (5 file)**: **PASS — 41 pass, 0 fail, 159 assertions**
  - `tests/pptxClientParser.test.ts`: **5 pass**
  - `tests/auditEngine.test.ts`: **11 pass** (7 test Phase 3 + 4 test Source Fidelity)
  - `tests/consistencyValidator.test.ts`: **12 pass**
  - `tests/googleOAuth.test.ts`: **9 pass**
  - `tests/exportAndArchiveRegression.test.ts`: **4 pass**
- **`bun run lint` (`tsc --noEmit`)**: **PASS — 0 errors**
- **`bun run build` (`vite build`)**: **PASS — 1702 modules transformed (`776ms`)**

---

## 5. Browser Verification & Screenshot Evidence (`http://localhost:3000`)

| Skenario | Status | Keterangan Aktual |
|---|---|---|
| Guest Mode Entry (`Lanjutkan sebagai Tamu`) | **PASS** | Masuk ke Step 1 (`1. Upload & Audit Dokumen`), toast Mode Tamu tampil, `0` console error. |
| Workspace Regression (`Educator Guide A4`, `Teacher Deck 16:9`, `Student Worksheet A4`, `Working Files & JSON`) | **PASS** | Seluruh 4 tab tampil utuh; `Working Files & JSON` menampilkan badge `VALID` dan **8/8 checks `PASS`** (`0` console error). |
| Gemini API Key Gate (`Pengaturan API & Google Workspace`) | **PASS** | Modal tampil jelas (`GEMINI_API_KEY belum terisi`) saat key lokal belum diatur. |
| PPTX Direct Upload via File Picker Browser | **BLOCKED** | `chrome_devtools/upload_file` menolak path di luar MCP workspace roots; fallback `evaluate_script` mengalami timeout izin 60 detik. |
| Live AI Audit PPTX & Source Fidelity RPP `90 menit` (`POTENTIAL_MISMATCH`) di Browser | **NOT VERIFIED** | Terhalang oleh blokir upload MCP serta `GEMINI_API_KEY` lokal berstatus `Belum Diatur` (telah teruji di unit test `bun test`: 5/5 PPTX & 4/4 Source Fidelity). |
| Upload Baru Mereset Audit Sebelumnya di Browser | **NOT VERIFIED** | Belum dapat diverifikasi di browser karena upload file diblokir oleh MCP `upload_file` pada verifikasi akhir. |

- Screenshot bukti:
  - [P7_Workspace_Regression.png](file:///Users/user/Intel-SFI---Studo/QA_REPORT/screenshots/P7_Remediation/P7_Workspace_Regression.png)
  - [P7_Regression_Workspace.png](file:///Users/user/Intel-SFI---Studo/QA_REPORT/screenshots/P7_Remediation/P7_Regression_Workspace.png)
  - [P7_Gemini_Key_Gate.png](file:///Users/user/Intel-SFI---Studo/QA_REPORT/screenshots/P7_Remediation/P7_Gemini_Key_Gate.png)

---

## 6. Regression Results
- Seluruh regresi unit/kompilasi (`LKPD`, `RPP Guru`, `Ide Manual`, `Audit Engine`, `Consistency Validator`, `ZIP Export`, `Archive V2.0`, `Multi-Account OAuth Store`) **PASS** (`41/41` test).
- Regresi UI Workspace di browser (`Educator Guide A4`, `Teacher Deck 16:9`, `Student Worksheet A4`, `Working Files & JSON`) **PASS** dengan `0` console error.

---

## 7. Risiko Tersisa
1. **Verifikasi Browser Live untuk PPTX & Audit RPP 90 Menit**: Ekstraksi PPTX dan *source fidelity* durasi 90 menit telah teruji 100% pada unit test (`bun test`), tetapi interaksi upload PPTX langsung di browser dan panggilan AI live pada build lokal masih perlu diverifikasi manual dengan `GEMINI_API_KEY` aktif.
2. **Deployment Produksi**: URL Vercel `https://intel-sfi-studo.vercel.app/` masih menjalankan build lama hingga pengguna menyetujui deployment baru.
