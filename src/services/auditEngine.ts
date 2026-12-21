import {
  PEDAGOGICAL_RECONSTRUCTION_ELEMENTS,
  READINESS_SCORE_LABEL,
  type AuditConsistencyFinding,
  type AuditElementStatus,
  type PedagogicalReconstructionElement,
  type ReadinessScoreBreakdown,
  type ReadinessScoreCriterion,
  type SfiDocumentAuditResult,
  type SourceEvidenceProvenance,
  type SourceExtractionSummary,
  type StructuredAuditLayers,
} from '../types/sfi';

function sanitizeProvenanceList(list?: SourceEvidenceProvenance[]): SourceEvidenceProvenance[] | undefined {
  if (!Array.isArray(list) || list.length === 0) return undefined;
  const cleaned = list
    .map((p) => ({
      filename: typeof p.filename === 'string' && p.filename.trim() ? p.filename.trim() : undefined,
      page: p.page !== undefined && p.page !== null && String(p.page).trim() ? p.page : undefined,
      section: typeof p.section === 'string' && p.section.trim() ? p.section.trim() : undefined,
      quote: typeof p.quote === 'string' && p.quote.trim() ? p.quote.trim() : undefined,
    }))
    .filter((p) => Boolean(p.filename || p.page || p.section || p.quote));
  return cleaned.length > 0 ? cleaned : undefined;
}

function normalizeStatus(status: unknown): AuditElementStatus {
  if (
    status === 'DITEMUKAN_DI_SUMBER' ||
    status === 'DIREKONSTRUKSI_AGENT' ||
    status === 'PERLU_DILENGKAPI'
  ) {
    return status;
  }
  return 'PERLU_DILENGKAPI';
}

export interface ExplicitSourceFacts {
  explicitDurations: number[];
  explicitSubject?: string;
  explicitGrade?: string;
  explicitPhase?: string;
  explicitMeetings?: number;
}

/**
 * Deterministically extracts explicit factual metadata from raw source text
 * so AI hallucinations or default fallbacks never overwrite explicit source facts.
 */
export function extractExplicitSourceFacts(rawText?: string): ExplicitSourceFacts {
  const text = String(rawText || '');
  if (!text.trim()) {
    return { explicitDurations: [] };
  }

  const durationSet = new Set<number>();

  // Pattern 1: "Alokasi Waktu: 90 Menit", "Durasi: 90 menit", "Total Durasi: 120 mnt"
  const labeledDurRegex =
    /(?:alokasi\s*waktu|total\s*durasi|durasi\s*(?:total|pembelajaran|sesi)?|waktu\s*(?:pembelajaran|pelaksanaan)?)\s*[:=\-]\s*(\d{2,3})\s*(?:menit|mnt|minutes?|mins?)/gi;
  let match: RegExpExecArray | null;
  while ((match = labeledDurRegex.exec(text)) !== null) {
    const val = Number(match[1]);
    if (Number.isFinite(val) && val >= 15 && val <= 480) {
      durationSet.add(val);
    }
  }

  // Pattern 2: "2 x 45 menit" or "2 JP x 45 menit" or "2 JP (90 menit)"
  const jpProductRegex = /(\d{1,2})\s*(?:jp\s*)?[x×]\s*(\d{2,3})\s*(?:menit|mnt)/gi;
  while ((match = jpProductRegex.exec(text)) !== null) {
    const total = Number(match[1]) * Number(match[2]);
    if (Number.isFinite(total) && total >= 15 && total <= 480) {
      durationSet.add(total);
    }
  }
  const jpParenRegex = /\d{1,2}\s*jp\s*\(\s*(\d{2,3})\s*(?:menit|mnt)\s*\)/gi;
  while ((match = jpParenRegex.exec(text)) !== null) {
    const val = Number(match[1]);
    if (Number.isFinite(val) && val >= 15 && val <= 480) {
      durationSet.add(val);
    }
  }

  const subjectMatch = text.match(/(?:mata\s*pelajaran|mapel|subject)\s*[:=\-]\s*([^\n|;]+)/i);
  const gradeMatch = text.match(/(?:kelas|jenjang)\s*[:=\-]\s*([^\n|;]+)/i);
  const phaseMatch = text.match(/\bfase\s*[:=\-]?\s*([A-F])\b/i);
  const meetingsMatch = text.match(/(\d{1,2})\s*pertemuan/i);

  return {
    explicitDurations: Array.from(durationSet),
    explicitSubject: subjectMatch?.[1]?.trim() || undefined,
    explicitGrade: gradeMatch?.[1]?.trim() || undefined,
    explicitPhase: phaseMatch?.[1] ? `Fase ${phaseMatch[1].toUpperCase()}` : undefined,
    explicitMeetings: meetingsMatch?.[1] ? Number(meetingsMatch[1]) : undefined,
  };
}

