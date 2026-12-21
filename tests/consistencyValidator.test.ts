import { describe, expect, test } from 'bun:test';
import { SAMPLE_PLANT_FOOD_MODULE } from '../src/data/sampleModules';
import {
  computeSyncAudit,
  createMinimalStudentWorksheetSkeleton,
  normalizeArchivedModule,
  normalizeSfiPackageV2,
  type SfiModulePackageV2,
  type TopicName,
} from '../src/types/sfi';
import { validateSfiPackageV2Schema } from '../src/services/sfiSchemaValidator';

function cloneSample(): SfiModulePackageV2 {
  return JSON.parse(JSON.stringify(SAMPLE_PLANT_FOOD_MODULE)) as SfiModulePackageV2;
}

describe('Phase 4 — Deterministic Cross-Artifact Consistency & Partial Support', () => {
  test('1. Paket lengkap dan konsisten (SAMPLE_PLANT_FOOD_MODULE) berstatus VALID', () => {
    const pkg = cloneSample();
    const report = computeSyncAudit(pkg);
    expect(report.isValid).toBe(true);
    expect(report.validationStatus).toBe('VALID');
    expect(report.partialNotice).toBeUndefined();
    expect(report.crossArtifactChecks?.every((c) => c.status === 'PASS')).toBe(true);
  });

  test('2. Paket Stage 1 saja (artefak sekunder NOT_GENERATED) berstatus PARTIAL dan tetap lolos struktur', () => {
    const pkg = normalizeSfiPackageV2({
      ...cloneSample(),
      teacher_deck_slides: [],
      student_worksheet: createMinimalStudentWorksheetSkeleton('Usia 05–10', 120),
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
      },
    });

    const schemaRes = validateSfiPackageV2Schema(pkg);
    expect(schemaRes.valid).toBe(true);

    const report = computeSyncAudit(pkg);
    expect(report.isValid).toBe(true);
    expect(report.validationStatus).toBe('PARTIAL');
    expect(report.partialNotice).toContain('NOT_GENERATED');
    expect(report.crossArtifactChecks?.some((c) => c.status === 'SKIPPED_NOT_GENERATED')).toBe(true);
  });

  test('3. Paket dengan kesalahan struktur slide (nomor duplikat atau Cover setelah Closing) terdeteksi INVALID', () => {
    const pkg = cloneSample();
    pkg.teacher_deck_slides[2] = {
      ...pkg.teacher_deck_slides[2],
      slide_number: pkg.teacher_deck_slides[1].slide_number,
    };

    const report = computeSyncAudit(pkg);
    expect(report.isValid).toBe(false);
    expect(report.validationStatus).toBe('INVALID');
    const seqCheck = report.crossArtifactChecks?.find((c) => c.id === 'activity_vs_slides');
    expect(seqCheck?.status).toBe('FAIL');
  });

  test('4. Worksheet dengan referensi slide tidak valid terdeteksi INVALID', () => {
    const pkg = cloneSample();
    pkg.student_worksheet.tasks[0].linked_slide_range = 'Slide 99 - 105';

    const report = computeSyncAudit(pkg);
    expect(report.isValid).toBe(false);
    expect(report.validationStatus).toBe('INVALID');
    expect(report.slideRangeIssues.length).toBeGreaterThan(0);
    const refCheck = report.crossArtifactChecks?.find((c) => c.id === 'slides_vs_worksheet_refs');
    expect(refCheck?.status).toBe('FAIL');
  });

  test('5. Rubrik yang tidak terkait dengan tujuan pembelajaran terdeteksi INVALID', () => {
    const pkg = cloneSample();
    pkg.cover_summary.learning_objectives = ['Memahami sejarah kerajaan maritim Nusantara.'];
    pkg.cover_summary.learning_outcomes = ['Menjelaskan jalur perdagangan rempah kuno.'];
    pkg.cover_summary.key_concepts = ['Maritim', 'Rempah'];
    pkg.section_5_assessment_rubric = [
      {
        skill_focus: 'Kinerja Komputasi Kuantum',
        learning_outcome: 'Mengkalibrasi qubit superkonduktor pada suhu kriogenik',
        approaching_expectations: 'Belum dapat mengoperasikan kriostat',
        meets_expectations: 'Mengoperasikan kriostat dasar',
        exceeds_expectations: 'Mengoptimalkan gerbang kuantum',
      },
    ];

    const report = computeSyncAudit(pkg);
    expect(report.isValid).toBe(false);
    expect(report.validationStatus).toBe('INVALID');
    const rubricCheck = report.crossArtifactChecks?.find((c) => c.id === 'objectives_vs_rubric');
    expect(rubricCheck?.status).toBe('FAIL');
  });

  test('6. Topik metadata di luar Knowledge Base terdeteksi INVALID', () => {
    const pkg = cloneSample();
    pkg.metadata.topics[0].topic_name = 'Topik Fiktif Tidak Resmi' as TopicName;

    const report = computeSyncAudit(pkg);
    expect(report.isValid).toBe(false);
    expect(report.validationStatus).toBe('INVALID');
    const kbCheck = report.crossArtifactChecks?.find((c) => c.id === 'sfi_topics_kb');
    expect(kbCheck?.status).toBe('FAIL');
  });

  test('7. Durasi fase yang tidak sesuai total durasi terdeteksi INVALID', () => {
    const pkg = cloneSample();
    pkg.metadata.total_duration_minutes = 180; // overview sums to 120

    const report = computeSyncAudit(pkg);
    expect(report.isValid).toBe(false);
    expect(report.validationStatus).toBe('INVALID');
    expect(report.timeIssues.length).toBeGreaterThan(0);
    const durCheck = report.crossArtifactChecks?.find((c) => c.id === 'duration_vs_phases');
    expect(durCheck?.status).toBe('FAIL');
  });

  test('8. Arsip modul V2.0 lama (tanpa field baru) tetap dapat dimuat dan berstatus VALID', () => {
    const legacyRaw = {
      id: 'legacy-archive-2025',
      savedAt: '2025-06-01T10:00:00.000Z',
      data: cloneSample(), // no generation_scope, no pedagogical_reconstruction, no curriculum_alignment
    };

    const normalized = normalizeArchivedModule(legacyRaw);
    expect(normalized).not.toBeNull();
    expect(validateSfiPackageV2Schema(normalized!.data).valid).toBe(true);

    const report = computeSyncAudit(normalized!.data);
    expect(report.isValid).toBe(true);
    expect(report.validationStatus).toBe('VALID');
  });

  test('9. Distribusi durasi berbeda dari 20/70/10 tetapi total benar menghasilkan POTENTIAL_MISMATCH (bukan INVALID)', () => {
    const pkg = cloneSample();
    pkg.metadata.total_duration_minutes = 120;
    pkg.section_1_overview[0].duration_minutes = 45; // 38% (> 35%)
    pkg.section_1_overview[1].duration_minutes = 55; // 46% (< 55%)
    pkg.section_1_overview[2].duration_minutes = 20; // 17% (sum = 120)

    const report = computeSyncAudit(pkg);
    expect(report.isValid).toBe(true);
    expect(report.validationStatus).toBe('VALID');
    expect(report.timeIssues.length).toBe(0);
    expect(report.potentialMismatches?.some((m) => m.includes('POTENTIAL_MISMATCH'))).toBe(true);
    const durCheck = report.crossArtifactChecks?.find((c) => c.id === 'duration_vs_phases');
    expect(durCheck?.status).toBe('WARN');
  });

  test('10. Teacher Deck dengan variasi urutan fase & layout alternatif tetap VALID tanpa false positive', () => {
    const pkg = cloneSample();
    // Simulate iterative inquiry: Perkenalan -> Pengembangan -> Perkenalan (revisit) -> Pengembangan -> Kesimpulan
    pkg.teacher_deck_slides[4] = {
      ...pkg.teacher_deck_slides[4],
      phase: 'Perkenalan',
      layout_type: 'SCENARIO_DISCUSSION',
    };

    const report = computeSyncAudit(pkg);
    expect(report.isValid).toBe(true);
    expect(report.validationStatus).toBe('VALID');
    const seqCheck = report.crossArtifactChecks?.find((c) => c.id === 'activity_vs_slides');
    expect(seqCheck?.status).toBe('PASS');
  });

  test('11. Mindset dan Skillset valid dengan topik berbeda tetap lolos validasi Knowledge Base', () => {
    const pkg = cloneSample();
    pkg.metadata.topics = [
      { topic_name: 'Sains Data', sub_skill: 'Analisis & Visualisasi Data', icon_key: 'ICON_DS' },
    ];
    pkg.teacher_deck_slides[1] = {
      ...pkg.teacher_deck_slides[1],
      sfi_callout_type: 'Mindset',
      sfi_callout_title: 'Ketekunan (Perseverance)',
    };
    pkg.teacher_deck_slides[2] = {
      ...pkg.teacher_deck_slides[2],
      sfi_callout_type: 'Keterampilan',
      sfi_callout_title: 'Pemikiran Komputasional | Algoritma',
    };

    const report = computeSyncAudit(pkg);
    expect(report.isValid).toBe(true);
    expect(report.crossArtifactChecks?.find((c) => c.id === 'sfi_topics_kb')?.status).toBe('PASS');
    expect(report.crossArtifactChecks?.find((c) => c.id === 'sfi_mindsets_kb')?.status).toBe('PASS');
    expect(report.crossArtifactChecks?.find((c) => c.id === 'sfi_skillsets_kb')?.status).toBe('PASS');
  });

  test('12. Topik valid tetapi Mindset/Skillset tidak terdaftar di Knowledge Base terdeteksi INVALID', () => {
    const pkg = cloneSample();
    pkg.teacher_deck_slides[1] = {
      ...pkg.teacher_deck_slides[1],
      sfi_callout_type: 'Mindset',
      sfi_callout_title: 'Mindset Fiktif Tidak Terdaftar XYZ',
    };
    pkg.teacher_deck_slides[2] = {
      ...pkg.teacher_deck_slides[2],
      sfi_callout_type: 'Keterampilan',
      sfi_callout_title: 'Skillset Fiktif Tidak Terdaftar XYZ',
    };

    const report = computeSyncAudit(pkg);
    expect(report.isValid).toBe(false);
    expect(report.validationStatus).toBe('INVALID');
    expect(report.crossArtifactChecks?.find((c) => c.id === 'sfi_topics_kb')?.status).toBe('PASS');
    expect(report.crossArtifactChecks?.find((c) => c.id === 'sfi_mindsets_kb')?.status).toBe('FAIL');
    expect(report.crossArtifactChecks?.find((c) => c.id === 'sfi_skillsets_kb')?.status).toBe('FAIL');
  });
});
