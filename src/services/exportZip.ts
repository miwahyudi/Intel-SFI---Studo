import JSZip from 'jszip';
import { getArtifactReadiness, getTopicMeta, type SfiModulePackageV2 } from '../types/sfi';

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildStandaloneEducatorHtml(pkg: SfiModulePackageV2): string {
  const { metadata, cover_summary, section_1_overview, section_2_preparation, section_3_activity_guide, section_4_troubleshooting, section_5_assessment_rubric, teacher_deck_slides } = pkg;
  const topSegments = [
    `<div style="background:${escapeHtml(metadata.theme_styling.age_badge_hex)};color:#fff;padding:8px 14px;font-weight:600;font-size:10pt;">${escapeHtml(metadata.age_group)}</div>`,
    ...metadata.topics.map((t) => {
      const hex = getTopicMeta(t.topic_name).hex;
      return `<div style="background:${hex};color:#fff;padding:8px 14px;font-weight:500;font-size:10pt;flex:1;text-align:center;">${escapeHtml(t.topic_name)} | ${escapeHtml(t.sub_skill)}</div>`;
    }),
  ].join('');

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Panduan Pendidik - ${escapeHtml(metadata.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;600;700&display=swap" rel="stylesheet" />
<style>
  @page { size: A4 portrait; margin: 12mm; }
  body { font-family: 'Plus Jakarta Sans', sans-serif; color: #1e293b; margin: 0; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  h1 { font-size: 34pt; font-weight: 300; color: #0068B5; margin: 16px 0 8px; }
  h2 { font-size: 18pt; font-weight: 400; color: #0068B5; background: #ECEEEF; padding: 10px 14px; margin: 22px 0 12px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  th { background: #0068B5; color: #fff; font-size: 10pt; font-weight: 700; text-align: left; padding: 8px 10px; }
  td { font-size: 9.5pt; line-height: 1.45; padding: 8px 10px; border-bottom: 1px solid #00A3E0; vertical-align: top; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  .bar { display: flex; width: 100%; }
  .banner { background: #00A3E0; color: #fff; padding: 14px 18px; display: flex; justify-content: space-between; border-bottom: 4px solid #0068B5; }
  .footer { margin-top: 24px; border-top: 2px solid #00A3E0; padding-top: 8px; display: flex; justify-content: space-between; font-size: 8pt; color: #475569; }
</style>
</head>
<body>
  <div class="bar">${topSegments}</div>
  <div class="banner">
    <div><strong>${escapeHtml(metadata.specific_subjects.join(', '))}</strong> · ${metadata.total_duration_minutes} menit</div>
    <div><strong>Panduan Pendidik</strong></div>
  </div>
  <h1>${escapeHtml(metadata.title)}</h1>
  <p style="background:#F1F2F4;padding:12px 16px;border-bottom:4px solid #00A3E0;color:#0068B5;font-size:10pt;"><strong>Ringkasan:</strong> ${escapeHtml(cover_summary.summary)}</p>
  <p style="font-size:9.5pt;"><strong>Key Concepts:</strong> ${escapeHtml(cover_summary.key_concepts.join(', '))} | <strong>Software:</strong> ${escapeHtml(cover_summary.software_and_tools.join(', '))}</p>
  <h2>Tujuan Instruksional</h2>
  <ol style="font-size:9.5pt;line-height:1.5;">${cover_summary.learning_objectives.map((o) => `<li>${escapeHtml(o)}</li>`).join('')}</ol>
  <h2>Hasil Pembelajaran</h2>
  <ul style="font-size:9.5pt;line-height:1.5;">${cover_summary.learning_outcomes.map((o) => `<li>${escapeHtml(o)}</li>`).join('')}</ul>
  <p style="font-size:9.5pt;"><strong>Aplikasi Dunia Nyata:</strong> ${escapeHtml(cover_summary.real_world_applications)}</p>

  <h2>1. Ringkasan Pelajaran</h2>
  <table>
    <thead><tr><th>Fase &amp; Slide</th><th>Aktivitas</th><th>Keterampilan Inovasi</th></tr></thead>
    <tbody>
      ${section_1_overview.map((ov) => `<tr><td><strong>${escapeHtml(ov.phase === 'Perkenalan' ? 'Pendahuluan' : ov.phase)}</strong><br/>(${ov.duration_minutes} menit)<br/>${escapeHtml(ov.slide_range)}</td><td>${ov.activity_highlights.map((a) => `<div>• ${escapeHtml(a)}</div>`).join('')}</td><td>${escapeHtml(ov.innovation_skills.join(', '))}</td></tr>`).join('')}
    </tbody>
  </table>

  <h2>2. Persiapan Sesi</h2>
  <p style="font-size:9.5pt;"><strong>Logistik</strong></p>
  <ul style="font-size:9.5pt;">${section_2_preparation.logistics_items.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
  <p style="font-size:9.5pt;"><strong>Instalasi</strong></p>
  <ol style="font-size:9.5pt;">${section_2_preparation.installation_steps.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ol>

  <h2>3. Panduan Kegiatan</h2>
  <p style="font-size:9.5pt;"><strong>Pendahuluan:</strong> ${escapeHtml(section_3_activity_guide.introduction_summary)}</p>
  <p style="font-size:9.5pt;"><strong>Pengembangan:</strong> ${escapeHtml(section_3_activity_guide.development_summary)}</p>
  <p style="font-size:9.5pt;"><strong>Kesimpulan:</strong> ${escapeHtml(section_3_activity_guide.conclusion_summary)}</p>
  <table>
    <thead><tr><th style="width:14%">Slide</th><th style="width:36%">Judul &amp; Konten</th><th style="width:50%">Skrip &amp; Aksi Pendidik</th></tr></thead>
    <tbody>
      ${teacher_deck_slides.map((s) => {
        const primaryTopic = metadata.topics[0];
        const calloutPrefix = s.sfi_callout_type === 'Mindset' ? 'Pola pikir' : 'Keahlian';
        const rawTitle = (s.sfi_callout_title || '').trim();
        const calloutSuffix = rawTitle.includes('|')
          ? rawTitle
          : primaryTopic
          ? `${primaryTopic.topic_name} | ${rawTitle || primaryTopic.sub_skill}`
          : rawTitle;
        const calloutHtml =
          s.sfi_callout_type && s.sfi_callout_type !== 'NONE'
            ? `<div style="margin-top:6px;padding:6px 8px;border:1px solid #00A3E0;font-size:8.5pt;"><strong style="color:#0068B5;">${escapeHtml(calloutPrefix)}: ${escapeHtml(calloutSuffix)}</strong><br/>${escapeHtml(s.sfi_callout_text || '')}</div>`
            : '';
        return `<tr><td><strong>Slide ${s.slide_number}</strong><br/>${escapeHtml(s.phase === 'Perkenalan' ? 'Pendahuluan' : s.phase)}</td><td><strong>${escapeHtml(s.slide_title)}</strong><br/>${s.bullet_points.map((b) => `• ${escapeHtml(b)}`).join('<br/>')}</td><td>${s.educator_script_actions.map((a) => `• ${escapeHtml(a)}`).join('<br/>')}${calloutHtml}</td></tr>`;
      }).join('')}
    </tbody>
  </table>

  <h2>4. Tips Pemecahan Masalah</h2>
  <p style="font-size:10.5pt;color:#0068B5;"><strong>Kesalahan &amp; Masalah Umum</strong></p>
  <table>
    <thead><tr><th>#</th><th>Masalah</th><th>Kemungkinan Penyebab</th><th>Solusi</th></tr></thead>
    <tbody>
      ${section_4_troubleshooting.map((t) => `<tr><td>${t.item_number}</td><td>${escapeHtml(t.problem)}</td><td>${escapeHtml(t.possible_cause)}</td><td>${escapeHtml(t.resolution)}</td></tr>`).join('')}
    </tbody>
  </table>

  <h2>5. Rubrik Penilaian</h2>
  <table>
    <thead><tr><th style="background:#00A3E0;">Fokus</th><th style="background:#0077C8;">Hasil Pembelajaran</th><th style="background:#005A9E;">Mendekati Harapan</th><th style="background:#00427A;">Memenuhi Ekspektasi</th><th style="background:#002B54;">Melebihi Ekspektasi</th></tr></thead>
    <tbody>
      ${section_5_assessment_rubric.map((r) => `<tr><td><strong>${escapeHtml(r.skill_focus)}</strong></td><td>${escapeHtml(r.learning_outcome)}</td><td>${escapeHtml(r.approaching_expectations)}</td><td>${escapeHtml(r.meets_expectations)}</td><td>${escapeHtml(r.exceeds_expectations)}</td></tr>`).join('')}
    </tbody>
  </table>

  <div class="footer">
    <strong style="color:#0068B5;font-size:11pt;">intel.</strong>
    <span>Panduan Pendidik · ${escapeHtml(metadata.title)}</span>
    <span>© Intel Corporation</span>
  </div>
</body>
</html>`;
}

function buildStandaloneWorksheetHtml(pkg: SfiModulePackageV2): string {
  const { metadata, student_worksheet } = pkg;
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>LKPD - ${escapeHtml(metadata.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;600;700&display=swap" rel="stylesheet" />
<style>
  @page { size: A4 portrait; margin: 12mm; }
  body { font-family: 'Plus Jakarta Sans', sans-serif; color: #1e293b; margin: 0; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  h1 { font-size: 22pt; color: #0068B5; margin: 12px 0 4px; }
  .box { border: 1px solid #cbd5e1; padding: 12px; margin: 12px 0; break-inside: avoid; }
  .sketch { height: 150px; border: 1.5px dashed #00A3E0; margin-top: 8px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { background: #0068B5; color: #fff; font-size: 9.5pt; padding: 6px; text-align: left; }
  td { border: 1px solid #cbd5e1; height: 28px; padding: 6px; }
  .line { border-bottom: 1px dotted #64748b; height: 22px; margin-top: 4px; }
</style>
</head>
<body>
  <div style="background:${escapeHtml(metadata.theme_styling.age_badge_hex)};color:#fff;padding:10px 14px;display:flex;justify-content:space-between;font-size:10pt;">
    <strong>Lembar Kerja Peserta Didik (LKPD) · ${escapeHtml(student_worksheet.age_adaptation_level)}</strong>
    <span>Estimasi: ${student_worksheet.estimated_minutes} menit</span>
  </div>
  <h1>${escapeHtml(metadata.title)}</h1>
  <div class="box" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:9.5pt;">
    <div>Nama: ____________________________________</div>
    <div>Kelas / Kelompok: ________________________</div>
    <div>Tanggal: _________________________________</div>
    <div>Mata Pelajaran: ${escapeHtml(metadata.specific_subjects.join(', '))}</div>
  </div>
  <div class="box" style="background:#F8FAFC;border-color:#00A3E0;">
    <strong style="color:#0068B5;">Misi Belajar:</strong>
    <p style="font-size:9.5pt;line-height:1.5;">${escapeHtml(student_worksheet.mission_story)}</p>
    <p style="font-size:9.5pt;"><strong>Tujuan Misi:</strong> ${escapeHtml(student_worksheet.mission_goal)}</p>
  </div>
  ${student_worksheet.tasks
    .map(
      (task) => `<div class="box">
      <div style="display:flex;justify-content:space-between;">
        <strong style="color:#0068B5;">Tugas ${task.task_number}: ${escapeHtml(task.task_title)}</strong>
        <span style="font-size:8.5pt;color:#475569;">${escapeHtml(task.linked_slide_range)}</span>
      </div>
      <p style="font-size:9.5pt;line-height:1.45;">${escapeHtml(task.instructions)}</p>
      ${task.task_type === 'DRAWING_SKETCH_BOX' ? '<div class="sketch"></div>' : ''}
      ${
        task.task_type === 'OBSERVATION_TABLE' && task.table_columns?.length
          ? `<table><thead><tr>${task.table_columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: task.table_row_count || 4 }).map(() => `<tr>${task.table_columns!.map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table>`
          : ''
      }
      ${(task.questions || [])
        .map(
          (q, idx) => `<div style="margin-top:8px;font-size:9.5pt;">
            <div><strong>${idx + 1}.</strong> ${escapeHtml(q.prompt)}</div>
            ${q.age_hint ? `<div style="font-size:8.5pt;color:#0068B5;">${escapeHtml(q.age_hint)}</div>` : ''}
            ${Array.from({ length: Math.max(1, q.answer_lines || 2) }).map(() => '<div class="line"></div>').join('')}
          </div>`
        )
        .join('')}
    </div>`
    )
    .join('')}
  <div class="box">
    <strong style="color:#0068B5;">Challenge Lab</strong>
    <p style="font-size:9.5pt;">${escapeHtml(student_worksheet.challenge_lab.problem_statement)}</p>
    <ul style="font-size:9pt;">${student_worksheet.challenge_lab.constraints.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>
  </div>
  <div class="box">
    <strong style="color:#0068B5;">Refleksi &amp; Ceklis Keterampilan</strong>
    ${student_worksheet.reflection.reflection_questions.map((q, i) => `<div style="font-size:9.5pt;margin-top:6px;">${i + 1}. ${escapeHtml(q)}<div class="line"></div></div>`).join('')}
    <div style="margin-top:10px;font-size:9.5pt;">${student_worksheet.reflection.skill_checklist.map((c) => `<div>☐ ${escapeHtml(c)}</div>`).join('')}</div>
  </div>
</body>
</html>`;
}

function buildStandaloneDeckHtml(pkg: SfiModulePackageV2): string {
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Teacher Deck 16:9 - ${escapeHtml(pkg.metadata.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;600;700&display=swap" rel="stylesheet" />
<style>
  @page { size: A4 landscape; margin: 10mm; }
  body { font-family: 'Plus Jakarta Sans', sans-serif; color: #1e293b; margin: 0; background: #f8fafc; print-color-adjust: exact; }
  .slide { background: #fff; border: 1px solid #cbd5e1; margin: 16px auto; max-width: 960px; padding: 28px; page-break-after: always; }
  .notes { background: #f1f5f9; padding: 12px 16px; margin-top: 16px; font-size: 9pt; border-top: 2px solid #00A3E0; }
</style>
</head>
<body>
  ${pkg.teacher_deck_slides
    .map(
      (s) => `<div class="slide">
      <div style="font-size:9pt;color:#0068B5;font-weight:600;">Slide ${s.slide_number} · ${escapeHtml(s.phase)} · ${escapeHtml(s.layout_type)}</div>
      <h2 style="font-size:24pt;font-weight:300;color:#0f172a;margin:8px 0 14px;">${escapeHtml(s.slide_title)}</h2>
      <ul style="font-size:13pt;line-height:1.55;">${s.bullet_points.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>
      ${s.formula_or_code_snippet ? `<pre style="background:#0f172a;color:#e2e8f0;padding:12px;font-size:9.5pt;overflow-x:auto;">${escapeHtml(s.formula_or_code_snippet)}</pre>` : ''}
      ${s.on_screen_question ? `<p style="color:#0068B5;font-weight:600;margin-top:12px;">Pertanyaan: ${escapeHtml(s.on_screen_question)}</p>` : ''}
      <div class="notes">
        <strong>Speaker Notes:</strong>
        <ul>${s.educator_script_actions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
      </div>
    </div>`
    )
    .join('')}
</body>
</html>`;
}

export interface ZipBundleEntry {
  path: string;
  content: string;
}

export function buildCompleteZipBundleEntries(pkg: SfiModulePackageV2): ZipBundleEntry[] {
  const readiness = getArtifactReadiness(pkg);
  if (readiness.educatorGuide !== 'READY') {
    throw new Error('Panduan Pendidik belum siap (status: NOT_GENERATED).');
  }

  const entries: ZipBundleEntry[] = [
    { path: '00_sfi_module_schema_v2.json', content: JSON.stringify(pkg, null, 2) },
    { path: '01_panduan_pendidik_a4.html', content: buildStandaloneEducatorHtml(pkg) },
  ];

  if (readiness.teacherDeck === 'READY' && pkg.teacher_deck_slides.length > 0) {
    entries.push({ path: '02_teacher_deck_16x9.html', content: buildStandaloneDeckHtml(pkg) });
  }

  if (readiness.studentWorksheet === 'READY' && pkg.student_worksheet.tasks.length > 0) {
    entries.push({ path: '03_student_worksheet_lkpd_a4.html', content: buildStandaloneWorksheetHtml(pkg) });
  }

  if (readiness.workingFiles === 'READY' && pkg.working_files_bundle.length > 0) {
    for (const file of pkg.working_files_bundle) {
      const safeName = file.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      entries.push({ path: `04_working_files/${safeName}`, content: file.content });
    }
  }

  return entries;
}

export async function downloadCompleteZipBundle(pkg: SfiModulePackageV2): Promise<void> {
  const zip = new JSZip();
  const slug =
    (pkg.metadata.title || 'intel_sfi_module')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'intel_sfi_module';

  const entries = buildCompleteZipBundleEntries(pkg);
  for (const entry of entries) {
    zip.file(entry.path, entry.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Intel_SFI_${slug}_V2.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