export function normalizeSourceExtraction(raw?: Partial<SourceExtractionSummary>): SourceExtractionSummary {
  return {
    document_title: raw?.document_title?.trim() || undefined,
    subject: raw?.subject?.trim() || undefined,
    grade_level: raw?.grade_level?.trim() || undefined,
    learning_phase: raw?.learning_phase?.trim() || undefined,
    topic: raw?.topic?.trim() || undefined,
    explicit_objectives: Array.isArray(raw?.explicit_objectives)
      ? raw.explicit_objectives.map((s) => String(s).trim()).filter(Boolean)
      : [],
    student_activities: Array.isArray(raw?.student_activities)
      ? raw.student_activities.map((s) => String(s).trim()).filter(Boolean)
      : [],
    instructions: Array.isArray(raw?.instructions)
      ? raw.instructions.map((s) => String(s).trim()).filter(Boolean)
      : [],
    questions: Array.isArray(raw?.questions)
      ? raw.questions.map((s) => String(s).trim()).filter(Boolean)
      : [],
    tools_and_materials: Array.isArray(raw?.tools_and_materials)
      ? raw.tools_and_materials.map((s) => String(s).trim()).filter(Boolean)
      : [],
    expected_student_products: Array.isArray(raw?.expected_student_products)
      ? raw.expected_student_products.map((s) => String(s).trim()).filter(Boolean)
      : [],
    assessment_criteria: Array.isArray(raw?.assessment_criteria)
      ? raw.assessment_criteria.map((s) => String(s).trim()).filter(Boolean)
      : [],
    estimated_duration_minutes:
      typeof raw?.estimated_duration_minutes === 'number' &&
      Number.isFinite(raw.estimated_duration_minutes) &&
      raw.estimated_duration_minutes > 0
        ? Math.round(raw.estimated_duration_minutes)
        : undefined,
    evidence_locations: sanitizeProvenanceList(raw?.evidence_locations),
  };
}

export function normalizePedagogicalReconstruction(
  elements?: PedagogicalReconstructionElement[]
): PedagogicalReconstructionElement[] {
  const byKey = new Map<string, PedagogicalReconstructionElement>();
  if (Array.isArray(elements)) {
    for (const el of elements) {
      if (el && typeof el.element_key === 'string') {
        byKey.set(el.element_key, el);
      }
    }
  }

  return PEDAGOGICAL_RECONSTRUCTION_ELEMENTS.map((def) => {
    const existing = byKey.get(def.key);
    if (!existing) {
      return {
        element_key: def.key,
        element_label: def.label,
        status: 'PERLU_DILENGKAPI',
        missing_note: 'Belum ditemukan di dokumen sumber dan belum direkonstruksi.',
      };
    }

    const status = normalizeStatus(existing.status);
    const sourceEvidence = existing.source_evidence?.trim() || undefined;
    const reconstructedContent = existing.reconstructed_content?.trim() || undefined;
    const missingNote =
      existing.missing_note?.trim() ||
      (status === 'PERLU_DILENGKAPI'
        ? 'Informasi tidak tersedia secara eksplisit di dokumen sumber.'
        : undefined);

    return {
      element_key: def.key,
      element_label: existing.element_label?.trim() || def.label,
      status,
      source_evidence: sourceEvidence,
      provenance: sanitizeProvenanceList(existing.provenance),
      reconstructed_content: reconstructedContent,
      missing_note: missingNote,
    };
  });
}

