import React, { useRef, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Clock,
  FileText,
  Layers,
  Loader2,
  Sparkles,
  Upload,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  SFI_AGE_GROUPS,
  SFI_SUBJECT_AREAS,
  SFI_TOPICS,
  type AgeGroup,
  type GeneratorInputConfig,
  type SubjectArea,
  type TopicName,
} from '../types/sfi';
import { RAW_MATERIAL_PRESETS } from '../data/sampleModules';
import { SfiTopicIcon } from './SfiIcons';
import {
  extractTextFromPdfClient,
  MAX_EXTRACTED_TEXT_CHARS,
} from '../services/pdfClientParser';
import { fetchJsonSafe } from '../services/httpClient';

export interface PipelineProgress {
  active: boolean;
  currentStage: 0 | 1 | 2 | 3;
  completedStages: number[];
  statusMessage: string;
  error?: string;
}

interface SidebarInputProps {
  config: GeneratorInputConfig;
  onChange: (next: GeneratorInputConfig) => void;
  onGenerate: () => void;
  onAudit: () => void;
  isAuditing: boolean;
  auditScore?: number | null;
  progress: PipelineProgress;
}

export function SidebarInput({
  config,
  onChange,
  onGenerate,
  onAudit,
  isAuditing,
  auditScore,
  progress,
}: SidebarInputProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [parseStatus, setParseStatus] = useState<string | null>(null);
  const [parseNotice, setParseNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const introMin = Math.round(config.totalDurationMinutes * 0.2);
  const concMin = Math.round(config.totalDurationMinutes * 0.1);
  const devMin = Math.max(10, config.totalDurationMinutes - introMin - concMin);

  const selectedAgeMeta = SFI_AGE_GROUPS.find((a) => a.value === config.ageGroup) ?? SFI_AGE_GROUPS[0];

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setParseNotice(null);
    setParseStatus(null);

    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
    const isPdf = ext === '.pdf' || file.type === 'application/pdf';
    const isPlainText = ['.txt', '.md', '.csv', '.json'].includes(ext);
    const isDocx = ext === '.docx';

    if (!isPdf && !isPlainText && !isDocx) {
      setUploadError('Format berkas tidak didukung. Gunakan PDF, DOCX, TXT, MD, CSV, atau JSON.');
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
        setParseStatus('Membaca berkas PDF di browser...');
        const result = await extractTextFromPdfClient(file, (curr, total) => {
          setParseStatus(`Mengekstrak teks PDF di browser (halaman ${curr}/${total})...`);
        });

        onChange({
          ...config,
          uploadedFileName: file.name,
          pdfBase64: undefined,
          pdfMimeType: undefined,
          rawText: result.text,
        });

        if (result.truncated) {
          setParseNotice(
            `Berhasil mengekstrak ${result.pageCount} halaman PDF di browser. Teks dipotong otomatis ke ${MAX_EXTRACTED_TEXT_CHARS.toLocaleString('id-ID')} karakter (dari ${result.originalLength.toLocaleString('id-ID')} karakter) agar proses AI cepat dan stabil.`
          );
        } else {
          setParseNotice(
            `Berhasil mengekstrak ${result.pageCount} halaman PDF (${result.text.length.toLocaleString('id-ID')} karakter) langsung di browser.`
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
        onChange({
          ...config,
          uploadedFileName: file.name,
          pdfBase64: undefined,
          pdfMimeType: undefined,
          rawText: sliced,
        });
        if (truncated) {
          setParseNotice(
            `Teks dipotong otomatis ke ${MAX_EXTRACTED_TEXT_CHARS.toLocaleString('id-ID')} karakter (dari ${raw.length.toLocaleString('id-ID')} karakter).`
          );
        }
        return;
      }

      // DOCX extraction via server with safe JSON parsing
      setParseStatus('Mengekstrak teks dokumen DOCX...');
      const formData = new FormData();
      formData.append('file', file);
      const data = await fetchJsonSafe<{ filename: string; extractedText?: string; truncated?: boolean }>(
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
      onChange({
        ...config,
        uploadedFileName: data.filename || file.name,
        pdfBase64: undefined,
        pdfMimeType: undefined,
        rawText: sliced,
      });
      if (truncated) {
        setParseNotice(
          `Teks DOCX dipotong otomatis ke ${MAX_EXTRACTED_TEXT_CHARS.toLocaleString('id-ID')} karakter agar proses AI stabil.`
        );
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal membaca berkas unggahan.');
    } finally {
      setIsParsingFile(false);
      setParseStatus(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleTopic = (topicName: TopicName) => {
    const exists = config.topics.find((t) => t.topic_name === topicName);
    if (exists) {
      if (config.topics.length <= 1) return; // Require at least 1 topic
      onChange({
        ...config,
        topics: config.topics.filter((t) => t.topic_name !== topicName),
      });
      return;
    }
    if (config.topics.length >= 3) return; // Max 3 topics
    const meta = SFI_TOPICS.find((t) => t.name === topicName)!;
    onChange({
      ...config,
      topics: [...config.topics, { topic_name: topicName, sub_skill: meta.defaultSubSkill }],
    });
  };

  const updateSubSkill = (topicName: TopicName, subSkill: string) => {
    onChange({
      ...config,
      topics: config.topics.map((t) =>
        t.topic_name === topicName ? { ...t, sub_skill: subSkill } : t
      ),
    });
  };

  const applyPreset = (presetId: string) => {
    const found = RAW_MATERIAL_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setUploadError(null);
    setParseNotice(null);
    onChange({
      ...found.config,
      uploadedFileName: undefined,
      pdfBase64: undefined,
      pdfMimeType: undefined,
    });
  };

  const clearUploadedFile = () => {
    setParseNotice(null);
    onChange({
      ...config,
      uploadedFileName: undefined,
      pdfBase64: undefined,
      pdfMimeType: undefined,
    });
  };

  const canGenerate =
    !progress.active &&
    !isParsingFile &&
    config.rawText.trim().length > 0 &&
    config.topics.length >= 1;

  return (
    <aside className="no-print w-full lg:w-[360px] xl:w-[380px] shrink-0 bg-white border-r border-slate-200 flex flex-col lg:h-[calc(100vh-57px)] lg:sticky lg:top-[57px]">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Konfigurasi Modul SFI</h2>
          <p className="text-xs text-slate-500 mt-0.5">Input materi mentah &amp; parameter baku</p>
        </div>
        <span className="text-[11px] font-mono text-slate-500 tabular-nums">Schema V2.0</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Quick Sample Presets */}
        <section>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            Contoh Materi Cepat
          </label>
          <div className="grid grid-cols-1 gap-1.5">
            {RAW_MATERIAL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className="text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-[#0068B5] hover:bg-sky-50/40 transition-colors flex items-center justify-between gap-2"
              >
                <span className="text-xs font-medium text-slate-800 truncate">{preset.label}</span>
                <span className="text-[11px] font-mono text-slate-500 shrink-0">{preset.badge}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Source Material Upload + Paste */}
        <section>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Sumber Materi Mentah
            </label>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isParsingFile}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0068B5] hover:text-[#004A86] transition-colors whitespace-nowrap"
            >
              {isParsingFile ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              Unggah PDF / DOCX / TXT / MD
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,.docx,.csv,.json"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
          </div>

          {parseStatus && (
            <div className="mb-2 px-3 py-2 rounded-lg bg-sky-50 border border-sky-200 text-xs text-[#004A86] flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>{parseStatus}</span>
            </div>
          )}

          {config.uploadedFileName && (
            <div className="mb-2 px-3 py-2 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-[#0068B5] shrink-0" />
                <span className="text-xs font-medium text-slate-800 truncate">
                  {config.uploadedFileName} (Teks Diekstrak di Browser)
                </span>
              </div>
              <button
                type="button"
                onClick={clearUploadedFile}
                className="p-1 text-slate-500 hover:text-slate-900 rounded"
                aria-label="Hapus berkas"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {parseNotice && (
            <div className="mb-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 leading-relaxed">
              {parseNotice}
            </div>
          )}

          {uploadError && (
            <div className="mb-2 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
          )}

          <textarea
            rows={5}
            value={config.rawText}
            onChange={(e) => onChange({ ...config, rawText: e.target.value })}
            placeholder="Tempel RPP, silabus, artikel, jurnal, atau unggah PDF/DOCX untuk ekstraksi otomatis..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#0068B5] focus:outline-none focus:ring-2 focus:ring-[#0068B5]/15 resize-y"
          />
          <div className="mt-1 flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500">
            <span>
              {config.rawText.length > MAX_EXTRACTED_TEXT_CHARS
                ? 'Akan dikirim maksimal 25.000 karakter pertama'
                : 'Ekstraksi PDF berjalan lokal di browser'}
            </span>
            <span className={config.rawText.length > MAX_EXTRACTED_TEXT_CHARS ? 'text-amber-600 font-semibold' : ''}>
              {config.rawText.length.toLocaleString('id-ID')} / {MAX_EXTRACTED_TEXT_CHARS.toLocaleString('id-ID')}
            </span>
          </div>
        </section>

        {/* Module Title (Auto-filled from Step 1 Audit, manually editable) */}
        <section>
          <label htmlFor="sfi-module-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Judul Modul (Otomatis dari Step 1 / Edit Manual)
          </label>
          <input
            id="sfi-module-title"
            type="text"
            value={config.moduleTitle ?? ''}
            onChange={(e) => onChange({ ...config, moduleTitle: e.target.value })}
            placeholder="Diisi otomatis saat Step 1 Audit atau tulis judul modul..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#0068B5] focus:outline-none focus:ring-2 focus:ring-[#0068B5]/15"
          />
        </section>

        {/* Age Group Selector */}
        <section>
          <label htmlFor="sfi-age-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Kelompok Usia
          </label>
          <div className="relative">
            <select
              id="sfi-age-select"
              value={config.ageGroup}
              onChange={(e) => onChange({ ...config, ageGroup: e.target.value as AgeGroup })}
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-medium text-slate-900 focus:border-[#0068B5] focus:outline-none focus:ring-2 focus:ring-[#0068B5]/15"
            >
              {SFI_AGE_GROUPS.map((age) => (
                <option key={age.value} value={age.value}>
                  {age.value} ({age.hex})
                </option>
              ))}
            </select>
            <span
              className="w-3.5 h-3.5 rounded-sm absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ backgroundColor: selectedAgeMeta.hex }}
            />
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
            {selectedAgeMeta.pedagogyNote}
          </p>
        </section>

        {/* Multi-Select Topic Pillars (Max 3) + Sub-Skill Input */}
        <section>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Pilar Topik SFI (Pilih 1–3)
            </label>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              {config.topics.length}/3 dipilih
            </span>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            {SFI_TOPICS.map((topic) => {
              const selected = config.topics.find((t) => t.topic_name === topic.name);
              const isDisabled = !selected && config.topics.length >= 3;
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
                    className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-6 h-6 rounded flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: topic.hex }}
                      >
                        <SfiTopicIcon iconKey={topic.icon_key} className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-medium text-slate-800 truncate">
                        {topic.name}
                      </span>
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
                    <div className="px-2.5 pb-2.5 pt-0.5">
                      <input
                        type="text"
                        value={selected.sub_skill}
                        onChange={(e) => updateSubSkill(topic.name, e.target.value)}
                        placeholder="Sub-skill (contoh: Algoritma, Analisis Data)"
                        className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-800 placeholder:text-slate-400 focus:border-[#0068B5] focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Subject Area + Specific Subjects + Duration */}
        <section className="space-y-3">
          <div>
            <label htmlFor="sfi-subject-area" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Rumpun Mata Pelajaran
            </label>
            <div className="relative">
              <select
                id="sfi-subject-area"
                value={config.subjectArea}
                onChange={(e) => onChange({ ...config, subjectArea: e.target.value as SubjectArea })}
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-medium text-slate-900 focus:border-[#0068B5] focus:outline-none focus:ring-2 focus:ring-[#0068B5]/15"
              >
                {SFI_SUBJECT_AREAS.map((area) => (
                  <option key={area.value} value={area.value}>
                    {area.value}
                  </option>
                ))}
              </select>
              <span
                className="w-3.5 h-3.5 rounded-sm absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ backgroundColor: '#00B5F1' }}
              />
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2.5">
            <div className="col-span-3">
              <label htmlFor="sfi-specific-subjects" className="block text-xs font-semibold text-slate-700 mb-1">
                Mapel Spesifik
              </label>
              <input
                id="sfi-specific-subjects"
                type="text"
                value={config.specificSubjects}
                onChange={(e) => onChange({ ...config, specificSubjects: e.target.value })}
                placeholder="Biologi, Informatika"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#0068B5] focus:outline-none"
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="sfi-duration" className="block text-xs font-semibold text-slate-700 mb-1">
                Durasi (menit)
              </label>
              <input
                id="sfi-duration"
                type="number"
                min={30}
                max={360}
                step={5}
                value={config.totalDurationMinutes}
                onChange={(e) =>
                  onChange({
                    ...config,
                    totalDurationMinutes: Math.max(30, Math.min(360, Number(e.target.value) || 60)),
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 focus:border-[#0068B5] focus:outline-none"
              />
            </div>
          </div>

          {/* 20% / 70% / 10% Allocation Preview */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1.5">
              <span className="inline-flex items-center gap-1 font-medium">
                <Clock className="w-3.5 h-3.5 text-[#0068B5]" />
                Proporsi Waktu Baku SFI
              </span>
              <span className="font-mono tabular-nums text-slate-800 font-semibold">
                {config.totalDurationMinutes} mnt
              </span>
            </div>
            <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-200">
              <div style={{ width: '20%', backgroundColor: '#00A3E0' }} title="Perkenalan 20%" />
              <div style={{ width: '70%', backgroundColor: '#0068B5' }} title="Pengembangan 70%" />
              <div style={{ width: '10%', backgroundColor: '#00285A' }} title="Kesimpulan 10%" />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-600 mt-1.5">
              <span>Perkenalan {introMin}m</span>
              <span>Pengembangan {devMin}m</span>
              <span>Kesimpulan {concMin}m</span>
            </div>
          </div>
        </section>

        {/* 3-Stage Chained Pipeline Status (Step 2.1 -> 2.2 -> 2.3) */}
        {(progress.active || progress.error || progress.completedStages.length > 0) && (
          <section className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Layers className="w-3.5 h-3.5 text-[#0068B5]" />
              Alur Fase B: 3 Tahap Berantai
            </div>
            <div className="space-y-1.5">
              {[
                { id: 1, label: 'Tahap 2.1: Panduan Pendidik (A4)' },
                { id: 2, label: 'Tahap 2.2: Teacher Deck (16:9)' },
                { id: 3, label: 'Tahap 2.3: LKPD Adaptif & Working Files' },
              ].map((st) => {
                const done = progress.completedStages.includes(st.id);
                const running = progress.active && progress.currentStage === st.id;
                return (
                  <div key={st.id} className="flex items-center justify-between text-[11px]">
                    <span className={done ? 'text-slate-800 font-medium' : running ? 'text-[#0068B5] font-semibold' : 'text-slate-500'}>
                      {st.label}
                    </span>
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : running ? (
                      <Loader2 className="w-3.5 h-3.5 text-[#0068B5] animate-spin shrink-0" />
                    ) : (
                      <span className="text-[10px] font-mono text-slate-400">Menunggu</span>
                    )}
                  </div>
                );
              })}
            </div>
            {progress.statusMessage && !progress.error && (
              <p className="text-[11px] text-slate-600 pt-1 border-t border-slate-200">
                {progress.statusMessage}
              </p>
            )}
            {progress.error && (
              <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded p-2 flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{progress.error}</span>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Strict 2-Step Workflow CTA Footer */}
      <div className="p-4 border-t border-slate-200 bg-white space-y-2">
        <button
          type="button"
          onClick={onAudit}
          disabled={!config.rawText.trim() || isParsingFile || isAuditing || progress.active}
          className="w-full py-2 px-4 rounded-lg border border-[#0068B5] text-[#0068B5] hover:bg-sky-50 disabled:border-slate-200 disabled:text-slate-400 disabled:hover:bg-transparent disabled:cursor-not-allowed text-xs font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
        >
          {isAuditing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Step 1: Mengaudit Dokumen...
            </>
          ) : (
            <>
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>1. Analisis &amp; Audit Dokumen</span>
              {typeof auditScore === 'number' && (
                <span className="ml-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-sky-100 text-[#004A86] tabular-nums">
                  {auditScore}/100
                </span>
              )}
            </>
          )}
        </button>
        <button
          type="button"
          onClick={onGenerate}
          disabled={!canGenerate || isAuditing}
          className="w-full py-2.5 px-4 rounded-lg bg-[#0068B5] hover:bg-[#00518F] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
        >
          {progress.active ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Memproses Tahap 2.{progress.currentStage}...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              2. Generate Paket Modul Intel SFI
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
