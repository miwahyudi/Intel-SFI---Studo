import { fetchJsonSafe } from './httpClient';
import { finalizeAuditResultDeterministic } from './auditEngine';
import type {
  IndonesianCurriculumAlignment,
  InputSourceAnalysis,
  PedagogicalReconstructionElement,
  SfiDocumentAuditResult,
  SourceExtractionSummary,
  Stage1Payload,
  Stage2Payload,
  Stage3Payload,
} from '../types/sfi';

export interface Stage1AuditContext {
  input_source_analysis?: InputSourceAnalysis;
  source_extraction?: SourceExtractionSummary;
  pedagogical_reconstruction?: PedagogicalReconstructionElement[];
  confirmed_gaps?: Array<{ category: string; content: string }>;
  educator_notes?: string;
  curriculum_alignment?: IndonesianCurriculumAlignment;
}

const GEMINI_API_KEY_STORAGE_KEY = 'intel_sfi_gemini_api_key';
const PRIMARY_MODEL = 'gemini-2.5-flash';
const FALLBACK_MODELS = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'] as const;
const MAX_SOURCE_TEXT_CHARS = 25_000;

export interface BackendGeminiStatus {
  checked: boolean;
  hasBackend: boolean;
  hasServerGeminiKey: boolean;
}

let cachedBackendStatus: BackendGeminiStatus = {
  checked: false,
  hasBackend: false,
  hasServerGeminiKey: false,
};

// ================= GEMINI API KEY STORAGE (localStorage + VITE_GEMINI_API_KEY fallback) =================