/**
 * Refines contradiction detection into 3 distinct categories:
 * - CONTRADICTION: source facts genuinely contradict each other (never uses AI recommendations as source facts).
 * - POTENTIAL_MISMATCH: possible mismatch between source context and target config/recommendations requiring review.
 * - MISSING_INFORMATION: explicit information absent from the source document.
 */
export function classifyAuditFindings(
  audit: SfiDocumentAuditResult,
  extraction: SourceExtractionSummary,
  sourceFacts?: ExplicitSourceFacts,
  aiOriginalDuration?: number
): AuditConsistencyFinding[] {
  const findings: AuditConsistencyFinding[] = [];

  // 0. Source-to-source conflicting explicit durations in raw text
  if (sourceFacts && sourceFacts.explicitDurations.length >= 2) {
    findings.push({
      category: 'CONTRADICTION',
      message: `Dokumen sumber mencantumkan dua atau lebih durasi total yang bertentangan: ${sourceFacts.explicitDurations.join(' menit vs ')} menit.`,
      source_basis: 'Deteksi deterministik durasi eksplisit pada dokumen sumber.',
    });
  }

  // 0b. AI duration differed from explicit unambiguous source duration (source fact wins)
  if (
    sourceFacts &&
    sourceFacts.explicitDurations.length === 1 &&
    aiOriginalDuration !== undefined &&
    aiOriginalDuration !== sourceFacts.explicitDurations[0]
  ) {
    findings.push({
      category: 'POTENTIAL_MISMATCH',
      message: `AI mengestimasi ${aiOriginalDuration} menit, namun fakta sumber eksplisit mencantumkan ${sourceFacts.explicitDurations[0]} menit (fakta sumber diprioritaskan).`,
      source_basis: 'Perbandingan output AI dengan durasi eksplisit pada dokumen sumber.',
    });
  }

  // 1. Source-to-source duration contradiction
  if (
    extraction.estimated_duration_minutes &&
    audit.detected_duration_minutes &&
    Math.abs(extraction.estimated_duration_minutes - audit.detected_duration_minutes) > 30
  ) {
    findings.push({
      category: 'CONTRADICTION',
      message: `Durasi pada ekstraksi sumber (${extraction.estimated_duration_minutes} menit) bertentangan dengan durasi terdeteksi (${audit.detected_duration_minutes} menit).`,
      source_basis: 'Perbandingan data durasi eksplisit pada dokumen sumber.',
    });
  }

  // 2. Source-to-source grade_level vs learning_phase contradiction (Kurikulum Indonesia)
  const gradeStr = (extraction.grade_level || '').toLowerCase();
  const phaseStr = (extraction.learning_phase || '').toLowerCase();
  if (gradeStr && phaseStr) {
    const isSdGrade = /\b(sd|kelas\s*[1-6])\b/i.test(gradeStr);
    const isSmaPhase = /\bfase\s*[ef]\b/i.test(phaseStr);
    const isSmaGrade = /\b(sma|smk|ma|kelas\s*(10|11|12))\b/i.test(gradeStr);
    const isSdPhase = /\bfase\s*[abc]\b/i.test(phaseStr);
    if ((isSdGrade && isSmaPhase) || (isSmaGrade && isSdPhase)) {
      findings.push({
        category: 'CONTRADICTION',
        message: `Jenjang/kelas sumber ("${extraction.grade_level}") bertentangan dengan fase pembelajaran sumber ("${extraction.learning_phase}").`,
        source_basis: 'Perbandingan grade_level dan learning_phase pada dokumen sumber.',
      });
    }
  }

  // 3. Potential mismatch between source grade/phase and AI-recommended age group (never marked as CONTRADICTION)
  const gradeText = `${extraction.grade_level || ''} ${extraction.learning_phase || ''}`.toLowerCase();
  const ageGroup = audit.category_recommendations?.recommended_age_group;
  if (gradeText && ageGroup) {
    const isElementaryText = /\b(sd|kelas\s*[1-4]|fase\s*[ab])\b/i.test(gradeText);
    const isHighSchoolText = /\b(sma|smk|ma|kelas\s*(10|11|12)|fase\s*[ef])\b/i.test(gradeText);
    if (isElementaryText && ageGroup === 'Usia 14–19') {
      findings.push({
        category: 'POTENTIAL_MISMATCH',
        message: `Jenjang sumber ("${extraction.grade_level || extraction.learning_phase}") mengarah ke SD, sedangkan rekomendasi AI adalah ${ageGroup}. Perlu konfirmasi pendidik.`,
        source_basis: 'Perbandingan konteks jenjang sumber dengan rekomendasi kategori AI.',
      });
    } else if (isHighSchoolText && ageGroup === 'Usia 05–10') {
      findings.push({
        category: 'POTENTIAL_MISMATCH',
        message: `Jenjang sumber ("${extraction.grade_level || extraction.learning_phase}") mengarah ke SMA/SMK, sedangkan rekomendasi AI adalah ${ageGroup}. Perlu konfirmasi pendidik.`,
        source_basis: 'Perbandingan konteks jenjang sumber dengan rekomendasi kategori AI.',
      });
    }
  }

  // 4. Missing information checks (never treated as contradictions)
  if (!extraction.estimated_duration_minutes) {
    findings.push({
      category: 'MISSING_INFORMATION',
      message: 'Durasi pembelajaran eksplisit tidak ditemukan pada dokumen sumber.',
      source_basis: 'source_extraction.estimated_duration_minutes kosong.',
    });
  }
  if (extraction.explicit_objectives.length === 0) {
    findings.push({
      category: 'MISSING_INFORMATION',
      message: 'Tujuan pembelajaran eksplisit tidak ditemukan pada dokumen sumber.',
      source_basis: 'source_extraction.explicit_objectives kosong.',
    });
  }
  if (extraction.assessment_criteria.length === 0) {
    findings.push({
      category: 'MISSING_INFORMATION',
      message: 'Kriteria atau rubrik asesmen eksplisit tidak ditemukan pada dokumen sumber.',
      source_basis: 'source_extraction.assessment_criteria kosong.',
    });
  }

  return findings;
}

