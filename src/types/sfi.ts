import {
  INTERNAL_AGE_GROUPS,
  INTERNAL_SFI_TOPICS,
  INTERNAL_SUBJECT_AREAS,
} from '../data/sfiKnowledgeBase';
import { validateModuleConsistency } from '../services/consistencyValidator';

export type AgeGroup = 'Usia 05–10' | 'Usia 10–14' | 'Usia 14–19';

export type TopicName =
  | 'Pemikiran Komputasional'
  | 'Sains Data'
  | 'Perancangan Desain'
  | 'AI & Pembelajaran Mesin'
  | 'Pemrograman dan Coding'
  | 'Simulasi & Pemodelan';

export type IconKey =
  | 'ICON_CT'
  | 'ICON_DS'
  | 'ICON_DT'
  | 'ICON_AI'
  | 'ICON_CODE'
  | 'ICON_SIM';

export type SubjectArea =
  | 'Sains, Teknologi, Rekayasa, Matematika (STEM)'
  | 'Manusia'
  | 'Seni Bahasa';

export type OverviewPhase = 'Perkenalan' | 'Pengembangan' | 'Kesimpulan';
export type SlidePhase = 'Cover' | 'Perkenalan' | 'Pengembangan' | 'Kesimpulan' | 'Closing';
export type BranchTrack = 'ALL' | 'OPTION_1_NON_TECH' | 'OPTION_2_TECH';

export type SlideLayoutType =
  | 'TITLE_COVER'
  | 'SECTION_DIVIDER'
  | 'CONCEPT_BULLETS'
  | 'SCENARIO_DISCUSSION'
  | 'STEP_BY_STEP_TUTORIAL'
  | 'CHALLENGE_PROMPT'
  | 'CODE_WALKTHROUGH'
  | 'SFI_PILLAR_CLOSING';

export type SfiCalloutType = 'NONE' | 'Keterampilan' | 'Mindset';

export type WorksheetTaskType =
  | 'OBSERVATION_TABLE'
  | 'DRAWING_SKETCH_BOX'
  | 'GUIDED_QUESTIONS'
  | 'CODE_OR_PARAMETER_LAB'
  | 'FLOWCHART_DIAGRAM';

export type WorkingFileType =
  | 'PYTHON_SCRIPT'
  | 'JUPYTER_NOTEBOOK_JSON'
  | 'CSV_DATASET'
  | 'MARKDOWN_GUIDE';

export interface SfiTopicItem {
  topic_name: TopicName;
  sub_skill: string;
  icon_key: IconKey;
}

export interface SfiThemeStyling {
  primary_topic_hex: string;
  age_badge_hex: string;
  subject_badge_hex: string;
}

export interface SfiMetadata {
  title: string;
  age_group: AgeGroup;
  topics: SfiTopicItem[];
  subject_area: SubjectArea;
  specific_subjects: string[];
  total_duration_minutes: number;
  theme_styling: SfiThemeStyling;
}

export interface SfiCoverSummary {
  summary: string;
  key_concepts: string[];
  software_and_tools: string[];
  learning_objectives: string[];
  learning_outcomes: string[];
  real_world_applications: string;
}

export interface SfiOverviewPhaseItem {
  phase: OverviewPhase;
  duration_minutes: number;
  slide_range: string;
  activity_highlights: string[];
  innovation_skills: string[];
}

export interface SfiPreparation {
  logistics_items: string[];
  installation_steps: string[];
  additional_notes?: string;
}

export interface SfiActivityGuide {
  introduction_summary: string;
  development_summary: string;
  has_branching_options: boolean;
  option_1_label?: string;
  option_2_label?: string;
  conclusion_summary: string;
}

export interface SfiTroubleshootingItem {
  item_number: number;
  problem: string;
  possible_cause: string;
  resolution: string;
}

export interface SfiAssessmentRubricItem {
  skill_focus: string;
  learning_outcome: string;
  approaching_expectations: string;
  meets_expectations: string;
  exceeds_expectations: string;
}

