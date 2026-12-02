import React from 'react';
import { ArrowRight, Check } from 'lucide-react';

export type StudioPage = 'LANDING' | 'AUDIT' | 'CONFIGURE' | 'WORKSPACE';

interface WorkflowStepperProps {
  currentPage: StudioPage;
  hasAuditResult: boolean;
  hasSourceText: boolean;
  hasGeneratedModule: boolean;
  isBusy: boolean;
  onNavigate: (page: StudioPage) => void;
}

export function WorkflowStepper({
  currentPage,
  hasAuditResult,
  hasSourceText,
  hasGeneratedModule,
  isBusy,
  onNavigate,
}: WorkflowStepperProps) {
  const steps: {
    id: StudioPage;
    stepNum: number;
    label: string;
    completed: boolean;
    disabled: boolean;
  }[] = [
    {
      id: 'AUDIT',
      stepNum: 1,
      label: '1. Upload & Audit Dokumen',
      completed: hasAuditResult && currentPage !== 'AUDIT',
      disabled: isBusy,
    },
    {
      id: 'CONFIGURE',
      stepNum: 2,
      label: '2. Konfigurasi Rekomendasi & Generate SFI',
      completed: hasGeneratedModule && currentPage === 'WORKSPACE',
      disabled: isBusy || (!hasSourceText && !hasAuditResult),
    },
    {
      id: 'WORKSPACE',
      stepNum: 3,
      label: '3. Workspace Hasil Modul',
      completed: false,
      disabled: isBusy,
    },
  ];

  return (
    <div className="no-print bg-white border-b border-slate-200 px-5 py-3">
      <div className="max-w-[1140px] mx-auto flex items-center justify-center gap-2 sm:gap-4 overflow-x-auto">
        {steps.map((step, idx) => {
          const isActive = currentPage === step.id;
          return (
            <React.Fragment key={step.id}>
              <button
                type="button"
                disabled={step.disabled}
                onClick={() => onNavigate(step.id)}
                className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0068B5]/40 ${
                  isActive
                    ? 'bg-[#0068B5] text-white'
                    : step.completed
                    ? 'bg-sky-50 text-[#004A86] hover:bg-sky-100/80'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                } disabled:opacity-45 disabled:cursor-not-allowed`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-mono tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-white text-[#0068B5]'
                      : step.completed
                      ? 'bg-[#0068B5] text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {step.completed ? <Check className="w-3 h-3 stroke-[2.5]" /> : step.stepNum}
                </span>
                <span>{step.label}</span>
              </button>
              {idx < steps.length - 1 && (
                <ArrowRight className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
