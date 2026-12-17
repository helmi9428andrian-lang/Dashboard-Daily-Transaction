import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeftRight,
  Filter,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AccountFlow,
  AccountGroup,
  AccountTemplateItem,
  Transaction,
} from '../types/finance';
import { getBankCardVisualTheme } from '../utils/financeEngine';
import { CHART_PALETTE, formatCompactRp, formatDateLabel, formatRp } from '../utils/format';
import {
  ContactlessGlyph,
  EmvChipSvg,
  LuxuryCardSurfaceOverlay,
} from './WalletCardModal';
import {
  AnimatedNumber,
  WORTHFUL_CARD_SPRING,
  WORTHFUL_SPRING,
} from './WorthfulPrimitives';

interface AccountsTransfersViewProps {
  accounts: AccountFlow[];
  transfers: Transaction[];
  accountTemplates: AccountTemplateItem[];
  onAddAccountTemplate: (item: AccountTemplateItem) => void;
  onRemoveAccountTemplate: (name: string) => void;
  onOpenAddWallet: () => void;
  onOpenEditWallet: (accountName: string) => void;
  onAddTransfer: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}

type SortMode = 'freq' | 'volume' | 'net' | 'alpha';
type UsageMetric = 'freq' | 'volume' | 'pct';
type ActivityFilter = 'all' | 'cashflow' | 'transfer';