export interface SfiTeacherDeckSlide {
  slide_number: number;
  phase: SlidePhase;
  branch_track: BranchTrack;
  layout_type: SlideLayoutType;
  slide_title: string;
  bullet_points: string[];
  formula_or_code_snippet?: string;
  visual_placeholder_description?: string;
  on_screen_question?: string;
  educator_script_actions: string[];
  guiding_questions?: string[];
  sfi_callout_type?: SfiCalloutType;
  sfi_callout_title?: string;
  sfi_callout_text?: string;
}

export interface SfiWorksheetQuestion {
  prompt: string;
  age_hint?: string;
  answer_lines: number;
}

export interface SfiWorksheetTask {
  task_number: number;
  task_title: string;
  linked_slide_range: string;
  task_type: WorksheetTaskType;
  instructions: string;
  table_columns?: string[];
  table_row_count?: number;
  questions?: SfiWorksheetQuestion[];
}

export interface SfiChallengeLab {
  problem_statement: string;
  constraints: string[];
  design_prompts: string[];
}

export interface SfiReflection {
  reflection_questions: string[];
  skill_checklist: string[];
}

export interface SfiStudentWorksheet {
  age_adaptation_level: AgeGroup;
  estimated_minutes: number;
  mission_story: string;
  mission_goal: string;
  tasks: SfiWorksheetTask[];
  challenge_lab: SfiChallengeLab;
  reflection: SfiReflection;
}

export interface SfiWorkingFile {
  filename: string;
  file_type: WorkingFileType;
  description: string;
  content: string;
}

export interface PedagogicalReconstructionElement {
  element_key: PedagogicalElementKey;
  element_label: string;
  status: AuditElementStatus;
  source_evidence?: string;
  provenance?: SourceEvidenceProvenance[];
  reconstructed_content?: string;
  missing_note?: string;
}

export interface IndonesianCurriculumAlignment {
  curriculum_name?: string;
  curriculum_version?: string;
  cp_code?: string;
  cp_element?: string;
  cp_description?: string;
  phase?: string;
  grade?: string;
  learning_objectives?: string[];
  learning_indicators?: string[];
  assessment_evidence?: string[];
}

export type ArtifactReadinessStatus = 'READY' | 'NOT_GENERATED';

export interface ModuleGenerationScope {
  educator_guide_ready: boolean;
  teacher_deck_ready: boolean;
  student_worksheet_ready: boolean;
  working_files_ready: boolean;
  educator_guide_status?: ArtifactReadinessStatus;
  teacher_deck_status?: ArtifactReadinessStatus;
  student_worksheet_status?: ArtifactReadinessStatus;
  working_files_status?: ArtifactReadinessStatus;
  source_type?: DetectedSourceType;
}

export interface SfiModulePackageV2 {
  schema_version: '2.0-SFI-COMPLETE';
  metadata: SfiMetadata;
  cover_summary: SfiCoverSummary;
  section_1_overview: SfiOverviewPhaseItem[];
  section_2_preparation: SfiPreparation;
  section_3_activity_guide: SfiActivityGuide;
  section_4_troubleshooting: SfiTroubleshootingItem[];
  section_5_assessment_rubric: SfiAssessmentRubricItem[];
  teacher_deck_slides: SfiTeacherDeckSlide[];
  student_worksheet: SfiStudentWorksheet;
  working_files_bundle: SfiWorkingFile[];
  pedagogical_reconstruction?: PedagogicalReconstructionElement[];
  curriculum_alignment?: IndonesianCurriculumAlignment;
  generation_scope?: ModuleGenerationScope;
}

export interface Stage1Payload {
  schema_version: '2.0-SFI-COMPLETE';
  metadata: SfiMetadata;
  cover_summary: SfiCoverSummary;
  section_1_overview: SfiOverviewPhaseItem[];
  section_2_preparation: SfiPreparation;
  section_3_activity_guide: SfiActivityGuide;
  section_4_troubleshooting: SfiTroubleshootingItem[];
  section_5_assessment_rubric: SfiAssessmentRubricItem[];
  pedagogical_reconstruction?: PedagogicalReconstructionElement[];
  curriculum_alignment?: IndonesianCurriculumAlignment;
}

export interface Stage2Payload {
  teacher_deck_slides: SfiTeacherDeckSlide[];
}

export interface Stage3Payload {
  student_worksheet: SfiStudentWorksheet;
  working_files_bundle: SfiWorkingFile[];
}

