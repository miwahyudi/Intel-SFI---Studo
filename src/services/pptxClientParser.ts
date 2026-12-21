import JSZip from 'jszip';

const MAX_EXTRACTED_TEXT_CHARS = 25_000;

export interface PptxSlideContent {
  slideNumber: number;
  title?: string;
  bodyLines: string[];
  speakerNotes?: string;
  hasText: boolean;
}

export interface PptxExtractionResult {
  text: string;
  slideCount: number;
  slides: PptxSlideContent[];
  originalLength: number;
  truncated: boolean;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractParagraphsFromXmlChunk(xmlChunk: string): string[] {
  const paragraphs: string[] = [];
  const pMatches = xmlChunk.match(/<a:p\b[^>]*>[\s\S]*?<\/a:p>/g) || [];

  for (const pXml of pMatches) {
    const tMatches = pXml.match(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g) || [];
    const text = tMatches
      .map((tTag) => decodeXmlEntities(tTag.replace(/<a:t\b[^>]*>|<\/a:t>/g, '')))
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) {
      paragraphs.push(text);
    }
  }
  return paragraphs;
}

function parseSlideXml(slideXml: string): { title?: string; bodyLines: string[] } {
  const shapes = slideXml.match(/<p:sp\b[^>]*>[\s\S]*?<\/p:sp>/g) || [];
  let title: string | undefined;
  const bodyLines: string[] = [];

  for (const sp of shapes) {
    const isTitleShape = /<p:ph\b[^>]*type="(title|ctrTitle)"/i.test(sp);
    const paragraphs = extractParagraphsFromXmlChunk(sp);
    if (paragraphs.length === 0) continue;

    if (isTitleShape && !title) {
      title = paragraphs.join(' ').trim();
    } else {
      bodyLines.push(...paragraphs);
    }
  }

  // Fallback for table or grouped shapes outside <p:sp>
  if (!title && bodyLines.length === 0) {
    const fallbackParagraphs = extractParagraphsFromXmlChunk(slideXml);
    if (fallbackParagraphs.length > 0) {
      bodyLines.push(...fallbackParagraphs);
    }
  }

  return { title, bodyLines };
}

function parseNotesXml(notesXml: string): string | undefined {
  const shapes = notesXml.match(/<p:sp\b[^>]*>[\s\S]*?<\/p:sp>/g) || [];
  const notesParts: string[] = [];

  for (const sp of shapes) {
    // Skip slide number and slide image placeholders
    if (/<p:ph\b[^>]*type="(sldNum|sldImg)"/i.test(sp)) {
      continue;
    }
    const paragraphs = extractParagraphsFromXmlChunk(sp);
    if (paragraphs.length > 0) {
      notesParts.push(...paragraphs);
    }
  }

  const joined = notesParts.join('\n').trim();
  return joined || undefined;
}

function resolveZipTargetPath(baseDir: string, target: string): string {
  const clean = target.replace(/\\/g, '/');
  if (clean.startsWith('/')) {
    return clean.slice(1);
  }
  const baseParts = baseDir ? baseDir.split('/').filter(Boolean) : [];
  for (const part of clean.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      baseParts.pop();
    } else {
      baseParts.push(part);
    }
  }
  return baseParts.join('/');
}

async function resolveOrderedSlidePaths(zip: JSZip): Promise<string[]> {
  const presFile = zip.file('ppt/presentation.xml');
  const relsFile = zip.file('ppt/_rels/presentation.xml.rels');

  if (presFile && relsFile) {
    const presXml = await presFile.async('string');
    const relsXml = await relsFile.async('string');

    const relMap = new Map<string, string>();
    const relMatches = relsXml.match(/<Relationship\b[^>]*>/g) || [];
    for (const relTag of relMatches) {
      const idMatch = relTag.match(/\bId="([^"]+)"/);
      const targetMatch = relTag.match(/\bTarget="([^"]+)"/);
      if (idMatch && targetMatch) {
        const resolved = resolveZipTargetPath('ppt', targetMatch[1]);
        relMap.set(idMatch[1], resolved);
      }
    }

    const orderedPaths: string[] = [];
    const sldIdMatches = presXml.match(/<p:sldId\b[^>]*>/g) || [];
    for (const sldTag of sldIdMatches) {
      const rIdMatch = sldTag.match(/\br:id="([^"]+)"/);
      if (rIdMatch) {
        const targetPath = relMap.get(rIdMatch[1]);
        if (targetPath && zip.file(targetPath)) {
          orderedPaths.push(targetPath);
        }
      }
    }

    if (orderedPaths.length > 0) {
      return orderedPaths;
    }
  }

  // Fallback: natural numeric sort on ppt/slides/slideN.xml
  return Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
      const numB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
      return numA - numB;
    });
}

