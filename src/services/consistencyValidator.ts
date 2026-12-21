import { INTERNAL_SFI_TOPICS, SFI_MINDSETS, SFI_SKILLSETS } from '../data/sfiKnowledgeBase';
import type {
  ArtifactReadinessStatus,
  CrossArtifactCheckResult,
  SfiModulePackageV2,
  SyncAuditReport,
  ValidationStatus,
} from '../types/sfi';

const STOPWORDS_ID_EN = new Set([
  'yang', 'dan', 'atau', 'untuk', 'dengan', 'pada', 'dari', 'dalam', 'akan', 'agar',
  'siswa', 'peserta', 'didik', 'guru', 'pendidik', 'mampu', 'dapat', 'secara', 'melalui',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'using', 'how', 'apa',
  'bagaimana', 'tentang', 'serta', 'oleh', 'lebih', 'sebagai', 'menjadi',
]);

function extractKeywords(texts: string[]): Set<string> {
  const tokens = new Set<string>();
  for (const text of texts) {
    const words = String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\u00c0-\u024f\s]/gi, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOPWORDS_ID_EN.has(w));
    for (const w of words) {
      tokens.add(w);
    }
  }
  return tokens;
}

function countKeywordOverlap(a: Set<string>, b: Set<string>): number {
  let count = 0;
  for (const token of a) {
    if (b.has(token)) count++;
  }
  return count;
}

function parseSlideBounds(rangeStr: string): { start: number; end: number } | null {
  const matches = String(rangeStr || '').match(/\d+/g);
  if (!matches || matches.length === 0) return null;
  const start = parseInt(matches[0], 10);
  const end = matches.length > 1 ? parseInt(matches[matches.length - 1], 10) : start;
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return { start: Math.min(start, end), end: Math.max(start, end) };
}

function resolveArtifactStatuses(pkg: SfiModulePackageV2): {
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

  return { educatorGuide, teacherDeck, studentWorksheet, workingFiles };
}

function isKnownMindsetCallout(calloutTitle: string): boolean {
  const normalized = calloutTitle.toLowerCase().trim();
  if (!normalized) return false;
  const rightSide = normalized.includes('|') ? normalized.split('|').slice(1).join('|').trim() : normalized;

  for (const m of SFI_MINDSETS) {
    const mName = m.name.toLowerCase();
    if (normalized.includes(mName) || mName.includes(rightSide)) {
      return true;
    }
    const keywords = mName
      .replace(/[()&,]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOPWORDS_ID_EN.has(w));
    if (keywords.some((kw) => rightSide.includes(kw))) {
      return true;
    }
  }
  return false;
}

function isKnownSkillsetCallout(calloutTitle: string): boolean {
  const normalized = calloutTitle.toLowerCase().trim();
  if (!normalized) return false;
  if (normalized.includes('intel® skills for innovation') || normalized.includes('intel skills for innovation')) {
    return true;
  }

  const parts = normalized.split('|').map((p) => p.trim()).filter(Boolean);
  const candidate = parts.length > 1 ? parts[1] : parts[0];

  for (const topic of INTERNAL_SFI_TOPICS) {
    const tName = topic.name.toLowerCase();
    if (candidate === tName || normalized === tName) return true;
    for (const sub of topic.knownSubSkills) {
      const sLower = sub.toLowerCase();
      if (candidate.includes(sLower) || sLower.includes(candidate)) return true;
      const subTokens = sLower.split(/\s+/).filter((w) => w.length >= 4 && !STOPWORDS_ID_EN.has(w));
      if (subTokens.some((tok) => candidate.includes(tok))) return true;
    }
  }

  for (const sk of SFI_SKILLSETS) {
    const sSub = sk.subSkill.toLowerCase();
    if (candidate.includes(sSub) || sSub.includes(candidate)) return true;
  }

  return false;
}

/**
 * Performs deterministic cross-artifact consistency and synchronization validation
 * across Educator Guide, Teacher Deck, Student Worksheet, and Knowledge Base.
 * Supports PARTIAL packages where secondary artifacts are NOT_GENERATED.
 */
