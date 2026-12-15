import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bot,
  CheckCircle2,
  Cloud,
  FileText,
  FolderOpen,
  Loader2,
  Presentation,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { IntelWordmark } from './SfiIcons';
import { getEffectiveGoogleClientId } from '../services/googleWorkspace';

interface LandingPageProps {
  isSigningIn: boolean;
  authError: string | null;
  onSignInGoogle: () => Promise<void>;
  onContinueAsGuest: () => void;
  onOpenSettings: () => void;
}

const SFI_PILLAR_STRIPE = [
  '#5289A7', // Pemikiran Komputasional
  '#1E35B8', // Sains Data
  '#E96A1E', // Perancangan Desain
  '#F25461', // AI & Pembelajaran Mesin
  '#7FA84B', // Pemrograman dan Coding
  '#26C1F3', // Simulasi & Pemodelan
];

export function LandingPage({
  isSigningIn,
  authError,
  onSignInGoogle,
  onContinueAsGuest,
  onOpenSettings,
}: LandingPageProps) {
  const hasClientId = Boolean(getEffectiveGoogleClientId());

  const features = [
    {
      number: '01',
      title: 'Agent AI Audit & Reverse-Engineer',
      description: 'Membaca dari RPP guru maupun LKPD siswa.',
      icon: <Bot className="w-5 h-5 text-[#0068B5]" />,
    },
    {
      number: '02',
      title: 'Standar Resmi Intel® SFI',
      description: 'Lengkap dengan taksonomi usia, 6 pilar topik, dan rubrik penilaian.',
      icon: <Award className="w-5 h-5 text-[#0068B5]" />,
    },
    {
      number: '03',
      title: 'Terintegrasi Google Workspace',
      description: 'Simpan draf dan ekspor langsung ke Drive, Docs, & Slides.',
      icon: <Cloud className="w-5 h-5 text-[#0068B5]" />,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC] text-slate-900">
      {/* Subtle 6-Pillar Intel SFI Signature Top Strip */}
      <div className="h-1.5 w-full flex shrink-0" aria-hidden="true">
        {SFI_PILLAR_STRIPE.map((hex) => (
          <div key={hex} className="flex-1 h-full" style={{ backgroundColor: hex }} />
        ))}
      </div>

      {/* Minimal Top Bar */}
      <header className="w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-xs">
        <div className="max-w-[1180px] mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <span className="text-base font-bold tracking-tight text-[#004A86] whitespace-nowrap shrink-0">
            Intel SFI Module Studio
          </span>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
              Studio Kurikulum · A4 · 16:9 · LKPD
            </span>
            <button
              type="button"
              onClick={onContinueAsGuest}
              className="text-xs font-semibold text-[#0068B5] hover:text-[#004A86] transition-colors whitespace-nowrap shrink-0"
            >
              Masuk Mode Tamu
            </button>
          </div>
        </div>
      </header>

      {/* Main Hero Split Layout */}
      <main className="flex-1 flex items-center">
        <div className="max-w-[1180px] mx-auto w-full px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* BAGIAN KIRI: Value Proposition (7 cols) */}
            <div className="lg:col-span-7 space-y-7">
              <div className="space-y-4">
                {/* Kicker Label */}
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0068B5] tracking-normal">
                  <span className="h-2 w-2 rounded-xs bg-[#00A3E0] shrink-0" aria-hidden="true" />
                  <span>Powered by Gemini AI • Intel® Skills for Innovation Framework</span>
                </div>

                {/* Hero Headline */}
                <h1
                  className="font-bold text-[#00285A] tracking-tight leading-[1.14] text-balance"
                  style={{ fontSize: 'clamp(1.95rem, 3.4vw, 2.95rem)' }}
                >
                  Ubah RPP, LKPD, atau Bahan Ajar Menjadi Paket Modul Intel® SFI Secara Otomatis
                </h1>

                {/* Concise Subtitle */}
                <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                  Dilengkapi <strong className="font-semibold text-slate-800">Agent AI Curriculum Reverse-Engineer</strong> yang mengaudit materi dari sudut pandang guru maupun siswa, merekomendasikan taksonomi resmi SFI, serta menghasilkan Panduan Pendidik (A4), Teacher Deck (16:9), dan Student Worksheet terintegrasi langsung dengan Google Drive, Docs, dan Slides.
                </p>
              </div>

              {/* 3 Kartu Fitur Unggulan */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                {features.map((feat) => (
                  <div
                    key={feat.number}
                    className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-100 flex items-center justify-center shrink-0">
                        {feat.icon}
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 font-medium">
                        {feat.number}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-[13px] font-bold text-slate-900 leading-snug">
                        {feat.title}
                      </h2>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {feat.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Quiet Output Artifact Summary Line */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-slate-500 border-t border-slate-200/80">
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#0068B5]" />
                  Panduan Pendidik A4
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Presentation className="w-3.5 h-3.5 text-[#0068B5]" />
                  Teacher Deck 16:9 + Speaker Notes
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5 text-[#0068B5]" />
                  LKPD Adaptif &amp; Working Files
                </span>
              </div>
            </div>

            {/* BAGIAN KANAN: Kartu Autentikasi / Akses Masuk (5 cols) */}
            <div className="lg:col-span-5">
              <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                {/* Subtle Intel Blue Top Accent Line */}
                <div className="h-1 w-full bg-gradient-to-r from-[#004A86] via-[#0068B5] to-[#00A3E0]" />

                <div className="p-6 sm:p-8 space-y-6">
                  {/* Card Header + Small Gear Icon */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                        Mulai Sesi Studio Anda
                      </h2>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Masuk dengan akun Google untuk menyimpan draf proyek otomatis dan mengekspor paket modul ke Google Workspace.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="p-2 rounded-lg border border-slate-200 hover:border-[#0068B5] bg-slate-50 hover:bg-sky-50 text-slate-500 hover:text-[#0068B5] transition-colors shrink-0"
                      title="Pengaturan Gemini API Key & Google Client ID"
                      aria-label="Pengaturan Gemini API Key dan Google Client ID"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Missing Client ID Notice if somehow cleared */}
                  {!hasClientId && (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 flex items-center justify-between gap-2">
                      <span>GOOGLE_CLIENT_ID belum diatur.</span>
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        className="font-semibold underline hover:text-amber-950 shrink-0"
                      >
                        Konfigurasi
                      </button>
                    </div>
                  )}

                  {/* Auth Error Banner */}
                  {authError && (
                    <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                  )}

                  {/* Primary Big CTA: Masuk dengan Google */}
                  <div className="space-y-3">
                    <button
                      type="button"
                      disabled={isSigningIn}
                      onClick={() => void onSignInGoogle()}
                      className="w-full min-h-[48px] px-5 py-3.5 rounded-xl bg-[#0068B5] hover:bg-[#00518F] disabled:bg-slate-300 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0068B5] focus-visible:ring-offset-2"
                    >
                      {isSigningIn ? (
                        <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                      ) : (
                        <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" viewBox="0 0 48 48" aria-hidden="true">
                            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                          </svg>
                        </span>
                      )}
                      <span className="leading-snug text-center">
                        {isSigningIn
                          ? 'Menghubungkan Akun Google...'
                          : 'Masuk dengan Google (Hubungkan Drive, Docs & Slides)'}
                      </span>
                    </button>

                    {/* Divider */}
                    <div className="relative py-1 flex items-center">
                      <div className="flex-1 border-t border-slate-200" />
                      <span className="px-3 text-[11px] font-medium text-slate-400">atau</span>
                      <div className="flex-1 border-t border-slate-200" />
                    </div>

                    {/* Secondary Subtle Link Button: Guest Mode */}
                    <button
                      type="button"
                      onClick={onContinueAsGuest}
                      disabled={isSigningIn}
                      className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-slate-50/70 hover:bg-slate-100/80 text-slate-700 hover:text-slate-900 text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Lanjutkan sebagai Tamu (Mode Offline / Tanpa Simpan Cloud)</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  </div>

                  {/* Scope & Security Assurance */}
                  <div className="pt-4 border-t border-slate-100 space-y-2.5">
                    <div className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0068B5] shrink-0" />
                      Keuntungan Masuk dengan Google
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-600">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Folder otomatis <strong className="font-medium text-slate-800">Intel SFI Module Studio</strong> di Google Drive Anda</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Ekspor 1-klik ke Google Docs (Panduan &amp; LKPD) dan Google Slides + Speaker Notes</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Client-side OAuth 2.0 aman — token hanya disimpan di memori sesi aktif</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="max-w-[1180px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <IntelWordmark color="#0068B5" className="scale-90 origin-left" />
            <span>Skills for Innovation · Arsitek Kurikulum &amp; Generator Modul</span>
          </div>
          <span>3 Langkah Terpadu: Audit · Konfigurasi · Workspace</span>
        </div>
      </footer>
    </div>
  );
}
