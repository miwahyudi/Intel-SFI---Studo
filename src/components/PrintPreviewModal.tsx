import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Check,
  ClipboardList,
  Columns2,
  Eye,
  LayoutGrid,
  Presentation,
  Printer,
  Rows3,
  Square,
  X,
} from 'lucide-react';
import type { SfiModulePackageV2, SlideMediaMap } from '../types/sfi';
import { EDUCATOR_GUIDE_PAGES, EducatorGuidePage } from './EducatorGuideTab';
import { TeacherDeckPrintSlide } from './TeacherDeckTab';
import { getWorksheetPrintSections, StudentWorksheetDocument } from './StudentWorksheetTab';

export type PrintArtifactKind = 'educator' | 'deck' | 'worksheet';
type PaperOrientation = 'portrait' | 'landscape';
type MarginPresetMm = 0 | 8 | 14;
type DeckSlidesPerPage = 1 | 2;
type PreviewViewMode = 'scroll' | 'grid';

interface PrintPreviewModalProps {
  isOpen: boolean;
  initialArtifact: PrintArtifactKind;
  pkg: SfiModulePackageV2;
  media: SlideMediaMap;
  onClose: () => void;
  onJumpToSlide?: (slideNumber: number) => void;
}

const DYNAMIC_PRINT_STYLE_ID = 'sfi-dynamic-print-page';

// 96 DPI reference pixel dimensions for A4 (210mm x 297mm)
const A4_PORTRAIT_PX = { width: 794, height: 1123 };
const A4_LANDSCAPE_PX = { width: 1123, height: 794 };
const MM_TO_PX = 96 / 25.4;

function parseNumericRangeInput(input: string, maxNumber: number): number[] | null {
  const cleaned = input.trim();
  if (!cleaned) return null;

  const result = new Set<number>();
  const tokens = cleaned.split(',').map((t) => t.trim()).filter(Boolean);
  if (tokens.length === 0) return null;

  for (const token of tokens) {
    if (token.includes('-')) {
      const parts = token.split('-').map((p) => p.trim());
      if (parts.length !== 2) return null;
      const start = Number(parts[0]);
      const end = Number(parts[1]);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < 1) {
        return null;
      }
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      for (let n = lo; n <= hi; n++) {
        if (n >= 1 && n <= maxNumber) {
          result.add(n);
        }
      }
    } else {
      const num = Number(token);
      if (!Number.isInteger(num) || num < 1 || num > maxNumber) {
        return null;
      }
      result.add(num);
    }
  }

  return Array.from(result).sort((a, b) => a - b);
}