export interface SlideMediaMap {
  coverImage?: string;
  slideImages: Record<number, string>;
}

export interface ArchivedModule {
  id: string;
  savedAt: string;
  data: SfiModulePackageV2;
  media?: SlideMediaMap;
}

export interface TopicSelectionConfig {
  topic_name: TopicName;
  sub_skill: string;
}

export interface GeneratorInputConfig {
  rawText: string;
  moduleTitle?: string;
  uploadedFileName?: string;
  pdfBase64?: string;
  pdfMimeType?: string;
  ageGroup: AgeGroup;
  topics: TopicSelectionConfig[];
  subjectArea: SubjectArea;
  specificSubjects: string;
  totalDurationMinutes: number;
  curriculumAlignment?: IndonesianCurriculumAlignment;
}

export type ValidationStatus = 'VALID' | 'PARTIAL' | 'INVALID';

export interface CrossArtifactCheckResult {
  id: string;
  label: string;
  status: 'PASS' | 'WARN' | 'FAIL' | 'SKIPPED_NOT_GENERATED';
  detail: string;
}

export interface SyncAuditReport {
  isValid: boolean;
  validationStatus?: ValidationStatus;
  partialNotice?: string;
  artifactStatuses?: {
    educatorGuide: ArtifactReadinessStatus;
    teacherDeck: ArtifactReadinessStatus;
    studentWorksheet: ArtifactReadinessStatus;
    workingFiles: ArtifactReadinessStatus;
  };
  totalSlides: number;
  overviewDurationSum: number;
  expectedDuration: number;
  timeSplit: {
    introPct: number;
    devPct: number;
    conclusionPct: number;
  };
  slideRangeIssues: string[];
  timeIssues: string[];
  schemaIssues: string[];
  consistencyIssues?: string[];
  potentialMismatches?: string[];
  crossArtifactChecks?: CrossArtifactCheckResult[];
}

export type AuditTopicRelevanceLevel = 'UTAMA (Primary Theme)' | 'PENDUKUNG (Secondary)';

export interface AuditTopicRecommendation {
  topic_name: TopicName;
  sub_skill: string;
  relevance_level: AuditTopicRelevanceLevel;
  reasoning: string;
}

export interface AuditCategoryRecommendations {
  recommended_age_group: AgeGroup;
  age_reasoning: string;
  recommended_topics: AuditTopicRecommendation[];
  recommended_subject_area: SubjectArea;
  subject_area_reasoning: string;
  detected_specific_subjects: string[];
}

export type DetectedSourceType =
  | 'RANCANGAN_PEMBELAJARAN_GURU'
  | 'WORKSHEET_SISWA_LKPD'
  | 'BAHAN_AJAR_ARTIKEL'
  | 'IDE_ATAU_TOPIK_MENTAH';

export type AgentConfidenceLevel = 'Tinggi' | 'Sedang' | 'Rendah';

export interface InputSourceAnalysis {
  detected_source_type: DetectedSourceType;
  confidence_level: AgentConfidenceLevel;
  agent_strategy_summary: string;
}

export const SOURCE_TYPE_LABELS: Record<DetectedSourceType, string> = {
  RANCANGAN_PEMBELAJARAN_GURU: 'Rancangan Pembelajaran Guru (RPP)',
  WORKSHEET_SISWA_LKPD: 'Worksheet Siswa (LKPD)',
  BAHAN_AJAR_ARTIKEL: 'Bahan Ajar / Artikel',
  IDE_ATAU_TOPIK_MENTAH: 'Ide / Topik Mentah',
};

export type AuditElementStatus =
  | 'DITEMUKAN_DI_SUMBER'
  | 'DIREKONSTRUKSI_AGENT'
  | 'PERLU_DILENGKAPI';

export interface AuditContentStructureItem {
  element_name: string;
  status: AuditElementStatus;
  extracted_summary: string;
}

export type AuditGapCategory =
  | 'Detail Kegiatan & Langkah Guru'
  | 'Perangkat Lunak & Link Modul/Tools'
  | 'Percabangan Teknis vs Non-Teknis'
  | 'Troubleshooting & Keamanan'
  | 'Penyesuaian Durasi & Fase SFI';

export interface AuditSfiGapRecommendation {
  category: AuditGapCategory;
  missing_or_weak_info: string;
  suggested_addition: string;
}

