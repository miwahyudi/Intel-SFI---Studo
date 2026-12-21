import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileArchive,
  FileCode,
  FileJson,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Table as TableIcon,
  Upload,
} from 'lucide-react';
import {
  computeSyncAudit,
  type SfiModulePackageV2,
  type SfiWorkingFile,
} from '../types/sfi';
import {
  assertValidSfiPackageV2,
  SFI_V2_COMPLETE_JSON_SCHEMA,
  validateSfiPackageV2Schema,
} from '../services/sfiSchemaValidator';

interface WorkingFilesJsonTabProps {
  pkg: SfiModulePackageV2;
  onApplyJsonEdit: (updated: SfiModulePackageV2) => void;
  onDownloadZip: () => Promise<void>;
  isZipping: boolean;
}

function parseCsvRows(content: string): string[][] {
  return content
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => line.split(',').map((cell) => cell.trim()));
}

function fileTypeIcon(fileType: SfiWorkingFile['file_type']) {
  switch (fileType) {
    case 'CSV_DATASET':
      return <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />;
    case 'JUPYTER_NOTEBOOK_JSON':
      return <FileJson className="w-4 h-4 text-amber-600 shrink-0" />;
    case 'PYTHON_SCRIPT':
      return <FileCode className="w-4 h-4 text-[#0068B5] shrink-0" />;
    default:
      return <FileText className="w-4 h-4 text-slate-600 shrink-0" />;
  }
}

