import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CloudDownload,
  Code2,
  Copy,
  Download,
  FileJson,
  FileText,
  FolderOpen,
  Loader2,
  RefreshCw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  SOURCE_TYPE_LABELS,
  type AuditElementStatus,
  type GeneratorInputConfig,
  type SfiDocumentAuditResult,
  type SfiModulePackageV2,
} from '../types/sfi';
import { RAW_MATERIAL_PRESETS } from '../data/sampleModules';
import {
  extractTextFromPdfClient,
  MAX_EXTRACTED_TEXT_CHARS,
} from '../services/pdfClientParser';
import { extractTextFromPptxClient } from '../services/pptxClientParser';
import { fetchJsonSafe } from '../services/httpClient';
import {
  listDriveDrafts,
  loadDriveDraft,
  ROOT_DRIVE_FOLDER_NAME,
  type DriveDraftFileItem,
} from '../services/googleWorkspace';

interface AuditPageProps {
  config: GeneratorInputConfig;
  onChangeConfig: (next: GeneratorInputConfig) => void;
  auditResult: SfiDocumentAuditResult | null;
  isAuditing: boolean;
  auditStatusMessage: string;
  auditError: string | null;
  onRunAudit: () => void;
  onProceedToConfigure: () => void;
  isGoogleConnected: boolean;
  isGoogleSigningIn: boolean;
  onSignInGoogle: () => Promise<boolean>;
  onLoadDraftPackage: (pkg: SfiModulePackageV2, sourceFilename: string) => void;
}

function getScoreMeta(score: number) {
  if (score >= 80) {
    return {
      label: 'Siap Dikonversi ke Intel SFI',
      barColor: '#16A34A',
      textColor: 'text-emerald-700',
    };
  }
  if (score >= 55) {
    return {
      label: 'Cukup Siap — Tinjau Unsur Pelengkap di Halaman 2',
      barColor: '#D97706',
      textColor: 'text-amber-700',
    };
  }
  return {
    label: 'Perlu Pengayaan Materi di Halaman 2',
    barColor: '#DC2626',
    textColor: 'text-rose-700',
  };
}

function ElementStatusBadge({ status }: { status: AuditElementStatus }) {
  if (status === 'DITEMUKAN_DI_SUMBER') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        DITEMUKAN_DI_SUMBER
      </span>
    );
  }
  if (status === 'DIREKONSTRUKSI_AGENT') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-50 border border-sky-200 text-[11px] font-semibold text-[#0068B5] whitespace-nowrap">
        <Sparkles className="w-3.5 h-3.5 shrink-0" />
        DIREKONSTRUKSI_AGENT
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-700 whitespace-nowrap">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
      PERLU_DILENGKAPI
    </span>
  );
}

