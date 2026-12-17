import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Pencil, Search, Trash2, X } from 'lucide-react';
import type { DaySummary, Transaction } from '../types/finance';
import {
  formatCompactRp,
  formatDateLabel,
  formatRp,
  formatSignedRp,
} from '../utils/format';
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
type TypeFilter = 'all' | 'income' | 'expense';

interface CategoryBucket {
  key: string;
  category: string;
  type: number;
  total: number;
  tx: Transaction[];
  sharePct: number;
}

const INITIAL_LIMIT = 10;
const LOAD_MORE_STEP = 20;

const TYPE_OPTIONS: readonly [TypeFilter, string][] = [
  ['all', 'Semua'],
  ['income', 'Masuk'],
  ['expense', 'Keluar'],
];

const GROUP_OPTIONS: readonly [GroupViewMode, string][] = [
  ['date', 'Tanggal'],
  ['category', 'Kategori'],
];

interface LedgerTxRowProps {
  tx: Transaction;
  primary: string;
  primarySuffix?: string;
  secondary?: string;
  showIcon?: boolean;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}

const LedgerTxRow: React.FC<LedgerTxRowProps> = ({
  tx,
  primary,
  primarySuffix,
  secondary,
  showIcon = true,
  onEdit,
  onDelete,
}) => {
  const { Icon, box } = getWorthfulCategoryMeta(tx.category, tx.type);

  return (
    <div className="group flex items-center gap-1 py-1 sm:py-1.5">
      <button
        type="button"
        onClick={() => onEdit(tx)}
        className="flex-1 min-w-0 flex items-center justify-between gap-2.5 px-1.5 py-1 -mx-1.5 rounded-xl text-left hover:bg-neutral-50 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {showIcon && (
            <div
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shrink-0 ${box}`}
            >
              <Icon className="w-3.5 h-3.5" />
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
              {primary}
              {primarySuffix && (
                <span className="font-normal text-neutral-400 dark:text-neutral-500">
                  {' '}
                  · {primarySuffix}
                </span>
              )}
            </div>
            {secondary && (
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                {secondary}
              </div>
            )}
          </div>
        </div>

        <span
          className={`font-mono-num tabular-nums text-xs font-bold shrink-0 ${
            tx.type === 1
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {tx.type === 1 ? '+' : '−'}
          {formatRp(tx.amount)}
        </span>
      </button>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={() => onEdit(tx)}
          aria-label="Edit transaksi"
          className="hidden sm:inline-flex p-1.5 rounded-full text-neutral-400 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus:opacity-100 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-all cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(tx)}
          aria-label="Hapus transaksi"
          className="p-1.5 rounded-full text-neutral-300 dark:text-neutral-600 sm:text-neutral-400 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus:opacity-100 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-all cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const DailyLedger: React.FC<DailyLedgerProps> = ({
  days,
  expandedDays,
  onToggleDay,
  onEdit,
  onDelete,
  highlightedDay,
}) => {
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [groupMode, setGroupMode] = useState<GroupViewMode>('date');
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  const [limit, setLimit] = useState(INITIAL_LIMIT);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isSearchVisible = searchOpen || search.length > 0;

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
    const map = new Map<
      string,
      { category: string; type: number; total: number; tx: Transaction[] }
    >();
    let grandTotalExpense = 0;
    let grandTotalIncome = 0;

    for (const day of filteredDays) {
      for (const tx of day.tx) {
        const cat = tx.category || 'Tanpa kategori';
        const key = `${tx.type}|${cat}`;
        const cur = map.get(key) || {
          category: cat,
          type: tx.type,
          total: 0,
          tx: [],
        };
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
            `${b.date}${b.time || '00:00'}`.localeCompare(
              `${a.date}${a.time || '00:00'}`
            )
          ),
          sharePct,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [filteredDays]);

  const effectiveLimit = useMemo(() => {
    if (!highlightedDay) return limit;
    const idx = filteredDays.findIndex((d) => d.d === highlightedDay);
    return idx >= limit ? idx + 1 : limit;
  }, [filteredDays, highlightedDay, limit]);

  const visibleDays = filteredDays.slice(0, effectiveLimit);
  const remainingDays = filteredDays.length - effectiveLimit;
  const countLabel =
    groupMode === 'date'
      ? `${filteredDays.length} hari`
      : `${categoryBuckets.length} kategori`;

  const handleToggleSearch = () => {
    if (isSearchVisible) {
      setSearch('');
      setSearchOpen(false);
      setLimit(INITIAL_LIMIT);
    } else {
      setSearchOpen(true);
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={WORTHFUL_SPRING}
      className="bento-card rounded-[24px]! sm:rounded-[28px]! p-4 sm:p-5"
    >
      {/* Compact header */}
      <div className="pb-3 border-b border-black/[0.05] dark:border-white/[0.06]">
        <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-x-2 gap-y-2.5">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <h2 className="text-[15px] sm:text-base font-extrabold tracking-tight text-neutral-950 dark:text-white truncate">
              Buku Kas Harian
            </h2>
            <span className="text-xs font-mono-num tabular-nums text-neutral-400 dark:text-neutral-500 shrink-0">
              · {countLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleSearch}
            aria-expanded={isSearchVisible}
            aria-controls="daily-ledger-search"
            aria-label={isSearchVisible ? 'Tutup pencarian' : 'Cari transaksi'}
            className={`md:order-3 shrink-0 w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
              isSearchVisible
                ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                : 'bg-neutral-100/90 dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/75 dark:hover:bg-white/[0.11]'
            }`}
          >
            {isSearchVisible ? (
              <X className="w-3.5 h-3.5" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
          </button>

          <div className="w-full md:w-auto md:order-2 md:ml-auto flex items-center justify-between md:justify-end gap-1.5 sm:gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="inline-flex p-0.5 rounded-full bg-neutral-100/90 dark:bg-white/[0.05] shrink-0">
              {TYPE_OPTIONS.map(([k, lbl]) => {
                const act = typeFilter === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setTypeFilter(k);
                      setLimit(INITIAL_LIMIT);
                    }}
                    className={`relative px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      act
                        ? 'text-neutral-950 dark:text-white'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    {act && (
                      <motion.span
                        layoutId="worthful-ledger-type-pill"
                        transition={WORTHFUL_SPRING}
                        className="absolute inset-0 rounded-full bg-white dark:bg-[#232328] shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{lbl}</span>
                  </button>
                );
              })}
            </div>

            <div className="inline-flex p-0.5 rounded-full bg-neutral-100/90 dark:bg-white/[0.05] shrink-0">
              {GROUP_OPTIONS.map(([k, lbl]) => {
                const act = groupMode === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setGroupMode(k)}
                    className={`relative px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      act
                        ? 'text-neutral-950 dark:text-white'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    {act && (
                      <motion.span
                        layoutId="worthful-ledger-group-pill"
                        transition={WORTHFUL_SPRING}
                        className="absolute inset-0 rounded-full bg-white dark:bg-[#232328] shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{lbl}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isSearchVisible && (
            <motion.div
              id="daily-ledger-search"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
              className="mt-2.5 relative"
            >
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setLimit(INITIAL_LIMIT);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearch('');
                    setSearchOpen(false);
                    setLimit(INITIAL_LIMIT);
                  }
                }}
                placeholder="Cari kategori, akun, atau catatan…"
                className="w-full pl-9 pr-9 py-2 text-xs bg-neutral-100/85 dark:bg-white/[0.05] rounded-full text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900/20 dark:focus:ring-white/25"
              />
              {search.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setLimit(INITIAL_LIMIT);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Hapus kata kunci"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full text-neutral-400 hover:text-neutral-800 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Ledger list */}
      {filteredDays.length === 0 ? (
        <div className="py-10 text-center text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
          Tidak ada transaksi pada filter ini.
        </div>
      ) : groupMode === 'category' ? (
        <div className="divide-y divide-black/[0.045] dark:divide-white/[0.055] pt-0.5">
          {categoryBuckets.map((bucket) => {
            const isOpen = !!expandedCats[bucket.key];
            const { Icon, box, tint } = getWorthfulCategoryMeta(
              bucket.category,
              bucket.type
            );
            const pctText =
              bucket.sharePct < 10 && bucket.sharePct > 0
                ? bucket.sharePct.toFixed(1).replace('.', ',')
                : String(Math.round(bucket.sharePct));

            return (
              <div key={bucket.key}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setExpandedCats((prev) => ({
                      ...prev,
                      [bucket.key]: !prev[bucket.key],
                    }))
                  }
                  className={`w-full py-2.5 px-2 sm:px-2.5 my-0.5 rounded-2xl flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                    isOpen
                      ? 'bg-neutral-100/85 dark:bg-white/[0.065]'
                      : 'hover:bg-neutral-50/90 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                    <ChevronRight
                      className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                        isOpen
                          ? 'rotate-90 text-neutral-900 dark:text-white'
                          : 'text-neutral-400'
                      }`}
                    />
                    <div
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shrink-0 ${box}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[13px] sm:text-sm font-bold text-neutral-950 dark:text-white truncate">
                          {bucket.category}
                        </span>
                        <span className="text-[11px] font-mono-num tabular-nums text-neutral-400 dark:text-neutral-500 shrink-0">
                          · {bucket.tx.length} · {pctText}%
                        </span>
                      </div>
                      <div className="mt-1 h-1 w-full max-w-[140px] sm:max-w-[200px] rounded-full bg-neutral-200/70 dark:bg-white/[0.08] overflow-hidden">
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

                  <span
                    className={`font-mono-num tabular-nums text-xs sm:text-[13px] font-bold shrink-0 ${
                      bucket.type === 1
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {bucket.type === 1 ? '+' : '−'}
                    {formatRp(bucket.total)}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="pl-9 sm:pl-11 pr-1 pb-2 divide-y divide-black/[0.04] dark:divide-white/[0.05]"
                    >
                      {bucket.tx.map((tx) => {
                        const headline =
                          tx.subcategory?.trim() || tx.note?.trim() || tx.category;
                        const detail = `${formatDateLabel(tx.date)} · ${tx.account}${
                          tx.note && tx.note !== headline ? ` · ${tx.note}` : ''
                        }`;
                        return (
                          <LedgerTxRow
                            key={tx.id}
                            tx={tx}
                            primary={headline}
                            secondary={detail}
                            showIcon={false}
                            onEdit={onEdit}
                            onDelete={onDelete}
                          />
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-black/[0.045] dark:divide-white/[0.055] pt-0.5">
          {visibleDays.map((day) => {
            const isOpen = !!expandedDays[day.d];
            const net = day.i - day.e;
            const isHighlighted = highlightedDay === day.d;
            const hasBoth = day.i > 0 && day.e > 0;

            return (
              <div key={day.d} id={`day-row-${day.d}`}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => onToggleDay(day.d)}
                  className={`w-full py-2.5 sm:py-3 px-2 sm:px-2.5 my-0.5 rounded-2xl flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    isOpen || isHighlighted
                      ? 'bg-neutral-100/85 dark:bg-white/[0.065]'
                      : 'hover:bg-neutral-50/90 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ChevronRight
                      className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                        isOpen
                          ? 'rotate-90 text-neutral-900 dark:text-white'
                          : 'text-neutral-400'
                      }`}
                    />
                    <span className="text-[13px] sm:text-sm font-bold text-neutral-950 dark:text-white truncate">
                      {formatDateLabel(day.d)}
                    </span>
                    <span className="text-[11px] font-mono-num tabular-nums text-neutral-400 dark:text-neutral-500 shrink-0">
                      · {day.n}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 font-mono-num tabular-nums">
                    {hasBoth && (
                      <span className="hidden sm:inline text-[11px] text-neutral-400 dark:text-neutral-500">
                        <span className="text-emerald-600/85 dark:text-emerald-400/85">
                          +{formatCompactRp(day.i)}
                        </span>
                        {' · '}
                        <span className="text-rose-600/85 dark:text-rose-400/85">
                          −{formatCompactRp(day.e)}
                        </span>
                      </span>
                    )}
                    <span
                      className={`text-xs sm:text-[13px] font-bold ${
                        net < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : net > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {formatSignedRp(net)}
                    </span>
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="pl-6 sm:pl-8 pr-1 pb-2 divide-y divide-black/[0.04] dark:divide-white/[0.05]"
                    >
                      {[...day.tx]
                        .sort((a, b) => (b.time || '').localeCompare(a.time || ''))
                        .map((tx) => (
                          <LedgerTxRow
                            key={tx.id}
                            tx={tx}
                            primary={tx.category || 'Tanpa kategori'}
                            primarySuffix={tx.subcategory || undefined}
                            secondary={`${tx.account}${tx.note ? ` · ${tx.note}` : ''}`}
                            onEdit={onEdit}
                            onDelete={onDelete}
                          />
                        ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      {groupMode === 'date' && remainingDays > 0 && (
        <div className="mt-3 pt-2.5 border-t border-black/[0.045] dark:border-white/[0.055] flex justify-center">
          <button
            type="button"
            onClick={() => setLimit(effectiveLimit + LOAD_MORE_STEP)}
            className="px-4 py-1.5 text-xs font-semibold rounded-full bg-neutral-100/90 dark:bg-white/[0.06] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/75 dark:hover:bg-white/[0.11] transition-colors cursor-pointer"
          >
            Tampilkan lainnya ({remainingDays} hari)
          </button>
        </div>
      )}
    </motion.section>
  );
};