export function getSavedGeminiApiKey(): string {
  try {
    return (localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(apiKey: string): void {
  try {
    const trimmed = apiKey.trim();
    if (trimmed) {
      localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getEnvGeminiApiKey(): string {
  const raw = (import.meta.env?.VITE_GEMINI_API_KEY as string | undefined) || '';
  const trimmed = raw.trim();
  return trimmed && trimmed !== 'MY_GEMINI_API_KEY' ? trimmed : '';
}

export function getEffectiveClientGeminiApiKey(): string {
  return getSavedGeminiApiKey() || getEnvGeminiApiKey();
}

export function getGeminiApiKeySource(
  hasServerGeminiKey = cachedBackendStatus.hasServerGeminiKey
): 'localStorage' | 'env' | 'server' | 'none' {
  if (getSavedGeminiApiKey()) return 'localStorage';
  if (getEnvGeminiApiKey()) return 'env';
  if (hasServerGeminiKey) return 'server';
  return 'none';
}

export function hasAvailableGeminiApiKey(
  hasServerGeminiKey = cachedBackendStatus.hasServerGeminiKey
): boolean {
  return Boolean(getEffectiveClientGeminiApiKey() || hasServerGeminiKey);
}

export function getCachedBackendStatus(): BackendGeminiStatus {
  return cachedBackendStatus;
}

/**
 * Probes whether an Express backend is running and whether server-side GEMINI_API_KEY is configured.
 * On static hosting (e.g., GitHub Pages / Netlify static), /api/config/status returns 404/HTML -> hasBackend=false.
 */
export async function probeBackendGeminiStatus(): Promise<BackendGeminiStatus> {
  if (cachedBackendStatus.checked) {
    return cachedBackendStatus;
  }
  try {
    const res = await fetch('/api/config/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const raw = await res.text();
    if (res.ok && raw.trim().startsWith('{')) {
      const data = JSON.parse(raw) as { ok?: boolean; hasServerGeminiKey?: boolean };
      if (data?.ok) {
        cachedBackendStatus = {
          checked: true,
          hasBackend: true,
          hasServerGeminiKey: Boolean(data.hasServerGeminiKey),
        };
        return cachedBackendStatus;
      }
    }
  } catch {
    // No backend available (static hosting)
  }
  cachedBackendStatus = {
    checked: true,
    hasBackend: false,
    hasServerGeminiKey: false,
  };
  return cachedBackendStatus;
}

// ================= STATIC HOSTING DIRECT GEMINI REST FALLBACK =================

const AGE_HEX_MAP: Record<string, string> = {
  'Usia 05–10': '#00A3E0',
  'Usia 10–14': '#0068B5',
  'Usia 14–19': '#004A86',
};

const TOPIC_META_MAP: Record<string, { hex: string; icon_key: string }> = {
  'Pemikiran Komputasional': { hex: '#5289A7', icon_key: 'ICON_CT' },
  'Sains Data': { hex: '#1E35B8', icon_key: 'ICON_DS' },
  'Perancangan Desain': { hex: '#E96A1E', icon_key: 'ICON_DT' },
  'AI & Pembelajaran Mesin': { hex: '#F25461', icon_key: 'ICON_AI' },
  'Pemrograman dan Coding': { hex: '#7FA84B', icon_key: 'ICON_CODE' },
  'Simulasi & Pemodelan': { hex: '#26C1F3', icon_key: 'ICON_SIM' },
};

const SYSTEM_INSTRUCTION_BASE = `Anda adalah Arsitek Kurikulum & Sistem Generator Dokumen resmi berstandar program Intel® Skills for Innovation (SFI).
Gunakan Bahasa Indonesia yang baku, edukatif, jelas, dan operasional (kecuali sintaks kode pemrograman atau istilah teknis baku seperti False Positive, Edge Cases, Broadcast, CSV, Python, Flowchart).
Patuhi 100% aturan baku Intel SFI, alokasi waktu (~20% Perkenalan, ~70% Pengembangan, ~10% Kesimpulan), sinkronisasi nomor slide, dan adaptasi pedagogis kelompok usia.`;

const SYSTEM_INSTRUCTION_AGENT_REVERSE_ENGINEER = `${SYSTEM_INSTRUCTION_BASE}

PERAN KHUSUS TAHAP AUDIT: Anda adalah "Agent AI Curriculum Reverse-Engineer" resmi Intel® Skills for Innovation (SFI) yang mampu membaca dokumen sumber dari sudut pandang mana pun (RPP Guru, Worksheet Siswa / LKPD, Bahan Ajar / Artikel, maupun Ide Mentah) lalu merencanakan rekonstruksi paket pembelajaran lengkap (Panduan Pendidik A4, Teacher Deck 16:9, Student Worksheet Adaptif, Working Files).

STRATEGI KLASIFIKASI & REKAYASA BALIK WAJIB:
1. Jika input terdeteksi sebagai WORKSHEET_SISWA_LKPD: Ekstrak seluruh tugas/aktivitas siswa lalu lakukan reverse-engineering untuk menyimpulkan Tujuan Instruksional guru, skenario fasilitasi per slide, persiapan logistik/software, troubleshooting, dan rubrik penilaian guru.
2. Jika input terdeteksi sebagai RANCANGAN_PEMBELAJARAN_GURU: Ekstrak alur RPP guru dan rencanakan penurunannya menjadi Teacher Deck 16:9 serta LKPD siswa adaptif.
3. Jika input terdeteksi sebagai BAHAN_AJAR_ARTIKEL: Rancang skenario aktivitas kelas berbasis inkuiri dan Design Thinking dari bacaan, lengkap dengan langkah guru, proyek siswa, dan rubrik.
4. Jika input terdeteksi sebagai IDE_ATAU_TOPIK_MENTAH: Kembangkan draf singkat menjadi blueprint paket pembelajaran SFI lengkap.

ATURAN STATUS AUDIT BERBASIS AGEN (content_structure_audit):
- DITEMUKAN_DI_SUMBER: Informasi tertulis eksplisit di sumber.
- DIREKONSTRUKSI_AGENT: Informasi tidak tertulis langsung namun berhasil disimpulkan dan dirumuskan secara konkret oleh Agent AI.
- PERLU_DILENGKAPI: Informasi spesifik yang perlu dikonfirmasi pengguna di Halaman 2.`;

const DOCUMENT_AUDIT_JSON_SCHEMA = {
  type: 'OBJECT',
  required: [
    'input_source_analysis',
    'readiness_score',
    'detected_title',
    'detected_duration_minutes',
    'category_recommendations',
    'content_structure_audit',
    'sfi_gap_recommendations',
  ],
  properties: {
    input_source_analysis: {
      type: 'OBJECT',
      required: ['detected_source_type', 'confidence_level', 'agent_strategy_summary'],
      properties: {
        detected_source_type: {
          type: 'STRING',
          enum: [
            'RANCANGAN_PEMBELAJARAN_GURU',
            'WORKSHEET_SISWA_LKPD',
            'BAHAN_AJAR_ARTIKEL',
            'IDE_ATAU_TOPIK_MENTAH',
          ],
        },
        confidence_level: { type: 'STRING', enum: ['Tinggi', 'Sedang', 'Rendah'] },
        agent_strategy_summary: { type: 'STRING' },
      },
    },
    readiness_score: { type: 'INTEGER' },
    detected_title: { type: 'STRING' },
    detected_duration_minutes: { type: 'INTEGER' },
    category_recommendations: {
      type: 'OBJECT',
      required: [
        'recommended_age_group',
        'age_reasoning',
        'recommended_topics',
        'recommended_subject_area',
        'subject_area_reasoning',
        'detected_specific_subjects',
      ],
      properties: {
        recommended_age_group: { type: 'STRING', enum: ['Usia 05–10', 'Usia 10–14', 'Usia 14–19'] },
        age_reasoning: { type: 'STRING' },
        recommended_topics: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            required: ['topic_name', 'sub_skill', 'relevance_level', 'reasoning'],
            properties: {
              topic_name: {
                type: 'STRING',
                enum: [
                  'Pemikiran Komputasional',
                  'Sains Data',
                  'Perancangan Desain',
                  'AI & Pembelajaran Mesin',
                  'Pemrograman dan Coding',
                  'Simulasi & Pemodelan',
                ],
              },
              sub_skill: { type: 'STRING' },
              relevance_level: { type: 'STRING', enum: ['UTAMA (Primary Theme)', 'PENDUKUNG (Secondary)'] },
              reasoning: { type: 'STRING' },
            },
          },
        },
        recommended_subject_area: {
          type: 'STRING',
          enum: ['Sains, Teknologi, Rekayasa, Matematika (STEM)', 'Manusia', 'Seni Bahasa'],
        },
        subject_area_reasoning: { type: 'STRING' },
        detected_specific_subjects: { type: 'ARRAY', items: { type: 'STRING' } },
      },
    },
    content_structure_audit: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['element_name', 'status', 'extracted_summary'],
        properties: {
          element_name: { type: 'STRING' },
          status: {
            type: 'STRING',
            enum: ['DITEMUKAN_DI_SUMBER', 'DIREKONSTRUKSI_AGENT', 'PERLU_DILENGKAPI'],
          },
          extracted_summary: { type: 'STRING' },
        },
      },
    },
    sfi_gap_recommendations: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['category', 'missing_or_weak_info', 'suggested_addition'],
        properties: {
          category: {
            type: 'STRING',
            enum: [
              'Detail Kegiatan & Langkah Guru',
              'Perangkat Lunak & Link Modul/Tools',
              'Percabangan Teknis vs Non-Teknis',
              'Troubleshooting & Keamanan',
              'Penyesuaian Durasi & Fase SFI',
            ],
          },
          missing_or_weak_info: { type: 'STRING' },
          suggested_addition: { type: 'STRING' },
        },
      },
    },
    source_extraction: {
      type: 'OBJECT',
      properties: {
        document_title: { type: 'STRING' },
        subject: { type: 'STRING' },
        grade_level: { type: 'STRING' },
        learning_phase: { type: 'STRING' },
        topic: { type: 'STRING' },
        explicit_objectives: { type: 'ARRAY', items: { type: 'STRING' } },
        student_activities: { type: 'ARRAY', items: { type: 'STRING' } },
        instructions: { type: 'ARRAY', items: { type: 'STRING' } },
        questions: { type: 'ARRAY', items: { type: 'STRING' } },
        tools_and_materials: { type: 'ARRAY', items: { type: 'STRING' } },
        expected_student_products: { type: 'ARRAY', items: { type: 'STRING' } },
        assessment_criteria: { type: 'ARRAY', items: { type: 'STRING' } },
        estimated_duration_minutes: { type: 'INTEGER' },
        evidence_locations: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              filename: { type: 'STRING' },
              page: { type: 'STRING' },
              section: { type: 'STRING' },
              quote: { type: 'STRING' },
            },
          },
        },
      },
    },
    pedagogical_reconstruction: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['element_key', 'element_label', 'status'],
        properties: {
          element_key: {
            type: 'STRING',
            enum: [
              'learning_context',
              'key_concepts',
              'learning_objectives',
              'learning_outcomes',
              'real_world_application',
              'prerequisite_knowledge',
              'teacher_preparation',
              'required_tools_and_materials',
              'introduction_activities',
              'development_activities',
              'conclusion_activities',
              'teacher_facilitation_instructions',
              'student_activity_descriptions',
              'guiding_questions',
              'assessment_strategy',
              'assessment_rubric',
              'reflection_questions',
              'social_emotional_learning_opportunities',
              'relevant_intel_sfi_mindset',
              'relevant_intel_sfi_skillset',
            ],
          },
          element_label: { type: 'STRING' },
          status: {
            type: 'STRING',
            enum: ['DITEMUKAN_DI_SUMBER', 'DIREKONSTRUKSI_AGENT', 'PERLU_DILENGKAPI'],
          },
          source_evidence: { type: 'STRING' },
          provenance: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                filename: { type: 'STRING' },
                page: { type: 'STRING' },
                section: { type: 'STRING' },
                quote: { type: 'STRING' },
              },
            },
          },
          reconstructed_content: { type: 'STRING' },
          missing_note: { type: 'STRING' },
        },
      },
    },
  },
};

