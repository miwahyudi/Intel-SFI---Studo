import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Configure local Vite-bundled PDF.js worker (no external CDN dependency)
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const MAX_EXTRACTED_TEXT_CHARS = 25_000;

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
  originalLength: number;
  truncated: boolean;
}

interface PdfTextItemLike {
  str?: string;
  hasEOL?: boolean;
}

/**
 * Extracts all readable text from a PDF File strictly on the client (browser)
 * using pdfjs-dist, normalizes whitespace, and truncates to 25,000 characters
 * so large PDFs never send heavy base64 payloads to the backend API.
 */
export async function extractTextFromPdfClient(
  file: File,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<PdfExtractionResult> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
  });

  let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    pdfDoc = await loadingTask.promise;
    const totalPages = pdfDoc.numPages;
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      onProgress?.(pageNum, totalPages);
      const page = await pdfDoc.getPage(pageNum);
      try {
        const textContent = await page.getTextContent();
        const parts: string[] = [];

        for (const rawItem of textContent.items) {
          const item = rawItem as PdfTextItemLike;
          if (typeof item.str === 'string') {
            parts.push(item.str);
            parts.push(item.hasEOL ? '\n' : ' ');
          }
        }

        const pageText = parts
          .join('')
          .replace(/[ \t]+\n/g, '\n')
          .replace(/[ \t]{2,}/g, ' ')
          .trim();

        if (pageText) {
          pageTexts.push(pageText);
        }
      } finally {
        page.cleanup();
      }
    }

    const fullText = pageTexts
      .join('\n\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (!fullText) {
      throw new Error(
        'Tidak ditemukan teks yang dapat diekstrak dari PDF ini (kemungkinan PDF berupa pindaian gambar). Gunakan PDF berbasis teks atau tempel teks materi secara manual.'
      );
    }

    const originalLength = fullText.length;
    const truncated = originalLength > MAX_EXTRACTED_TEXT_CHARS;
    const text = truncated ? fullText.slice(0, MAX_EXTRACTED_TEXT_CHARS).trimEnd() : fullText;

    return {
      text,
      pageCount: totalPages,
      originalLength,
      truncated,
    };
  } catch (err) {
    if (err instanceof Error && err.message.includes('Tidak ditemukan teks')) {
      throw err;
    }
    const errName = (err as { name?: string })?.name || '';
    if (errName === 'PasswordException') {
      throw new Error('Berkas PDF terkunci dengan kata sandi. Buka proteksi PDF terlebih dahulu sebelum mengunggah.');
    }
    throw new Error(
      'Gagal mengekstrak teks dari berkas PDF di browser. Pastikan berkas PDF tidak rusak atau terenkripsi.'
    );
  } finally {
    try {
      await loadingTask.destroy();
    } catch {
      // Ignore cleanup errors
    }
  }
}
