import React, { useMemo, useState } from 'react';
import {
  Archive,
  Clock,
  CopyPlus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { SFI_AGE_GROUPS, type AgeGroup, type ArchivedModule } from '../types/sfi';

interface ArchiveDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  archives: ArchivedModule[];
  activeId: string | null;
  onSelectArchive: (item: ArchivedModule) => void;
  onDuplicateArchive: (item: ArchivedModule) => void;
  onDeleteArchive: (id: string) => void;
}

export function ArchiveDrawer({
  isOpen,
  onClose,
  archives,
  activeId,
  onSelectArchive,
  onDuplicateArchive,
  onDeleteArchive,
}: ArchiveDrawerProps) {
  const [query, setQuery] = useState('');
  const [ageFilter, setAgeFilter] = useState<'ALL' | AgeGroup>('ALL');

  const filtered = useMemo(() => {
    return archives.filter((item) => {
      const matchesAge = ageFilter === 'ALL' || item.data.metadata.age_group === ageFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        item.data.metadata.title.toLowerCase().includes(q) ||
        item.data.metadata.specific_subjects.join(' ').toLowerCase().includes(q) ||
        item.data.metadata.topics.some((t) => t.topic_name.toLowerCase().includes(q));
      return matchesAge && matchesQuery;
    });
  }, [archives, query, ageFilter]);

  if (!isOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Arsip Lokal Modul Intel SFI"
    >
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 text-[#0068B5]" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Arsip Lokal Browser</h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {archives.length} modul tersimpan otomatis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Tutup arsip"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filter */}
        <div className="p-4 border-b border-slate-200 space-y-2.5 bg-slate-50/50">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul modul, mapel, atau topik SFI..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-[#0068B5] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setAgeFilter('ALL')}
              className={`flex-1 py-1 text-[11px] font-medium rounded-md transition-colors ${
                ageFilter === 'ALL' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Semua Usia
            </button>
            {SFI_AGE_GROUPS.map((age) => (
              <button
                key={age.value}
                type="button"
                onClick={() => setAgeFilter(age.value)}
                className={`flex-1 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  ageFilter === age.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {age.value.replace('Usia ', '')}
              </button>
            ))}
          </div>
        </div>

        {/* Archive List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500">
              Tidak ada modul yang sesuai dengan filter pencarian.
            </div>
          ) : (
            filtered.map((item) => {
              const isActive = item.id === activeId;
              const { metadata } = item.data;
              return (
                <div
                  key={item.id}
                  className={`rounded-lg border p-3.5 transition-colors ${
                    isActive
                      ? 'border-[#0068B5] bg-sky-50/50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectArchive(item);
                      onClose();
                    }}
                    className="w-full text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {metadata.title}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: metadata.theme_styling.age_badge_hex }}
                        title={metadata.age_group}
                      />
                    </div>
                    <div className="text-[11px] text-slate-600 mt-1 flex items-center gap-1.5 flex-wrap">
                      <span>{metadata.age_group}</span>
                      <span aria-hidden="true">·</span>
                      <span>{metadata.specific_subjects.join(', ')}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        {metadata.total_duration_minutes}m
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1.5 font-mono tabular-nums">
                      Disimpan: {new Date(item.savedAt).toLocaleString('id-ID')}
                    </div>
                  </button>

                  <div className="flex items-center justify-end gap-2 mt-2.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onDuplicateArchive(item)}
                      className="px-2 py-1 text-[11px] text-slate-600 hover:text-[#0068B5] inline-flex items-center gap-1"
                    >
                      <CopyPlus className="w-3.5 h-3.5" />
                      Duplikasi
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteArchive(item.id)}
                      className="px-2 py-1 text-[11px] text-slate-500 hover:text-rose-600 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