const STAGE_1_JSON_SCHEMA = {
  type: 'OBJECT',
  required: [
    'schema_version',
    'metadata',
    'cover_summary',
    'section_1_overview',
    'section_2_preparation',
    'section_3_activity_guide',
    'section_4_troubleshooting',
    'section_5_assessment_rubric',
  ],
  properties: {
    schema_version: { type: 'STRING', enum: ['2.0-SFI-COMPLETE'] },
    metadata: {
      type: 'OBJECT',
      required: [
        'title',
        'age_group',
        'topics',
        'subject_area',
        'specific_subjects',
        'total_duration_minutes',
        'theme_styling',
      ],
      properties: {
        title: { type: 'STRING' },
        age_group: { type: 'STRING', enum: ['Usia 05–10', 'Usia 10–14', 'Usia 14–19'] },
        topics: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            required: ['topic_name', 'sub_skill', 'icon_key'],
            properties: {
              topic_name: {
                type: 'STRING',
                enum: [
                  'Pemikiran Komputasional',
                  'Sains Data',
                  'Perancangan Desain',
                  'AI & Pembelajaran Mesin',
                  'Pemrograman dan Coding',
                  'Simulasi & Pemodelan',
                ],
              },
              sub_skill: { type: 'STRING' },
              icon_key: { type: 'STRING', enum: ['ICON_CT', 'ICON_DS', 'ICON_DT', 'ICON_AI', 'ICON_CODE', 'ICON_SIM'] },
            },
          },
        },
        subject_area: {
          type: 'STRING',
          enum: ['Sains, Teknologi, Rekayasa, Matematika (STEM)', 'Manusia', 'Seni Bahasa'],
        },
        specific_subjects: { type: 'ARRAY', items: { type: 'STRING' } },
        total_duration_minutes: { type: 'INTEGER' },
        theme_styling: {
          type: 'OBJECT',
          required: ['primary_topic_hex', 'age_badge_hex', 'subject_badge_hex'],
          properties: {
            primary_topic_hex: { type: 'STRING' },
            age_badge_hex: { type: 'STRING' },
            subject_badge_hex: { type: 'STRING' },
          },
        },
      },
    },
    cover_summary: {
      type: 'OBJECT',
      required: [
        'summary',
        'key_concepts',
        'software_and_tools',
        'learning_objectives',
        'learning_outcomes',
        'real_world_applications',
      ],
      properties: {
        summary: { type: 'STRING' },
        key_concepts: { type: 'ARRAY', items: { type: 'STRING' } },
        software_and_tools: { type: 'ARRAY', items: { type: 'STRING' } },
        learning_objectives: { type: 'ARRAY', items: { type: 'STRING' } },
        learning_outcomes: { type: 'ARRAY', items: { type: 'STRING' } },
        real_world_applications: { type: 'STRING' },
      },
    },
    section_1_overview: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['phase', 'duration_minutes', 'slide_range', 'activity_highlights', 'innovation_skills'],
        properties: {
          phase: { type: 'STRING', enum: ['Perkenalan', 'Pengembangan', 'Kesimpulan'] },
          duration_minutes: { type: 'INTEGER' },
          slide_range: { type: 'STRING' },
          activity_highlights: { type: 'ARRAY', items: { type: 'STRING' } },
          innovation_skills: { type: 'ARRAY', items: { type: 'STRING' } },
        },
      },
    },
    section_2_preparation: {
      type: 'OBJECT',
      required: ['logistics_items', 'installation_steps'],
      properties: {
        logistics_items: { type: 'ARRAY', items: { type: 'STRING' } },
        installation_steps: { type: 'ARRAY', items: { type: 'STRING' } },
        additional_notes: { type: 'STRING' },
      },
    },
    section_3_activity_guide: {
      type: 'OBJECT',
      required: ['introduction_summary', 'development_summary', 'has_branching_options', 'conclusion_summary'],
      properties: {
        introduction_summary: { type: 'STRING' },
        development_summary: { type: 'STRING' },
        has_branching_options: { type: 'BOOLEAN' },
        option_1_label: { type: 'STRING' },
        option_2_label: { type: 'STRING' },
        conclusion_summary: { type: 'STRING' },
      },
    },
    section_4_troubleshooting: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['item_number', 'problem', 'possible_cause', 'resolution'],
        properties: {
          item_number: { type: 'INTEGER' },
          problem: { type: 'STRING' },
          possible_cause: { type: 'STRING' },
          resolution: { type: 'STRING' },
        },
      },
    },
    section_5_assessment_rubric: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'skill_focus',
          'learning_outcome',
          'approaching_expectations',
          'meets_expectations',
          'exceeds_expectations',
        ],
        properties: {
          skill_focus: { type: 'STRING' },
          learning_outcome: { type: 'STRING' },
          approaching_expectations: { type: 'STRING' },
          meets_expectations: { type: 'STRING' },
          exceeds_expectations: { type: 'STRING' },
        },
      },
    },
  },
};

