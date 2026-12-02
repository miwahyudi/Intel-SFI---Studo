import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Cloud,
  ExternalLink,
  FileText,
  FolderOpen,
  FolderUp,
  Loader2,
  LogOut,
  Presentation,
  Settings,
  X,
} from 'lucide-react';
import {
  exportEducatorGuideToDocs,
  exportStudentWorksheetToDocs,
  exportTeacherDeckToSlides,
  getEffectiveGoogleClientId,
  ROOT_DRIVE_FOLDER_NAME,
  saveModulePackageToDrive,
  type GoogleUserProfile,
  type WorkspaceExportResult,
} from '../services/googleWorkspace';
import type { SfiModulePackageV2 } from '../types/sfi';

export type WorkspaceExportActionKind = 'drive_bundle' | 'docs' | 'worksheet_docs' | 'slides';

interface GoogleWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  pkg: SfiModulePackageV2;
  user: GoogleUserProfile | null;
  hasToken: boolean;
  isSigningIn: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenSettings: () => void;
  onExportSuccess?: (result: WorkspaceExportResult) => void;
  initialAction?: WorkspaceExportActionKind | null;
}

export function GoogleWorkspaceModal({
  isOpen,
  onClose,
  pkg,
  user,
  hasToken,
  isSigningIn,
  onSignIn,
  onSignOut,
  onOpenSettings,
  onExportSuccess,
  initialAction = null,
}: GoogleWorkspaceModalProps) {
  const [pendingAction, setPendingAction] = useState<WorkspaceExportActionKind | null>(null);
  const [runningAction, setRunningAction] = useState<WorkspaceExportActionKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<WorkspaceExportResult[]>([]);

  React.useEffect(() => {
    if (isOpen && initialAction && user && hasToken) {
      setPendingAction(initialAction);
    } else if (!isOpen) {
      setPendingAction(null);
      setError(null);
    }
  }, [isOpen, initialAction, user, hasToken]);

  if (!isOpen) return null;

  const isConnected = Boolean(user && hasToken);
  const workingCount = (pkg.working_files_bundle || []).length;
  const activeClientId = getEffectiveGoogleClientId();

  const actionMeta: Record<
    WorkspaceExportActionKind,
    { label: string; buttonText: string; desc: string; confirmDetail: string }
  > = {
    drive_bundle: {
      label: 'Simpan Paket ke Google Drive',
      buttonText: 'Simpan Paket',
      desc: `Membuat sub-folder modul di dalam "${ROOT_DRIVE_FOLDER_NAME}", lalu mengunggah [Judul_Modul]_Draft.json + ${workingCount} berkas praktik (.py, .csv, .md, .ipynb).`,
      confirmDetail: `Akan memastikan folder utama "${ROOT_DRIVE_FOLDER_NAME}" ada, membuat sub-folder modul "${pkg.metadata.title} - Intel SFI", serta mengunggah berkas Draf JSON proyek dan ${workingCount} berkas working_files_bundle ke Google Drive Anda.`,
    },
    docs: {
      label: 'Export Panduan Pendidik ke Google Docs',
      buttonText: 'Export Docs',
      desc: 'Membuat Google Doc A4 lengkap (Halaman Sampul, Bagian 1 Ringkasan, Bagian 2 Persiapan, Bagian 3 Panduan Kegiatan, Bagian 4 Troubleshooting, Bagian 5 Rubrik) di dalam sub-folder modul.',
      confirmDetail: `Akan membuat Google Doc baru "Panduan Pendidik Intel SFI - ${pkg.metadata.title} (${pkg.metadata.age_group})" dengan gaya A4 resmi Intel SFI dan menyimpannya ke sub-folder modul di Google Drive Anda.`,
    },
    worksheet_docs: {
      label: 'Export LKPD Siswa ke Google Docs',
      buttonText: 'Export LKPD',
      desc: `Membuat Google Doc terpisah untuk Student Worksheet / LKPD (${pkg.metadata.age_group} · ${pkg.student_worksheet.tasks.length} tugas adaptif, Challenge Lab & Refleksi) di dalam sub-folder modul.`,
      confirmDetail: `Akan membuat Google Doc baru "LKPD Siswa Intel SFI - ${pkg.metadata.title} (${pkg.metadata.age_group})" yang telah diadaptasi sesuai usia dan menyimpannya ke sub-folder modul di Google Drive Anda.`,
    },
    slides: {
      label: 'Export Teacher Deck ke Google Slides',
      buttonText: 'Export Slides',
      desc: `Membangun presentasi ${pkg.teacher_deck_slides.length} slide berpola warna tema Intel SFI lengkap dengan judul, poin layar, dan Speaker Notes (educator_script_actions) pada setiap slide.`,
      confirmDetail: `Akan membuat presentasi baru "Teacher Deck Intel SFI - ${pkg.metadata.title}" (${pkg.teacher_deck_slides.length} slide bertema warna Intel SFI + Speaker Notes) dan menyimpannya ke sub-folder modul di Google Drive Anda.`,
    },
  };

  const executeConfirmedExport = async () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    setError(null);
    setRunningAction(action);

    try {
      let res: WorkspaceExportResult;
      if (action === 'drive_bundle') {
        res = await saveModulePackageToDrive(pkg);
      } else if (action === 'docs') {
        res = await exportEducatorGuideToDocs(pkg);
      } else if (action === 'worksheet_docs') {
        res = await exportStudentWorksheetToDocs(pkg);
      } else {
        res = await exportTeacherDeckToSlides(pkg);
      }
      setResults((prev) => [res, ...prev.slice(0, 7)]);
      onExportSuccess?.(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor ke Google Workspace.');
    } finally {
      setRunningAction(null);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gws-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0068B5] flex items-center justify-center shrink-0">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h2 id="gws-modal-title" className="text-sm font-semibold text-slate-900">
                Google Drive, Google Docs &amp; Google Slides
              </h2>
              <p className="text-xs text-slate-500">
                Folder otomatis: <span className="font-medium text-slate-700">{ROOT_DRIVE_FOLDER_NAME}</span> / {pkg.metadata.title}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenSettings}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0068B5]"
              title="Pengaturan GOOGLE_CLIENT_ID"
              aria-label="Pengaturan Google Client ID"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Tutup modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Google Auth Status & Official Sign-In Button */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 flex flex-wrap items-center justify-between gap-3">
            {isConnected && user ? (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full border border-slate-200 object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#0068B5] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {(user.displayName || 'G').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      Terhubung ke Google Workspace
                    </div>
                    <div className="text-xs text-slate-700 mt-0.5 truncate">
                      {user.displayName} {user.email ? `(${user.email})` : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar
                </button>
              </>
            ) : (
              <>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900">
                    Login dengan Google untuk Menyimpan &amp; Mengekspor
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Client-Side OAuth 2.0 (Google Identity Services). Token akses hanya disimpan di memori sesi aktif.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={onSignIn}
                    className="gsi-material-button"
                  >
                    <div className="gsi-material-button-content-wrapper">
                      <div className="gsi-material-button-icon">
                        <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                        </svg>
                      </div>
                      <span>{isSigningIn ? 'Menghubungkan...' : 'Login dengan Google'}</span>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>

          {!activeClientId && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 flex items-center justify-between gap-2">
              <span>Google Client ID belum dikonfigurasi. Klik Pengaturan untuk mengisi GOOGLE_CLIENT_ID.</span>
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-semibold shrink-0"
              >
                Atur Sekarang
              </button>
            </div>
          )}

          {/* Explicit Confirmation Step before Mutating User's Google Workspace */}
          {pendingAction && (
            <div className="rounded-lg border border-sky-300 bg-sky-50 p-4 space-y-3">
              <div className="text-xs font-semibold text-[#004A86]">
                Konfirmasi Pembuatan Berkas di Google Workspace
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {actionMeta[pendingAction].confirmDetail}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={executeConfirmedExport}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] text-white text-xs font-semibold"
                >
                  Konfirmasi &amp; Lanjutkan
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* 4 Export Actions */}
          <div className="space-y-2.5">
            {(
              [
                { kind: 'drive_bundle' as const, icon: <FolderUp className="w-4 h-4 text-[#0068B5]" /> },
                { kind: 'docs' as const, icon: <FileText className="w-4 h-4 text-[#0068B5]" /> },
                { kind: 'worksheet_docs' as const, icon: <ClipboardList className="w-4 h-4 text-[#0068B5]" /> },
                { kind: 'slides' as const, icon: <Presentation className="w-4 h-4 text-[#0068B5]" /> },
              ]
            ).map(({ kind, icon }) => {
              const info = actionMeta[kind];
              const isBusy = runningAction === kind;
              return (
                <div
                  key={kind}
                  className="border border-slate-200 rounded-lg p-3.5 flex items-center justify-between gap-3 hover:border-slate-300 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-sky-50 shrink-0">{icon}</div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">{info.label}</div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{info.desc}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!isConnected || runningAction !== null}
                    onClick={() => {
                      setError(null);
                      setPendingAction(kind);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#0068B5] hover:bg-[#00518F] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                  >
                    {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {isBusy ? 'Memproses...' : info.buttonText}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Direct Links Result List */}
          {results.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-slate-200">
              <div className="text-xs font-semibold text-slate-800">
                Tautan Langsung (Direct Link) Hasil Ekspor
              </div>
              {results.map((r) => (
                <div
                  key={`${r.kind}-${r.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold truncate">{r.title}</div>
                    {r.folderName && (
                      <div className="text-[11px] text-emerald-700 truncate">
                        Folder: {ROOT_DRIVE_FOLDER_NAME} / {r.folderName}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {r.folderUrl && r.kind !== 'drive_bundle' && (
                      <a
                        href={r.folderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-md border border-emerald-300 bg-white hover:bg-emerald-100 text-emerald-800 font-medium inline-flex items-center gap-1"
                      >
                        <FolderOpen className="w-3 h-3" />
                        Folder
                      </a>
                    )}
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1"
                    >
                      Buka
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
