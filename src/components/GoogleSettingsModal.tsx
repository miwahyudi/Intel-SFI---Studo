import React, { useEffect, useState } from 'react';
import { Check, KeyRound, RotateCcw, Settings, ShieldCheck, X } from 'lucide-react';
import {
  DEFAULT_CONFIGURED_OAUTH_CLIENT_ID,
  getEffectiveGoogleClientId,
  getEnvGoogleClientId,
  getGoogleClientIdSource,
  getSavedCustomGoogleClientId,
  saveCustomGoogleClientId,
  WORKSPACE_SCOPES,
} from '../services/googleWorkspace';

interface GoogleSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (effectiveClientId: string) => void;
}

export function GoogleSettingsModal({
  isOpen,
  onClose,
  onSaved,
}: GoogleSettingsModalProps) {
  const [clientIdInput, setClientIdInput] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setClientIdInput(getSavedCustomGoogleClientId());
      setSavedNotice(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const source = getGoogleClientIdSource();
  const effectiveId = getEffectiveGoogleClientId();
  const envClientId = getEnvGoogleClientId();

  const sourceLabel: Record<typeof source, string> = {
    localStorage: 'Kustom (disimpan di localStorage browser)',
    env: 'Environment Variable (VITE_GOOGLE_CLIENT_ID)',
    default: 'Bawaan Terkonfigurasi (OAuth Client ID Aplikasi)',
    none: 'Belum Diatur',
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveCustomGoogleClientId(clientIdInput);
    const nextEffective = getEffectiveGoogleClientId();
    setSavedNotice(true);
    onSaved?.(nextEffective);
    setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 800);
  };

  const handleReset = () => {
    setClientIdInput('');
    saveCustomGoogleClientId('');
    const nextEffective = getEffectiveGoogleClientId();
    onSaved?.(nextEffective);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1500);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-settings-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0068B5] flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 id="google-settings-title" className="text-sm font-semibold text-slate-900">
                Pengaturan Google OAuth Client ID
              </h2>
              <p className="text-xs text-slate-500">
                Google Identity Services (Client-Side OAuth 2.0)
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

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {/* Active Client ID Status */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600">Status Client ID Aktif</span>
              <span className="text-[11px] font-semibold text-[#0068B5]">
                {sourceLabel[source]}
              </span>
            </div>
            <div className="text-[11px] font-mono text-slate-800 break-all bg-white border border-slate-200 rounded px-2.5 py-1.5">
              {effectiveId || 'Belum ada Client ID aktif'}
            </div>
          </div>

          {/* Custom GOOGLE_CLIENT_ID Input */}
          <div className="space-y-1.5">
            <label
              htmlFor="custom-google-client-id"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#0068B5]" />
              GOOGLE_CLIENT_ID Kustom (Opsional — disimpan di localStorage)
            </label>
            <input
              id="custom-google-client-id"
              type="text"
              value={clientIdInput}
              onChange={(e) => setClientIdInput(e.target.value)}
              placeholder="Contoh: 1234567890-abcdefg.apps.googleusercontent.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#0068B5] focus:outline-none focus:ring-2 focus:ring-[#0068B5]/15"
            />
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Kosongkan kolom ini untuk menggunakan fallback otomatis dari{' '}
              <code className="font-mono text-slate-700">VITE_GOOGLE_CLIENT_ID</code>
              {envClientId ? ' (terdeteksi)' : ''} atau konfigurasi OAuth bawaan aplikasi
              {DEFAULT_CONFIGURED_OAUTH_CLIENT_ID ? ' (tersedia)' : ''}.
            </p>
          </div>

          {/* Scopes Info */}
          <div className="rounded-lg bg-sky-50/70 border border-sky-200/80 p-3 space-y-1.5">
            <div className="text-[11px] font-semibold text-[#004A86] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0068B5]" />
              Izin Akses Client-Side (Token hanya disimpan di memori sesi)
            </div>
            <ul className="text-[11px] font-mono text-slate-600 space-y-0.5 pl-5 list-disc">
              {WORKSPACE_SCOPES.map((s) => (
                <li key={s} className="truncate">{s}</li>
              ))}
            </ul>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Gunakan Default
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
                  'Simpan Client ID'
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
