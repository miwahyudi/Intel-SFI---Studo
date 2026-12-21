import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import mammoth from 'mammoth';
import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { finalizeAuditResultDeterministic } from './src/services/auditEngine';

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-2.5-flash';
const FALLBACK_MODELS = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'] as const;
const MAX_SOURCE_TEXT_CHARS = 25_000;
const RETRY_DELAYS_MS = [2000, 4000, 8000];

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

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.txt', '.md', '.docx', '.csv', '.json']);
const ALLOWED_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream',
]);

function getRequestGeminiApiKey(req: express.Request): string {
  const raw = req.headers['x-gemini-api-key'];
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0].trim();
  return '';
}

function getGeminiClient(overrideApiKey?: string): GoogleGenAI {
  const envKey = (process.env.GEMINI_API_KEY || '').trim();
  const validEnvKey = envKey && envKey !== 'MY_GEMINI_API_KEY' ? envKey : '';
  const apiKey = (overrideApiKey || '').trim() || validEnvKey;
  if (!apiKey) {
    throw Object.assign(
      new Error('GEMINI_API_KEY belum terisi. Buka ikon Pengaturan (gerigi) untuk menempelkan Gemini API Key gratis Anda dari Google AI Studio.'),
      { status: 401, code: 'MISSING_GEMINI_API_KEY' }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getErrorStatus(err: unknown): number {
  const errorObj = err as { status?: number; code?: number; statusCode?: number; error?: { code?: number; status?: string } };
  const candidate = errorObj?.status ?? errorObj?.code ?? errorObj?.statusCode ?? errorObj?.error?.code;
  return typeof candidate === 'number' ? candidate : 0;
}

function isRetryableGeminiError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 503 || status === 429) return true;

  const rawMessage = String((err as { message?: string })?.message || '').toUpperCase();
  return (
    rawMessage.includes('503') ||
    rawMessage.includes('429') ||
    rawMessage.includes('UNAVAILABLE') ||
    rawMessage.includes('RESOURCE_EXHAUSTED') ||
    rawMessage.includes('OVERLOADED') ||
    rawMessage.includes('SERVICE UNAVAILABLE') ||
    rawMessage.includes('TOO MANY REQUESTS')
  );
}

function buildModelConfig(
  model: string,
  systemInstruction: string,
  responseSchema: Schema
) {
  const baseConfig: {
    systemInstruction: string;
    responseMimeType: string;
    responseSchema: Schema;
    thinkingConfig?: { thinkingLevel: ThinkingLevel };
  } = {
    systemInstruction,
    responseMimeType: 'application/json',
    responseSchema,
  };

  // Only Gemini 3/4 series support thinkingLevel (never pass it to gemini-2.5-flash)
  if (model === 'gemini-4-hydrogen') {
    baseConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
  } else if (model === 'gemini-3.1-flash-lite') {
    baseConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
  }
  return baseConfig;
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: {
    promptText: string;
    systemInstruction: string;
    responseSchema: Schema;
    stageLabel: string;
  }
) {
  const modelChain = [PRIMARY_MODEL, ...FALLBACK_MODELS];
  let lastError: unknown;
  let alreadySpentFullBackoff = false;

  for (let mIdx = 0; mIdx < modelChain.length; mIdx++) {
    const model = modelChain[mIdx];
    const delays = alreadySpentFullBackoff ? [2000] : RETRY_DELAYS_MS;

    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        return await ai.models.generateContent({
          model,
          contents: { parts: [{ text: params.promptText }] },
          config: buildModelConfig(model, params.systemInstruction, params.responseSchema),
        });
      } catch (err) {
        lastError = err;
        const status = getErrorStatus(err);
        const retryable = isRetryableGeminiError(err);

        if (retryable && attempt < delays.length) {
          const delayMs = delays[attempt];
          console.warn(
            `[${params.stageLabel}] Model ${model} sibuk (${status || '503/429'}). Mencoba ulang ${attempt + 1}/${delays.length} dalam ${delayMs}ms...`
          );
          await sleep(delayMs);
          continue;
        }

        if (retryable && delays === RETRY_DELAYS_MS) {
          alreadySpentFullBackoff = true;
        }

        // Only move to next fallback model on 503/429/404 (not on 403 invalid key or 400 bad request)
        const shouldFallback =
          (retryable || status === 404 || String((err as { message?: string })?.message || '').toUpperCase().includes('NOT_FOUND')) &&
          mIdx < modelChain.length - 1;

        if (shouldFallback) {
          console.warn(
            `[${params.stageLabel}] Model ${model} gagal (${status || 'error'}). Beralih ke model cadangan ${modelChain[mIdx + 1]}...`
          );
          break;
        }

        throw err;
      }
    }
  }

  throw lastError;
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const errorObj = err as { status?: number; code?: number; message?: string };
  const status = getErrorStatus(err) || 500;
  const rawMessage = errorObj?.message || 'Terjadi kesalahan saat memproses permintaan AI.';
  const upperMsg = rawMessage.toUpperCase();

  if (status === 401 || (err as { code?: string })?.code === 'MISSING_GEMINI_API_KEY') {
    return {
      status: 401,
      message: 'GEMINI_API_KEY belum terisi. Buka ikon Pengaturan (gerigi) untuk memasukkan Gemini API Key Anda dari Google AI Studio.',
    };
  }
  if (status === 403 || upperMsg.includes('PERMISSION_DENIED') || upperMsg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Akses Gemini API ditolak atau kunci API tidak valid. Periksa kembali Gemini API Key pada Pengaturan (ikon gerigi).',
    };
  }
  if (status === 503 || upperMsg.includes('503') || upperMsg.includes('UNAVAILABLE') || upperMsg.includes('OVERLOADED')) {
    return {
      status: 503,
      message: 'Server AI sedang sibuk (503) atau waktu permintaan habis setelah beberapa kali percobaan ulang. Silakan coba lagi sebentar lagi.',
    };
  }
  if (status === 429 || upperMsg.includes('429') || upperMsg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Batas kuota permintaan Gemini API sementara tercapai (429). Silakan tunggu beberapa detik lalu coba lagi.',
    };
  }
  if (status === 404 || upperMsg.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: `Model AI (${PRIMARY_MODEL}) tidak ditemukan atau tidak tersedia saat ini.`,
    };
  }
  return { status: typeof status === 'number' && status >= 400 && status < 600 ? status : 500, message: rawMessage };
}