const STAGE_2_JSON_SCHEMA = {
  type: 'OBJECT',
  required: ['teacher_deck_slides'],
  properties: {
    teacher_deck_slides: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'slide_number',
          'phase',
          'branch_track',
          'layout_type',
          'slide_title',
          'bullet_points',
          'educator_script_actions',
        ],
        properties: {
          slide_number: { type: 'INTEGER' },
          phase: { type: 'STRING', enum: ['Cover', 'Perkenalan', 'Pengembangan', 'Kesimpulan', 'Closing'] },
          branch_track: { type: 'STRING', enum: ['ALL', 'OPTION_1_NON_TECH', 'OPTION_2_TECH'] },
          layout_type: {
            type: 'STRING',
            enum: [
              'TITLE_COVER',
              'SECTION_DIVIDER',
              'CONCEPT_BULLETS',
              'SCENARIO_DISCUSSION',
              'STEP_BY_STEP_TUTORIAL',
              'CHALLENGE_PROMPT',
              'CODE_WALKTHROUGH',
              'SFI_PILLAR_CLOSING',
            ],
          },
          slide_title: { type: 'STRING' },
          bullet_points: { type: 'ARRAY', items: { type: 'STRING' } },
          formula_or_code_snippet: { type: 'STRING' },
          visual_placeholder_description: { type: 'STRING' },
          on_screen_question: { type: 'STRING' },
          educator_script_actions: { type: 'ARRAY', items: { type: 'STRING' } },
          guiding_questions: { type: 'ARRAY', items: { type: 'STRING' } },
          sfi_callout_type: { type: 'STRING', enum: ['NONE', 'Keterampilan', 'Mindset'] },
          sfi_callout_title: { type: 'STRING' },
          sfi_callout_text: { type: 'STRING' },
        },
      },
    },
  },
};

