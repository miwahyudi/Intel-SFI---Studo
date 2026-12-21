import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  clearCustomGoogleClientId,
  DEFAULT_CONFIGURED_OAUTH_CLIENT_ID,
  getEffectiveGoogleClientId,
  getEnvGoogleClientId,
  getGoogleClientIdResolution,
  getSavedCustomGoogleClientId,
  saveCustomGoogleClientId,
  validateGoogleClientIdFormat,
  WORKSPACE_SCOPES,
} from '../services/googleWorkspace';
import {
  getEffectiveClientGeminiApiKey,
  getEnvGeminiApiKey,
  getGeminiApiKeySource,
  getSavedGeminiApiKey,
  saveGeminiApiKey,
} from '../services/geminiApiClient';

interface GoogleSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  hasServerGeminiKey?: boolean;
  missingGeminiKeyPrompt?: string | null;
  onSaved?: (effectiveClientId: string) => void;
}

function maskKeyPreview(key: string): string {
  if (!key) return '';
  if (key.length <= 10) return '••••••••';
  return `${key.slice(0, 6)}••••••••••••${key.slice(-4)}`;
}

export function GoogleSettingsModal({
  isOpen,
  onClose,
  hasServerGeminiKey = false,
  missingGeminiKeyPrompt = null,
  onSaved,
}: GoogleSettingsModalProps) {
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [clientIdInput, setClientIdInput] = useState('');
  const [clientIdError, setClientIdError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const geminiInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setGeminiKeyInput(getSavedGeminiApiKey());
      setShowGeminiKey(false);
      setClientIdInput(getSavedCustomGoogleClientId());
      setClientIdError(null);
      setSavedNotice(false);
      if (missingGeminiKeyPrompt) {
        setTimeout(() => {
          geminiInputRef.current?.focus();
        }, 60);
      }
    }
  }, [isOpen, missingGeminiKeyPrompt]);

  if (!isOpen) return null;

  const geminiSource = getGeminiApiKeySource(hasServerGeminiKey);
  const effectiveClientGeminiKey = getEffectiveClientGeminiApiKey();
  const envGeminiKey = getEnvGeminiApiKey();

  const geminiSourceLabel: Record<typeof geminiSource, string> = {
    localStorage: 'Kunci Pribadi (localStorage browser)',
    env: 'Environment (VITE_GEMINI_API_KEY)',
    server: 'Server Environment (Aktif)',
    none: 'Belum Diatur',
  };

  const resolution = getGoogleClientIdResolution();
  const source = resolution.source;
  const effectiveId = resolution.clientId;
  const envClientId = getEnvGoogleClientId();
  const savedCustomClientId = getSavedCustomGoogleClientId();

  const sourceLabel: Record<typeof source, string> = {
    localStorage: 'Kustom (localStorage browser)',
    env: 'Environment (VITE_GOOGLE_CLIENT_ID)',
    default: 'Bawaan AI Studio (firebase-applet-config.json)',
    none: 'Belum Diatur',
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedClientId = clientIdInput.trim();
    if (trimmedClientId) {
      const check = validateGoogleClientIdFormat(trimmedClientId);
      if (!check.valid) {
        setClientIdError(check.reason || 'Format Client ID tidak valid.');
        return;
      }
    }
    setClientIdError(null);
    saveGeminiApiKey(geminiKeyInput);
    saveCustomGoogleClientId(trimmedClientId);
    const nextEffective = getEffectiveGoogleClientId();
    setSavedNotice(true);
    onSaved?.(nextEffective);
    setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 550);
  };

  const handleClearCustomClientId = () => {
    setClientIdInput('');
    setClientIdError(null);
    clearCustomGoogleClientId();
    const nextEffective = getEffectiveGoogleClientId();
    onSaved?.(nextEffective);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1200);
  };

  const handleReset = () => {
    setGeminiKeyInput('');
    saveGeminiApiKey('');
    setClientIdInput('');
    setClientIdError(null);
    clearCustomGoogleClientId();
    const nextEffective = getEffectiveGoogleClientId();
    onSaved?.(nextEffective);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1200);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-settings-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0068B5] flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 id="google-settings-title" className="text-sm font-semibold text-slate-900">
                Pengaturan API &amp; Google Workspace
              </h2>
              <p className="text-xs text-slate-500">
                Gemini API Key (AI) · Google OAuth Client ID (Drive, Docs, Slides)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Tutup pengaturan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-5 overflow-y-auto">
          {/* Prompt Banner when triggered automatically due to missing/invalid Gemini API Key */}
          {missingGeminiKeyPrompt && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1 leading-relaxed">
                <div className="font-semibold text-amber-950">
                  Diperlukan Gemini API Key untuk Melanjutkan
                </div>
                <p>{missingGeminiKeyPrompt}</p>
              </div>
            </div>
          )}

          {/* ================= SECTION 1: GEMINI API KEY ================= */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="gemini-api-key-input"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-900"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#0068B5]" />
                Gemini API Key (Wajib untuk Audit &amp; Generate)
              </label>
              <span
                className={`text-[11px] font-semibold ${
                  geminiSource === 'none' ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {geminiSourceLabel[geminiSource]}
              </span>
            </div>

            <div className="relative">
              <input
                ref={geminiInputRef}
                id="gemini-api-key-input"
                type={showGeminiKey ? 'text' : 'password'}
                value={geminiKeyInput}
                onChange={(e) => setGeminiKeyInput(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder="AIzaSy... (Tempel Gemini API Key gratis dari Google AI Studio)"
                className="w-full rounded-lg border border-slate-300 bg-white pl-3 pr-10 py-2.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#0068B5] focus:outline-none focus:ring-2 focus:ring-[#0068B5]/15"
              />
              <button
                type="button"
                onClick={() => setShowGeminiKey((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                title={showGeminiKey ? 'Sembunyikan API Key' : 'Tampilkan API Key'}
                aria-label={showGeminiKey ? 'Sembunyikan API Key' : 'Tampilkan API Key'}
              >
                {showGeminiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#0068B5] hover:text-[#004A86] inline-flex items-center gap-1 underline underline-offset-2"
              >
                Dapatkan Gemini API Key gratis di Google AI Studio
                <ExternalLink className="w-3 h-3" />
              </a>
              {effectiveClientGeminiKey && (
                <span className="font-mono text-slate-500">
                  Aktif: {maskKeyPreview(effectiveClientGeminiKey)}
                </span>
              )}
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600 leading-relaxed space-y-1">
              <p>
                Disimpan secara lokal di <code className="font-mono text-slate-800">localStorage</code> browser Anda dan tidak pernah dimasukkan ke repository publik GitHub. Fallback otomatis ke{' '}
                <code className="font-mono text-slate-800">VITE_GEMINI_API_KEY</code>
                {envGeminiKey ? ' (terdeteksi)' : ''}
                {hasServerGeminiKey ? ' atau konfigurasi server lokal (aktif)' : ''}.
              </p>
              <p className="text-slate-500">
                Catatan keamanan: Jangan bagikan kunci API pribadi Anda dan gunakan perangkat tepercaya saat menyimpannya di browser.
              </p>
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* ================= SECTION 2: GOOGLE OAUTH CLIENT ID ================= */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="custom-google-client-id"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-900"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#0068B5]" />
                GOOGLE_CLIENT_ID Kustom (Opsional)
              </label>
              <span className="text-[11px] font-semibold text-[#0068B5]">
                {sourceLabel[source]}
              </span>
            </div>

            <div className="text-[11px] font-mono text-slate-700 break-all bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
              Aktif: {effectiveId || 'Belum ada Client ID aktif'}
            </div>

            <input
              id="custom-google-client-id"
              type="text"
              value={clientIdInput}
              onChange={(e) => {
                setClientIdInput(e.target.value);
                if (clientIdError) setClientIdError(null);
              }}
              placeholder="Contoh: 1234567890-abcdefg.apps.googleusercontent.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#0068B5] focus:outline-none focus:ring-2 focus:ring-[#0068B5]/15"
            />
            {clientIdError && (
              <p className="text-[11px] font-medium text-rose-700">{clientIdError}</p>
            )}
            {resolution.staleLocalStorageIgnored && (
              <p className="text-[11px] text-amber-700">
                Client ID kustom lama di localStorage diabaikan karena {source === 'env' ? 'VITE_GOOGLE_CLIENT_ID deployment aktif' : 'formatnya tidak valid'}.
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-500 leading-relaxed flex-1">
                Prioritas: <code className="font-mono text-slate-700">VITE_GOOGLE_CLIENT_ID</code>
                {envClientId ? ' (terdeteksi)' : ''} → Kustom browser → Bawaan aplikasi
                {DEFAULT_CONFIGURED_OAUTH_CLIENT_ID ? ' (tersedia)' : ''}.
              </p>
              {savedCustomClientId && (
                <button
                  type="button"
                  onClick={handleClearCustomClientId}
                  className="text-[11px] font-semibold text-rose-700 hover:text-rose-800 underline underline-offset-2 shrink-0"
                >
                  Hapus Client ID Kustom
                </button>
              )}
            </div>

            {/* Scopes Info */}
            <div className="rounded-lg bg-sky-50/70 border border-sky-200/80 p-3 space-y-1.5">
              <div className="text-[11px] font-semibold text-[#004A86] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0068B5]" />
                Izin Akses Google Workspace (Client-Side OAuth 2.0)
              </div>
              <ul className="text-[11px] font-mono text-slate-600 space-y-0.5 pl-5 list-disc">
                {WORKSPACE_SCOPES.map((s) => (
                  <li key={s} className="truncate">{s}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Kunci Kustom
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0068B5] hover:bg-[#00518F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {savedNotice ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Tersimpan
                  </>
                ) : (
                  'Simpan Pengaturan'
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
