import React from 'react';
import { motion } from 'motion/react';
import { Lightbulb } from 'lucide-react';
import type { CompareMode } from '../types/finance';
import { WORTHFUL_SPRING } from './WorthfulPrimitives';

interface InsightPanelProps {
  incomeInsights: string[];
  expenseInsights: string[];
  compareMode: CompareMode;
}

const COMPARE_LABELS: Record<CompareMode, string> = {
  prev: 'Dibanding periode sebelumnya',
  yoy: 'Dibanding tahun lalu',
  none: 'Tanpa pembanding',
};

export const InsightPanel: React.FC<InsightPanelProps> = ({
  incomeInsights,
  expenseInsights,
  compareMode,
}) => {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={WORTHFUL_SPRING}
      aria-label="Analisis ringkas periode"
      className="bento-card worthful-tile-lavender p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-300 flex items-center justify-center">
            <Lightbulb className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
            Sorotan Cerdas Arus Kas
          </h2>
        </div>
        <span className="text-xs text-neutral-600 dark:text-neutral-300">
          {COMPARE_LABELS[compareMode]}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
            Ringkasan Pemasukan
          </h3>
          {incomeInsights.length === 0 ? (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Belum ada pemasukan tercatat pada periode ini.
            </p>
          ) : (
            <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.07] text-[13px] text-neutral-700 dark:text-neutral-200 leading-relaxed">
              {incomeInsights.map((line, i) => (
                <li key={i} className="py-2 first:pt-0 last:pb-0">
                  {line}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2.5 md:border-l md:border-black/[0.06] md:dark:border-white/[0.08] md:pl-6">
          <h3 className="text-xs font-bold text-rose-700 dark:text-rose-400">
            Pola Pengeluaran
          </h3>
          <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.07] text-[13px] text-neutral-700 dark:text-neutral-200 leading-relaxed">
            {expenseInsights.map((line, i) => (
              <li key={i} className="py-2 first:pt-0 last:pb-0">
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </motion.section>
  );
};
