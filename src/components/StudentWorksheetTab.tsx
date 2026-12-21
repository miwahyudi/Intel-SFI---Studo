import React, { useState } from 'react';
import {
  ArrowUpRight,
  CheckSquare,
  Compass,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
} from 'lucide-react';
import {
  getArtifactReadiness,
  getTopicMeta,
  parseSlideRangeBounds,
  type SfiModulePackageV2,
  type SfiWorksheetTask,
} from '../types/sfi';
import { IntelWordmark } from './SfiIcons';

interface StudentWorksheetTabProps {
  pkg: SfiModulePackageV2;
  onJumpToSlide: (slideNumber: number) => void;
  onRegenerateStage3: (instruction: string) => Promise<void>;
  isRegenerating: boolean;
  onPrintA4: () => void;
  onExportGoogleDocs?: () => void;
}

export interface WorksheetPrintSectionMeta {
  id: string;
  orderLabel: string;
  title: string;
  subtitle: string;
}

export function getWorksheetPrintSections(pkg: SfiModulePackageV2): WorksheetPrintSectionMeta[] {
  const sections: WorksheetPrintSectionMeta[] = [
    {
      id: 'header',
      orderLabel: 'Bag. 1',
      title: 'Identitas Siswa & Misi Pembelajaran',
      subtitle: 'Kotak Nama, Kelas, dan Mission Brief',
    },
  ];
  pkg.student_worksheet.tasks.forEach((task) => {
    sections.push({
      id: `task-${task.task_number}`,
      orderLabel: `Tugas ${task.task_number}`,
      title: task.task_title,
      subtitle: `${task.task_type} · ${task.linked_slide_range}`,
    });
  });
  sections.push(
    {
      id: 'challenge',
      orderLabel: 'Challenge',
      title: 'Challenge Lab — Tantangan Penerapan',
      subtitle: 'Batasan & Panduan Rancangan',
    },
    {
      id: 'reflection',
      orderLabel: 'Refleksi',
      title: 'Refleksi & Ceklis Keterampilan Mandiri',
      subtitle: `${pkg.student_worksheet.reflection.reflection_questions.length} pertanyaan · ${pkg.student_worksheet.reflection.skill_checklist.length} ceklis`,
    }
  );
  return sections;
}

