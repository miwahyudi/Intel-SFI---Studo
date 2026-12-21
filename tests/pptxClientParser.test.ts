import { describe, expect, test } from 'bun:test';
import JSZip from 'jszip';
import { extractTextFromPptxBuffer } from '../src/services/pptxClientParser';

function makeSlideXml(title?: string, bodyLines: string[] = []): string {
  const titleShape = title
    ? `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>${title}</a:t></a:r></a:p></p:txBody></p:sp>`
    : '';
  const bodyShape =
    bodyLines.length > 0
      ? `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Content 2"/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:txBody>${bodyLines
          .map((l) => `<a:p><a:r><a:t>${l}</a:t></a:r></a:p>`)
          .join('')}</p:txBody></p:sp>`
      : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree>${titleShape}${bodyShape}</p:spTree></p:cSld>
</p:sld>`;
}

function makeNotesXml(notesText: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree>
    <p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>${notesText}</a:t></a:r></a:p></p:txBody></p:sp>
    <p:sp><p:nvSpPr><p:cNvPr id="3" name="Slide Number"/><p:nvPr><p:ph type="sldNum" idx="10"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>1</a:t></a:r></a:p></p:txBody></p:sp>
  </p:spTree></p:cSld>
</p:notes>`;
}

async function buildPptxBuffer(options: {
  slides: Array<{ fileNum: number; title?: string; body?: string[]; notes?: string }>;
  presentationOrder?: number[];
}): Promise<Uint8Array> {
  const zip = new JSZip();
  const order = options.presentationOrder ?? options.slides.map((s) => s.fileNum);

  const relEntries = order
    .map((num, idx) => `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${num}.xml"/>`)
    .join('');
  const sldIds = order
    .map((_num, idx) => `<p:sldId id="${256 + idx}" r:id="rId${idx + 1}"/>`)
    .join('');

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:sldIdLst>${sldIds}</p:sldIdLst>
</p:presentation>`
  );
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relEntries}</Relationships>`
  );

  for (const s of options.slides) {
    zip.file(`ppt/slides/slide${s.fileNum}.xml`, makeSlideXml(s.title, s.body ?? []));
    if (s.notes) {
      zip.file(`ppt/notesSlides/notesSlide${s.fileNum}.xml`, makeNotesXml(s.notes));
      zip.file(
        `ppt/slides/_rels/slide${s.fileNum}.xml.rels`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${s.fileNum}.xml"/>
</Relationships>`
      );
    }
  }

  return zip.generateAsync({ type: 'uint8array' });
}

describe('Phase 7 — PPTX Local Extraction', () => {
  test('1. PPTX sederhana mengekstrak judul, isi, dan provenance nomor slide', async () => {
    const buf = await buildPptxBuffer({
      slides: [{ fileNum: 1, title: 'Pengenalan AI', body: ['AI mengenali pola dari data.'] }],
    });

    const res = await extractTextFromPptxBuffer(buf, 'ai_sederhana.pptx');
    expect(res.slideCount).toBe(1);
    expect(res.slides[0].title).toBe('Pengenalan AI');
    expect(res.slides[0].bodyLines).toEqual(['AI mengenali pola dari data.']);
    expect(res.text).toContain('[Slide 1]');
    expect(res.text).toContain('Judul: Pengenalan AI');
  });

  test('2. PPTX dengan banyak slide mempertahankan seluruh slide dan urutan', async () => {
    const buf = await buildPptxBuffer({
      slides: [
        { fileNum: 1, title: 'Slide Satu', body: ['Konsep awal'] },
        { fileNum: 2, title: 'Slide Dua', body: ['Eksperimen siswa'] },
        { fileNum: 3, title: 'Slide Tiga', body: ['Refleksi'] },
      ],
    });

    const res = await extractTextFromPptxBuffer(buf, 'multi.pptx');
    expect(res.slideCount).toBe(3);
    expect(res.slides.map((s) => s.title)).toEqual(['Slide Satu', 'Slide Dua', 'Slide Tiga']);
  });

  test('3. PPTX dengan speaker notes mengekstrak catatan dan mengabaikan placeholder nomor slide', async () => {
    const buf = await buildPptxBuffer({
      slides: [
        {
          fileNum: 1,
          title: 'Bias Data',
          body: ['Bandingkan dataset A dan B.'],
          notes: 'Guru mengajukan pertanyaan pemantik tentang sampel tidak seimbang.',
        },
      ],
    });

    const res = await extractTextFromPptxBuffer(buf, 'notes.pptx');
    expect(res.slides[0].speakerNotes).toBe('Guru mengajukan pertanyaan pemantik tentang sampel tidak seimbang.');
    expect(res.text).toContain('Speaker Notes (Slide 1):');
  });

  test('4. PPTX dengan slide tanpa teks tetap terhitung dan ditandai aman', async () => {
    const buf = await buildPptxBuffer({
      slides: [
        { fileNum: 1, title: 'Pembuka', body: ['Materi'] },
        { fileNum: 2 }, // no text
      ],
    });

    const res = await extractTextFromPptxBuffer(buf, 'empty_slide.pptx');
    expect(res.slideCount).toBe(2);
    expect(res.slides[1].hasText).toBe(false);
    expect(res.text).toContain('(Slide tanpa teks)');
  });

  test('5. PPTX dengan urutan slide berbeda pada presentation.xml mengikuti urutan presentasi', async () => {
    const buf = await buildPptxBuffer({
      slides: [
        { fileNum: 1, title: 'Penutup' },
        { fileNum: 2, title: 'Isi Utama' },
        { fileNum: 3, title: 'Sampul Awal' },
      ],
      presentationOrder: [3, 2, 1],
    });

    const res = await extractTextFromPptxBuffer(buf, 'reordered.pptx');
    expect(res.slides.map((s) => s.title)).toEqual(['Sampul Awal', 'Isi Utama', 'Penutup']);
  });
});