export interface SourceEvidenceProvenance {
  filename?: string;
  page?: number | string;
  section?: string;
  quote?: string;
}

export interface SourceExtractionItem {
  value: string;
  provenance?: SourceEvidenceProvenance[];
}

export interface SourceExtractionSummary {
  document_title?: string;
  subject?: string;
  grade_level?: string;
  learning_phase?: string;
  topic?: string;
  explicit_objectives: string[];
  student_activities: string[];
  instructions: string[];
  questions: string[];
  tools_and_materials: string[];
  expected_student_products: string[];
  assessment_criteria: string[];
  estimated_duration_minutes?: number;
  evidence_locations?: SourceEvidenceProvenance[];
}

export type PedagogicalElementKey =
  | 'learning_context'
  | 'key_concepts'
  | 'learning_objectives'
  | 'learning_outcomes'
  | 'real_world_application'
  | 'prerequisite_knowledge'
  | 'teacher_preparation'
  | 'required_tools_and_materials'
  | 'introduction_activities'
  | 'development_activities'
  | 'conclusion_activities'
  | 'teacher_facilitation_instructions'
  | 'student_activity_descriptions'
  | 'guiding_questions'
  | 'assessment_strategy'
  | 'assessment_rubric'
  | 'reflection_questions'
  | 'social_emotional_learning_opportunities'
  | 'relevant_intel_sfi_mindset'
  | 'relevant_intel_sfi_skillset';

export const PEDAGOGICAL_RECONSTRUCTION_ELEMENTS: {
  key: PedagogicalElementKey;
  label: string;
}[] = [
  { key: 'learning_context', label: '1. Konteks Pembelajaran' },
  { key: 'key_concepts', label: '2. Konsep Kunci' },
  { key: 'learning_objectives', label: '3. Tujuan Pembelajaran' },
  { key: 'learning_outcomes', label: '4. Hasil Pembelajaran' },
  { key: 'real_world_application', label: '5. Aplikasi Dunia Nyata' },
  { key: 'prerequisite_knowledge', label: '6. Pengetahuan Prasyarat' },
  { key: 'teacher_preparation', label: '7. Persiapan Guru' },
  { key: 'required_tools_and_materials', label: '8. Alat & Bahan yang Dibutuhkan' },
  { key: 'introduction_activities', label: '9. Aktivitas Pendahuluan' },
  { key: 'development_activities', label: '10. Aktivitas Pengembangan' },
  { key: 'conclusion_activities', label: '11. Aktivitas Kesimpulan' },
  { key: 'teacher_facilitation_instructions', label: '12. Instruksi Fasilitasi Guru' },
  { key: 'student_activity_descriptions', label: '13. Deskripsi Aktivitas Siswa' },
  { key: 'guiding_questions', label: '14. Pertanyaan Pemantik' },
  { key: 'assessment_strategy', label: '15. Strategi Asesmen' },
  { key: 'assessment_rubric', label: '16. Rubrik Penilaian' },
  { key: 'reflection_questions', label: '17. Pertanyaan Refleksi' },
  { key: 'social_emotional_learning_opportunities', label: '18. Peluang Pembelajaran Sosial-Emosional (SEL)' },
  { key: 'relevant_intel_sfi_mindset', label: '19. Pola Pikir (Mindset) Intel SFI Relevan' },
  { key: 'relevant_intel_sfi_skillset', label: '20. Keterampilan (Skillset) Intel SFI Relevan' },
];

export const READINESS_SCORE_LABEL = 'Skor Kesiapan Dokumen untuk Rekonstruksi';

export interface ReadinessScoreCriterion {
  id: string;
  label: string;
  earned_points: number;
  max_points: number;
  detail: string;
}

export interface ReadinessScoreBreakdown {
  label: string;
  total_score: number;
  criteria: ReadinessScoreCriterion[];
}

export type AuditFindingCategory =
  | 'CONTRADICTION'
  | 'POTENTIAL_MISMATCH'
  | 'MISSING_INFORMATION';

export interface AuditConsistencyFinding {
  category: AuditFindingCategory;
  message: string;
  source_basis: string;
}

