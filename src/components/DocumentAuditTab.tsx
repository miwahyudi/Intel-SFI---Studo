import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Code2,
  Copy,
  Download,
  FileSearch,
  Layers,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  getAgeHex,
  getTopicMeta,
  SFI_SUBJECT_BADGE_HEX,
  type AuditElementStatus,
  type SfiDocumentAuditResult,
} from '../types/sfi';
import { SfiTopicIcon } from './SfiIcons';

interface DocumentAuditTabProps {
  auditResult: SfiDocumentAuditResult | null;
  isAuditing: boolean;
  auditStatusMessage: string;
  auditError: string | null;
  hasSourceText: boolean;
  isGenerating: boolean;
  editedAdditions: string[];
  selectedGapIndexes: number[];
  educatorNotes: string;
  onChangeEditedAddition: (index: number, value: string) => void;
  onToggleGapSelection: (index: number) => void;
  onChangeEducatorNotes: (value: string) => void;
  onRunAudit: () => void;
  onApplyCategories: (audit: SfiDocumentAuditResult) => void;
  onStartStep2Generate: () => void;
}

function getScoreMeta(score: number) {
  if (score >= 80) {
    return {
      label: 'Siap Dikonversi ke Intel SFI',
      barColor: '#10B981',
      textColor: 'text-emerald-700',
      bgColor: 'bg-emerald-50 border-emerald-200',
    };
  }
  if (score >= 55) {
    return {
      label: 'Cukup Siap — Disarankan Tinjau Rekomendasi Gap SFI',
      barColor: '#F59E0B',
      textColor: 'text-amber-700',
      bgColor: 'bg-amber-50 border-amber-200',
    };
  }
  return {
    label: 'Perlu Pengayaan Materi Sebelum Generate',
    barColor: '#F43F5E',
    textColor: 'text-rose-700',
    bgColor: 'bg-rose-50 border-rose-200',
  };
}

function StatusBadge({ status }: { status: AuditElementStatus }) {
  if (status === 'DITEMUKAN_DI_SUMBER') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
        <CheckCircle2 className="w-3 h-3" />
        DITEMUKAN_DI_SUMBER
      </span>
    );
  }
  if (status === 'DIREKONSTRUKSI_AGENT') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0068B5] bg-sky-50 border border-sky-200 px-2 py-0.5 rounded">
        <Sparkles className="w-3 h-3" />
        DIREKONSTRUKSI_AGENT
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
      <AlertTriangle className="w-3 h-3" />
      PERLU_DILENGKAPI
    </span>
  );
}

