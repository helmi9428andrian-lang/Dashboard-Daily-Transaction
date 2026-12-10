import React from 'react';
import { motion } from 'motion/react';
import { Calendar } from 'lucide-react';
import type { CompareMode, PeriodPreset, PeriodRange } from '../types/finance';
import { WORTHFUL_SPRING } from './WorthfulPrimitives';

interface PeriodToolbarProps {
  preset: PeriodPreset;
  period: PeriodRange;
  compareMode: CompareMode;
  onSelectPreset: (preset: PeriodPreset) => void;
  onChangeRange: (from: string, to: string) => void;
  onChangeCompare: (mode: CompareMode) => void;
}

const PRESETS: { id: PeriodPreset; label: string }[] = [
  { id: 'mtd', label: 'Bulan Ini' },
  { id: 'pm', label: 'Bulan Lalu' },
  { id: 'm3', label: '3 Bln' },
  { id: 'm6', label: '6 Bln' },
  { id: 'h1', label: 'Sem 1' },
  { id: 'h2', label: 'Sem 2' },
  { id: 'ytd', label: 'YTD' },
  { id: 'all', label: 'Semua' },
];

export const PeriodToolbar: React.FC<PeriodToolbarProps> = ({
  preset,
  period,
  compareMode,
  onSelectPreset,
  onChangeRange,
  onChangeCompare,
}) => {
  return (
    <section
      aria-label="Filter periode analisis"
      className="bento-card p-2.5 sm:px-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-neutral-100/90 dark:bg-white/[0.05]">
        {PRESETS.map((item) => {
          const isActive = preset === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPreset(item.id)}
              className={`relative px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'text-neutral-950 dark:text-white'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="worthful-period-pill"
                  transition={WORTHFUL_SPRING}
                  className="absolute inset-0 rounded-xl bg-white dark:bg-[#232328] shadow-xs"
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08]">
          <Calendar className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
          <input
            type="date"
            aria-label="Tanggal mulai"
            value={period.from}
            onChange={(e) => onChangeRange(e.target.value, period.to)}
            className="bg-transparent text-xs font-mono-num text-neutral-800 dark:text-neutral-200 focus:outline-none"
          />
          <span className="text-neutral-400">–</span>
          <input
            type="date"
            aria-label="Tanggal akhir"
            value={period.to}
            onChange={(e) => onChangeRange(period.from, e.target.value)}
            className="bg-transparent text-xs font-mono-num text-neutral-800 dark:text-neutral-200 focus:outline-none"
          />
        </div>

        <select
          aria-label="Bandingkan periode"
          value={compareMode}
          onChange={(e) => onChangeCompare(e.target.value as CompareMode)}
          className="bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] rounded-xl px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
        >
          <option value="prev">vs Periode Sebelumnya</option>
          <option value="yoy">vs Tahun Lalu (YoY)</option>
          <option value="none">Tanpa Pembanding</option>
        </select>
      </div>
    </section>
  );
};