export function detectAuditContradictions(
  audit: SfiDocumentAuditResult,
  extraction: SourceExtractionSummary
): string[] {
  return classifyAuditFindings(audit, extraction)
    .filter((f) => f.category === 'CONTRADICTION')
    .map((f) => f.message);
}

/**
 * Computes a 100% deterministic Readiness Score ("Skor Kesiapan Dokumen untuk Rekonstruksi")
 * from structured extraction, 20-element reconstruction transparency, and contradiction checks.
 * Never represents learning quality; measures only document readiness for reconstruction.
 */
export function computeDeterministicReadinessScore(
  audit: SfiDocumentAuditResult,
  extraction: SourceExtractionSummary,
  reconstruction: PedagogicalReconstructionElement[],
  contradictions: string[]
): ReadinessScoreBreakdown {
  // 1. Identitas & Konteks Sumber (max 15)
  const hasTitle = Boolean(extraction.document_title || audit.detected_title?.trim());
  const hasSubjectOrTopic = Boolean(
    extraction.subject ||
      extraction.topic ||
      (audit.category_recommendations?.detected_specific_subjects?.length ?? 0) > 0
  );
  const conf = audit.input_source_analysis?.confidence_level;
  const confPoints = conf === 'Tinggi' ? 5 : conf === 'Sedang' ? 3 : 1;
  const identityPoints = (hasTitle ? 5 : 0) + (hasSubjectOrTopic ? 5 : 0) + confPoints;

  // 2. Kelengkapan Aktivitas & Instruksi Sumber (max 25)
  const actCount = extraction.student_activities.length;
  const actPoints = actCount >= 2 ? 10 : actCount === 1 ? 5 : 0;
  const instrPoints = extraction.instructions.length >= 1 ? 5 : 0;
  const taskOrProductPoints =
    extraction.questions.length >= 1 || extraction.expected_student_products.length >= 1 ? 5 : 0;
  const toolsPoints = extraction.tools_and_materials.length >= 1 ? 5 : 0;
  const activityPoints = actPoints + instrPoints + taskOrProductPoints + toolsPoints;

  // 3. Kejelasan Tujuan & Asesmen Eksplisit (max 20)
  const objPoints = extraction.explicit_objectives.length >= 1 ? 10 : 0;
  const assessPoints = extraction.assessment_criteria.length >= 1 ? 10 : 0;
  const objectiveAssessmentPoints = objPoints + assessPoints;

  // 4. Ketersediaan Durasi Eksplisit di Sumber (max 10)
  const hasExplicitDuration =
    typeof extraction.estimated_duration_minutes === 'number' &&
    extraction.estimated_duration_minutes >= 15 &&
    extraction.estimated_duration_minutes <= 360;
  const durationPoints = hasExplicitDuration ? 10 : 0;

  // 5. Transparansi 20 Elemen Rekonstruksi Pedagogis (max 20)
  let foundCount = 0;
  let reconstructedCount = 0;
  let missingCount = 0;
  for (const el of reconstruction) {
    if (el.status === 'DITEMUKAN_DI_SUMBER') foundCount++;
    else if (el.status === 'DIREKONSTRUKSI_AGENT') reconstructedCount++;
    else missingCount++;
  }
  const rawTransparency = foundCount * 1.0 + reconstructedCount * 0.6;
  const transparencyPoints = Math.min(20, Math.max(0, Math.round(rawTransparency)));

  // 6. Provenance Bukti & Konsistensi Internal (max 10)
  const hasProvenance =
    (extraction.evidence_locations?.length ?? 0) >= 1 ||
    reconstruction.some((r) => (r.provenance?.length ?? 0) >= 1);
  const provenancePoints = hasProvenance ? 5 : 0;
  const consistencyPoints = contradictions.length === 0 ? 5 : 0;
  const integrityPoints = provenancePoints + consistencyPoints;

  const criteria: ReadinessScoreCriterion[] = [
    {
      id: 'identity_context',
      label: 'Identitas & Konteks Dokumen Sumber',
      earned_points: identityPoints,
      max_points: 15,
      detail: `Judul (${hasTitle ? 'ada' : 'kosong'}), mapel/topik (${hasSubjectOrTopic ? 'ada' : 'kosong'}), keyakinan klasifikasi (${conf || 'Rendah'}).`,
    },
    {
      id: 'activities_instructions',
      label: 'Kelengkapan Aktivitas, Instruksi & Alat',
      earned_points: activityPoints,
      max_points: 25,
      detail: `${actCount} aktivitas, ${extraction.instructions.length} instruksi, ${extraction.questions.length} pertanyaan, ${extraction.tools_and_materials.length} alat/bahan.`,
    },
    {
      id: 'objectives_assessment',
      label: 'Kejelasan Tujuan & Kriteria Asesmen Eksplisit',
      earned_points: objectiveAssessmentPoints,
      max_points: 20,
      detail: `${extraction.explicit_objectives.length} tujuan eksplisit, ${extraction.assessment_criteria.length} kriteria asesmen eksplisit.`,
    },
    {
      id: 'explicit_duration',
      label: 'Ketersediaan Alokasi Waktu Eksplisit',
      earned_points: durationPoints,
      max_points: 10,
      detail: hasExplicitDuration
        ? `Durasi tertulis di sumber: ${extraction.estimated_duration_minutes} menit.`
        : 'Durasi eksplisit tidak tercantum di sumber (menggunakan estimasi default).',
    },
    {
      id: 'reconstruction_transparency',
      label: 'Keterisian 20 Elemen Rekonstruksi Pedagogis',
      earned_points: transparencyPoints,
      max_points: 20,
      detail: `${foundCount} ditemukan di sumber, ${reconstructedCount} direkonstruksi AI, ${missingCount} perlu dilengkapi.`,
    },
    {
      id: 'provenance_consistency',
      label: 'Provenance Bukti & Konsistensi Internal',
      earned_points: integrityPoints,
      max_points: 10,
      detail:
        contradictions.length === 0
          ? `Provenance ${hasProvenance ? 'tersedia' : 'belum tersedia'}; tidak ada kontradiksi terdeteksi.`
          : `Terdeteksi ${contradictions.length} indikasi ketidakselarasan pada dokumen sumber.`,
    },
  ];

  const totalScore = Math.min(
    100,
    Math.max(
      0,
      criteria.reduce((acc, c) => acc + c.earned_points, 0)
    )
  );

  return {
    label: READINESS_SCORE_LABEL,
    total_score: totalScore,
    criteria,
  };
}

