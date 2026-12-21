import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Layers,
  Loader2,
  MessageSquarePlus,
  Plus,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  getTopicMeta,
  SFI_AGE_GROUPS,
  SFI_SUBJECT_AREAS,
  SFI_SUBJECT_BADGE_HEX,
  SFI_TOPICS,
  SOURCE_TYPE_LABELS,
  type AgeGroup,
  type GeneratorInputConfig,
  type SfiDocumentAuditResult,
  type SubjectArea,
  type TopicName,
} from '../types/sfi';
import { SfiTopicIcon } from './SfiIcons';
import type { PipelineProgress } from './SidebarInput';

interface ConfigureGeneratePageProps {
  config: GeneratorInputConfig;
  onChangeConfig: (next: GeneratorInputConfig) => void;
  auditResult: SfiDocumentAuditResult | null;
  editedAdditions: string[];
  selectedGapIndexes: number[];
  educatorNotes: string;
  onChangeEditedAddition: (index: number, value: string) => void;
  onToggleGapSelection: (index: number) => void;
  onChangeEducatorNotes: (value: string) => void;
  onBackToAudit: () => void;
  onGenerate: (options?: { educatorGuideOnly?: boolean }) => void;
  progress: PipelineProgress;
}

export function ConfigureGeneratePage({
  config,
  onChangeConfig,
  auditResult,
  editedAdditions,
  selectedGapIndexes,
  educatorNotes,
  onChangeEditedAddition,
  onToggleGapSelection,
  onChangeEducatorNotes,
  onBackToAudit,
  onGenerate,
  progress,
}: ConfigureGeneratePageProps) {
  const [subjectTagInput, setSubjectTagInput] = useState('');
  const [showCurriculumPanel, setShowCurriculumPanel] = useState(false);
  const [educatorGuideOnly, setEducatorGuideOnly] = useState(
    () => auditResult?.input_source_analysis?.detected_source_type === 'WORKSHEET_SISWA_LKPD'
  );

  const introMin = Math.round(config.totalDurationMinutes * 0.2);
  const concMin = Math.round(config.totalDurationMinutes * 0.1);
  const devMin = Math.max(10, config.totalDurationMinutes - introMin - concMin);

  const rec = auditResult?.category_recommendations;
  const gaps = auditResult?.sfi_gap_recommendations ?? [];
  const selectedGapCount = selectedGapIndexes.length;

  const subjectTags = config.specificSubjects
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const handleAddSubjectTag = () => {
    const clean = subjectTagInput.trim();
    if (!clean) return;
    if (subjectTags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setSubjectTagInput('');
      return;
    }
    onChangeConfig({
      ...config,
      specificSubjects: [...subjectTags, clean].join(', '),
    });
    setSubjectTagInput('');
  };

  const handleRemoveSubjectTag = (tagToRemove: string) => {
    const next = subjectTags.filter((t) => t !== tagToRemove);
    onChangeConfig({
      ...config,
      specificSubjects: next.join(', '),
    });
  };

  const toggleTopic = (topicName: TopicName) => {
    const exists = config.topics.find((t) => t.topic_name === topicName);
    if (exists) {
      if (config.topics.length <= 1) return;
      onChangeConfig({
        ...config,
        topics: config.topics.filter((t) => t.topic_name !== topicName),
      });
      return;
    }
    if (config.topics.length >= 3) return;
    const meta = SFI_TOPICS.find((t) => t.name === topicName)!;
    const auditRecommendedSubSkill = rec?.recommended_topics.find(
      (t) => t.topic_name === topicName
    )?.sub_skill;
    onChangeConfig({
      ...config,
      topics: [
        ...config.topics,
        {
          topic_name: topicName,
          sub_skill: auditRecommendedSubSkill || meta.defaultSubSkill,
        },
      ],
    });
  };

  const updateSubSkill = (topicName: TopicName, subSkill: string) => {
    onChangeConfig({
      ...config,
      topics: config.topics.map((t) =>
        t.topic_name === topicName ? { ...t, sub_skill: subSkill } : t
      ),
    });
  };

  const canGenerate =
    !progress.active &&
    config.rawText.trim().length > 0 &&
    config.topics.length >= 1;

  return (
    <div className="max-w-[1280px] mx-auto w-full px-5 py-6 space-y-5">
      {/* Top Back Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToAudit}
          disabled={progress.active}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-[#0068B5] disabled:opacity-50 transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Audit Dokumen
        </button>

        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
          <span>Langkah 2 dari 3</span>
          <span aria-hidden="true">·</span>
          <span>
            {auditResult
              ? `Auto-fill aktif dari Audit (Skor ${auditResult.readiness_score}/100)`
              : 'Mode konfigurasi manual'}
          </span>
        </div>
      </div>

      {/* Heading */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Konfigurasi Rekomendasi Taksonomi &amp; Pelengkap Materi SFI
        </h1>
        <p className="text-sm text-slate-600">
          Tinjau rekomendasi kategori Intel® SFI di kolom kiri, lengkapi kekurangan materi di kolom kanan, lalu eksekusi pembuatan 4 artefak modul secara berantai.
        </p>
      </div>

      {/* Ringkasan Konteks Rekonstruksi Agent AI (Diteruskan dari Halaman 1) */}
      {auditResult?.input_source_analysis && (
        <section className="bg-[#F0F7FC] border border-[#00A3E0]/45 rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0068B5] text-white flex items-center justify-center shrink-0 mt-0.5">
              <Bot className="w-4 h-4" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-[#004A86]">
                  Konteks Agent AI Aktif — Terdeteksi:{' '}
                  {SOURCE_TYPE_LABELS[auditResult.input_source_analysis.detected_source_type] ??
                    auditResult.input_source_analysis.detected_source_type}
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-slate-600 font-mono tabular-nums">
                  {auditResult.content_structure_audit.filter((x) => x.status === 'DIREKONSTRUKSI_AGENT').length}{' '}
                  unsur direkonstruksi otomatis oleh Agent AI
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {auditResult.input_source_analysis.agent_strategy_summary}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* GRID 2 KOLOM: Kiri 45% (Taksonomi SFI) / Kanan 55% (Pelengkap Materi & Generate) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,45%)_minmax(0,55%)] gap-6 items-start">
        {/* ================= KOLOM KIRI (45%): KONFIGURASI TAKSONOMI SFI ================= */}
        <div className="space-y-5">
          {/* 1. Judul Modul & Total Durasi + Alokasi Waktu 20/70/10 */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              Identitas Modul &amp; Alokasi Waktu Baku SFI
            </h2>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="cfg-module-title"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Judul Modul
                </label>
                <input
                  id="cfg-module-title"
                  type="text"
                  value={config.moduleTitle ?? ''}
                  onChange={(e) => onChangeConfig({ ...config, moduleTitle: e.target.value })}
                  placeholder="Contoh: Sistem Deteksi Kualitas Udara Berbasis AI"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#0068B5] focus:outline-none focus:ring-2 focus:ring-[#0068B5]/15"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="cfg-duration"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Total Durasi Pembelajaran (menit)
                  </label>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    30 – 360 menit
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    id="cfg-duration"
                    type="number"
                    min={30}
                    max={360}
                    step={5}
                    value={config.totalDurationMinutes}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        totalDurationMinutes: Math.max(
                          30,
                          Math.min(360, Number(e.target.value) || 60)
                        ),
                      })
                    }
                    className="w-28 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums font-semibold text-slate-900 focus:border-[#0068B5] focus:outline-none"
                  />
                  <input
                    type="range"
                    min={30}
                    max={300}
                    step={10}
                    value={Math.min(300, config.totalDurationMinutes)}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        totalDurationMinutes: Number(e.target.value),
                      })
                    }
                    aria-label="Atur durasi menit"
                    className="flex-1 accent-[#0068B5]"
                  />
                </div>
              </div>

              {/* Visualisasi Pembagian Waktu Otomatis (20% Pendahuluan, 70% Pengembangan, 10% Kesimpulan) */}
              <div className="pt-2 space-y-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Clock className="w-3.5 h-3.5 text-[#0068B5]" />
                    Pembagian Waktu Otomatis Intel SFI
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {config.totalDurationMinutes} menit
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-200">
                  <div
                    style={{ width: '20%', backgroundColor: '#00A3E0' }}
                    title={`Pendahuluan 20% (${introMin} menit)`}
                  />
                  <div
                    style={{ width: '70%', backgroundColor: '#0068B5' }}
                    title={`Pengembangan 70% (${devMin} menit)`}
                  />
                  <div
                    style={{ width: '10%', backgroundColor: '#004A86' }}
                    title={`Kesimpulan 10% (${concMin} menit)`}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums text-slate-600">
                  <div>
                    <span className="font-sans font-semibold text-[#00A3E0]">20% Pendahuluan</span>
                    <div>{introMin} menit</div>
                  </div>
                  <div className="text-center">
                    <span className="font-sans font-semibold text-[#0068B5]">70% Pengembangan</span>
                    <div>{devMin} menit</div>
                  </div>
                  <div className="text-right">
                    <span className="font-sans font-semibold text-[#004A86]">10% Kesimpulan</span>
                    <div>{concMin} menit</div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Kartu Rekomendasi Kelompok Usia */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Rekomendasi Kelompok Usia
              </h2>
              {rec && (
                <span className="text-xs text-slate-500">
                  Rekomendasi AI: <strong className="text-[#0068B5]">{rec.recommended_age_group}</strong>
                </span>
              )}
            </div>

            {rec?.age_reasoning && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700 leading-relaxed flex items-start gap-2">
                <Info className="w-4 h-4 text-[#0068B5] shrink-0 mt-0.5" />
                <span>{rec.age_reasoning}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2">
              {SFI_AGE_GROUPS.map((age) => {
                const isSelected = config.ageGroup === age.value;
                const isAiPick = rec?.recommended_age_group === age.value;
                return (
                  <button
                    key={age.value}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, ageGroup: age.value as AgeGroup })}
                    className={`w-full text-left rounded-lg border p-3 transition-colors ${
                      isSelected
                        ? 'border-[#0068B5] bg-sky-50/40'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0"
                          style={{ borderColor: age.hex }}
                        >
                          {isSelected && (
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: age.hex }}
                            />
                          )}
                        </span>
                        <span
                          className="px-2.5 py-0.5 text-xs font-semibold text-white rounded"
                          style={{ backgroundColor: age.hex }}
                        >
                          {age.value}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">{age.hex}</span>
                      </div>
                      {isAiPick && (
                        <span className="text-[11px] font-semibold text-[#0068B5]">
                          Rekomendasi Audit
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1.5 pl-6 leading-relaxed">
                      {age.pedagogyNote}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Kartu Rekomendasi Pilar Topik SFI (Maks 3) + Sub-skill */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Rekomendasi Pilar Topik SFI (Pilih 1–3)
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {config.topics.length}/3 dipilih
              </span>
            </div>

            {/* Ringkasan Alasan Rekomendasi AI dari Audit */}
            {rec && rec.recommended_topics.length > 0 && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-slate-800">
                  Analisis Rekomendasi Pilar dari Dokumen:
                </div>
                {rec.recommended_topics.map((rt, idx) => {
                  const meta = getTopicMeta(rt.topic_name);
                  return (
                    <div
                      key={`${rt.topic_name}-${idx}`}
                      className="text-xs text-slate-700 leading-relaxed pt-2 first:pt-0 border-t first:border-t-0 border-slate-200/80"
                    >
                      <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: meta.hex }}
                        />
                        <span>{rt.topic_name}</span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="text-[#0068B5]">{rt.sub_skill}</span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="text-[11px] font-medium text-slate-500">
                          {rt.relevance_level}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1">{rt.reasoning}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Kontrol Multi-select Pilar Topik + Input Sub-skill */}
            <div className="space-y-2">
              {SFI_TOPICS.map((topic) => {
                const selected = config.topics.find((t) => t.topic_name === topic.name);
                const isDisabled = !selected && config.topics.length >= 3;
                const recInfo = rec?.recommended_topics.find((r) => r.topic_name === topic.name);
                return (
                  <div
                    key={topic.name}
                    className={`rounded-lg border transition-colors ${
                      selected
                        ? 'border-slate-300 bg-slate-50/70'
                        : isDisabled
                        ? 'border-slate-100 bg-slate-50/40 opacity-55'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isDisabled}
                      onClick={() => toggleTopic(topic.name)}
                      className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-7 h-7 rounded flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: topic.hex }}
                        >
                          <SfiTopicIcon iconKey={topic.icon_key} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {topic.name}
                          </div>
                          {recInfo && (
                            <div className="text-[11px] text-[#0068B5] truncate">
                              {recInfo.relevance_level}
                            </div>
                          )}
                        </div>
                      </div>
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-[#0068B5] border-[#0068B5] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                      </span>
                    </button>

                    {selected && (
                      <div className="px-3 pb-3 pt-0.5">
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Sub-skill untuk {topic.name}
                        </label>
                        <input
                          type="text"
                          value={selected.sub_skill}
                          onChange={(e) => updateSubSkill(topic.name, e.target.value)}
                          placeholder="Contoh: Algoritma, Pemecahan Masalah, Analisis Data"
                          className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0068B5] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. Kartu Rekomendasi Rumpun Mapel & Tag Input Mata Pelajaran Spesifik */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              Rumpun Mata Pelajaran &amp; Mapel Spesifik
            </h2>

            {rec?.subject_area_reasoning && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700 leading-relaxed flex items-start gap-2">
                <Info className="w-4 h-4 text-[#00B5F1] shrink-0 mt-0.5" />
                <span>{rec.subject_area_reasoning}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="cfg-subject-area"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Rumpun Mata Pelajaran (#00B5F1)
              </label>
              <div className="relative">
                <select
                  id="cfg-subject-area"
                  value={config.subjectArea}
                  onChange={(e) =>
                    onChangeConfig({ ...config, subjectArea: e.target.value as SubjectArea })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-xs font-medium text-slate-900 focus:border-[#0068B5] focus:outline-none"
                >
                  {SFI_SUBJECT_AREAS.map((area) => (
                    <option key={area.value} value={area.value}>
                      {area.value}
                    </option>
                  ))}
                </select>
                <span
                  className="w-3.5 h-3.5 rounded-xs absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ backgroundColor: SFI_SUBJECT_BADGE_HEX }}
                />
              </div>
            </div>

            {/* Tag Input Mata Pelajaran Spesifik */}
            <div className="space-y-2">
              <label
                htmlFor="cfg-subject-tag-input"
                className="block text-xs font-semibold text-slate-700"
              >
                Mata Pelajaran Spesifik
              </label>
              <div className="flex flex-wrap items-center gap-2 min-h-[34px]">
                {subjectTags.length === 0 ? (
                  <span className="text-xs text-slate-400">Belum ada mata pelajaran spesifik.</span>
                ) : (
                  subjectTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-300 bg-slate-50 text-xs font-medium text-slate-800"
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSubjectTag(tag)}
                        className="text-slate-400 hover:text-rose-600"
                        aria-label={`Hapus ${tag}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="cfg-subject-tag-input"
                  type="text"
                  value={subjectTagInput}
                  onChange={(e) => setSubjectTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubjectTag();
                    }
                  }}
                  placeholder="Tambah mapel (misal: Biologi, Informatika) lalu tekan Enter..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0068B5] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddSubjectTag}
                  className="px-3 py-2 rounded-lg border border-slate-300 hover:border-[#0068B5] hover:text-[#0068B5] bg-white text-xs font-semibold text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* ================= KOLOM KANAN (55%): PELENGKAP MATERI & EKSEKUSI GENERATE ================= */}
        <div className="space-y-5">
          {/* 1. Daftar Kartu Rekomendasi Pelengkap (sfi_gap_recommendations) */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-[#0068B5]" />
                  Rekomendasi Pelengkap Materi (Hasil Audit SFI)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Setiap kartu berisi saran otomatis AI untuk melengkapi kekurangan dokumen. Centang dan sunting langsung sesuai kebutuhan kelas Anda.
                </p>
              </div>
              {gaps.length > 0 && (
                <span className="text-xs font-mono tabular-nums font-semibold text-[#0068B5]">
                  {selectedGapCount}/{gaps.length} aktif
                </span>
              )}
            </div>

            {gaps.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center space-y-2.5">
                <p className="text-xs text-slate-600">
                  Belum ada daftar kekurangan dari audit dokumen. Jalankan Audit di Halaman 1 untuk mendeteksi kekurangan otomatis, atau tulis instruksi tambahan di kotak di bawah.
                </p>
                <button
                  type="button"
                  onClick={onBackToAudit}
                  className="px-3.5 py-2 rounded-lg border border-[#0068B5] text-[#0068B5] hover:bg-sky-50 text-xs font-semibold transition-colors"
                >
                  Kembali ke Halaman 1 untuk Audit Dokumen
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {gaps.map((gap, idx) => {
                  const isChecked = selectedGapIndexes.includes(idx);
                  return (
                    <div
                      key={`${gap.category}-${idx}`}
                      className={`rounded-lg border p-4 transition-colors ${
                        isChecked
                          ? 'border-[#0068B5]/45 bg-sky-50/20'
                          : 'border-slate-200 bg-slate-50/50 opacity-75'
                      }`}
                    >
                      <label className="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => onToggleGapSelection(idx)}
                          className="mt-0.5 rounded border-slate-300 text-[#0068B5] focus:ring-[#0068B5]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#004A86]">
                            {gap.category}
                          </div>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            <span className="font-semibold text-slate-800">Temuan Audit:</span>{' '}
                            {gap.missing_or_weak_info}
                          </p>
                        </div>
                      </label>

                      <div className="mt-3 pl-7">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Saran Pelengkap AI (Dapat Disunting Langsung)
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
            )}
          </section>

          {/* 2. Kotak Instruksi / Materi Tambahan Manual dari Pendidik */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
            <label
              htmlFor="cfg-educator-notes"
              className="flex items-center gap-2 text-sm font-bold text-slate-900"
            >
              <MessageSquarePlus className="w-4 h-4 text-[#0068B5]" />
              Instruksi / Materi Tambahan Manual dari Pendidik
            </label>
            <p className="text-xs text-slate-500 leading-relaxed">
              Tambahkan tautan modul khusus sekolah, kondisi perangkat/internet kelas, contoh studi kasus lokal, atau arahan pedagogis ekstra yang ingin digabungkan ke dalam paket modul.
            </p>
            <textarea
              id="cfg-educator-notes"
              rows={4}
              value={educatorNotes}
              onChange={(e) => onChangeEducatorNotes(e.target.value)}
              placeholder="Contoh: Pastikan aktivitas Opsi 1 (Unplugged) dapat dijalankan tanpa internet, sertakan tautan dataset Kaggle/CSV lokal, dan tambahkan pertanyaan refleksi etika AI untuk siswa..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#0068B5] focus:outline-none focus:ring-2 focus:ring-[#0068B5]/15 resize-y"
            />
          </section>

          {/* Opsional: Penyelarasan Kurikulum Indonesia (Tidak memblokir proses) */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Penyelarasan Kurikulum Indonesia (Opsional)
                </h2>
                <p className="text-xs text-slate-500">
                  Isi jika ingin menautkan kode/elemen Capaian Pembelajaran (CP) resmi. Tidak wajib dan tidak mengarang referensi CP.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCurriculumPanel((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0068B5] shrink-0"
              >
                {showCurriculumPanel ? 'Tutup' : 'Isi Referensi CP'}
              </button>
            </div>
            {showCurriculumPanel && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <input
                  type="text"
                  value={config.curriculumAlignment?.curriculum_name ?? ''}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      curriculumAlignment: {
                        ...config.curriculumAlignment,
                        curriculum_name: e.target.value,
                      },
                    })
                  }
                  placeholder="Nama Kurikulum (mis. Kurikulum Merdeka 2024)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0068B5] focus:outline-none"
                />
                <input
                  type="text"
                  value={config.curriculumAlignment?.cp_code ?? ''}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      curriculumAlignment: {
                        ...config.curriculumAlignment,
                        cp_code: e.target.value,
                      },
                    })
                  }
                  placeholder="Kode CP (opsional)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0068B5] focus:outline-none"
                />
                <input
                  type="text"
                  value={config.curriculumAlignment?.phase ?? ''}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      curriculumAlignment: {
                        ...config.curriculumAlignment,
                        phase: e.target.value,
                      },
                    })
                  }
                  placeholder="Fase (mis. Fase D)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0068B5] focus:outline-none"
                />
                <input
                  type="text"
                  value={config.curriculumAlignment?.grade ?? ''}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      curriculumAlignment: {
                        ...config.curriculumAlignment,
                        grade: e.target.value,
                      },
                    })
                  }
                  placeholder="Kelas (mis. Kelas 7)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0068B5] focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={config.curriculumAlignment?.cp_description ?? ''}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      curriculumAlignment: {
                        ...config.curriculumAlignment,
                        cp_description: e.target.value,
                      },
                    })
                  }
                  placeholder="Deskripsi CP atau Elemen CP resmi dari dokumen sekolah/Kemendikbud..."
                  className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0068B5] focus:outline-none"
                />
              </div>
            )}
          </section>

          {/* 3. Panel Eksekusi Generate (Hemat AI / 3 Tahap Berantai) */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0068B5]" />
                Panel Eksekusi Generate (Optimasi Kuota Gratis AI)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={progress.active}
                  onClick={() => setEducatorGuideOnly(true)}
                  className={`text-left p-3 rounded-lg border text-xs transition-colors ${
                    educatorGuideOnly
                      ? 'border-[#0068B5] bg-sky-50/70 text-[#004A86]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-bold">Panduan Pendidik Saja (1 Panggilan AI)</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Rekomendasi hemat kuota &amp; konversi LKPD. Teacher Deck &amp; LKPD dapat dibuat on-demand di Workspace.
                  </div>
                </button>
                <button
                  type="button"
                  disabled={progress.active}
                  onClick={() => setEducatorGuideOnly(false)}
                  className={`text-left p-3 rounded-lg border text-xs transition-colors ${
                    !educatorGuideOnly
                      ? 'border-[#0068B5] bg-sky-50/70 text-[#004A86]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-bold">Paket Lengkap 3 Tahap (3 Panggilan AI)</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Menyusun Panduan Pendidik A4, Teacher Deck 16:9, LKPD Adaptif, dan Working Files sekaligus.
                  </div>
                </button>
              </div>
            </div>

            {/* Real-Time Stage Progress Tracker */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
              {[
                {
                  id: 1,
                  title: 'Tahap 1: Panduan Pendidik A4',
                  desc: 'Metadata SFI, Sampul, Ringkasan Pelajaran, Persiapan Sesi, Panduan Kegiatan, Tips Pemecahan Masalah & Rubrik Penilaian',
                },
                {
                  id: 2,
                  title: 'Tahap 2: Teacher Deck 16:9',
                  desc: 'Slide presentasi 16:9 tersinkron 100% dengan nomor slide, Speaker Notes & Callout Pola pikir / Keahlian',
                },
                {
                  id: 3,
                  title: 'Tahap 3: Student Worksheet & Working Files',
                  desc: `LKPD adaptif (${config.ageGroup}) beserta kode sumber, dataset CSV, dan panduan praktik lengkap`,
                },
              ].map((st) => {
                const done = progress.completedStages.includes(st.id);
                const running = progress.active && progress.currentStage === st.id;
                return (
                  <div
                    key={st.id}
                    className={`flex items-start justify-between gap-3 py-2 px-3 rounded-lg transition-colors ${
                      running ? 'bg-sky-50 border border-sky-200' : 'bg-white border border-slate-200/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-semibold ${
                          running
                            ? 'text-[#0068B5]'
                            : done
                            ? 'text-slate-900'
                            : 'text-slate-600'
                        }`}
                      >
                        {st.title}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {st.desc}
                      </div>
                    </div>
                    <div className="shrink-0 mt-0.5">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : running ? (
                        <Loader2 className="w-4 h-4 text-[#0068B5] animate-spin" />
                      ) : (
                        <span className="text-[11px] font-mono text-slate-400">Siap</span>
                      )}
                    </div>
                  </div>
                );
              })}

              {progress.statusMessage && !progress.error && (
                <div className="pt-2 text-xs text-[#004A86] font-medium">
                  {progress.statusMessage}
                </div>
              )}

              {progress.error && (
                <div className="mt-2 px-3 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{progress.error}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onGenerate({ educatorGuideOnly })}
              disabled={!canGenerate}
              className="w-full py-3.5 px-5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {progress.active ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Menyusun Paket Modul — Tahap {progress.currentStage} dari {educatorGuideOnly ? 1 : 3}...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  {educatorGuideOnly
                    ? 'Generate Panduan Pendidik A4 (Tahap 1)'
                    : 'Generate Paket Modul Intel SFI (4 Artefak Lengkap)'}
                </>
              )}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