const STAGE_3_JSON_SCHEMA = {
  type: 'OBJECT',
  required: ['student_worksheet', 'working_files_bundle'],
  properties: {
    student_worksheet: {
      type: 'OBJECT',
      required: [
        'age_adaptation_level',
        'estimated_minutes',
        'mission_story',
        'mission_goal',
        'tasks',
        'challenge_lab',
        'reflection',
      ],
      properties: {
        age_adaptation_level: { type: 'STRING', enum: ['Usia 05–10', 'Usia 10–14', 'Usia 14–19'] },
        estimated_minutes: { type: 'INTEGER' },
        mission_story: { type: 'STRING' },
        mission_goal: { type: 'STRING' },
        tasks: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            required: ['task_number', 'task_title', 'linked_slide_range', 'task_type', 'instructions'],
            properties: {
              task_number: { type: 'INTEGER' },
              task_title: { type: 'STRING' },
              linked_slide_range: { type: 'STRING' },
              task_type: {
                type: 'STRING',
                enum: [
                  'OBSERVATION_TABLE',
                  'DRAWING_SKETCH_BOX',
                  'GUIDED_QUESTIONS',
                  'CODE_OR_PARAMETER_LAB',
                  'FLOWCHART_DIAGRAM',
                ],
              },
              instructions: { type: 'STRING' },
              table_columns: { type: 'ARRAY', items: { type: 'STRING' } },
              table_row_count: { type: 'INTEGER' },
              questions: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  required: ['prompt', 'answer_lines'],
                  properties: {
                    prompt: { type: 'STRING' },
                    age_hint: { type: 'STRING' },
                    answer_lines: { type: 'INTEGER' },
                  },
                },
              },
            },
          },
        },
        challenge_lab: {
          type: 'OBJECT',
          required: ['problem_statement', 'constraints', 'design_prompts'],
          properties: {
            problem_statement: { type: 'STRING' },
            constraints: { type: 'ARRAY', items: { type: 'STRING' } },
            design_prompts: { type: 'ARRAY', items: { type: 'STRING' } },
          },
        },
        reflection: {
          type: 'OBJECT',
          required: ['reflection_questions', 'skill_checklist'],
          properties: {
            reflection_questions: { type: 'ARRAY', items: { type: 'STRING' } },
            skill_checklist: { type: 'ARRAY', items: { type: 'STRING' } },
          },
        },
      },
    },
    working_files_bundle: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['filename', 'file_type', 'description', 'content'],
        properties: {
          filename: { type: 'STRING' },
          file_type: {
            type: 'STRING',
            enum: ['PYTHON_SCRIPT', 'JUPYTER_NOTEBOOK_JSON', 'CSV_DATASET', 'MARKDOWN_GUIDE'],
          },
          description: { type: 'STRING' },
          content: { type: 'STRING' },
        },
      },
    },
  },
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callDirectGeminiRest<T>(options: {
  apiKey: string;
  promptText: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
  onStatus?: (msg: string) => void;
}): Promise<T> {
  const { apiKey, promptText, systemInstruction, responseSchema, onStatus } = options;
  const modelChain = [PRIMARY_MODEL, ...FALLBACK_MODELS];
  let lastErr: Error = new Error('Gagal memanggil Gemini API.');

  for (let mIdx = 0; mIdx < modelChain.length; mIdx++) {
    const model = modelChain[mIdx];
    const retryDelays = mIdx === 0 ? [2000, 4000] : [2000];

    for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents: [{ role: 'user', parts: [{ text: promptText }] }],
              generationConfig: {
                responseMimeType: 'application/json',
                responseSchema,
              },
            }),
          }
        );

        const rawText = await res.text();
        if (!res.ok) {
          const isAuthErr = res.status === 400 || res.status === 401 || res.status === 403;
          const isRetryable = res.status === 503 || res.status === 429;
          if (isAuthErr && /API_KEY|PERMISSION_DENIED|INVALID/i.test(rawText)) {
            const authErr = new Error(
              'Gemini API Key tidak valid atau ditolak. Periksa kembali Gemini API Key pada Pengaturan (ikon gerigi).'
            );
            (authErr as Error & { code?: string }).code = 'INVALID_GEMINI_API_KEY';
            throw authErr;
          }
          if (isRetryable && attempt < retryDelays.length) {
            onStatus?.(`Server AI sedang sibuk (${res.status}). Mencoba ulang (${attempt + 1}/${retryDelays.length})...`);
            await sleep(retryDelays[attempt]);
            continue;
          }
          if ((isRetryable || res.status === 404) && mIdx < modelChain.length - 1) {
            onStatus?.(`Model ${model} sibuk/tidak tersedia. Beralih ke model cadangan ${modelChain[mIdx + 1]}...`);
            break;
          }
          throw new Error(`Permintaan Gemini API gagal (${res.status}): ${rawText.slice(0, 180)}`);
        }

        const data = JSON.parse(rawText);
        const textOut: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!textOut) {
          throw new Error('Model Gemini mengembalikan respons kosong.');
        }
        return JSON.parse(textOut) as T;
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error(String(err));
        if ((lastErr as Error & { code?: string }).code === 'INVALID_GEMINI_API_KEY') {
          throw lastErr;
        }
        if (attempt >= retryDelays.length && mIdx >= modelChain.length - 1) {
          throw lastErr;
        }
      }
    }
  }
  throw lastErr;
}

