import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  Scale,
  X,
} from 'lucide-react';
import type { PeriodStats } from '../types/finance';
import { computeDelta } from '../utils/financeEngine';
import { formatCompactRp, formatRp } from '../utils/format';
import {
  AnimatedNumber,
  WORTHFUL_SHEET_SPRING,
  WORTHFUL_SPRING,
} from './WorthfulPrimitives';

interface KpiGridProps {
  stats: PeriodStats;
  compareStats: PeriodStats | null;
  calendarDays: number;
  txCount: number;
}

type KpiTileId = 'income' | 'expense' | 'net' | 'savings';

export const KpiGrid: React.FC<KpiGridProps> = ({
  stats,
  compareStats,
  calendarDays,
  txCount,
}) => {
  const [expandedTile, setExpandedTile] = useState<KpiTileId | null>(null);

  const net = stats.i - stats.e;
  const compareNet = compareStats ? compareStats.i - compareStats.e : undefined;
  const saveRate = stats.i > 0 ? Math.round((net / stats.i) * 100) : 0;

  const dInc = computeDelta(stats.i, compareStats?.i, true);
  const dExp = computeDelta(stats.e, compareStats?.e, false);
  const dNet = computeDelta(net, compareNet, true);

  const avgDailyExpense = calendarDays > 0 ? stats.e / calendarDays : 0;

  const topExpenseEntries = Object.entries(stats.ce)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const topIncomeEntries = Object.entries(stats.ci)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const ringRadius = 11;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const clampedSave = Math.max(0, Math.min(100, saveRate));
  const ringOffset = ringCircumference * (1 - clampedSave / 100);

  const totalFlow = stats.i + stats.e;
  const incomeRatio = totalFlow > 0 ? stats.i / totalFlow : 0;

  return (
    <>
      <section
        aria-label="Ringkasan metrik keuangan"
        className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 sm:gap-3.5"
      >
        {/* Combined Card 1: Pemasukan & Pengeluaran side-by-side */}
        <div className="bento-card rounded-[24px]! sm:rounded-[28px]! overflow-hidden flex flex-col">
          <div className="grid grid-cols-2 divide-x divide-black/[0.06] dark:divide-white/[0.07] flex-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.985 }}
              transition={WORTHFUL_SPRING}
              onClick={() => setExpandedTile('income')}
              title={formatRp(stats.i)}
              className="p-3.5 sm:p-5 text-left cursor-pointer hover:bg-emerald-500/[0.045] dark:hover:bg-emerald-400/[0.06] transition-colors min-w-0"
            >
              <div className="flex items-center gap-1.5">
                <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 inline-flex items-center justify-center shrink-0">
                  <ArrowDownLeft className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate">
                  Pemasukan
                </span>
              </div>
              <div className="mt-1.5 sm:mt-2 text-[15px] sm:text-xl font-extrabold font-mono-num tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
                <AnimatedNumber value={stats.i} formatter={formatRp} />
              </div>
              <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-neutral-500 dark:text-neutral-400 truncate">
                {stats.i ? `${Object.keys(stats.ci).length} sumber` : 'Belum ada'}
                {dInc ? ` · ${dInc.text}` : ''}
              </p>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.985 }}
              transition={WORTHFUL_SPRING}
              onClick={() => setExpandedTile('expense')}
              title={formatRp(stats.e)}
              className="p-3.5 sm:p-5 text-left cursor-pointer hover:bg-rose-500/[0.045] dark:hover:bg-rose-400/[0.06] transition-colors min-w-0"
            >
              <div className="flex items-center gap-1.5">
                <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 inline-flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate">
                  Pengeluaran
                </span>
              </div>
              <div className="mt-1.5 sm:mt-2 text-[15px] sm:text-xl font-extrabold font-mono-num tabular-nums text-rose-600 dark:text-rose-400 truncate">
                <AnimatedNumber value={stats.e} formatter={formatRp} />
              </div>
              <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs font-mono-num tabular-nums text-neutral-500 dark:text-neutral-400 truncate">
                {formatCompactRp(avgDailyExpense)}/hari
                {dExp ? ` · ${dExp.text}` : ''}
              </p>
            </motion.button>
          </div>

          {/* Subtle proportional income vs expense bar */}
          <div className="px-3.5 sm:px-5 pb-3 sm:pb-3.5">
            <div
              className={`h-1 rounded-full overflow-hidden ${
                totalFlow > 0
                  ? 'bg-rose-500/75 dark:bg-rose-400/75'
                  : 'bg-neutral-900/[0.06] dark:bg-white/[0.08]'
              }`}
            >
              {totalFlow > 0 && (
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: incomeRatio }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full w-full origin-left bg-emerald-500 dark:bg-emerald-400"
                />
              )}
            </div>
          </div>
        </div>

        {/* Combined Card 2: Arus Kas Bersih & Rasio Tabungan side-by-side */}
        <div className="bento-card rounded-[24px]! sm:rounded-[28px]! overflow-hidden grid grid-cols-2 divide-x divide-black/[0.06] dark:divide-white/[0.07]">
          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            transition={WORTHFUL_SPRING}
            onClick={() => setExpandedTile('net')}
            title={`${net < 0 ? '−' : ''}${formatRp(Math.abs(net))}`}
            className="p-3.5 sm:p-5 text-left cursor-pointer hover:bg-neutral-900/[0.025] dark:hover:bg-white/[0.035] transition-colors min-w-0"
          >
            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-sky-500/12 text-sky-700 dark:text-sky-400 inline-flex items-center justify-center shrink-0">
                <Scale className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </span>
              <span className="text-[11px] sm:text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate">
                Arus Kas Bersih
              </span>
            </div>
            <div
              className={`mt-1.5 sm:mt-2 text-[15px] sm:text-xl font-extrabold font-mono-num tabular-nums truncate ${
                net >= 0
                  ? 'text-neutral-950 dark:text-white'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {net < 0 ? '−' : ''}
              <AnimatedNumber value={Math.abs(net)} formatter={formatRp} />
            </div>
            <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs font-mono-num tabular-nums text-neutral-500 dark:text-neutral-400 truncate">
              {txCount} transaksi{dNet ? ` · ${dNet.text}` : ''}
            </p>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            transition={WORTHFUL_SPRING}
            onClick={() => setExpandedTile('savings')}
            className="p-3.5 sm:p-5 text-left cursor-pointer hover:bg-neutral-900/[0.025] dark:hover:bg-white/[0.035] transition-colors min-w-0"
          >
            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-400 inline-flex items-center justify-center shrink-0">
                <PiggyBank className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </span>
              <span className="text-[11px] sm:text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate">
                Rasio Tabungan
              </span>
            </div>
            <div className="mt-1.5 sm:mt-2 flex items-center gap-2">
              <span className="text-[15px] sm:text-xl font-extrabold font-mono-num tabular-nums text-neutral-950 dark:text-white">
                {stats.i > 0 ? (
                  <AnimatedNumber value={saveRate} formatter={(v) => `${v}%`} />
                ) : (
                  '—'
                )}
              </span>
              <svg viewBox="0 0 28 28" className="w-6 h-6 sm:w-7 sm:h-7 -rotate-90 shrink-0" aria-hidden="true">
                <circle
                  cx="14"
                  cy="14"
                  r={ringRadius}
                  fill="none"
                  className="stroke-neutral-900/10 dark:stroke-white/10"
                  strokeWidth="3"
                />
                <motion.circle
                  cx="14"
                  cy="14"
                  r={ringRadius}
                  fill="none"
                  stroke={saveRate >= 20 ? '#10B981' : saveRate > 0 ? '#F59E0B' : '#F43F5E'}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                />
              </svg>
            </div>
            <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-neutral-500 dark:text-neutral-400 truncate">
              {stats.i > 0
                ? saveRate >= 20
                  ? 'Di atas target 20%'
                  : 'Target ideal 20%'
                : 'Belum ada data'}
            </p>
          </motion.button>
        </div>
      </section>

      {/* Worthful Interactive Full-Insight Overlay Sheet for Tapped Tile */}
      <AnimatePresence>
        {expandedTile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setExpandedTile(null)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 36, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 28, scale: 0.96 }}
              transition={WORTHFUL_SHEET_SPRING}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg bento-card rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl max-h-[82vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                <div>
                  <h3 className="text-base font-extrabold text-neutral-950 dark:text-white">
                    {expandedTile === 'income'
                      ? 'Rincian Pemasukan Terbesar'
                      : expandedTile === 'expense'
                        ? 'Rincian Pengeluaran Terbesar'
                        : expandedTile === 'net'
                          ? 'Ringkasan Arus Kas Bersih'
                          : 'Analisis Rasio Tabungan'}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Detail cepat kategori pada periode aktif
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedTile(null)}
                  aria-label="Tutup rincian"
                  className="p-2 rounded-xl text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/[0.08]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {expandedTile === 'income' && (
                  topIncomeEntries.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-4 text-center">
                      Belum ada catatan pemasukan pada periode ini.
                    </p>
                  ) : (
                    topIncomeEntries.map(([cat, val]) => {
                      const pct = stats.i > 0 ? Math.round((val / stats.i) * 100) : 0;
                      return (
                        <div key={cat} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-neutral-900 dark:text-white">{cat}</span>
                            <span className="font-mono-num tabular-nums text-emerald-600 dark:text-emerald-400 font-bold">
                              {formatRp(val)} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-neutral-100 dark:bg-white/[0.06] overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.max(3, pct)}%` }}
                              transition={WORTHFUL_SPRING}
                              className="h-full rounded-full bg-emerald-500"
                            />
                          </div>
                        </div>
                      );
                    })
                  )
                )}

                {expandedTile === 'expense' && (
                  topExpenseEntries.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-4 text-center">
                      Belum ada catatan pengeluaran pada periode ini.
                    </p>
                  ) : (
                    topExpenseEntries.map(([cat, val]) => {
                      const pct = stats.e > 0 ? Math.round((val / stats.e) * 100) : 0;
                      return (
                        <div key={cat} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-neutral-900 dark:text-white">{cat}</span>
                            <span className="font-mono-num tabular-nums text-rose-600 dark:text-rose-400 font-bold">
                              {formatRp(val)} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-neutral-100 dark:bg-white/[0.06] overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.max(3, pct)}%` }}
                              transition={WORTHFUL_SPRING}
                              className="h-full rounded-full bg-rose-500"
                            />
                          </div>
                        </div>
                      );
                    })
                  )
                )}

                {(expandedTile === 'net' || expandedTile === 'savings') && (
                  <div className="space-y-2.5 text-xs">
                    <div className="flex justify-between py-2 border-b border-black/[0.05] dark:border-white/[0.06]">
                      <span className="text-neutral-500 dark:text-neutral-400">Total Pemasukan</span>
                      <span className="font-mono-num tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                        +{formatRp(stats.i)}
                      </span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-black/[0.05] dark:border-white/[0.06]">
                      <span className="text-neutral-500 dark:text-neutral-400">Total Pengeluaran</span>
                      <span className="font-mono-num tabular-nums font-bold text-rose-600 dark:text-rose-400">
                        −{formatRp(stats.e)}
                      </span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="font-bold text-neutral-950 dark:text-white">Selisih Bersih</span>
                      <span
                        className={`font-mono-num tabular-nums text-sm font-extrabold ${
                          net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {net < 0 ? '−' : '+'}
                        {formatRp(Math.abs(net))}
                      </span>
                    </div>
                    {stats.max && (
                      <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-white/[0.04] text-neutral-600 dark:text-neutral-300">
                        Pengeluaran tunggal terbesar: <strong className="text-neutral-950 dark:text-white">{formatRp(stats.max.amount)}</strong> ({stats.max.category})
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
