import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  PiggyBank,
  Receipt,
  Scale,
  X,
} from 'lucide-react';
import type { PeriodStats } from '../types/finance';
import type { PeriodBillSummary } from '../utils/ebill';
import { computeDelta } from '../utils/financeEngine';
import {
  formatCompactRp,
  formatDateLabel,
  formatRp,
  formatSignedRp,
} from '../utils/format';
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
  billSummary: PeriodBillSummary;
  isCurrentMonthBillWindow?: boolean;
  onOpenEBills?: () => void;
}

type KpiTileId = 'income' | 'expense' | 'net' | 'savings' | 'bills';

function formatBillPct(pct: number): string {
  if (pct <= 0) return '0%';
  if (pct < 0.1) return '<0,1%';
  if (pct < 10) return `${pct.toFixed(1).replace('.', ',')}%`;
  return `${Math.round(pct)}%`;
}

export const KpiGrid: React.FC<KpiGridProps> = ({
  stats,
  compareStats,
  calendarDays,
  txCount,
  billSummary,
  isCurrentMonthBillWindow = false,
  onOpenEBills,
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

  const billRatioPct = stats.i > 0 ? (billSummary.total / stats.i) * 100 : null;
  const rawPaidPct = stats.i > 0 ? (billSummary.paidTotal / stats.i) * 100 : 0;
  const rawUnpaidPct = stats.i > 0 ? (billSummary.unpaidTotal / stats.i) * 100 : 0;
  const billBarScale = rawPaidPct + rawUnpaidPct > 100 ? 100 / (rawPaidPct + rawUnpaidPct) : 1;
  const paidBarWidth = rawPaidPct > 0 ? Math.max(1.5, rawPaidPct * billBarScale) : 0;
  const unpaidBarWidth =
    rawUnpaidPct > 0 ? Math.min(100 - paidBarWidth, Math.max(1.5, rawUnpaidPct * billBarScale)) : 0;

  const billToneClass =
    billRatioPct === null
      ? 'text-neutral-400 dark:text-neutral-500'
      : billRatioPct > 50
        ? 'text-rose-600 dark:text-rose-400'
        : billRatioPct > 30
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-emerald-700 dark:text-emerald-400';

  const unpaidBarClass =
    billRatioPct !== null && billRatioPct > 50
      ? 'bg-rose-500 dark:bg-rose-400'
      : billRatioPct !== null && billRatioPct > 30
        ? 'bg-amber-500 dark:bg-amber-400'
        : 'bg-violet-500 dark:bg-violet-400';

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

        {/* Slim E-Bill share vs income strip */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.992 }}
          transition={WORTHFUL_SPRING}
          onClick={() => setExpandedTile('bills')}
          className="lg:col-span-2 bento-card rounded-[24px]! sm:rounded-[28px]! px-3.5 sm:px-5 pt-3 sm:pt-3.5 pb-2.5 sm:pb-3 text-left cursor-pointer hover:bg-neutral-900/[0.02] dark:hover:bg-white/[0.03] transition-colors flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-violet-500/12 text-violet-700 dark:text-violet-300 inline-flex items-center justify-center shrink-0">
                <Receipt className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span className="text-[11px] sm:text-xs font-bold text-neutral-900 dark:text-white shrink-0">
                    Porsi E-Bill
                  </span>
                  <span className="text-[10px] sm:text-[11px] text-neutral-400 dark:text-neutral-500 truncate">
                    dari uang masuk
                  </span>
                </div>
                <p className="text-[10px] sm:text-xs font-mono-num tabular-nums text-neutral-500 dark:text-neutral-400 truncate">
                  {billSummary.count > 0 ? (
                    <>
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                        {formatRp(billSummary.total)}
                      </span>
                      {stats.i > 0
                        ? ` / ${formatCompactRp(stats.i)}`
                        : ' · belum ada uang masuk'}
                      {billSummary.paidCount === billSummary.count
                        ? ' · semua lunas'
                        : billSummary.paidCount > 0
                          ? ` · ${billSummary.paidCount}/${billSummary.count} lunas`
                          : ` · ${billSummary.unpaidCount} belum bayar`}
                    </>
                  ) : (
                    `Belum ada tagihan ${isCurrentMonthBillWindow ? 'bulan ini' : 'periode ini'}`
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span className={`text-[15px] sm:text-xl font-extrabold font-mono-num tabular-nums ${billToneClass}`}>
                {billRatioPct !== null ? (
                  billRatioPct > 0 && billRatioPct < 0.1 ? (
                    '<0,1%'
                  ) : (
                    <AnimatedNumber
                      value={Math.round(billRatioPct * 10)}
                      formatter={(tenths) => formatBillPct(tenths / 10)}
                    />
                  )
                ) : (
                  '—'
                )}
              </span>
              <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
            </div>
          </div>

          <div className="h-1 rounded-full bg-neutral-900/[0.06] dark:bg-white/[0.08] overflow-hidden flex">
            {paidBarWidth > 0 && (
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="h-full origin-left bg-emerald-500 dark:bg-emerald-400"
                style={{ width: `${paidBarWidth}%` }}
              />
            )}
            {unpaidBarWidth > 0 && (
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className={`h-full origin-left ${unpaidBarClass}`}
                style={{ width: `${unpaidBarWidth}%` }}
              />
            )}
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
                          : expandedTile === 'bills'
                            ? 'Porsi E-Bill vs Uang Masuk'
                            : 'Analisis Rasio Tabungan'}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {expandedTile === 'bills'
                      ? isCurrentMonthBillWindow
                        ? 'Tagihan sepanjang bulan ini dibanding pemasukan berjalan'
                        : 'Tagihan pada periode aktif dibanding total pemasukan'
                      : 'Detail cepat kategori pada periode aktif'}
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

                {expandedTile === 'bills' && (
                  <div className="space-y-3 text-xs">
                    <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                      <div className="flex justify-between py-2">
                        <span className="text-neutral-500 dark:text-neutral-400">
                          Total Uang Masuk
                        </span>
                        <span className="font-mono-num tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          {formatRp(stats.i)}
                        </span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span className="text-neutral-500 dark:text-neutral-400">
                          Total E-Bill ({billSummary.count})
                        </span>
                        <span className="font-mono-num tabular-nums font-bold text-neutral-950 dark:text-white">
                          {formatRp(billSummary.total)}
                          {billRatioPct !== null && (
                            <span className={`ml-1.5 ${billToneClass}`}>
                              ({formatBillPct(billRatioPct)})
                            </span>
                          )}
                        </span>
                      </div>
                      {billSummary.count > 0 && (
                        <>
                          <div className="flex justify-between py-2">
                            <span className="text-neutral-500 dark:text-neutral-400">
                              Sudah Dibayar ({billSummary.paidCount})
                            </span>
                            <span className="font-mono-num tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatRp(billSummary.paidTotal)}
                            </span>
                          </div>
                          <div className="flex justify-between py-2">
                            <span className="text-neutral-500 dark:text-neutral-400">
                              Belum Dibayar ({billSummary.unpaidCount})
                            </span>
                            <span className="font-mono-num tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                              {formatRp(billSummary.unpaidTotal)}
                            </span>
                          </div>
                        </>
                      )}
                      {stats.i > 0 && (
                        <div className="flex justify-between py-2">
                          <span className="font-bold text-neutral-950 dark:text-white">
                            Sisa Setelah E-Bill
                          </span>
                          <span
                            className={`font-mono-num tabular-nums text-sm font-extrabold ${
                              stats.i - billSummary.total >= 0
                                ? 'text-neutral-950 dark:text-white'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {formatSignedRp(stats.i - billSummary.total)}
                          </span>
                        </div>
                      )}
                    </div>

                    {billSummary.items.length > 0 ? (
                      <div className="pt-1 border-t border-black/[0.06] dark:border-white/[0.08]">
                        <p className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1.5">
                          Daftar Tagihan
                        </p>
                        <div className="max-h-52 overflow-y-auto divide-y divide-black/[0.045] dark:divide-white/[0.055]">
                          {billSummary.items.map((item) => {
                            const itemPct =
                              stats.i > 0 ? (item.bill.amount / stats.i) * 100 : null;
                            return (
                              <div
                                key={`${item.bill.id}-${item.date}-${item.paid ? 1 : 0}`}
                                className="py-2 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-neutral-900 dark:text-white truncate">
                                    {item.bill.title}
                                  </p>
                                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                                    {formatDateLabel(item.date)} ·{' '}
                                    <span
                                      className={
                                        item.paid
                                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                          : 'text-amber-600 dark:text-amber-400 font-semibold'
                                      }
                                    >
                                      {item.paid ? 'Lunas' : 'Belum bayar'}
                                    </span>
                                  </p>
                                </div>
                                <div className="text-right font-mono-num tabular-nums shrink-0">
                                  <p className="font-bold text-neutral-900 dark:text-white">
                                    {formatRp(item.bill.amount)}
                                  </p>
                                  {itemPct !== null && (
                                    <p className="text-[10px] text-neutral-400 dark:text-neutral-500">
                                      {formatBillPct(itemPct)}
                                    </p>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 py-3 text-center">
                        Belum ada tagihan E-Bill yang tercatat pada rentang ini.
                      </p>
                    )}

                    {onOpenEBills && (
                      <div className="pt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setExpandedTile(null);
                            onOpenEBills();
                          }}
                          className="px-4 py-2 text-xs font-bold rounded-full bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors cursor-pointer"
                        >
                          {billSummary.count > 0 ? 'Kelola E-Bill' : 'Tambah E-Bill'}
                        </button>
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