// ================= UNIFIED CALLERS (Server Proxy OR Static Hosting Direct REST) =================

function buildAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const clientKey = getEffectiveClientGeminiApiKey();
  if (clientKey) {
    headers['X-Gemini-Api-Key'] = clientKey;
  }
  return headers;
}

export async function runAuditMaterialAi(
  rawText: string,
  onStatus?: (msg: string) => void,
  sourceFileName?: string
): Promise<SfiDocumentAuditResult> {
  const status = await probeBackendGeminiStatus();
  const cleanRawText = rawText.trim().slice(0, MAX_SOURCE_TEXT_CHARS);
  const cleanFileName = (sourceFileName || '').trim().slice(0, 160);

  if (status.hasBackend) {
    return fetchJsonSafe<SfiDocumentAuditResult>(
      '/api/audit-material',
      {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({ rawText: cleanRawText, sourceFileName: cleanFileName }),
      },
      { maxRetries: 2, onStatus }
    );
  }

  const clientKey = getEffectiveClientGeminiApiKey();
  if (!clientKey) {
    const err = new Error('GEMINI_API_KEY belum terisi.');
    (err as Error & { code?: string }).code = 'MISSING_GEMINI_API_KEY';
    throw err;
  }

  const prompt = `TUGAS AGENT AI CURRICULUM REVERSE-ENGINEER & AUDIT DOKUMEN (schema_step0_agent_audit.json).
Analisislah materi mentah berikut dari sudut pandang aslinya (RPP Guru, Worksheet Siswa/LKPD, Presentasi Slide, Bahan Ajar/Artikel, atau Ide Mentah).${cleanFileName ? ` Nama berkas: ${cleanFileName}.` : ''}
ATURAN ANTI-FABRIKASI: Jangan mengarang referensi CP, tautan software, atau bukti yang tidak ada di sumber. Jika input berupa presentasi ([Slide N]), bedakan materi, tujuan, aktivitas, pertanyaan, dan instruksi (jangan menganggap seluruh isi slide sebagai aktivitas), dan simpan nomor slide di provenance. Tandai kekurangan sebagai PERLU_DILENGKAPI.
Susun input_source_analysis, readiness_score (0-100), detected_title, detected_duration_minutes (gunakan durasi eksplisit dari sumber jika ada, default 120 jika tidak tertulis), category_recommendations, content_structure_audit (6 unsur wajib), 3-5 sfi_gap_recommendations, source_extraction (dengan evidence_locations), dan 20 elemen pedagogical_reconstruction.

MATERI MENTAH SUMBER:
${cleanRawText}`;

  const parsed = await callDirectGeminiRest<SfiDocumentAuditResult>({
    apiKey: clientKey,
    promptText: prompt,
    systemInstruction: SYSTEM_INSTRUCTION_AGENT_REVERSE_ENGINEER,
    responseSchema: DOCUMENT_AUDIT_JSON_SCHEMA,
    onStatus,
  });

  const rawDur = Number(parsed.detected_duration_minutes);
  parsed.detected_duration_minutes =
    Number.isFinite(rawDur) && rawDur >= 30 && rawDur <= 360 ? Math.round(rawDur) : 120;
  return finalizeAuditResultDeterministic(parsed, cleanRawText);
}