export function buildStructuredAuditLayers(
  audit: SfiDocumentAuditResult,
  extraction: SourceExtractionSummary,
  reconstruction: PedagogicalReconstructionElement[],
  findings: AuditConsistencyFinding[]
): StructuredAuditLayers {
  const sourceEvidence: StructuredAuditLayers['source_evidence'] = [];
  const aiInterpretation: StructuredAuditLayers['ai_interpretation'] = [];
  const missingInformation: StructuredAuditLayers['missing_information'] = [];

  if (extraction.document_title) {
    sourceEvidence.push({
      label: 'Judul Dokumen Sumber',
      content: extraction.document_title,
      provenance: extraction.evidence_locations,
    });
  }
  if (extraction.student_activities.length > 0) {
    sourceEvidence.push({
      label: 'Aktivitas Siswa Eksplisit',
      content: extraction.student_activities.join(' | '),
      provenance: extraction.evidence_locations,
    });
  }
  if (extraction.explicit_objectives.length > 0) {
    sourceEvidence.push({
      label: 'Tujuan Eksplisit di Sumber',
      content: extraction.explicit_objectives.join(' | '),
    });
  }

  for (const el of reconstruction) {
    if (el.status === 'DITEMUKAN_DI_SUMBER') {
      sourceEvidence.push({
        label: el.element_label,
        content: el.source_evidence || el.reconstructed_content || '-',
        provenance: el.provenance,
      });
    } else if (el.status === 'DIREKONSTRUKSI_AGENT') {
      aiInterpretation.push({
        label: el.element_label,
        content: el.reconstructed_content || el.source_evidence || '-',
      });
    } else {
      missingInformation.push({
        label: el.element_label,
        reason: el.missing_note || 'Informasi tidak ditemukan di dokumen sumber.',
      });
    }
  }

  if (audit.input_source_analysis?.agent_strategy_summary) {
    aiInterpretation.unshift({
      label: 'Strategi Rekonstruksi Agent',
      content: audit.input_source_analysis.agent_strategy_summary,
    });
  }

  const recommendations: StructuredAuditLayers['recommendations'] = [
    ...(audit.sfi_gap_recommendations ?? []).map((g) => ({
      category: g.category,
      detail: `${g.missing_or_weak_info} → ${g.suggested_addition}`,
    })),
    ...(audit.category_recommendations?.recommended_topics ?? []).map((t) => ({
      category: `Pilar SFI (${t.relevance_level})`,
      detail: `${t.topic_name} | ${t.sub_skill}: ${t.reasoning}`,
    })),
  ];

  const hasCurriculum = Boolean(
    audit.curriculum_alignment?.cp_code ||
      audit.curriculum_alignment?.cp_description ||
      (audit.curriculum_alignment?.learning_objectives?.length ?? 0) > 0
  );

  return {
    source_evidence: sourceEvidence,
    ai_interpretation: aiInterpretation,
    missing_information: missingInformation,
    recommendations,
    curriculum_alignment_status: hasCurriculum ? 'TERSEDIA' : 'BELUM_TERSEDIA_OPSIONAL',
    contradiction_warnings: findings
      .filter((f) => f.category === 'CONTRADICTION')
      .map((f) => f.message),
    audit_findings: findings,
  };
}