export interface StructuredAuditLayers {
  source_evidence: Array<{
    label: string;
    content: string;
    provenance?: SourceEvidenceProvenance[];
  }>;
  ai_interpretation: Array<{
    label: string;
    content: string;
  }>;
  missing_information: Array<{
    label: string;
    reason: string;
  }>;
  recommendations: Array<{
    category: string;
    detail: string;
  }>;
  curriculum_alignment_status: 'TERSEDIA' | 'BELUM_TERSEDIA_OPSIONAL';
  contradiction_warnings: string[];
  audit_findings?: AuditConsistencyFinding[];
}

export interface SfiDocumentAuditResult {
  input_source_analysis: InputSourceAnalysis;
  readiness_score: number;
  readiness_score_label?: string;
  readiness_breakdown?: ReadinessScoreBreakdown;
  detected_title: string;
  detected_duration_minutes: number;
  category_recommendations: AuditCategoryRecommendations;
  content_structure_audit: AuditContentStructureItem[];
  sfi_gap_recommendations: AuditSfiGapRecommendation[];
  source_extraction?: SourceExtractionSummary;
  pedagogical_reconstruction?: PedagogicalReconstructionElement[];
  curriculum_alignment?: IndonesianCurriculumAlignment;
  structured_audit_layers?: StructuredAuditLayers;
}

export const SFI_AGE_GROUPS: { value: AgeGroup; hex: string; shortLabel: string; pedagogyNote: string }[] =
  INTERNAL_AGE_GROUPS.map(({ value, hex, shortLabel, pedagogyNote }) => ({
    value,
    hex,
    shortLabel,
    pedagogyNote,
  }));

export const SFI_TOPICS: {
  name: TopicName;
  hex: string;
  icon_key: IconKey;
  defaultSubSkill: string;
}[] = INTERNAL_SFI_TOPICS.map(({ name, hex, icon_key, defaultSubSkill }) => ({
  name,
  hex,
  icon_key,
  defaultSubSkill,
}));

export const SFI_SUBJECT_AREAS: { value: SubjectArea; hex: string }[] = INTERNAL_SUBJECT_AREAS;

export const SFI_SUBJECT_BADGE_HEX = '#00B5F1';

export function getAgeHex(ageGroup: AgeGroup): string {
  return SFI_AGE_GROUPS.find((a) => a.value === ageGroup)?.hex ?? '#00A3E0';
}

export function getTopicMeta(topicName: TopicName) {
  return SFI_TOPICS.find((t) => t.name === topicName) ?? SFI_TOPICS[0];
}

export function parseSlideRangeBounds(rangeStr: string): { start: number; end: number } | null {
  const matches = rangeStr.match(/\d+/g);
  if (!matches || matches.length === 0) return null;
  const start = parseInt(matches[0], 10);
  const end = matches.length > 1 ? parseInt(matches[matches.length - 1], 10) : start;
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return { start: Math.min(start, end), end: Math.max(start, end) };
}

export function computeSyncAudit(pkg: SfiModulePackageV2): SyncAuditReport {
  return validateModuleConsistency(pkg);
}

export function getArtifactReadiness(pkg: SfiModulePackageV2): {
  educatorGuide: ArtifactReadinessStatus;
  teacherDeck: ArtifactReadinessStatus;
  studentWorksheet: ArtifactReadinessStatus;
  workingFiles: ArtifactReadinessStatus;
} {
  const scope = pkg.generation_scope;
  const educatorGuide: ArtifactReadinessStatus =
    scope?.educator_guide_status ??
    (scope ? (scope.educator_guide_ready ? 'READY' : 'NOT_GENERATED') : pkg.cover_summary && pkg.section_1_overview?.length ? 'READY' : 'NOT_GENERATED');

  const teacherDeck: ArtifactReadinessStatus =
    scope?.teacher_deck_status ??
    (scope ? (scope.teacher_deck_ready ? 'READY' : 'NOT_GENERATED') : (pkg.teacher_deck_slides?.length ?? 0) > 0 ? 'READY' : 'NOT_GENERATED');

  const studentWorksheet: ArtifactReadinessStatus =
    scope?.student_worksheet_status ??
    (scope ? (scope.student_worksheet_ready ? 'READY' : 'NOT_GENERATED') : (pkg.student_worksheet?.tasks?.length ?? 0) > 0 ? 'READY' : 'NOT_GENERATED');

  const workingFiles: ArtifactReadinessStatus =
    scope?.working_files_status ??
    (scope ? (scope.working_files_ready ? 'READY' : 'NOT_GENERATED') : (pkg.working_files_bundle?.length ?? 0) > 0 ? 'READY' : 'NOT_GENERATED');

  return {
    educatorGuide,
    teacherDeck,
    studentWorksheet,
    workingFiles,
  };
}