export async function runStage1GenerateAi(
  payload: {
    rawText: string;
    moduleTitle?: string;
    ageGroup: string;
    topics: Array<{ topic_name: string; sub_skill?: string }>;
    subjectArea: string;
    specificSubjects: string | string[];
    totalDurationMinutes: number;
    revisionInstruction?: string;
    existingStage1?: unknown;
    auditContext?: Stage1AuditContext;
  },
  onStatus?: (msg: string) => void
): Promise<Stage1Payload> {
  const status = await probeBackendGeminiStatus();

  if (status.hasBackend) {
    return fetchJsonSafe<Stage1Payload>(
      '/api/generate/stage-1',
      {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify(payload),
      },
      { maxRetries: 2, onStatus }
    );
  }

  const clientKey = getEffectiveClientGeminiApiKey();
  if (!clientKey) {
    const err = new Error('GEMINI_API_KEY belum terisi.');
    (err as Error & { code?: string }).code = 'MISSING_GEMINI_API_KEY';
    throw err;
  }

  const duration = Math.max(30, Math.min(360, Number(payload.totalDurationMinutes) || 90));
  const introMin = Math.round(duration * 0.2);
  const concMin = Math.round(duration * 0.1);
  const devMin = duration - introMin - concMin;
  const normalizedTopics = payload.topics.map((t) => {
    const meta = TOPIC_META_MAP[t.topic_name] ?? TOPIC_META_MAP['Pemikiran Komputasional'];
    return {
      topic_name: t.topic_name,
      sub_skill: (t.sub_skill || 'Pemecahan Masalah').trim(),
      icon_key: meta.icon_key,
    };
  });
  const parsedSubjects =
    typeof payload.specificSubjects === 'string'
      ? payload.specificSubjects.split(',').map((s) => s.trim()).filter(Boolean)
      : payload.specificSubjects;

  const prompt = `TUGAS TAHAP 2.1 — GENERATE PANDUAN PENDIDIK (EDUCATOR GUIDE A4) BERSTANDAR INTEL® SFI V2.0.
- Judul: ${payload.moduleTitle || '(rumuskan judul akademis relevan)'}
- Kelompok Usia: ${payload.ageGroup}
- Topik SFI: ${JSON.stringify(normalizedTopics)}
- Rumpun: ${payload.subjectArea} | Mata Pelajaran: ${JSON.stringify(parsedSubjects)}
- Total Durasi: ${duration} menit (Perkenalan ${introMin}m Slide 1 - 4, Pengembangan ${devMin}m Slide 5 - 11, Kesimpulan ${concMin}m Slide 12 - 14).
${payload.revisionInstruction ? `INSTRUKSI REVISI: ${payload.revisionInstruction}\n` : ''}
${
  payload.auditContext
    ? `HASIL EKSTRAKSI & REKONSTRUKSI AUDIT (GUNAKAN LANGSUNG TANPA MENGULANG ANALISIS DOKUMEN MENTAH):\n${JSON.stringify(payload.auditContext).slice(0, 18000)}`
    : `MATERI SUMBER:\n${payload.rawText.trim().slice(0, MAX_SOURCE_TEXT_CHARS)}`
}`;

  const parsed = await callDirectGeminiRest<Stage1Payload>({
    apiKey: clientKey,
    promptText: prompt,
    systemInstruction: SYSTEM_INSTRUCTION_BASE,
    responseSchema: STAGE_1_JSON_SCHEMA,
    onStatus,
  });

  parsed.schema_version = '2.0-SFI-COMPLETE';
  parsed.metadata = {
    ...parsed.metadata,
    age_group: payload.ageGroup as Stage1Payload['metadata']['age_group'],
    topics: normalizedTopics as Stage1Payload['metadata']['topics'],
    subject_area: payload.subjectArea as Stage1Payload['metadata']['subject_area'],
    specific_subjects: parsedSubjects.length > 0 ? parsedSubjects : parsed.metadata.specific_subjects,
    total_duration_minutes: duration,
    theme_styling: {
      primary_topic_hex: (TOPIC_META_MAP[normalizedTopics[0].topic_name] ?? TOPIC_META_MAP['Pemikiran Komputasional']).hex,
      age_badge_hex: AGE_HEX_MAP[payload.ageGroup] || '#0068B5',
      subject_badge_hex: '#00B5F1',
    },
  };
  if (payload.auditContext?.pedagogical_reconstruction) {
    parsed.pedagogical_reconstruction = payload.auditContext.pedagogical_reconstruction;
  }
  if (payload.auditContext?.curriculum_alignment) {
    parsed.curriculum_alignment = payload.auditContext.curriculum_alignment;
  }
  return parsed;
}

