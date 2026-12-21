import React, { useEffect, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  BookOpen,
  ClipboardList,
  Cloud,
  Code2,
  ExternalLink,
  FileArchive,
  FolderOpen,
  FolderUp,
  Loader2,
  LogOut,
  Presentation,
  Printer,
  Settings,
  X,
} from 'lucide-react';
import {
  createMinimalStudentWorksheetSkeleton,
  normalizeArchivedModule,
  normalizeSfiPackageV2,
  type ArchivedModule,
  type GeneratorInputConfig,
  type SfiDocumentAuditResult,
  type SfiModulePackageV2,
  type SlideMediaMap,
  type Stage1Payload,
  type Stage2Payload,
  type Stage3Payload,
} from './types/sfi';
import { RAW_MATERIAL_PRESETS, SAMPLE_PLANT_FOOD_MODULE } from './data/sampleModules';
import type { PipelineProgress } from './components/SidebarInput';
import { WorkflowStepper, type StudioPage } from './components/WorkflowStepper';
import { LandingPage } from './components/LandingPage';
import { AuditPage } from './components/AuditPage';
import { ConfigureGeneratePage } from './components/ConfigureGeneratePage';
import { EducatorGuideTab } from './components/EducatorGuideTab';
import { TeacherDeckTab } from './components/TeacherDeckTab';
import { StudentWorksheetTab } from './components/StudentWorksheetTab';
import { WorkingFilesJsonTab } from './components/WorkingFilesJsonTab';
import {
  GoogleWorkspaceModal,
  type WorkspaceExportActionKind,
} from './components/GoogleWorkspaceModal';
import { GoogleSettingsModal } from './components/GoogleSettingsModal';
import {
  PrintPreviewModal,
  type PrintArtifactKind,
} from './components/PrintPreviewModal';
import { ArchiveDrawer } from './components/ArchiveDrawer';
import { downloadCompleteZipBundle } from './services/exportZip';
import {
  getGoogleAccessToken,
  initGoogleAuth,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
  type GoogleUserProfile,
  type WorkspaceExportResult,
} from './services/googleWorkspace';
import {
  hasAvailableGeminiApiKey,
  probeBackendGeminiStatus,
  runAuditMaterialAi,
  runStage1GenerateAi,
  runStage2GenerateAi,
  runStage3GenerateAi,
} from './services/geminiApiClient';
import { MAX_EXTRACTED_TEXT_CHARS } from './services/pdfClientParser';

type WorkspaceTab = 'educator' | 'deck' | 'worksheet' | 'working';

const ARCHIVE_STORAGE_KEY = 'intel_sfi_module_studio_archives_v2';

function loadInitialArchives(): ArchivedModule[] {
  try {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const normalized = parsed
          .map((item) => normalizeArchivedModule(item))
          .filter((item): item is ArchivedModule => item !== null);
        if (normalized.length > 0) {
          return normalized;
        }
      }
    }
  } catch {
    // Ignore corrupted storage
  }
  return [
    {
      id: 'sample-plant-food-v2',
      savedAt: new Date().toISOString(),
      data: normalizeSfiPackageV2(SAMPLE_PLANT_FOOD_MODULE),
      media: { slideImages: {} },
    },
  ];
}