const STAGE_1_SCHEMA: Schema = {
  type: Type.OBJECT,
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
    schema_version: { type: Type.STRING, enum: ['2.0-SFI-COMPLETE'] },
    metadata: {
      type: Type.OBJECT,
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
        title: { type: Type.STRING },
        age_group: { type: Type.STRING, enum: ['Usia 05–10', 'Usia 10–14', 'Usia 14–19'] },
        topics: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['topic_name', 'sub_skill', 'icon_key'],
            properties: {
              topic_name: {
                type: Type.STRING,
                enum: [
                  'Pemikiran Komputasional',
                  'Sains Data',
                  'Perancangan Desain',
                  'AI & Pembelajaran Mesin',
                  'Pemrograman dan Coding',
                  'Simulasi & Pemodelan',
                ],
              },
              sub_skill: { type: Type.STRING },
              icon_key: {
                type: Type.STRING,
                enum: ['ICON_CT', 'ICON_DS', 'ICON_DT', 'ICON_AI', 'ICON_CODE', 'ICON_SIM'],
              },
            },
          },
        },
        subject_area: {
          type: Type.STRING,
          enum: ['Sains, Teknologi, Rekayasa, Matematika (STEM)', 'Manusia', 'Seni Bahasa'],
        },
        specific_subjects: { type: Type.ARRAY, items: { type: Type.STRING } },
        total_duration_minutes: { type: Type.INTEGER },
        theme_styling: {
          type: Type.OBJECT,
          required: ['primary_topic_hex', 'age_badge_hex', 'subject_badge_hex'],
          properties: {
            primary_topic_hex: { type: Type.STRING },
            age_badge_hex: { type: Type.STRING },
            subject_badge_hex: { type: Type.STRING },
          },
        },
      },
    },
    cover_summary: {
      type: Type.OBJECT,
      required: [
        'summary',
        'key_concepts',
        'software_and_tools',
        'learning_objectives',
        'learning_outcomes',
        'real_world_applications',
      ],
      properties: {
        summary: { type: Type.STRING },
        key_concepts: { type: Type.ARRAY, items: { type: Type.STRING } },
        software_and_tools: { type: Type.ARRAY, items: { type: Type.STRING } },
        learning_objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
        learning_outcomes: { type: Type.ARRAY, items: { type: Type.STRING } },
        real_world_applications: { type: Type.STRING },
      },
    },
    section_1_overview: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['phase', 'duration_minutes', 'slide_range', 'activity_highlights', 'innovation_skills'],
        properties: {
          phase: { type: Type.STRING, enum: ['Perkenalan', 'Pengembangan', 'Kesimpulan'] },
          duration_minutes: { type: Type.INTEGER },
          slide_range: { type: Type.STRING },
          activity_highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
          innovation_skills: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
    section_2_preparation: {
      type: Type.OBJECT,
      required: ['logistics_items', 'installation_steps'],
      properties: {
        logistics_items: { type: Type.ARRAY, items: { type: Type.STRING } },
        installation_steps: { type: Type.ARRAY, items: { type: Type.STRING } },
        additional_notes: { type: Type.STRING },
      },
    },
    section_3_activity_guide: {
      type: Type.OBJECT,
      required: ['introduction_summary', 'development_summary', 'has_branching_options', 'conclusion_summary'],
      properties: {
        introduction_summary: { type: Type.STRING },
        development_summary: { type: Type.STRING },
        has_branching_options: { type: Type.BOOLEAN },
        option_1_label: { type: Type.STRING },
        option_2_label: { type: Type.STRING },
        conclusion_summary: { type: Type.STRING },
      },
    },
    section_4_troubleshooting: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['item_number', 'problem', 'possible_cause', 'resolution'],
        properties: {
          item_number: { type: Type.INTEGER },
          problem: { type: Type.STRING },
          possible_cause: { type: Type.STRING },
          resolution: { type: Type.STRING },
        },
      },
    },
    section_5_assessment_rubric: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'skill_focus',
          'learning_outcome',
          'approaching_expectations',
          'meets_expectations',
          'exceeds_expectations',
        ],
        properties: {
          skill_focus: { type: Type.STRING },
          learning_outcome: { type: Type.STRING },
          approaching_expectations: { type: Type.STRING },
          meets_expectations: { type: Type.STRING },
          exceeds_expectations: { type: Type.STRING },
        },
      },
    },
    source_extraction: {
      type: Type.OBJECT,
      description: 'Ekstraksi bukti eksplisit dari dokumen sumber beserta lokasi/provenance.',
      properties: {
        document_title: { type: Type.STRING },
        subject: { type: Type.STRING },
        grade_level: { type: Type.STRING },
        learning_phase: { type: Type.STRING },
        topic: { type: Type.STRING },
        explicit_objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
        student_activities: { type: Type.ARRAY, items: { type: Type.STRING } },
        instructions: { type: Type.ARRAY, items: { type: Type.STRING } },
        questions: { type: Type.ARRAY, items: { type: Type.STRING } },
        tools_and_materials: { type: Type.ARRAY, items: { type: Type.STRING } },
        expected_student_products: { type: Type.ARRAY, items: { type: Type.STRING } },
        assessment_criteria: { type: Type.ARRAY, items: { type: Type.STRING } },
        estimated_duration_minutes: { type: Type.INTEGER },
        evidence_locations: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              filename: { type: Type.STRING },
              page: { type: Type.STRING },
              section: { type: Type.STRING },
              quote: { type: Type.STRING },
            },
          },
        },
      },
    },
    pedagogical_reconstruction: {
      type: Type.ARRAY,
      description: '20 elemen desain pembelajaran hasil rekonstruksi pedagogis dengan status transparansi sumber.',
      items: {
        type: Type.OBJECT,
        required: ['element_key', 'element_label', 'status'],
        properties: {
          element_key: {
            type: Type.STRING,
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
          element_label: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ['DITEMUKAN_DI_SUMBER', 'DIREKONSTRUKSI_AGENT', 'PERLU_DILENGKAPI'],
          },
          source_evidence: { type: Type.STRING },
          provenance: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                filename: { type: Type.STRING },
                page: { type: Type.STRING },
                section: { type: Type.STRING },
                quote: { type: Type.STRING },
              },
            },
          },
          reconstructed_content: { type: Type.STRING },
          missing_note: { type: Type.STRING },
        },
      },
    },
  },
};

const STAGE_2_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: ['teacher_deck_slides'],
  properties: {
    teacher_deck_slides: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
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
          slide_number: { type: Type.INTEGER },
          phase: { type: Type.STRING, enum: ['Cover', 'Perkenalan', 'Pengembangan', 'Kesimpulan', 'Closing'] },
          branch_track: { type: Type.STRING, enum: ['ALL', 'OPTION_1_NON_TECH', 'OPTION_2_TECH'] },
          layout_type: {
            type: Type.STRING,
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
          slide_title: { type: Type.STRING },
          bullet_points: { type: Type.ARRAY, items: { type: Type.STRING } },
          formula_or_code_snippet: { type: Type.STRING },
          visual_placeholder_description: { type: Type.STRING },
          on_screen_question: { type: Type.STRING },
          educator_script_actions: { type: Type.ARRAY, items: { type: Type.STRING } },
          guiding_questions: { type: Type.ARRAY, items: { type: Type.STRING } },
          sfi_callout_type: { type: Type.STRING, enum: ['NONE', 'Keterampilan', 'Mindset'] },
          sfi_callout_title: { type: Type.STRING },
          sfi_callout_text: { type: Type.STRING },
        },
      },
    },
    source_extraction: {
      type: Type.OBJECT,
      description: 'Ekstraksi bukti eksplisit dari dokumen sumber beserta lokasi/provenance.',
      properties: {
        document_title: { type: Type.STRING },
        subject: { type: Type.STRING },
        grade_level: { type: Type.STRING },
        learning_phase: { type: Type.STRING },
        topic: { type: Type.STRING },
        explicit_objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
        student_activities: { type: Type.ARRAY, items: { type: Type.STRING } },
        instructions: { type: Type.ARRAY, items: { type: Type.STRING } },
        questions: { type: Type.ARRAY, items: { type: Type.STRING } },
        tools_and_materials: { type: Type.ARRAY, items: { type: Type.STRING } },
        expected_student_products: { type: Type.ARRAY, items: { type: Type.STRING } },
        assessment_criteria: { type: Type.ARRAY, items: { type: Type.STRING } },
        estimated_duration_minutes: { type: Type.INTEGER },
        evidence_locations: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              filename: { type: Type.STRING },
              page: { type: Type.STRING },
              section: { type: Type.STRING },
              quote: { type: Type.STRING },
            },
          },
        },
      },
    },
    pedagogical_reconstruction: {
      type: Type.ARRAY,
      description: '20 elemen desain pembelajaran hasil rekonstruksi pedagogis dengan status transparansi sumber.',
      items: {
        type: Type.OBJECT,
        required: ['element_key', 'element_label', 'status'],
        properties: {
          element_key: {
            type: Type.STRING,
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
          element_label: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ['DITEMUKAN_DI_SUMBER', 'DIREKONSTRUKSI_AGENT', 'PERLU_DILENGKAPI'],
          },
          source_evidence: { type: Type.STRING },
          provenance: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                filename: { type: Type.STRING },
                page: { type: Type.STRING },
                section: { type: Type.STRING },
                quote: { type: Type.STRING },
              },
            },
          },
          reconstructed_content: { type: Type.STRING },
          missing_note: { type: Type.STRING },
        },
      },
    },
  },
};

