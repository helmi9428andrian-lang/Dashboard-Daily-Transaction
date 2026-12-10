import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import type { AmountRangeFilter, ChartFilterState } from '../utils/financeEngine';

interface ChartFilterBarProps {
  filter: ChartFilterState;
  accounts: string[];
  categories: string[];
  filteredCount: number;
  totalCount: number;
  onChange: (next: ChartFilterState) => void;
  onReset: () => void;
}

const AMOUNT_OPTIONS: { value: AmountRangeFilter; label: string }[] = [
  { value: 'all', label: 'Semua Nominal' },
  { value: 'lt100k', label: '< Rp100 rb' },
  { value: 'ge50k', label: '≥ Rp50 rb' },
  { value: 'ge100k', label: '≥ Rp100 rb' },
  { value: 'ge500k', label: '≥ Rp500 rb' },
  { value: 'ge1m', label: '≥ Rp1 jt' },
];

export const ChartFilterBar: React.FC<ChartFilterBarProps> = ({
  filter,
  accounts,
  categories,
  filteredCount,
  totalCount,
  onChange,
  onReset,
}) => {
  const hasFilter =
    filter.account !== '' ||
    filter.category !== '' ||
    filter.amountRange !== 'all';

  return (
    <section
      aria-label="Filter diagram"
      className="bento-card p-3 sm:px-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 mr-1">
          <Filter className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
          <span>Saring Grafik</span>
        </div>

        <select
          aria-label="Filter menurut akun"
          value={filter.account}
          onChange={(e) => onChange({ ...filter, account: e.target.value })}
          className="bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] rounded-xl px-3 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
        >
          <option value="">Semua Akun ({accounts.length})</option>
          {accounts.map((acc) => (
            <option key={acc} value={acc}>
              {acc}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter menurut kategori"
          value={filter.category}
          onChange={(e) => onChange({ ...filter, category: e.target.value })}
          className="bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] rounded-xl px-3 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
        >
          <option value="">Semua Kategori ({categories.length})</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter rentang nominal"
          value={filter.amountRange}
          onChange={(e) =>
            onChange({ ...filter, amountRange: e.target.value as AmountRangeFilter })
          }
          className="bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] rounded-xl px-3 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
        >
          {AMOUNT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {hasFilter && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>

      <span className="text-xs font-mono-num tabular-nums text-neutral-500 dark:text-neutral-400">
        {hasFilter
          ? `${filteredCount} dari ${totalCount} transaksi`
          : `${totalCount} transaksi pada grafik`}
      </span>
    </section>
  );
};