export function WorkingFilesJsonTab({
  pkg,
  onApplyJsonEdit,
  onDownloadZip,
  isZipping,
}: WorkingFilesJsonTabProps) {
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [csvAsTable, setCsvAsTable] = useState(true);
  const [copiedFile, setCopiedFile] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const [jsonText, setJsonText] = useState(() => JSON.stringify(pkg, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonSavedFlag, setJsonSavedFlag] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setJsonText(JSON.stringify(pkg, null, 2));
    setJsonError(null);
  }, [pkg]);

  const files = pkg.working_files_bundle || [];
  const activeFile = files[Math.min(selectedFileIndex, Math.max(0, files.length - 1))];
  const syncAudit = useMemo(() => computeSyncAudit(pkg), [pkg]);
  const deepSchemaAudit = useMemo(() => validateSfiPackageV2Schema(pkg), [pkg]);
  const allSchemaIssues = useMemo(
    () => [...syncAudit.schemaIssues, ...deepSchemaAudit.errors, ...syncAudit.slideRangeIssues, ...syncAudit.timeIssues],
    [syncAudit, deepSchemaAudit]
  );
  const isFullyValid = syncAudit.isValid && deepSchemaAudit.valid;

  const csvRows = useMemo(() => {
    if (!activeFile || activeFile.file_type !== 'CSV_DATASET') return [];
    return parseCsvRows(activeFile.content);
  }, [activeFile]);

  const handleCopyFile = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopiedFile(true);
    setTimeout(() => setCopiedFile(false), 1800);
  };

  const handleDownloadSingleFile = (file: SfiWorkingFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadRawJson = () => {
    const slug = (pkg.metadata.title || 'intel_sfi_v2').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}_schema_v2.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(jsonText);
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleDownloadSchemaSpec = () => {
    const blob = new Blob([JSON.stringify(SFI_V2_COMPLETE_JSON_SCHEMA, null, 2)], {
      type: 'application/schema+json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'intel-sfi-v2-complete.schema.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleApplyRawJson = () => {
    setJsonError(null);
    try {
      const parsed = JSON.parse(jsonText);
      const validated = assertValidSfiPackageV2(parsed);
      onApplyJsonEdit(validated);
      setJsonSavedFlag(true);
      setTimeout(() => setJsonSavedFlag(false), 2000);
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'Format JSON tidak valid.');
    }
  };

  const handleImportJsonFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setJsonText(reader.result);
        try {
          const parsed = JSON.parse(reader.result);
          const validated = assertValidSfiPackageV2(parsed);
          onApplyJsonEdit(validated);
          setJsonError(null);
          setJsonSavedFlag(true);
          setTimeout(() => setJsonSavedFlag(false), 2000);
        } catch (err) {
          setJsonError(err instanceof Error ? err.message : 'Gagal membaca berkas JSON.');
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Sync & Schema Integrity Audit Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          {isFullyValid ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="text-sm font-semibold text-slate-900 flex flex-wrap items-center gap-2">
              <span>
                {syncAudit.validationStatus === 'PARTIAL'
                  ? 'Validasi Parsial — Beberapa Artefak Sekunder Belum Di-Generate (NOT_GENERATED)'
                  : isFullyValid
                  ? 'Validasi Penuh JSON Schema 2.0-SFI-COMPLETE & Sinkronisasi (100%)'
                  : 'Ditemukan Catatan Validasi Schema V2.0 / Sinkronisasi'}
              </span>
              {syncAudit.validationStatus && (
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                    syncAudit.validationStatus === 'VALID'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : syncAudit.validationStatus === 'PARTIAL'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {syncAudit.validationStatus}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
              <span>Slide: {syncAudit.totalSlides}</span>
              <span>·</span>
              <span>
                Waktu: {syncAudit.timeSplit.introPct}% / {syncAudit.timeSplit.devPct}% /{' '}
                {syncAudit.timeSplit.conclusionPct}% ({syncAudit.overviewDurationSum} mnt)
              </span>
              <span>·</span>
              <span>Working Files: {files.length}</span>
            </div>
            {syncAudit.partialNotice && (
              <p className="text-xs text-amber-800 mt-1">{syncAudit.partialNotice}</p>
            )}
            {syncAudit.potentialMismatches && syncAudit.potentialMismatches.length > 0 && (
              <ul className="mt-1.5 space-y-0.5 text-xs text-amber-700 list-disc pl-4">
                {syncAudit.potentialMismatches.map((msg, idx) => (
                  <li key={idx}>{msg}</li>
                ))}
              </ul>
            )}
            {!isFullyValid && (
              <ul className="mt-2 space-y-0.5 text-xs text-rose-700 list-disc pl-4">
                {allSchemaIssues.map((msg, idx) => (
                  <li key={idx}>{msg}</li>
                ))}
              </ul>
            )}
            {syncAudit.crossArtifactChecks && syncAudit.crossArtifactChecks.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {syncAudit.crossArtifactChecks.map((chk) => (
                  <span
                    key={chk.id}
                    title={chk.detail}
                    className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                      chk.status === 'PASS'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : chk.status === 'WARN'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : chk.status === 'SKIPPED_NOT_GENERATED'
                        ? 'bg-slate-100 text-slate-600 border-slate-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {chk.label}: {chk.status}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={isZipping}
          onClick={onDownloadZip}
          className="px-4 py-2 rounded-lg bg-[#0068B5] hover:bg-[#00518F] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <FileArchive className="w-4 h-4" />
          {isZipping ? 'Menyiapkan ZIP...' : 'Unduh ZIP Lengkap'}
        </button>
      </div>

      {/* Working Files Explorer */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[#0068B5]" />
            <h3 className="text-sm font-semibold text-slate-900">Working Files Bundle</h3>
            <span className="text-xs text-slate-500 font-mono tabular-nums">({files.length} berkas)</span>
          </div>
          {activeFile && (
            <div className="flex items-center gap-2">
              {activeFile.file_type === 'CSV_DATASET' && (
                <button
                  type="button"
                  onClick={() => setCsvAsTable((v) => !v)}
                  className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
                >
                  <TableIcon className="w-3.5 h-3.5 text-[#0068B5]" />
                  {csvAsTable ? 'Lihat Mentah CSV' : 'Lihat Tabel CSV'}
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyFile}
                className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
              >
                {copiedFile ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedFile ? 'Tersalin' : 'Salin'}
              </button>
              <button
                type="button"
                onClick={() => handleDownloadSingleFile(activeFile)}
                className="px-2.5 py-1 rounded border border-slate-200 hover:border-[#0068B5] text-xs font-medium text-[#0068B5] inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Berkas
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[340px]">
          {/* File Sidebar */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 p-3 space-y-1.5 bg-slate-50/50">
            {files.length === 0 ? (
              <div className="text-xs text-slate-500 p-3">Belum ada berkas kerja pada bundel ini.</div>
            ) : (
              files.map((file, idx) => {
                const isSelected = idx === selectedFileIndex;
                return (
                  <button
                    key={`${file.filename}-${idx}`}
                    type="button"
                    onClick={() => setSelectedFileIndex(idx)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                      isSelected
                        ? 'border-[#0068B5] bg-white'
                        : 'border-transparent hover:border-slate-200 hover:bg-white/70'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {fileTypeIcon(file.file_type)}
                      <span className="text-xs font-mono font-semibold text-slate-900 truncate">
                        {file.filename}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                      {file.description}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          {/* Code / CSV Viewer */}
          <div className="lg:col-span-8 flex flex-col min-w-0">
            {activeFile ? (
              <>
                <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs text-slate-600 flex items-center justify-between gap-2">
                  <span className="truncate">{activeFile.description}</span>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">
                    {activeFile.file_type}
                  </span>
                </div>
                {activeFile.file_type === 'CSV_DATASET' && csvAsTable && csvRows.length > 0 ? (
                  <div className="p-4 overflow-x-auto max-h-[420px]">
                    <table className="w-full border-collapse text-xs font-mono tabular-nums">
                      <thead>
                        <tr>
                          {csvRows[0].map((header, hIdx) => (
                            <th
                              key={hIdx}
                              className="bg-[#0068B5] text-white text-left px-3 py-2 border border-[#0068B5] whitespace-nowrap"
                            >
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {csvRows.slice(1).map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-slate-50">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="px-3 py-1.5 border border-slate-200 text-slate-700 whitespace-nowrap"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <pre className="flex-1 m-0 p-4 bg-[#0F172A] text-slate-100 text-xs font-mono leading-relaxed overflow-auto max-h-[420px]">
                    {activeFile.content}
                  </pre>
                )}
              </>
            ) : (
              <div className="p-8 text-center text-xs text-slate-500">
                Pilih berkas di sisi kiri untuk melihat isinya.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Live Raw JSON Schema V2.0 Editor */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileJson className="w-4 h-4 text-[#0068B5]" />
            <h3 className="text-sm font-semibold text-slate-900">
              Live Editor JSON Terstruktur (2.0-SFI-COMPLETE)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => handleImportJsonFile(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              Impor JSON
            </button>
            <button
              type="button"
              onClick={handleCopyJson}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
            >
              {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedJson ? 'Tersalin' : 'Salin JSON'}
            </button>
            <button
              type="button"
              onClick={handleDownloadSchemaSpec}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
            >
              <FileJson className="w-3.5 h-3.5 text-[#0068B5]" />
              Unduh Schema V2.0
            </button>
            <button
              type="button"
              onClick={handleDownloadRawJson}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor .json
            </button>
            <button
              type="button"
              onClick={handleApplyRawJson}
              className="px-3.5 py-1.5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {jsonSavedFlag ? <Check className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />}
              {jsonSavedFlag ? 'Diterapkan ke Pratinjau' : 'Terapkan Perubahan JSON'}
            </button>
          </div>
        </div>

        {jsonError && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{jsonError}</span>
          </div>
        )}

        <div className="p-4">
          <textarea
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            spellCheck={false}
            rows={18}
            className="w-full rounded-lg border border-slate-300 bg-[#0F172A] text-sky-100 font-mono text-xs leading-relaxed p-4 focus:border-[#00A3E0] focus:outline-none resize-y"
          />
          <p className="text-[11px] text-slate-500 mt-2">
            Sunting langsung field JSON di atas lalu klik <strong>Terapkan Perubahan JSON</strong> untuk menyegarkan Tab Panduan Pendidik, Teacher Deck, dan LKPD secara seketika.
          </p>
        </div>
      </section>
    </div>
  );
}
