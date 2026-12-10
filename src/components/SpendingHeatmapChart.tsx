import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Pencil,
  Plus,
} from 'lucide-react';
import type { Transaction } from '../types/finance';
import { computeSpendingHeatmap, type HeatmapDayCell } from '../utils/financeEngine';
import {
  formatCompactRp,
  formatDateLabel,
  formatMonthLabel,
  formatRp,
  todayISO,
} from '../utils/format';
import { getWorthfulCategoryMeta, WORTHFUL_SPRING } from './WorthfulPrimitives';

interface SpendingHeatmapChartProps {
  cashflowRows: Transaction[];
  endDateISO?: string;
  onSelectDay: (date: string) => void;
  onEditTransaction?: (tx: Transaction) => void;
  onQuickAddDate?: (date: string) => void;
  activeFilterLabel?: string;
}

const DAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const LEVEL_COLORS = [
  'bg-neutral-100 dark:bg-white/[0.06] border-transparent',
  'bg-rose-100 dark:bg-rose-950/70 border-rose-200/70 dark:border-rose-900/50',
  'bg-rose-300 dark:bg-rose-800/80 border-rose-400/60 dark:border-rose-700/60',
  'bg-rose-500 dark:bg-rose-600 border-rose-600/50 dark:border-rose-500/60',
  'bg-rose-600 dark:bg-rose-500 border-rose-700/60 dark:border-rose-400/70',
];

type CalendarMode = 'calendar' | 'heatmap';

