import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronDown,
  ChevronRight,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import type { DaySummary, Transaction } from '../types/finance';
import { formatDateLabel, formatRp } from '../utils/format';
import { getWorthfulCategoryMeta, WORTHFUL_SPRING } from './WorthfulPrimitives';

interface DailyLedgerProps {
  days: DaySummary[];
  expandedDays: Record<string, boolean>;
  onToggleDay: (date: string) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
  highlightedDay?: string | null;
}

type GroupViewMode = 'date' | 'category';

interface CategoryBucket {
  key: string;
  category: string;
  type: number;
  total: number;
  tx: Transaction[];
  sharePct: number;
}

export const DailyLedger: React.FC<DailyLedgerProps> = ({
  days,
  expandedDays,
  onToggleDay,
  onEdit,
  onDelete,
  highlightedDay,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [groupMode, setGroupMode] = useState<GroupViewMode>('date');
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  const [limit, setLimit] = useState(40);

  const filteredDays = useMemo(() => {
    const q = search.trim().toLowerCase();
    const reversed = [...days].reverse();

    return reversed
      .map((day) => {
        const filteredTx = day.tx.filter((tx) => {
          if (typeFilter === 'income' && tx.type !== 1) return false;
          if (typeFilter === 'expense' && tx.type !== 0) return false;
          if (!q) return true;
          return (
            tx.category.toLowerCase().includes(q) ||
            tx.subcategory.toLowerCase().includes(q) ||
            tx.account.toLowerCase().includes(q) ||
            tx.note.toLowerCase().includes(q)
          );
        });
        if (filteredTx.length === 0) return null;

        let i = 0;
        let e = 0;
        filteredTx.forEach((tx) => {
          if (tx.type === 1) i += tx.amount;
          else e += tx.amount;
        });

        return {
          d: day.d,
          n: filteredTx.length,
          i,
          e,
          tx: filteredTx,
        };
      })
      .filter((x): x is DaySummary => x !== null);
  }, [days, search, typeFilter]);

  const categoryBuckets = useMemo<CategoryBucket[]>(() => {
    const map = new Map<string, { category: string; type: number; total: number; tx: Transaction[] }>();
    let grandTotalExpense = 0;
    let grandTotalIncome = 0;

    for (const day of filteredDays) {
      for (const tx of day.tx) {
        const cat = tx.category || 'Tanpa kategori';
        const key = `${tx.type}|${cat}`;
        const cur = map.get(key) || { category: cat, type: tx.type, total: 0, tx: [] };
        cur.total += tx.amount;
        cur.tx.push(tx);
        map.set(key, cur);
        if (tx.type === 1) grandTotalIncome += tx.amount;
        else grandTotalExpense += tx.amount;
      }
    }

    return Array.from(map.entries())
      .map(([key, v]) => {
        const denom = v.type === 1 ? grandTotalIncome : grandTotalExpense;
        const sharePct = denom > 0 ? (v.total / denom) * 100 : 0;
        return {
          key,
          category: v.category,
          type: v.type,
          total: v.total,
          tx: [...v.tx].sort((a, b) =>
            `${b.date}${b.time || '00:00'}`.localeCompare(`${a.date}${a.time || '00:00'}`)
          ),
          sharePct,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [filteredDays]);

  const visibleDays = filteredDays.slice(0, limit);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={WORTHFUL_SPRING}
      className="bento-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.06] dark:border-white/[0.07]">
        <div>
          <h2 className="text-base font-extrabold tracking-tight text-neutral-950 dark:text-white">
            {groupMode === 'date' ? 'Buku Kas Harian' : 'Daftar Transaksi per Kategori'}
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono-num tabular-nums">
            {groupMode === 'date'
              ? `${filteredDays.length} hari aktif · Klik tanggal untuk membuka rincian`
              : `${categoryBuckets.length} kategori · Klik kategori untuk membuka rincian transaksi`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kategori, akun, catatan…"
              className="pl-8 pr-3 py-1.5 text-xs bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] rounded-xl text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white w-48 sm:w-52"
            />
          </div>

          {/* Group by Date vs Category toggle */}
          <div className="inline-flex p-1 rounded-xl bg-neutral-100/90 dark:bg-white/[0.05]">
            {(
              [
                ['date', 'Tanggal'],
                ['category', 'Kategori'],
              ] as const
            ).map(([k, lbl]) => {
              const act = groupMode === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setGroupMode(k)}
                  className={`relative px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    act
                      ? 'text-neutral-950 dark:text-white'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {act && (
                    <motion.span
                      layoutId="worthful-ledger-group-pill"
                      transition={WORTHFUL_SPRING}
                      className="absolute inset-0 rounded-lg bg-white dark:bg-[#232328] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{lbl}</span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex p-1 rounded-xl bg-neutral-100/90 dark:bg-white/[0.05]">
            {(
              [
                ['all', 'Semua'],
                ['income', 'Masuk'],
                ['expense', 'Keluar'],
              ] as const
            ).map(([k, lbl]) => {
              const act = typeFilter === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTypeFilter(k)}
                  className={`relative px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    act
                      ? 'text-neutral-950 dark:text-white'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {act && (
                    <motion.span
                      layoutId="worthful-ledger-type-pill"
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

      {filteredDays.length === 0 ? (
        <div className="py-12 text-center text-sm text-neutral-500 dark:text-neutral-400">
          Tidak ada transaksi yang sesuai filter pada periode ini.
        </div>
      ) : groupMode === 'category' ? (
        <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06] pt-1">
          {categoryBuckets.map((bucket) => {
            const isOpen = !!expandedCats[bucket.key];
            const { Icon, box, tint } = getWorthfulCategoryMeta(
              bucket.category,
              bucket.type
            );
            return (
              <div key={bucket.key} className="py-1">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setExpandedCats((prev) => ({
                      ...prev,
                      [bucket.key]: !prev[bucket.key],
                    }))
                  }
                  className={`w-full py-3 px-2.5 sm:px-3 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors ${
                    isOpen
                      ? 'bg-neutral-100/90 dark:bg-white/[0.07]'
                      : 'hover:bg-neutral-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${box}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-neutral-950 dark:text-white truncate">
                          {bucket.category}
                        </span>
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono-num tabular-nums shrink-0">
                          · {bucket.tx.length} tx · {bucket.sharePct.toFixed(1).replace('.', ',')}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full max-w-[260px] rounded-full bg-neutral-200/70 dark:bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(3, Math.min(100, bucket.sharePct))}%`,
                            backgroundColor: tint,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`font-mono-num tabular-nums text-xs sm:text-sm font-extrabold ${
                        bucket.type === 1
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {bucket.type === 1 ? '+' : '−'}
                      {formatRp(bucket.total)}
                    </span>
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-neutral-900 dark:text-white" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-neutral-400" />
                    )}
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="pl-4 sm:pl-12 pr-2 py-2 space-y-1.5">
                        {bucket.tx.map((tx) => {
                          const headline =
                            tx.subcategory?.trim() || tx.note?.trim() || tx.category;
                          return (
                            <div
                              key={tx.id}
                              className="py-2.5 px-3 rounded-2xl bg-neutral-50/90 dark:bg-white/[0.03] hover:bg-neutral-100/90 dark:hover:bg-white/[0.06] flex items-center justify-between gap-3 transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-neutral-950 dark:text-white truncate">
                                  {headline}
                                </div>
                                <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                                  {formatDateLabel(tx.date)} · {tx.account}
                                  {tx.note && tx.note !== headline ? ` · ${tx.note}` : ''}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className={`font-mono-num tabular-nums text-xs font-bold mr-1 ${
                                    tx.type === 1
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {tx.type === 1 ? '+' : '−'}
                                  {formatRp(tx.amount)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onEdit(tx)}
                                  aria-label="Edit transaksi"
                                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/10 transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDelete(tx)}
                                  aria-label="Hapus transaksi"
                                  className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
          {visibleDays.map((day) => {
            const isOpen = !!expandedDays[day.d];
            const net = day.i - day.e;
            const isHighlighted = highlightedDay === day.d;

            return (
              <div key={day.d} id={`day-row-${day.d}`}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => onToggleDay(day.d)}
                  className={`w-full py-3.5 px-2 sm:px-3 flex flex-wrap items-center justify-between gap-3 text-left transition-colors rounded-2xl my-0.5 ${
                    isOpen || isHighlighted
                      ? 'bg-neutral-100/90 dark:bg-white/[0.07]'
                      : 'hover:bg-neutral-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-neutral-900 dark:text-white shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                    )}
                    <div>
                      <span className="text-sm font-bold text-neutral-950 dark:text-white">
                        {formatDateLabel(day.d)}
                      </span>
                      <span className="text-xs text-neutral-500 dark:text-neutral-400 ml-2 font-mono-num tabular-nums">
                        · {day.n} transaksi
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs font-mono-num tabular-nums ml-auto">
                    {day.i > 0 && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        +{formatRp(day.i)}
                      </span>
                    )}
                    {day.e > 0 && (
                      <span className="text-rose-600 dark:text-rose-400 font-semibold">
                        −{formatRp(day.e)}
                      </span>
                    )}
                    <span
                      className={`font-bold min-w-[100px] text-right ${
                        net < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : net > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {net < 0 ? '−' : net > 0 ? '+' : ''}
                      {formatRp(Math.abs(net))}
                    </span>
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="pl-4 sm:pl-9 pr-2 pb-3 space-y-1.5">
                        {[...day.tx]
                          .sort((a, b) => (a.time < b.time ? 1 : -1))
                          .map((tx) => {
                            const { Icon, box } = getWorthfulCategoryMeta(tx.category, tx.type);
                            return (
                              <motion.div
                                key={tx.id}
                                layout
                                className="group py-2.5 px-3 rounded-2xl bg-neutral-50/90 dark:bg-white/[0.03] hover:bg-neutral-100/90 dark:hover:bg-white/[0.06] flex items-center justify-between gap-3 transition-colors"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div
                                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${box}`}
                                  >
                                    <Icon className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs sm:text-[13px] font-semibold text-neutral-950 dark:text-white truncate">
                                      {tx.category || 'Tanpa kategori'}
                                      {tx.subcategory && (
                                        <span className="font-normal text-neutral-500 dark:text-neutral-400">
                                          {' '}
                                          · {tx.subcategory}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                                      {tx.account}
                                      {tx.note ? ` · ${tx.note}` : ''}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span
                                    className={`font-mono-num tabular-nums text-xs sm:text-sm font-bold mr-1.5 ${
                                      tx.type === 1
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-rose-600 dark:text-rose-400'
                                    }`}
                                  >
                                    {tx.type === 1 ? '+' : '−'}
                                    {formatRp(tx.amount)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onEdit(tx)}
                                    aria-label="Edit transaksi"
                                    className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/10 transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDelete(tx)}
                                    aria-label="Hapus transaksi"
                                    className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </motion.div>
                            );
                          })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      {groupMode === 'date' && filteredDays.length > limit && (
        <div className="mt-4 pt-3 border-t border-black/[0.05] dark:border-white/[0.07]">
          <button
            type="button"
            onClick={() => setLimit((prev) => prev + 40)}
            className="px-4 py-2 text-xs font-semibold rounded-xl border border-black/[0.08] dark:border-white/[0.1] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/[0.04] transition-colors"
          >
            Tampilkan lebih banyak ({filteredDays.length - limit} hari lagi)
          </button>
        </div>
      )}
    </motion.section>
  );
};