export function AuditPage({
  config,
  onChangeConfig,
  auditResult,
  isAuditing,
  auditStatusMessage,
  auditError,
  onRunAudit,
  onProceedToConfigure,
  isGoogleConnected,
  isGoogleSigningIn,
  onSignInGoogle,
  onLoadDraftPackage,
}: AuditPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [inputMode, setInputMode] = useState<'upload' | 'paste'>(
    config.uploadedFileName ? 'upload' : 'upload'
  );
  const [isDragging, setIsDragging] = useState(false);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [parseStatus, setParseStatus] = useState<string | null>(null);
  const [parseNotice, setParseNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);
  const [showReadinessBreakdown, setShowReadinessBreakdown] = useState(false);
  const [showReconstructionTable, setShowReconstructionTable] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  // Google Drive Draft Loader State
  const [isDrivePickerOpen, setIsDrivePickerOpen] = useState(false);
  const [driveDrafts, setDriveDrafts] = useState<DriveDraftFileItem[]>([]);
  const [isLoadingDraftList, setIsLoadingDraftList] = useState(false);
  const [loadingDraftId, setLoadingDraftId] = useState<string | null>(null);
  const [driveDraftError, setDriveDraftError] = useState<string | null>(null);

  const fetchDriveDraftList = async () => {
    setIsLoadingDraftList(true);
    setDriveDraftError(null);
    try {
      const files = await listDriveDrafts();
      setDriveDrafts(files);
    } catch (err) {
      setDriveDraftError(
        err instanceof Error ? err.message : 'Gagal mengambil daftar draf dari Google Drive.'
      );
    } finally {
      setIsLoadingDraftList(false);
    }
  };

  const handleOpenDriveDraftPicker = async () => {
    setDriveDraftError(null);
    if (!isGoogleConnected) {
      const signedIn = await onSignInGoogle();
      if (!signedIn) return;
    }
    setIsDrivePickerOpen(true);
    await fetchDriveDraftList();
  };

  const handleSelectDriveDraft = async (file: DriveDraftFileItem) => {
    setLoadingDraftId(file.id);
    setDriveDraftError(null);
    try {
      const loadedPkg = await loadDriveDraft(file.id);
      setIsDrivePickerOpen(false);
      onLoadDraftPackage(loadedPkg, file.name);
    } catch (err) {
      setDriveDraftError(
        err instanceof Error ? err.message : 'Gagal membuka berkas draf JSON dari Google Drive.'
      );
    } finally {
      setLoadingDraftId(null);
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setParseNotice(null);
    setParseStatus(null);

    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
    const isPdf = ext === '.pdf' || file.type === 'application/pdf';
    const isPptx =
      ext === '.pptx' ||
      file.type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    const isPlainText = ['.txt', '.md', '.csv', '.json'].includes(ext);
    const isDocx = ext === '.docx';

    if (!isPdf && !isPptx && !isPlainText && !isDocx) {
      setUploadError('Format berkas tidak didukung. Gunakan PDF, PPTX, DOCX, TXT, MD, CSV, atau JSON.');
      return;
    }

    if (isPdf && file.size > 50 * 1024 * 1024) {
      setUploadError('Ukuran berkas PDF melebihi batas maksimal 50 MB.');
      return;
    }
    if (!isPdf && file.size > 15 * 1024 * 1024) {
      setUploadError('Ukuran berkas melebihi batas maksimal 15 MB.');
      return;
    }

    setIsParsingFile(true);
    try {
      if (isPdf) {
        setParseStatus('Membaca berkas PDF langsung di browser...');
        const result = await extractTextFromPdfClient(file, (curr, total) => {
          setParseStatus(`Mengekstrak teks PDF di browser (halaman ${curr}/${total})...`);
        });

        onChangeConfig({
          ...config,
          uploadedFileName: file.name,
          pdfBase64: undefined,
          pdfMimeType: undefined,
          rawText: result.text,
        });

        if (result.truncated) {
          setParseNotice(
            `Berhasil mengekstrak ${result.pageCount} halaman PDF di browser. Teks dipotong otomatis ke ${MAX_EXTRACTED_TEXT_CHARS.toLocaleString('id-ID')} karakter (dari ${result.originalLength.toLocaleString('id-ID')} karakter) agar audit dan generasi AI tetap cepat dan stabil.`
          );
        } else {
          setParseNotice(
            `Berhasil mengekstrak ${result.pageCount} halaman PDF (${result.text.length.toLocaleString('id-ID')} karakter) langsung di browser.`
          );
        }
        return;
      }

      if (isPptx) {
        setParseStatus('Membaca berkas presentasi PPTX langsung di browser...');
        const result = await extractTextFromPptxClient(file, (curr, total) => {
          setParseStatus(`Mengekstrak slide PPTX di browser (slide ${curr}/${total})...`);
        });

        onChangeConfig({
          ...config,
          uploadedFileName: file.name,
          pdfBase64: undefined,
          pdfMimeType: undefined,
          rawText: result.text,
        });

        if (result.truncated) {
          setParseNotice(
            `Berhasil mengekstrak ${result.slideCount} slide PPTX di browser. Teks dipotong otomatis ke ${MAX_EXTRACTED_TEXT_CHARS.toLocaleString('id-ID')} karakter.`
          );
        } else {
          setParseNotice(
            `Berhasil mengekstrak ${result.slideCount} slide PPTX (${result.text.length.toLocaleString('id-ID')} karakter) langsung di browser.`
          );
        }
        return;
      }

      if (isPlainText) {
        setParseStatus('Membaca teks berkas di browser...');
        const raw = (await file.text()).trim();
        if (!raw) {
          throw new Error('Berkas teks kosong dan tidak memiliki isi untuk diproses.');
        }
        const truncated = raw.length > MAX_EXTRACTED_TEXT_CHARS;
        const sliced = truncated ? raw.slice(0, MAX_EXTRACTED_TEXT_CHARS).trimEnd() : raw;
        onChangeConfig({
          ...config,
          uploadedFileName: file.name,
          pdfBase64: undefined,
          pdfMimeType: undefined,
          rawText: sliced,
        });
        setParseNotice(
          truncated
            ? `Berkas terbaca dan dipotong otomatis ke ${MAX_EXTRACTED_TEXT_CHARS.toLocaleString('id-ID')} karakter.`
            : `Berhasil membaca ${sliced.length.toLocaleString('id-ID')} karakter dari berkas ${file.name}.`
        );
        return;
      }

      // DOCX parsing via backend
      setParseStatus('Mengekstrak teks dokumen DOCX...');
      const formData = new FormData();
      formData.append('file', file);
      const data = await fetchJsonSafe<{
        filename: string;
        extractedText?: string;
        truncated?: boolean;
      }>(
        '/api/parse-material',
        {
          method: 'POST',
          body: formData,
        },
        {
          maxRetries: 1,
          onStatus: (msg) => setParseStatus(msg),
        }
      );

      const extracted = (data.extractedText || '').trim();
      if (!extracted) {
        throw new Error('Tidak ditemukan teks yang dapat dibaca dari berkas DOCX tersebut.');
      }
      const truncated = extracted.length > MAX_EXTRACTED_TEXT_CHARS || Boolean(data.truncated);
      const sliced = extracted.slice(0, MAX_EXTRACTED_TEXT_CHARS).trimEnd();
      onChangeConfig({
        ...config,
        uploadedFileName: data.filename || file.name,
        pdfBase64: undefined,
        pdfMimeType: undefined,
        rawText: sliced,
      });
      setParseNotice(
        truncated
          ? `Teks DOCX berhasil diekstrak dan dipotong otomatis ke ${MAX_EXTRACTED_TEXT_CHARS.toLocaleString('id-ID')} karakter.`
          : `Berhasil mengekstrak ${sliced.length.toLocaleString('id-ID')} karakter dari berkas DOCX.`
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal membaca berkas unggahan.');
    } finally {
      setIsParsingFile(false);
      setParseStatus(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      void handleFileSelected(droppedFile);
    }
  };

  const handleApplyPreset = (presetId: string) => {
    const found = RAW_MATERIAL_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setUploadError(null);
    setParseNotice(`Contoh materi "${found.label}" dimuat (${found.config.rawText.length.toLocaleString('id-ID')} karakter).`);
    onChangeConfig({
      ...found.config,
      uploadedFileName: undefined,
      pdfBase64: undefined,
      pdfMimeType: undefined,
    });
    setInputMode('paste');
  };

  const handleClearFile = () => {
    setParseNotice(null);
    onChangeConfig({
      ...config,
      uploadedFileName: undefined,
      rawText: '',
    });
  };

  const handleCopyJson = async () => {
    if (!auditResult) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(auditResult, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadJson = () => {
    if (!auditResult) return;
    const blob = new Blob([JSON.stringify(auditResult, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeSlug = (auditResult.detected_title || 'audit-sfi')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    a.href = url;
    a.download = `schema_step0_agent_audit_${safeSlug || 'dokumen'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasText = config.rawText.trim().length > 0;
  const scoreMeta = auditResult ? getScoreMeta(auditResult.readiness_score) : null;
  const sourceAnalysis = auditResult?.input_source_analysis;
  const detectedSourceLabel = sourceAnalysis
    ? SOURCE_TYPE_LABELS[sourceAnalysis.detected_source_type] ?? sourceAnalysis.detected_source_type
    : null;
  const foundCount =
    auditResult?.content_structure_audit.filter((x) => x.status === 'DITEMUKAN_DI_SUMBER').length ?? 0;
  const reconstructedCount =
    auditResult?.content_structure_audit.filter((x) => x.status === 'DIREKONSTRUKSI_AGENT').length ?? 0;
  const needsInfoCount =
    auditResult?.content_structure_audit.filter((x) => x.status === 'PERLU_DILENGKAPI').length ?? 0;

  return (
    <div className="max-w-[960px] mx-auto w-full px-5 py-8 space-y-6">
      {/* Page Title + Muat Draf dari Google Drive */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#0068B5]">
            Langkah 1 dari 3 · Agent AI Curriculum Reverse-Engineer
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
            Unggah RPP Guru, Worksheet Siswa (LKPD), atau Bahan Ajar
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
            Agent AI mendeteksi jenis dokumen dari sudut pandang mana pun—baik RPP, LKPD siswa, maupun artikel—lalu merekayasa balik komponen yang belum tertulis menjadi rencana lengkap paket modul Intel® Skills for Innovation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleOpenDriveDraftPicker()}
          disabled={isGoogleSigningIn}
          className="px-4 py-2.5 rounded-lg border border-slate-300 hover:border-[#0068B5] hover:text-[#0068B5] bg-white text-slate-800 text-xs font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-end"
        >
          {isGoogleSigningIn ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#0068B5]" />
          ) : (
            <CloudDownload className="w-4 h-4 text-[#0068B5]" />
          )}
          Muat Draf dari Google Drive
        </button>
      </div>

      {/* BAGIAN ATAS: INPUT DOKUMEN */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {/* Segmented Mode Switch + Quick Sample Loaders */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setInputMode('upload')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                inputMode === 'upload'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Unggah Berkas (PDF / DOCX / TXT / MD)
            </button>
            <button
              type="button"
              onClick={() => setInputMode('paste')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                inputMode === 'paste'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tempel Teks Materi Mentah
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Contoh cepat:</span>
            {RAW_MATERIAL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset.id)}
                className="px-2.5 py-1.5 rounded-md border border-slate-200 hover:border-[#0068B5] hover:text-[#0068B5] bg-white text-slate-700 font-medium transition-colors whitespace-nowrap"
              >
                {preset.badge}
              </button>
            ))}
          </div>
        </div>

        {/* Upload Drag-and-Drop Tab */}
        {inputMode === 'upload' ? (
          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => !isParsingFile && fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isParsingFile) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`rounded-xl border-2 border-dashed px-6 py-10 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-[#0068B5] bg-sky-50/70'
                  : 'border-slate-300 hover:border-[#0068B5] bg-slate-50/50 hover:bg-sky-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.pptx,.docx,.txt,.md,.csv,.json"
                className="hidden"
                onChange={(e) => void handleFileSelected(e.target.files?.[0])}
              />
              <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 mx-auto flex items-center justify-center mb-3">
                {isParsingFile ? (
                  <Loader2 className="w-5 h-5 text-[#0068B5] animate-spin" />
                ) : (
                  <Upload className="w-5 h-5 text-[#0068B5]" />
                )}
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {isParsingFile
                  ? parseStatus || 'Mengekstrak teks dokumen...'
                  : 'Tarik & letakkan berkas di sini, atau klik untuk memilih'}
              </p>
              <p className="text-xs text-slate-500 mt-1.5">
                Mendukung PDF (ekstraksi teks client-side via PDF.js), DOCX, TXT, dan MD · Maksimal 25.000 karakter diproses
              </p>
            </div>

            {/* Active Extracted File Summary */}
            {(config.uploadedFileName || hasText) && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <FileText className="w-5 h-5 text-[#0068B5] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {config.uploadedFileName || 'Materi Teks Siap Diaudit'}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
                      {config.rawText.length.toLocaleString('id-ID')} / {MAX_EXTRACTED_TEXT_CHARS.toLocaleString('id-ID')} karakter siap dianalisis
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setInputMode('paste')}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap"
                  >
                    Tinjau / Sunting Teks
                  </button>
                  <button
                    type="button"
                    onClick={handleClearFile}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 text-slate-500"
                    aria-label="Hapus materi"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Paste Raw Material Tab */
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="audit-raw-text" className="text-xs font-semibold text-slate-700">
                Teks RPP, Silabus, Artikel, atau Draf Materi Mentah
              </label>
              <span
                className={`text-xs font-mono tabular-nums ${
                  config.rawText.length > MAX_EXTRACTED_TEXT_CHARS
                    ? 'text-amber-700 font-semibold'
                    : 'text-slate-500'
                }`}
              >
                {config.rawText.length.toLocaleString('id-ID')} / {MAX_EXTRACTED_TEXT_CHARS.toLocaleString('id-ID')} karakter
              </span>
            </div>
            <textarea
              id="audit-raw-text"
              rows={9}
              value={config.rawText}
              onChange={(e) => onChangeConfig({ ...config, rawText: e.target.value })}
              placeholder="Tempel isi RPP, silabus, lembar kegiatan, artikel ilmiah, atau rancangan proyek pembelajaran Anda di sini..."
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#0068B5] focus:outline-none focus:ring-2 focus:ring-[#0068B5]/15 resize-y"
            />
          </div>
        )}

        {/* Parse Notices & Errors */}
        {parseNotice && (
          <div className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 leading-relaxed">
            {parseNotice}
          </div>
        )}
        {(uploadError || auditError) && (
          <div className="px-4 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{uploadError || auditError}</span>
          </div>
        )}

        {/* Primary CTA Row */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            {hasText
              ? 'Materi siap didiagnosis & direkonstruksi menggunakan schema_step0_agent_audit.json.'
              : 'Unggah RPP, LKPD siswa, atau bahan ajar—atau pilih contoh cepat untuk mulai.'}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {hasText && !auditResult && !isAuditing && (
              <button
                type="button"
                onClick={onProceedToConfigure}
                className="px-4 py-2.5 rounded-lg border border-slate-300 hover:border-slate-400 bg-white text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Atur Manual di Halaman 2
              </button>
            )}
            <button
              type="button"
              onClick={onRunAudit}
              disabled={!hasText || isParsingFile || isAuditing}
              className="px-5 py-2.5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              {isAuditing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Menganalisis &amp; Mengaudit Dokumen...
                </>
              ) : (
                <>
                  <ClipboardCheck className="w-4 h-4" />
                  Baca &amp; Audit Dokumen Sekarang
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* LOADING STATE FOR AUDIT */}
      {isAuditing && (
        <section className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center text-center">
          <Loader2 className="w-7 h-7 text-[#0068B5] animate-spin mb-3" />
          <h2 className="text-base font-bold text-slate-900">
            Menjalankan Audit Kesiapan Intel® SFI...
          </h2>
          <p className="text-xs text-slate-600 mt-1.5 max-w-md leading-relaxed">
            {auditStatusMessage ||
              'Membaca struktur dokumen, mendeteksi judul, estimasi durasi, kelompok usia, pilar topik SFI, serta kekurangan unsur pembelajaran.'}
          </p>
        </section>
      )}

      {/* BAGIAN BAWAH: HASIL PEMBACAAN & AUDIT (MUNCUL SETELAH ANALISIS SELESAI) */}
      {!isAuditing && auditResult && scoreMeta && (
        <div className="space-y-6">
          {/* BANNER DIAGNOSIS AGENT AI (Paling Atas Hasil Audit) */}
          {sourceAnalysis && detectedSourceLabel && (
            <section className="bg-[#F0F7FC] border border-[#00A3E0]/50 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#0068B5] text-white flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#004A86]">
                      Diagnosis Agent AI Curriculum Reverse-Engineer
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Klasifikasi sumber otomatis &amp; strategi rekonstruksi 4 artefak Intel® SFI
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#0068B5] text-white text-xs font-semibold">
                    Terdeteksi: {detectedSourceLabel}
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    Keyakinan: <strong className="text-slate-900">{sourceAnalysis.confidence_level}</strong>
                  </span>
                </div>
              </div>

              <div className="rounded-lg bg-white border border-sky-200/80 px-4 py-3 text-xs text-slate-800 leading-relaxed">
                <span className="font-semibold text-[#0068B5]">Strategi Rekonstruksi Agent: </span>
                {sourceAnalysis.agent_strategy_summary}
              </div>
            </section>
          )}

          {/* Kartu Ringkasan Ekstraksi */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className={`font-semibold ${scoreMeta.textColor}`}>{scoreMeta.label}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-700">
                    <Clock className="w-3.5 h-3.5 text-[#0068B5]" />
                    Estimasi Durasi: {auditResult.detected_duration_minutes} menit
                  </span>
                </div>

                <h2 className="text-xl font-bold text-slate-900 leading-snug">
                  {auditResult.detected_title}
                </h2>

                <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>Rekomendasi Usia: <strong className="text-slate-900">{auditResult.category_recommendations.recommended_age_group}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>Rumpun: <strong className="text-slate-900">{auditResult.category_recommendations.recommended_subject_area}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>Pilar SFI: <strong className="text-slate-900">{auditResult.category_recommendations.recommended_topics.map((t) => t.topic_name).join(', ')}</strong></span>
                </div>
              </div>

              {/* Skor Kesiapan Numerik */}
              <div className="shrink-0 flex items-center gap-4">
                <div className="text-right">
                  <div className="text-[11px] font-medium text-slate-500">Skor Kesiapan Intel SFI</div>
                  <div className="text-3xl font-extrabold font-mono tabular-nums text-[#004A86] leading-tight">
                    {auditResult.readiness_score}
                    <span className="text-sm font-medium text-slate-400"> / 100</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRunAudit}
                  disabled={!hasText || isAuditing}
                  className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Audit Ulang
                </button>
              </div>
            </div>

            {/* Progress Bar Warna */}
            <div className="space-y-1.5">
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(4, Math.min(100, auditResult.readiness_score))}%`,
                    backgroundColor: scoreMeta.barColor,
                  }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>Seluruh hasil rekonstruksi Agent AI &amp; rekomendasi taksonomi siap diteruskan ke Halaman 2.</span>
                <span className="font-mono tabular-nums">
                  {auditResult.sfi_gap_recommendations.length} saran pelengkap terdeteksi
                </span>
              </div>
            </div>
          </section>

          {/* Tabel Audit Unsur Isi Dokumen Berbasis Agen */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Tabel Audit &amp; Rekonstruksi Unsur Isi Dokumen
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Membedakan informasi eksplisit di sumber, hasil rekayasa balik Agent AI, dan detail yang perlu dikonfirmasi di Halaman 2.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600 tabular-nums">
                <span className="text-emerald-700">{foundCount} Ditemukan</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#0068B5]">{reconstructedCount} Direkonstruksi Agent</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700">{needsInfoCount} Perlu Dilengkapi</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-6 w-[230px]">Unsur Isi Dokumen</th>
                    <th className="py-3 px-4 w-[215px]">Status Agen</th>
                    <th className="py-3 px-6">Ringkasan Temuan / Hasil Rekonstruksi Agent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {auditResult.content_structure_audit.map((row, idx) => (
                    <tr key={`${row.element_name}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-6 font-semibold text-slate-900 align-top">
                        {row.element_name}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <ElementStatusBadge status={row.status} />
                      </td>
                      <td className="py-3.5 px-6 text-slate-700 leading-relaxed align-top">
                        {row.extracted_summary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Skor Kesiapan Dokumen untuk Rekonstruksi + Rincian Deterministik + 4 Lapisan Transparansi */}
          {(auditResult.readiness_breakdown || auditResult.structured_audit_layers) && (
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {auditResult.readiness_score_label || 'Skor Kesiapan Dokumen untuk Rekonstruksi'} ({auditResult.readiness_score}/100)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Dihitung secara deterministik dari kelengkapan dokumen sumber (bukan penilaian kualitas pembelajaran).
                  </p>
                </div>
                {auditResult.readiness_breakdown && (
                  <button
                    type="button"
                    onClick={() => setShowReadinessBreakdown((v) => !v)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0068B5]"
                  >
                    {showReadinessBreakdown ? 'Sembunyikan Rincian Skor' : 'Lihat Kriteria & Bobot Skor'}
                  </button>
                )}
              </div>

              {showReadinessBreakdown && auditResult.readiness_breakdown && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                  {auditResult.readiness_breakdown.criteria.map((c) => (
                    <div key={c.id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2 font-semibold text-slate-800">
                        <span>{c.label}</span>
                        <span className="font-mono tabular-nums text-[#0068B5]">
                          {c.earned_points}/{c.max_points}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">{c.detail}</p>
                    </div>
                  ))}
                </div>
              )}

              {auditResult.structured_audit_layers && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-1.5">
                    <div className="text-xs font-bold text-emerald-800">
                      1. Bukti Sumber ({auditResult.structured_audit_layers.source_evidence.length})
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-700 max-h-36 overflow-y-auto">
                      {auditResult.structured_audit_layers.source_evidence.slice(0, 6).map((item, i) => (
                        <li key={i}>
                          <strong className="text-slate-900">{item.label}:</strong> {item.content}
                          {item.provenance?.[0] && (
                            <span className="block text-[10px] font-mono text-emerald-700">
                              Sumber: {[item.provenance[0].filename, item.provenance[0].page ? `Hal. ${item.provenance[0].page}` : '', item.provenance[0].section].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </li>
                      ))}
                      {auditResult.structured_audit_layers.source_evidence.length === 0 && (
                        <li className="text-slate-500">Belum ada bukti eksplisit terdeteksi.</li>
                      )}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-3.5 space-y-1.5">
                    <div className="text-xs font-bold text-[#004A86]">
                      2. Interpretasi &amp; Rekonstruksi AI ({auditResult.structured_audit_layers.ai_interpretation.length})
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-700 max-h-36 overflow-y-auto">
                      {auditResult.structured_audit_layers.ai_interpretation.slice(0, 6).map((item, i) => (
                        <li key={i}>
                          <strong className="text-slate-900">{item.label}:</strong> {item.content}
                        </li>
                      ))}
                      {auditResult.structured_audit_layers.ai_interpretation.length === 0 && (
                        <li className="text-slate-500">Tidak ada interpretasi tambahan.</li>
                      )}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3.5 space-y-1.5">
                    <div className="text-xs font-bold text-amber-800">
                      3. Informasi Kurang ({auditResult.structured_audit_layers.missing_information.length})
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-700 max-h-36 overflow-y-auto">
                      {auditResult.structured_audit_layers.missing_information.slice(0, 6).map((item, i) => (
                        <li key={i}>
                          <strong className="text-slate-900">{item.label}:</strong> {item.reason}
                        </li>
                      ))}
                      {auditResult.structured_audit_layers.missing_information.length === 0 && (
                        <li className="text-emerald-700">Seluruh elemen utama tersedia atau terekonstruksi.</li>
                      )}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5">
                    <div className="text-xs font-bold text-slate-800">
                      4. Rekomendasi ({auditResult.structured_audit_layers.recommendations.length})
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-700 max-h-36 overflow-y-auto">
                      {auditResult.structured_audit_layers.recommendations.slice(0, 5).map((item, i) => (
                        <li key={i}>
                          <strong className="text-slate-900">{item.category}:</strong> {item.detail}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {auditResult.pedagogical_reconstruction && auditResult.pedagogical_reconstruction.length > 0 && (
                <div className="pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowReconstructionTable((v) => !v)}
                    className="text-xs font-semibold text-[#0068B5] hover:underline"
                  >
                    {showReconstructionTable
                      ? 'Sembunyikan 20 Elemen Rekonstruksi Pedagogis'
                      : `Tampilkan 20 Elemen Rekonstruksi Pedagogis (${auditResult.pedagogical_reconstruction.length})`}
                  </button>
                  {showReconstructionTable && (
                    <div className="mt-3 max-h-72 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                      {auditResult.pedagogical_reconstruction.map((el) => (
                        <div key={el.element_key} className="p-2.5 flex flex-wrap items-start justify-between gap-2 text-xs">
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-slate-900">{el.element_label}</div>
                            <div className="text-[11px] text-slate-600 mt-0.5">
                              {el.source_evidence || el.reconstructed_content || el.missing_note || '-'}
                            </div>
                          </div>
                          <ElementStatusBadge status={el.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Collapsible Raw JSON Audit */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 flex items-center justify-between gap-2 bg-slate-50/60">
              <button
                type="button"
                onClick={() => setShowRawJson((v) => !v)}
                className="text-xs font-semibold text-slate-700 hover:text-[#0068B5] inline-flex items-center gap-2"
              >
                <Code2 className="w-4 h-4 text-[#0068B5]" />
                {showRawJson
                  ? 'Sembunyikan JSON Hasil Audit'
                  : 'Lihat JSON Hasil Audit (schema_step0_agent_audit.json)'}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                >
                  {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedJson ? 'Tersalin' : 'Salin'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh JSON
                </button>
              </div>
            </div>
            {showRawJson && (
              <pre className="p-4 bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-[340px] leading-relaxed">
                {JSON.stringify(auditResult, null, 2)}
              </pre>
            )}
          </section>

          {/* Tombol Navigasi Bawah Kanan -> Halaman 2 */}
          <div className="flex items-center justify-end pt-2 pb-4">
            <button
              type="button"
              onClick={onProceedToConfigure}
              className="px-6 py-3 rounded-lg bg-[#0068B5] hover:bg-[#00518F] text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shadow-xs"
            >
              <span>Lanjut ke Konfigurasi &amp; Pelengkap Materi</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modal Picker: Muat Draf Proyek dari Google Drive */}
      {isDrivePickerOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-draft-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0068B5] flex items-center justify-center shrink-0">
                  <FolderOpen className="w-4 h-4" />
                </div>
                <div>
                  <h2 id="drive-draft-modal-title" className="text-sm font-semibold text-slate-900">
                    Muat Draf Proyek dari Google Drive
                  </h2>
                  <p className="text-xs text-slate-500">
                    Menampilkan berkas draf JSON dari folder "{ROOT_DRIVE_FOLDER_NAME}"
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void fetchDriveDraftList()}
                  disabled={isLoadingDraftList}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0068B5]"
                  title="Muat ulang daftar draf"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingDraftList ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsDrivePickerOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  aria-label="Tutup jendela draf Google Drive"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-3 max-h-[65vh] overflow-y-auto">
              {driveDraftError && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{driveDraftError}</span>
                </div>
              )}

              {isLoadingDraftList ? (
                <div className="py-10 flex flex-col items-center justify-center text-center text-xs text-slate-600">
                  <Loader2 className="w-6 h-6 text-[#0068B5] animate-spin mb-2.5" />
                  Mencari berkas draf Intel SFI di Google Drive Anda...
                </div>
              ) : driveDrafts.length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <FileJson className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700">
                    Belum ada draf proyek tersimpan di Google Drive
                  </p>
                  <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                    Setelah membuat modul di Workspace, klik "Simpan Paket ke Google Drive" agar proyek dapat dibuka kembali kapan saja.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {driveDrafts.map((file) => {
                    const isBusy = loadingDraftId === file.id;
                    const formattedDate = file.modifiedTime
                      ? new Date(file.modifiedTime).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '';
                    return (
                      <div
                        key={file.id}
                        className="border border-slate-200 hover:border-[#0068B5] rounded-lg p-3.5 flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <FileJson className="w-4 h-4 text-[#0068B5] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {file.name}
                            </div>
                            {formattedDate && (
                              <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                                Diperbarui: {formattedDate}
                              </div>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={loadingDraftId !== null}
                          onClick={() => void handleSelectDriveDraft(file)}
                          className="px-3 py-1.5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                        >
                          {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          {isBusy ? 'Memuat...' : 'Muat Proyek'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