export const SpendingHeatmapChart: React.FC<SpendingHeatmapChartProps> = ({
  cashflowRows,
  endDateISO,
  onSelectDay,
  onEditTransaction,
  onQuickAddDate,
  activeFilterLabel,
}) => {
  const [viewMode, setViewMode] = useState<CalendarMode>('calendar');
  const [hoveredCell, setHoveredCell] = useState<HeatmapDayCell | null>(null);
  const today = todayISO();

  const defaultMonth = useMemo(() => {
    if (endDateISO && endDateISO.length >= 7) return endDateISO.slice(0, 7);
    if (cashflowRows.length > 0) {
      const sorted = cashflowRows.map((r) => r.date).sort();
      return sorted[sorted.length - 1].slice(0, 7);
    }
    return today.slice(0, 7);
  }, [endDateISO, cashflowRows, today]);

  const [calMonth, setCalMonth] = useState<string>(defaultMonth);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const activeCalMonth = calMonth || defaultMonth;

  const shiftMonth = (delta: number) => {
    const [yStr, mStr] = activeCalMonth.split('-');
    const d = new Date(Date.UTC(parseInt(yStr, 10), parseInt(mStr, 10) - 1 + delta, 1));
    setCalMonth(d.toISOString().slice(0, 7));
    setSelectedDay(null);
  };

  const jumpToToday = () => {
    setCalMonth(today.slice(0, 7));
    setSelectedDay(today);
  };

  const heatmap = useMemo(
    () => computeSpendingHeatmap(cashflowRows, endDateISO, 18),
    [cashflowRows, endDateISO]
  );

  // Build Worthful 7-column monthly calendar grid
  const monthGrid = useMemo(() => {
    const [yStr, mStr] = activeCalMonth.split('-');
    const year = parseInt(yStr, 10);
    const month = parseInt(mStr, 10);
    const firstDate = new Date(Date.UTC(year, month - 1, 1));
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const startDow = (firstDate.getUTCDay() + 6) % 7; // Mon=0..Sun=6

    const byDate = new Map<string, { income: number; expense: number; txs: Transaction[] }>();
    for (const tx of cashflowRows) {
      if (!tx.date.startsWith(activeCalMonth)) continue;
      const cur = byDate.get(tx.date) || { income: 0, expense: 0, txs: [] };
      if (tx.type === 1) cur.income += tx.amount;
      else cur.expense += tx.amount;
      cur.txs.push(tx);
      byDate.set(tx.date, cur);
    }

    let maxExp = 1;
    byDate.forEach((v) => {
      if (v.expense > maxExp) maxExp = v.expense;
    });

    const cells: (null | {
      dayNum: number;
      dateISO: string;
      income: number;
      expense: number;
      txs: Transaction[];
      intensity: number;
    })[] = [];

    for (let i = 0; i < startDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const dateISO = `${activeCalMonth}-${String(d).padStart(2, '0')}`;
      const entry = byDate.get(dateISO);
      const expense = entry?.expense || 0;
      const income = entry?.income || 0;
      const txs = entry?.txs || [];
      const intensity =
        expense <= 0
          ? 0
          : expense <= maxExp * 0.25
            ? 1
            : expense <= maxExp * 0.5
              ? 2
              : expense <= maxExp * 0.78
                ? 3
                : 4;
      cells.push({ dayNum: d, dateISO, income, expense, txs, intensity });
    }

    const monthIncome = Array.from(byDate.values()).reduce((s, v) => s + v.income, 0);
    const monthExpense = Array.from(byDate.values()).reduce((s, v) => s + v.expense, 0);
    const activeDayCount = byDate.size;

    return { cells, byDate, monthIncome, monthExpense, activeDayCount };
  }, [activeCalMonth, cashflowRows]);

  const selectedDayInfo = selectedDay ? monthGrid.byDate.get(selectedDay) : null;
  const monthNet = monthGrid.monthIncome - monthGrid.monthExpense;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={WORTHFUL_SPRING}
      aria-label="Kalender belanja dan peta panas pengeluaran harian"
      className="bento-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-2xl bg-neutral-100 dark:bg-white/[0.08] text-neutral-900 dark:text-white flex items-center justify-center shrink-0 mt-0.5">
            {viewMode === 'calendar' ? (
              <CalendarDays className="w-4 h-4" />
            ) : (
              <Flame className="w-4 h-4 text-rose-500" />
            )}
          </div>
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-neutral-950 dark:text-white">
              {viewMode === 'calendar'
                ? `Kalender · ${formatMonthLabel(activeCalMonth)}`
                : 'Peta Panas Pengeluaran Harian'}
              {activeFilterLabel ? ` · ${activeFilterLabel}` : ''}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono-num tabular-nums">
              {viewMode === 'calendar' ? (
                <>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    +{formatCompactRp(monthGrid.monthIncome)}
                  </span>
                  <span className="mx-1.5 text-neutral-300 dark:text-neutral-600">·</span>
                  <span className="text-rose-600 dark:text-rose-400 font-semibold">
                    −{formatCompactRp(monthGrid.monthExpense)}
                  </span>
                  <span className="mx-1.5 text-neutral-300 dark:text-neutral-600">·</span>
                  <span className="font-bold text-neutral-800 dark:text-neutral-200">
                    Netto {monthNet >= 0 ? '+' : '−'}
                    {formatCompactRp(Math.abs(monthNet))}
                  </span>
                </>
              ) : (
                <>
                  {heatmap.activeDays} hari belanja · Total{' '}
                  {formatCompactRp(heatmap.totalSpent)}
                  {heatmap.maxDayAmount > 0
                    ? ` · Puncak ${formatDateLabel(heatmap.maxDayDate)} (${formatCompactRp(heatmap.maxDayAmount)})`
                    : ''}
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'calendar' && (
            <>
              {activeCalMonth !== today.slice(0, 7) && (
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="px-2.5 py-1.5 text-xs font-bold rounded-xl bg-neutral-100 dark:bg-white/[0.06] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200/80 dark:hover:bg-white/[0.12] transition-colors whitespace-nowrap"
                >
                  Hari Ini
                </button>
              )}

              <div className="inline-flex items-center gap-0.5 rounded-xl bg-neutral-100/90 dark:bg-white/[0.06] p-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Bulan sebelumnya"
                  className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-white/10 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2.5 text-xs font-bold text-neutral-950 dark:text-white whitespace-nowrap min-w-[84px] text-center">
                  {formatMonthLabel(activeCalMonth)}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Bulan berikutnya"
                  className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-white/10 transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}

          {/* Sliding Worthful View Switcher */}
          <div className="inline-flex p-1 rounded-xl bg-neutral-100/90 dark:bg-white/[0.06]">
            {(
              [
                ['calendar', 'Kalender'],
                ['heatmap', 'Peta Panas'],
              ] as const
            ).map(([k, lbl]) => {
              const isAct = viewMode === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setViewMode(k)}
                  className={`relative px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    isAct
                      ? 'text-neutral-950 dark:text-white'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                  }`}
                >
                  {isAct && (
                    <motion.span
                      layoutId="worthful-calendar-mode-pill"
                      transition={WORTHFUL_SPRING}
                      className="absolute inset-0 rounded-lg bg-white dark:bg-[#232328] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{lbl}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {viewMode === 'calendar' ? (
          <motion.div
            key={`cal-${activeCalMonth}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {/* Mon–Sun header */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2">
              {DAY_LABELS.map((d, idx) => (
                <div
                  key={d}
                  className={`text-center text-[11px] font-bold py-1 ${
                    idx >= 5
                      ? 'text-neutral-400 dark:text-neutral-500'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {d}
                </div>
              ))}
            </div>

            {/* Clean Apple / Worthful Day Cells */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {monthGrid.cells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="h-[58px] sm:h-[72px]" />;
                }

                const hasTx = cell.txs.length > 0;
                const isSelected = selectedDay === cell.dateISO;
                const isToday = cell.dateISO === today;

                const tileSurface = isSelected
                  ? 'bg-neutral-950/[0.06] dark:bg-white/[0.11] border-neutral-950 dark:border-white ring-1 ring-neutral-950/30 dark:ring-white/30'
                  : cell.intensity >= 3
                    ? 'bg-rose-50/90 dark:bg-rose-500/15 border-rose-200/70 dark:border-rose-500/30'
                    : hasTx
                      ? 'bg-white dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] hover:border-black/[0.14] dark:hover:border-white/[0.18]'
                      : 'bg-neutral-50/70 dark:bg-white/[0.015] border-transparent hover:bg-neutral-100/80 dark:hover:bg-white/[0.04]';

                return (
                  <motion.button
                    key={cell.dateISO}
                    type="button"
                    whileHover={{ scale: 1.025, y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    transition={WORTHFUL_SPRING}
                    onClick={() =>
                      setSelectedDay((prev) =>
                        prev === cell.dateISO ? null : cell.dateISO
                      )
                    }
                    className={`relative h-[58px] sm:h-[72px] rounded-2xl border p-1.5 sm:p-2 flex flex-col justify-between text-left transition-colors cursor-pointer ${tileSurface}`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-mono-num tabular-nums font-bold ${
                          isToday
                            ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                            : hasTx
                              ? 'text-neutral-900 dark:text-white'
                              : 'text-neutral-400 dark:text-neutral-500'
                        }`}
                      >
                        {cell.dayNum}
                      </span>

                      {hasTx && (
                        <div className="flex items-center gap-0.5 pr-0.5">
                          {cell.income > 0 && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                              aria-hidden="true"
                            />
                          )}
                          {cell.expense > 0 && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-rose-500"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      )}
                    </div>

                    {/* Clean flow amounts */}
                    <div className="w-full space-y-0.5 overflow-hidden">
                      {cell.income > 0 && (
                        <div className="text-[9px] sm:text-[10px] font-bold text-emerald-600 dark:text-emerald-400 font-mono-num tabular-nums truncate leading-tight">
                          +{formatCompactRp(cell.income)}
                        </div>
                      )}
                      {cell.expense > 0 && (
                        <div className="text-[9px] sm:text-[10px] font-bold text-rose-600 dark:text-rose-400 font-mono-num tabular-nums truncate leading-tight">
                          −{formatCompactRp(cell.expense)}
                        </div>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* Expandable Worthful Selected Day Sheet */}
            <AnimatePresence>
              {selectedDay && (
                <motion.div
                  key={`drawer-${selectedDay}`}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-neutral-950 dark:text-white">
                          {formatDateLabel(selectedDay)}
                        </h3>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono-num tabular-nums">
                          {selectedDayInfo
                            ? `${selectedDayInfo.txs.length} transaksi · Masuk +${formatRp(
                                selectedDayInfo.income
                              )} · Keluar −${formatRp(selectedDayInfo.expense)}`
                            : 'Belum ada transaksi pada tanggal ini'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {onQuickAddDate && (
                          <button
                            type="button"
                            onClick={() => onQuickAddDate(selectedDay)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-xs font-bold hover:opacity-90 transition-opacity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Catat di Tanggal Ini</span>
                          </button>
                        )}
                        {selectedDayInfo && (
                          <button
                            type="button"
                            onClick={() => onSelectDay(selectedDay)}
                            className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-white/[0.07] text-xs font-bold text-neutral-900 dark:text-white hover:bg-neutral-200/80 dark:hover:bg-white/[0.12] transition-colors"
                          >
                            Buka di Buku Kas →
                          </button>
                        )}
                      </div>
                    </div>

                    {selectedDayInfo && selectedDayInfo.txs.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[...selectedDayInfo.txs]
                          .sort((a, b) => (a.time < b.time ? 1 : -1))
                          .map((tx) => {
                            const { Icon, box } = getWorthfulCategoryMeta(
                              tx.category,
                              tx.type
                            );
                            return (
                              <div
                                key={tx.id}
                                className="rounded-2xl bg-neutral-50/90 dark:bg-white/[0.04] border border-black/[0.04] dark:border-white/[0.06] px-3 py-2.5 flex items-center justify-between gap-2.5"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div
                                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${box}`}
                                  >
                                    <Icon className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-neutral-950 dark:text-white truncate">
                                      {tx.category}
                                      {tx.subcategory ? ` · ${tx.subcategory}` : ''}
                                    </div>
                                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                                      {tx.account}
                                      {tx.note ? ` · ${tx.note}` : ''}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span
                                    className={`font-mono-num tabular-nums text-xs font-extrabold ${
                                      tx.type === 1
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-rose-600 dark:text-rose-400'
                                    }`}
                                  >
                                    {tx.type === 1 ? '+' : '−'}
                                    {formatRp(tx.amount)}
                                  </span>
                                  {onEditTransaction && (
                                    <button
                                      type="button"
                                      onClick={() => onEditTransaction(tx)}
                                      aria-label="Edit transaksi"
                                      className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-white dark:hover:bg-white/10 transition-colors"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ) : (
          <motion.div
            key="heatmap-matrix"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            <div className="flex items-center justify-between mb-3 text-xs">
              {hoveredCell ? (
                <div className="font-mono-num tabular-nums">
                  <span className="font-semibold text-neutral-950 dark:text-white">
                    {formatDateLabel(hoveredCell.date)}
                  </span>
                  <span className="text-neutral-400 mx-1.5">·</span>
                  <span
                    className={
                      hoveredCell.amount > 0
                        ? 'font-bold text-rose-600 dark:text-rose-400'
                        : 'text-neutral-500 dark:text-neutral-400'
                    }
                  >
                    {hoveredCell.amount > 0
                      ? `${formatRp(hoveredCell.amount)} (${hoveredCell.txCount}x)`
                      : 'Tanpa pengeluaran'}
                  </span>
                </div>
              ) : (
                <span className="text-neutral-500 dark:text-neutral-400">
                  Arahkan kursor atau klik kotak tanggal untuk melompat ke hari transaksi
                </span>
              )}

              <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                <span>Rendah</span>
                {[0, 1, 2, 3, 4].map((lvl) => (
                  <span
                    key={lvl}
                    className={`w-3 h-3 rounded-[4px] border ${LEVEL_COLORS[lvl]}`}
                    aria-hidden="true"
                  />
                ))}
                <span>Tinggi</span>
              </div>
            </div>

            <div className="overflow-x-auto pb-1">
              <div className="min-w-[600px]">
                <div className="flex items-center gap-1.5 mb-1.5 pl-8">
                  {heatmap.weeks.map((wk) => (
                    <div
                      key={wk.weekIndex}
                      className="flex-1 min-w-[18px] text-[10px] font-medium text-neutral-400 dark:text-neutral-500 truncate"
                    >
                      {wk.monthLabel}
                    </div>
                  ))}
                </div>

                <div className="flex gap-1.5">
                  <div className="flex flex-col justify-between py-0.5 w-6 shrink-0">
                    {DAY_LABELS.map((d, i) => (
                      <span
                        key={d}
                        className={`text-[10px] leading-none text-neutral-400 dark:text-neutral-500 h-4 flex items-center ${
                          i % 2 === 1 ? 'opacity-0' : ''
                        }`}
                      >
                        {d}
                      </span>
                    ))}
                  </div>

                  <div className="flex-1 grid grid-cols-[repeat(18,minmax(0,1fr))] gap-1.5">
                    {heatmap.weeks.map((wk) => (
                      <div key={wk.weekIndex} className="flex flex-col gap-1.5">
                        {wk.days.map((cell) => {
                          const isClickable = cell.inRange && cell.txCount > 0;
                          return (
                            <motion.button
                              key={cell.date}
                              type="button"
                              disabled={!isClickable}
                              whileHover={isClickable ? { scale: 1.28 } : undefined}
                              whileTap={isClickable ? { scale: 0.9 } : undefined}
                              transition={WORTHFUL_SPRING}
                              onClick={() => isClickable && onSelectDay(cell.date)}
                              onMouseEnter={() => cell.inRange && setHoveredCell(cell)}
                              onMouseLeave={() => setHoveredCell(null)}
                              title={
                                cell.inRange
                                  ? `${formatDateLabel(cell.date)}: ${
                                      cell.amount > 0 ? formatRp(cell.amount) : 'Rp0'
                                    }`
                                  : undefined
                              }
                              aria-label={`${formatDateLabel(cell.date)} ${formatRp(cell.amount)}`}
                              className={`h-4 w-full rounded-[5px] border ${
                                !cell.inRange
                                  ? 'opacity-20 bg-neutral-100 dark:bg-white/[0.03] border-transparent cursor-default'
                                  : `${LEVEL_COLORS[cell.level]} ${
                                      isClickable
                                        ? 'cursor-pointer hover:ring-2 hover:ring-rose-500/40'
                                        : 'cursor-default'
                                    }`
                              }`}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
};