const STAGE_3_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: ['student_worksheet', 'working_files_bundle'],
  properties: {
    student_worksheet: {
      type: Type.OBJECT,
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
        age_adaptation_level: { type: Type.STRING, enum: ['Usia 05–10', 'Usia 10–14', 'Usia 14–19'] },
        estimated_minutes: { type: Type.INTEGER },
        mission_story: { type: Type.STRING },
        mission_goal: { type: Type.STRING },
        tasks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['task_number', 'task_title', 'linked_slide_range', 'task_type', 'instructions'],
            properties: {
              task_number: { type: Type.INTEGER },
              task_title: { type: Type.STRING },
              linked_slide_range: { type: Type.STRING },
              task_type: {
                type: Type.STRING,
                enum: [
                  'OBSERVATION_TABLE',
                  'DRAWING_SKETCH_BOX',
                  'GUIDED_QUESTIONS',
                  'CODE_OR_PARAMETER_LAB',
                  'FLOWCHART_DIAGRAM',
                ],
              },
              instructions: { type: Type.STRING },
              table_columns: { type: Type.ARRAY, items: { type: Type.STRING } },
              table_row_count: { type: Type.INTEGER },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ['prompt', 'answer_lines'],
                  properties: {
                    prompt: { type: Type.STRING },
                    age_hint: { type: Type.STRING },
                    answer_lines: { type: Type.INTEGER },
                  },
                },
              },
            },
          },
        },
        challenge_lab: {
          type: Type.OBJECT,
          required: ['problem_statement', 'constraints', 'design_prompts'],
          properties: {
            problem_statement: { type: Type.STRING },
            constraints: { type: Type.ARRAY, items: { type: Type.STRING } },
            design_prompts: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
        reflection: {
          type: Type.OBJECT,
          required: ['reflection_questions', 'skill_checklist'],
          properties: {
            reflection_questions: { type: Type.ARRAY, items: { type: Type.STRING } },
            skill_checklist: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    },
    working_files_bundle: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['filename', 'file_type', 'description', 'content'],
        properties: {
          filename: { type: Type.STRING },
          file_type: {
            type: Type.STRING,
            enum: ['PYTHON_SCRIPT', 'JUPYTER_NOTEBOOK_JSON', 'CSV_DATASET', 'MARKDOWN_GUIDE'],
          },
          description: { type: Type.STRING },
          content: { type: Type.STRING },
        },
      },
    },
    source_extraction: {
      type: Type.OBJECT,
      description: 'Ekstraksi bukti eksplisit dari dokumen sumber beserta lokasi/provenance.',
      properties: {
        document_title: { type: Type.STRING },
        subject: { type: Type.STRING },
        grade_level: { type: Type.STRING },
        learning_phase: { type: Type.STRING },
        topic: { type: Type.STRING },
        explicit_objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
        student_activities: { type: Type.ARRAY, items: { type: Type.STRING } },
        instructions: { type: Type.ARRAY, items: { type: Type.STRING } },
        questions: { type: Type.ARRAY, items: { type: Type.STRING } },
        tools_and_materials: { type: Type.ARRAY, items: { type: Type.STRING } },
        expected_student_products: { type: Type.ARRAY, items: { type: Type.STRING } },
        assessment_criteria: { type: Type.ARRAY, items: { type: Type.STRING } },
        estimated_duration_minutes: { type: Type.INTEGER },
        evidence_locations: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              filename: { type: Type.STRING },
              page: { type: Type.STRING },
              section: { type: Type.STRING },
              quote: { type: Type.STRING },
            },
          },
        },
      },
    },
    pedagogical_reconstruction: {
      type: Type.ARRAY,
      description: '20 elemen desain pembelajaran hasil rekonstruksi pedagogis dengan status transparansi sumber.',
      items: {
        type: Type.OBJECT,
        required: ['element_key', 'element_label', 'status'],
        properties: {
          element_key: {
            type: Type.STRING,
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
          element_label: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ['DITEMUKAN_DI_SUMBER', 'DIREKONSTRUKSI_AGENT', 'PERLU_DILENGKAPI'],
          },
          source_evidence: { type: Type.STRING },
          provenance: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                filename: { type: Type.STRING },
                page: { type: Type.STRING },
                section: { type: Type.STRING },
                quote: { type: Type.STRING },
              },
            },
          },
          reconstructed_content: { type: Type.STRING },
          missing_note: { type: Type.STRING },
        },
      },
    },
  },
};

