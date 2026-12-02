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
}

export interface SyncAuditReport {
  isValid: boolean;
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

export interface SfiDocumentAuditResult {
  input_source_analysis: InputSourceAnalysis;
  readiness_score: number;
  detected_title: string;
  detected_duration_minutes: number;
  category_recommendations: AuditCategoryRecommendations;
  content_structure_audit: AuditContentStructureItem[];
  sfi_gap_recommendations: AuditSfiGapRecommendation[];
}

export const SFI_AGE_GROUPS: { value: AgeGroup; hex: string; shortLabel: string; pedagogyNote: string }[] = [
  {
    value: 'Usia 05–10',
    hex: '#00A3E0',
    shortLabel: 'Usia 5 - 10',
    pedagogyNote: 'Bahasa ramah anak, cerita interaktif, sketsa gambar (DRAWING_SKETCH_BOX) & petunjuk usia (age_hint).',
  },
  {
    value: 'Usia 10–14',
    hex: '#0068B5',
    shortLabel: 'Usia 10 - 14',
    pedagogyNote: 'Semi-formal, pencatatan eksperimen terstruktur (OBSERVATION_TABLE) & diagram alur (FLOWCHART_DIAGRAM).',
  },
  {
    value: 'Usia 14–19',
    hex: '#004A86',
    shortLabel: 'Usia 14 - 19',
    pedagogyNote: 'Akademis & teknis, lab kode/parameter (CODE_OR_PARAMETER_LAB), analisis edge cases & refleksi etika/privasi.',
  },
];

export const SFI_TOPICS: {
  name: TopicName;
  hex: string;
  icon_key: IconKey;
  defaultSubSkill: string;
}[] = [
  {
    name: 'Pemikiran Komputasional',
    hex: '#5289A7',
    icon_key: 'ICON_CT',
    defaultSubSkill: 'Algoritma',
  },
  {
    name: 'Sains Data',
    hex: '#1E35B8',
    icon_key: 'ICON_DS',
    defaultSubSkill: 'Analisis & Visualisasi Data',
  },
  {
    name: 'Perancangan Desain',
    hex: '#E96A1E',
    icon_key: 'ICON_DT',
    defaultSubSkill: 'Empati & Prototipe',
  },
  {
    name: 'AI & Pembelajaran Mesin',
    hex: '#F25461',
    icon_key: 'ICON_AI',
    defaultSubSkill: 'Klasifikasi & Evaluasi Model',
  },
  {
    name: 'Pemrograman dan Coding',
    hex: '#7FA84B',
    icon_key: 'ICON_CODE',
    defaultSubSkill: 'Pemecahan Masalah',
  },
  {
    name: 'Simulasi & Pemodelan',
    hex: '#26C1F3',
    icon_key: 'ICON_SIM',
    defaultSubSkill: 'Pemodelan Sistem Dinamis',
  },
];

export const SFI_SUBJECT_AREAS: { value: SubjectArea; hex: string }[] = [
  { value: 'Sains, Teknologi, Rekayasa, Matematika (STEM)', hex: '#00B5F1' },
  { value: 'Manusia', hex: '#00B5F1' },
  { value: 'Seni Bahasa', hex: '#00B5F1' },
];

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
  const slideRangeIssues: string[] = [];
  const timeIssues: string[] = [];
  const schemaIssues: string[] = [];

  if (pkg.schema_version !== '2.0-SFI-COMPLETE') {
    schemaIssues.push('schema_version harus bernilai "2.0-SFI-COMPLETE".');
  }

  const slideNumbers = new Set(pkg.teacher_deck_slides.map((s) => s.slide_number));
  const totalSlides = pkg.teacher_deck_slides.length;

  if (totalSlides === 0) {
    slideRangeIssues.push('teacher_deck_slides kosong.');
  }

  for (const ov of pkg.section_1_overview) {
    const bounds = parseSlideRangeBounds(ov.slide_range);
    if (!bounds) {
      slideRangeIssues.push(`Rentang slide pada fase ${ov.phase} tidak valid: "${ov.slide_range}".`);
    } else {
      for (let n = bounds.start; n <= bounds.end; n++) {
        if (!slideNumbers.has(n)) {
          slideRangeIssues.push(`Fase ${ov.phase} merujuk Slide ${n} yang tidak ditemukan di Teacher Deck.`);
          break;
        }
      }
    }
  }

  for (const task of pkg.student_worksheet.tasks) {
    const bounds = parseSlideRangeBounds(task.linked_slide_range);
    if (!bounds) {
      slideRangeIssues.push(`Tugas #${task.task_number} memiliki linked_slide_range tidak valid: "${task.linked_slide_range}".`);
    } else {
      for (let n = bounds.start; n <= bounds.end; n++) {
        if (!slideNumbers.has(n)) {
          slideRangeIssues.push(`Tugas #${task.task_number} merujuk Slide ${n} yang tidak ditemukan di Teacher Deck.`);
          break;
        }
      }
    }
  }

  const introMin = pkg.section_1_overview.find((x) => x.phase === 'Perkenalan')?.duration_minutes ?? 0;
  const devMin = pkg.section_1_overview.find((x) => x.phase === 'Pengembangan')?.duration_minutes ?? 0;
  const concMin = pkg.section_1_overview.find((x) => x.phase === 'Kesimpulan')?.duration_minutes ?? 0;
  const sum = introMin + devMin + concMin;
  const expected = pkg.metadata.total_duration_minutes || sum || 1;

  if (Math.abs(sum - expected) > 5) {
    timeIssues.push(`Total durasi fase (${sum} menit) berbeda dengan target total durasi (${expected} menit).`);
  }

  const introPct = Math.round((introMin / (sum || 1)) * 100);
  const devPct = Math.round((devMin / (sum || 1)) * 100);
  const conclusionPct = Math.round((concMin / (sum || 1)) * 100);

  if (introPct < 10 || introPct > 35) {
    timeIssues.push(`Proporsi Perkenalan (${introPct}%) berada jauh dari panduan baku ~20%.`);
  }
  if (devPct < 55 || devPct > 82) {
    timeIssues.push(`Proporsi Pengembangan (${devPct}%) berada jauh dari panduan baku ~70%.`);
  }
  if (conclusionPct < 5 || conclusionPct > 22) {
    timeIssues.push(`Proporsi Kesimpulan (${conclusionPct}%) berada jauh dari panduan baku ~10%.`);
  }

  return {
    isValid: slideRangeIssues.length === 0 && timeIssues.length === 0 && schemaIssues.length === 0,
    totalSlides,
    overviewDurationSum: sum,
    expectedDuration: expected,
    timeSplit: { introPct, devPct, conclusionPct },
    slideRangeIssues,
    timeIssues,
    schemaIssues,
  };
}
