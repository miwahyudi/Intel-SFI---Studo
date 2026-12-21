import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  MessageSquare,
  Presentation,
  Printer,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  getTopicMeta,
  type SfiModulePackageV2,
  type SfiTeacherDeckSlide,
  type SlideMediaMap,
} from '../types/sfi';
import {
  IntelWordmark,
  SfiDefaultCoverArt,
  SfiStopwatchIcon,
  SfiSubjectIcon,
  SfiTopicIcon,
} from './SfiIcons';

interface TeacherDeckTabProps {
  pkg: SfiModulePackageV2;
  media: SlideMediaMap;
  activeSlideIndex: number;
  onSelectSlideIndex: (index: number) => void;
  onUploadSlideImage: (slideNumber: number, dataUrl: string | undefined) => void;
  onRegenerateStage2: (instruction: string) => Promise<void>;
  isRegenerating: boolean;
  onPrintDeck: () => void;
  onExportGoogleSlides?: () => void;
}

export function SlideCanvas16x9({
  pkg,
  slide,
  media,
}: {
  pkg: SfiModulePackageV2;
  slide: SfiTeacherDeckSlide;
  media: SlideMediaMap;
}) {
  const { metadata } = pkg;
  const primaryTopic = metadata.topics[0];
  const primaryHex = metadata.theme_styling.primary_topic_hex || '#0068B5';
  const customSlideImg = media.slideImages[slide.slide_number];

  // Layout 1: TITLE_COVER matching Teacher_Deck_Plant_Food_V1.4_id_1
  if (slide.layout_type === 'TITLE_COVER') {
    return (
      <div className="relative w-full aspect-video bg-white overflow-hidden flex flex-col border border-slate-200 select-none">
        {/* Top Segmented Color Bar */}
        <div className="flex w-full text-white text-[11px] sm:text-xs leading-none shrink-0 z-10">
          <div
            className="px-4 py-2 font-medium shrink-0"
            style={{ backgroundColor: metadata.theme_styling.age_badge_hex }}
          >
            {metadata.age_group}
          </div>
          {metadata.topics.map((t, idx) => (
            <div
              key={`${t.topic_name}-${idx}`}
              className="px-3 py-2 flex-1 text-center truncate"
              style={{ backgroundColor: getTopicMeta(t.topic_name).hex }}
            >
              {t.topic_name} | {t.sub_skill}
            </div>
          ))}
        </div>

        {/* Cover Split Body */}
        <div className="relative flex-1 flex">
          {/* Left 72% Cover Image fading cleanly into right white panel */}
          <div className="relative w-[74%] h-full overflow-hidden">
            {customSlideImg || media.coverImage ? (
              <img
                src={customSlideImg || media.coverImage}
                alt={slide.slide_title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <SfiDefaultCoverArt
                topicName={primaryTopic?.topic_name ?? 'Pemikiran Komputasional'}
                primaryHex={primaryHex}
              />
            )}
            <div className="absolute inset-y-0 right-0 w-36 bg-gradient-to-l from-white via-white/85 to-transparent" />
          </div>

          {/* Right White Metadata Panel */}
          <div className="w-[26%] bg-white flex flex-col justify-end items-end px-6 pb-6 pt-28 gap-5 z-10">
            <div className="flex items-center gap-2.5 text-[#0068B5]">
              <span className="text-sm sm:text-base font-light text-right">
                {metadata.specific_subjects.join(', ')}
              </span>
              <SfiSubjectIcon subjectArea={metadata.subject_area} className="w-7 h-7 shrink-0" />
            </div>
            <div className="flex items-center gap-2.5 text-[#0068B5]">
              <span className="text-sm sm:text-base font-normal tabular-nums">
                {metadata.total_duration_minutes} menit
              </span>
              <SfiStopwatchIcon className="w-7 h-7 text-[#00A3E0] shrink-0" />
            </div>
            <div className="pt-2">
              <IntelWordmark color="#334155" />
            </div>
          </div>

          {/* Overlapping Cyan-Bordered Translucent Title Box */}
          <div
            className="absolute right-[7%] top-[16%] w-[39%] px-6 py-5 backdrop-blur-[2px] z-20"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.85)',
              border: '2.5px solid #00A3E0',
            }}
          >
            <h3 className="text-2xl sm:text-3xl lg:text-4xl font-light leading-tight text-[#0068B5] tracking-tight">
              {slide.slide_title}
            </h3>
          </div>
        </div>
      </div>
    );
  }

  // Layout 2: SECTION_DIVIDER
  if (slide.layout_type === 'SECTION_DIVIDER') {
    return (
      <div
        className="relative w-full aspect-video overflow-hidden flex flex-col justify-between p-10 text-white border border-slate-200"
        style={{
          background: `linear-gradient(135deg, #00285A 0%, ${primaryHex} 100%)`,
        }}
      >
        <div className="text-xs font-medium tracking-wide text-sky-200">
          {metadata.title} · Fase {slide.phase}
        </div>
        <div className="max-w-2xl space-y-4">
          <div className="w-16 h-1 bg-[#00A3E0]" />
          <h3 className="text-3xl sm:text-4xl font-light leading-tight">{slide.slide_title}</h3>
          <ul className="space-y-2 text-sm sm:text-base text-sky-100/95">
            {slide.bullet_points.map((b, idx) => (
              <li key={idx}>• {b}</li>
            ))}
          </ul>
        </div>
        <div className="flex items-center justify-between text-xs text-sky-100/80">
          <IntelWordmark color="#FFFFFF" />
          <span className="font-mono tabular-nums">{slide.slide_number}</span>
        </div>
      </div>
    );
  }

  // Layout 3: SFI_PILLAR_CLOSING
  if (slide.layout_type === 'SFI_PILLAR_CLOSING') {
    return (
      <div className="relative w-full aspect-video bg-white overflow-hidden flex flex-col border border-slate-200">
        <div className="flex w-full h-2">
          <div className="w-1/4" style={{ backgroundColor: metadata.theme_styling.age_badge_hex }} />
          {metadata.topics.map((t, i) => (
            <div key={i} className="flex-1" style={{ backgroundColor: getTopicMeta(t.topic_name).hex }} />
          ))}
        </div>
        <div className="flex-1 px-10 py-8 flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-[#0068B5] mb-1">
              Intel® Skills for Innovation
            </div>
            <h3 className="text-2xl sm:text-3xl font-light text-slate-900">{slide.slide_title}</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-4">
            {metadata.topics.map((topic, idx) => {
              const tMeta = getTopicMeta(topic.topic_name);
              return (
                <div
                  key={idx}
                  className="rounded-lg p-4 text-white flex flex-col justify-between"
                  style={{ backgroundColor: tMeta.hex }}
                >
                  <SfiTopicIcon iconKey={topic.icon_key} className="w-7 h-7 mb-3" />
                  <div>
                    <div className="text-sm font-semibold">{topic.topic_name}</div>
                    <div className="text-xs opacity-90 mt-0.5">{topic.sub_skill}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700">
            {slide.bullet_points.map((b, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-[#0068B5] mt-1">▪</span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-[#F4F5F7] px-8 py-2.5 flex items-center justify-end gap-5 text-xs text-slate-600">
          <IntelWordmark color="#334155" />
          <span className="font-mono tabular-nums">{slide.slide_number}</span>
        </div>
      </div>
    );
  }

  // Standard Clean Content Layouts (matching Teacher_Deck_Plant_Food_V1.4_id_2)
  const hasVisualPanel =
    Boolean(customSlideImg) ||
    Boolean(slide.formula_or_code_snippet) ||
    slide.layout_type === 'STEP_BY_STEP_TUTORIAL' ||
    slide.layout_type === 'CODE_WALKTHROUGH' ||
    slide.layout_type === 'SCENARIO_DISCUSSION';

  return (
    <div className="relative w-full aspect-video bg-white overflow-hidden flex flex-col border border-slate-200">
      <div className="flex-1 flex min-h-0">
        {/* Main Content Canvas */}
        <div className="flex-1 px-9 py-7 flex flex-col min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-medium text-[#0068B5]">
              {slide.phase}
              {slide.branch_track !== 'ALL' &&
                ` · ${slide.branch_track === 'OPTION_1_NON_TECH' ? 'Opsi 1 (Non-Tech)' : 'Opsi 2 (Tech)'}`}
            </span>
            <span className="text-[10px] font-mono text-slate-400">{slide.layout_type}</span>
          </div>

          <h3 className="text-2xl sm:text-[26px] font-light text-slate-800 leading-snug mb-5">
            {slide.slide_title}
          </h3>

          <div className={`flex-1 grid gap-6 min-h-0 ${hasVisualPanel ? 'grid-cols-12' : 'grid-cols-1'}`}>
            <div className={`${hasVisualPanel ? 'col-span-7' : 'col-span-1'} flex flex-col justify-between`}>
              <ul className="space-y-3 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                {slide.bullet_points.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="inline-block w-1.5 h-1.5 bg-slate-600 mt-2 shrink-0" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              {slide.on_screen_question && (
                <div className="mt-4 rounded-lg bg-sky-50 border border-sky-200 px-4 py-2.5 text-xs sm:text-sm text-[#004A86] font-medium">
                  {slide.on_screen_question}
                </div>
              )}
            </div>

            {hasVisualPanel && (
              <div className="col-span-5 flex flex-col justify-center min-h-0">
                {customSlideImg ? (
                  <img
                    src={customSlideImg}
                    alt={slide.slide_title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full max-h-[240px] object-contain rounded-lg border border-slate-200 bg-slate-50"
                  />
                ) : slide.formula_or_code_snippet ? (
                  <pre className="w-full max-h-[235px] overflow-auto rounded-lg bg-[#0F172A] text-slate-100 p-3.5 text-[11px] leading-relaxed font-mono">
                    {slide.formula_or_code_snippet}
                  </pre>
                ) : (
                  <div className="w-full h-full min-h-[160px] rounded-lg border border-dashed border-slate-300 bg-slate-50/80 p-4 flex flex-col items-center justify-center text-center gap-2">
                    <ImagePlus className="w-6 h-6 text-[#00A3E0]" />
                    <div className="text-[11px] font-semibold text-slate-700">
                      Area Screenshot / Diagram Slide
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-4">
                      {slide.visual_placeholder_description ||
                        'Unggah tangkapan layar aplikasi atau ilustrasi pendukung di tombol atas.'}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Subtle Light Gray Right Rail matching Teacher_Deck_Plant_Food_V1.4_id_2 */}
        <div className="w-5 bg-[#F2F3F5] shrink-0" />
      </div>

      {/* Bottom Footer Strip matching Reference */}
      <div className="bg-[#F4F5F7] px-8 py-2.5 flex items-center justify-between text-xs text-slate-600 shrink-0">
        <span className="text-[11px] text-slate-500 truncate">{metadata.title}</span>
        <div className="flex items-center gap-5 shrink-0">
          <IntelWordmark color="#334155" />
          <span className="font-mono tabular-nums text-slate-700">{slide.slide_number}</span>
        </div>
      </div>
    </div>
  );
}

export function TeacherDeckPrintSlide({
  pkg,
  slide,
  media,
  includeSpeakerNotes = true,
  compact = false,
}: {
  pkg: SfiModulePackageV2;
  slide: SfiTeacherDeckSlide;
  media: SlideMediaMap;
  includeSpeakerNotes?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      <SlideCanvas16x9 pkg={pkg} slide={slide} media={media} />
      {includeSpeakerNotes && (
        <div
          className={`border border-slate-300 rounded bg-slate-50 ${
            compact ? 'p-2.5 text-[8.5pt]' : 'p-3 text-[9pt]'
          }`}
        >
          <div className="font-bold text-[#0068B5] mb-1">
            Speaker Notes — Slide {slide.slide_number}: {slide.slide_title}
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
            {slide.educator_script_actions.map((act, idx) => (
              <li key={idx}>{act}</li>
            ))}
          </ul>
          {slide.guiding_questions && slide.guiding_questions.length > 0 && (
            <div className="mt-1.5 pt-1.5 border-t border-slate-200 text-slate-600">
              <strong className="text-[#0068B5]">Pertanyaan Pemantik: </strong>
              {slide.guiding_questions.join(' · ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function TeacherDeckTab({
  pkg,
  media,
  activeSlideIndex,
  onSelectSlideIndex,
  onUploadSlideImage,
  onRegenerateStage2,
  isRegenerating,
  onPrintDeck,
  onExportGoogleSlides,
}: TeacherDeckTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showRegenBox, setShowRegenBox] = useState(false);
  const [regenPrompt, setRegenPrompt] = useState('');

  const slides = pkg.teacher_deck_slides;
  const safeIndex = Math.max(0, Math.min(slides.length - 1, activeSlideIndex));
  const currentSlide = slides[safeIndex];

  const handleUploadImage = (file: File | undefined) => {
    if (!file || !currentSlide) return;
    if (!file.type.startsWith('image/')) return;
    if (file.size > 6 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadSlideImage(currentSlide.slide_number, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunRegen = async () => {
    await onRegenerateStage2(regenPrompt.trim());
    setRegenPrompt('');
    setShowRegenBox(false);
  };

  if (!currentSlide) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
          Status: NOT_GENERATED
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-slate-900">
            Teacher Deck (16:9) Belum Di-Generate
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
            Panduan Pendidik (Tahap 1) sudah siap. Anda dapat membuat Teacher Deck 16:9 secara on-demand (1 panggilan AI) tanpa mengulang Tahap 1.
          </p>
        </div>
        <div>
          <button
            type="button"
            disabled={isRegenerating}
            onClick={() => void onRegenerateStage2('Bangun Teacher Deck 16:9 sinkron 100% dengan Panduan Pendidik Tahap 1.')}
            className="px-4 py-2.5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2"
          >
            {isRegenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Presentation className="w-4 h-4" />}
            {isRegenerating ? 'Menyusun Teacher Deck...' : 'Buat Teacher Deck Sekarang (1 Panggilan AI)'}
          </button>
        </div>
      </div>
    );
  }

  const hasCustomImage = Boolean(media.slideImages[currentSlide.slide_number]);

  return (
    <div className="space-y-5">
      {/* Contextual Non-Print Controls */}
      <div className="no-print bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">Teacher Deck (16:9 + Speaker Notes)</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Slide {currentSlide.slide_number} / {slides.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleUploadImage(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0068B5] bg-white text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#0068B5]" />
            {hasCustomImage ? 'Ganti Screenshot Slide' : 'Upload Screenshot Slide'}
          </button>
          {hasCustomImage && (
            <button
              type="button"
              onClick={() => onUploadSlideImage(currentSlide.slide_number, undefined)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs text-slate-600 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus Gambar
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRegenBox((v) => !v)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0068B5] bg-white text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#0068B5] ${isRegenerating ? 'animate-spin' : ''}`} />
            Regenerasi AI Tahap 2
          </button>
          {onExportGoogleSlides && (
            <button
              type="button"
              onClick={onExportGoogleSlides}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0068B5] bg-white text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Presentation className="w-3.5 h-3.5 text-[#0068B5]" />
              Export ke Google Slides
            </button>
          )}
          <button
            type="button"
            onClick={onPrintDeck}
            className="px-3 py-1.5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Deck 16:9
          </button>
        </div>
      </div>

      {showRegenBox && (
        <div className="no-print bg-white border border-sky-200 rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-semibold text-slate-900">
            Revisi Teacher Deck (Tahap 2) dengan AI
          </div>
          <textarea
            rows={2}
            value={regenPrompt}
            onChange={(e) => setRegenPrompt(e.target.value)}
            placeholder="Contoh: Perkaya pertanyaan pemantik diskusi kelas atau ubah potongan kode menjadi lebih ramah pemula..."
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
              Terapkan Revisi Tahap 2
            </button>
          </div>
        </div>
      )}

      {/* Interactive Deck Workspace (Hidden during print; full slide stack prints below) */}
      <div className="no-print grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Slide Filmstrip Navigator */}
        <div className="xl:col-span-3 bg-white border border-slate-200 rounded-xl p-3 max-h-[680px] overflow-y-auto space-y-2">
          <div className="text-xs font-semibold text-slate-700 px-1 pb-1 border-b border-slate-100">
            Daftar Slide ({slides.length})
          </div>
          {slides.map((s, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={s.slide_number}
                type="button"
                onClick={() => onSelectSlideIndex(idx)}
                className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                  active
                    ? 'border-[#0068B5] bg-sky-50/70'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-semibold text-[#0068B5] tabular-nums">
                    Slide {s.slide_number}
                  </span>
                  <span className="text-slate-500 truncate">{s.phase}</span>
                </div>
                <div className="text-xs font-medium text-slate-900 mt-1 line-clamp-2">
                  {s.slide_title}
                </div>
                <div className="text-[10px] text-slate-500 mt-1 flex items-center justify-between">
                  <span className="truncate">{s.layout_type}</span>
                  {media.slideImages[s.slide_number] && (
                    <span className="text-[#0068B5] font-medium shrink-0">Ada Gambar</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Active 16:9 Stage + Speaker Notes */}
        <div className="xl:col-span-9 space-y-4">
          <div className="rounded-xl overflow-hidden shadow-sm">
            <SlideCanvas16x9 pkg={pkg} slide={currentSlide} media={media} />
          </div>

          {/* Slide Step Controls */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              disabled={safeIndex <= 0}
              onClick={() => onSelectSlideIndex(safeIndex - 1)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
            >
              <ChevronLeft className="w-4 h-4" />
              Slide Sebelumnya
            </button>
            <div className="text-xs font-mono tabular-nums text-slate-600">
              Slide {currentSlide.slide_number} dari {slides.length} · {currentSlide.phase}
            </div>
            <button
              type="button"
              disabled={safeIndex >= slides.length - 1}
              onClick={() => onSelectSlideIndex(safeIndex + 1)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
            >
              Slide Berikutnya
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Speaker Notes Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#0068B5]" />
                <h4 className="text-sm font-semibold text-slate-900">
                  Speaker Notes — Slide {currentSlide.slide_number}
                </h4>
              </div>
              {currentSlide.sfi_callout_type && currentSlide.sfi_callout_type !== 'NONE' && (
                <span className="text-xs font-semibold text-[#0068B5]">
                  SFI {currentSlide.sfi_callout_type}: {currentSlide.sfi_callout_title}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <h5 className="text-xs font-semibold text-slate-700 mb-2">
                  Skrip &amp; Aksi Pendidik
                </h5>
                <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                  {currentSlide.educator_script_actions.map((act, idx) => (
                    <li key={idx}>{act}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                {currentSlide.guiding_questions && currentSlide.guiding_questions.length > 0 && (
                  <div>
                    <h5 className="text-xs font-semibold text-slate-700 mb-1.5">
                      Pertanyaan Pemantik
                    </h5>
                    <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                      {currentSlide.guiding_questions.map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {currentSlide.sfi_callout_type &&
                  currentSlide.sfi_callout_type !== 'NONE' &&
                  currentSlide.sfi_callout_text && (
                    <div className="rounded-lg bg-sky-50 border border-sky-200 p-3 text-xs text-slate-800">
                      <div className="font-semibold text-[#0068B5] mb-0.5">
                        Sorotan {currentSlide.sfi_callout_type}: {currentSlide.sfi_callout_title}
                      </div>
                      <p className="leading-relaxed">{currentSlide.sfi_callout_text}</p>
                    </div>
                  )}

                {currentSlide.visual_placeholder_description && (
                  <div className="text-xs text-slate-500 pt-1">
                    <strong className="text-slate-700">Saran Visual: </strong>
                    {currentSlide.visual_placeholder_description}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Print-Only Complete Slide Deck Stack (Landscape A4 with Speaker Notes) */}
      <div className="print-only sfi-deck-print-root space-y-6">
        {slides.map((slide) => (
          <div key={slide.slide_number} className="sfi-slide-print-sheet space-y-3">
            <SlideCanvas16x9 pkg={pkg} slide={slide} media={media} />
            <div className="border border-slate-300 rounded p-3 text-[9pt] bg-slate-50">
              <div className="font-bold text-[#0068B5] mb-1">
                Speaker Notes — Slide {slide.slide_number}: {slide.slide_title}
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                {slide.educator_script_actions.map((act, idx) => (
                  <li key={idx}>{act}</li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