const DOCUMENT_AUDIT_SCHEMA: Schema = {
  type: Type.OBJECT,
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
      type: Type.OBJECT,
      required: ['detected_source_type', 'confidence_level', 'agent_strategy_summary'],
      properties: {
        detected_source_type: {
          type: Type.STRING,
          enum: [
            'RANCANGAN_PEMBELAJARAN_GURU',
            'WORKSHEET_SISWA_LKPD',
            'BAHAN_AJAR_ARTIKEL',
            'IDE_ATAU_TOPIK_MENTAH',
          ],
          description: 'Klasifikasi otomatis jenis dokumen yang diunggah pengguna.',
        },
        confidence_level: {
          type: Type.STRING,
          enum: ['Tinggi', 'Sedang', 'Rendah'],
        },
        agent_strategy_summary: {
          type: Type.STRING,
          description:
            'Penjelasan bagaimana agen merekonstruksi dokumen target (misal: Merekayasa balik langkah aktivitas siswa di LKPD menjadi skenario mengajar guru dan urutan slide presentasi).',
        },
      },
    },
    readiness_score: {
      type: Type.INTEGER,
      description: 'Skor kesiapan dokumen (0-100) untuk dikonversi menjadi paket modul Intel SFI.',
    },
    detected_title: {
      type: Type.STRING,
      description: 'Judul modul atau unit pembelajaran yang terdeteksi dari dokumen.',
    },
    detected_duration_minutes: {
      type: Type.INTEGER,
      description: 'Total durasi pembelajaran dalam menit yang terdeteksi di dokumen (default 120 jika tidak tertulis).',
    },
    category_recommendations: {
      type: Type.OBJECT,
      required: [
        'recommended_age_group',
        'age_reasoning',
        'recommended_topics',
        'recommended_subject_area',
        'subject_area_reasoning',
        'detected_specific_subjects',
      ],
      properties: {
        recommended_age_group: {
          type: Type.STRING,
          enum: ['Usia 05–10', 'Usia 10–14', 'Usia 14–19'],
        },
        age_reasoning: {
          type: Type.STRING,
          description: 'Alasan pemilihan rentang usia berdasarkan jenjang/kelas atau tingkat kesulitan materi.',
        },
        recommended_topics: {
          type: Type.ARRAY,
          minItems: '1',
          maxItems: '3',
          description: 'Rekomendasi 1-3 Pilar Topik Intel SFI beserta sub-keterampilannya.',
          items: {
            type: Type.OBJECT,
            required: ['topic_name', 'sub_skill', 'relevance_level', 'reasoning'],
            properties: {
              topic_name: {
                type: Type.STRING,
                enum: [
                  'Pemikiran Komputasional',
                  'Sains Data',
                  'Perancangan Desain',
                  'AI & Pembelajaran Mesin',
                  'Pemrograman dan Coding',
                  'Simulasi & Pemodelan',
                ],
              },
              sub_skill: {
                type: Type.STRING,
                description: 'Sub-kategori spesifik, misal: Algoritma, Visi Komputer, Berempati & Prototyping.',
              },
              relevance_level: {
                type: Type.STRING,
                enum: ['UTAMA (Primary Theme)', 'PENDUKUNG (Secondary)'],
              },
              reasoning: {
                type: Type.STRING,
                description: 'Bukti bagian/aktivitas dari dokumen yang mendasari rekomendasi pilar topik ini.',
              },
            },
          },
        },
        recommended_subject_area: {
          type: Type.STRING,
          enum: ['Sains, Teknologi, Rekayasa, Matematika (STEM)', 'Manusia', 'Seni Bahasa'],
        },
        subject_area_reasoning: {
          type: Type.STRING,
          description: 'Alasan pemilihan rumpun mata pelajaran induk sesuai portal Intel SFI.',
        },
        detected_specific_subjects: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Daftar mata pelajaran spesifik yang ditemukan (misal: IPAS, Matematika, Informatika).',
        },
      },
    },
    content_structure_audit: {
      type: Type.ARRAY,
      description:
        'Hasil pengecekan & rekonstruksi unsur dokumen (Judul, Sub-unit, Tujuan, Kegiatan, Teknologi/Link, Rubrik).',
      items: {
        type: Type.OBJECT,
        required: ['element_name', 'status', 'extracted_summary'],
        properties: {
          element_name: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ['DITEMUKAN_DI_SUMBER', 'DIREKONSTRUKSI_AGENT', 'PERLU_DILENGKAPI'],
          },
          extracted_summary: { type: Type.STRING },
        },
      },
    },
    sfi_gap_recommendations: {
      type: Type.ARRAY,
      description: 'Daftar rekomendasi editing & tambahan komponen wajib standar Intel SFI yang masih kurang.',
      items: {
        type: Type.OBJECT,
        required: ['category', 'missing_or_weak_info', 'suggested_addition'],
        properties: {
          category: {
            type: Type.STRING,
            enum: [
              'Detail Kegiatan & Langkah Guru',
              'Perangkat Lunak & Link Modul/Tools',
              'Percabangan Teknis vs Non-Teknis',
              'Troubleshooting & Keamanan',
              'Penyesuaian Durasi & Fase SFI',
            ],
          },
          missing_or_weak_info: {
            type: Type.STRING,
            description: 'Penjelasan spesifik bagian apa yang kurang di dokumen terunggah.',
          },
          suggested_addition: {
            type: Type.STRING,
            description:
              'Draf rekomendasi teks, tautan perangkat lunak, atau langkah teknis siap pakai yang bisa diedit pengguna.',
          },
        },
      },
    },
    source_extraction: {
      type: Type.OBJECT,
      description: 'Ekstraksi bukti eksplisit dari dokumen sumber beserta lokasi/provenance.',
      properties: {
        document_title: { type: Type.STRING },
        subject: { type: Type.STRING },
        grade_level: { type: Type.STRING },
        learning_phase: { type: Type.STRING },
        topic: { type: Type.STRING },
        explicit_objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
        student_activities: { type: Type.ARRAY, items: { type: Type.STRING } },
        instructions: { type: Type.ARRAY, items: { type: Type.STRING } },
        questions: { type: Type.ARRAY, items: { type: Type.STRING } },
        tools_and_materials: { type: Type.ARRAY, items: { type: Type.STRING } },
        expected_student_products: { type: Type.ARRAY, items: { type: Type.STRING } },
        assessment_criteria: { type: Type.ARRAY, items: { type: Type.STRING } },
        estimated_duration_minutes: { type: Type.INTEGER },
        evidence_locations: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              filename: { type: Type.STRING },
              page: { type: Type.STRING },
              section: { type: Type.STRING },
              quote: { type: Type.STRING },
            },
          },
        },
      },
    },
    pedagogical_reconstruction: {
      type: Type.ARRAY,
      description: '20 elemen desain pembelajaran hasil rekonstruksi pedagogis dengan status transparansi sumber.',
      items: {
        type: Type.OBJECT,
        required: ['element_key', 'element_label', 'status'],
        properties: {
          element_key: {
            type: Type.STRING,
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
          element_label: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ['DITEMUKAN_DI_SUMBER', 'DIREKONSTRUKSI_AGENT', 'PERLU_DILENGKAPI'],
          },
          source_evidence: { type: Type.STRING },
          provenance: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                filename: { type: Type.STRING },
                page: { type: Type.STRING },
                section: { type: Type.STRING },
                quote: { type: Type.STRING },
              },
            },
          },
          reconstructed_content: { type: Type.STRING },
          missing_note: { type: Type.STRING },
        },
      },
    },
  },
};

const SYSTEM_INSTRUCTION_BASE = `Anda adalah Arsitek Kurikulum & Sistem Generator Dokumen resmi berstandar program Intel® Skills for Innovation (SFI).
Gunakan Bahasa Indonesia yang baku, edukatif, jelas, dan operasional (kecuali sintaks kode pemrograman atau istilah teknis baku seperti False Positive, Edge Cases, Broadcast, CSV, Python, Flowchart).
Patuhi 100% aturan baku Intel SFI, alokasi waktu (~20% Perkenalan, ~70% Pengembangan, ~10% Kesimpulan), sinkronisasi nomor slide, dan adaptasi pedagogis kelompok usia.`;