function formatRangeSummary(numbers: number[]): string {
  if (numbers.length === 0) return 'Tidak ada';
  const sorted = [...numbers].sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      ranges.push(start === prev ? `${start}` : `${start}-${prev}`);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}-${prev}`);
  return ranges.join(', ');
}

function ScaledPreviewSheet({
  orientation,
  marginMm,
  scale,
  children,
}: {
  orientation: PaperOrientation;
  marginMm: MarginPresetMm;
  scale: number;
  children: React.ReactNode;
}) {
  const sheetDim = orientation === 'landscape' ? A4_LANDSCAPE_PX : A4_PORTRAIT_PX;
  const padPx = Math.round(marginMm * MM_TO_PX);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [contentHeight, setContentHeight] = useState(sheetDim.height);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.max(sheetDim.height, el.scrollHeight);
      setContentHeight(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [sheetDim.height, sheetDim.width, padPx, children]);

  const scaledWidth = Math.round(sheetDim.width * scale);
  const scaledHeight = Math.round(contentHeight * scale);

  return (
    <div
      className="relative mx-auto bg-white shadow-md ring-1 ring-slate-300/90 overflow-hidden"
      style={{
        width: `${scaledWidth}px`,
        height: `${scaledHeight}px`,
      }}
    >
      <div
        ref={innerRef}
        className="sfi-preview-sheet-inner origin-top-left bg-white box-border"
        style={{
          width: `${sheetDim.width}px`,
          minHeight: `${sheetDim.height}px`,
          padding: `${padPx}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function PrintPreviewModal({
  isOpen,
  initialArtifact,
  pkg,
  media,
  onClose,
  onJumpToSlide,
}: PrintPreviewModalProps) {
  const [artifact, setArtifact] = useState<PrintArtifactKind>(initialArtifact);
  const [orientation, setOrientation] = useState<PaperOrientation>(
    initialArtifact === 'deck' ? 'landscape' : 'portrait'
  );
  const [marginMm, setMarginMm] = useState<MarginPresetMm>(
    initialArtifact === 'deck' ? 8 : 0
  );
  const [includeSpeakerNotes, setIncludeSpeakerNotes] = useState(true);
  const [slidesPerPage, setSlidesPerPage] = useState<DeckSlidesPerPage>(1);
  const [zoomPercent, setZoomPercent] = useState<number>(
    initialArtifact === 'deck' ? 68 : 65
  );
  const [viewMode, setViewMode] = useState<PreviewViewMode>('scroll');
  const [onlyShowSelected, setOnlyShowSelected] = useState(true);
  const [rangeInput, setRangeInput] = useState('');
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [isPrintingNow, setIsPrintingNow] = useState(false);

  const worksheetSections = useMemo(() => getWorksheetPrintSections(pkg), [pkg]);
  const allEducatorPageNums = useMemo(
    () => EDUCATOR_GUIDE_PAGES.map((p) => p.pageNumber),
    []
  );
  const allSlideNumbers = useMemo(
    () => pkg.teacher_deck_slides.map((s) => s.slide_number),
    [pkg.teacher_deck_slides]
  );
  const allWorksheetSectionIds = useMemo(
    () => worksheetSections.map((s) => s.id),
    [worksheetSections]
  );

  const [selectedEducatorPages, setSelectedEducatorPages] = useState<number[]>(allEducatorPageNums);
  const [selectedSlideNumbers, setSelectedSlideNumbers] = useState<number[]>(allSlideNumbers);
  const [selectedWorksheetSections, setSelectedWorksheetSections] =
    useState<string[]>(allWorksheetSectionIds);

  const previewScrollRef = useRef<HTMLDivElement | null>(null);

  // Sync defaults whenever the modal opens or module changes
  useEffect(() => {
    if (!isOpen) return;
    setArtifact(initialArtifact);
    setOrientation(initialArtifact === 'deck' ? 'landscape' : 'portrait');
    setMarginMm(initialArtifact === 'deck' ? 8 : 0);
    setZoomPercent(initialArtifact === 'deck' ? 68 : 65);
    setViewMode('scroll');
    setOnlyShowSelected(true);
    setRangeInput('');
    setRangeError(null);
    setSelectedEducatorPages(allEducatorPageNums);
    setSelectedSlideNumbers(allSlideNumbers);
    setSelectedWorksheetSections(allWorksheetSectionIds);
  }, [
    isOpen,
    initialArtifact,
    allEducatorPageNums,
    allSlideNumbers,
    allWorksheetSectionIds,
  ]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Cleanup custom print classes/styles after print or unmount
  useEffect(() => {
    const cleanupPrintClasses = () => {
      document.body.classList.remove('sfi-custom-print-active', 'sfi-print-landscape');
      setIsPrintingNow(false);
    };
    window.addEventListener('afterprint', cleanupPrintClasses);
    return () => {
      window.removeEventListener('afterprint', cleanupPrintClasses);
      cleanupPrintClasses();
      const styleEl = document.getElementById(DYNAMIC_PRINT_STYLE_ID);
      if (styleEl) styleEl.remove();
    };
  }, []);

  if (!isOpen) return null;

  const handleSwitchArtifact = (next: PrintArtifactKind) => {
    setArtifact(next);
    setRangeInput('');
    setRangeError(null);
    if (next === 'deck') {
      setOrientation('landscape');
      setMarginMm(8);
      setZoomPercent(68);
    } else {
      setOrientation('portrait');
      setMarginMm(0);
      setZoomPercent(65);
    }
    previewScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Selection togglers
  const toggleEducatorPage = (pageNum: number) => {
    setSelectedEducatorPages((prev) =>
      prev.includes(pageNum)
        ? prev.filter((p) => p !== pageNum)
        : [...prev, pageNum].sort((a, b) => a - b)
    );
  };

  const toggleSlideNumber = (slideNum: number) => {
    setSelectedSlideNumbers((prev) =>
      prev.includes(slideNum)
        ? prev.filter((s) => s !== slideNum)
        : [...prev, slideNum].sort((a, b) => a - b)
    );
  };

  const toggleWorksheetSection = (sectionId: string) => {
    setSelectedWorksheetSections((prev) =>
      prev.includes(sectionId) ? prev.filter((id) => id !== sectionId) : [...prev, sectionId]
    );
  };

  const handleSelectAll = () => {
    setRangeError(null);
    if (artifact === 'educator') setSelectedEducatorPages(allEducatorPageNums);
    else if (artifact === 'deck') setSelectedSlideNumbers(allSlideNumbers);
    else setSelectedWorksheetSections(allWorksheetSectionIds);
  };

  const handleClearAll = () => {
    setRangeError(null);
    if (artifact === 'educator') setSelectedEducatorPages([]);
    else if (artifact === 'deck') setSelectedSlideNumbers([]);
    else setSelectedWorksheetSections([]);
  };

  const handleSelectDeckPhase = (phase: string) => {
    const matched = pkg.teacher_deck_slides
      .filter((s) => s.phase.toLowerCase() === phase.toLowerCase())
      .map((s) => s.slide_number);
    setSelectedSlideNumbers(matched);
    setRangeError(null);
  };

  const handleApplyRange = (e: React.FormEvent) => {
    e.preventDefault();
    const maxNum =
      artifact === 'educator'
        ? EDUCATOR_GUIDE_PAGES.length
        : pkg.teacher_deck_slides.length;
    const parsed = parseNumericRangeInput(rangeInput, maxNum);
    if (!parsed || parsed.length === 0) {
      setRangeError(`Format rentang tidak valid. Gunakan angka 1–${maxNum}, misal: 1-3, ${maxNum}`);
      return;
    }
    setRangeError(null);
    if (artifact === 'educator') {
      setSelectedEducatorPages(parsed);
    } else if (artifact === 'deck') {
      const validSlides = parsed.filter((n) => allSlideNumbers.includes(n));
      setSelectedSlideNumbers(validSlides);
    }
  };

  const scrollToPreviewItem = (elementId: string) => {
    const target = document.getElementById(elementId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Filtered items for display & print
  const selectedSlidesList = pkg.teacher_deck_slides.filter((s) =>
    selectedSlideNumbers.includes(s.slide_number)
  );
  const previewEducatorPages = onlyShowSelected
    ? EDUCATOR_GUIDE_PAGES.filter((p) => selectedEducatorPages.includes(p.pageNumber))
    : EDUCATOR_GUIDE_PAGES;
  const previewDeckSlides = onlyShowSelected
    ? selectedSlidesList
    : pkg.teacher_deck_slides;

  // Group slides into pairs when slidesPerPage === 2
  const groupedPrintSlides: (typeof selectedSlidesList)[] = [];
  if (slidesPerPage === 2) {
    for (let i = 0; i < selectedSlidesList.length; i += 2) {
      groupedPrintSlides.push(selectedSlidesList.slice(i, i + 2));
    }
  }

  const activeSelectedCount =
    artifact === 'educator'
      ? selectedEducatorPages.length
      : artifact === 'deck'
        ? selectedSlideNumbers.length
        : selectedWorksheetSections.length;

  const totalSelectableCount =
    artifact === 'educator'
      ? EDUCATOR_GUIDE_PAGES.length
      : artifact === 'deck'
        ? pkg.teacher_deck_slides.length
        : worksheetSections.length;

  const estimatedPrintSheets =
    artifact === 'educator'
      ? selectedEducatorPages.length
      : artifact === 'deck'
        ? slidesPerPage === 2
          ? Math.ceil(selectedSlideNumbers.length / 2)
          : selectedSlideNumbers.length
        : selectedWorksheetSections.length > 0
          ? 1
          : 0;

  // Dynamic @page injection + dedicated print portal trigger
  const handleTriggerBrowserPrint = () => {
    if (activeSelectedCount === 0) return;

    let styleEl = document.getElementById(DYNAMIC_PRINT_STYLE_ID) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = DYNAMIC_PRINT_STYLE_ID;
      document.head.appendChild(styleEl);
    }

    styleEl.textContent = `
      @media print {
        @page {
          size: A4 ${orientation};
          margin: ${marginMm}mm;
        }
      }
    `;

    document.body.classList.remove('print-mode-a4', 'print-mode-deck', 'sfi-print-landscape');
    document.body.classList.add('sfi-custom-print-active');
    if (orientation === 'landscape') {
      document.body.classList.add('sfi-print-landscape');
    }

    setIsPrintingNow(true);
    setTimeout(() => {
      window.print();
    }, 110);
  };

  const effectiveScale = viewMode === 'grid' ? (orientation === 'landscape' ? 0.34 : 0.38) : zoomPercent / 100;
  const noopJump = (slideNum: number) => {
    onJumpToSlide?.(slideNum);
  };

  // Dedicated Print Portal rendered directly on document.body (hidden on screen, sole output in @media print)
  const printPortal = createPortal(
    <div className="sfi-custom-print-portal bg-white text-slate-900">
      {artifact === 'educator' && (
        <div className="sfi-print-wrapper">
          {EDUCATOR_GUIDE_PAGES.filter((p) =>
            selectedEducatorPages.includes(p.pageNumber)
          ).map((p) => (
            <EducatorGuidePage
              key={p.pageNumber}
              pkg={pkg}
              media={media}
              pageNumber={p.pageNumber}
            />
          ))}
        </div>
      )}

      {artifact === 'deck' && slidesPerPage === 1 && (
        <div className="sfi-print-wrapper">
          {selectedSlidesList.map((slide) => (
            <div key={slide.slide_number} className="sfi-slide-print-sheet">
              <TeacherDeckPrintSlide
                pkg={pkg}
                slide={slide}
                media={media}
                includeSpeakerNotes={includeSpeakerNotes}
              />
            </div>
          ))}
        </div>
      )}

      {artifact === 'deck' && slidesPerPage === 2 && (
        <div className="sfi-print-wrapper">
          {groupedPrintSlides.map((pair, idx) => (
            <div
              key={idx}
              className={`sfi-slide-pair-sheet grid gap-4 ${
                orientation === 'landscape' ? 'grid-cols-2 items-start' : 'grid-cols-1'
              }`}
            >
              {pair.map((slide) => (
                <TeacherDeckPrintSlide
                  key={slide.slide_number}
                  pkg={pkg}
                  slide={slide}
                  media={media}
                  includeSpeakerNotes={includeSpeakerNotes}
                  compact
                />
              ))}
            </div>
          ))}
        </div>
      )}

      {artifact === 'worksheet' && selectedWorksheetSections.length > 0 && (
        <div className="sfi-print-wrapper">
          <StudentWorksheetDocument
            pkg={pkg}
            onJumpToSlide={noopJump}
            selectedSectionIds={selectedWorksheetSections}
          />
        </div>
      )}
    </div>,
    document.body
  );

  return (
    <>
      {printPortal}

      <div
        className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="print-preview-modal-title"
      >
        <div className="bg-white border border-slate-200 rounded-xl w-full max-w-[1380px] h-[92vh] flex flex-col overflow-hidden shadow-2xl">
          {/* ================= TOP BAR ================= */}
          <header className="px-5 py-3.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-100 text-[#0068B5] flex items-center justify-center shrink-0">
                <Printer className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2
                  id="print-preview-modal-title"
                  className="text-sm font-bold text-slate-900 truncate"
                >
                  Pratinjau Cetak (Print Preview)
                </h2>
                <div className="text-xs text-slate-500 truncate">
                  {pkg.metadata.title} · Pilih halaman/slide &amp; tata letak sebelum mencetak
                </div>
              </div>
            </div>

            {/* Segmented Artifact Selector */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => handleSwitchArtifact('educator')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                  artifact === 'educator'
                    ? 'bg-white text-[#0068B5] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Panduan Pendidik
              </button>
              <button
                type="button"
                onClick={() => handleSwitchArtifact('deck')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                  artifact === 'deck'
                    ? 'bg-white text-[#0068B5] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Presentation className="w-3.5 h-3.5" />
                Teacher Deck
              </button>
              <button
                type="button"
                onClick={() => handleSwitchArtifact('worksheet')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                  artifact === 'worksheet'
                    ? 'bg-white text-[#0068B5] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                Student Worksheet
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0"
              aria-label="Tutup pratinjau cetak"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          {/* ================= MAIN SPLIT BODY ================= */}
          <div className="flex-1 flex flex-col lg:flex-row min-h-0">
            {/* LEFT CONTROL SIDEBAR */}
            <aside className="w-full lg:w-[330px] border-b lg:border-b-0 lg:border-r border-slate-200 bg-white flex flex-col min-h-0 shrink-0">
              <div className="flex-1 overflow-y-auto p-4 space-y-5">
                {/* 1. Layout & Paper Settings */}
                <section className="space-y-3">
                  <div className="text-xs font-bold text-slate-900">
                    Pengaturan Tata Letak Cetak
                  </div>

                  {/* Orientation */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                      <span className="font-medium">Orientasi Kertas (A4)</span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {orientation === 'portrait' ? '210 × 297 mm' : '297 × 210 mm'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setOrientation('portrait')}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                          orientation === 'portrait'
                            ? 'bg-white text-[#0068B5] font-semibold shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Square className="w-3 h-3.5" />
                        A4 Portrait
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrientation('landscape')}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                          orientation === 'landscape'
                            ? 'bg-white text-[#0068B5] font-semibold shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Columns2 className="w-3.5 h-3.5" />
                        A4 Landscape
                      </button>
                    </div>
                    {artifact === 'deck' && orientation === 'portrait' && (
                      <p className="text-[11px] text-slate-500 leading-snug">
                        Tip: Mode Landscape direkomendasikan untuk slide 16:9 layar penuh, atau gunakan 2 Slide/Halaman untuk handout Portrait.
                      </p>
                    )}
                  </div>

                  {/* Margins */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-600">Margin Halaman</div>
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                      {(
                        [
                          { val: 0, label: '0 mm' },
                          { val: 8, label: '8 mm' },
                          { val: 14, label: '14 mm' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.val}
                          type="button"
                          onClick={() => setMarginMm(m.val)}
                          className={`px-2 py-1.5 rounded-md text-xs font-mono tabular-nums transition-colors ${
                            marginMm === m.val
                              ? 'bg-white text-[#0068B5] font-semibold shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {marginMm === 0
                        ? 'Full-bleed tanpa tepi putih (sesuai standar A4 Intel SFI).'
                        : marginMm === 8
                          ? 'Margin standar aman untuk printer kantor/sekolah.'
                          : 'Margin lebar untuk ruang jilid atau catatan tepi.'}
                    </div>
                  </div>

                  {/* Deck-Specific Controls */}
                  {artifact === 'deck' && (
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-medium text-slate-600">
                          Kepadatan Slide per Lembar
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                          <button
                            type="button"
                            onClick={() => setSlidesPerPage(1)}
                            className={`px-2 py-1.5 rounded-md text-xs font-medium transition-colors ${
                              slidesPerPage === 1
                                ? 'bg-white text-[#0068B5] font-semibold shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            1 Slide / Lembar
                          </button>
                          <button
                            type="button"
                            onClick={() => setSlidesPerPage(2)}
                            className={`px-2 py-1.5 rounded-md text-xs font-medium transition-colors ${
                              slidesPerPage === 2
                                ? 'bg-white text-[#0068B5] font-semibold shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            2 Slide / Lembar
                          </button>
                        </div>
                      </div>

                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={includeSpeakerNotes}
                          onChange={(e) => setIncludeSpeakerNotes(e.target.checked)}
                          className="mt-0.5 rounded border-slate-300 text-[#0068B5] focus:ring-[#0068B5]"
                        />
                        <span className="text-xs text-slate-700 leading-snug">
                          Sertakan <strong className="font-semibold text-slate-900">Speaker Notes</strong> &amp; pertanyaan pemantik di bawah slide
                        </span>
                      </label>
                    </div>
                  )}
                </section>

                <hr className="border-slate-200" />

                {/* 2. Page / Slide / Section Selector */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {artifact === 'educator'
                        ? 'Pilih Halaman Panduan'
                        : artifact === 'deck'
                          ? 'Pilih Slide Presentasi'
                          : 'Pilih Bagian LKPD'}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-[#0068B5] font-semibold">
                      {activeSelectedCount}/{totalSelectableCount}
                    </span>
                  </div>

                  {/* Quick Select Actions */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="font-semibold text-[#0068B5] hover:underline"
                    >
                      Pilih Semua
                    </button>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="font-medium text-slate-600 hover:text-slate-900 hover:underline"
                    >
                      Hapus Pilihan
                    </button>
                  </div>

                  {/* Phase Shortcuts for Teacher Deck */}
                  {artifact === 'deck' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['Perkenalan', 'Pengembangan', 'Kesimpulan'] as const).map((phase) => (
                        <button
                          key={phase}
                          type="button"
                          onClick={() => handleSelectDeckPhase(phase)}
                          className="px-2 py-1 rounded border border-slate-200 hover:border-[#0068B5] bg-slate-50 hover:bg-sky-50 text-[11px] font-medium text-slate-700 hover:text-[#0068B5] transition-colors"
                        >
                          Fase {phase === 'Perkenalan' ? 'Pendahuluan' : phase}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Custom Range Filter for Educator Guide & Teacher Deck */}
                  {(artifact === 'educator' || artifact === 'deck') && (
                    <form onSubmit={handleApplyRange} className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={rangeInput}
                          onChange={(e) => {
                            setRangeInput(e.target.value);
                            if (rangeError) setRangeError(null);
                          }}
                          placeholder={
                            artifact === 'educator'
                              ? 'Rentang cepat: mis. 1-3, 6'
                              : `Rentang cepat: mis. 1-5, ${pkg.teacher_deck_slides.length}`
                          }
                          className="flex-1 min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono text-slate-800 placeholder:text-slate-400 focus:border-[#0068B5] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:border-[#0068B5] bg-white text-xs font-semibold text-slate-700 hover:text-[#0068B5] whitespace-nowrap shrink-0"
                        >
                          Terapkan
                        </button>
                      </div>
                      {rangeError && (
                        <p className="text-[11px] text-rose-600">{rangeError}</p>
                      )}
                    </form>
                  )}

                  {/* Selectable Checklist */}
                  <div className="space-y-1.5">
                    {artifact === 'educator' &&
                      EDUCATOR_GUIDE_PAGES.map((page) => {
                        const checked = selectedEducatorPages.includes(page.pageNumber);
                        return (
                          <div
                            key={page.pageNumber}
                            className={`rounded-lg border px-2.5 py-2 flex items-start gap-2.5 transition-colors ${
                              checked
                                ? 'border-[#0068B5]/60 bg-sky-50/40'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleEducatorPage(page.pageNumber)}
                              className="mt-0.5 rounded border-slate-300 text-[#0068B5] focus:ring-[#0068B5] cursor-pointer"
                              aria-label={`Pilih Halaman ${page.pageNumber}: ${page.title}`}
                            />
                            <button
                              type="button"
                              onClick={() => scrollToPreviewItem(`preview-educator-${page.pageNumber}`)}
                              className="flex-1 min-w-0 text-left"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-900 truncate">
                                  {page.title}
                                </span>
                                <span className="text-[11px] font-mono tabular-nums text-[#0068B5] shrink-0">
                                  Hal. {page.pageNumber}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                {page.subtitle}
                              </div>
                            </button>
                          </div>
                        );
                      })}

                    {artifact === 'deck' &&
                      pkg.teacher_deck_slides.map((slide) => {
                        const checked = selectedSlideNumbers.includes(slide.slide_number);
                        return (
                          <div
                            key={slide.slide_number}
                            className={`rounded-lg border px-2.5 py-2 flex items-start gap-2.5 transition-colors ${
                              checked
                                ? 'border-[#0068B5]/60 bg-sky-50/40'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSlideNumber(slide.slide_number)}
                              className="mt-0.5 rounded border-slate-300 text-[#0068B5] focus:ring-[#0068B5] cursor-pointer"
                              aria-label={`Pilih Slide ${slide.slide_number}: ${slide.slide_title}`}
                            />
                            <button
                              type="button"
                              onClick={() => scrollToPreviewItem(`preview-slide-${slide.slide_number}`)}
                              className="flex-1 min-w-0 text-left"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-mono tabular-nums font-semibold text-[#0068B5]">
                                  Slide {slide.slide_number}
                                </span>
                                <span className="text-[11px] text-slate-500 truncate">
                                  {slide.phase}
                                </span>
                              </div>
                              <div className="text-xs font-medium text-slate-900 line-clamp-1 mt-0.5">
                                {slide.slide_title}
                              </div>
                            </button>
                          </div>
                        );
                      })}

                    {artifact === 'worksheet' &&
                      worksheetSections.map((sec) => {
                        const checked = selectedWorksheetSections.includes(sec.id);
                        return (
                          <div
                            key={sec.id}
                            className={`rounded-lg border px-2.5 py-2 flex items-start gap-2.5 transition-colors ${
                              checked
                                ? 'border-[#0068B5]/60 bg-sky-50/40'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleWorksheetSection(sec.id)}
                              className="mt-0.5 rounded border-slate-300 text-[#0068B5] focus:ring-[#0068B5] cursor-pointer"
                              aria-label={`Pilih ${sec.title}`}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-900 truncate">
                                  {sec.title}
                                </span>
                                <span className="text-[11px] font-mono text-[#0068B5] shrink-0">
                                  {sec.orderLabel}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                {sec.subtitle}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </section>
              </div>

              {/* Sticky Print Action Footer */}
              <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-2.5 shrink-0">
                <div className="text-[11px] text-slate-600 space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span>Ringkasan Pilihan</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {artifact === 'educator'
                        ? formatRangeSummary(selectedEducatorPages)
                        : artifact === 'deck'
                          ? formatRangeSummary(selectedSlideNumbers)
                          : `${selectedWorksheetSections.length} bagian`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Estimasi Lembar Cetak</span>
                    <span className="font-mono tabular-nums">
                      {estimatedPrintSheets} lembar · A4 {orientation === 'portrait' ? 'Portrait' : 'Landscape'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={activeSelectedCount === 0 || isPrintingNow}
                  onClick={handleTriggerBrowserPrint}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0068B5] hover:bg-[#00518F] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  {activeSelectedCount === 0
                    ? 'Pilih Minimal 1 Halaman / Slide'
                    : `Cetak Sekarang (${estimatedPrintSheets} Lembar)`}
                </button>
              </div>
            </aside>

            {/* RIGHT LIVE PREVIEW CANVAS */}
            <section className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#E6ECF3]">
              {/* Preview Toolbar */}
              <div className="px-4 py-2.5 bg-white/95 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Eye className="w-3.5 h-3.5 text-[#0068B5]" />
                  <span className="font-semibold text-slate-800">
                    Pratinjau Langsung
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    A4 {orientation === 'portrait' ? 'Portrait' : 'Landscape'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Margin {marginMm} mm</span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Show Only Selected Toggle */}
                  {artifact !== 'worksheet' && (
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={onlyShowSelected}
                        onChange={(e) => setOnlyShowSelected(e.target.checked)}
                        className="rounded border-slate-300 text-[#0068B5] focus:ring-[#0068B5]"
                      />
                      <span>Hanya yang dipilih</span>
                    </label>
                  )}

                  {/* Scroll vs Grid View */}
                  {artifact !== 'worksheet' && (
                    <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md">
                      <button
                        type="button"
                        onClick={() => setViewMode('scroll')}
                        className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 ${
                          viewMode === 'scroll'
                            ? 'bg-white text-[#0068B5] font-semibold shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                        title="Tampilan gulir satu per satu"
                      >
                        <Rows3 className="w-3.5 h-3.5" />
                        Detail
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('grid')}
                        className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 ${
                          viewMode === 'grid'
                            ? 'bg-white text-[#0068B5] font-semibold shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                        title="Tampilan grid beberapa halaman"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        Grid
                      </button>
                    </div>
                  )}

                  {/* Zoom Scale Selector (in Detail mode) */}
                  {(viewMode === 'scroll' || artifact === 'worksheet') && (
                    <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md font-mono tabular-nums">
                      {[50, 65, 80, 100].map((z) => (
                        <button
                          key={z}
                          type="button"
                          onClick={() => setZoomPercent(z)}
                          className={`px-2 py-1 rounded text-[11px] transition-colors ${
                            zoomPercent === z
                              ? 'bg-white text-[#0068B5] font-semibold shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {z}%
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Scrollable Sheet Stage */}
              <div
                ref={previewScrollRef}
                className="flex-1 overflow-auto p-6"
              >
                {/* Empty Selection State */}
                {activeSelectedCount === 0 && (onlyShowSelected || artifact === 'worksheet') ? (
                  <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 text-slate-400 flex items-center justify-center">
                      <Printer className="w-5 h-5" />
                    </div>
                    <div className="text-sm font-semibold text-slate-800">
                      Belum ada halaman atau slide yang dipilih
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Centang halaman/slide di panel kiri atau klik tombol di bawah untuk memilih seluruh isi dokumen.
                    </p>
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="px-4 py-2 rounded-lg bg-[#0068B5] hover:bg-[#00518F] text-white text-xs font-semibold"
                    >
                      Pilih Semua ({totalSelectableCount})
                    </button>
                  </div>
                ) : artifact === 'educator' ? (
                  <div
                    className={
                      viewMode === 'grid'
                        ? 'grid grid-cols-1 md:grid-cols-2 gap-6 justify-items-center'
                        : 'flex flex-col items-center gap-7'
                    }
                  >
                    {previewEducatorPages.map((page) => {
                      const isSelected = selectedEducatorPages.includes(page.pageNumber);
                      return (
                        <div
                          key={page.pageNumber}
                          id={`preview-educator-${page.pageNumber}`}
                          className={`space-y-2 transition-opacity ${
                            isSelected ? 'opacity-100' : 'opacity-45'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 px-1">
                            <span className="text-xs font-semibold text-slate-700 font-mono tabular-nums">
                              Halaman {page.pageNumber} · {page.title}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleEducatorPage(page.pageNumber)}
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold inline-flex items-center gap-1 border transition-colors ${
                                isSelected
                                  ? 'bg-[#0068B5] border-[#0068B5] text-white'
                                  : 'bg-white border-slate-300 text-slate-600 hover:border-[#0068B5]'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3" />}
                              {isSelected ? 'Dicetak' : 'Dilewati'}
                            </button>
                          </div>

                          <ScaledPreviewSheet
                            orientation={orientation}
                            marginMm={marginMm}
                            scale={effectiveScale}
                          >
                            <EducatorGuidePage
                              pkg={pkg}
                              media={media}
                              pageNumber={page.pageNumber}
                            />
                          </ScaledPreviewSheet>
                        </div>
                      );
                    })}
                  </div>
                ) : artifact === 'deck' ? (
                  slidesPerPage === 2 && onlyShowSelected ? (
                    <div
                      className={
                        viewMode === 'grid'
                          ? 'grid grid-cols-1 xl:grid-cols-2 gap-6 justify-items-center'
                          : 'flex flex-col items-center gap-7'
                      }
                    >
                      {groupedPrintSlides.map((pair, idx) => (
                        <div key={idx} className="space-y-2">
                          <div className="flex items-center justify-between gap-3 px-1">
                            <span className="text-xs font-semibold text-slate-700 font-mono tabular-nums">
                              Lembar {idx + 1} · Slide {pair.map((s) => s.slide_number).join(' & ')}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              2 Slide / Lembar
                            </span>
                          </div>
                          <ScaledPreviewSheet
                            orientation={orientation}
                            marginMm={marginMm}
                            scale={effectiveScale}
                          >
                            <div
                              className={`grid gap-4 ${
                                orientation === 'landscape' ? 'grid-cols-2 items-start' : 'grid-cols-1'
                              }`}
                            >
                              {pair.map((slide) => (
                                <TeacherDeckPrintSlide
                                  key={slide.slide_number}
                                  pkg={pkg}
                                  slide={slide}
                                  media={media}
                                  includeSpeakerNotes={includeSpeakerNotes}
                                  compact
                                />
                              ))}
                            </div>
                          </ScaledPreviewSheet>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      className={
                        viewMode === 'grid'
                          ? 'grid grid-cols-1 md:grid-cols-2 gap-6 justify-items-center'
                          : 'flex flex-col items-center gap-7'
                      }
                    >
                      {previewDeckSlides.map((slide) => {
                        const isSelected = selectedSlideNumbers.includes(slide.slide_number);
                        return (
                          <div
                            key={slide.slide_number}
                            id={`preview-slide-${slide.slide_number}`}
                            className={`space-y-2 transition-opacity ${
                              isSelected ? 'opacity-100' : 'opacity-45'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3 px-1">
                              <span className="text-xs font-semibold text-slate-700 truncate max-w-[420px]">
                                <span className="font-mono tabular-nums text-[#0068B5]">
                                  Slide {slide.slide_number}
                                </span>{' '}
                                · {slide.slide_title}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleSlideNumber(slide.slide_number)}
                                className={`px-2 py-0.5 rounded text-[11px] font-semibold inline-flex items-center gap-1 border transition-colors shrink-0 ${
                                  isSelected
                                    ? 'bg-[#0068B5] border-[#0068B5] text-white'
                                    : 'bg-white border-slate-300 text-slate-600 hover:border-[#0068B5]'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3" />}
                                {isSelected ? 'Dicetak' : 'Dilewati'}
                              </button>
                            </div>

                            <ScaledPreviewSheet
                              orientation={orientation}
                              marginMm={marginMm}
                              scale={effectiveScale}
                            >
                              <TeacherDeckPrintSlide
                                pkg={pkg}
                                slide={slide}
                                media={media}
                                includeSpeakerNotes={includeSpeakerNotes}
                              />
                            </ScaledPreviewSheet>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : (
                  <div className="flex flex-col items-center gap-4">
                    <div className="text-xs font-semibold text-slate-700">
                      Lembar Kerja Peserta Didik ({selectedWorksheetSections.length} dari {worksheetSections.length} bagian dipilih)
                    </div>
                    <ScaledPreviewSheet
                      orientation={orientation}
                      marginMm={marginMm}
                      scale={zoomPercent / 100}
                    >
                      <StudentWorksheetDocument
                        pkg={pkg}
                        onJumpToSlide={noopJump}
                        selectedSectionIds={selectedWorksheetSections}
                      />
                    </ScaledPreviewSheet>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
