import { describe, expect, test } from 'bun:test';
import { finalizeAuditResultDeterministic } from '../src/services/auditEngine';
import {
  PEDAGOGICAL_RECONSTRUCTION_ELEMENTS,
  READINESS_SCORE_LABEL,
  type SfiDocumentAuditResult,
} from '../src/types/sfi';

function makeBaseAudit(overrides: Partial<SfiDocumentAuditResult> = {}): SfiDocumentAuditResult {
  return {
    input_source_analysis: {
      detected_source_type: 'WORKSHEET_SISWA_LKPD',
      confidence_level: 'Tinggi',
      agent_strategy_summary: 'Rekonstruksi aktivitas siswa di LKPD menjadi skenario fasilitasi guru.',
    },
    readiness_score: 99, // arbitrary AI score — must be overwritten deterministically
    detected_title: 'LKPD Eksperimen Sensor Cahaya',
    detected_duration_minutes: 90,
    category_recommendations: {
      recommended_age_group: 'Usia 10–14',
      age_reasoning: 'Sesuai untuk jenjang SMP.',
      recommended_topics: [
        {
          topic_name: 'Pemikiran Komputasional',
          sub_skill: 'Algoritma',
          relevance_level: 'UTAMA (Primary Theme)',
          reasoning: 'Terdapat langkah-langkah logika pengukuran.',
        },
      ],
      recommended_subject_area: 'Sains, Teknologi, Rekayasa, Matematika (STEM)',
      subject_area_reasoning: 'Materi IPA dan logika pengukuran.',
      detected_specific_subjects: ['IPA', 'Informatika'],
    },
    content_structure_audit: [],
    sfi_gap_recommendations: [
      {
        category: 'Troubleshooting & Keamanan',
        missing_or_weak_info: 'Belum ada daftar kendala alat di kelas.',
        suggested_addition: 'Tambahkan panduan kalibrasi sensor sebelum eksperimen.',
      },
    ],
    ...overrides,
  };
}