export function validateModuleConsistency(pkg: SfiModulePackageV2): SyncAuditReport {
  const slideRangeIssues: string[] = [];
  const timeIssues: string[] = [];
  const schemaIssues: string[] = [];
  const consistencyIssues: string[] = [];
  const potentialMismatches: string[] = [];
  const crossArtifactChecks: CrossArtifactCheckResult[] = [];

  if (pkg.schema_version !== '2.0-SFI-COMPLETE') {
    schemaIssues.push('schema_version harus bernilai "2.0-SFI-COMPLETE".');
  }

  const statuses = resolveArtifactStatuses(pkg);
  const slides = Array.isArray(pkg.teacher_deck_slides) ? pkg.teacher_deck_slides : [];
  const slideNumbers = new Set(slides.map((s) => s.slide_number));
  const totalSlides = slides.length;
  const isPartial =
    statuses.teacherDeck === 'NOT_GENERATED' ||
    statuses.studentWorksheet === 'NOT_GENERATED' ||
    statuses.workingFiles === 'NOT_GENERATED';

  if (statuses.teacherDeck === 'READY' && totalSlides === 0) {
    slideRangeIssues.push('teacher_deck_slides kosong meskipun status Teacher Deck adalah READY.');
  }

  // Check 1: Learning objectives vs assessment rubric
  const objectives = pkg.cover_summary?.learning_objectives ?? [];
  const rubricItems = pkg.section_5_assessment_rubric ?? [];
  if (objectives.length === 0 || rubricItems.length === 0) {
    const msg = 'Tujuan pembelajaran atau rubrik penilaian kosong sehingga keterkaitan asesmen tidak dapat diverifikasi.';
    consistencyIssues.push(msg);
    crossArtifactChecks.push({
      id: 'objectives_vs_rubric',
      label: 'Learning Objectives vs Assessment Rubric',
      status: 'FAIL',
      detail: msg,
    });
  } else {
    const objKeywords = extractKeywords([
      ...objectives,
      ...(pkg.cover_summary?.learning_outcomes ?? []),
      ...(pkg.cover_summary?.key_concepts ?? []),
    ]);
    const rubricKeywords = extractKeywords(
      rubricItems.flatMap((r) => [r.skill_focus, r.learning_outcome, r.meets_expectations])
    );
    const overlap = countKeywordOverlap(objKeywords, rubricKeywords);
    if (overlap === 0) {
      const msg = 'Tidak ditemukan irisan kata kunci antara tujuan/hasil pembelajaran dengan kriteria rubrik penilaian.';
      consistencyIssues.push(msg);
      crossArtifactChecks.push({
        id: 'objectives_vs_rubric',
        label: 'Learning Objectives vs Assessment Rubric',
        status: 'FAIL',
        detail: msg,
      });
    } else {
      crossArtifactChecks.push({
        id: 'objectives_vs_rubric',
        label: 'Learning Objectives vs Assessment Rubric',
        status: 'PASS',
        detail: `Ditemukan ${overlap} kata kunci selaras antara tujuan/hasil pembelajaran dan rubrik penilaian.`,
      });
    }
  }

  // Check 2: Learning outcomes vs student worksheet tasks
  const tasks = pkg.student_worksheet?.tasks ?? [];
  if (statuses.studentWorksheet === 'NOT_GENERATED') {
    crossArtifactChecks.push({
      id: 'outcomes_vs_worksheet',
      label: 'Learning Outcomes vs Student Worksheet Tasks',
      status: 'SKIPPED_NOT_GENERATED',
      detail: 'Pemeriksaan dilewati karena Student Worksheet berstatus NOT_GENERATED.',
    });
  } else if (tasks.length === 0) {
    const msg = 'Student Worksheet berstatus READY tetapi daftar tugas (tasks) kosong.';
    consistencyIssues.push(msg);
    crossArtifactChecks.push({
      id: 'outcomes_vs_worksheet',
      label: 'Learning Outcomes vs Student Worksheet Tasks',
      status: 'FAIL',
      detail: msg,
    });
  } else {
    const outcomeKeywords = extractKeywords([
      ...(pkg.cover_summary?.learning_outcomes ?? []),
      ...(pkg.cover_summary?.learning_objectives ?? []),
      ...(pkg.cover_summary?.key_concepts ?? []),
    ]);
    const taskKeywords = extractKeywords([
      pkg.student_worksheet.mission_goal || '',
      ...tasks.flatMap((t) => [t.task_title, t.instructions]),
    ]);
    const overlap = countKeywordOverlap(outcomeKeywords, taskKeywords);
    if (overlap === 0) {
      const msg = 'Tidak ditemukan irisan kata kunci antara hasil pembelajaran (learning outcomes) dengan tugas LKPD.';
      consistencyIssues.push(msg);
      crossArtifactChecks.push({
        id: 'outcomes_vs_worksheet',
        label: 'Learning Outcomes vs Student Worksheet Tasks',
        status: 'FAIL',
        detail: msg,
      });
    } else {
      crossArtifactChecks.push({
        id: 'outcomes_vs_worksheet',
        label: 'Learning Outcomes vs Student Worksheet Tasks',
        status: 'PASS',
        detail: `Ditemukan ${overlap} kata kunci selaras antara hasil pembelajaran dan tugas LKPD.`,
      });
    }
  }

  // Check 3: Teacher Deck Sequence & Overview Slide References (flexible pedagogical phases, strict on invalid refs/structure)
  if (statuses.teacherDeck === 'NOT_GENERATED') {
    crossArtifactChecks.push({
      id: 'activity_vs_slides',
      label: 'Activity Sequence vs Teacher Deck Slides',
      status: 'SKIPPED_NOT_GENERATED',
      detail: 'Pemeriksaan dilewati karena Teacher Deck berstatus NOT_GENERATED.',
    });
  } else {
    // Structural check: duplicate or non-positive slide numbers
    const seenSlideNums = new Set<number>();
    let structuralErr: string | null = null;
    for (const s of slides) {
      if (!Number.isInteger(s.slide_number) || s.slide_number < 1) {
        structuralErr = `Nomor slide tidak valid: ${s.slide_number}.`;
        break;
      }
      if (seenSlideNums.has(s.slide_number)) {
        structuralErr = `Nomor slide duplikat ditemukan: Slide ${s.slide_number}.`;
        break;
      }
      seenSlideNums.add(s.slide_number);
    }

    // Check overview slide ranges reference existing slides & matching phases
    const presentPhases = new Set(slides.map((s) => s.phase));
    for (const ov of pkg.section_1_overview ?? []) {
      const bounds = parseSlideBounds(ov.slide_range);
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
      if (!presentPhases.has(ov.phase)) {
        potentialMismatches.push(
          `Fase "${ov.phase}" pada Ringkasan Pelajaran tidak memiliki slide berlabel fase tersebut di Teacher Deck.`
        );
      }
    }

    // Cover/Closing extreme structural inversion only (Cover appearing after Closing)
    const coverIdx = slides.findIndex((s) => s.phase === 'Cover');
    const closingIdx = slides.findIndex((s) => s.phase === 'Closing');
    if (coverIdx !== -1 && closingIdx !== -1 && coverIdx > closingIdx) {
      structuralErr = `Struktur slide terbalik: Cover (Slide ${slides[coverIdx].slide_number}) muncul setelah Closing (Slide ${slides[closingIdx].slide_number}).`;
    }

    if (structuralErr) {
      consistencyIssues.push(structuralErr);
      crossArtifactChecks.push({
        id: 'activity_vs_slides',
        label: 'Activity Sequence vs Teacher Deck Slides',
        status: 'FAIL',
        detail: structuralErr,
      });
    } else if (slideRangeIssues.length > 0) {
      crossArtifactChecks.push({
        id: 'activity_vs_slides',
        label: 'Activity Sequence vs Teacher Deck Slides',
        status: 'FAIL',
        detail: slideRangeIssues[0],
      });
    } else {
      crossArtifactChecks.push({
        id: 'activity_vs_slides',
        label: 'Activity Sequence vs Teacher Deck Slides',
        status: 'PASS',
        detail: `Struktur ${totalSlides} slide dan rentang slide Ringkasan Pelajaran konsisten (mendukung variasi urutan fase pedagogis).`,
      });
    }
  }

  // Check 4: Slide references vs worksheet linked_slide_range
  if (statuses.teacherDeck === 'NOT_GENERATED' || statuses.studentWorksheet === 'NOT_GENERATED') {
    crossArtifactChecks.push({
      id: 'slides_vs_worksheet_refs',
      label: 'Slide References vs Worksheet linked_slide_range',
      status: 'SKIPPED_NOT_GENERATED',
      detail: 'Pemeriksaan dilewati karena Teacher Deck atau Student Worksheet berstatus NOT_GENERATED.',
    });
  } else {
    let refFailCount = 0;
    for (const task of tasks) {
      const bounds = parseSlideBounds(task.linked_slide_range);
      if (!bounds) {
        slideRangeIssues.push(`Tugas #${task.task_number} memiliki linked_slide_range tidak valid: "${task.linked_slide_range}".`);
        refFailCount++;
      } else {
        for (let n = bounds.start; n <= bounds.end; n++) {
          if (!slideNumbers.has(n)) {
            slideRangeIssues.push(`Tugas #${task.task_number} merujuk Slide ${n} yang tidak ditemukan di Teacher Deck.`);
            refFailCount++;
            break;
          }
        }
      }
    }
    crossArtifactChecks.push({
      id: 'slides_vs_worksheet_refs',
      label: 'Slide References vs Worksheet linked_slide_range',
      status: refFailCount === 0 ? 'PASS' : 'FAIL',
      detail:
        refFailCount === 0
          ? `Seluruh ${tasks.length} tugas LKPD merujuk nomor slide yang valid di Teacher Deck.`
          : `Ditemukan ${refFailCount} referensi slide LKPD yang tidak cocok dengan Teacher Deck.`,
    });
  }

  // Check 5A: Internal SFI Topics Validation
  const validTopicNames = new Set<string>(INTERNAL_SFI_TOPICS.map((t) => t.name));
  const metadataTopics = pkg.metadata?.topics ?? [];
  const invalidMetaTopics = metadataTopics.filter((t) => !validTopicNames.has(t.topic_name));
  const invalidTopicCallouts: string[] = [];

  if (statuses.teacherDeck === 'READY') {
    for (const slide of slides) {
      if (slide.sfi_callout_type && slide.sfi_callout_type !== 'NONE' && slide.sfi_callout_title?.includes('|')) {
        const prefixTopic = slide.sfi_callout_title.split('|')[0]?.trim();
        if (prefixTopic && !validTopicNames.has(prefixTopic)) {
          invalidTopicCallouts.push(
            `Slide ${slide.slide_number}: topik callout "${prefixTopic}" tidak terdaftar di Internal SFI Topics.`
          );
        }
      }
    }
  }

  if (invalidMetaTopics.length > 0 || invalidTopicCallouts.length > 0) {
    const msg =
      invalidMetaTopics.length > 0
        ? `Topik metadata "${invalidMetaTopics[0].topic_name}" tidak sesuai dengan Internal SFI Topics.`
        : invalidTopicCallouts[0];
    consistencyIssues.push(msg);
    crossArtifactChecks.push({
      id: 'sfi_topics_kb',
      label: 'Internal SFI Topics vs Knowledge Base',
      status: 'FAIL',
      detail: msg,
    });
  } else {
    crossArtifactChecks.push({
      id: 'sfi_topics_kb',
      label: 'Internal SFI Topics vs Knowledge Base',
      status: 'PASS',
      detail: `${metadataTopics.length} pilar topik selaras dengan Internal SFI Topics.`,
    });
  }

  // Check 5B: SFI Mindsets Validation (independent of topic validity)
  if (statuses.teacherDeck === 'NOT_GENERATED') {
    crossArtifactChecks.push({
      id: 'sfi_mindsets_kb',
      label: 'SFI Mindsets vs Knowledge Base',
      status: 'SKIPPED_NOT_GENERATED',
      detail: 'Pemeriksaan callout Mindset dilewati karena Teacher Deck berstatus NOT_GENERATED.',
    });
  } else {
    const mindsetSlides = slides.filter((s) => s.sfi_callout_type === 'Mindset');
    const invalidMindsets = mindsetSlides
      .filter((s) => !isKnownMindsetCallout(s.sfi_callout_title || ''))
      .map((s) => `Slide ${s.slide_number}: Mindset "${s.sfi_callout_title || '(kosong)'}" tidak terdaftar di SFI Mindsets Knowledge Base.`);

    if (invalidMindsets.length > 0) {
      consistencyIssues.push(invalidMindsets[0]);
      crossArtifactChecks.push({
        id: 'sfi_mindsets_kb',
        label: 'SFI Mindsets vs Knowledge Base',
        status: 'FAIL',
        detail: invalidMindsets[0],
      });
    } else {
      crossArtifactChecks.push({
        id: 'sfi_mindsets_kb',
        label: 'SFI Mindsets vs Knowledge Base',
        status: 'PASS',
        detail: `${mindsetSlides.length} callout Mindset tervalidasi terhadap SFI Mindsets Knowledge Base.`,
      });
    }
  }

  // Check 5C: SFI Skillsets Validation (independent of topic validity)
  if (statuses.teacherDeck === 'NOT_GENERATED') {
    crossArtifactChecks.push({
      id: 'sfi_skillsets_kb',
      label: 'SFI Skillsets vs Knowledge Base',
      status: 'SKIPPED_NOT_GENERATED',
      detail: 'Pemeriksaan callout Skillset dilewati karena Teacher Deck berstatus NOT_GENERATED.',
    });
  } else {
    const skillsetSlides = slides.filter((s) => s.sfi_callout_type === 'Keterampilan');
    const invalidSkillsets = skillsetSlides
      .filter((s) => !isKnownSkillsetCallout(s.sfi_callout_title || ''))
      .map((s) => `Slide ${s.slide_number}: Skillset "${s.sfi_callout_title || '(kosong)'}" tidak terdaftar di SFI Skillsets Knowledge Base.`);

    if (invalidSkillsets.length > 0) {
      consistencyIssues.push(invalidSkillsets[0]);
      crossArtifactChecks.push({
        id: 'sfi_skillsets_kb',
        label: 'SFI Skillsets vs Knowledge Base',
        status: 'FAIL',
        detail: invalidSkillsets[0],
      });
    } else {
      crossArtifactChecks.push({
        id: 'sfi_skillsets_kb',
        label: 'SFI Skillsets vs Knowledge Base',
        status: 'PASS',
        detail: `${skillsetSlides.length} callout Skillset tervalidasi terhadap SFI Skillsets Knowledge Base.`,
      });
    }
  }

  // Check 6: Total duration vs phase allocation (20/70/10 is soft guideline -> POTENTIAL_MISMATCH, NOT INVALID)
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
    potentialMismatches.push(`POTENTIAL_MISMATCH: Proporsi Perkenalan (${introPct}%) berbeda dari referensi umum ~20%.`);
  }
  if (devPct < 55 || devPct > 82) {
    potentialMismatches.push(`POTENTIAL_MISMATCH: Proporsi Pengembangan (${devPct}%) berbeda dari referensi umum ~70%.`);
  }
  if (conclusionPct < 5 || conclusionPct > 22) {
    potentialMismatches.push(`POTENTIAL_MISMATCH: Proporsi Kesimpulan (${conclusionPct}%) berbeda dari referensi umum ~10%.`);
  }

  if (timeIssues.length > 0) {
    crossArtifactChecks.push({
      id: 'duration_vs_phases',
      label: 'Total Duration vs Phase Allocation',
      status: 'FAIL',
      detail: timeIssues[0],
    });
  } else if (potentialMismatches.some((m) => m.includes('Proporsi'))) {
    crossArtifactChecks.push({
      id: 'duration_vs_phases',
      label: 'Total Duration vs Phase Allocation',
      status: 'WARN',
      detail: `Total ${sum} menit sesuai target ${expected} menit, namun proporsi (${introPct}% / ${devPct}% / ${conclusionPct}%) berbeda dari referensi umum ~20/70/10%.`,
    });
  } else {
    crossArtifactChecks.push({
      id: 'duration_vs_phases',
      label: 'Total Duration vs Phase Allocation',
      status: 'PASS',
      detail: `Total ${sum} menit sesuai target ${expected} menit (${introPct}% / ${devPct}% / ${conclusionPct}%).`,
    });
  }

  const hasFailures =
    slideRangeIssues.length > 0 ||
    timeIssues.length > 0 ||
    schemaIssues.length > 0 ||
    consistencyIssues.length > 0;

  let validationStatus: ValidationStatus;
  if (hasFailures) {
    validationStatus = 'INVALID';
  } else if (isPartial) {
    validationStatus = 'PARTIAL';
  } else {
    validationStatus = 'VALID';
  }

  const partialNotice =
    validationStatus === 'PARTIAL'
      ? 'Paket valid secara struktural, namun pemeriksaan lintas artefak belum lengkap karena terdapat artefak berstatus NOT_GENERATED.'
      : undefined;

  return {
    isValid: !hasFailures,
    validationStatus,
    partialNotice,
    artifactStatuses: statuses,
    totalSlides,
    overviewDurationSum: sum,
    expectedDuration: expected,
    timeSplit: { introPct, devPct, conclusionPct },
    slideRangeIssues,
    timeIssues,
    schemaIssues,
    consistencyIssues,
    potentialMismatches,
    crossArtifactChecks,
  };
}