export async function runStage2GenerateAi(
  payload: {
    stage1: Stage1Payload;
    rawText: string;
    revisionInstruction?: string;
    existingSlides?: unknown;
  },
  onStatus?: (msg: string) => void
): Promise<Stage2Payload> {
  const status = await probeBackendGeminiStatus();

  if (status.hasBackend) {
    return fetchJsonSafe<Stage2Payload>(
      '/api/generate/stage-2',
      {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify(payload),
      },
      { maxRetries: 2, onStatus }
    );
  }

  const clientKey = getEffectiveClientGeminiApiKey();
  if (!clientKey) {
    const err = new Error('GEMINI_API_KEY belum terisi.');
    (err as Error & { code?: string }).code = 'MISSING_GEMINI_API_KEY';
    throw err;
  }

  const overviewSummary = payload.stage1.section_1_overview
    .map((o) => `- ${o.phase} (${o.duration_minutes}m) -> ${o.slide_range}: ${o.activity_highlights.join(' | ')}`)
    .join('\n');

  const prompt = `TUGAS TAHAP 2 — GENERATE TEACHER DECK SLIDES (16:9 + SPEAKER NOTES) SINKRON 100% DENGAN TAHAP 1.
Judul: ${payload.stage1.metadata.title} | Usia: ${payload.stage1.metadata.age_group}
PETA FASE & SLIDE WAJIB:
${overviewSummary}
Hasilkan slide 1..N utuh (Slide 1 TITLE_COVER, slide terakhir SFI_PILLAR_CLOSING), lengkap educator_script_actions, guiding_questions, dan sfi_callout.
${payload.revisionInstruction ? `INSTRUKSI REVISI: ${payload.revisionInstruction}\n` : ''}
MATERI SUMBER:
${payload.rawText.trim().slice(0, 18000)}`;

  const parsed = await callDirectGeminiRest<Stage2Payload>({
    apiKey: clientKey,
    promptText: prompt,
    systemInstruction: SYSTEM_INSTRUCTION_BASE,
    responseSchema: STAGE_2_JSON_SCHEMA,
    onStatus,
  });
  if (Array.isArray(parsed.teacher_deck_slides)) {
    parsed.teacher_deck_slides.sort((a, b) => a.slide_number - b.slide_number);
  }
  return parsed;
}

export async function runStage3GenerateAi(
  payload: {
    stage1: Stage1Payload;
    teacher_deck_slides: Stage2Payload['teacher_deck_slides'];
    rawText: string;
    revisionInstruction?: string;
  },
  onStatus?: (msg: string) => void
): Promise<Stage3Payload> {
  const status = await probeBackendGeminiStatus();

  if (status.hasBackend) {
    return fetchJsonSafe<Stage3Payload>(
      '/api/generate/stage-3',
      {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify(payload),
      },
      { maxRetries: 2, onStatus }
    );
  }

  const clientKey = getEffectiveClientGeminiApiKey();
  if (!clientKey) {
    const err = new Error('GEMINI_API_KEY belum terisi.');
    (err as Error & { code?: string }).code = 'MISSING_GEMINI_API_KEY';
    throw err;
  }

  const slideIndexMap =
    payload.teacher_deck_slides.length > 0
      ? payload.teacher_deck_slides
          .map((s) => `Slide ${s.slide_number} [${s.phase}]: ${s.slide_title}`)
          .join('\n')
      : payload.stage1.section_1_overview
          .map((o) => `${o.slide_range} [${o.phase}]: ${o.activity_highlights.join('; ')}`)
          .join('\n');

  const prompt = `TUGAS TAHAP 3 — GENERATE ADAPTIVE STUDENT WORKSHEET (${payload.stage1.metadata.age_group}) & WORKING FILES BUNDLE (3 file nyata: PYTHON_SCRIPT/JUPYTER_NOTEBOOK_JSON, CSV_DATASET, MARKDOWN_GUIDE).
Judul: ${payload.stage1.metadata.title}
REFERENSI SLIDE / FASE:
${slideIndexMap}
${payload.revisionInstruction ? `INSTRUKSI REVISI: ${payload.revisionInstruction}\n` : ''}
MATERI SUMBER:
${payload.rawText.trim().slice(0, 15000)}`;

  const parsed = await callDirectGeminiRest<Stage3Payload>({
    apiKey: clientKey,
    promptText: prompt,
    systemInstruction: SYSTEM_INSTRUCTION_BASE,
    responseSchema: STAGE_3_JSON_SCHEMA,
    onStatus,
  });
  if (parsed.student_worksheet) {
    parsed.student_worksheet.age_adaptation_level = payload.stage1.metadata.age_group;
  }
  return parsed;
}
