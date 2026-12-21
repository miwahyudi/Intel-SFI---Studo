import type { AgeGroup, IconKey, SubjectArea, TopicName } from '../types/sfi';

/**
 * Provenance / Source Layer classification for all knowledge base entries.
 * Strictly separates verified Intel references, internal app taxonomy,
 * external education frameworks, and AI-generated recommendations.
 */
export type KnowledgeSourceLayer =
  | 'OFFICIAL_INTEL_REFERENCE'
  | 'INTERNAL_APP_TAXONOMY'
  | 'EXTERNAL_EDUCATION_FRAMEWORK'
  | 'AI_RECOMMENDATION';

export type VerificationStatus = 'VERIFIED_IN_REPO_BASELINE' | 'REQUIRES_VERIFICATION';

export interface KnowledgeBaseMetadata {
  version: string;
  lastUpdated: string;
  notes: string;
  sourceLayers: Record<
    KnowledgeSourceLayer,
    {
      label: string;
      description: string;
      verificationDefault: VerificationStatus;
    }
  >;
}

export interface SfiMindsetEntry {
  id: string;
  name: string;
  description: string;
  sourceLayer: KnowledgeSourceLayer;
  verificationStatus: VerificationStatus;
  sourceReference: string;
}

export interface SfiSkillsetEntry {
  id: string;
  topicName: TopicName;
  subSkill: string;
  description: string;
  sourceLayer: KnowledgeSourceLayer;
  verificationStatus: VerificationStatus;
  sourceReference: string;
}

export interface SfiSupportingTechEntry {
  id: string;
  name: string;
  category: 'Unplugged / Non-Tech' | 'Visual Programming' | 'Data & Spreadsheet' | 'Python & Notebook' | 'AI / Simulation Tool';
  suitableAgeGroups: AgeGroup[];
  relatedTopics: TopicName[];
  sourceLayer: KnowledgeSourceLayer;
}

export interface SfiLearningActivityEntry {
  id: string;
  phase: 'Perkenalan' | 'Pengembangan' | 'Kesimpulan';
  title: string;
  description: string;
  relatedTopics: TopicName[];
  sourceLayer: KnowledgeSourceLayer;
}

export interface SfiObservableEvidenceEntry {
  id: string;
  skillFocus: string;
  observableIndicator: string;
  relatedTopics: TopicName[];
  sourceLayer: KnowledgeSourceLayer;
}

export interface InternalTopicDefinition {
  name: TopicName;
  hex: string;
  icon_key: IconKey;
  defaultSubSkill: string;
  knownSubSkills: string[];
  sourceLayer: 'INTERNAL_APP_TAXONOMY';
  verificationStatus: VerificationStatus;
}

export interface InternalAgeGroupDefinition {
  value: AgeGroup;
  hex: string;
  shortLabel: string;
  pedagogyNote: string;
  sourceLayer: 'INTERNAL_APP_TAXONOMY';
}

export const SFI_KNOWLEDGE_BASE_META: KnowledgeBaseMetadata = {
  version: '1.0.0-baseline',
  lastUpdated: '2026-12-22',
  notes:
    'Basis pengetahuan terpisah untuk Intel SFI Studio. Terminologi resmi Intel yang belum memiliki dokumen referensi terverifikasi ditandai REQUIRES_VERIFICATION.',
  sourceLayers: {
    OFFICIAL_INTEL_REFERENCE: {
      label: 'Referensi Resmi Intel',
      description: 'Konsep atau struktur yang merujuk langsung pada materi/baseline resmi program Intel® Skills for Innovation.',
      verificationDefault: 'REQUIRES_VERIFICATION',
    },
    INTERNAL_APP_TAXONOMY: {
      label: 'Taksonomi Internal Aplikasi',
      description: 'Pilar topik, kode warna, ikon, dan kelompok usia yang digunakan oleh skema dan template Intel SFI Studio.',
      verificationDefault: 'VERIFIED_IN_REPO_BASELINE',
    },
    EXTERNAL_EDUCATION_FRAMEWORK: {
      label: 'Kerangka Pendidikan Eksternal',
      description: 'Kerangka kurikulum nasional (mis. Kurikulum Merdeka / CP) serta praktik pedagogi umum (inkuiri, SEL, rubrik).',
      verificationDefault: 'REQUIRES_VERIFICATION',
    },
    AI_RECOMMENDATION: {
      label: 'Rekomendasi AI',
      description: 'Saran atau hasil rekonstruksi kontekstual yang dihasilkan oleh model AI untuk ditinjau pendidik.',
      verificationDefault: 'REQUIRES_VERIFICATION',
    },
  },
};

