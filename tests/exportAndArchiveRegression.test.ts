import { describe, expect, test } from 'bun:test';
import { SAMPLE_PLANT_FOOD_MODULE } from '../src/data/sampleModules';
import { buildCompleteZipBundleEntries } from '../src/services/exportZip';
import {
  exportStudentWorksheetToDocs,
  exportTeacherDeckToSlides,
} from '../src/services/googleWorkspace';
import { validateSfiPackageV2Schema } from '../src/services/sfiSchemaValidator';
import {
  createMinimalStudentWorksheetSkeleton,
  getArtifactReadiness,
  normalizeArchivedModule,
  normalizeSfiPackageV2,
  type SfiModulePackageV2,
} from '../src/types/sfi';

function cloneSample(): SfiModulePackageV2 {
  return JSON.parse(JSON.stringify(SAMPLE_PLANT_FOOD_MODULE)) as SfiModulePackageV2;
}

describe('Phase 6 — Export, Archive & Backward Compatibility Regression', () => {
  test('1. ZIP Export paket lengkap menyertakan JSON, Educator Guide, Deck, LKPD, dan Working Files', () => {
    const entries = buildCompleteZipBundleEntries(cloneSample());
    const paths = entries.map((e) => e.path);

    expect(paths).toContain('00_sfi_module_schema_v2.json');
    expect(paths).toContain('01_panduan_pendidik_a4.html');
    expect(paths).toContain('02_teacher_deck_16x9.html');
    expect(paths).toContain('03_student_worksheet_lkpd_a4.html');
    expect(paths.some((p) => p.startsWith('04_working_files/'))).toBe(true);
  });

  test('2. ZIP Export paket Stage 1 (NOT_GENERATED) mengecualikan Deck, LKPD, dan Working Files', () => {
    const stage1Only = normalizeSfiPackageV2({
      ...cloneSample(),
      teacher_deck_slides: [],
      student_worksheet: createMinimalStudentWorksheetSkeleton('Usia 10–14', 90),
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

    const entries = buildCompleteZipBundleEntries(stage1Only);
    const paths = entries.map((e) => e.path);

    expect(paths).toContain('00_sfi_module_schema_v2.json');
    expect(paths).toContain('01_panduan_pendidik_a4.html');
    expect(paths).not.toContain('02_teacher_deck_16x9.html');
    expect(paths).not.toContain('03_student_worksheet_lkpd_a4.html');
    expect(paths.some((p) => p.startsWith('04_working_files/'))).toBe(false);
  });

  test('3. Google Docs/Slides Export menolak artefak NOT_GENERATED sebelum request API', async () => {
    const stage1Only = normalizeSfiPackageV2({
      ...cloneSample(),
      teacher_deck_slides: [],
      student_worksheet: createMinimalStudentWorksheetSkeleton('Usia 10–14', 90),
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

    let deckErr = '';
    try {
      await exportTeacherDeckToSlides(stage1Only);
    } catch (e) {
      deckErr = e instanceof Error ? e.message : String(e);
    }
    expect(deckErr).toContain('NOT_GENERATED');

    let wsErr = '';
    try {
      await exportStudentWorksheetToDocs(stage1Only);
    } catch (e) {
      wsErr = e instanceof Error ? e.message : String(e);
    }
    expect(wsErr).toContain('NOT_GENERATED');
  });

  test('4. Arsip V2.0 lama tetap kompatibel saat dimuat, divalidasi, dan diekspor', () => {
    const legacyArchive = {
      id: 'legacy-v2-entry',
      savedAt: '2025-05-10T08:00:00.000Z',
      data: cloneSample(),
    };

    const normalized = normalizeArchivedModule(legacyArchive);
    expect(normalized).not.toBeNull();
    expect(validateSfiPackageV2Schema(normalized!.data).valid).toBe(true);
    expect(getArtifactReadiness(normalized!.data)).toEqual({
      educatorGuide: 'READY',
      teacherDeck: 'READY',
      studentWorksheet: 'READY',
      workingFiles: 'READY',
    });

    const entries = buildCompleteZipBundleEntries(normalized!.data);
    expect(entries.length).toBeGreaterThanOrEqual(5);
  });
});