const SYSTEM_INSTRUCTION_AGENT_REVERSE_ENGINEER = `${SYSTEM_INSTRUCTION_BASE}

PERAN KHUSUS TAHAP AUDIT: Anda adalah "Agent AI Curriculum Reverse-Engineer" resmi Intel® Skills for Innovation (SFI) yang mampu membaca dokumen sumber dari sudut pandang mana pun (RPP Guru, Worksheet Siswa / LKPD, Bahan Ajar / Artikel, maupun Ide Mentah) lalu merencanakan rekonstruksi paket pembelajaran lengkap (Panduan Pendidik A4, Teacher Deck 16:9, Student Worksheet Adaptif, Working Files).

STRATEGI KLASIFIKASI & REKAYASA BALIK WAJIB:
1. Jika input terdeteksi sebagai WORKSHEET_SISWA_LKPD:
   - Ekstrak seluruh tugas, pertanyaan, tabel observasi, atau aktivitas praktik siswa yang ada di dalam LKPD tersebut.
   - Lakukan reverse-engineering secara mendalam untuk menyimpulkan: Tujuan Instruksional & Hasil Pembelajaran guru, skenario fasilitasi kelas per slide (Pendahuluan 20%, Pengembangan 70%, Kesimpulan 10%), kebutuhan persiapan logistik & instalasi software, potensi kesalahan/masalah teknis (troubleshooting), serta kriteria rubrik penilaian 3 level guru.
2. Jika input terdeteksi sebagai RANCANGAN_PEMBELAJARAN_GURU:
   - Ekstrak alur RPP/silabus guru dan rencanakan penurunannya menjadi slide presentasi Teacher Deck 16:9 yang komunikatif serta LKPD siswa yang adaptif berdasarkan kelompok usia.
3. Jika input terdeteksi sebagai BAHAN_AJAR_ARTIKEL:
   - Rancang skenario aktivitas kelas berbasis inkuiri dan Design Thinking (Perancangan Desain) dari konsep/teori yang ada di bacaan, sekaligus merekonstruksi langkah fasilitasi guru, proyek siswa, dan rubrik penilaiannya.
4. Jika input terdeteksi sebagai IDE_ATAU_TOPIK_MENTAH:
   - Kembangkan draf singkat menjadi blueprint paket pembelajaran SFI lengkap dengan skenario proyek nyata.

ATURAN STATUS AUDIT BERBASIS AGEN (content_structure_audit):
- DITEMUKAN_DI_SUMBER: Informasi tertulis eksplisit di file/teks yang diunggah.
- DIREKONSTRUKSI_AGENT: Informasi tidak tertulis langsung (misal skrip mengajar guru, persiapan sesi, atau rubrik penilaian saat input berupa LKPD siswa/artikel), namun berhasil disimpulkan dan disusun oleh Agent AI secara akurat dari konteks materi sumber.
- PERLU_DILENGKAPI: Informasi spesifik seperti tautan software/aplikasi pasti, spesifikasi perangkat kelas, atau alokasi waktu pastinya yang perlu dikonfirmasi pengguna di Halaman 2.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 }, // 15MB max
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext) && !ALLOWED_MIMES.has(file.mimetype)) {
        cb(new Error('Format berkas tidak didukung. Gunakan PDF, DOCX, TXT, MD, CSV, atau JSON.'));
        return;
      }
      cb(null, true);
    },
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, model: PRIMARY_MODEL, fallbackModels: FALLBACK_MODELS });
  });

  // Upload & extract DOCX/plain-text material safely in memory (PDFs are extracted client-side via pdfjs-dist)
  app.post('/api/parse-material', (req, res) => {
    upload.single('file')(req, res, async (uploadErr) => {
      if (uploadErr) {
        return res.status(400).json({ error: uploadErr.message || 'Gagal mengunggah berkas.' });
      }
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Tidak ada berkas yang dikirim.' });
      }
      try {
        const ext = path.extname(file.originalname).toLowerCase();
        if (ext === '.pdf' || file.mimetype === 'application/pdf') {
          return res.status(400).json({
            error: 'Ekstraksi PDF dilakukan langsung di browser. Muat ulang halaman lalu unggah PDF kembali.',
          });
        }
        if (ext === '.docx') {
          const result = await mammoth.extractRawText({ buffer: file.buffer });
          const fullText = (result.value || '').trim();
          const truncated = fullText.length > MAX_SOURCE_TEXT_CHARS;
          return res.json({
            filename: file.originalname,
            kind: 'text',
            extractedText: fullText.slice(0, MAX_SOURCE_TEXT_CHARS),
            truncated,
            sizeBytes: file.size,
          });
        }
        const fullText = file.buffer.toString('utf-8').trim();
        const truncated = fullText.length > MAX_SOURCE_TEXT_CHARS;
        return res.json({
          filename: file.originalname,
          kind: 'text',
          extractedText: fullText.slice(0, MAX_SOURCE_TEXT_CHARS),
          truncated,
          sizeBytes: file.size,
        });
      } catch (err) {
        console.error('Parse material error:', err);
        return res.status(400).json({ error: 'Berkas tidak dapat dibaca. Pastikan berkas tidak rusak atau terenkripsi.' });
      }
    });
  });

  // Safe runtime status probe (never exposes actual keys)
  app.get('/api/config/status', (_req, res) => {
    const envKey = (process.env.GEMINI_API_KEY || '').trim();
    const hasServerGeminiKey = Boolean(envKey && envKey !== 'MY_GEMINI_API_KEY');
    return res.json({
      ok: true,
      hasServerGeminiKey,
    });
  });

  // Pre-Generation Audit & Intel SFI Category Recommendation Engine
  app.post('/api/audit-material', async (req, res) => {
    try {
      const { rawText = '', sourceFileName = '' } = req.body ?? {};
      const cleanRawText = String(rawText || '').trim().slice(0, MAX_SOURCE_TEXT_CHARS);
      const cleanFileName = String(sourceFileName || '').trim().slice(0, 160);

      if (!cleanRawText) {
        return res.status(400).json({ error: 'Masukkan teks materi mentah atau unggah berkas sumber terlebih dahulu.' });
      }

      const prompt = `TUGAS AGENT AI CURRICULUM REVERSE-ENGINEER & AUDIT DOKUMEN (schema_step0_agent_audit.json).

Analisislah materi mentah berikut secara menyeluruh dari sudut pandang aslinya (apakah ini RPP Guru, Worksheet Siswa / LKPD, Bahan Ajar / Artikel, atau Ide Mentah), lalu susun diagnosis rekonstruksi untuk membangun paket modul resmi Intel® Skills for Innovation (Panduan Pendidik A4 sebagai output utama).
${cleanFileName ? `\nNAMA BERKAS SUMBER: ${cleanFileName}\n` : ''}
ATURAN ANTI-FABRIKASI & TRANSPARANSI SUMBER:
- Jangan mengarang referensi kurikulum (CP), tautan software, durasi, atau bukti yang tidak ada di sumber.
- Jika sumber berupa presentasi ([Slide N]), bedakan materi/konsep, tujuan pembelajaran, aktivitas siswa, pertanyaan, dan instruksi; JANGAN menganggap semua isi slide sebagai aktivitas pembelajaran, dan simpan nomor slide di provenance.
- Jika suatu informasi tidak tersedia pada LKPD/presentasi/sumber, tandai statusnya sebagai "PERLU_DILENGKAPI" dan jelaskan kekurangannya di missing_note.
- Simpan lokasi/provenance bukti (filename, page/slide, section, quote singkat) bila tersedia.

INSTRUKSI PENILAIAN & REKAYASA BALIK WAJIB:
1. input_source_analysis:
   - detected_source_type: Klasifikasikan secara akurat ke salah satu dari "RANCANGAN_PEMBELAJARAN_GURU", "WORKSHEET_SISWA_LKPD", "BAHAN_AJAR_ARTIKEL", atau "IDE_ATAU_TOPIK_MENTAH".
   - confidence_level: "Tinggi", "Sedang", atau "Rendah".
   - agent_strategy_summary: Jelaskan secara spesifik dan operasional bagaimana Agent AI merekonstruksi seluruh artefak target dari sumber ini.
2. readiness_score (0–100): Skor Kesiapan Dokumen untuk Rekonstruksi.
3. detected_title & detected_duration_minutes (default 120 jika tidak tertulis).
4. category_recommendations:
   - recommended_age_group ("Usia 05–10", "Usia 10–14", atau "Usia 14–19") + age_reasoning.
   - recommended_topics (1–3 Pilar Topik Intel SFI, urutan pertama "UTAMA (Primary Theme)", sisanya "PENDUKUNG (Secondary)") + sub_skill + reasoning berbasis bukti isi dokumen.
   - recommended_subject_area ("Sains, Teknologi, Rekayasa, Matematika (STEM)", "Manusia", atau "Seni Bahasa") + subject_area_reasoning + detected_specific_subjects.