/**
 * Post-processes any raw AI audit result deterministically in TypeScript:
 * 1. Extracts explicit source facts from rawText (when provided) and prioritizes them over AI guesses.
 * 2. Normalizes source extraction & 20-element pedagogical reconstruction.
 * 3. Classifies CONTRADICTION, POTENTIAL_MISMATCH, and MISSING_INFORMATION without extra AI calls.
 * 4. Overwrites readiness_score with deterministic score & full criteria breakdown.
 * 5. Separates Source Evidence, AI Interpretation, Missing Information, and Recommendations.
 */
export function finalizeAuditResultDeterministic(
  rawAudit: SfiDocumentAuditResult,
  rawText?: string
): SfiDocumentAuditResult {
  const sourceFacts = rawText ? extractExplicitSourceFacts(rawText) : undefined;
  const aiOriginalDuration = Number.isFinite(Number(rawAudit.detected_duration_minutes))
    ? Math.round(Number(rawAudit.detected_duration_minutes))
    : undefined;

  const extraction = normalizeSourceExtraction(rawAudit.source_extraction);

  // Source-first fidelity: explicit source facts override missing/guessed AI fields
  let resolvedDuration = rawAudit.detected_duration_minutes;
  if (sourceFacts) {
    if (sourceFacts.explicitDurations.length >= 1) {
      resolvedDuration = sourceFacts.explicitDurations[0];
      extraction.estimated_duration_minutes = sourceFacts.explicitDurations[0];
    }
    if (sourceFacts.explicitSubject && !extraction.subject) {
      extraction.subject = sourceFacts.explicitSubject;
    }
    if (sourceFacts.explicitGrade && !extraction.grade_level) {
      extraction.grade_level = sourceFacts.explicitGrade;
    }
    if (sourceFacts.explicitPhase && !extraction.learning_phase) {
      extraction.learning_phase = sourceFacts.explicitPhase;
    }
  }

  const auditWithSourceFidelity: SfiDocumentAuditResult = {
    ...rawAudit,
    detected_duration_minutes: resolvedDuration,
  };

  const reconstruction = normalizePedagogicalReconstruction(rawAudit.pedagogical_reconstruction);
  const findings = classifyAuditFindings(
    auditWithSourceFidelity,
    extraction,
    sourceFacts,
    aiOriginalDuration
  );
  const contradictions = findings
    .filter((f) => f.category === 'CONTRADICTION')
    .map((f) => f.message);
  const breakdown = computeDeterministicReadinessScore(
    auditWithSourceFidelity,
    extraction,
    reconstruction,
    contradictions
  );
  const layers = buildStructuredAuditLayers(
    auditWithSourceFidelity,
    extraction,
    reconstruction,
    findings
  );

  return {
    ...auditWithSourceFidelity,
    readiness_score: breakdown.total_score,
    readiness_score_label: READINESS_SCORE_LABEL,
    readiness_breakdown: breakdown,
    source_extraction: extraction,
    pedagogical_reconstruction: reconstruction,
    structured_audit_layers: layers,
  };
}
