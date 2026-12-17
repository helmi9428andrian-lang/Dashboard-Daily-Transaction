import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, ChevronDown, SlidersHorizontal } from 'lucide-react';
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

const COMPARE_OPTIONS: { id: CompareMode; label: string; short: string }[] = [
  { id: 'prev', label: 'vs Periode Lalu', short: 'vs Lalu' },
  { id: 'yoy', label: 'vs Tahun Lalu (YoY)', short: 'vs YoY' },
  { id: 'none', label: 'Tanpa Pembanding', short: 'Off' },
];

export const PeriodToolbar: React.FC<PeriodToolbarProps> = ({
  preset,
  period,
  compareMode,
  onSelectPreset,
  onChangeRange,
  onChangeCompare,
}) => {
  const [expanded, setExpanded] = useState(false);

  const isCustomRange = preset === 'custom';
  const compareShort =
    COMPARE_OPTIONS.find((opt) => opt.id === compareMode)?.short ?? 'vs Lalu';
  const hasNonDefault = isCustomRange || compareMode !== 'prev';

  return (
    <section
      aria-label="Filter periode analisis"
      className="bento-card rounded-[24px]! p-1.5 sm:p-2"
    >
      {/* Single-row compact toolbar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1 sm:flex-initial min-w-0 flex items-center gap-0.5 p-0.5 rounded-full bg-neutral-100/90 dark:bg-white/[0.05] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,black_calc(100%-18px),transparent)] sm:[mask-image:none]">
          {PRESETS.map((item) => {
            const isActive = preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPreset(item.id)}
                className={`relative px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-neutral-950 dark:text-white'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="worthful-period-pill"
                    transition={WORTHFUL_SPRING}
                    className="absolute inset-0 rounded-full bg-white dark:bg-[#232328] shadow-xs"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-controls="period-toolbar-options"
          aria-label="Atur rentang tanggal dan pembanding"
          className={`shrink-0 inline-flex items-center gap-1.5 h-8 sm:h-9 px-3 sm:px-3.5 rounded-full text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            expanded
              ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
              : hasNonDefault
                ? 'bg-emerald-600/12 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300 hover:bg-emerald-600/18 dark:hover:bg-emerald-400/22'
                : 'bg-neutral-100/90 dark:bg-white/[0.06] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/75 dark:hover:bg-white/[0.11]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">
            {isCustomRange ? 'Kustom' : 'Filter'} · {compareShort}
          </span>
          <span className="sm:hidden">{isCustomRange ? 'Kustom' : 'Atur'}</span>
          <ChevronDown
            className={`hidden sm:block w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {/* Expandable custom date range & compare controls */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            id="period-toolbar-options"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="mt-2 pt-2.5 pb-1 px-1.5 sm:px-2 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs"
          >
            <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-100/85 dark:bg-white/[0.05] min-w-0">
                <Calendar className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                <input
                  type="date"
                  aria-label="Tanggal mulai"
                  value={period.from}
                  onChange={(e) => onChangeRange(e.target.value, period.to)}
                  className="bg-transparent text-xs font-mono-num text-neutral-800 dark:text-neutral-200 focus:outline-none w-full min-w-0"
                />
              </label>
              <span className="hidden sm:inline text-neutral-400">–</span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-100/85 dark:bg-white/[0.05] min-w-0">
                <Calendar className="sm:hidden w-3.5 h-3.5 text-neutral-400 shrink-0" />
                <input
                  type="date"
                  aria-label="Tanggal akhir"
                  value={period.to}
                  onChange={(e) => onChangeRange(period.from, e.target.value)}
                  className="bg-transparent text-xs font-mono-num text-neutral-800 dark:text-neutral-200 focus:outline-none w-full min-w-0"
                />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 shrink-0">
                Bandingkan
              </span>
              <select
                aria-label="Bandingkan periode"
                value={compareMode}
                onChange={(e) => onChangeCompare(e.target.value as CompareMode)}
                className="flex-1 sm:flex-none bg-neutral-100/85 dark:bg-white/[0.05] rounded-full px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-neutral-900/20 dark:focus:ring-white/25 cursor-pointer"
              >
                {COMPARE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