5. content_structure_audit: 6 unsur inti ("Judul & Identitas Modul", "Sub-unit & Alokasi Waktu", "Tujuan Instruksional & Hasil Pembelajaran", "Rincian Aktivitas & Skenario Fasilitasi Guru", "Perangkat Lunak, Teknologi & Tautan Modul", "Rubrik Penilaian & Pemecahan Masalah") dengan status DITEMUKAN_DI_SUMBER / DIREKONSTRUKSI_AGENT / PERLU_DILENGKAPI.
6. sfi_gap_recommendations: 3–5 hal spesifik yang perlu dikonfirmasi/dilengkapi pengguna di Halaman 2.
7. source_extraction: Ekstrak bukti eksplisit dari dokumen (document_title, subject, grade_level, learning_phase, topic, explicit_objectives, student_activities, instructions, questions, tools_and_materials, expected_student_products, assessment_criteria, estimated_duration_minutes, evidence_locations dengan filename/page/section/quote).
8. pedagogical_reconstruction: Susun TEPAT 20 elemen desain pembelajaran (learning_context, key_concepts, learning_objectives, learning_outcomes, real_world_application, prerequisite_knowledge, teacher_preparation, required_tools_and_materials, introduction_activities, development_activities, conclusion_activities, teacher_facilitation_instructions, student_activity_descriptions, guiding_questions, assessment_strategy, assessment_rubric, reflection_questions, social_emotional_learning_opportunities, relevant_intel_sfi_mindset, relevant_intel_sfi_skillset), masing-masing dengan status (DITEMUKAN_DI_SUMBER / DIREKONSTRUKSI_AGENT / PERLU_DILENGKAPI), source_evidence, provenance, reconstructed_content (jika ada/dapat disimpulkan), dan missing_note (jika PERLU_DILENGKAPI).

MATERI MENTAH SUMBER:
${cleanRawText}`;

      const ai = getGeminiClient(getRequestGeminiApiKey(req));
      const response = await generateContentWithRetry(ai, {
        promptText: prompt,
        systemInstruction: SYSTEM_INSTRUCTION_AGENT_REVERSE_ENGINEER,
        responseSchema: DOCUMENT_AUDIT_SCHEMA,
        stageLabel: 'Agent Audit',
      });

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'Model AI mengembalikan respons kosong saat mengaudit dokumen.' });
      }

      const parsed = JSON.parse(rawJson);

      // Deterministic bounds & schema safety
      const validSourceTypes = new Set([
        'RANCANGAN_PEMBELAJARAN_GURU',
        'WORKSHEET_SISWA_LKPD',
        'BAHAN_AJAR_ARTIKEL',
        'IDE_ATAU_TOPIK_MENTAH',
      ]);
      const validConfidences = new Set(['Tinggi', 'Sedang', 'Rendah']);
      if (!parsed.input_source_analysis || typeof parsed.input_source_analysis !== 'object') {
        parsed.input_source_analysis = {
          detected_source_type: 'IDE_ATAU_TOPIK_MENTAH',
          confidence_level: 'Sedang',
          agent_strategy_summary:
            'Agent AI merekonstruksi struktur kurikulum lengkap Intel® SFI dari materi sumber yang diberikan.',
        };
      } else {
        if (!validSourceTypes.has(parsed.input_source_analysis.detected_source_type)) {
          parsed.input_source_analysis.detected_source_type = 'IDE_ATAU_TOPIK_MENTAH';
        }
        if (!validConfidences.has(parsed.input_source_analysis.confidence_level)) {
          parsed.input_source_analysis.confidence_level = 'Sedang';
        }
      }

      const rawDur = Number(parsed.detected_duration_minutes);
      parsed.detected_duration_minutes =
        Number.isFinite(rawDur) && rawDur >= 30 && rawDur <= 360 ? Math.round(rawDur) : 120;

      if (parsed.category_recommendations && Array.isArray(parsed.category_recommendations.recommended_topics)) {
        parsed.category_recommendations.recommended_topics = parsed.category_recommendations.recommended_topics.slice(0, 3);
      }

      const finalized = finalizeAuditResultDeterministic(parsed, cleanRawText);
      return res.json(finalized);
    } catch (err) {
      console.error('Document audit error:', err);
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Stage 1: Generate Educator Guide (Metadata, Cover Summary, Sections 1..5)
  app.post('/api/generate/stage-1', async (req, res) => {
    try {
      const {
        rawText = '',
        moduleTitle = '',
        ageGroup,
        topics,
        subjectArea,
        specificSubjects,
        totalDurationMinutes,
        revisionInstruction,
        existingStage1,
        auditContext,
      } = req.body ?? {};

      const cleanRawText = String(rawText || '').trim().slice(0, MAX_SOURCE_TEXT_CHARS);
      const cleanModuleTitle = String(moduleTitle || '').trim().slice(0, 180);

      if (!cleanRawText && !auditContext) {
        return res.status(400).json({ error: 'Masukkan teks materi mentah atau unggah berkas sumber terlebih dahulu.' });
      }
      if (!ageGroup || !AGE_HEX_MAP[ageGroup]) {
        return res.status(400).json({ error: 'Kelompok usia tidak valid.' });
      }
      if (!Array.isArray(topics) || topics.length === 0 || topics.length > 3) {
        return res.status(400).json({ error: 'Pilih minimal 1 dan maksimal 3 Pilar Topik SFI.' });
      }

      const duration = Math.max(30, Math.min(360, Number(totalDurationMinutes) || 90));
      const introMin = Math.round(duration * 0.2);
      const concMin = Math.round(duration * 0.1);
      const devMin = duration - introMin - concMin;

      const normalizedTopics = topics.map((t: { topic_name: string; sub_skill?: string }) => {
        const meta = TOPIC_META_MAP[t.topic_name] ?? TOPIC_META_MAP['Pemikiran Komputasional'];
        return {
          topic_name: t.topic_name,
          sub_skill: (t.sub_skill || 'Pemecahan Masalah').trim(),
          icon_key: meta.icon_key,
        };
      });

      const primaryTopicHex =
        (TOPIC_META_MAP[normalizedTopics[0].topic_name] ?? TOPIC_META_MAP['Pemikiran Komputasional']).hex;
      const ageBadgeHex = AGE_HEX_MAP[ageGroup];
      const subjectBadgeHex = '#00B5F1';

      const parsedSubjects =
        typeof specificSubjects === 'string'
          ? specificSubjects
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean)
          : Array.isArray(specificSubjects)
          ? specificSubjects
          : ['IPA'];

      const prompt = `TUGAS TAHAP 2.1 — GENERATE PANDUAN PENDIDIK (EDUCATOR GUIDE A4) BERSTANDAR INTEL® SFI V2.0.

KONFIGURASI WAJIB DARI PENGGUNA:
${cleanModuleTitle ? `- Judul Modul yang Dikonfirmasi Pengguna (gunakan judul ini): ${cleanModuleTitle}\n` : ''}- Kelompok Usia: ${ageGroup} (age_badge_hex: ${ageBadgeHex})
- Pilar Topik & Sub-skill (gunakan persis): ${JSON.stringify(normalizedTopics)}
- Rumpun Mata Pelajaran: ${subjectArea} (subject_badge_hex: ${subjectBadgeHex})
- Mata Pelajaran Spesifik: ${JSON.stringify(parsedSubjects)}
- Total Durasi: ${duration} menit
- Alokasi Waktu Baku WAJIB:
  1. Perkenalan: ${introMin} menit (~20%) -> tetapkan slide_range "Slide 1 - 4"
  2. Pengembangan: ${devMin} menit (~70%) -> tetapkan slide_range "Slide 5 - 11"
  3. Kesimpulan: ${concMin} menit (~10%) -> tetapkan slide_range "Slide 12 - 14"
  (Total slide = 14 slide yang rapi dan utuh; pastikan slide_range berurutan tanpa celah dari Slide 1 hingga Slide 14!)