function WorksheetTaskRenderer({
  task,
  ageGroup,
  onJumpToSlide,
}: {
  task: SfiWorksheetTask;
  ageGroup: string;
  onJumpToSlide: (slideNumber: number) => void;
}) {
  const bounds = parseSlideRangeBounds(task.linked_slide_range);
  const columns =
    task.table_columns && task.table_columns.length > 0
      ? task.table_columns
      : ['Percobaan / Sampel', 'Pengamatan', 'Hasil', 'Catatan'];
  const rowCount = Math.max(3, Math.min(8, task.table_row_count || 4));

  return (
    <section className="sfi-avoid-break border border-slate-300 rounded-lg overflow-hidden bg-white">
      {/* Task Header Bar */}
      <div className="bg-[#F1F5F9] border-b border-slate-300 px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-6 h-6 rounded bg-[#0068B5] text-white text-xs font-bold font-mono tabular-nums flex items-center justify-center shrink-0">
            {task.task_number}
          </span>
          <h3 className="text-[10.5pt] font-semibold text-slate-900 truncate">
            {task.task_title}
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[8.5pt] font-mono text-slate-500">{task.task_type}</span>
          {bounds ? (
            <button
              type="button"
              onClick={() => onJumpToSlide(bounds.start)}
              className="no-print inline-flex items-center gap-1 text-[9pt] font-medium text-[#0068B5] hover:underline tabular-nums"
              title="Buka slide terkait di Teacher Deck"
            >
              {task.linked_slide_range}
              <ArrowUpRight className="w-3 h-3" />
            </button>
          ) : null}
          <span className="print-only text-[8.5pt] font-semibold text-[#0068B5] tabular-nums">
            {task.linked_slide_range}
          </span>
        </div>
      </div>

      {/* Task Body */}
      <div className="p-4 space-y-4">
        <p className="sfi-table-cell text-slate-700">{task.instructions}</p>

        {/* DRAWING_SKETCH_BOX (Usia 05–10 dominant) */}
        {task.task_type === 'DRAWING_SKETCH_BOX' && (
          <div className="rounded-lg border-2 border-dashed border-[#00A3E0] bg-slate-50/40 h-[185px] p-3 flex flex-col justify-between">
            <span className="text-[8.5pt] text-[#0068B5] font-medium">
              Area Sketsa / Gambar Peserta Didik
            </span>
            <div className="grid grid-cols-4 gap-3 flex-1 py-2 opacity-35">
              <div className="border border-dashed border-slate-400 rounded" />
              <div className="border border-dashed border-slate-400 rounded" />
              <div className="border border-dashed border-slate-400 rounded" />
              <div className="border border-dashed border-slate-400 rounded" />
            </div>
            <span className="text-[8pt] text-slate-400 text-right">
              Gunakan pensil warna atau spidol untuk menggambar langkah ceritamu
            </span>
          </div>
        )}

        {/* OBSERVATION_TABLE (Usia 10–14 dominant) */}
        {task.task_type === 'OBSERVATION_TABLE' && (
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {columns.map((col, idx) => (
                  <th
                    key={idx}
                    className="bg-[#0068B5] text-white text-left px-3 py-2 sfi-table-header border border-[#0068B5]"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: rowCount }).map((_, rIdx) => (
                <tr key={rIdx}>
                  {columns.map((__, cIdx) => (
                    <td
                      key={cIdx}
                      className="border border-slate-300 h-9 px-2 sfi-table-cell text-slate-400"
                    >
                      {cIdx === 0 ? `${rIdx + 1}.` : ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* FLOWCHART_DIAGRAM (Usia 10–14) */}
        {task.task_type === 'FLOWCHART_DIAGRAM' && (
          <div className="rounded-lg border border-slate-300 bg-slate-50/50 p-4 space-y-3">
            <div className="flex items-center justify-between text-[8.5pt] text-slate-600">
              <span className="font-semibold text-[#0068B5]">Kanvas Diagram Alur (Flowchart)</span>
              <span>Simbol: [Oval: Mulai/Selesai] · [Persegi: Proses] · [Belah Ketupat: Keputusan]</span>
            </div>
            <div className="h-[175px] border border-dashed border-slate-400 rounded bg-white p-4 flex flex-col items-center justify-between">
              <div className="px-6 py-1 rounded-full border border-[#0068B5] text-[8.5pt] text-[#0068B5] font-medium">
                MULAI
              </div>
              <div className="text-[8.5pt] text-slate-400">
                (Gambar kotak proses, percabangan Ya/Tidak, dan tanda panah di ruang ini)
              </div>
              <div className="px-6 py-1 rounded-full border border-[#0068B5] text-[8.5pt] text-[#0068B5] font-medium">
                SELESAI
              </div>
            </div>
          </div>
        )}

        {/* CODE_OR_PARAMETER_LAB (Usia 14–19 dominant) */}
        {task.task_type === 'CODE_OR_PARAMETER_LAB' && (
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-300 bg-[#0F172A] text-slate-200 p-3 font-mono text-[8.5pt]">
              <div className="text-sky-300 mb-1.5">
                # Lembar Eksperimen Kode / Parameter &amp; Analisis Batas Sistem ({ageGroup})
              </div>
              <div className="space-y-2 text-slate-400">
                <div>Parameter / Threshold yang diuji: _________________________________________________</div>
                <div>Hasil Pengujian Normal vs Edge Case / False Positive: _____________________________</div>
              </div>
            </div>
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="bg-[#004A86] text-white text-left px-2.5 py-1.5 text-[9pt] font-bold border border-[#004A86]">
                    Uji Kasus / Parameter
                  </th>
                  <th className="bg-[#004A86] text-white text-left px-2.5 py-1.5 text-[9pt] font-bold border border-[#004A86]">
                    Keluaran Sistem
                  </th>
                  <th className="bg-[#004A86] text-white text-left px-2.5 py-1.5 text-[9pt] font-bold border border-[#004A86]">
                    Analisis False Positive / Edge Case &amp; Etika
                  </th>
                </tr>
              </thead>
              <tbody>
                {[1, 2, 3].map((n) => (
                  <tr key={n}>
                    <td className="border border-slate-300 h-10 px-2 text-[9pt] text-slate-400">#{n}</td>
                    <td className="border border-slate-300 h-10 px-2" />
                    <td className="border border-slate-300 h-10 px-2" />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Questions + Age Hints + Ruled Answer Lines */}
        {task.questions && task.questions.length > 0 && (
          <div className="space-y-3 pt-1">
            {task.questions.map((q, qIdx) => (
              <div key={qIdx} className="space-y-1.5">
                <div className="sfi-table-cell font-medium text-slate-900">
                  {qIdx + 1}. {q.prompt}
                </div>
                {q.age_hint && (
                  <div className="text-[8.5pt] text-[#0068B5] bg-sky-50 border border-sky-200 rounded px-2.5 py-1">
                    {q.age_hint}
                  </div>
                )}
                <div className="space-y-3 pt-1">
                  {Array.from({ length: Math.max(1, Math.min(6, q.answer_lines || 2)) }).map((_, lineIdx) => (
                    <div key={lineIdx} className="border-b border-dotted border-slate-400 h-5" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function StudentWorksheetDocument({
  pkg,
  onJumpToSlide,
  selectedSectionIds,
}: {
  pkg: SfiModulePackageV2;
  onJumpToSlide: (slideNumber: number) => void;
  selectedSectionIds?: string[];
}) {
  const { metadata, student_worksheet } = pkg;
  const isIncluded = (id: string) =>
    !selectedSectionIds || selectedSectionIds.includes(id);

  const visibleTasks = student_worksheet.tasks.filter((task) =>
    isIncluded(`task-${task.task_number}`)
  );

  return (
    <article className="sfi-a4-page sfi-a4-flow-sheet shadow-sm border border-slate-200 flex flex-col overflow-hidden">
      {/* Running SFI Segmented Bar */}
      <div className="flex w-full text-white text-[9.5pt]">
        <div
          className="px-4 py-2 font-semibold shrink-0"
          style={{ backgroundColor: metadata.theme_styling.age_badge_hex }}
        >
          {student_worksheet.age_adaptation_level}
        </div>
        {metadata.topics.map((t, i) => (
          <div
            key={i}
            className="px-3 py-2 flex-1 text-center truncate"
            style={{ backgroundColor: getTopicMeta(t.topic_name).hex }}
          >
            {t.topic_name} | {t.sub_skill}
          </div>
        ))}
      </div>

      {/* LKPD Title Banner */}
      <div
        className="px-10 py-5 flex items-center justify-between gap-4 text-white"
        style={{ backgroundColor: '#0068B5', borderBottom: '4px solid #00A3E0' }}
      >
        <div>
          <div className="text-[9pt] text-sky-200 font-medium">
            Lembar Kerja Peserta Didik (LKPD) · Intel® Skills for Innovation
          </div>
          <h1 className="text-[20pt] font-light leading-tight mt-0.5">{metadata.title}</h1>
        </div>
        <div className="text-right shrink-0 text-[9.5pt] tabular-nums">
          <div className="font-semibold">{metadata.specific_subjects.join(', ')}</div>
          <div className="text-sky-200">Estimasi: {student_worksheet.estimated_minutes} menit</div>
        </div>
      </div>

      {/* Main Worksheet Body */}
      <div className="px-10 py-6 flex-1 space-y-5">
        {isIncluded('header') && (
          <>
            {/* Student Identity Box */}
            <div className="sfi-avoid-break grid grid-cols-2 gap-x-6 gap-y-2.5 border border-slate-300 rounded-lg p-4 bg-slate-50/60 sfi-table-cell">
              <div className="flex items-end gap-2">
                <span className="font-semibold text-slate-700 shrink-0">Nama Lengkap:</span>
                <span className="flex-1 border-b border-slate-400 h-4" />
              </div>
              <div className="flex items-end gap-2">
                <span className="font-semibold text-slate-700 shrink-0">Kelas / Kelompok:</span>
                <span className="flex-1 border-b border-slate-400 h-4" />
              </div>
              <div className="flex items-end gap-2">
                <span className="font-semibold text-slate-700 shrink-0">Tanggal:</span>
                <span className="flex-1 border-b border-slate-400 h-4" />
              </div>
              <div className="flex items-end gap-2">
                <span className="font-semibold text-slate-700 shrink-0">Sekolah:</span>
                <span className="flex-1 border-b border-slate-400 h-4" />
              </div>
            </div>

            {/* Mission Brief */}
            <div className="sfi-avoid-break rounded-lg border border-[#00A3E0] bg-sky-50/50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-[#0068B5] sfi-table-header">
                <Compass className="w-4 h-4" />
                <span>Misi Pembelajaran (Mission Brief)</span>
              </div>
              <p className="sfi-table-cell text-slate-800">{student_worksheet.mission_story}</p>
              <div className="pt-2 border-t border-sky-200 sfi-table-cell text-slate-900">
                <strong className="text-[#0068B5]">Tujuan Misi: </strong>
                {student_worksheet.mission_goal}
              </div>
            </div>
          </>
        )}

        {/* Adaptive Tasks */}
        {visibleTasks.length > 0 && (
          <div className="space-y-4">
            {visibleTasks.map((task) => (
              <WorksheetTaskRenderer
                key={task.task_number}
                task={task}
                ageGroup={student_worksheet.age_adaptation_level}
                onJumpToSlide={onJumpToSlide}
              />
            ))}
          </div>
        )}

        {/* Challenge Lab */}
        {isIncluded('challenge') && (
          <section className="sfi-avoid-break rounded-lg border border-slate-300 overflow-hidden">
            <div className="bg-[#00285A] text-white px-4 py-2.5 sfi-table-header">
              Challenge Lab — Tantangan Penerapan
            </div>
            <div className="p-4 space-y-3 bg-white sfi-table-cell text-slate-700">
              <p className="font-medium text-slate-900">
                {student_worksheet.challenge_lab.problem_statement}
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="font-semibold text-[#0068B5] mb-1">Batasan / Syarat</div>
                  <ul className="list-disc pl-4 space-y-1">
                    {student_worksheet.challenge_lab.constraints.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-[#0068B5] mb-1">Panduan Rancangan</div>
                  <ul className="list-disc pl-4 space-y-1">
                    {student_worksheet.challenge_lab.design_prompts.map((p, idx) => (
                      <li key={idx}>{p}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Reflection & Skill Checklist */}
        {isIncluded('reflection') && (
          <section className="sfi-avoid-break rounded-lg border border-slate-300 p-4 space-y-4 bg-white">
            <h3 className="text-[11pt] font-semibold text-[#0068B5] pb-1 border-b border-[#00A3E0]">
              Refleksi &amp; Ceklis Keterampilan Mandiri
            </h3>

            <div className="space-y-3">
              {student_worksheet.reflection.reflection_questions.map((rq, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="sfi-table-cell font-medium text-slate-900">
                    {idx + 1}. {rq}
                  </div>
                  <div className="border-b border-dotted border-slate-400 h-5" />
                  <div className="border-b border-dotted border-slate-400 h-5" />
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-200">
              <div className="sfi-table-header text-slate-800 mb-2 flex items-center gap-1.5">
                <CheckSquare className="w-4 h-4 text-[#0068B5]" />
                Ceklis Keterampilan yang Sudah Aku Kuasai:
              </div>
              <div className="space-y-1.5 sfi-table-cell text-slate-700">
                {student_worksheet.reflection.skill_checklist.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2.5">
                    <span className="inline-block w-3.5 h-3.5 border border-slate-500 rounded-[2px] mt-1 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Standard A4 Footer */}
      <footer className="mt-auto pt-3">
        <div className="h-[2.5px] w-full bg-[#00A3E0]" />
        <div className="px-10 py-3 flex items-center justify-between sfi-doc-footer text-slate-600">
          <IntelWordmark color="#0068B5" />
          <span>Student Worksheet · {student_worksheet.age_adaptation_level}</span>
          <span>© Intel Corporation</span>
        </div>
      </footer>
    </article>
  );
}

export function StudentWorksheetTab({
  pkg,
  onJumpToSlide,
  onRegenerateStage3,
  isRegenerating,
  onPrintA4,
  onExportGoogleDocs,
}: StudentWorksheetTabProps) {
  const [showRegenBox, setShowRegenBox] = useState(false);
  const [regenPrompt, setRegenPrompt] = useState('');
  const { student_worksheet } = pkg;
  const isNotGenerated = getArtifactReadiness(pkg).studentWorksheet === 'NOT_GENERATED';

  const handleRunRegen = async () => {
    await onRegenerateStage3(regenPrompt.trim());
    setRegenPrompt('');
    setShowRegenBox(false);
  };

  return (
    <div className="space-y-6">
      {isNotGenerated && (
        <div className="no-print bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-amber-900">
              Status: NOT_GENERATED — Student Worksheet (LKPD) Belum Di-Generate
            </div>
            <p className="text-xs text-amber-800">
              LKPD di bawah ini masih kerangka minimal dan tidak akan diekspor ke ZIP atau Google Docs hingga Anda membuatnya.
            </p>
          </div>
          <button
            type="button"
            disabled={isRegenerating}
            onClick={() => void onRegenerateStage3('Bangun Student Worksheet adaptif dan Working Files selaras dengan Panduan Pendidik.')}
            className="px-3.5 py-2 rounded-lg bg-[#0068B5] hover:bg-[#00518F] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            {isRegenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            {isRegenerating ? 'Menyusun LKPD...' : 'Buat Student Worksheet & Working Files (1 Panggilan AI)'}
          </button>
        </div>
      )}
      {/* Contextual Non-Print Toolbar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">Student Worksheet / LKPD (A4)</span>
          <span aria-hidden="true">·</span>
          <span>Adaptasi {student_worksheet.age_adaptation_level}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{student_worksheet.tasks.length} tugas tersinkron</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRegenBox((v) => !v)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0068B5] bg-white text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#0068B5] ${isRegenerating ? 'animate-spin' : ''}`} />
            Regenerasi AI Tahap 3
          </button>
          {onExportGoogleDocs && (
            <button
              type="button"
              onClick={onExportGoogleDocs}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0068B5] bg-white text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-[#0068B5]" />
              Export LKPD ke Google Docs
            </button>
          )}
          <button
            type="button"
            onClick={onPrintA4}
            className="px-3 py-1.5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak LKPD A4
          </button>
        </div>
      </div>

      {showRegenBox && (
        <div className="no-print bg-white border border-sky-200 rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-semibold text-slate-900">
            Revisi LKPD &amp; Working Files (Tahap 3) dengan AI
          </div>
          <textarea
            rows={2}
            value={regenPrompt}
            onChange={(e) => setRegenPrompt(e.target.value)}
            placeholder="Contoh: Tambahkan 1 tabel eksperimen baru atau sesuaikan kisah misi dengan lingkungan sekolah di Indonesia..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0068B5] focus:outline-none"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowRegenBox(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isRegenerating}
              onClick={handleRunRegen}
              className="px-3.5 py-1.5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5"
            >
              {isRegenerating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Terapkan Revisi Tahap 3
            </button>
          </div>
        </div>
      )}

      {/* Printable A4 LKPD Document */}
      <div className="sfi-print-wrapper flex justify-center pb-10">
        <StudentWorksheetDocument pkg={pkg} onJumpToSlide={onJumpToSlide} />
      </div>
    </div>
  );
}