export const INTERNAL_AGE_GROUPS: InternalAgeGroupDefinition[] = [
  {
    value: 'Usia 05–10',
    hex: '#00A3E0',
    shortLabel: 'Usia 5 - 10',
    pedagogyNote: 'Bahasa ramah anak, cerita interaktif, sketsa gambar (DRAWING_SKETCH_BOX) & petunjuk usia (age_hint).',
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
  {
    value: 'Usia 10–14',
    hex: '#0068B5',
    shortLabel: 'Usia 10 - 14',
    pedagogyNote: 'Semi-formal, pencatatan eksperimen terstruktur (OBSERVATION_TABLE) & diagram alur (FLOWCHART_DIAGRAM).',
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
  {
    value: 'Usia 14–19',
    hex: '#004A86',
    shortLabel: 'Usia 14 - 19',
    pedagogyNote: 'Akademis & teknis, lab kode/parameter (CODE_OR_PARAMETER_LAB), analisis edge cases & refleksi etika/privasi.',
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
];

export const INTERNAL_SFI_TOPICS: InternalTopicDefinition[] = [
  {
    name: 'Pemikiran Komputasional',
    hex: '#5289A7',
    icon_key: 'ICON_CT',
    defaultSubSkill: 'Algoritma',
    knownSubSkills: ['Algoritma', 'Dekomposisi', 'Pengenalan Pola', 'Abstraksi'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
    verificationStatus: 'VERIFIED_IN_REPO_BASELINE',
  },
  {
    name: 'Sains Data',
    hex: '#1E35B8',
    icon_key: 'ICON_DS',
    defaultSubSkill: 'Analisis & Visualisasi Data',
    knownSubSkills: ['Analisis & Visualisasi Data', 'Pengumpulan Data', 'Interpretasi Tren'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
    verificationStatus: 'VERIFIED_IN_REPO_BASELINE',
  },
  {
    name: 'Perancangan Desain',
    hex: '#E96A1E',
    icon_key: 'ICON_DT',
    defaultSubSkill: 'Empati & Prototipe',
    knownSubSkills: ['Empati & Prototipe', 'Perumusan Masalah', 'Iterasi Solusi'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
    verificationStatus: 'VERIFIED_IN_REPO_BASELINE',
  },
  {
    name: 'AI & Pembelajaran Mesin',
    hex: '#F25461',
    icon_key: 'ICON_AI',
    defaultSubSkill: 'Klasifikasi & Evaluasi Model',
    knownSubSkills: ['Klasifikasi & Evaluasi Model', 'Visi Komputer', 'Etika & Bias AI'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
    verificationStatus: 'VERIFIED_IN_REPO_BASELINE',
  },
  {
    name: 'Pemrograman dan Coding',
    hex: '#7FA84B',
    icon_key: 'ICON_CODE',
    defaultSubSkill: 'Pemecahan Masalah',
    knownSubSkills: ['Pemecahan Masalah', 'Pemrograman Visual (Blok)', 'Logika & Debugging'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
    verificationStatus: 'VERIFIED_IN_REPO_BASELINE',
  },
  {
    name: 'Simulasi & Pemodelan',
    hex: '#26C1F3',
    icon_key: 'ICON_SIM',
    defaultSubSkill: 'Pemodelan Sistem Dinamis',
    knownSubSkills: ['Pemodelan Sistem Dinamis', 'Uji Skenario & Variabel'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
    verificationStatus: 'VERIFIED_IN_REPO_BASELINE',
  },
];

export const INTERNAL_SUBJECT_AREAS: { value: SubjectArea; hex: string }[] = [
  { value: 'Sains, Teknologi, Rekayasa, Matematika (STEM)', hex: '#00B5F1' },
  { value: 'Manusia', hex: '#00B5F1' },
  { value: 'Seni Bahasa', hex: '#00B5F1' },
];

/**
 * 1. SFI Mindset entries — separated from skillsets.
 * Marked REQUIRES_VERIFICATION unless backed by an explicit official Intel SFI reference document.
 */
export const SFI_MINDSETS: SfiMindsetEntry[] = [
  {
    id: 'mindset-growth-iteration',
    name: 'Pola Pikir Iteratif & Perbaikan Berkelanjutan',
    description: 'Memandang kesalahan atau bug sebagai bagian alami dari eksperimen untuk memperbaiki solusi.',
    sourceLayer: 'OFFICIAL_INTEL_REFERENCE',
    verificationStatus: 'REQUIRES_VERIFICATION',
    sourceReference: 'Intel SFI Studio Baseline (callout Mindset) — perlu verifikasi dokumen resmi Intel SFI Framework.',
  },
  {
    id: 'mindset-responsible-tech',
    name: 'Etika & Penggunaan Teknologi Secara Bertanggung Jawab',
    description: 'Mempertimbangkan dampak sosial, privasi data, serta keterbatasan sistem teknologi.',
    sourceLayer: 'OFFICIAL_INTEL_REFERENCE',
    verificationStatus: 'REQUIRES_VERIFICATION',
    sourceReference: 'Intel SFI Studio Baseline (callout Mindset) — perlu verifikasi dokumen resmi Intel SFI Framework.',
  },
  {
    id: 'mindset-sel-collaboration',
    name: 'Empati, Kolaborasi & Keterampilan Sosial-Emosional',
    description: 'Mendengarkan perspektif teman sebaya, memberi umpan balik konstruktif, dan bekerja dalam tim.',
    sourceLayer: 'EXTERNAL_EDUCATION_FRAMEWORK',
    verificationStatus: 'REQUIRES_VERIFICATION',
    sourceReference: 'Kerangka Pembelajaran Sosial-Emosional (SEL) & baseline modul sampel.',
  },
  {
    id: 'mindset-creative-thinking',
    name: 'Berpikir Kreatif',
    description: 'Menggabungkan pemahaman konsep lintas disiplin dengan ekspresi ide atau visualisasi kreatif.',
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
    verificationStatus: 'VERIFIED_IN_REPO_BASELINE',
    sourceReference: 'Baseline sampel modul Intel SFI Studio (sampleModules.ts).',
  },
  {
    id: 'mindset-perseverance',
    name: 'Ketekunan (Perseverance)',
    description: 'Memandang kesalahan atau kendala teknis sebagai petunjuk berharga untuk memperbaiki solusi.',
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
    verificationStatus: 'VERIFIED_IN_REPO_BASELINE',
    sourceReference: 'Baseline sampel modul Intel SFI Studio (sampleModules.ts).',
  },
];

/**
 * 2. SFI Skillset entries — mapped to internal application topics.
 */
export const SFI_SKILLSETS: SfiSkillsetEntry[] = INTERNAL_SFI_TOPICS.map((topic, idx) => ({
  id: `skillset-${idx + 1}`,
  topicName: topic.name,
  subSkill: topic.defaultSubSkill,
  description: `Penerapan ${topic.name} (${topic.knownSubSkills.join(', ')}) dalam aktivitas pembelajaran aktif.`,
  sourceLayer: 'INTERNAL_APP_TAXONOMY',
  verificationStatus: 'VERIFIED_IN_REPO_BASELINE',
  sourceReference: 'Taksonomi internal Intel SFI Studio (src/types/sfi.ts).',
}));

/**
 * 3. Supporting Technology catalog — separated from skillset & mindset.
 */
export const SFI_SUPPORTING_TECHNOLOGIES: SfiSupportingTechEntry[] = [
  {
    id: 'tech-unplugged',
    name: 'Lembar Cetak / Kartu Urutan / Alat Peraga Fisik (Unplugged)',
    category: 'Unplugged / Non-Tech',
    suitableAgeGroups: ['Usia 05–10', 'Usia 10–14', 'Usia 14–19'],
    relatedTopics: ['Pemikiran Komputasional', 'Perancangan Desain'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
  {
    id: 'tech-scratch',
    name: 'Scratch (Pemrograman Blok Visual)',
    category: 'Visual Programming',
    suitableAgeGroups: ['Usia 05–10', 'Usia 10–14'],
    relatedTopics: ['Pemrograman dan Coding', 'Pemikiran Komputasional'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
  {
    id: 'tech-spreadsheet',
    name: 'Spreadsheet / Tabel Observasi Digital',
    category: 'Data & Spreadsheet',
    suitableAgeGroups: ['Usia 10–14', 'Usia 14–19'],
    relatedTopics: ['Sains Data', 'Simulasi & Pemodelan'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
  {
    id: 'tech-python',
    name: 'Python / Jupyter Notebook',
    category: 'Python & Notebook',
    suitableAgeGroups: ['Usia 14–19'],
    relatedTopics: ['Pemrograman dan Coding', 'Sains Data', 'AI & Pembelajaran Mesin', 'Simulasi & Pemodelan'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
];

/**
 * 4. Learning Activity patterns — aligned with SFI 3-phase flow (~20% / ~70% / ~10%).
 */
export const SFI_LEARNING_ACTIVITIES: SfiLearningActivityEntry[] = [
  {
    id: 'act-intro-hook',
    phase: 'Perkenalan',
    title: 'Pemantik Konteks & Tujuan Pembelajaran',
    description: 'Mengaitkan fenomena nyata dengan pertanyaan pemantik sebelum masuk ke aktivitas inti.',
    relatedTopics: ['Pemikiran Komputasional', 'Perancangan Desain', 'Sains Data'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
  {
    id: 'act-dev-branching',
    phase: 'Pengembangan',
    title: 'Eksplorasi Terbimbing (Opsi Non-Tech / Tech)',
    description: 'Peserta didik menjalankan praktik inti, mencatat observasi, menguji ide/kode, dan melakukan iterasi.',
    relatedTopics: ['Pemrograman dan Coding', 'AI & Pembelajaran Mesin', 'Simulasi & Pemodelan'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
  {
    id: 'act-conc-reflection',
    phase: 'Kesimpulan',
    title: 'Presentasi Temuan & Refleksi Metakognitif',
    description: 'Peserta didik mempresentasikan hasil karya, saling memberi umpan balik, dan merefleksikan proses belajar.',
    relatedTopics: ['Perancangan Desain', 'Pemikiran Komputasional'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
];

/**
 * 5. Observable Learning Evidence — measurable classroom outputs.
 */
export const SFI_OBSERVABLE_EVIDENCE: SfiObservableEvidenceEntry[] = [
  {
    id: 'ev-algorithm-steps',
    skillFocus: 'Pemikiran Komputasional',
    observableIndicator: 'Siswa mampu menyusun urutan langkah logis yang runtut dan bebas ambiguitas.',
    relatedTopics: ['Pemikiran Komputasional', 'Pemrograman dan Coding'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
  {
    id: 'ev-data-table',
    skillFocus: 'Sains Data & Observasi',
    observableIndicator: 'Siswa mencatat hasil pengamatan secara terstruktur dan menarik kesimpulan berbasis bukti.',
    relatedTopics: ['Sains Data', 'Simulasi & Pemodelan'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
  {
    id: 'ev-prototype-iteration',
    skillFocus: 'Perancangan Desain & Refleksi',
    observableIndicator: 'Siswa mampu menjelaskan alasan perbaikan rancangan berdasarkan hasil uji coba.',
    relatedTopics: ['Perancangan Desain', 'AI & Pembelajaran Mesin'],
    sourceLayer: 'INTERNAL_APP_TAXONOMY',
  },
];

export const EXTERNAL_CURRICULUM_FRAMEWORKS = {
  kurikulumMerdeka: {
    id: 'kurikulum-merdeka-id',
    name: 'Kurikulum Merdeka (Indonesia)',
    phases: ['Fase A (Kelas 1–2)', 'Fase B (Kelas 3–4)', 'Fase C (Kelas 5–6)', 'Fase D (Kelas 7–9)', 'Fase E (Kelas 10)', 'Fase F (Kelas 11–12)'],
    sourceLayer: 'EXTERNAL_EDUCATION_FRAMEWORK' as KnowledgeSourceLayer,
    verificationStatus: 'REQUIRES_VERIFICATION' as VerificationStatus,
    note: 'Struktur CP bersifat opsional dan harus diisi dari dokumen resmi atau input pendidik; sistem tidak boleh mengarang kode/deskripsi CP.',
  },
};

export function findKnowledgeTopic(topicName: TopicName): InternalTopicDefinition {
  return INTERNAL_SFI_TOPICS.find((t) => t.name === topicName) ?? INTERNAL_SFI_TOPICS[0];
}

export function getCompactKnowledgePromptContext(selectedTopics: TopicName[]): string {
  const matched = INTERNAL_SFI_TOPICS.filter((t) => selectedTopics.includes(t.name));
  const topicList = (matched.length > 0 ? matched : INTERNAL_SFI_TOPICS).map(
    (t) => `${t.name} (sub-skill: ${t.knownSubSkills.join(', ')})`
  );
  return `Topik Terpilih: ${topicList.join(' | ')}`;
}
