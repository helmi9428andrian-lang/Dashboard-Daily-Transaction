import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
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

  const ringRadius = 15;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const clampedSave = Math.max(0, Math.min(100, saveRate));
  const ringOffset = ringCircumference * (1 - clampedSave / 100);

  return (
    <>
      <section
        aria-label="Ringkasan metrik keuangan"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        {/* 1. Soft Mint Income Tile */}
        <motion.button
          type="button"
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.985 }}
          transition={WORTHFUL_SPRING}
          onClick={() => setExpandedTile('income')}
          className="bento-card worthful-tile-mint p-5 text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-800/80 dark:text-emerald-300">
              Pemasukan
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 text-xl sm:text-2xl font-extrabold font-mono-num tabular-nums text-emerald-700 dark:text-emerald-300 truncate">
            <AnimatedNumber value={stats.i} formatter={formatRp} />
          </div>
          <div className="mt-2 flex items-center justify-between gap-1.5 text-xs text-emerald-900/65 dark:text-emerald-200/70">
            <span className="truncate">
              {stats.i ? `${Object.keys(stats.ci).length} sumber` : 'Belum ada catatan'}
              {dInc ? ` · ${dInc.text}` : ''}
            </span>
            <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          </div>
        </motion.button>

        {/* 2. Soft Blush Expense Tile */}
        <motion.button
          type="button"
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.985 }}
          transition={WORTHFUL_SPRING}
          onClick={() => setExpandedTile('expense')}
          className="bento-card worthful-tile-blush p-5 text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-rose-800/80 dark:text-rose-300">
              Pengeluaran
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 text-xl sm:text-2xl font-extrabold font-mono-num tabular-nums text-rose-700 dark:text-rose-300 truncate">
            <AnimatedNumber value={stats.e} formatter={formatRp} />
          </div>
          <div className="mt-2 flex items-center justify-between gap-1.5 text-xs text-rose-900/65 dark:text-rose-200/70">
            <span className="font-mono-num tabular-nums truncate">
              {formatCompactRp(avgDailyExpense)}/hari
              {dExp ? ` · ${dExp.text}` : ''}
            </span>
            <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          </div>
        </motion.button>

        {/* 3. Soft Sky Net Cashflow Tile */}
        <motion.button
          type="button"
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.985 }}
          transition={WORTHFUL_SPRING}
          onClick={() => setExpandedTile('net')}
          className="bento-card worthful-tile-sky p-5 text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-sky-900/80 dark:text-sky-300">
              Arus Kas Bersih
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <div
            className={`mt-2.5 text-xl sm:text-2xl font-extrabold font-mono-num tabular-nums truncate ${
              net >= 0
                ? 'text-neutral-950 dark:text-white'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {net < 0 ? '−' : ''}
            <AnimatedNumber value={Math.abs(net)} formatter={formatRp} />
          </div>
          <div className="mt-2 flex items-center justify-between gap-1.5 text-xs text-sky-950/65 dark:text-sky-200/70">
            <span className="font-mono-num tabular-nums truncate">
              {txCount} transaksi · {calendarDays} hari
              {dNet ? ` · ${dNet.text}` : ''}
            </span>
            <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          </div>
        </motion.button>

        {/* 4. Soft Amber Savings Tile with Animated Radial Progress Ring */}
        <motion.button
          type="button"
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.985 }}
          transition={WORTHFUL_SPRING}
          onClick={() => setExpandedTile('savings')}
          className="bento-card worthful-tile-amber p-5 text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-900/80 dark:text-amber-300">
              Rasio Tabungan
            </span>
            <div className="w-9 h-9 relative flex items-center justify-center shrink-0">
              <svg viewBox="0 0 38 38" className="w-9 h-9 -rotate-90" aria-hidden="true">
                <circle
                  cx="19"
                  cy="19"
                  r={ringRadius}
                  fill="none"
                  className="stroke-amber-900/10 dark:stroke-white/10"
                  strokeWidth="3.5"
                />
                <motion.circle
                  cx="19"
                  cy="19"
                  r={ringRadius}
                  fill="none"
                  stroke={saveRate >= 20 ? '#10B981' : saveRate > 0 ? '#F59E0B' : '#F43F5E'}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                />
              </svg>
              <PiggyBank className="w-3.5 h-3.5 absolute text-amber-700 dark:text-amber-300" />
            </div>
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-extrabold font-mono-num tabular-nums text-neutral-950 dark:text-white">
            {stats.i > 0 ? (
              <AnimatedNumber value={saveRate} formatter={(v) => `${v}%`} />
            ) : (
              '—'
            )}
          </div>
          <div className="mt-2 flex items-center justify-between gap-1.5 text-xs text-amber-950/65 dark:text-amber-200/70">
            <span className="truncate">
              {stats.i > 0
                ? saveRate >= 20
                  ? 'Sehat · di atas target 20%'
                  : 'Target ideal minimal 20%'
                : 'Belum ada pemasukan'}
            </span>
            <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          </div>
        </motion.button>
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
