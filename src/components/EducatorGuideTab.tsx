import React, { useRef, useState } from 'react';
import {
  FileText,
  ImagePlus,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  getTopicMeta,
  type SfiModulePackageV2,
  type SlideMediaMap,
  type TopicName,
} from '../types/sfi';
import {
  IntelSfiProgramBadge,
  IntelWordmark,
  SfiCircuitHeadIcon,
  SfiDefaultCoverArt,
  SfiRubricSkillIcon,
  SfiStopwatchIcon,
  SfiSubjectIcon,
} from './SfiIcons';

function formatSfiPhaseLabel(phase: string): string {
  if (phase === 'Perkenalan') return 'Pendahuluan';
  return phase;
}

function formatSfiCalloutLabel(
  calloutType: 'Keterampilan' | 'Mindset',
  calloutTitle: string | undefined,
  topics: SfiModulePackageV2['metadata']['topics']
): string {
  const prefix = calloutType === 'Mindset' ? 'Pola pikir' : 'Keahlian';
  const cleanTitle = (calloutTitle ?? '').trim();

  if (cleanTitle.includes('|')) {
    return `${prefix}: ${cleanTitle}`;
  }

  const matchedTopic =
    topics.find(
      (t) =>
        cleanTitle.toLowerCase().includes(t.topic_name.toLowerCase()) ||
        cleanTitle.toLowerCase().includes(t.sub_skill.toLowerCase())
    ) ?? topics[0];

  if (matchedTopic) {
    if (cleanTitle && cleanTitle.toLowerCase() !== matchedTopic.topic_name.toLowerCase()) {
      return `${prefix}: ${matchedTopic.topic_name} | ${cleanTitle}`;
    }
    return `${prefix}: ${matchedTopic.topic_name} | ${matchedTopic.sub_skill}`;
  }

  return cleanTitle ? `${prefix}: ${cleanTitle}` : prefix;
}

interface EducatorGuideTabProps {
  pkg: SfiModulePackageV2;
  media: SlideMediaMap;
  onUpdateCoverImage: (dataUrl: string | undefined) => void;
  onRegenerateStage1: (instruction: string) => Promise<void>;
  isRegenerating: boolean;
  onPrintA4: () => void;
  onExportGoogleDocs: () => void;
}

/**
 * 1. Top Bar Multi-Warna (Tampil di bagian paling atas SETIAP halaman A4)
 * Gapless flex-row, height 36px, teks putih 9pt SemiBold:
 * - Kolom 1 (16%): age_badge_hex + kelompok usia
 * - Kolom 2 (34% jika >=2 topik, atau 84% jika 1 topik): warna topik 1 + "Topik 1 | Sub-skill"
 * - Kolom 3 (50% jika 2 topik, atau 25% + 25% jika 3 topik): warna topik 2 (+ 3) + "Topik | Sub-skill"
 */