ATURAN KONTEN TAHAP 2.1:
- schema_version: "2.0-SFI-COMPLETE"
- ${cleanModuleTitle ? `Gunakan metadata.title: "${cleanModuleTitle}".` : 'Buat judul modul yang menarik, akademis, dan relevan dengan materi mentah.'}
- section_1_overview harus berisi tepat 3 item berurutan: "Perkenalan", "Pengembangan", "Kesimpulan" dengan jumlah menit tepat sama dengan ${duration}.
- section_2_preparation: minimal 4 item logistik operasional, minimal 3 langkah instalasi/persiapan teknis konkret, dan catatan tambahan diferensiasi usia.
- section_3_activity_guide: ringkasan pendahuluan, pengembangan, kesimpulan, serta setel has_branching_options: true dengan option_1_label (Opsi 1 Non-Tech / Unplugged) dan option_2_label (Opsi 2 Tech / Praktik Digital) yang operasional.
- section_4_troubleshooting: minimal 4 masalah teknis/pedagogis realistis beserta penyebab dan solusi konkret.
- section_5_assessment_rubric: minimal 3 kriteria rubrik 3 level (Mendekati Harapan, Memenuhi Ekspektasi, Melebihi Ekspektasi) yang spesifik mengukur tujuan pembelajaran dan pilar SFI.
${revisionInstruction ? `\nINSTRUKSI REVISI KHUSUS DARI PENDIDIK:\n${revisionInstruction}\n` : ''}
${existingStage1 ? `\nDRAF TAHAP 1 SEBELUMNYA (untuk diperbaiki sesuai instruksi):\n${JSON.stringify(existingStage1).slice(0, 12000)}\n` : ''}
${
  auditContext
    ? `HASIL EKSTRAKSI & REKONSTRUKSI AUDIT (GUNAKAN LANGSUNG TANPA MENGULANG ANALISIS DOKUMEN MENTAH):\n${JSON.stringify(auditContext).slice(0, 18000)}`
    : `MATERI MENTAH SUMBER & TAMBAHAN AUDIT SFI:\n${cleanRawText}`
}`;

      const ai = getGeminiClient(getRequestGeminiApiKey(req));
      const response = await generateContentWithRetry(ai, {
        promptText: prompt,
        systemInstruction: SYSTEM_INSTRUCTION_BASE,
        responseSchema: STAGE_1_SCHEMA,
        stageLabel: 'Stage 1',
      });

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'Model AI mengembalikan respons kosong pada Tahap 1.' });
      }
      const parsed = JSON.parse(rawJson);

      // Deterministically enforce official Intel SFI hex codes, icon keys & requested config
      parsed.schema_version = '2.0-SFI-COMPLETE';
      parsed.metadata = {
        ...parsed.metadata,
        age_group: ageGroup,
        topics: normalizedTopics,
        subject_area: subjectArea,
        specific_subjects: parsedSubjects.length > 0 ? parsedSubjects : parsed.metadata.specific_subjects,
        total_duration_minutes: duration,
        theme_styling: {
          primary_topic_hex: primaryTopicHex,
          age_badge_hex: ageBadgeHex,
          subject_badge_hex: subjectBadgeHex,
        },
      };
      if (auditContext?.pedagogical_reconstruction) {
        parsed.pedagogical_reconstruction = auditContext.pedagogical_reconstruction;
      }
      if (auditContext?.curriculum_alignment) {
        parsed.curriculum_alignment = auditContext.curriculum_alignment;
      }

      return res.json(parsed);
    } catch (err) {
      console.error('Stage 1 error:', err);
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Stage 2: Generate Teacher Deck Slides synchronized 100% with Stage 1
  app.post('/api/generate/stage-2', async (req, res) => {
    try {
      const { stage1, rawText = '', revisionInstruction, existingSlides } = req.body ?? {};
      if (!stage1 || !stage1.section_1_overview) {
        return res.status(400).json({ error: 'Data Tahap 1 diperlukan sebelum menjalankan Tahap 2.' });
      }
      const cleanRawText = String(rawText || '').trim().slice(0, MAX_SOURCE_TEXT_CHARS);

      const overviewSummary = stage1.section_1_overview
        .map((o: { phase: string; duration_minutes: number; slide_range: string; activity_highlights: string[] }) =>
          `- ${o.phase} (${o.duration_minutes} menit) -> ${o.slide_range}: ${o.activity_highlights.join(' | ')}`
        )
        .join('\n');

      const prompt = `TUGAS TAHAP 2 — GENERATE TEACHER DECK SLIDES (16:9 + SPEAKER NOTES) SINKRON 100% DENGAN TAHAP 1.

METADATA MODUL:
- Judul: ${stage1.metadata.title}
- Kelompok Usia: ${stage1.metadata.age_group}
- Topik SFI: ${JSON.stringify(stage1.metadata.topics)}
- Mata Pelajaran: ${stage1.metadata.specific_subjects.join(', ')} (${stage1.metadata.subject_area})
- Total Durasi: ${stage1.metadata.total_duration_minutes} menit
- Panduan Cabang Kegiatan:
  has_branching_options: ${stage1.section_3_activity_guide.has_branching_options}
  Opsi 1: ${stage1.section_3_activity_guide.option_1_label || 'Opsi 1 (Non-Tech)'}
  Opsi 2: ${stage1.section_3_activity_guide.option_2_label || 'Opsi 2 (Tech)'}

PETA FASE & RENTANG SLIDE WAJIB (HARUS COCOK 100%):
${overviewSummary}