export function createMinimalStudentWorksheetSkeleton(
  ageGroup: AgeGroup,
  estimatedMinutes: number
): SfiStudentWorksheet {
  return {
    age_adaptation_level: ageGroup,
    estimated_minutes: Math.max(15, Math.min(180, Math.round(estimatedMinutes * 0.6) || 45)),
    mission_story: 'Student Worksheet belum di-generate (status: NOT_GENERATED). Klik "Buat Student Worksheet" untuk menyusun LKPD adaptif.',
    mission_goal: 'Menunggu proses generate Stage 3 on-demand.',
    tasks: [],
    challenge_lab: {
      problem_statement: 'Belum di-generate.',
      constraints: [],
      design_prompts: [],
    },
    reflection: {
      reflection_questions: [],
      skill_checklist: [],
    },
  };
}

/**
 * Normalizes a legacy or partial SfiModulePackageV2 so archived modules
 * (including SAMPLE_PLANT_FOOD_MODULE and older localStorage entries)
 * remain 100% compatible with new optional fields and generation_scope.
 */
export function normalizeSfiPackageV2(raw: SfiModulePackageV2): SfiModulePackageV2 {
  const slides = Array.isArray(raw.teacher_deck_slides) ? raw.teacher_deck_slides : [];
  const tasks = Array.isArray(raw.student_worksheet?.tasks) ? raw.student_worksheet.tasks : [];
  const workingFiles = Array.isArray(raw.working_files_bundle) ? raw.working_files_bundle : [];

  const educatorReady = raw.generation_scope?.educator_guide_ready ?? Boolean(raw.cover_summary && raw.section_1_overview?.length);
  const deckReady = raw.generation_scope?.teacher_deck_ready ?? slides.length > 0;
  const worksheetReady = raw.generation_scope?.student_worksheet_ready ?? tasks.length > 0;
  const wfReady = raw.generation_scope?.working_files_ready ?? workingFiles.length > 0;

  const defaultScope: ModuleGenerationScope = {
    educator_guide_ready: educatorReady,
    teacher_deck_ready: deckReady,
    student_worksheet_ready: worksheetReady,
    working_files_ready: wfReady,
    educator_guide_status: educatorReady ? 'READY' : 'NOT_GENERATED',
    teacher_deck_status: deckReady ? 'READY' : 'NOT_GENERATED',
    student_worksheet_status: worksheetReady ? 'READY' : 'NOT_GENERATED',
    working_files_status: wfReady ? 'READY' : 'NOT_GENERATED',
    source_type: raw.generation_scope?.source_type,
  };

  return {
    ...raw,
    schema_version: '2.0-SFI-COMPLETE',
    teacher_deck_slides: slides,
    working_files_bundle: workingFiles,
    generation_scope: raw.generation_scope
      ? { ...defaultScope, ...raw.generation_scope }
      : defaultScope,
  };
}

/**
 * Safely normalizes an ArchivedModule loaded from localStorage or imported JSON.
 * Returns null if the entry is structurally unusable.
 */
export function normalizeArchivedModule(raw: unknown): ArchivedModule | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<ArchivedModule>;
  if (!candidate.data || typeof candidate.data !== 'object') return null;
  if (!candidate.data.metadata || !candidate.data.cover_summary) return null;

  return {
    id: typeof candidate.id === 'string' && candidate.id ? candidate.id : `sfi_${Date.now()}`,
    savedAt: typeof candidate.savedAt === 'string' && candidate.savedAt ? candidate.savedAt : new Date().toISOString(),
    data: normalizeSfiPackageV2(candidate.data),
    media: candidate.media && typeof candidate.media === 'object'
      ? {
          coverImage: candidate.media.coverImage,
          slideImages: candidate.media.slideImages ?? {},
        }
      : { slideImages: {} },
  };
}