export default function App() {
  const [archives, setArchives] = useState<ArchivedModule[]>(() => loadInitialArchives());
  const [activeArchiveId, setActiveArchiveId] = useState<string>(
    () => loadInitialArchives()[0]?.id ?? 'sample-plant-food-v2'
  );
  const [pkg, setPkg] = useState<SfiModulePackageV2>(
    () => loadInitialArchives()[0]?.data ?? SAMPLE_PLANT_FOOD_MODULE
  );
  const [media, setMedia] = useState<SlideMediaMap>(
    () => loadInitialArchives()[0]?.media ?? { slideImages: {} }
  );

  // Multi-Page Workflow State: LANDING -> AUDIT -> CONFIGURE -> WORKSPACE
  const [currentPage, setCurrentPage] = useState<StudioPage>('LANDING');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('educator');
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);
  const [isGoogleSettingsOpen, setIsGoogleSettingsOpen] = useState(false);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [printPreviewArtifact, setPrintPreviewArtifact] =
    useState<PrintArtifactKind>('educator');
  const [googleModalInitialAction, setGoogleModalInitialAction] =
    useState<WorkspaceExportActionKind | null>(null);
  const [isZipping, setIsZipping] = useState(false);
  const [toastState, setToastState] = useState<{
    message: string;
    url?: string;
    linkLabel?: string;
  } | null>(null);

  const [config, setConfig] = useState<GeneratorInputConfig>(() => ({
    ...RAW_MATERIAL_PRESETS[0].config,
  }));

  const [progress, setProgress] = useState<PipelineProgress>({
    active: false,
    currentStage: 0,
    completedStages: [],
    statusMessage: '',
  });
  const [regenStage, setRegenStage] = useState<0 | 1 | 2 | 3>(0);

  // Pre-generation Document Readiness & Intel SFI Audit State (Page 1 -> Page 2)
  const [auditResult, setAuditResult] = useState<SfiDocumentAuditResult | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditStatusMessage, setAuditStatusMessage] = useState('');
  const [auditError, setAuditError] = useState<string | null>(null);
  const [editedGapAdditions, setEditedGapAdditions] = useState<string[]>([]);
  const [selectedGapIndexes, setSelectedGapIndexes] = useState<number[]>([]);
  const [educatorNotes, setEducatorNotes] = useState('');

  // Google Workspace Auth State (token stored exclusively in JS memory)
  const [googleUser, setGoogleUser] = useState<GoogleUserProfile | null>(null);
  const [hasGoogleToken, setHasGoogleToken] = useState(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [landingAuthError, setLandingAuthError] = useState<string | null>(null);

  // Gemini API Key availability & modal gate (ready for GitHub Pages / Static Hosting)
  const [hasServerGeminiKey, setHasServerGeminiKey] = useState(false);
  const [missingGeminiKeyPrompt, setMissingGeminiKeyPrompt] = useState<string | null>(null);
  const [pendingAiTrigger, setPendingAiTrigger] = useState<'audit' | 'generate' | null>(null);

  useEffect(() => {
    void probeBackendGeminiStatus().then((status) => {
      setHasServerGeminiKey(status.hasServerGeminiKey);
    });
  }, []);

  useEffect(() => {
    const unsub = initGoogleAuth(
      (user) => {
        setGoogleUser(user);
        setHasGoogleToken(Boolean(getGoogleAccessToken()));
      },
      () => {
        setGoogleUser(null);
        setHasGoogleToken(false);
      }
    );
    return () => unsub();
  }, []);

  // Persist archives to localStorage safely
  useEffect(() => {
    try {
      const compactArchives = archives.slice(0, 20).map((item) => ({
        id: item.id,
        savedAt: item.savedAt,
        data: item.data,
      }));
      localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(compactArchives));
    } catch {
      // Ignore quota exceeded
    }
  }, [archives]);

  const navigateToPage = (page: StudioPage) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showToast = (msg: string, options?: { url?: string; linkLabel?: string; durationMs?: number }) => {
    const next = { message: msg, url: options?.url, linkLabel: options?.linkLabel };
    setToastState(next);
    const timeoutMs = options?.durationMs ?? (options?.url ? 8000 : 3500);
    setTimeout(() => {
      setToastState((prev) => (prev?.message === msg ? null : prev));
    }, timeoutMs);
  };

  const upsertActiveArchive = (
    nextPkg: SfiModulePackageV2,
    nextMedia: SlideMediaMap,
    forceNewId = false
  ) => {
    const id = forceNewId ? `sfi_${Date.now()}` : activeArchiveId || `sfi_${Date.now()}`;
    const entry: ArchivedModule = {
      id,
      savedAt: new Date().toISOString(),
      data: nextPkg,
      media: nextMedia,
    };
    setActiveArchiveId(id);
    setArchives((prev) => {
      const exists = prev.some((x) => x.id === id);
      if (exists && !forceNewId) {
        return prev.map((x) => (x.id === id ? entry : x));
      }
      return [entry, ...prev];
    });
  };

  const buildConfigWithAuditCategories = (
    baseConfig: GeneratorInputConfig,
    audit: SfiDocumentAuditResult
  ): GeneratorInputConfig => {
    const rec = audit.category_recommendations;
    const mappedTopics =
      rec.recommended_topics && rec.recommended_topics.length > 0
        ? rec.recommended_topics.slice(0, 3).map((t) => ({
            topic_name: t.topic_name,
            sub_skill: t.sub_skill || 'Pemecahan Masalah',
          }))
        : baseConfig.topics;

    return {
      ...baseConfig,
      moduleTitle: audit.detected_title || baseConfig.moduleTitle,
      ageGroup: rec.recommended_age_group || baseConfig.ageGroup,
      topics: mappedTopics,
      subjectArea: rec.recommended_subject_area || baseConfig.subjectArea,
      specificSubjects:
        rec.detected_specific_subjects && rec.detected_specific_subjects.length > 0
          ? rec.detected_specific_subjects.join(', ')
          : baseConfig.specificSubjects,
      totalDurationMinutes: Math.max(
        30,
        Math.min(360, audit.detected_duration_minutes || baseConfig.totalDurationMinutes)
      ),
    };
  };

  const isGeminiKeyErrorMessage = (msg: string): boolean => {
    const lower = msg.toLowerCase();
    return (
      lower.includes('gemini_api_key') ||
      lower.includes('api key tidak valid') ||
      lower.includes('api_key_invalid') ||
      lower.includes('belum terisi') ||
      lower.includes('401')
    );
  };

  const ensureGeminiKeyOrOpenModal = async (
    actionType: 'audit' | 'generate' | null
  ): Promise<boolean> => {
    const status = await probeBackendGeminiStatus();
    setHasServerGeminiKey(status.hasServerGeminiKey);
    if (hasAvailableGeminiApiKey(status.hasServerGeminiKey)) {
      return true;
    }
    setPendingAiTrigger(actionType);
    setMissingGeminiKeyPrompt(
      'GEMINI_API_KEY belum terisi. Tempelkan Gemini API Key gratis Anda dari Google AI Studio agar proses Audit dan Generate modul Intel® SFI dapat berjalan.'
    );
    setIsGoogleSettingsOpen(true);
    return false;
  };

  // Page 1: Run Document Reading & Audit (schema_step0_agent_audit.json)
  const handleRunDocumentAudit = async () => {
    const safeRawText = config.rawText.trim().slice(0, MAX_EXTRACTED_TEXT_CHARS);
    if (!safeRawText) {
      setAuditError('Masukkan teks materi mentah atau unggah berkas sumber terlebih dahulu.');
      return;
    }

    const hasKey = await ensureGeminiKeyOrOpenModal('audit');
    if (!hasKey) return;

    setIsAuditing(true);
    setAuditError(null);
    setAuditStatusMessage(
      'Menganalisis kelengkapan struktur dokumen & rekomendasi kategori Intel SFI...'
    );

    try {
      const result = await runAuditMaterialAi(
        safeRawText,
        (msg) => setAuditStatusMessage(msg),
        config.uploadedFileName
      );
      setAuditResult(result);
      const gaps = result.sfi_gap_recommendations ?? [];
      setEditedGapAdditions(gaps.map((g) => g.suggested_addition));
      setSelectedGapIndexes(gaps.map((_, idx) => idx));
      // Auto-fill configuration for Page 2
      setConfig((prev) => buildConfigWithAuditCategories(prev, result));
      showToast(`Audit selesai (Skor ${result.readiness_score}/100) — Siap lanjut ke Halaman 2.`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menjalankan audit kesiapan dokumen.';
      setAuditError(msg);
      if (isGeminiKeyErrorMessage(msg)) {
        setPendingAiTrigger('audit');
        setMissingGeminiKeyPrompt(msg);
        setIsGoogleSettingsOpen(true);
      } else {
        showToast(msg);
      }
    } finally {
      setIsAuditing(false);
      setAuditStatusMessage('');
    }
  };

  const composeCombinedMaterialForStep2 = (activeConfig: GeneratorInputConfig): string => {
    const baseText = activeConfig.rawText.trim();
    const sections: string[] = [];

    if (auditResult) {
      const analysis = auditResult.input_source_analysis;
      if (analysis) {
        let modeDirective = '';
        if (analysis.detected_source_type === 'WORKSHEET_SISWA_LKPD') {
          modeDirective =
            'INSTRUKSI REVERSE-ENGINEERING WAJIB (SUMBER = WORKSHEET SISWA / LKPD): Pertahankan keselarasan 100% dengan tugas, pertanyaan, dan langkah praktik siswa pada LKPD sumber, sambil menyusun secara utuh Panduan Pendidik A4 (Tujuan Instruksional, Ringkasan Pelajaran, Persiapan Logistik/Instalasi, skenario fasilitasi guru per slide, Troubleshooting, Rubrik Penilaian) dan Teacher Deck 16:9 beserta Speaker Notes operasional.';
        } else if (analysis.detected_source_type === 'RANCANGAN_PEMBELAJARAN_GURU') {
          modeDirective =
            'INSTRUKSI PENURUNAN KURIKULUM (SUMBER = RPP GURU): Pertahankan alur pembelajaran guru dan turunkan menjadi slide presentasi Teacher Deck 16:9 yang komunikatif serta Student Worksheet (LKPD) adaptif.';
        } else if (analysis.detected_source_type === 'BAHAN_AJAR_ARTIKEL') {
          modeDirective =
            'INSTRUKSI PERANCANGAN AKTIVITAS (SUMBER = BAHAN AJAR / ARTIKEL): Ubah konsep/teori pada bacaan menjadi skenario kelas aktif berbasis inkuiri dan Design Thinking lengkap dengan LKPD, slide presentasi, dan rubrik.';
        }

        const reconstructedBlock = auditResult.content_structure_audit
          .map(
            (item) =>
              `- [${item.status}] ${item.element_name}: ${item.extracted_summary}`
          )
          .join('\n');

        sections.push(
          `--- DIAGNOSIS & HASIL REKONSTRUKSI AGENT AI CURRICULUM REVERSE-ENGINEER ---\n` +
            `Jenis Sumber Terdeteksi: ${analysis.detected_source_type} (Keyakinan: ${analysis.confidence_level})\n` +
            `Strategi Rekonstruksi Agent: ${analysis.agent_strategy_summary}\n` +
            (modeDirective ? `${modeDirective}\n` : '') +
            `Unsur Terdeteksi & Direkonstruksi Agent:\n${reconstructedBlock}`
        );
      }
    }

    sections.push(`--- MATERI SUMBER ASLI PENGGUNA ---\n${baseText}`);

    if (auditResult && selectedGapIndexes.length > 0) {
      const activeAdditions = [...selectedGapIndexes]
        .sort((a, b) => a - b)
        .map((idx) => {
          const gap = auditResult.sfi_gap_recommendations[idx];
          const text = (editedGapAdditions[idx] ?? gap?.suggested_addition ?? '').trim();
          return gap && text ? `[${gap.category}]\n${text}` : '';
        })
        .filter(Boolean);

      if (activeAdditions.length > 0) {
        sections.push(
          '--- PELENGKAP MATERI YANG DIKONFIRMASI / DISUNTING PENDIDIK (HALAMAN 2) ---\n' +
            activeAdditions.join('\n\n')
        );
      }
    }

    if (educatorNotes.trim()) {
      sections.push(`--- INSTRUKSI / MATERI TAMBAHAN MANUAL PENDIDIK ---\n${educatorNotes.trim()}`);
    }

    return sections.join('\n\n').slice(0, MAX_EXTRACTED_TEXT_CHARS);
  };

  const buildStage1AuditContext = (activeConfig: GeneratorInputConfig) => {
    if (!auditResult && !educatorNotes.trim() && !activeConfig.curriculumAlignment) {
      return undefined;
    }
    const confirmedGaps = auditResult
      ? [...selectedGapIndexes]
          .sort((a, b) => a - b)
          .map((idx): { category: string; content: string } | null => {
            const gap = auditResult.sfi_gap_recommendations[idx];
            const content = (editedGapAdditions[idx] ?? gap?.suggested_addition ?? '').trim();
            return gap && content ? { category: gap.category, content } : null;
          })
          .filter((x): x is { category: string; content: string } => x !== null)
      : undefined;

    return {
      input_source_analysis: auditResult?.input_source_analysis,
      source_extraction: auditResult?.source_extraction,
      pedagogical_reconstruction: auditResult?.pedagogical_reconstruction,
      confirmed_gaps: confirmedGaps,
      educator_notes: educatorNotes.trim() || undefined,
      curriculum_alignment: activeConfig.curriculumAlignment ?? auditResult?.curriculum_alignment,
    };
  };

  // Page 2 -> Page 3: Stage 1 Primary Educator Guide (1 AI call, reusing Audit) or Full 3-Stage Pipeline
  const handleGenerateFullPackage = async (
    overrideConfig?: GeneratorInputConfig,
    options?: { educatorGuideOnly?: boolean }
  ) => {
    const activeConfig = overrideConfig ?? config;
    const educatorGuideOnly = options?.educatorGuideOnly ?? false;
    const auditContext = buildStage1AuditContext(activeConfig);
    const combinedRawText = auditContext
      ? ''
      : composeCombinedMaterialForStep2(activeConfig);

    if (!auditContext && !combinedRawText) {
      setProgress({
        active: false,
        currentStage: 0,
        completedStages: [],
        statusMessage: '',
        error: 'Masukkan teks materi mentah atau unggah berkas sumber di Halaman 1 terlebih dahulu.',
      });
      return;
    }

    const hasKey = await ensureGeminiKeyOrOpenModal('generate');
    if (!hasKey) return;

    setProgress({
      active: true,
      currentStage: 1,
      completedStages: [],
      statusMessage:
        'Tahap 1: Menyusun Panduan Pendidik A4 (memanfaatkan hasil Audit tanpa analisis ulang)...',
      error: undefined,
    });

    let stage1: Stage1Payload;
    let stage1SavedPkg: SfiModulePackageV2;
    const freshMedia: SlideMediaMap = { slideImages: {} };

    try {
      // STAGE 1: Educator Guide (1 AI Call)
      stage1 = await runStage1GenerateAi(
        {
          rawText: combinedRawText,
          moduleTitle: activeConfig.moduleTitle,
          ageGroup: activeConfig.ageGroup,
          topics: activeConfig.topics,
          subjectArea: activeConfig.subjectArea,
          specificSubjects: activeConfig.specificSubjects,
          totalDurationMinutes: activeConfig.totalDurationMinutes,
          auditContext,
        },
        (msg) =>
          setProgress((prev) => ({
            ...prev,
            statusMessage: `Tahap 1: ${msg}`,
          }))
      );

      stage1SavedPkg = normalizeSfiPackageV2({
        ...stage1,
        teacher_deck_slides: [],
        student_worksheet: createMinimalStudentWorksheetSkeleton(
          activeConfig.ageGroup,
          activeConfig.totalDurationMinutes
        ),
        working_files_bundle: [],
        generation_scope: {
          educator_guide_ready: true,
          teacher_deck_ready: false,
          student_worksheet_ready: false,
          working_files_ready: false,
          educator_guide_status: 'READY',
          teacher_deck_status: 'NOT_GENERATED',
          student_worksheet_status: 'NOT_GENERATED',
          working_files_status: 'NOT_GENERATED',
          source_type: auditResult?.input_source_analysis?.detected_source_type,
        },
      });

      // Commit Stage 1 immediately so Stage 2/3 failures NEVER erase Educator Guide
      setPkg(stage1SavedPkg);
      setMedia(freshMedia);
      setActiveSlideIndex(0);
      setActiveTab('educator');
      upsertActiveArchive(stage1SavedPkg, freshMedia, true);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Terjadi galat saat membuat Panduan Pendidik (Tahap 1).';
      setProgress((prev) => ({
        ...prev,
        active: false,
        error: message,
      }));
      if (isGeminiKeyErrorMessage(message)) {
        setPendingAiTrigger('generate');
        setMissingGeminiKeyPrompt(message);
        setIsGoogleSettingsOpen(true);
      }
      return;
    }

    if (educatorGuideOnly) {
      setProgress({
        active: false,
        currentStage: 1,
        completedStages: [1],
        statusMessage: `Panduan Pendidik "${stage1SavedPkg.metadata.title}" selesai dibuat (Teacher Deck & LKPD berstatus NOT_GENERATED, siap dibuat on-demand).`,
      });
      showToast(`Panduan Pendidik "${stage1SavedPkg.metadata.title}" siap!`);
      navigateToPage('WORKSPACE');
      return;
    }

    const fallbackRawForSecondary = composeCombinedMaterialForStep2(activeConfig);

    // STAGE 2 (On-demand / Full bundle): Teacher Deck Slides synchronized 1:1 with Stage 1
    let currentPkg = stage1SavedPkg;
    try {
      setProgress({
        active: true,
        currentStage: 2,
        completedStages: [1],
        statusMessage:
          'Tahap 2: Membangun Teacher Deck 16:9 & Speaker Notes sinkron 100% dengan nomor slide...',
      });

      const stage2 = await runStage2GenerateAi(
        {
          stage1,
          rawText: fallbackRawForSecondary,
        },
        (msg) =>
          setProgress((prev) => ({
            ...prev,
            statusMessage: `Tahap 2: ${msg}`,
          }))
      );

      currentPkg = normalizeSfiPackageV2({
        ...currentPkg,
        teacher_deck_slides: stage2.teacher_deck_slides,
        generation_scope: {
          ...currentPkg.generation_scope!,
          teacher_deck_ready: true,
          teacher_deck_status: 'READY',
        },
      });
      setPkg(currentPkg);
      upsertActiveArchive(currentPkg, freshMedia, false);

      // STAGE 3: Adaptive Student Worksheet & Working Files Bundle
      setProgress({
        active: true,
        currentStage: 3,
        completedStages: [1, 2],
        statusMessage: `Tahap 3: Mengadaptasi Student Worksheet (${activeConfig.ageGroup}) & menyusun Working Files Bundle...`,
      });

      const stage3 = await runStage3GenerateAi(
        {
          stage1,
          teacher_deck_slides: stage2.teacher_deck_slides,
          rawText: fallbackRawForSecondary,
        },
        (msg) =>
          setProgress((prev) => ({
            ...prev,
            statusMessage: `Tahap 3: ${msg}`,
          }))
      );

      currentPkg = normalizeSfiPackageV2({
        ...currentPkg,
        student_worksheet: stage3.student_worksheet,
        working_files_bundle: stage3.working_files_bundle,
        generation_scope: {
          ...currentPkg.generation_scope!,
          student_worksheet_ready: true,
          working_files_ready: true,
          student_worksheet_status: 'READY',
          working_files_status: 'READY',
        },
      });

      setPkg(currentPkg);
      upsertActiveArchive(currentPkg, freshMedia, false);

      setProgress({
        active: false,
        currentStage: 3,
        completedStages: [1, 2, 3],
        statusMessage: `Paket "${currentPkg.metadata.title}" selesai dibuat dan tersimpan ke Arsip Lokal.`,
      });
      showToast(`Modul "${currentPkg.metadata.title}" berhasil dibuat!`);
      navigateToPage('WORKSPACE');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Terjadi galat saat membuat artefak lanjutan.';
      // Stage 1 is already preserved in pkg & archive!
      setProgress({
        active: false,
        currentStage: 1,
        completedStages: currentPkg.teacher_deck_slides.length > 0 ? [1, 2] : [1],
        statusMessage: 'Panduan Pendidik (Tahap 1) tersimpan aman.',
        error: `${message} (Hasil Panduan Pendidik Tahap 1 tetap tersimpan aman.)`,
      });
      showToast('Panduan Pendidik tersimpan aman; tahap lanjutan gagal dan dapat diulang on-demand.');
      navigateToPage('WORKSPACE');
      if (isGeminiKeyErrorMessage(message)) {
        setMissingGeminiKeyPrompt(message);
        setIsGoogleSettingsOpen(true);
      }
    }
  };

  // Per-Artifact AI Regeneration Handlers (on Page 3 Workspace)
  const handleRegenerateStage1 = async (instruction: string) => {
    const hasKey = await ensureGeminiKeyOrOpenModal(null);
    if (!hasKey) return;

    setRegenStage(1);
    const safeRawText = (config.rawText || pkg.cover_summary.summary)
      .trim()
      .slice(0, MAX_EXTRACTED_TEXT_CHARS);
    try {
      const data = await runStage1GenerateAi(
        {
          rawText: safeRawText,
          moduleTitle: pkg.metadata.title,
          ageGroup: pkg.metadata.age_group,
          topics: pkg.metadata.topics,
          subjectArea: pkg.metadata.subject_area,
          specificSubjects: pkg.metadata.specific_subjects,
          totalDurationMinutes: pkg.metadata.total_duration_minutes,
          revisionInstruction:
            instruction || 'Perkaya detail operasional dan rubrik penilaian Panduan Pendidik.',
          existingStage1: {
            metadata: pkg.metadata,
            cover_summary: pkg.cover_summary,
            section_1_overview: pkg.section_1_overview,
            section_2_preparation: pkg.section_2_preparation,
            section_3_activity_guide: pkg.section_3_activity_guide,
            section_4_troubleshooting: pkg.section_4_troubleshooting,
            section_5_assessment_rubric: pkg.section_5_assessment_rubric,
          },
        },
        (msg) => showToast(msg)
      );
      const nextPkg: SfiModulePackageV2 = {
        ...pkg,
        ...data,
      };
      setPkg(nextPkg);
      upsertActiveArchive(nextPkg, media, false);
      showToast('Panduan Pendidik (Tahap 1) berhasil diperbarui.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal meregenerasi Tahap 1.';
      if (isGeminiKeyErrorMessage(msg)) {
        setMissingGeminiKeyPrompt(msg);
        setIsGoogleSettingsOpen(true);
      } else {
        showToast(msg);
      }
    } finally {
      setRegenStage(0);
    }
  };

  const handleRegenerateStage2 = async (instruction: string) => {
    const hasKey = await ensureGeminiKeyOrOpenModal(null);
    if (!hasKey) return;

    setRegenStage(2);
    const safeRawText = (config.rawText || pkg.cover_summary.summary)
      .trim()
      .slice(0, MAX_EXTRACTED_TEXT_CHARS);
    try {
      const data = await runStage2GenerateAi(
        {
          stage1: pkg,
          rawText: safeRawText,
          revisionInstruction:
            instruction || 'Perkaya Speaker Notes dan pertanyaan pemantik pada Teacher Deck.',
          existingSlides: pkg.teacher_deck_slides,
        },
        (msg) => showToast(msg)
      );
      const nextPkg = normalizeSfiPackageV2({
        ...pkg,
        teacher_deck_slides: data.teacher_deck_slides,
        generation_scope: {
          ...pkg.generation_scope!,
          educator_guide_ready: true,
          teacher_deck_ready: true,
          student_worksheet_ready: pkg.generation_scope?.student_worksheet_ready ?? pkg.student_worksheet.tasks.length > 0,
          working_files_ready: pkg.generation_scope?.working_files_ready ?? pkg.working_files_bundle.length > 0,
          educator_guide_status: 'READY',
          teacher_deck_status: 'READY',
        },
      });
      setPkg(nextPkg);
      setActiveSlideIndex(0);
      upsertActiveArchive(nextPkg, media, false);
      showToast('Teacher Deck 16:9 (Tahap 2) berhasil diperbarui.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal meregenerasi Tahap 2.';
      if (isGeminiKeyErrorMessage(msg)) {
        setMissingGeminiKeyPrompt(msg);
        setIsGoogleSettingsOpen(true);
      } else {
        showToast(msg);
      }
    } finally {
      setRegenStage(0);
    }
  };

  const handleRegenerateStage3 = async (instruction: string) => {
    const hasKey = await ensureGeminiKeyOrOpenModal(null);
    if (!hasKey) return;

    setRegenStage(3);
    const safeRawText = (config.rawText || pkg.cover_summary.summary)
      .trim()
      .slice(0, MAX_EXTRACTED_TEXT_CHARS);
    try {
      const data = await runStage3GenerateAi(
        {
          stage1: pkg,
          teacher_deck_slides: pkg.teacher_deck_slides,
          rawText: safeRawText,
          revisionInstruction:
            instruction || 'Tingkatkan adaptasi LKPD dan kelengkapan Working Files.',
        },
        (msg) => showToast(msg)
      );
      const nextPkg = normalizeSfiPackageV2({
        ...pkg,
        student_worksheet: data.student_worksheet,
        working_files_bundle: data.working_files_bundle,
        generation_scope: {
          ...pkg.generation_scope!,
          educator_guide_ready: true,
          teacher_deck_ready: pkg.generation_scope?.teacher_deck_ready ?? pkg.teacher_deck_slides.length > 0,
          student_worksheet_ready: true,
          working_files_ready: true,
          educator_guide_status: 'READY',
          student_worksheet_status: 'READY',
          working_files_status: 'READY',
        },
      });
      setPkg(nextPkg);
      upsertActiveArchive(nextPkg, media, false);
      showToast('LKPD & Working Files (Tahap 3) berhasil diperbarui.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal meregenerasi Tahap 3.';
      if (isGeminiKeyErrorMessage(msg)) {
        setMissingGeminiKeyPrompt(msg);
        setIsGoogleSettingsOpen(true);
      } else {
        showToast(msg);
      }
    } finally {
      setRegenStage(0);
    }
  };

  // Open Print Preview Modal for selective page/slide & A4/Landscape layout control
  const openPrintPreview = (artifact: PrintArtifactKind) => {
    setPrintPreviewArtifact(artifact);
    setIsPrintPreviewOpen(true);
  };

  const handlePrimaryPrintClick = () => {
    if (currentPage !== 'WORKSPACE') {
      navigateToPage('WORKSPACE');
      openPrintPreview('educator');
      return;
    }
    if (activeTab === 'deck') {
      openPrintPreview('deck');
    } else if (activeTab === 'worksheet') {
      openPrintPreview('worksheet');
    } else {
      openPrintPreview('educator');
    }
  };

  const handleDownloadZip = async () => {
    setIsZipping(true);
    try {
      await downloadCompleteZipBundle(pkg);
      showToast('Bundel ZIP lengkap berhasil diunduh.');
    } catch {
      showToast('Gagal menyiapkan berkas ZIP.');
    } finally {
      setIsZipping(false);
    }
  };

  const handleGoogleSignIn = async (): Promise<boolean> => {
    setIsGoogleSigningIn(true);
    setLandingAuthError(null);
    try {
      const res = await signInWithGoogleWorkspace();
      setGoogleUser(res.user);
      setHasGoogleToken(true);
      showToast(`Login Google berhasil: ${res.user.displayName}`);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.';
      setLandingAuthError(msg);
      showToast(msg);
      return false;
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleLandingGoogleSignIn = async () => {
    const ok = await handleGoogleSignIn();
    if (ok) {
      navigateToPage('AUDIT');
    }
  };

  const handleContinueAsGuest = () => {
    setLandingAuthError(null);
    navigateToPage('AUDIT');
    showToast('Masuk dalam Mode Tamu (Offline). Anda tetap dapat Login Google kapan saja di header.');
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogleWorkspace();
    setGoogleUser(null);
    setHasGoogleToken(false);
    setIsGoogleModalOpen(false);
    setLandingAuthError(null);
    navigateToPage('LANDING');
    showToast('Anda telah keluar dari sesi Google.');
  };

  const handleLoadDraftFromDrive = (loadedPkg: SfiModulePackageV2, sourceFilename: string) => {
    const freshMedia: SlideMediaMap = { slideImages: {} };
    setPkg(loadedPkg);
    setMedia(freshMedia);
    setActiveSlideIndex(0);
    setActiveTab('educator');
    upsertActiveArchive(loadedPkg, freshMedia, true);
    navigateToPage('WORKSPACE');
    showToast(`Draf "${sourceFilename}" berhasil dimuat dari Google Drive.`);
  };

  const handleWorkspaceExportSuccess = (res: WorkspaceExportResult) => {
    const labelByKind: Record<WorkspaceExportResult['kind'], string> = {
      drive: 'Buka di Drive',
      drive_bundle: 'Buka Folder Drive',
      docs: 'Buka Panduan di Docs',
      worksheet_docs: 'Buka LKPD di Docs',
      slides: 'Buka Deck di Slides',
    };
    showToast(`Berhasil disimpan: ${res.title}`, {
      url: res.url,
      linkLabel: labelByKind[res.kind],
      durationMs: 10000,
    });
  };

  const handleJumpToSlide = (slideNumber: number) => {
    const idx = pkg.teacher_deck_slides.findIndex((s) => s.slide_number === slideNumber);
    setActiveSlideIndex(idx >= 0 ? idx : 0);
    setActiveTab('deck');
  };

  const workspaceTabs: { id: WorkspaceTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'educator',
      label: 'Panduan Pendidik (A4)',
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      id: 'deck',
      label: `Teacher Deck (16:9 · ${pkg.teacher_deck_slides.length})`,
      icon: <Presentation className="w-4 h-4" />,
    },
    {
      id: 'worksheet',
      label: 'Student Worksheet (A4)',
      icon: <ClipboardList className="w-4 h-4" />,
    },
    {
      id: 'working',
      label: 'Working Files & JSON',
      icon: <Code2 className="w-4 h-4" />,
    },
  ];

  // Dedicated Landing Page & Auth Gate view (before Pages 1, 2, and 3)
  if (currentPage === 'LANDING') {
    return (
      <>
        <LandingPage
          isSigningIn={isGoogleSigningIn}
          authError={landingAuthError}
          onSignInGoogle={handleLandingGoogleSignIn}
          onContinueAsGuest={handleContinueAsGuest}
          onOpenSettings={() => setIsGoogleSettingsOpen(true)}
        />

        <GoogleSettingsModal
          isOpen={isGoogleSettingsOpen}
          onClose={() => {
            setIsGoogleSettingsOpen(false);
            setMissingGeminiKeyPrompt(null);
            setPendingAiTrigger(null);
          }}
          hasServerGeminiKey={hasServerGeminiKey}
          missingGeminiKeyPrompt={missingGeminiKeyPrompt}
          onSaved={() => {
            setLandingAuthError(null);
            setMissingGeminiKeyPrompt(null);
            showToast('Pengaturan Gemini API Key & Google Client ID berhasil disimpan.');
          }}
        />

        {toastState && (
          <div className="no-print fixed bottom-5 right-5 z-50 max-w-md bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-xl border border-slate-700 flex items-center gap-3">
            <span className="leading-snug flex-1">{toastState.message}</span>
            <button
              type="button"
              onClick={() => setToastState(null)}
              className="p-1 text-slate-400 hover:text-white shrink-0"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="sfi-app-shell min-h-screen flex flex-col bg-[#F3F6FA]">
      {/* Top Header for Pages 1, 2, and 3 with Session Status (Google Profile + Logout OR Guest Login Google) */}
      <header className="no-print sticky top-0 z-40 h-[57px] bg-white border-b border-slate-200 px-5 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            if (!progress.active && !isAuditing) {
              navigateToPage('AUDIT');
            }
          }}
          className="text-base font-bold tracking-tight text-[#004A86] whitespace-nowrap shrink-0"
        >
          Intel SFI Module Studio
        </a>

        {/* Zone 2: Clean Single-line Text Navigation Links */}
        <nav className="hidden lg:flex items-center gap-6 text-xs font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setIsArchiveOpen(true)}
            className="hover:text-[#0068B5] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            <Archive className="w-3.5 h-3.5" />
            Arsip Lokal ({archives.length})
          </button>
          <button
            type="button"
            disabled={isZipping}
            onClick={handleDownloadZip}
            className="hover:text-[#0068B5] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            <FileArchive className="w-3.5 h-3.5" />
            {isZipping ? 'Menyiapkan ZIP...' : 'Unduh ZIP'}
          </button>
          <button
            type="button"
            onClick={() => {
              setGoogleModalInitialAction(null);
              setIsGoogleModalOpen(true);
            }}
            className="hover:text-[#0068B5] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            <Cloud className="w-3.5 h-3.5" />
            Drive / Docs / Slides
          </button>
          {currentPage !== 'WORKSPACE' && (
            <button
              type="button"
              onClick={() => navigateToPage('WORKSPACE')}
              disabled={progress.active || isAuditing}
              className="hover:text-[#0068B5] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Workspace Modul
            </button>
          )}
        </nav>

        {/* Zone 3: Top-Right Google Session (Profile + Keluar Logout) OR Guest Mode (Login Google) + Settings Gear */}
        <div className="flex items-center gap-2 shrink-0">
          {googleUser && hasGoogleToken ? (
            <div className="flex items-center gap-2 pl-1.5 pr-1.5 py-1 rounded-lg border border-slate-200 bg-slate-50">
              {googleUser.photoURL ? (
                <img
                  src={googleUser.photoURL}
                  alt={googleUser.displayName}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover shrink-0 border border-slate-200"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-[#0068B5] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {(googleUser.displayName || 'G').charAt(0).toUpperCase()}
                </div>
              )}
              <span className="text-xs font-semibold text-slate-800 max-w-[130px] truncate hidden sm:inline">
                {googleUser.displayName}
              </span>
              <button
                type="button"
                onClick={() => void handleGoogleSignOut()}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-700 text-[11px] font-semibold transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                title="Keluar dan kembali ke halaman depan"
              >
                <LogOut className="w-3 h-3" />
                <span>Keluar (Logout)</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isGoogleSigningIn}
              onClick={() => void handleGoogleSignIn()}
              className="px-3 py-1.5 rounded-lg border border-slate-300 hover:border-[#0068B5] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              {isGoogleSigningIn ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#0068B5]" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
              )}
              <span>{isGoogleSigningIn ? 'Menghubungkan...' : 'Login Google'}</span>
            </button>
          )}

          {/* Gear Icon Button for Gemini API Key & GOOGLE_CLIENT_ID Configuration */}
          <button
            type="button"
            onClick={() => {
              setMissingGeminiKeyPrompt(null);
              setIsGoogleSettingsOpen(true);
            }}
            className="p-2 rounded-lg border border-slate-200 hover:border-[#0068B5] bg-white hover:bg-sky-50/60 text-slate-600 hover:text-[#0068B5] transition-colors shrink-0"
            title="Pengaturan Gemini API Key & Google Client ID"
            aria-label="Pengaturan Gemini API Key dan Google Client ID"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile / Tablet Quick Actions Row */}
      <div className="no-print lg:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium text-slate-700">
        <button
          type="button"
          onClick={() => setIsArchiveOpen(true)}
          className="whitespace-nowrap inline-flex items-center gap-1.5"
        >
          <Archive className="w-3.5 h-3.5 text-[#0068B5]" />
          Arsip ({archives.length})
        </button>
        <button
          type="button"
          onClick={handleDownloadZip}
          className="whitespace-nowrap inline-flex items-center gap-1.5"
        >
          <FileArchive className="w-3.5 h-3.5 text-[#0068B5]" />
          Unduh ZIP
        </button>
        <button
          type="button"
          onClick={() => {
            setGoogleModalInitialAction(null);
            setIsGoogleModalOpen(true);
          }}
          className="whitespace-nowrap inline-flex items-center gap-1.5"
        >
          <Cloud className="w-3.5 h-3.5 text-[#0068B5]" />
          Google Workspace
        </button>
        {currentPage !== 'WORKSPACE' && (
          <button
            type="button"
            onClick={() => navigateToPage('WORKSPACE')}
            className="whitespace-nowrap inline-flex items-center gap-1.5"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#0068B5]" />
            Workspace Modul
          </button>
        )}
      </div>

      {/* Global 3-Step Indicator Bar */}
      <WorkflowStepper
        currentPage={currentPage}
        hasAuditResult={Boolean(auditResult)}
        hasSourceText={config.rawText.trim().length > 0}
        hasGeneratedModule={progress.completedStages.includes(3)}
        isBusy={progress.active || isAuditing}
        onNavigate={navigateToPage}
      />

      {/* ================= PAGE VIEW ROUTER ================= */}
      <main id="studio" className="flex-1 flex flex-col min-w-0">
        {/* HALAMAN 1: UPLOAD & AUDIT DOKUMEN */}
        {currentPage === 'AUDIT' && (
          <AuditPage
            config={config}
            onChangeConfig={(next) => {
              if (next.uploadedFileName && next.uploadedFileName !== config.uploadedFileName) {
                setAuditResult(null);
                setAuditError(null);
              }
              setConfig(next);
            }}
            auditResult={auditResult}
            isAuditing={isAuditing}
            auditStatusMessage={auditStatusMessage}
            auditError={auditError}
            onRunAudit={handleRunDocumentAudit}
            onProceedToConfigure={() => navigateToPage('CONFIGURE')}
            isGoogleConnected={Boolean(googleUser && hasGoogleToken)}
            isGoogleSigningIn={isGoogleSigningIn}
            onSignInGoogle={handleGoogleSignIn}
            onLoadDraftPackage={handleLoadDraftFromDrive}
          />
        )}

        {/* HALAMAN 2: KONFIGURASI REKOMENDASI, PELENGKAP MATERI & GENERATE */}
        {currentPage === 'CONFIGURE' && (
          <ConfigureGeneratePage
            config={config}
            onChangeConfig={setConfig}
            auditResult={auditResult}
            editedAdditions={editedGapAdditions}
            selectedGapIndexes={selectedGapIndexes}
            educatorNotes={educatorNotes}
            onChangeEditedAddition={(idx, value) => {
              setEditedGapAdditions((prev) => {
                const next = [...prev];
                next[idx] = value;
                return next;
              });
            }}
            onToggleGapSelection={(idx) => {
              setSelectedGapIndexes((prev) =>
                prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
              );
            }}
            onChangeEducatorNotes={setEducatorNotes}
            onBackToAudit={() => navigateToPage('AUDIT')}
            onGenerate={(opts) => void handleGenerateFullPackage(undefined, opts)}
            progress={progress}
          />
        )}

        {/* HALAMAN 3: WORKSPACE HASIL & EKSPOR */}
        {currentPage === 'WORKSPACE' && (
          <div className="flex-1 flex flex-col min-w-0">
            {/* Workspace Context Sub-Bar + 4 Result Tabs */}
            <div className="no-print sticky top-[57px] z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
              <div className="max-w-[1180px] mx-auto px-5 pt-3 pb-2 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => navigateToPage('CONFIGURE')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:border-[#0068B5] hover:text-[#0068B5] bg-white text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Revisi Konfigurasi (Hal. 2)
                  </button>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {pkg.metadata.title}
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-2 font-mono tabular-nums">
                      <span>{pkg.metadata.age_group}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pkg.metadata.total_duration_minutes} menit</span>
                      <span aria-hidden="true">·</span>
                      <span>{pkg.teacher_deck_slides.length} slide</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setGoogleModalInitialAction('drive_bundle');
                      setIsGoogleModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#0068B5] hover:bg-[#00518F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <FolderUp className="w-3.5 h-3.5" />
                    Simpan Paket ke Google Drive
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGoogleModalInitialAction(null);
                      setIsGoogleModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:border-[#0068B5] bg-white text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Cloud className="w-3.5 h-3.5 text-[#0068B5]" />
                    Docs &amp; Slides
                  </button>
                  <button
                    type="button"
                    disabled={isZipping}
                    onClick={handleDownloadZip}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:border-[#0068B5] bg-white text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <FileArchive className="w-3.5 h-3.5 text-[#0068B5]" />
                    {isZipping ? 'Menyiapkan...' : 'Unduh ZIP'}
                  </button>
                  <button
                    type="button"
                    onClick={handlePrimaryPrintClick}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:border-[#0068B5] bg-white text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#0068B5]" />
                    Cetak PDF
                  </button>
                </div>
              </div>

              {/* 4 Result Tabs */}
              <div className="max-w-[1180px] mx-auto px-5 flex items-center gap-1 overflow-x-auto">
                {workspaceTabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 ${
                        isActive
                          ? 'border-[#0068B5] text-[#0068B5]'
                          : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                      }`}
                    >
                      {tab.icon}
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Full-Width Centered Tab Content Canvas */}
            <div className="flex-1 p-5 lg:p-7 overflow-x-auto">
              <div className="max-w-[1140px] mx-auto">
                {activeTab === 'educator' && (
                  <EducatorGuideTab
                    pkg={pkg}
                    media={media}
                    onUpdateCoverImage={(coverImage) =>
                      setMedia((prev) => ({ ...prev, coverImage }))
                    }
                    onRegenerateStage1={handleRegenerateStage1}
                    isRegenerating={regenStage === 1}
                    onPrintA4={() => openPrintPreview('educator')}
                    onExportGoogleDocs={() => {
                      setGoogleModalInitialAction('docs');
                      setIsGoogleModalOpen(true);
                    }}
                  />
                )}

                {activeTab === 'deck' && (
                  <TeacherDeckTab
                    pkg={pkg}
                    media={media}
                    activeSlideIndex={activeSlideIndex}
                    onSelectSlideIndex={setActiveSlideIndex}
                    onUploadSlideImage={(slideNumber, dataUrl) => {
                      setMedia((prev) => {
                        const nextSlideImages = { ...prev.slideImages };
                        if (dataUrl) {
                          nextSlideImages[slideNumber] = dataUrl;
                        } else {
                          delete nextSlideImages[slideNumber];
                        }
                        return { ...prev, slideImages: nextSlideImages };
                      });
                    }}
                    onRegenerateStage2={handleRegenerateStage2}
                    isRegenerating={regenStage === 2}
                    onPrintDeck={() => openPrintPreview('deck')}
                    onExportGoogleSlides={() => {
                      setGoogleModalInitialAction('slides');
                      setIsGoogleModalOpen(true);
                    }}
                  />
                )}

                {activeTab === 'worksheet' && (
                  <StudentWorksheetTab
                    pkg={pkg}
                    onJumpToSlide={handleJumpToSlide}
                    onRegenerateStage3={handleRegenerateStage3}
                    isRegenerating={regenStage === 3}
                    onPrintA4={() => openPrintPreview('worksheet')}
                    onExportGoogleDocs={() => {
                      setGoogleModalInitialAction('worksheet_docs');
                      setIsGoogleModalOpen(true);
                    }}
                  />
                )}

                {activeTab === 'working' && (
                  <WorkingFilesJsonTab
                    pkg={pkg}
                    onApplyJsonEdit={(updated) => {
                      setPkg(updated);
                      upsertActiveArchive(updated, media, false);
                      showToast('Perubahan JSON Schema V2.0 diterapkan ke seluruh pratinjau.');
                    }}
                    onDownloadZip={handleDownloadZip}
                    isZipping={isZipping}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modals & Drawers */}
      <GoogleWorkspaceModal
        isOpen={isGoogleModalOpen}
        onClose={() => {
          setIsGoogleModalOpen(false);
          setGoogleModalInitialAction(null);
        }}
        pkg={pkg}
        user={googleUser}
        hasToken={hasGoogleToken}
        isSigningIn={isGoogleSigningIn}
        onSignIn={async () => {
          await handleGoogleSignIn();
        }}
        onSignOut={handleGoogleSignOut}
        onOpenSettings={() => setIsGoogleSettingsOpen(true)}
        onExportSuccess={handleWorkspaceExportSuccess}
        initialAction={googleModalInitialAction}
      />

      <GoogleSettingsModal
        isOpen={isGoogleSettingsOpen}
        onClose={() => {
          setIsGoogleSettingsOpen(false);
          setMissingGeminiKeyPrompt(null);
          setPendingAiTrigger(null);
        }}
        hasServerGeminiKey={hasServerGeminiKey}
        missingGeminiKeyPrompt={missingGeminiKeyPrompt}
        onSaved={() => {
          setMissingGeminiKeyPrompt(null);
          const trigger = pendingAiTrigger;
          setPendingAiTrigger(null);
          showToast('Pengaturan Gemini API Key & Google Client ID berhasil disimpan.');
          if (trigger && hasAvailableGeminiApiKey(hasServerGeminiKey)) {
            setTimeout(() => {
              if (trigger === 'audit') {
                void handleRunDocumentAudit();
              } else if (trigger === 'generate') {
                void handleGenerateFullPackage();
              }
            }, 620);
          }
        }}
      />

      <PrintPreviewModal
        isOpen={isPrintPreviewOpen}
        initialArtifact={printPreviewArtifact}
        pkg={pkg}
        media={media}
        onClose={() => setIsPrintPreviewOpen(false)}
        onJumpToSlide={(slideNumber) => {
          setIsPrintPreviewOpen(false);
          handleJumpToSlide(slideNumber);
        }}
      />

      <ArchiveDrawer
        isOpen={isArchiveOpen}
        onClose={() => setIsArchiveOpen(false)}
        archives={archives}
        activeId={activeArchiveId}
        onSelectArchive={(item) => {
          setActiveArchiveId(item.id);
          setPkg(item.data);
          setMedia(item.media ?? { slideImages: {} });
          setActiveSlideIndex(0);
          setActiveTab('educator');
          navigateToPage('WORKSPACE');
          showToast(`Modul "${item.data.metadata.title}" dimuat ke Workspace.`);
        }}
        onDuplicateArchive={(item) => {
          const dup: ArchivedModule = {
            id: `sfi_dup_${Date.now()}`,
            savedAt: new Date().toISOString(),
            data: {
              ...item.data,
              metadata: {
                ...item.data.metadata,
                title: `${item.data.metadata.title} (Salinan)`,
              },
            },
            media: item.media ?? { slideImages: {} },
          };
          setArchives((prev) => [dup, ...prev]);
          showToast('Salinan modul berhasil ditambahkan ke arsip.');
        }}
        onDeleteArchive={(id) => {
          setArchives((prev) => {
            const next = prev.filter((x) => x.id !== id);
            if (next.length === 0) {
              return [
                {
                  id: 'sample-plant-food-v2',
                  savedAt: new Date().toISOString(),
                  data: SAMPLE_PLANT_FOOD_MODULE,
                  media: { slideImages: {} },
                },
              ];
            }
            return next;
          });
          showToast('Modul dihapus dari arsip lokal.');
        }}
      />

      {/* Non-Intrusive Toast Notification (with Direct Link support for Drive/Docs/Slides) */}
      {toastState && (
        <div className="no-print fixed bottom-5 right-5 z-50 max-w-md bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-xl border border-slate-700 flex items-center gap-3">
          <span className="leading-snug flex-1">{toastState.message}</span>
          {toastState.url && (
            <a
              href={toastState.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 rounded-lg bg-[#00A3E0] hover:bg-[#008EC4] text-white font-semibold whitespace-nowrap inline-flex items-center gap-1 shrink-0"
            >
              {toastState.linkLabel || 'Buka'}
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <button
            type="button"
            onClick={() => setToastState(null)}
            className="p-1 text-slate-400 hover:text-white shrink-0"
            aria-label="Tutup notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