export function DocumentAuditTab({
  auditResult,
  isAuditing,
  auditStatusMessage,
  auditError,
  hasSourceText,
  isGenerating,
  editedAdditions,
  selectedGapIndexes,
  educatorNotes,
  onChangeEditedAddition,
  onToggleGapSelection,
  onChangeEducatorNotes,
  onRunAudit,
  onApplyCategories,
  onStartStep2Generate,
}: DocumentAuditTabProps) {
  const [showRawJson, setShowRawJson] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const handleCopyJson = async () => {
    if (!auditResult) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(auditResult, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted iframes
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
    a.download = `schema_step0_audit_${safeSlug || 'dokumen'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isAuditing) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 flex flex-col items-center justify-center text-center min-h-[380px]">
        <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center mb-4">
          <Loader2 className="w-6 h-6 text-[#0068B5] animate-spin" />
        </div>
        <h3 className="text-base font-bold text-slate-900">
          Fase A (Step 1) — Menganalisis &amp; Mengaudit Dokumen Standar Intel® SFI...
        </h3>
        <p className="text-xs text-slate-600 mt-1.5 max-w-md leading-relaxed">
          {auditStatusMessage ||
            'Mendeteksi judul, durasi, rentang usia, pilar topik SFI, kelengkapan struktur RPP, serta menyusun saran perbaikan siap edit.'}
        </p>
      </div>
    );
  }

  if (!auditResult) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 md:p-10">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0068B5] mb-3">
            <FileSearch className="w-4 h-4" />
            Fase A (Step 1) · Audit Dulu, Baru Generate (schema_step0_audit.json)
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Analisis &amp; Audit Dokumen Sebelum Generate Paket Modul
          </h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Jalankan Step 1 untuk mengekstrak struktur materi mentah, mengisi otomatis metadata di sidebar kiri (Judul Modul, Kelompok Usia, 1–3 Pilar Topik SFI, Sub-skill, Rumpun Mapel, Mapel Spesifik, Durasi), mengecek 6 unsur struktur isi, dan meninjau draf rekomendasi tambahan SFI sebelum menjalankan Step 2.
          </p>

          {auditError && (
            <div className="mt-4 px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{auditError}</span>
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                title: 'Auto-Fill Taksonomi SFI',
                desc: 'Mengisi otomatis metadata di sidebar kiri lengkap dengan alasan pemilihan usia, pilar topik, dan rumpun mapel.',
              },
              {
                title: 'Checklist 6 Unsur Struktur',
                desc: 'Status LENGKAP, PERLU DILENGKAPI, atau TIDAK DITEMUKAN untuk Judul, Sub-unit, Tujuan, Kegiatan, Teknologi & Rubrik.',
              },
              {
                title: 'Rekomendasi Editing + Catatan',
                desc: 'Saran perbaikan AI siap sunting plus kotak Catatan Tambahan Pendidik yang otomatis digabung saat Step 2.',
              },
            ].map((item) => (
              <div key={item.title} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <h4 className="text-xs font-bold text-slate-900">{item.title}</h4>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onRunAudit}
              disabled={!hasSourceText || isAuditing}
              className="px-4 py-2.5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors inline-flex items-center gap-2"
            >
              <ClipboardCheck className="w-4 h-4" />
              1. Analisis &amp; Audit Dokumen
            </button>
            {!hasSourceText && (
              <span className="text-xs text-slate-500">
                Tempel teks materi atau unggah PDF/DOCX di panel kiri terlebih dahulu.
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  const scoreMeta = getScoreMeta(auditResult.readiness_score);
  const rec = auditResult.category_recommendations;
  const ageHex = getAgeHex(rec.recommended_age_group);
  const selectedCount = selectedGapIndexes.length;

  return (
    <div className="space-y-5 pb-8">
      {auditError && (
        <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{auditError}</span>
        </div>
      )}

      {/* Top Readiness Summary Banner */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="h-1 bg-[#00A3E0]" />
        <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <div className="shrink-0 w-20 h-20 rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center">
              <span className="text-2xl font-extrabold font-mono tabular-nums text-[#004A86] leading-none">
                {auditResult.readiness_score}
              </span>
              <span className="text-[10px] font-mono text-slate-500 mt-1">/ 100</span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${scoreMeta.bgColor} ${scoreMeta.textColor}`}>
                  {scoreMeta.label}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-600 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-[#0068B5]" />
                  Durasi Terdeteksi: {auditResult.detected_duration_minutes} menit
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-1.5 leading-snug">
                {auditResult.detected_title}
              </h2>
              <p className="text-[11px] text-emerald-700 font-medium mt-1">
                Metadata di sidebar kiri telah diisi otomatis (Auto-Fill) dan tetap dapat Anda sunting manual.
              </p>
              <div className="mt-2 w-full max-w-md h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${auditResult.readiness_score}%`, backgroundColor: scoreMeta.barColor }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRunAudit}
              disabled={!hasSourceText || isAuditing}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Audit Ulang
            </button>
            <button
              type="button"
              onClick={() => onApplyCategories(auditResult)}
              className="px-3.5 py-2 rounded-lg border border-[#0068B5] text-[#0068B5] hover:bg-sky-50 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              Reset Auto-Fill Sidebar
            </button>
          </div>
        </div>
      </section>

      {/* Section 1: Category Recommendations */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0068B5]" />
              1. Kartu Rekomendasi Taksonomi Intel® SFI
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Alasan pemilihan Kelompok Usia, Pilar Topik SFI (Utama/Pendukung) beserta bukti analisis, serta Rumpun Mapel.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Age Group Recommendation */}
          <div className="rounded-lg border border-slate-200 p-4 bg-slate-50/40">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Kelompok Usia Rekomendasi
              </span>
              <span
                className="text-xs font-bold text-white px-2.5 py-0.5 rounded"
                style={{ backgroundColor: ageHex }}
              >
                {rec.recommended_age_group}
              </span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{rec.age_reasoning}</p>
          </div>

          {/* Subject Area Recommendation */}
          <div className="rounded-lg border border-slate-200 p-4 bg-slate-50/40">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Rumpun Mata Pelajaran
              </span>
              <span
                className="text-xs font-bold text-white px-2.5 py-0.5 rounded"
                style={{ backgroundColor: SFI_SUBJECT_BADGE_HEX }}
              >
                {rec.recommended_subject_area}
              </span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{rec.subject_area_reasoning}</p>
            {rec.detected_specific_subjects.length > 0 && (
              <div className="mt-2.5 pt-2.5 border-t border-slate-200 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 mr-1">Mapel Terdeteksi:</span>
                {rec.detected_specific_subjects.map((subj) => (
                  <span
                    key={subj}
                    className="text-[11px] font-medium text-slate-800 bg-white border border-slate-200 px-2 py-0.5 rounded"
                  >
                    {subj}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recommended Topic Pillars (1–3) */}
        <div>
          <div className="text-xs font-semibold text-slate-700 mb-2">
            Rekomendasi Pilar Topik SFI ({rec.recommended_topics.length} pilar)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {rec.recommended_topics.map((topic, idx) => {
              const meta = getTopicMeta(topic.topic_name);
              const isPrimary = topic.relevance_level === 'UTAMA (Primary Theme)';
              return (
                <div
                  key={`${topic.topic_name}-${idx}`}
                  className="rounded-lg border border-slate-200 overflow-hidden flex flex-col bg-white"
                >
                  <div
                    className="px-3.5 py-2.5 text-white flex items-center justify-between gap-2"
                    style={{ backgroundColor: meta.hex }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <SfiTopicIcon iconKey={meta.icon_key} className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-bold truncate">{topic.topic_name}</span>
                    </div>
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                    <div>
                      <div className="flex items-center justify-between gap-1.5 mb-1.5">
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            isPrimary
                              ? 'bg-[#004A86] text-white'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {topic.relevance_level}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-900">
                        Sub-skill: <span className="text-[#0068B5]">{topic.sub_skill}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">{topic.reasoning}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 2: Content Structure Audit Checklist */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-5 pb-3.5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-[#0068B5]" />
            2. Checklist Audit Struktur Isi Dokumen
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pengecekan kelengkapan Judul, Sub-judul/Sub-unit, Tujuan Pembelajaran, Rincian Aktivitas, Teknologi/Link Modul, dan Rubrik Penilaian.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                <th className="py-2.5 px-4 w-[240px]">Unsur Dokumen</th>
                <th className="py-2.5 px-4 w-[170px]">Status</th>
                <th className="py-2.5 px-4">Ringkasan Hasil Ekstraksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {auditResult.content_structure_audit.map((row, idx) => (
                <tr key={`${row.element_name}-${idx}`} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4 font-semibold text-slate-900 align-top">{row.element_name}</td>
                  <td className="py-3 px-4 align-top">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="py-3 px-4 text-slate-700 leading-relaxed align-top">
                    {row.extracted_summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: Editable SFI Gap Recommendations + Educator Additional Notes */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#0068B5]" />
              3. Panel Rekomendasi Editing &amp; Kelengkapan SFI ({selectedCount}/{auditResult.sfi_gap_recommendations.length} aktif)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Seluruh kotak yang dicentang dan disunting (beserta Catatan Tambahan Pendidik) otomatis digabungkan saat Anda menekan tombol <strong>2. Generate Paket Modul Intel SFI</strong>.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {auditResult.sfi_gap_recommendations.map((gap, idx) => {
            const isChecked = selectedGapIndexes.includes(idx);
            return (
              <div
                key={`${gap.category}-${idx}`}
                className={`rounded-lg border p-4 transition-colors ${
                  isChecked ? 'border-[#0068B5]/40 bg-sky-50/25' : 'border-slate-200 bg-slate-50/50 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onToggleGapSelection(idx)}
                      className="mt-1 rounded border-slate-300 text-[#0068B5] focus:ring-[#0068B5]"
                    />
                    <div className="min-w-0">
                      <span className="inline-block text-[11px] font-bold text-[#004A86] bg-sky-100/80 px-2 py-0.5 rounded">
                        {gap.category}
                      </span>
                      <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">
                        <span className="font-semibold text-slate-900">Kekurangan terdeteksi:</span>{' '}
                        {gap.missing_or_weak_info}
                      </p>
                    </div>
                  </label>
                </div>

                <div className="mt-3 pl-6">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Saran Perbaikan AI (Editable — Tautan Tools, Langkah Teknis, Percabangan / Troubleshooting)
                  </label>
                  <textarea
                    rows={3}
                    value={editedAdditions[idx] ?? gap.suggested_addition}
                    onChange={(e) => onChangeEditedAddition(idx, e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-[#0068B5] focus:outline-none focus:ring-2 focus:ring-[#0068B5]/15 resize-y"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Catatan Tambahan Pendidik */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
          <label
            htmlFor="sfi-educator-notes"
            className="flex items-center gap-1.5 text-xs font-bold text-slate-900 mb-1.5"
          >
            <MessageSquarePlus className="w-4 h-4 text-[#0068B5]" />
            Catatan Tambahan Pendidik (Opsional)
          </label>
          <p className="text-[11px] text-slate-500 mb-2">
            Tambahkan konteks kelas lokal, ketersediaan perangkat/internet, tautan khusus sekolah, atau instruksi pedagogis tambahan yang ingin disertakan pada Fase B (Step 2).
          </p>
          <textarea
            id="sfi-educator-notes"
            rows={3}
            value={educatorNotes}
            onChange={(e) => onChangeEducatorNotes(e.target.value)}
            placeholder="Contoh: Sekolah tidak memiliki koneksi internet stabil di laboratorium, pastikan Opsi 1 Unplugged benar-benar bisa dijalankan tanpa laptop dan tambahkan dataset lokal pasar tradisional Indonesia..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#0068B5] focus:outline-none focus:ring-2 focus:ring-[#0068B5]/15 resize-y"
          />
        </div>

        {/* Step 2 CTA Footer */}
        <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600">
            Siap melanjutkan ke Fase B? {selectedCount} rekomendasi perbaikan
            {educatorNotes.trim() ? ' + catatan pendidik' : ''} akan otomatis digabungkan dengan dokumen asli dan metadata sidebar.
          </div>

          <button
            type="button"
            onClick={onStartStep2Generate}
            disabled={isGenerating}
            className="px-4 py-2.5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] disabled:bg-slate-300 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Memproses Fase B (Step 2)...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                2. Generate Paket Modul Intel SFI
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </section>

      {/* Collapsible Structured Audit JSON Viewer */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 flex items-center justify-between gap-2 bg-slate-50/70">
          <button
            type="button"
            onClick={() => setShowRawJson((v) => !v)}
            className="text-xs font-semibold text-slate-700 hover:text-[#0068B5] inline-flex items-center gap-2"
          >
            <Code2 className="w-4 h-4 text-[#0068B5]" />
            {showRawJson ? 'Sembunyikan JSON Hasil Audit' : 'Lihat JSON Terstruktur (schema_step0_audit.json)'}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyJson}
              className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 inline-flex items-center gap-1"
            >
              {copiedJson ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              {copiedJson ? 'Tersalin' : 'Salin JSON'}
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 inline-flex items-center gap-1"
            >
              <Download className="w-3 h-3" />
              Unduh JSON
            </button>
          </div>
        </div>
        {showRawJson && (
          <pre className="p-4 bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-[380px] leading-relaxed">
            {JSON.stringify(auditResult, null, 2)}
          </pre>
        )}
      </section>
    </div>
  );
}
