export interface FetchJsonSafeOptions {
  /** Number of automatic client retries on 502/503/504/429 or HTML gateway errors */
  maxRetries?: number;
  /** Optional callback to update UI status while retrying */
  onStatus?: (message: string) => void;
}

const RETRYABLE_HTTP_STATUSES = new Set([429, 502, 503, 504]);
const CLIENT_RETRY_DELAYS_MS = [2500, 5000, 8000];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function looksLikeHtml(rawText: string): boolean {
  const trimmed = rawText.trimStart().toLowerCase();
  return trimmed.startsWith('<!doctype') || trimmed.startsWith('<html') || trimmed.startsWith('<head') || trimmed.startsWith('<body');
}

function extractErrorMessageFromRaw(rawText: string, status: number): string {
  const trimmed = rawText.trim();
  if (!trimmed) {
    if (status === 503 || status === 504 || status === 502) {
      return `Server AI sedang sibuk (${status}) atau waktu permintaan habis. Silakan coba lagi beberapa saat lagi.`;
    }
    return `Permintaan gagal dengan kode HTTP ${status}.`;
  }

  if (looksLikeHtml(trimmed)) {
    if (status === 503 || status === 504 || status === 502) {
      return `Server AI sedang sibuk (${status}) atau waktu permintaan habis. Silakan coba lagi dalam beberapa saat.`;
    }
    if (status === 413) {
      return 'Ukuran data permintaan terlalu besar untuk diproses server. Ringkas teks materi lalu coba lagi.';
    }
    return `Server mengembalikan halaman HTML tak terduga (HTTP ${status}). Silakan coba ulangi permintaan Anda.`;
  }

  try {
    const parsed = JSON.parse(trimmed) as { error?: string; message?: string };
    if (typeof parsed?.error === 'string' && parsed.error.trim()) {
      return parsed.error.trim();
    }
    if (typeof parsed?.message === 'string' && parsed.message.trim()) {
      return parsed.message.trim();
    }
  } catch {
    // Non-JSON plain text error
  }

  return trimmed.length > 260 ? `${trimmed.slice(0, 260)}...` : trimmed;
}

/**
 * Safe HTTP JSON fetcher:
 * 1. Always reads response via `res.text()` before `JSON.parse`.
 * 2. Gracefully handles HTML error pages (`<!doctype ...`) and HTTP 502/503/504/429
 *    with friendly Indonesian error messages and optional auto-retry.
 */
export async function fetchJsonSafe<T>(
  url: string,
  init?: RequestInit,
  options?: FetchJsonSafeOptions
): Promise<T> {
  const maxRetries = options?.maxRetries ?? 2;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, init);
    } catch {
      if (attempt < maxRetries) {
        const delayMs = CLIENT_RETRY_DELAYS_MS[Math.min(attempt, CLIENT_RETRY_DELAYS_MS.length - 1)];
        options?.onStatus?.(
          `Koneksi ke server terputus sementara. Mencoba ulang (${attempt + 1}/${maxRetries})...`
        );
        await sleep(delayMs);
        continue;
      }
      throw new Error('Tidak dapat terhubung ke server AI. Periksa koneksi internet Anda lalu coba lagi.');
    }

    const rawText = await res.text();
    const isHtml = looksLikeHtml(rawText);

    if (!res.ok) {
      const isRetryable = RETRYABLE_HTTP_STATUSES.has(res.status) || isHtml;
      if (isRetryable && attempt < maxRetries) {
        const delayMs = CLIENT_RETRY_DELAYS_MS[Math.min(attempt, CLIENT_RETRY_DELAYS_MS.length - 1)];
        options?.onStatus?.(
          `Server AI sedang sibuk (${res.status}) atau waktu permintaan habis. Mencoba ulang (${attempt + 1}/${maxRetries})...`
        );
        await sleep(delayMs);
        continue;
      }
      throw new Error(extractErrorMessageFromRaw(rawText, res.status));
    }

    if (isHtml) {
      if (attempt < maxRetries) {
        const delayMs = CLIENT_RETRY_DELAYS_MS[Math.min(attempt, CLIENT_RETRY_DELAYS_MS.length - 1)];
        options?.onStatus?.(
          `Server mengembalikan respons tidak lengkap. Mencoba ulang (${attempt + 1}/${maxRetries})...`
        );
        await sleep(delayMs);
        continue;
      }
      throw new Error(
        'Server mengembalikan respons HTML alih-alih data JSON. Silakan muat ulang halaman atau coba lagi beberapa saat.'
      );
    }

    if (!rawText.trim()) {
      throw new Error('Server mengembalikan respons kosong. Silakan coba lagi.');
    }

    try {
      return JSON.parse(rawText) as T;
    } catch {
      throw new Error(
        'Format respons dari server tidak valid (bukan JSON). Silakan coba lagi dalam beberapa saat.'
      );
    }
  }

  throw new Error('Server AI sedang sibuk (503) atau waktu permintaan habis. Silakan coba lagi beberapa saat lagi.');
}