ATURAN KETAT TAHAP 2:
1. Hasilkan array \`teacher_deck_slides\` lengkap dengan \`slide_number\` berurutan 1, 2, 3, ..., N persis mencakup seluruh nomor slide dari \`section_1_overview\` tanpa ada satu pun nomor slide yang terlewat!
2. Slide 1 WAJIB memiliki phase "Cover", layout_type "TITLE_COVER", branch_track "ALL".
3. Slide terakhir WAJIB memiliki phase "Closing", layout_type "SFI_PILLAR_CLOSING", branch_track "ALL".
4. Variasikan \`layout_type\` secara bermakna: TITLE_COVER, CONCEPT_BULLETS, SCENARIO_DISCUSSION, SECTION_DIVIDER, STEP_BY_STEP_TUTORIAL, CODE_WALKTHROUGH (sertakan formula_or_code_snippet nyata yang relevan!), CHALLENGE_PROMPT, SFI_PILLAR_CLOSING.
5. Jika has_branching_options=true, sertakan minimal 1 slide dengan branch_track "OPTION_1_NON_TECH" dan minimal 2 slide dengan branch_track "OPTION_2_TECH" pada fase Pengembangan.
6. Setiap slide WAJIB memiliki \`educator_script_actions\` (2–4 poin instruksi operasional siap ucap bagi pendidik), \`guiding_questions\` (1–2 pertanyaan pemantik), dan \`visual_placeholder_description\` (deskripsi visual/screenshot konkret yang membantu pendidik).
7. Sertakan \`sfi_callout_type\` ("Keterampilan" atau "Mindset") beserta \`sfi_callout_title\` berformat persis "[Pilar Topik SFI] | [Sub-skill]" (contoh: "Pemikiran Komputasional | Algoritma") dan \`sfi_callout_text\` pada minimal 4–5 slide kunci (slide lain boleh "NONE").
${revisionInstruction ? `\nINSTRUKSI REVISI KHUSUS DARI PENDIDIK:\n${revisionInstruction}\n` : ''}
${existingSlides ? `\nSLIDE SEBELUMNYA (untuk diperbaiki sesuai instruksi sambil menjaga nomor slide sinkron):\n${JSON.stringify(existingSlides).slice(0, 12000)}\n` : ''}
KONTEKS MATERI SUMBER:
${cleanRawText.slice(0, 18000) || '(Gunakan hasil Tahap 1.)'}`;

      const ai = getGeminiClient(getRequestGeminiApiKey(req));
      const response = await generateContentWithRetry(ai, {
        promptText: prompt,
        systemInstruction: SYSTEM_INSTRUCTION_BASE,
        responseSchema: STAGE_2_SCHEMA,
        stageLabel: 'Stage 2',
      });

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'Model AI mengembalikan respons kosong pada Tahap 2.' });
      }
      const parsed = JSON.parse(rawJson);

      // Sort & guarantee sequential slide numbering starting at 1
      if (Array.isArray(parsed.teacher_deck_slides)) {
        parsed.teacher_deck_slides.sort(
          (a: { slide_number: number }, b: { slide_number: number }) => a.slide_number - b.slide_number
        );
      }

      return res.json(parsed);
    } catch (err) {
      console.error('Stage 2 error:', err);
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Stage 3: Generate Adaptive Student Worksheet + Working Files Bundle
  app.post('/api/generate/stage-3', async (req, res) => {
    try {
      const { stage1, teacher_deck_slides = [], rawText = '', revisionInstruction } = req.body ?? {};
      if (!stage1 || !stage1.section_1_overview) {
        return res.status(400).json({ error: 'Data Tahap 1 diperlukan sebelum menjalankan Tahap 3.' });
      }
      const slidesList = Array.isArray(teacher_deck_slides) ? teacher_deck_slides : [];
      const cleanRawText = String(rawText || '').trim().slice(0, MAX_SOURCE_TEXT_CHARS);

      const ageGroup: string = stage1.metadata.age_group;
      let ageAdaptationRules = '';
      if (ageGroup === 'Usia 05–10') {
        ageAdaptationRules = `ADAPTASI USIA 05–10 (WAJIB):
- Gunakan bahasa ramah anak, hangat, dan instruksi berbasis cerita petualangan (mission_story yang imajinatif).
- Dominan gunakan task_type "DRAWING_SKETCH_BOX" (minimal 2 tugas) dan "GUIDED_QUESTIONS" singkat.
- SETIAP pertanyaan pada questions WAJIB memiliki "age_hint" yang ramah anak dan membimbing!`;
      } else if (ageGroup === 'Usia 10–14') {
        ageAdaptationRules = `ADAPTASI USIA 10–14 (WAJIB):
- Gunakan bahasa semi-formal berbasis investigasi ilmiah dan pemecahan masalah nyata.
- WAJIB menyertakan tugas bertipe "OBSERVATION_TABLE" (dengan table_columns 3–5 kolom dan table_row_count 4–6 baris kosong untuk mencatat eksperimen) DAN tugas bertipe "FLOWCHART_DIAGRAM" (merancang alur logika/algoritma), ditambah "GUIDED_QUESTIONS".`;
      } else {
        ageAdaptationRules = `ADAPTASI USIA 14–19 (WAJIB):
- Gunakan bahasa akademis, analitis, dan teknis tingkat SMA/SMK/Perguruan Tinggi awal.
- WAJIB menyertakan tugas bertipe "CODE_OR_PARAMETER_LAB" (eksperimen kode/parameter/threshold), analisis batas sistem (false positive, false negative, atau edge cases), serta pertanyaan mendalam di bagian reflection tentang etika teknologi, bias algoritma, dan privasi data.`;
      }

      const slideIndexMap =
        slidesList.length > 0
          ? slidesList
              .map(
                (s: { slide_number: number; phase: string; slide_title: string; branch_track: string }) =>
                  `Slide ${s.slide_number} [${s.phase} / ${s.branch_track}]: ${s.slide_title}`
              )
              .join('\n')
          : stage1.section_1_overview
              .map(
                (o: { phase: string; slide_range: string; activity_highlights: string[] }) =>
                  `${o.slide_range} [${o.phase}]: ${o.activity_highlights.join('; ')}`
              )
              .join('\n');

      const prompt = `TUGAS TAHAP 3 — GENERATE ADAPTIVE STUDENT WORKSHEET (LKPD A4) & WORKING FILES BUNDLE.

METADATA MODUL:
- Judul: ${stage1.metadata.title}
- Kelompok Usia: ${ageGroup}
- Topik SFI: ${JSON.stringify(stage1.metadata.topics)}
- Mata Pelajaran: ${stage1.metadata.specific_subjects.join(', ')}
- Perangkat Lunak / Alat: ${stage1.cover_summary.software_and_tools.join(', ')}

REFERENSI SLIDE / FASE RESMI:
${slideIndexMap}

${ageAdaptationRules}

ATURAN WORKING FILES BUNDLE (WAJIB):
Hasilkan 3 berkas nyata, lengkap, dan siap pakai (BUKAN placeholder atau komentar kosong!):
1. Minimal 1 berkas \`PYTHON_SCRIPT\` (kode Python lengkap dengan komentar Bahasa Indonesia yang bisa langsung dijalankan untuk demonstrasi/praktik materi ini) ATAU \`JUPYTER_NOTEBOOK_JSON\` (format JSON notebook .ipynb valid).
2. Minimal 1 berkas \`CSV_DATASET\` (data CSV realistis dengan header jelas dan minimal 8–12 baris data bermakna sesuai topik modul).
3. Minimal 1 berkas \`MARKDOWN_GUIDE\` (panduan praktik langkah demi langkah lengkap untuk pendidik/siswa).
${revisionInstruction ? `\nINSTRUKSI REVISI KHUSUS DARI PENDIDIK:\n${revisionInstruction}\n` : ''}
MATERI MENTAH SUMBER:
${cleanRawText.slice(0, 15000) || '(Gunakan hasil Tahap 1–2.)'}`;

      const ai = getGeminiClient(getRequestGeminiApiKey(req));
      const response = await generateContentWithRetry(ai, {
        promptText: prompt,
        systemInstruction: SYSTEM_INSTRUCTION_BASE,
        responseSchema: STAGE_3_SCHEMA,
        stageLabel: 'Stage 3',
      });

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'Model AI mengembalikan respons kosong pada Tahap 3.' });
      }
      const parsed = JSON.parse(rawJson);

      if (parsed.student_worksheet) {
        parsed.student_worksheet.age_adaptation_level = ageGroup;
      }

      return res.json(parsed);
    } catch (err) {
      console.error('Stage 3 error:', err);
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Guarantee /api/* routes always return JSON and never fall through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  app.use('/api', (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('API middleware error:', err);
    const errObj = err as { status?: number; type?: string; message?: string };
    if (errObj?.type === 'entity.too.large' || errObj?.status === 413) {
      return res.status(413).json({
        error: 'Ukuran data permintaan terlalu besar. Potong teks materi maksimal 25.000 karakter lalu coba lagi.',
      });
    }
    const status = typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600 ? errObj.status : 500;
    return res.status(status).json({
      error: errObj?.message || 'Terjadi kesalahan internal pada server API.',
    });
  });

  // Mount Vite middleware in development or static dist in production
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));
  if (isProd) {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Intel SFI Module Studio running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