function SfiTopSegmentedBar({ pkg }: { pkg: SfiModulePackageV2 }) {
  const { metadata } = pkg;
  const topics = metadata.topics.slice(0, 3);
  const topicCount = topics.length;

  const getTopicWidth = (idx: number): string => {
    if (topicCount <= 1) return '84%';
    if (topicCount === 2) return idx === 0 ? '34%' : '50%';
    // 3 topics: preserve 16% / 34% / 25% / 25% (= 50% split)
    return idx === 0 ? '34%' : '25%';
  };

  return (
    <div className="flex flex-row w-full h-[36px] text-white text-[9pt] font-semibold leading-none shrink-0">
      <div
        className="h-full px-2 flex items-center justify-center text-center truncate"
        style={{
          width: '16%',
          backgroundColor: metadata.theme_styling.age_badge_hex,
        }}
        title={metadata.age_group}
      >
        <span className="truncate">{metadata.age_group}</span>
      </div>
      {topics.map((topic, idx) => {
        const topicHex = getTopicMeta(topic.topic_name).hex;
        const label = `${topic.topic_name} | ${topic.sub_skill}`;
        return (
          <div
            key={`${topic.topic_name}-${idx}`}
            className="h-full px-3 flex items-center justify-center text-center truncate"
            style={{
              width: getTopicWidth(idx),
              backgroundColor: topicHex,
            }}
            title={label}
          >
            <span className="truncate">{label}</span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Header Bab Halaman Isi (Halaman 2+):
 * 1) Top Bar Multi-Warna (36px)
 * 2) Pita penuh #0091D5 berisi judul modul putih rata tengah (18pt)
 * 3) Pita abu-abu #EBEBEB berisi judul bab warna #0068B5 (20pt Light)
 */
function SfiContentPageHeader({
  pkg,
  chapterTitle,
}: {
  pkg: SfiModulePackageV2;
  chapterTitle: string;
}) {
  return (
    <header className="w-full shrink-0">
      <SfiTopSegmentedBar pkg={pkg} />
      <div
        className="w-full py-3 px-8 text-center text-white text-[18pt] font-light leading-tight tracking-tight"
        style={{ backgroundColor: '#0091D5' }}
      >
        {pkg.metadata.title}
      </div>
      <div
        className="w-full px-10 py-4"
        style={{ backgroundColor: '#EBEBEB' }}
      >
        <h2 className="text-[20pt] font-light leading-snug text-[#0068B5]">
          {chapterTitle}
        </h2>
      </div>
    </header>
  );
}

/**
 * Footer Bersih Halaman 1 (tanpa strip foto bawah)
 */
function SfiCoverFooter({ pageNumber }: { pageNumber: number }) {
  return (
    <footer className="mt-auto shrink-0 bg-white">
      <div className="px-10 py-3.5 flex items-center justify-between sfi-doc-footer text-slate-600 border-t border-slate-200">
        <IntelWordmark color="#0068B5" />
        <span className="font-mono tabular-nums text-slate-700">{pageNumber}</span>
        <span>© Intel Corporation</span>
      </div>
    </footer>
  );
}

/**
 * Strip Foto Bawah (75px crop cover image) & Footer Putih Bersih
 * Tampil di SETIAP halaman isi (Halaman 2 dan seterusnya)
 */
function SfiContentPageFooter({
  pageNumber,
  coverImage,
  primaryTopic,
  primaryHex,
}: {
  pageNumber: number;
  coverImage?: string;
  primaryTopic: TopicName;
  primaryHex: string;
}) {
  return (
    <footer className="mt-auto shrink-0 bg-white">
      {/* Horizontal Strip Crop dari Gambar Sampul (height: 75px, object-fit: cover) */}
      <div className="w-full h-[75px] overflow-hidden bg-slate-900">
        {coverImage ? (
          <img
            src={coverImage}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center block"
          />
        ) : (
          <SfiDefaultCoverArt topicName={primaryTopic} primaryHex={primaryHex} />
        )}
      </div>

      {/* Footer Putih Bersih */}
      <div className="px-10 py-3 flex items-center justify-between bg-white sfi-doc-footer text-slate-600">
        <IntelWordmark color="#0068B5" />
        <span className="font-mono tabular-nums text-slate-700">{pageNumber}</span>
        <span>© Intel Corporation</span>
      </div>
    </footer>
  );
}

export function EducatorGuideTab({
  pkg,
  media,
  onUpdateCoverImage,
  onRegenerateStage1,
  isRegenerating,
  onPrintA4,
  onExportGoogleDocs,
}: EducatorGuideTabProps) {
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const [showRegenBox, setShowRegenBox] = useState(false);
  const [regenPrompt, setRegenPrompt] = useState('');

  const {
    metadata,
    cover_summary,
    section_1_overview,
    section_2_preparation,
    section_3_activity_guide,
    section_4_troubleshooting,
    section_5_assessment_rubric,
    teacher_deck_slides,
  } = pkg;

  const primaryTopic = metadata.topics[0]?.topic_name ?? 'Pemikiran Komputasional';
  const primaryHex = metadata.theme_styling.primary_topic_hex;

  const handleCoverUpload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    if (file.size > 6 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateCoverImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunRegen = async () => {
    await onRegenerateStage1(regenPrompt.trim());
    setRegenPrompt('');
    setShowRegenBox(false);
  };

  return (
    <div className="space-y-6">
      {/* Contextual Non-Print Toolbar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">Panduan Pendidik (Format Cetak A4)</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{metadata.total_duration_minutes} menit</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{teacher_deck_slides.length} slide tersinkron</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">6 halaman A4</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleCoverUpload(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => coverInputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#0068B5]" />
            Ganti Foto Sampul
          </button>
          {media.coverImage && (
            <button
              type="button"
              onClick={() => onUpdateCoverImage(undefined)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs text-slate-600 inline-flex items-center gap-1 whitespace-nowrap"
              title="Kembalikan ilustrasi bawaan"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Reset Sampul
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRegenBox((v) => !v)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0068B5] bg-white text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#0068B5] ${isRegenerating ? 'animate-spin' : ''}`} />
            Regenerasi AI Tahap 1
          </button>
          <button
            type="button"
            onClick={onExportGoogleDocs}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0068B5] bg-white text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-[#0068B5]" />
            Export ke Google Docs
          </button>
          <button
            type="button"
            onClick={onPrintA4}
            className="px-3 py-1.5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak A4
          </button>
        </div>
      </div>

      {/* Inline AI Regeneration Drawer */}
      {showRegenBox && (
        <div className="no-print bg-white border border-sky-200 rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-semibold text-slate-900">
            Revisi Panduan Pendidik (Tahap 1) dengan AI
          </div>
          <textarea
            rows={2}
            value={regenPrompt}
            onChange={(e) => setRegenPrompt(e.target.value)}
            placeholder="Contoh: Tambahkan tips pemecahan masalah untuk kelas tanpa koneksi internet, atau perjelas indikator rubrik penilaian..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0068B5] focus:outline-none"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowRegenBox(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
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
              Terapkan Revisi Tahap 1
            </button>
          </div>
        </div>
      )}

      {/* Printable A4 Pages Container */}
      <div className="sfi-print-wrapper flex flex-col items-center gap-8 pb-10">
        {/* ================= HALAMAN 1: SAMPUL RESMI INTEL SFI ================= */}
        <article className="sfi-a4-page shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          {/* 1. Top Bar Multi-Warna (36px) */}
          <SfiTopSegmentedBar pkg={pkg} />

          {/* 2. Baris Metadata Biru (#0071C5) + Blok Panduan Pendidik (#004A86) */}
          <div className="flex flex-row w-full text-white shrink-0">
            <div
              className="flex-1 px-8 py-3.5 flex items-center justify-between gap-4"
              style={{ backgroundColor: '#0071C5' }}
            >
              {/* Kiri: Ikon + Mata Pelajaran */}
              <div className="flex items-center gap-3 min-w-0">
                <SfiSubjectIcon subjectArea={metadata.subject_area} className="w-7 h-7 text-white shrink-0" />
                <span className="text-[12pt] font-normal leading-tight truncate">
                  {metadata.specific_subjects.join(', ') || metadata.subject_area}
                </span>
              </div>

              {/* Tengah: Ikon Jam + Total Durasi */}
              <div className="flex items-center gap-2.5 shrink-0 pr-4">
                <SfiStopwatchIcon className="w-6 h-6 text-white shrink-0" />
                <span className="text-[12pt] font-normal tabular-nums whitespace-nowrap">
                  {metadata.total_duration_minutes} menit
                </span>
              </div>
            </div>

            {/* Kanan: Blok Kotak Biru Gelap (#004A86) bertuliskan "Panduan Pendidik" */}
            <div
              className="w-[196px] px-5 py-3.5 flex items-center justify-center text-center leading-tight shrink-0"
              style={{ backgroundColor: '#004A86' }}
            >
              <span className="text-[13.5pt] font-light tracking-wide">
                Panduan
                <br />
                Pendidik
              </span>
            </div>
          </div>

          {/* 3. Hero Banner + Kotak Judul Semi-Transparan rgba(255,255,255,0.88) border #00A3E0 3px */}
          <div className="relative w-full h-[290px] overflow-hidden bg-slate-900 group shrink-0">
            {media.coverImage ? (
              <img
                src={media.coverImage}
                alt={metadata.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <SfiDefaultCoverArt topicName={primaryTopic} primaryHex={primaryHex} />
            )}

            {/* Tombol Ganti Foto Sampul langsung di sudut kiri atas (non-print) */}
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="no-print absolute left-4 top-4 px-3 py-1.5 rounded-lg bg-slate-900/75 hover:bg-slate-900/90 text-white text-[11px] font-medium inline-flex items-center gap-1.5 backdrop-blur-xs opacity-90 group-hover:opacity-100 transition-opacity"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#00C7FD]" />
              Ganti Foto Sampul
            </button>

            {/* Kotak Judul Semi-Transparan di Sisi Kanan */}
            <div
              className="absolute right-8 top-1/2 -translate-y-1/2 w-[57%] px-7 py-6 backdrop-blur-[2px]"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.88)',
                border: '3px solid #00A3E0',
              }}
            >
              <h1 className="text-[32pt] font-light leading-[1.12] tracking-tight text-[#0068B5] text-center">
                {metadata.title}
              </h1>
            </div>
          </div>

          {/* 4. Baris Ringkasan: Ikon Kaca Pembesar Biru Besar di Kiri + Teks Ringkasan di Kanan, garis bawah #00A3E0 2px */}
          <div
            className="w-full px-10 py-4.5 flex items-center gap-5 shrink-0"
            style={{
              backgroundColor: '#F3F5F7',
              borderBottom: '2px solid #00A3E0',
            }}
          >
            <Search className="w-10 h-10 text-[#0068B5] shrink-0 stroke-[2]" />
            <p className="text-[9.5pt] leading-[1.45] text-[#0068B5]">
              <strong className="font-semibold">Ringkasan: </strong>
              {cover_summary.summary}
            </p>
          </div>

          {/* 5. Konten Bawah Grid 2 Kolom (28% Kiri / 72% Kanan) */}
          <div className="flex-1 flex flex-row py-6 gap-7">
            {/* Kolom Kiri (28%): Sub-header blok latar #00A3E0 teks putih "Key Concepts" & "Software" */}
            <div className="w-[28%] shrink-0 space-y-6">
              <div>
                <div
                  className="pl-10 pr-4 py-1.5 text-white text-[10pt] font-semibold tracking-tight"
                  style={{ backgroundColor: '#00A3E0' }}
                >
                  Key Concepts
                </div>
                <ul className="pl-10 pr-3 pt-3 space-y-1.5 text-[9pt] leading-[1.4] text-slate-700">
                  {cover_summary.key_concepts.map((concept, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-[#00A3E0] font-bold leading-[1.35]">•</span>
                      <span>{concept}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <div
                  className="pl-10 pr-4 py-1.5 text-white text-[10pt] font-semibold tracking-tight"
                  style={{ backgroundColor: '#00A3E0' }}
                >
                  Software
                </div>
                <ul className="pl-10 pr-3 pt-3 space-y-1.5 text-[9pt] leading-[1.4] text-slate-700">
                  {cover_summary.software_and_tools.map((tool, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-[#00A3E0] font-bold leading-[1.35]">•</span>
                      <span>{tool}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Kolom Kanan (72%): Tujuan Instruksional, Hasil Pembelajaran, Aplikasi Dunia Nyata (16pt Light #0068B5) */}
            <div className="w-[72%] pr-10 space-y-5">
              <section>
                <h2 className="text-[16pt] font-light leading-snug text-[#0068B5] mb-1.5">
                  Tujuan Instruksional
                </h2>
                <p className="text-[9.5pt] leading-[1.45] text-slate-700 mb-1.5">
                  Peserta didik akan dapat:
                </p>
                <ol className="space-y-1 text-[9.5pt] leading-[1.45] text-slate-700 list-decimal pl-5">
                  {cover_summary.learning_objectives.map((obj, idx) => (
                    <li key={idx}>{obj}</li>
                  ))}
                </ol>
              </section>

              <section>
                <h2 className="text-[16pt] font-light leading-snug text-[#0068B5] mb-1.5">
                  Hasil Pembelajaran
                </h2>
                <ul className="space-y-1 text-[9.5pt] leading-[1.45] text-slate-700 list-disc pl-5">
                  {cover_summary.learning_outcomes.map((out, idx) => (
                    <li key={idx}>{out}</li>
                  ))}
                </ul>
              </section>

              <section>
                <h2 className="text-[16pt] font-light leading-snug text-[#0068B5] mb-1.5">
                  Aplikasi Dunia Nyata
                </h2>
                <p className="text-[9.5pt] leading-[1.45] text-slate-700">
                  {cover_summary.real_world_applications}
                </p>
              </section>
            </div>
          </div>

          <SfiCoverFooter pageNumber={1} />
        </article>

        {/* ================= HALAMAN 2: 1. RINGKASAN PELAJARAN ================= */}
        <article className="sfi-a4-page shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          <SfiContentPageHeader pkg={pkg} chapterTitle="1. Ringkasan Pelajaran" />

          <div className="px-10 py-7 flex-1">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="w-[22%] bg-white border-b-2 border-[#00A3E0]" />
                  <th className="w-[53%] bg-[#0068B5] text-white text-left px-4 py-2.5 sfi-table-header">
                    Aktivitas
                  </th>
                  <th className="w-[25%] bg-[#0068B5] text-white text-left px-4 py-2.5 sfi-table-header">
                    Keterampilan Inovasi
                  </th>
                </tr>
              </thead>
              <tbody>
                {section_1_overview.map((item, idx) => (
                  <tr key={`${item.phase}-${idx}`} className="border-b border-[#00A3E0]">
                    <td className="py-4 pr-4 align-top sfi-table-cell text-slate-800">
                      <div className="font-semibold text-slate-900">
                        {formatSfiPhaseLabel(item.phase)}
                      </div>
                      <div className="font-semibold text-slate-700 tabular-nums">
                        ({item.duration_minutes} menit)
                      </div>
                      <div className="text-[#0068B5] font-medium mt-0.5 tabular-nums">
                        {item.slide_range}
                      </div>
                    </td>
                    <td className="py-4 px-4 align-top sfi-table-cell text-slate-700 space-y-2">
                      {item.activity_highlights.map((act, aIdx) => (
                        <p key={aIdx}>{act}</p>
                      ))}
                    </td>
                    <td className="py-4 px-4 align-top sfi-table-cell text-slate-700">
                      <ul className="space-y-1">
                        {item.innovation_skills.map((skill, sIdx) => (
                          <li key={sIdx}>{skill}</li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <SfiContentPageFooter
            pageNumber={2}
            coverImage={media.coverImage}
            primaryTopic={primaryTopic}
            primaryHex={primaryHex}
          />
        </article>

        {/* ================= HALAMAN 3: 2. PERSIAPAN SESI ================= */}
        <article className="sfi-a4-page shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          <SfiContentPageHeader pkg={pkg} chapterTitle="2. Persiapan Sesi" />

          <div className="px-10 py-7 flex-1 space-y-6">
            <section className="sfi-avoid-break">
              <h3 className="text-[11pt] font-semibold text-[#0068B5] pb-1.5 border-b border-[#00A3E0] mb-3">
                Logistik
              </h3>
              <ul className="space-y-2 sfi-table-cell text-slate-700 list-disc pl-5">
                {section_2_preparation.logistics_items.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </section>

            <section className="sfi-avoid-break">
              <h3 className="text-[11pt] font-semibold text-[#0068B5] pb-1.5 border-b border-[#00A3E0] mb-3">
                Instalasi
              </h3>
              <ol className="space-y-2 sfi-table-cell text-slate-700 list-decimal pl-5">
                {section_2_preparation.installation_steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </section>

            {section_2_preparation.additional_notes && (
              <section className="sfi-avoid-break border border-[#00A3E0]/50 bg-[#F4F8FB] p-4">
                <h3 className="sfi-table-header text-[#0068B5] mb-1.5">
                  Catatan Tambahan &amp; Diferensiasi Pendidik
                </h3>
                <p className="sfi-table-cell text-slate-700">
                  {section_2_preparation.additional_notes}
                </p>
              </section>
            )}
          </div>

          <SfiContentPageFooter
            pageNumber={3}
            coverImage={media.coverImage}
            primaryTopic={primaryTopic}
            primaryHex={primaryHex}
          />
        </article>

        {/* ================= HALAMAN 4: 3. PANDUAN KEGIATAN ================= */}
        <article className="sfi-a4-page sfi-a4-flow-sheet shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          <SfiContentPageHeader pkg={pkg} chapterTitle="3. Panduan Kegiatan" />

          <div className="px-10 py-6 flex-1 space-y-5">
            {/* Ringkasan 3 Fase */}
            <div className="grid grid-cols-3 gap-4 sfi-avoid-break">
              <div className="border border-slate-200 p-3 bg-[#F7F9FB]">
                <div className="sfi-table-header text-[#0068B5] mb-1">Pendahuluan</div>
                <p className="sfi-table-cell text-slate-700">
                  {section_3_activity_guide.introduction_summary}
                </p>
              </div>
              <div className="border border-slate-200 p-3 bg-[#F7F9FB]">
                <div className="sfi-table-header text-[#0068B5] mb-1">Pengembangan</div>
                <p className="sfi-table-cell text-slate-700">
                  {section_3_activity_guide.development_summary}
                </p>
              </div>
              <div className="border border-slate-200 p-3 bg-[#F7F9FB]">
                <div className="sfi-table-header text-[#0068B5] mb-1">Kesimpulan</div>
                <p className="sfi-table-cell text-slate-700">
                  {section_3_activity_guide.conclusion_summary}
                </p>
              </div>
            </div>

            {section_3_activity_guide.has_branching_options && (
              <div className="grid grid-cols-2 gap-4 sfi-avoid-break">
                <div className="border border-slate-300 px-3.5 py-2.5 bg-white">
                  <div className="text-[8pt] font-semibold tracking-wide text-slate-500 uppercase">
                    Jalur Cabang 1
                  </div>
                  <div className="sfi-table-cell font-semibold text-slate-900 mt-0.5">
                    {section_3_activity_guide.option_1_label || 'Opsi 1 (Non-Tech / Unplugged)'}
                  </div>
                </div>
                <div className="border border-[#00A3E0] px-3.5 py-2.5 bg-white">
                  <div className="text-[8pt] font-semibold tracking-wide text-[#0068B5] uppercase">
                    Jalur Cabang 2
                  </div>
                  <div className="sfi-table-cell font-semibold text-slate-900 mt-0.5">
                    {section_3_activity_guide.option_2_label || 'Opsi 2 (Tech / Praktik Digital)'}
                  </div>
                </div>
              </div>
            )}

            {/* Tabel Panduan Kegiatan Tersinkron dari Teacher Deck */}
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="w-[14%] bg-[#0068B5] text-white text-left px-3 py-2.5 sfi-table-header">
                    Slide
                  </th>
                  <th className="w-[32%] bg-[#0068B5] text-white text-left px-3 py-2.5 sfi-table-header">
                    Judul &amp; Konten Layar
                  </th>
                  <th className="w-[54%] bg-[#0068B5] text-white text-left px-3 py-2.5 sfi-table-header">
                    Panduan Fasilitasi &amp; Callout Intel SFI
                  </th>
                </tr>
              </thead>
              <tbody>
                {teacher_deck_slides.map((slide) => (
                  <tr key={slide.slide_number} className="border-b border-[#00A3E0]">
                    <td className="px-3 py-3 align-top sfi-table-cell">
                      <div className="font-bold text-[#0068B5] tabular-nums">
                        Slide {slide.slide_number}
                      </div>
                      <div className="text-[8.5pt] text-slate-600 mt-0.5">
                        {formatSfiPhaseLabel(slide.phase)}
                      </div>
                      {slide.branch_track !== 'ALL' && (
                        <div className="text-[8pt] font-semibold text-slate-700 mt-1">
                          {slide.branch_track === 'OPTION_1_NON_TECH'
                            ? 'Opsi 1 (Non-Tech)'
                            : 'Opsi 2 (Tech)'}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top sfi-table-cell text-slate-700">
                      <div className="font-semibold text-slate-900 mb-1">{slide.slide_title}</div>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {slide.bullet_points.map((b, idx) => (
                          <li key={idx}>{b}</li>
                        ))}
                      </ul>
                      {slide.on_screen_question && (
                        <div className="mt-1.5 text-[#0068B5] italic">
                          “{slide.on_screen_question}”
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top sfi-table-cell text-slate-700 space-y-2.5">
                      <ul className="list-disc pl-4 space-y-1">
                        {slide.educator_script_actions.map((act, idx) => (
                          <li key={idx}>{act}</li>
                        ))}
                      </ul>
                      {slide.guiding_questions && slide.guiding_questions.length > 0 && (
                        <div className="pt-1.5 border-t border-slate-200 text-[9pt]">
                          <span className="font-semibold text-[#0068B5]">Pertanyaan Pemantik: </span>
                          {slide.guiding_questions.join(' · ')}
                        </div>
                      )}

                      {/* Kotak Callout Bergaris Tipis dengan Ikon Garis Kepala Sirkuit Intel SFI */}
                      {slide.sfi_callout_type && slide.sfi_callout_type !== 'NONE' && (
                        <div className="flex items-start gap-3 border border-[#00A3E0] bg-white px-3 py-2.5 mt-2">
                          <SfiCircuitHeadIcon
                            variant={slide.sfi_callout_type}
                            className="w-10 h-10 shrink-0 mt-0.5"
                          />
                          <div className="min-w-0 text-[8.5pt] leading-[1.4] text-slate-700">
                            <div className="font-semibold text-[#0068B5]">
                              {formatSfiCalloutLabel(
                                slide.sfi_callout_type,
                                slide.sfi_callout_title,
                                metadata.topics
                              )}
                            </div>
                            <p className="mt-0.5">{slide.sfi_callout_text}</p>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <SfiContentPageFooter
            pageNumber={4}
            coverImage={media.coverImage}
            primaryTopic={primaryTopic}
            primaryHex={primaryHex}
          />
        </article>

        {/* ================= HALAMAN 5: 4. TIPS PEMECAHAN MASALAH ================= */}
        <article className="sfi-a4-page shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          <SfiContentPageHeader pkg={pkg} chapterTitle="4. Tips Pemecahan Masalah" />

          <div className="px-10 py-7 flex-1">
            <h3 className="text-[12pt] font-semibold text-[#0068B5] pb-1.5 border-b border-[#00A3E0] mb-4">
              Kesalahan &amp; Masalah Umum
            </h3>
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="w-[7%] bg-[#0068B5] text-white text-left px-3 py-2.5 sfi-table-header">
                    No.
                  </th>
                  <th className="w-[29%] bg-[#0068B5] text-white text-left px-3 py-2.5 sfi-table-header">
                    Masalah
                  </th>
                  <th className="w-[28%] bg-[#0068B5] text-white text-left px-3 py-2.5 sfi-table-header">
                    Kemungkinan Penyebab
                  </th>
                  <th className="w-[36%] bg-[#0068B5] text-white text-left px-3 py-2.5 sfi-table-header">
                    Solusi Operasional
                  </th>
                </tr>
              </thead>
              <tbody>
                {section_4_troubleshooting.map((item) => (
                  <tr key={item.item_number} className="border-b border-[#00A3E0]">
                    <td className="px-3 py-3.5 align-top sfi-table-cell font-mono tabular-nums font-semibold text-[#0068B5]">
                      {item.item_number}
                    </td>
                    <td className="px-3 py-3.5 align-top sfi-table-cell font-medium text-slate-900">
                      {item.problem}
                    </td>
                    <td className="px-3 py-3.5 align-top sfi-table-cell text-slate-700">
                      {item.possible_cause}
                    </td>
                    <td className="px-3 py-3.5 align-top sfi-table-cell text-slate-700">
                      {item.resolution}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <SfiContentPageFooter
            pageNumber={5}
            coverImage={media.coverImage}
            primaryTopic={primaryTopic}
            primaryHex={primaryHex}
          />
        </article>

        {/* ================= HALAMAN 6: 5. RUBRIK PENILAIAN ================= */}
        <article className="sfi-a4-page sfi-a4-flow-sheet shadow-sm border border-slate-200 flex flex-col overflow-hidden">
          <SfiContentPageHeader pkg={pkg} chapterTitle="5. Rubrik Penilaian" />

          <div className="px-10 py-7 flex-1 flex flex-col justify-between gap-6">
            {/* Tabel Rubrik 5 Kolom dengan Gradasi Biru Bertingkat */}
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th
                    className="w-[16%] text-white text-center px-2.5 py-2.5 sfi-table-header"
                    style={{ backgroundColor: '#00A3E0' }}
                  >
                    Fokus
                  </th>
                  <th
                    className="w-[21%] text-white text-left px-3 py-2.5 sfi-table-header"
                    style={{ backgroundColor: '#0077C8' }}
                  >
                    Hasil Pembelajaran
                  </th>
                  <th
                    className="w-[21%] text-white text-left px-3 py-2.5 sfi-table-header"
                    style={{ backgroundColor: '#005A9E' }}
                  >
                    Mendekati Harapan
                  </th>
                  <th
                    className="w-[21%] text-white text-left px-3 py-2.5 sfi-table-header"
                    style={{ backgroundColor: '#00427A' }}
                  >
                    Memenuhi Ekspektasi
                  </th>
                  <th
                    className="w-[21%] text-white text-left px-3 py-2.5 sfi-table-header"
                    style={{ backgroundColor: '#002B54' }}
                  >
                    Melebihi Ekspektasi
                  </th>
                </tr>
              </thead>
              <tbody>
                {section_5_assessment_rubric.map((row, idx) => (
                  <tr key={idx} className="border-b border-[#00A3E0]">
                    {/* Kolom 1: Fokus + Ikon SVG Keterampilan di bawah judul */}
                    <td className="px-2.5 py-4 align-top text-center border-r border-slate-200 bg-[#F8FBFD]">
                      <div className="text-[9pt] font-semibold text-[#0068B5] leading-snug">
                        {row.skill_focus}
                      </div>
                      <div className="mt-2.5 flex justify-center">
                        <SfiRubricSkillIcon skillFocus={row.skill_focus} className="w-10 h-10" />
                      </div>
                    </td>
                    {/* Kolom 2: Hasil Pembelajaran */}
                    <td className="px-3 py-3.5 align-top text-[9pt] leading-[1.45] text-slate-800 border-r border-slate-200">
                      {row.learning_outcome}
                    </td>
                    {/* Kolom 3: Mendekati Harapan */}
                    <td className="px-3 py-3.5 align-top text-[9pt] leading-[1.45] text-slate-700 border-r border-slate-200">
                      {row.approaching_expectations}
                    </td>
                    {/* Kolom 4: Memenuhi Ekspektasi */}
                    <td className="px-3 py-3.5 align-top text-[9pt] leading-[1.45] text-slate-700 border-r border-slate-200">
                      {row.meets_expectations}
                    </td>
                    {/* Kolom 5: Melebihi Ekspektasi */}
                    <td className="px-3 py-3.5 align-top text-[9pt] leading-[1.45] text-slate-700">
                      {row.exceeds_expectations}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Kotak Disclaimer Resmi Intel (Abu-Abu) & Badge "Intel® Skills for Innovation" */}
            <div className="sfi-avoid-break bg-[#EDEDED] border border-slate-300 p-4 flex items-center justify-between gap-4">
              <div className="text-[7.5pt] leading-[1.4] text-slate-600 space-y-1">
                <p className="font-semibold text-slate-700">
                  Pemberitahuan &amp; Penafian Resmi Program Intel® Skills for Innovation (SFI)
                </p>
                <p>
                  Teknologi dan perangkat lunak Intel mungkin memerlukan perangkat keras, perangkat lunak, atau aktivasi layanan yang sesuai. Tidak ada produk atau komponen yang sepenuhnya aman. Biaya dan hasil pembelajaran dapat bervariasi sesuai konteks kelas dan kesiapan fasilitas sekolah.
                </p>
                <p>
                  © Intel Corporation. Intel, logo Intel, Intel® Skills for Innovation, dan merek Intel lainnya adalah merek dagang Intel Corporation atau anak perusahaannya. Nama dan merek lain mungkin diklaim sebagai milik pihak lain.
                </p>
              </div>
              <IntelSfiProgramBadge />
            </div>
          </div>

          <SfiContentPageFooter
            pageNumber={6}
            coverImage={media.coverImage}
            primaryTopic={primaryTopic}
            primaryHex={primaryHex}
          />
        </article>
      </div>
    </div>
  );
}