async function extractNotesForSlide(zip: JSZip, slidePath: string): Promise<string | undefined> {
  const slideFilename = slidePath.split('/').pop();
  if (!slideFilename) return undefined;
  const relsPath = `ppt/slides/_rels/${slideFilename}.rels`;
  const relsFile = zip.file(relsPath);
  if (!relsFile) return undefined;

  const relsXml = await relsFile.async('string');
  const relMatches = relsXml.match(/<Relationship\b[^>]*>/g) || [];
  for (const relTag of relMatches) {
    if (/notesSlide/i.test(relTag)) {
      const targetMatch = relTag.match(/\bTarget="([^"]+)"/);
      if (targetMatch) {
        const notesPath = resolveZipTargetPath('ppt/slides', targetMatch[1]);
        const notesFile = zip.file(notesPath);
        if (notesFile) {
          const notesXml = await notesFile.async('string');
          return parseNotesXml(notesXml);
        }
      }
    }
  }
  return undefined;
}

/**
 * Extracts slide titles, body text, and speaker notes from a PPTX buffer locally
 * using JSZip, preserving slide order and slide number provenance.
 */
export async function extractTextFromPptxBuffer(
  buffer: ArrayBuffer | Uint8Array,
  filename = 'presentasi.pptx',
  onProgress?: (currentSlide: number, totalSlides: number) => void
): Promise<PptxExtractionResult> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error('Berkas PPTX tidak dapat dibaca. Pastikan berkas tidak rusak atau terenkripsi.');
  }

  const slidePaths = await resolveOrderedSlidePaths(zip);
  if (slidePaths.length === 0) {
    throw new Error('Tidak ditemukan slide di dalam berkas PPTX ini.');
  }

  const slides: PptxSlideContent[] = [];
  const formattedSections: string[] = [
    `SUMBER PRESENTASI PPTX: ${filename} (${slidePaths.length} slide)`,
  ];

  for (let i = 0; i < slidePaths.length; i++) {
    const slideNumber = i + 1;
    onProgress?.(slideNumber, slidePaths.length);
    const slidePath = slidePaths[i];
    const slideXml = await zip.file(slidePath)!.async('string');
    const { title, bodyLines } = parseSlideXml(slideXml);
    const speakerNotes = await extractNotesForSlide(zip, slidePath);
    const hasText = Boolean(title || bodyLines.length > 0 || speakerNotes);

    slides.push({
      slideNumber,
      title,
      bodyLines,
      speakerNotes,
      hasText,
    });

    const lines: string[] = [`[Slide ${slideNumber}]`];
    if (title) lines.push(`Judul: ${title}`);
    if (bodyLines.length > 0) {
      lines.push(`Isi:\n${bodyLines.map((l) => `- ${l}`).join('\n')}`);
    }
    if (speakerNotes) {
      lines.push(`Speaker Notes (Slide ${slideNumber}):\n${speakerNotes}`);
    }
    if (!hasText) {
      lines.push('(Slide tanpa teks)');
    }
    formattedSections.push(lines.join('\n'));
  }

  const fullText = formattedSections.join('\n\n').trim();
  const originalLength = fullText.length;
  const truncated = originalLength > MAX_EXTRACTED_TEXT_CHARS;
  const text = truncated ? fullText.slice(0, MAX_EXTRACTED_TEXT_CHARS).trimEnd() : fullText;

  return {
    text,
    slideCount: slides.length,
    slides,
    originalLength,
    truncated,
  };
}

export async function extractTextFromPptxClient(
  file: File,
  onProgress?: (currentSlide: number, totalSlides: number) => void
): Promise<PptxExtractionResult> {
  const arrayBuffer = await file.arrayBuffer();
  return extractTextFromPptxBuffer(arrayBuffer, file.name, onProgress);
}