export const AccountsTransfersView: React.FC<AccountsTransfersViewProps> = ({
  accounts,
  transfers,
  accountTemplates,
  onAddAccountTemplate,
  onRemoveAccountTemplate,
  onOpenAddWallet,
  onOpenEditWallet,
  onAddTransfer,
  onEdit,
  onDelete,
}) => {
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');
  const [hideInvestmentAccounts, setHideInvestmentAccounts] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<SortMode>('freq');
  const [usageMetric, setUsageMetric] = useState<UsageMetric>('freq');
  const [hoverUsageIdx, setHoverUsageIdx] = useState<number | null>(null);
  const [hoverFlowIdx, setHoverFlowIdx] = useState<number | null>(null);
  const [limit, setLimit] = useState(15);
  const [newTplName, setNewTplName] = useState('');
  const [newTplGroup, setNewTplGroup] = useState<AccountGroup>('Bank');

  const scopedAccounts = useMemo(() => {
    const base = hideInvestmentAccounts
      ? accounts.filter((a) => !a.isInvestment)
      : accounts;

    const activityFiltered = base.filter((a) => {
      if (activityFilter === 'cashflow') return a.incomeCount + a.expenseCount > 0;
      if (activityFilter === 'transfer') return a.transferCount > 0;
      return true;
    });

    const sorted = [...activityFiltered].sort((a, b) => {
      if (sortBy === 'freq') return b.txCount - a.txCount || b.weight - a.weight;
      if (sortBy === 'volume') return b.weight - a.weight;
      if (sortBy === 'net') return b.net - a.net;
      return a.account.localeCompare(b.account);
    });

    return sorted;
  }, [accounts, hideInvestmentAccounts, activityFilter, sortBy]);

  const tableAccounts = useMemo(() => {
    if (!selectedAccount) return scopedAccounts;
    return scopedAccounts.filter((a) => a.account === selectedAccount);
  }, [scopedAccounts, selectedAccount]);

  const totalTxAcrossScoped = useMemo(
    () => scopedAccounts.reduce((acc, a) => acc + a.txCount, 0) || 1,
    [scopedAccounts]
  );

  const chartAccounts = useMemo(() => scopedAccounts.slice(0, 8), [scopedAccounts]);

  const maxUsageVal = useMemo(() => {
    let mx = 1;
    for (const a of chartAccounts) {
      const val =
        usageMetric === 'freq'
          ? a.txCount
          : usageMetric === 'pct'
            ? (a.txCount / totalTxAcrossScoped) * 100
            : a.weight;
      if (val > mx) mx = val;
    }
    return mx;
  }, [chartAccounts, usageMetric, totalTxAcrossScoped]);

  const maxFlowVal = useMemo(() => {
    let mx = 1;
    for (const a of chartAccounts) {
      const inflow = a.income + a.transferIn;
      const outflow = a.expense + a.transferOut;
      mx = Math.max(mx, inflow, outflow);
    }
    return mx;
  }, [chartAccounts]);

  const filteredTransfers = useMemo(() => {
    if (!selectedAccount) return transfers;
    return transfers.filter(
      (t) => t.account === selectedAccount || t.category === selectedAccount
    );
  }, [transfers, selectedAccount]);

  const visibleTransfers = filteredTransfers.slice(0, limit);
  const hiddenInvCount = useMemo(
    () => accounts.filter((a) => a.isInvestment).length,
    [accounts]
  );
  const hasFilter = Boolean(selectedAccount) || activityFilter !== 'all' || !hideInvestmentAccounts;

  return (
    <div className="space-y-4">
      <div className="bento-card p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 mr-1">
            <Filter className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400 shrink-0" />
            <span className="whitespace-nowrap">Saring Dompet</span>
          </div>

          <select
            aria-label="Pilih akun spesifik"
            value={selectedAccount}
            onChange={(e) => setSelectedAccount(e.target.value)}
            className="bg-neutral-100/80 dark:bg-white/[0.05] border border-transparent rounded-full px-3.5 py-1.5 text-xs font-medium text-neutral-900 dark:text-neutral-100"
          >
            <option value="">Semua Akun ({scopedAccounts.length})</option>
            {scopedAccounts.map((a) => (
              <option key={a.account} value={a.account}>
                {a.account} ({a.txCount}x)
              </option>
            ))}
          </select>

          <select
            aria-label="Filter jenis aktivitas akun"
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value as ActivityFilter)}
            className="bg-neutral-100/80 dark:bg-white/[0.05] border border-transparent rounded-full px-3.5 py-1.5 text-xs font-medium text-neutral-900 dark:text-neutral-100"
          >
            <option value="all">Semua Aktivitas</option>
            <option value="cashflow">Pemasukan &amp; Pengeluaran</option>
            <option value="transfer">Transfer Antar Akun</option>
          </select>

          <select
            aria-label="Urutkan akun"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            className="bg-neutral-100/80 dark:bg-white/[0.05] border border-transparent rounded-full px-3.5 py-1.5 text-xs font-medium text-neutral-900 dark:text-neutral-100"
          >
            <option value="freq">Paling Sering Dipakai</option>
            <option value="volume">Total Volume Terbesar</option>
            <option value="net">Net Arus Tertinggi</option>
            <option value="alpha">Nama A–Z</option>
          </select>

          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 cursor-pointer select-none whitespace-nowrap shrink-0 ml-1">
            <input
              type="checkbox"
              checked={hideInvestmentAccounts}
              onChange={(e) => {
                setHideInvestmentAccounts(e.target.checked);
                setSelectedAccount('');
              }}
              className="w-3.5 h-3.5 rounded border-neutral-300 dark:border-neutral-600 text-neutral-900"
            />
            <span>
              Fokus dompet harian{hiddenInvCount > 0 ? ` (${hiddenInvCount} akun invest di Aset)` : ''}
            </span>
          </label>

          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                setSelectedAccount('');
                setActivityFilter('all');
                setHideInvestmentAccounts(true);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-full text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>

        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          transition={WORTHFUL_SPRING}
          onClick={onAddTransfer}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Catat Transfer
        </motion.button>
      </div>

      {/* Luxury Physical Metal Cards Gallery */}
      <section className="bento-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-neutral-950 dark:text-white">
              Kartu Dompet &amp; Rekening
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Klik kartu untuk menyaring mutasi atau ketuk ikon pensil untuk mengatur material &amp; saldo awal.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {selectedAccount && (
              <button
                type="button"
                onClick={() => setSelectedAccount('')}
                className="text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white hover:underline cursor-pointer whitespace-nowrap"
              >
                Tampilkan Semua
              </button>
            )}
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={WORTHFUL_SPRING}
              onClick={onOpenAddWallet}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-neutral-950 hover:bg-neutral-800 dark:bg-amber-100 dark:hover:bg-white text-white dark:text-neutral-950 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Kartu Dompet</span>
            </motion.button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {scopedAccounts.map((acc) => {
            const theme = getBankCardVisualTheme(
              acc.account,
              acc.isInvestment,
              acc.cardFinish,
              acc.last4,
              acc.templateGroup
            );
            const isLight = Boolean(theme.isLight);
            const inflow = acc.income + acc.transferIn;
            const outflow = acc.expense + acc.transferOut;
            const totalFlow = inflow + outflow || 1;
            const inPct = inflow + outflow > 0 ? Math.round((inflow / totalFlow) * 100) : 100;
            const isSelected = selectedAccount === acc.account;

            return (
              <motion.div
                key={acc.account}
                role="button"
                tabIndex={0}
                layout
                whileHover={{ y: -5, scale: 1.015 }}
                whileTap={{ scale: 0.985 }}
                animate={{
                  scale: isSelected ? 1.02 : selectedAccount ? 0.97 : 1,
                  opacity: selectedAccount && !isSelected ? 0.55 : 1,
                }}
                transition={WORTHFUL_CARD_SPRING}
                onClick={() =>
                  setSelectedAccount((prev) => (prev === acc.account ? '' : acc.account))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedAccount((prev) => (prev === acc.account ? '' : acc.account));
                  }
                }}
                className={`group relative overflow-hidden rounded-[28px] bg-gradient-to-br ${theme.gradient} p-5 text-left ${
                  isLight ? 'text-neutral-950' : 'text-white'
                } shadow-[0_18px_38px_-14px_rgba(0,0,0,0.34)] cursor-pointer luxury-card-sheen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                  isSelected
                    ? 'ring-2 ring-neutral-950 dark:ring-amber-200 ring-offset-2 ring-offset-white dark:ring-offset-[#121215]'
                    : ''
                }`}
              >
                <LuxuryCardSurfaceOverlay
                  accentLine={theme.accentLine}
                  pattern={theme.pattern}
                  isLight={isLight}
                />

                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <EmvChipSvg tone={theme.chipTone} />
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-extrabold tracking-[0.14em] truncate ${
                          isLight ? 'text-neutral-950' : 'text-white/95'
                        }`}
                      >
                        {theme.brandLabel}
                      </div>
                      <div
                        className={`text-[10px] font-medium tracking-[0.18em] mt-0.5 ${
                          isLight ? 'text-neutral-500' : 'text-amber-100/70'
                        }`}
                      >
                        {theme.tierLabel}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[11px] font-mono-num tabular-nums tracking-wider ${
                        isLight ? 'text-neutral-500' : 'text-white/75'
                      }`}
                    >
                      •••• {theme.maskedDigits}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEditWallet(acc.account);
                      }}
                      aria-label={`Atur kartu ${acc.account}`}
                      title="Atur tampilan & saldo awal kartu"
                      className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                        isLight
                          ? 'bg-black/[0.06] hover:bg-black/[0.12] text-neutral-700 hover:text-neutral-950'
                          : 'bg-white/10 hover:bg-white/25 text-white/85 hover:text-white'
                      }`}
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="relative z-10 mt-5 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      className={`text-xs truncate ${
                        isLight ? 'text-neutral-600' : 'text-white/70'
                      }`}
                    >
                      {acc.account} · {theme.groupLabel}
                    </div>
                    <div className="mt-1 text-2xl font-extrabold font-mono-num tabular-nums tracking-tight">
                      <AnimatedNumber value={acc.net} formatter={formatRp} />
                    </div>
                  </div>
                  <ContactlessGlyph
                    className={`w-4 h-4 shrink-0 mb-1 ${
                      isLight ? 'text-neutral-500' : 'text-white/55'
                    }`}
                  />
                </div>

                <div
                  className={`relative z-10 mt-4 pt-3 border-t space-y-1.5 ${
                    isLight ? 'border-black/[0.08]' : 'border-white/15'
                  }`}
                >
                  <div
                    className={`h-1.5 w-full rounded-full overflow-hidden ${
                      isLight ? 'bg-black/[0.08]' : 'bg-white/15'
                    }`}
                  >
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${inPct}%` }}
                      transition={WORTHFUL_SPRING}
                      className={`h-full rounded-full ${
                        isLight ? 'bg-neutral-900' : 'bg-amber-200/90'
                      }`}
                    />
                  </div>
                  <div
                    className={`flex items-center justify-between text-[11px] font-mono-num tabular-nums ${
                      isLight ? 'text-neutral-600' : 'text-white/80'
                    }`}
                  >
                    <span>
                      {acc.txCount === 0 && acc.initialBalance > 0
                        ? `Saldo awal ${formatCompactRp(acc.initialBalance)}`
                        : `Masuk ${formatCompactRp(inflow)}`}
                    </span>
                    <span>Keluar {formatCompactRp(outflow)}</span>
                  </div>
                </div>
              </motion.div>
            );
          })}

          {/* Tactile Luxury Add New Wallet Card Tile */}
          <motion.button
            type="button"
            whileHover={{ y: -4, scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            transition={WORTHFUL_CARD_SPRING}
            onClick={onOpenAddWallet}
            className="min-h-[196px] rounded-[28px] border border-dashed border-black/[0.12] dark:border-amber-200/25 bg-gradient-to-br from-neutral-50 via-white to-neutral-100/70 dark:from-[#16161B] dark:via-[#121216] dark:to-[#181612] hover:border-neutral-950/35 dark:hover:border-amber-200/50 p-5 flex flex-col items-center justify-center text-center gap-2.5 transition-colors cursor-pointer group"
          >
            <div className="w-12 h-12 rounded-full bg-neutral-950 dark:bg-amber-200/15 text-amber-200 dark:text-amber-300 flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-neutral-950 dark:text-white">
                Tambah Dompet Baru
              </div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 max-w-[200px]">
                Pilih bank, e-wallet, saldo awal, dan 12 material kartu mewah
              </div>
            </div>
          </motion.button>
        </div>
      </section>

      {/* 2 Interactive Account Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bento-card p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-neutral-950 dark:text-white">
                Akun Paling Sering Dipakai
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Klik batang akun untuk memfilter tabel dan riwayat transfer.
              </p>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-neutral-100/90 dark:bg-white/[0.05] shrink-0">
              {(
                [
                  ['freq', 'Frekuensi'],
                  ['pct', '% Porsi'],
                  ['volume', 'Volume Rp'],
                ] as const
              ).map(([k, lbl]) => {
                const act = usageMetric === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setUsageMetric(k)}
                    className={`relative px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      act
                        ? 'text-neutral-950 dark:text-white'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    {act && (
                      <motion.span
                        layoutId="worthful-acc-usage-pill"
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

          {chartAccounts.length === 0 ? (
            <div className="flex-1 min-h-[180px] flex items-center justify-center text-sm text-neutral-500 dark:text-neutral-400">
              Belum ada aktivitas akun untuk filter ini.
            </div>
          ) : (
            <div className="relative space-y-2.5">
              {chartAccounts.map((acc, idx) => {
                const rawVal =
                  usageMetric === 'freq'
                    ? acc.txCount
                    : usageMetric === 'pct'
                      ? (acc.txCount / totalTxAcrossScoped) * 100
                      : acc.weight;
                const widthPct = Math.max(3, (rawVal / maxUsageVal) * 100);
                const sharePct = ((acc.txCount / totalTxAcrossScoped) * 100)
                  .toFixed(1)
                  .replace('.', ',');
                const color = CHART_PALETTE[idx % CHART_PALETTE.length];
                const isSelected = selectedAccount === acc.account;
                const isHovered = hoverUsageIdx === idx;

                return (
                  <div
                    key={acc.account}
                    onMouseEnter={() => setHoverUsageIdx(idx)}
                    onMouseLeave={() => setHoverUsageIdx(null)}
                    onClick={() =>
                      setSelectedAccount((prev) =>
                        prev === acc.account ? '' : acc.account
                      )
                    }
                    className={`relative p-2 rounded-xl cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-neutral-100 dark:bg-white/[0.08]'
                        : isHovered
                          ? 'bg-neutral-50 dark:bg-white/[0.04]'
                          : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                        {acc.account}
                      </span>
                      <span className="font-mono-num tabular-nums text-neutral-600 dark:text-neutral-300 shrink-0">
                        {usageMetric === 'freq' && (
                          <>
                            <strong className="text-neutral-950 dark:text-white">{acc.txCount}x</strong>
                            <span className="text-neutral-400 dark:text-neutral-500 ml-1.5">
                              · {sharePct}%
                            </span>
                          </>
                        )}
                        {usageMetric === 'pct' && (
                          <>
                            <strong className="text-neutral-950 dark:text-white">{sharePct}%</strong>
                            <span className="text-neutral-400 dark:text-neutral-500 ml-1.5">
                              · {acc.txCount}x
                            </span>
                          </>
                        )}
                        {usageMetric === 'volume' && (
                          <>
                            <strong className="text-neutral-950 dark:text-white">
                              {formatCompactRp(acc.weight)}
                            </strong>
                            <span className="text-neutral-400 dark:text-neutral-500 ml-1.5">
                              · {acc.txCount}x
                            </span>
                          </>
                        )}
                      </span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-neutral-100 dark:bg-white/[0.06] overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${widthPct}%`,
                          opacity: selectedAccount && !isSelected ? 0.35 : 1,
                        }}
                        transition={WORTHFUL_SPRING}
                        className="h-full rounded-full"
                        style={{ backgroundColor: color }}
                      />
                    </div>

                    {isHovered && (
                      <div className="pointer-events-none absolute right-2 -top-2 -translate-y-full z-20 w-60 rounded-2xl border border-black/[0.08] dark:border-white/[0.12] bg-white/95 dark:bg-[#18181D]/95 backdrop-blur-xl p-3 shadow-2xl">
                        <div className="flex items-baseline justify-between gap-2 pb-1.5 mb-1.5 border-b border-black/[0.06] dark:border-white/[0.08]">
                          <span className="text-xs font-bold text-neutral-950 dark:text-white">
                            {acc.account}
                          </span>
                          <span className="text-[11px] font-mono-num text-neutral-700 dark:text-neutral-300 font-semibold">
                            {acc.txCount}x ({sharePct}%)
                          </span>
                        </div>
                        <div className="space-y-1 text-[11px]">
                          <div className="flex justify-between">
                            <span className="text-neutral-500 dark:text-neutral-400">Pengeluaran ({acc.expenseCount}x)</span>
                            <span className="font-mono-num tabular-nums text-rose-600 dark:text-rose-400 font-semibold">
                              {formatRp(acc.expense)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-neutral-500 dark:text-neutral-400">Pemasukan ({acc.incomeCount}x)</span>
                            <span className="font-mono-num tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                              {formatRp(acc.income)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-neutral-500 dark:text-neutral-400">Transfer ({acc.transferCount}x)</span>
                            <span className="font-mono-num tabular-nums text-neutral-700 dark:text-neutral-200">
                              +{formatCompactRp(acc.transferIn)} / −{formatCompactRp(acc.transferOut)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="bento-card p-5 sm:p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-bold text-neutral-950 dark:text-white">
              Arus Masuk vs Keluar Per Akun
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Perbandingan total dana masuk (pemasukan + transfer masuk) dan keluar per akun.
            </p>
          </div>

          {chartAccounts.length === 0 ? (
            <div className="flex-1 min-h-[180px] flex items-center justify-center text-sm text-neutral-500 dark:text-neutral-400">
              Belum ada data arus akun.
            </div>
          ) : (
            <>
              <div className="space-y-3 flex-1">
                {chartAccounts.map((acc, idx) => {
                  const inflow = acc.income + acc.transferIn;
                  const outflow = acc.expense + acc.transferOut;
                  const inPct = Math.max(inflow > 0 ? 3 : 0, (inflow / maxFlowVal) * 100);
                  const outPct = Math.max(outflow > 0 ? 3 : 0, (outflow / maxFlowVal) * 100);
                  const isHovered = hoverFlowIdx === idx;

                  return (
                    <div
                      key={acc.account}
                      onMouseEnter={() => setHoverFlowIdx(idx)}
                      onMouseLeave={() => setHoverFlowIdx(null)}
                      className={`relative p-2 rounded-xl transition-colors ${
                        isHovered ? 'bg-neutral-50 dark:bg-white/[0.04]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                          {acc.account}
                        </span>
                        <span
                          className={`font-mono-num tabular-nums font-semibold shrink-0 ${
                            acc.net >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          Net {formatCompactRp(acc.net)}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded-full bg-neutral-100 dark:bg-white/[0.06] overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${inPct}%` }}
                              transition={WORTHFUL_SPRING}
                              className="h-full rounded-full bg-emerald-500"
                            />
                          </div>
                          <span className="w-16 text-right text-[11px] font-mono-num tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                            {formatCompactRp(inflow)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded-full bg-neutral-100 dark:bg-white/[0.06] overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${outPct}%` }}
                              transition={WORTHFUL_SPRING}
                              className="h-full rounded-full bg-rose-500"
                            />
                          </div>
                          <span className="w-16 text-right text-[11px] font-mono-num tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                            {formatCompactRp(outflow)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 pt-2 border-t border-black/[0.05] dark:border-white/[0.07] flex flex-wrap gap-5 text-xs text-neutral-600 dark:text-neutral-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" aria-hidden="true" />
                  Dana Masuk
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" aria-hidden="true" />
                  Dana Keluar
                </span>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Account Matrix & Transfer History */}
      <section className="bento-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-neutral-950 dark:text-white">
              Mutasi Per Akun{selectedAccount ? ` · ${selectedAccount}` : ''}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Akun investasi &amp; valas (seperti BNI Valas, Bibit) dikelola di halaman Aset.
            </p>
          </div>
        </div>

        {tableAccounts.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
            Belum ada pergerakan akun yang sesuai filter pada periode ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  <th className="py-2.5 px-2 text-left">Akun</th>
                  <th className="py-2.5 px-2 text-right">Dipakai</th>
                  <th className="py-2.5 px-2 text-right">Pemasukan</th>
                  <th className="py-2.5 px-2 text-right">Pengeluaran</th>
                  <th className="py-2.5 px-2 text-right">Transfer Masuk</th>
                  <th className="py-2.5 px-2 text-right">Transfer Keluar</th>
                  <th className="py-2.5 px-2 text-right">Net Arus</th>
                </tr>
              </thead>
              <tbody>
                {tableAccounts.slice(0, 16).map((acc) => (
                  <tr
                    key={acc.account}
                    onClick={() =>
                      setSelectedAccount((prev) =>
                        prev === acc.account ? '' : acc.account
                      )
                    }
                    className="border-b border-black/[0.05] dark:border-white/[0.05] hover:bg-neutral-50 dark:hover:bg-white/[0.03] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-2 text-left font-semibold text-neutral-950 dark:text-neutral-100">
                      {acc.account}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-num tabular-nums text-neutral-600 dark:text-neutral-300">
                      {acc.txCount}x
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-num tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatRp(acc.income)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-num tabular-nums text-rose-600 dark:text-rose-400">
                      {formatRp(acc.expense)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-num tabular-nums text-neutral-700 dark:text-neutral-300">
                      {formatRp(acc.transferIn)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-num tabular-nums text-neutral-700 dark:text-neutral-300">
                      {formatRp(acc.transferOut)}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-mono-num tabular-nums font-bold ${
                        acc.net < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {formatRp(acc.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-black/[0.06] dark:border-white/[0.07]">
          <h3 className="text-sm font-bold text-neutral-950 dark:text-white mb-3">
            Riwayat Transfer pada Periode{selectedAccount ? ` (${selectedAccount})` : ''}
          </h3>

          {visibleTransfers.length === 0 ? (
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              Belum ada transfer antar akun yang sesuai filter pada periode ini.
            </p>
          ) : (
            <div className="space-y-1.5">
              {visibleTransfers.map((tx) => (
                <div
                  key={tx.id}
                  className="py-2.5 px-3 rounded-2xl bg-neutral-50/90 dark:bg-white/[0.03] flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                      <ArrowLeftRight className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-950 dark:text-neutral-100 text-xs sm:text-[13px] truncate">
                        {tx.account} → {tx.category}
                      </div>
                      <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                        {formatDateLabel(tx.date)}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono-num tabular-nums font-bold text-neutral-950 dark:text-neutral-100 text-xs sm:text-sm mr-1.5">
                      {formatRp(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEdit(tx)}
                      aria-label="Edit transfer"
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/10 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(tx)}
                      aria-label="Hapus transfer"
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {filteredTransfers.length > limit && (
            <button
              type="button"
              onClick={() => setLimit((prev) => prev + 30)}
              className="mt-3 px-4 py-2 text-xs font-semibold rounded-xl border border-black/[0.08] dark:border-white/[0.1] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/[0.04] transition-colors"
            >
              Tampilkan lebih banyak
            </button>
          )}
        </div>
      </section>

      {/* Starter Account Templates Manager */}
      <section className="bento-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-neutral-950 dark:text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
              <span>Kelola Daftar Rekening &amp; E-Wallet</span>
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Akun di bawah ini otomatis muncul sebagai pilihan saat Anda mencatat transaksi baru.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = newTplName.trim();
              if (!clean) return;
              onAddAccountTemplate({ name: clean, group: newTplGroup });
              setNewTplName('');
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              value={newTplName}
              onChange={(e) => setNewTplName(e.target.value)}
              placeholder="Nama akun baru (mis. Bank Jago)"
              className="w-56 bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] rounded-xl px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
            />
            <select
              aria-label="Kelompok akun"
              value={newTplGroup}
              onChange={(e) => setNewTplGroup(e.target.value as AccountGroup)}
              className="bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] rounded-xl px-2.5 py-1.5 text-xs font-medium text-neutral-900 dark:text-neutral-100"
            >
              <option value="Bank">Bank</option>
              <option value="E-Wallet">E-Wallet</option>
              <option value="Tunai">Tunai</option>
              <option value="Investasi">Investasi</option>
              <option value="Lainnya">Lainnya</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold rounded-xl bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Akun</span>
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-2 border-t border-black/[0.05] dark:border-white/[0.07]">
          {(['Bank', 'E-Wallet', 'Tunai', 'Investasi', 'Lainnya'] as AccountGroup[])
            .filter(
              (grp) => grp !== 'Lainnya' || accountTemplates.some((t) => t.group === 'Lainnya')
            )
            .map((grp) => {
              const items = accountTemplates.filter((t) => t.group === grp);
              return (
                <div key={grp} className="space-y-2">
                  <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    {grp} · {items.length}
                  </div>
                  {items.length === 0 ? (
                    <p className="text-xs text-neutral-400 dark:text-neutral-500">Belum ada akun</p>
                  ) : (
                    <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                      {items.map((item) => (
                        <li
                          key={item.name}
                          className="flex items-center justify-between gap-2 text-xs font-medium text-neutral-800 dark:text-neutral-200 py-2"
                        >
                          <span className="truncate">{item.name}</span>
                          <button
                            type="button"
                            onClick={() => onRemoveAccountTemplate(item.name)}
                            aria-label={`Hapus template ${item.name}`}
                            className="p-1 rounded-lg text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
        </div>
      </section>
    </div>
  );
};