describe('Phase 3 — Deterministic Audit Engine & Transparency', () => {
  test('1. LKPD dengan informasi lengkap mendapat skor tinggi dan provenance terjaga', () => {
    const fullAudit = makeBaseAudit({
      source_extraction: {
        document_title: 'LKPD Eksperimen Sensor Cahaya',
        subject: 'IPA',
        grade_level: 'Kelas 7 SMP',
        learning_phase: 'Fase D',
        topic: 'Pengukuran Intensitas Cahaya',
        explicit_objectives: ['Siswa mampu mengukur intensitas cahaya pada jarak berbeda.'],
        student_activities: [
          'Mengukur intensitas cahaya dengan jarak 10cm, 20cm, 30cm',
          'Mencatat hasil ke tabel observasi dan membuat grafik',
        ],
        instructions: ['Siapkan senter dan sensor', 'Catat 3 kali percobaan'],
        questions: ['Bagaimana hubungan jarak dengan intensitas cahaya?'],
        tools_and_materials: ['Senter', 'Aplikasi Lux Meter', 'Penggaris'],
        expected_student_products: ['Tabel observasi & kesimpulan tertulis'],
        assessment_criteria: ['Ketepatan pengukuran', 'Kejelasan analisis grafik'],
        estimated_duration_minutes: 90,
        evidence_locations: [
          {
            filename: 'lkpd_cahaya.pdf',
            page: 1,
            section: 'Kegiatan 1',
            quote: 'Ukurlah intensitas cahaya pada jarak 10cm, 20cm, dan 30cm.',
          },
        ],
      },
      pedagogical_reconstruction: PEDAGOGICAL_RECONSTRUCTION_ELEMENTS.map((el, idx) => ({
        element_key: el.key,
        element_label: el.label,
        status: idx < 12 ? 'DITEMUKAN_DI_SUMBER' : 'DIREKONSTRUKSI_AGENT',
        source_evidence: idx < 12 ? 'Tertulis di LKPD' : undefined,
        provenance: idx === 0 ? [{ filename: 'lkpd_cahaya.pdf', page: 1, section: 'Header' }] : undefined,
        reconstructed_content: idx >= 12 ? 'Direkonstruksi untuk fasilitasi guru.' : undefined,
      })),
    });

    const result = finalizeAuditResultDeterministic(fullAudit);
    expect(result.readiness_score_label).toBe(READINESS_SCORE_LABEL);
    expect(result.readiness_score).toBeGreaterThanOrEqual(85);
    expect(result.readiness_score).not.toBe(99);
    expect(result.pedagogical_reconstruction?.length).toBe(20);
    expect(result.structured_audit_layers?.source_evidence.length).toBeGreaterThan(0);
    expect(result.structured_audit_layers?.ai_interpretation.length).toBeGreaterThan(0);
    expect(result.structured_audit_layers?.contradiction_warnings.length).toBe(0);
    expect(result.source_extraction?.evidence_locations?.[0]?.filename).toBe('lkpd_cahaya.pdf');
  });

  test('2. LKPD dengan informasi sebagian memisahkan temuan, rekonstruksi, dan kekurangan', () => {
    const partialAudit = makeBaseAudit({
      source_extraction: {
        document_title: 'LKPD Klasifikasi Sampah',
        subject: 'IPAS',
        explicit_objectives: [],
        student_activities: ['Mengamati jenis sampah di halaman sekolah'],
        instructions: ['Kelompokkan sampah organik dan anorganik'],
        questions: ['Mengapa sampah harus dipilah?'],
        tools_and_materials: ['Sarung tangan', 'Kertas catatan'],
        expected_student_products: [],
        assessment_criteria: [],
        estimated_duration_minutes: 70,
      },
      pedagogical_reconstruction: [
        {
          element_key: 'student_activity_descriptions',
          element_label: '13. Deskripsi Aktivitas Siswa',
          status: 'DITEMUKAN_DI_SUMBER',
          source_evidence: 'Mengamati dan mengelompokkan sampah.',
        },
        {
          element_key: 'teacher_facilitation_instructions',
          element_label: '12. Instruksi Fasilitasi Guru',
          status: 'DIREKONSTRUKSI_AGENT',
          reconstructed_content: 'Guru membagi kelompok kecil dan mengarahkan observasi lapangan.',
        },
        {
          element_key: 'assessment_rubric',
          element_label: '16. Rubrik Penilaian',
          status: 'PERLU_DILENGKAPI',
          missing_note: 'Tidak ada rubrik pada LKPD.',
        },
      ],
    });

    const result = finalizeAuditResultDeterministic(partialAudit);
    expect(result.pedagogical_reconstruction?.length).toBe(20);
    expect(result.structured_audit_layers?.source_evidence.some((x) => x.label.includes('Aktivitas'))).toBe(true);
    expect(result.structured_audit_layers?.ai_interpretation.some((x) => x.label.includes('Fasilitasi'))).toBe(true);
    expect(result.structured_audit_layers?.missing_information.length).toBeGreaterThanOrEqual(17);
    expect(result.readiness_score).toBeGreaterThan(30);
    expect(result.readiness_score).toBeLessThan(70);
  });

  test('3. LKPD yang hanya berisi aktivitas dan pertanyaan mendapat skor menengah-rendah dan menandai kekurangan', () => {
    const activitiesOnly = makeBaseAudit({
      input_source_analysis: {
        detected_source_type: 'WORKSHEET_SISWA_LKPD',
        confidence_level: 'Sedang',
        agent_strategy_summary: 'Hanya aktivitas dan pertanyaan siswa tersedia.',
      },
      detected_title: '',
      category_recommendations: {
        recommended_age_group: 'Usia 10–14',
        age_reasoning: 'Perkiraan.',
        recommended_topics: [],
        recommended_subject_area: 'Sains, Teknologi, Rekayasa, Matematika (STEM)',
        subject_area_reasoning: 'Umum.',
        detected_specific_subjects: [],
      },
      source_extraction: {
        explicit_objectives: [],
        student_activities: ['Uji coba rangkaian seri', 'Uji coba rangkaian paralel'],
        instructions: [],
        questions: ['Lampu mana yang lebih terang?'],
        tools_and_materials: [],
        expected_student_products: [],
        assessment_criteria: [],
      },
      pedagogical_reconstruction: [],
    });

    const result = finalizeAuditResultDeterministic(activitiesOnly);
    expect(result.readiness_score).toBeLessThan(40);
    expect(result.structured_audit_layers?.missing_information.length).toBe(20);
  });

  test('4. Dokumen tanpa tujuan pembelajaran eksplisit mendapat 0 poin pada kriteria tujuan eksplisit', () => {
    const noObjectives = makeBaseAudit({
      source_extraction: {
        document_title: 'Lembar Kerja Robotika Dasar',
        subject: 'Informatika',
        explicit_objectives: [],
        student_activities: ['Merakit sensor ultrasonik'],
        instructions: ['Hubungkan kabel ke pin D2'],
        questions: [],
        tools_and_materials: ['Mikrokontroler', 'Sensor Ultrasonik'],
        expected_student_products: [],
        assessment_criteria: ['Sensor membaca jarak dengan benar'],
        estimated_duration_minutes: 90,
      },
    });

    const result = finalizeAuditResultDeterministic(noObjectives);
    const objCriterion = result.readiness_breakdown?.criteria.find((c) => c.id === 'objectives_assessment');
    expect(objCriterion?.earned_points).toBe(10); // 0 untuk tujuan + 10 untuk asesmen
    expect(objCriterion?.detail).toContain('0 tujuan eksplisit');
  });

  test('5. Dokumen yang tidak mencantumkan durasi mendapat 0 poin pada kriteria durasi eksplisit', () => {
    const noDuration = makeBaseAudit({
      detected_duration_minutes: 120, // default AI fallback
      source_extraction: {
        document_title: 'LKPD Tanpa Durasi',
        subject: 'Matematika',
        explicit_objectives: ['Memahami pola bilangan'],
        student_activities: ['Melengkapi barisan angka'],
        instructions: ['Kerjakan nomor 1-5'],
        questions: ['Apa pola pada baris ke-3?'],
        tools_and_materials: ['Kertas', 'Pensil'],
        expected_student_products: ['Jawaban tertulis'],
        assessment_criteria: [],
        estimated_duration_minutes: undefined,
      },
    });

    const result = finalizeAuditResultDeterministic(noDuration);
    const durCriterion = result.readiness_breakdown?.criteria.find((c) => c.id === 'explicit_duration');
    expect(durCriterion?.earned_points).toBe(0);
    expect(durCriterion?.detail).toContain('Durasi eksplisit tidak tercantum');
  });

  test('6. Dokumen dengan informasi saling bertentangan memisahkan CONTRADICTION dan POTENTIAL_MISMATCH', () => {
    const contradictory = makeBaseAudit({
      detected_duration_minutes: 180,
      category_recommendations: {
        recommended_age_group: 'Usia 05–10',
        age_reasoning: 'Rekomendasi AI yang perlu diverifikasi.',
        recommended_topics: [],
        recommended_subject_area: 'Sains, Teknologi, Rekayasa, Matematika (STEM)',
        subject_area_reasoning: 'STEM.',
        detected_specific_subjects: ['Informatika'],
      },
      source_extraction: {
        document_title: 'Praktikum Machine Learning',
        subject: 'Informatika',
        grade_level: 'Kelas 11 SMA',
        learning_phase: 'Fase A', // kontradiksi sumber-ke-sumber: SMA vs Fase A
        explicit_objectives: ['Melatih model klasifikasi'],
        student_activities: ['Menjalankan notebook Python'],
        instructions: ['Jalankan sel training'],
        questions: ['Berapa akurasinya?'],
        tools_and_materials: ['Jupyter Notebook', 'scikit-learn'],
        expected_student_products: ['Laporan evaluasi'],
        assessment_criteria: ['Akurasi > 80%'],
        estimated_duration_minutes: 60, // kontradiksi sumber (60) vs detected (180)
      },
    });

    const result = finalizeAuditResultDeterministic(contradictory);
    const findings = result.structured_audit_layers?.audit_findings ?? [];
    const contradictions = findings.filter((f) => f.category === 'CONTRADICTION');
    const mismatches = findings.filter((f) => f.category === 'POTENTIAL_MISMATCH');
    expect(contradictions.length).toBeGreaterThanOrEqual(2);
    expect(mismatches.length).toBeGreaterThanOrEqual(1);
    const integrityCriterion = result.readiness_breakdown?.criteria.find(
      (c) => c.id === 'provenance_consistency'
    );
    expect(integrityCriterion?.earned_points).toBe(0);
  });

  test('7. Determinisme penuh: input identik selalu menghasilkan skor dan breakdown identik', () => {
    const input = makeBaseAudit({
      readiness_score: 12,
      source_extraction: {
        document_title: 'Uji Determinisme',
        subject: 'IPA',
        explicit_objectives: ['Tujuan 1'],
        student_activities: ['Aktivitas 1'],
        instructions: ['Instruksi 1'],
        questions: ['Pertanyaan 1'],
        tools_and_materials: ['Alat 1'],
        expected_student_products: [],
        assessment_criteria: [],
        estimated_duration_minutes: 90,
      },
    });

    const run1 = finalizeAuditResultDeterministic(input);
    const run2 = finalizeAuditResultDeterministic({ ...input, readiness_score: 95 });
    expect(run1.readiness_score).toBe(run2.readiness_score);
    expect(run1.readiness_breakdown).toEqual(run2.readiness_breakdown);
  });

  test('8. Source Fidelity: durasi sumber 90 menit mengalahkan estimasi AI 120 menit dan mencatat POTENTIAL_MISMATCH', () => {
    const rawRpp = 'Judul: Klasifikasi Sampah\nMata Pelajaran: Informatika\nKelas: 7\nAlokasi Waktu: 90 Menit\nTujuan: Memilah sampah.';
    const aiGuessed120 = makeBaseAudit({
      detected_duration_minutes: 120,
      source_extraction: {
        explicit_objectives: ['Memilah sampah'],
        student_activities: ['Membuat aturan IF-THEN'],
        instructions: ['Diskusi'],
        questions: ['Apa kriteria sampah B3?'],
        tools_and_materials: ['Kartu'],
        expected_student_products: ['Flowchart'],
        assessment_criteria: ['Ketepatan'],
        estimated_duration_minutes: 120,
      },
    });

    const result = finalizeAuditResultDeterministic(aiGuessed120, rawRpp);
    expect(result.detected_duration_minutes).toBe(90);
    expect(result.source_extraction?.estimated_duration_minutes).toBe(90);
    const findings = result.structured_audit_layers?.audit_findings ?? [];
    expect(findings.some((f) => f.category === 'POTENTIAL_MISMATCH' && f.message.includes('90 menit'))).toBe(true);
  });

  test('9. Source Fidelity: durasi sumber 120 menit konsisten tanpa mismatch durasi', () => {
    const rawRpp = 'Durasi: 120 menit\nMata Pelajaran: IPAS';
    const ai120 = makeBaseAudit({ detected_duration_minutes: 120 });
    const result = finalizeAuditResultDeterministic(ai120, rawRpp);
    expect(result.detected_duration_minutes).toBe(120);
    expect(result.source_extraction?.estimated_duration_minutes).toBe(120);
    const durMismatch = (result.structured_audit_layers?.audit_findings ?? []).filter(
      (f) => f.category === 'POTENTIAL_MISMATCH' && f.message.includes('mengestimasi')
    );
    expect(durMismatch.length).toBe(0);
  });

  test('10. Source Fidelity: durasi tidak tersedia di sumber menghasilkan explicit_duration = 0 dan MISSING_INFORMATION', () => {
    const rawText = 'Mata Pelajaran: IPA\nAktivitas: Mengamati daun.';
    const aiDefault120 = makeBaseAudit({
      detected_duration_minutes: 120,
      source_extraction: {
        explicit_objectives: [],
        student_activities: ['Mengamati daun'],
        instructions: [],
        questions: [],
        tools_and_materials: [],
        expected_student_products: [],
        assessment_criteria: [],
      },
    });
    const result = finalizeAuditResultDeterministic(aiDefault120, rawText);
    const durCrit = result.readiness_breakdown?.criteria.find((c) => c.id === 'explicit_duration');
    expect(durCrit?.earned_points).toBe(0);
    const missing = (result.structured_audit_layers?.audit_findings ?? []).some(
      (f) => f.category === 'MISSING_INFORMATION' && f.message.includes('Durasi')
    );
    expect(missing).toBe(true);
  });

  test('11. Source Fidelity: dua durasi eksplisit bertentangan di sumber memicu CONTRADICTION', () => {
    const conflictingRaw = 'Alokasi Waktu: 90 Menit\nCatatan Modul: Total Durasi: 120 Menit';
    const result = finalizeAuditResultDeterministic(makeBaseAudit(), conflictingRaw);
    const findings = result.structured_audit_layers?.audit_findings ?? [];
    expect(findings.some((f) => f.category === 'CONTRADICTION' && f.message.includes('90'))).toBe(true);
  });
});
