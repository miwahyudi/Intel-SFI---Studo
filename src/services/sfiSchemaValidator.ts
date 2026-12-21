import type { SfiModulePackageV2 } from '../types/sfi';

export const SFI_V2_COMPLETE_JSON_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Intel SFI Module Package Schema V2.0',
  type: 'object',
  required: [
    'schema_version',
    'metadata',
    'cover_summary',
    'section_1_overview',
    'section_2_preparation',
    'section_3_activity_guide',
    'section_4_troubleshooting',
    'section_5_assessment_rubric',
    'teacher_deck_slides',
    'student_worksheet',
    'working_files_bundle',
  ],
  properties: {
    schema_version: { type: 'string', enum: ['2.0-SFI-COMPLETE'] },
    metadata: {
      type: 'object',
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
        title: { type: 'string' },
        age_group: { type: 'string', enum: ['Usia 05–10', 'Usia 10–14', 'Usia 14–19'] },
        topics: {
          type: 'array',
          items: {
            type: 'object',
            required: ['topic_name', 'sub_skill', 'icon_key'],
            properties: {
              topic_name: {
                type: 'string',
                enum: [
                  'Pemikiran Komputasional',
                  'Sains Data',
                  'Perancangan Desain',
                  'AI & Pembelajaran Mesin',
                  'Pemrograman dan Coding',
                  'Simulasi & Pemodelan',
                ],
              },
              sub_skill: { type: 'string' },
              icon_key: {
                type: 'string',
                enum: ['ICON_CT', 'ICON_DS', 'ICON_DT', 'ICON_AI', 'ICON_CODE', 'ICON_SIM'],
              },
            },
          },
        },
        subject_area: {
          type: 'string',
          enum: ['Sains, Teknologi, Rekayasa, Matematika (STEM)', 'Manusia', 'Seni Bahasa'],
        },
        specific_subjects: { type: 'array', items: { type: 'string' } },
        total_duration_minutes: { type: 'integer' },
        theme_styling: {
          type: 'object',
          required: ['primary_topic_hex', 'age_badge_hex', 'subject_badge_hex'],
          properties: {
            primary_topic_hex: { type: 'string' },
            age_badge_hex: { type: 'string' },
            subject_badge_hex: { type: 'string' },
          },
        },
      },
    },
    cover_summary: {
      type: 'object',
      required: [
        'summary',
        'key_concepts',
        'software_and_tools',
        'learning_objectives',
        'learning_outcomes',
        'real_world_applications',
      ],
      properties: {
        summary: { type: 'string' },
        key_concepts: { type: 'array', items: { type: 'string' } },
        software_and_tools: { type: 'array', items: { type: 'string' } },
        learning_objectives: { type: 'array', items: { type: 'string' } },
        learning_outcomes: { type: 'array', items: { type: 'string' } },
        real_world_applications: { type: 'string' },
      },
    },
    section_1_overview: {
      type: 'array',
      items: {
        type: 'object',
        required: ['phase', 'duration_minutes', 'slide_range', 'activity_highlights', 'innovation_skills'],
        properties: {
          phase: { type: 'string', enum: ['Perkenalan', 'Pengembangan', 'Kesimpulan'] },
          duration_minutes: { type: 'integer' },
          slide_range: { type: 'string' },
          activity_highlights: { type: 'array', items: { type: 'string' } },
          innovation_skills: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    section_2_preparation: {
      type: 'object',
      required: ['logistics_items', 'installation_steps'],
      properties: {
        logistics_items: { type: 'array', items: { type: 'string' } },
        installation_steps: { type: 'array', items: { type: 'string' } },
        additional_notes: { type: 'string' },
      },
    },
    section_3_activity_guide: {
      type: 'object',
      required: ['introduction_summary', 'development_summary', 'has_branching_options', 'conclusion_summary'],
      properties: {
        introduction_summary: { type: 'string' },
        development_summary: { type: 'string' },
        has_branching_options: { type: 'boolean' },
        option_1_label: { type: 'string' },
        option_2_label: { type: 'string' },
        conclusion_summary: { type: 'string' },
      },
    },
    section_4_troubleshooting: {
      type: 'array',
      items: {
        type: 'object',
        required: ['item_number', 'problem', 'possible_cause', 'resolution'],
        properties: {
          item_number: { type: 'integer' },
          problem: { type: 'string' },
          possible_cause: { type: 'string' },
          resolution: { type: 'string' },
        },
      },
    },
    section_5_assessment_rubric: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'skill_focus',
          'learning_outcome',
          'approaching_expectations',
          'meets_expectations',
          'exceeds_expectations',
        ],
        properties: {
          skill_focus: { type: 'string' },
          learning_outcome: { type: 'string' },
          approaching_expectations: { type: 'string' },
          meets_expectations: { type: 'string' },
          exceeds_expectations: { type: 'string' },
        },
      },
    },
    teacher_deck_slides: {
      type: 'array',
      items: {
        type: 'object',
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
          slide_number: { type: 'integer' },
          phase: { type: 'string', enum: ['Cover', 'Perkenalan', 'Pengembangan', 'Kesimpulan', 'Closing'] },
          branch_track: { type: 'string', enum: ['ALL', 'OPTION_1_NON_TECH', 'OPTION_2_TECH'] },
          layout_type: {
            type: 'string',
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
          slide_title: { type: 'string' },
          bullet_points: { type: 'array', items: { type: 'string' } },
          formula_or_code_snippet: { type: 'string' },
          visual_placeholder_description: { type: 'string' },
          on_screen_question: { type: 'string' },
          educator_script_actions: { type: 'array', items: { type: 'string' } },
          guiding_questions: { type: 'array', items: { type: 'string' } },
          sfi_callout_type: { type: 'string', enum: ['NONE', 'Keterampilan', 'Mindset'] },
          sfi_callout_title: { type: 'string' },
          sfi_callout_text: { type: 'string' },
        },
      },
    },
    student_worksheet: {
      type: 'object',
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
        age_adaptation_level: { type: 'string', enum: ['Usia 05–10', 'Usia 10–14', 'Usia 14–19'] },
        estimated_minutes: { type: 'integer' },
        mission_story: { type: 'string' },
        mission_goal: { type: 'string' },
        tasks: {
          type: 'array',
          items: {
            type: 'object',
            required: ['task_number', 'task_title', 'linked_slide_range', 'task_type', 'instructions'],
            properties: {
              task_number: { type: 'integer' },
              task_title: { type: 'string' },
              linked_slide_range: { type: 'string' },
              task_type: {
                type: 'string',
                enum: [
                  'OBSERVATION_TABLE',
                  'DRAWING_SKETCH_BOX',
                  'GUIDED_QUESTIONS',
                  'CODE_OR_PARAMETER_LAB',
                  'FLOWCHART_DIAGRAM',
                ],
              },
              instructions: { type: 'string' },
              table_columns: { type: 'array', items: { type: 'string' } },
              table_row_count: { type: 'integer' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['prompt', 'answer_lines'],
                  properties: {
                    prompt: { type: 'string' },
                    age_hint: { type: 'string' },
                    answer_lines: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
        challenge_lab: {
          type: 'object',
          required: ['problem_statement', 'constraints', 'design_prompts'],
          properties: {
            problem_statement: { type: 'string' },
            constraints: { type: 'array', items: { type: 'string' } },
            design_prompts: { type: 'array', items: { type: 'string' } },
          },
        },
        reflection: {
          type: 'object',
          required: ['reflection_questions', 'skill_checklist'],
          properties: {
            reflection_questions: { type: 'array', items: { type: 'string' } },
            skill_checklist: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    },
    working_files_bundle: {
      type: 'array',
      items: {
        type: 'object',
        required: ['filename', 'file_type', 'description', 'content'],
        properties: {
          filename: { type: 'string' },
          file_type: {
            type: 'string',
            enum: ['PYTHON_SCRIPT', 'JUPYTER_NOTEBOOK_JSON', 'CSV_DATASET', 'MARKDOWN_GUIDE'],
          },
          description: { type: 'string' },
          content: { type: 'string' },
        },
      },
    },
    pedagogical_reconstruction: {
      type: 'array',
      items: {
        type: 'object',
        required: ['element_key', 'element_label', 'status'],
        properties: {
          element_key: { type: 'string' },
          element_label: { type: 'string' },
          status: {
            type: 'string',
            enum: ['DITEMUKAN_DI_SUMBER', 'DIREKONSTRUKSI_AGENT', 'PERLU_DILENGKAPI'],
          },
          source_evidence: { type: 'string' },
          provenance: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                filename: { type: 'string' },
                page: {},
                section: { type: 'string' },
                quote: { type: 'string' },
              },
            },
          },
          reconstructed_content: { type: 'string' },
          missing_note: { type: 'string' },
        },
      },
    },
    curriculum_alignment: {
      type: 'object',
      properties: {
        curriculum_name: { type: 'string' },
        curriculum_version: { type: 'string' },
        cp_code: { type: 'string' },
        cp_element: { type: 'string' },
        cp_description: { type: 'string' },
        phase: { type: 'string' },
        grade: { type: 'string' },
        learning_objectives: { type: 'array', items: { type: 'string' } },
        learning_indicators: { type: 'array', items: { type: 'string' } },
        assessment_evidence: { type: 'array', items: { type: 'string' } },
      },
    },
    generation_scope: {
      type: 'object',
      properties: {
        educator_guide_ready: { type: 'boolean' },
        teacher_deck_ready: { type: 'boolean' },
        student_worksheet_ready: { type: 'boolean' },
        working_files_ready: { type: 'boolean' },
        educator_guide_status: { type: 'string', enum: ['READY', 'NOT_GENERATED'] },
        teacher_deck_status: { type: 'string', enum: ['READY', 'NOT_GENERATED'] },
        student_worksheet_status: { type: 'string', enum: ['READY', 'NOT_GENERATED'] },
        working_files_status: { type: 'string', enum: ['READY', 'NOT_GENERATED'] },
        source_type: {
          type: 'string',
          enum: [
            'RANCANGAN_PEMBELAJARAN_GURU',
            'WORKSHEET_SISWA_LKPD',
            'BAHAN_AJAR_ARTIKEL',
            'IDE_ATAU_TOPIK_MENTAH',
          ],
        },
      },
    },
  },
} as const;

type SchemaNode = {
  type?: string;
  enum?: readonly unknown[];
  required?: readonly string[];
  properties?: Record<string, SchemaNode>;
  items?: SchemaNode;
};

function validateNode(value: unknown, schema: SchemaNode, path: string, errors: string[]): void {
  if (errors.length >= 12) return;

  if (schema.type === 'object') {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      errors.push(`${path}: harus berupa objek (object).`);
      return;
    }
    const obj = value as Record<string, unknown>;
    if (schema.required) {
      for (const reqKey of schema.required) {
        if (!(reqKey in obj) || obj[reqKey] === undefined || obj[reqKey] === null) {
          errors.push(`${path}.${reqKey}: properti wajib tidak ditemukan.`);
        }
      }
    }
    if (schema.properties) {
      for (const [key, propSchema] of Object.entries(schema.properties)) {
        if (key in obj && obj[key] !== undefined && obj[key] !== null) {
          validateNode(obj[key], propSchema, `${path}.${key}`, errors);
        }
      }
    }
    return;
  }

  if (schema.type === 'array') {
    if (!Array.isArray(value)) {
      errors.push(`${path}: harus berupa array.`);
      return;
    }
    if (schema.items) {
      value.forEach((item, idx) => validateNode(item, schema.items!, `${path}[${idx}]`, errors));
    }
    return;
  }

  if (schema.type === 'string') {
    if (typeof value !== 'string') {
      errors.push(`${path}: harus berupa string.`);
      return;
    }
  } else if (schema.type === 'integer') {
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      errors.push(`${path}: harus berupa bilangan bulat (integer).`);
      return;
    }
  } else if (schema.type === 'boolean') {
    if (typeof value !== 'boolean') {
      errors.push(`${path}: harus berupa boolean.`);
      return;
    }
  }

  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${path}: nilai "${String(value)}" tidak valid (harus salah satu dari: ${schema.enum.join(', ')}).`);
  }
}

export interface SchemaValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateSfiPackageV2Schema(data: unknown): SchemaValidationResult {
  const errors: string[] = [];
  validateNode(data, SFI_V2_COMPLETE_JSON_SCHEMA as unknown as SchemaNode, '$', errors);
  return {
    valid: errors.length === 0,
    errors,
  };
}

export function assertValidSfiPackageV2(data: unknown): SfiModulePackageV2 {
  const result = validateSfiPackageV2Schema(data);
  if (!result.valid) {
    throw new Error(`Validasi JSON Schema V2.0 gagal: ${result.errors.slice(0, 3).join(' | ')}`);
  }
  return data as SfiModulePackageV2;
}
