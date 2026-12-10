import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ExternalLink,
  Pencil,
  PieChart,
  Plus,
  RefreshCw,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { FormattedNumberInput } from './FormattedNumberInput';
import type {
  AccountFlow,
  AppConfig,
  Holding,
  MarketQuote,
  Transaction,
} from '../types/finance';
import {
  CHART_PALETTE,
  formatCompactRp,
  formatDateLabel,
  formatForeignCurrency,
  formatInstrumentUnits,
  formatRp,
  getCurrencyInfo,
} from '../utils/format';
import { AnimatedNumber, WORTHFUL_SPRING } from './WorthfulPrimitives';

interface InvestmentsViewProps {
  holdings: Holding[];
  investmentAccounts: AccountFlow[];
  investTransactions: Transaction[];
  config: AppConfig;
  liveQuotes: Record<string, MarketQuote>;
  liveFx: Record<string, MarketQuote>;
  ihsgQuote: MarketQuote | null;
  isSyncingLive: boolean;
  autoTrackLive: boolean;
  lastSyncAt: string | null;
  watchlist: string[];
  onToggleAutoTrack: () => void;
  onRefreshLive: () => void;
  onSyncLiveKurs: () => void;
  onAddWatchlist: (ticker: string) => void;
  onRemoveWatchlist: (ticker: string) => void;
  onQuickBuyStock: (ticker: string, price: number) => void;
  onUpdatePrice: (key: string, price: number) => void;
  onUpdateKurs: (currency: string, field: 'b' | 'j', value: number) => void;
  onAddInvestment: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}

export const InvestmentsView: React.FC<InvestmentsViewProps> = ({
  holdings,
  investmentAccounts,
  investTransactions,
  config,
  liveQuotes,
  liveFx,
  ihsgQuote,
  isSyncingLive,
  autoTrackLive,
  lastSyncAt,
  watchlist,
  onToggleAutoTrack,
  onRefreshLive,
  onSyncLiveKurs,
  onAddWatchlist,
  onRemoveWatchlist,
  onQuickBuyStock,
  onUpdatePrice,
  onUpdateKurs,
  onAddInvestment,
  onEdit,
  onDelete,
}) => {
  const [tickerInput, setTickerInput] = useState('');

  const currencies = ['USD', 'SGD', 'JPY', 'GBP', 'EUR'];
  holdings.forEach((h) => {
    const code = h.symbol.toUpperCase();
    if (/^valas$/i.test(h.instrumentType) && code && !currencies.includes(code)) {
      currencies.push(code);
    }
  });

  const totalCostBasis = holdings.reduce((sum, h) => sum + h.costBasis, 0);
  const totalMarketValue = holdings.reduce(
    (sum, h) => sum + (h.currentValue !== null ? h.currentValue : h.costBasis),
    0
  );
  const totalPl = totalMarketValue - totalCostBasis;
  const totalPlPct = totalCostBasis > 0 ? (totalPl / totalCostBasis) * 100 : null;

  const allocationSlices = useMemo(() => {
    const map = new Map<string, number>();
    holdings.forEach((h) => {
      const val = Math.max(0, h.currentValue !== null ? h.currentValue : h.costBasis);
      if (val <= 0) return;
      const t = h.instrumentType || 'Lainnya';
      map.set(t, (map.get(t) || 0) + val);
    });
    const total = Array.from(map.values()).reduce((a, b) => a + b, 0) || 1;
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], i) => ({
        label,
        value,
        pct: (value / total) * 100,
        color: CHART_PALETTE[i % CHART_PALETTE.length],
      }));
  }, [holdings]);

  const handleWatchlistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tickerInput.trim().toUpperCase().replace(/\.JK$/i, '');
    if (!cleaned) return;
    onAddWatchlist(cleaned);
    setTickerInput('');
  };

  return (
    <div className="space-y-4">
      <section className="bento-card worthful-tile-sky p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 sm:gap-7">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-900/75 dark:text-sky-300">
                <Activity className="w-3.5 h-3.5" />
                <span>Indeks IHSG (^JKSE)</span>
              </div>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="text-2xl font-extrabold font-mono-num tabular-nums text-neutral-950 dark:text-white">
                  {ihsgQuote
                    ? ihsgQuote.price.toLocaleString('id-ID', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    : isSyncingLive
                      ? 'Memuat…'
                      : '—'}
                </span>
                {ihsgQuote && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold font-mono-num tabular-nums ${
                      ihsgQuote.change >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {ihsgQuote.change >= 0 ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    )}
                    {ihsgQuote.change >= 0 ? '+' : ''}
                    {ihsgQuote.change.toFixed(2)} ({ihsgQuote.changePercent >= 0 ? '+' : ''}
                    {ihsgQuote.changePercent.toFixed(2)}%)
                  </span>
                )}
              </div>
            </div>

            <div className="h-9 w-px bg-black/[0.08] dark:bg-white/[0.1] hidden sm:block" />

            <div>
              <span className="block text-xs font-semibold text-sky-900/75 dark:text-sky-300">
                Kurs BNI e-Rate (USD)
              </span>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-base font-bold font-mono-num tabular-nums text-neutral-950 dark:text-white">
                  Jual {formatRp(liveFx.USD?.sell || liveFx.USD?.price || config.kurs.USD?.j || 0)}
                </span>
                <span className="text-xs font-mono-num tabular-nums text-neutral-600 dark:text-neutral-300">
                  · Beli {formatRp(liveFx.USD?.buy || config.kurs.USD?.b || 0)}
                </span>
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  {liveFx.USD?.rateUpdatedAt
                    ? `· ${liveFx.USD.rateUpdatedAt}`
                    : lastSyncAt
                      ? `· Update ${lastSyncAt}`
                      : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleAutoTrack}
              aria-pressed={autoTrackLive}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                autoTrackLive
                  ? 'border-emerald-300 dark:border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                  : 'border-black/[0.08] dark:border-white/[0.1] bg-white/70 dark:bg-white/[0.06] text-neutral-700 dark:text-neutral-300'
              }`}
            >
              <span>{autoTrackLive ? 'Auto-Update: Aktif (60d)' : 'Auto-Update: Nonaktif'}</span>
            </button>

            <button
              type="button"
              onClick={onRefreshLive}
              disabled={isSyncingLive}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.06] text-neutral-800 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/[0.12] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingLive ? 'animate-spin' : ''}`} />
              <span>{isSyncingLive ? 'Menyinkronkan…' : 'Perbarui Live'}</span>
            </button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={WORTHFUL_SPRING}
              onClick={onAddInvestment}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Catat Investasi / Valas</span>
            </motion.button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bento-card p-5">
          <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            Total Modal Investasi
          </div>
          <div className="mt-2 text-lg sm:text-xl font-extrabold font-mono-num tabular-nums text-neutral-950 dark:text-white">
            <AnimatedNumber value={totalCostBasis} formatter={formatRp} />
          </div>
        </div>
        <div className="bento-card worthful-tile-mint p-5">
          <div className="text-xs font-semibold text-emerald-900/80 dark:text-emerald-300">
            Nilai Pasar Portofolio
          </div>
          <div className="mt-2 text-lg sm:text-xl font-extrabold font-mono-num tabular-nums text-neutral-950 dark:text-white">
            <AnimatedNumber value={totalMarketValue} formatter={formatRp} />
          </div>
        </div>
        <div className="bento-card p-5">
          <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            Potensi Untung / Rugi
          </div>
          <div
            className={`mt-2 text-lg sm:text-xl font-extrabold font-mono-num tabular-nums ${
              totalPl < 0
                ? 'text-rose-600 dark:text-rose-400'
                : totalPl > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-neutral-950 dark:text-white'
            }`}
          >
            {totalPl < 0 ? '−' : totalPl > 0 ? '+' : ''}
            <AnimatedNumber value={Math.abs(totalPl)} formatter={formatRp} />
            {totalPlPct !== null ? ` (${totalPlPct >= 0 ? '+' : ''}${totalPlPct.toFixed(1)}%)` : ''}
          </div>
        </div>
        <div className="bento-card p-5">
          <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            Instrumen Aktif
          </div>
          <div className="mt-2 text-lg sm:text-xl font-extrabold font-mono-num tabular-nums text-neutral-950 dark:text-white">
            {holdings.length} aset
          </div>
        </div>
      </section>

      {allocationSlices.length > 0 && (
        <section className="bento-card p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-3">
            <PieChart className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
            <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
              Alokasi Portofolio Aset
            </h2>
          </div>

          <div className="h-3 w-full rounded-full bg-neutral-100 dark:bg-white/[0.06] overflow-hidden flex gap-0.5">
            {allocationSlices.map((s) => (
              <motion.div
                key={s.label}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(2, s.pct)}%` }}
                transition={WORTHFUL_SPRING}
                style={{ backgroundColor: s.color }}
                className="h-full first:rounded-l-full last:rounded-r-full"
                title={`${s.label}: ${formatRp(s.value)} (${s.pct.toFixed(1)}%)`}
              />
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-xs">
            {allocationSlices.map((s) => (
              <div key={s.label} className="inline-flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: s.color }}
                  aria-hidden="true"
                />
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {s.label}
                </span>
                <span className="font-mono-num tabular-nums text-neutral-500 dark:text-neutral-400">
                  {s.pct.toFixed(1)}% · {formatCompactRp(s.value)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="bento-card p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-neutral-950 dark:text-white">
              Instrumen Investasi &amp; Valas
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Satuan mata uang (USD $, SGD S$, JPY ¥, dll) dan harga saham IHSG otomatis menyesuaikan dengan aset serta data pasar terkini.
            </p>
          </div>
        </div>

        {holdings.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500 dark:text-neutral-400">
            Belum ada transaksi investasi atau valas tercatat. Klik “Catat Investasi / Valas” untuk memulai.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  <th className="py-2.5 px-2 text-left">Instrumen</th>
                  <th className="py-2.5 px-2 text-right">Saldo / Unit</th>
                  <th className="py-2.5 px-2 text-right">Rata-rata Beli</th>
                  <th className="py-2.5 px-2 text-right">Modal (Rp)</th>
                  <th className="py-2.5 px-2 text-right">Harga / Kurs Terkini</th>
                  <th className="py-2.5 px-2 text-right">Nilai Pasar</th>
                  <th className="py-2.5 px-2 text-right">Untung / Rugi</th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((x) => {
                  const pl = x.currentValue !== null ? x.currentValue - x.costBasis : null;
                  const plPct = pl !== null && x.costBasis > 0 ? (pl / x.costBasis) * 100 : null;
                  const isValas = /^valas$/i.test(x.instrumentType);
                  const isSaham = /^saham$/i.test(x.instrumentType);
                  const symUpper = x.symbol.toUpperCase().replace(/\.JK$/i, '');
                  const liveStock = isSaham ? liveQuotes[symUpper] : undefined;
                  const liveRate = isValas ? liveFx[symUpper] : undefined;
                  const unitDisplay = formatInstrumentUnits(x.units, x.instrumentType, x.symbol);
                  const currMeta = isValas ? getCurrencyInfo(x.symbol) : null;

                  return (
                    <tr
                      key={x.key}
                      className="border-b border-black/[0.05] dark:border-white/[0.05] hover:bg-neutral-50 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-2.5 px-2 text-left">
                        <div className="font-semibold text-neutral-950 dark:text-neutral-100">
                          {isValas && currMeta ? `${currMeta.code} (${currMeta.symbol.trim()})` : x.symbol}{' '}
                          <span className="text-xs text-neutral-500 dark:text-neutral-400 font-normal">
                            · {x.instrumentType}
                          </span>
                        </div>
                        {liveStock?.name && (
                          <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate max-w-[200px]">
                            {liveStock.name}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num tabular-nums">
                        <div className="font-semibold text-neutral-800 dark:text-neutral-200">
                          {unitDisplay.primary}
                        </div>
                        {unitDisplay.secondary && (
                          <div className="text-xs text-neutral-500 dark:text-neutral-400">
                            {unitDisplay.secondary}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num tabular-nums text-neutral-700 dark:text-neutral-300">
                        <div>{formatRp(x.avgPrice)}</div>
                        <div className="text-xs text-neutral-400 dark:text-neutral-500">
                          {isValas && currMeta
                            ? `/ 1 ${currMeta.code}`
                            : isSaham
                              ? '/ lbr'
                              : '/ unit'}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num tabular-nums text-neutral-700 dark:text-neutral-300">
                        {formatRp(x.costBasis)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num tabular-nums">
                        {isValas ? (
                          <div>
                            <div className="text-neutral-800 dark:text-neutral-200 font-medium">
                              {x.currentPrice ? formatRp(x.currentPrice) : 'Isi kurs di bawah'}
                            </div>
                            {liveRate && (
                              <div className="text-xs text-sky-600 dark:text-sky-400">
                                {liveRate.source === 'BNI e-Rate'
                                  ? `BNI Live: Beli ${formatRp(liveRate.buy || liveRate.price)}`
                                  : `Spot: ${formatRp(liveRate.price)}`}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="inline-flex flex-col items-end gap-0.5">
                            <FormattedNumberInput
                              allowDecimal
                              value={config.prices[x.key] || ''}
                              placeholder="Harga"
                              onValueChange={(_str, num) => onUpdatePrice(x.key, num)}
                              className="inline-flex"
                              inputClassName="w-28 text-right bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] rounded-xl px-2.5 py-1 text-xs font-mono-num tabular-nums text-neutral-900 dark:text-neutral-100"
                            />
                            {liveStock && (
                              <span
                                className={`text-xs font-semibold ${
                                  liveStock.changePercent >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                Live {liveStock.changePercent >= 0 ? '▲ +' : '▼ '}
                                {liveStock.changePercent.toFixed(2)}%
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num tabular-nums">
                        <div className="text-neutral-950 dark:text-neutral-100 font-semibold">
                          {x.currentValue !== null ? formatRp(x.currentValue) : '—'}
                        </div>
                        {isValas && (
                          <div className="text-xs text-neutral-500 dark:text-neutral-400">
                            {formatForeignCurrency(x.units, x.symbol)}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num tabular-nums">
                        {pl === null ? (
                          <span className="text-neutral-400">—</span>
                        ) : (
                          <span
                            className={`font-semibold ${
                              pl < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {pl < 0 ? '−' : '+'}
                            {formatRp(Math.abs(pl))}
                            {plPct !== null ? ` (${plPct.toFixed(1)}%)` : ''}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* IDX Stock Watchlist */}
        <div className="pt-5 border-t border-black/[0.06] dark:border-white/[0.07] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-neutral-950 dark:text-white">
                Pantau Saham IHSG (Live IDX)
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Pantau pergerakan harga saham Bursa Efek Indonesia secara live dan catat pembelian langsung ke portofolio.
              </p>
            </div>

            <form onSubmit={handleWatchlistSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={tickerInput}
                onChange={(e) => setTickerInput(e.target.value.toUpperCase())}
                placeholder="Kode saham (mis. BBRI)"
                maxLength={10}
                className="w-44 bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] rounded-xl px-3 py-1.5 text-xs font-mono-num uppercase text-neutral-900 dark:text-neutral-100"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Pantau</span>
              </button>
            </form>
          </div>

          {watchlist.length === 0 ? (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Belum ada emiten di daftar pantau.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {watchlist.map((sym) => {
                const q = liveQuotes[sym];
                const isUp = q ? q.change >= 0 : true;
                return (
                  <motion.div
                    key={sym}
                    whileHover={{ y: -2 }}
                    transition={WORTHFUL_SPRING}
                    className="rounded-2xl bg-neutral-50/90 dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.07] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold font-mono-num text-neutral-950 dark:text-white">
                          {sym}
                        </span>
                        <span className="text-xs text-neutral-400 dark:text-neutral-500">· IDX</span>
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                        {q?.name || 'Menunggu kuotasi…'}
                      </div>
                      <div className="mt-2 flex items-baseline gap-2 font-mono-num tabular-nums">
                        <span className="text-sm font-bold text-neutral-950 dark:text-white">
                          {q ? formatRp(q.price) : '—'}
                        </span>
                        {q && (
                          <span
                            className={`text-xs font-semibold ${
                              isUp
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isUp ? '+' : ''}
                            {q.changePercent.toFixed(2)}%
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onQuickBuyStock(sym, q ? Math.round(q.price) : 0)}
                        className="px-3 py-1.5 text-xs font-bold rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 transition-colors whitespace-nowrap"
                      >
                        + Beli
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveWatchlist(sym)}
                        aria-label={`Hapus ${sym} dari pantauan`}
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* Dedicated Investment Accounts */}
        {investmentAccounts.length > 0 && (
          <div className="pt-5 border-t border-black/[0.06] dark:border-white/[0.07]">
            <h3 className="text-sm font-bold text-neutral-950 dark:text-white mb-1">
              Akun Investasi &amp; Valas Terkait
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-3">
              Rekening khusus investasi seperti BNI Valas, Bibit, atau RDN dipisahkan ke halaman ini agar arus dompet harian tetap bersih.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[560px]">
                <thead>
                  <tr className="border-b border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    <th className="py-2 px-2 text-left">Akun Investasi</th>
                    <th className="py-2 px-2 text-right">Aktivitas</th>
                    <th className="py-2 px-2 text-right">Top-Up / Transfer Masuk</th>
                    <th className="py-2 px-2 text-right">Tarik / Transfer Keluar</th>
                    <th className="py-2 px-2 text-right">Investasi (Beli−Jual)</th>
                    <th className="py-2 px-2 text-right">Kas Mengendap</th>
                  </tr>
                </thead>
                <tbody>
                  {investmentAccounts.map((acc) => (
                    <tr
                      key={acc.account}
                      className="border-b border-black/[0.05] dark:border-white/[0.05]"
                    >
                      <td className="py-2 px-2 text-left font-semibold text-neutral-950 dark:text-white">
                        {acc.account}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-num tabular-nums text-neutral-600 dark:text-neutral-300">
                        {acc.txCount}x
                      </td>
                      <td className="py-2 px-2 text-right font-mono-num tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatRp(acc.transferIn + acc.income)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-num tabular-nums text-rose-600 dark:text-rose-400">
                        {formatRp(acc.transferOut + acc.expense)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-num tabular-nums text-neutral-700 dark:text-neutral-300">
                        {formatRp(acc.investNet)}
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono-num tabular-nums font-bold ${
                          acc.net < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-neutral-950 dark:text-white'
                        }`}
                      >
                        {formatRp(acc.net)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* BNI Forex Rates Table */}
        <div className="pt-5 border-t border-black/[0.06] dark:border-white/[0.07]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="text-sm font-bold text-neutral-950 dark:text-white">
                Referensi Kurs BNI e-Rate ({currencies.join(', ')})
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Nilai aset valas dihitung dari Kurs Jual BNI. Tersinkron otomatis dari kurs BNI (e-Rate) live atau dapat disesuaikan manual.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onSyncLiveKurs}
                disabled={isSyncingLive}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingLive ? 'animate-spin' : ''}`} />
                <span>Sync Kurs BNI</span>
              </button>
              <a
                href="https://www.bni.co.id/id-id/beranda/informasi-valas"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-black/[0.08] dark:border-white/[0.1] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Buka Kurs BNI</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-black/[0.08] dark:border-white/[0.08] text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  <th className="py-2 px-2 text-left">Mata Uang</th>
                  <th className="py-2 px-2 text-right">Kurs BNI Live</th>
                  <th className="py-2 px-2 text-right">Kurs Jual</th>
                  <th className="py-2 px-2 text-right">Kurs Beli</th>
                  <th className="py-2 px-2 text-right">Selisih</th>
                  <th className="py-2 px-2 text-right">Diperbarui</th>
                </tr>
              </thead>
              <tbody>
                {currencies.map((code) => {
                  const meta = getCurrencyInfo(code);
                  const k = config.kurs[code] || { b: 0, j: 0, ts: '' };
                  const spot = liveFx[code];
                  const spread = k.j && k.b ? k.j - k.b : null;
                  return (
                    <tr key={code} className="border-b border-black/[0.05] dark:border-white/[0.05]">
                      <td className="py-2 px-2 text-left">
                        <span className="font-bold text-neutral-950 dark:text-white">
                          {code} ({meta.symbol.trim()})
                        </span>
                        <span className="text-xs text-neutral-500 dark:text-neutral-400 ml-2">
                          {meta.name}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-right font-mono-num tabular-nums text-xs text-sky-600 dark:text-sky-400 font-semibold">
                        {spot
                          ? spot.buy && spot.sell
                            ? `J ${formatRp(spot.sell)} / B ${formatRp(spot.buy)}`
                            : formatRp(spot.price)
                          : '—'}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <FormattedNumberInput
                          allowDecimal
                          aria-label={`Kurs jual ${code}`}
                          value={k.j || ''}
                          onValueChange={(_str, num) => onUpdateKurs(code, 'j', num)}
                          className="inline-flex"
                          inputClassName="w-28 text-right bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] rounded-xl px-2.5 py-1 text-xs font-mono-num tabular-nums text-neutral-900 dark:text-neutral-100"
                        />
                      </td>
                      <td className="py-2 px-2 text-right">
                        <FormattedNumberInput
                          allowDecimal
                          aria-label={`Kurs beli ${code}`}
                          value={k.b || ''}
                          onValueChange={(_str, num) => onUpdateKurs(code, 'b', num)}
                          className="inline-flex"
                          inputClassName="w-28 text-right bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] rounded-xl px-2.5 py-1 text-xs font-mono-num tabular-nums text-neutral-900 dark:text-neutral-100"
                        />
                      </td>
                      <td className="py-2 px-2 text-right font-mono-num tabular-nums text-neutral-600 dark:text-neutral-400">
                        {spread !== null ? spread.toLocaleString('id-ID') : '—'}
                      </td>
                      <td className="py-2 px-2 text-right text-xs text-neutral-500 dark:text-neutral-400">
                        {k.ts || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Investment transaction log */}
        <div className="pt-5 border-t border-black/[0.06] dark:border-white/[0.07]">
          <h3 className="text-sm font-bold text-neutral-950 dark:text-white mb-3">
            Transaksi Investasi pada Periode
          </h3>
          {investTransactions.length === 0 ? (
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              Belum ada transaksi investasi pada periode ini.
            </p>
          ) : (
            <div className="space-y-1.5">
              {investTransactions.slice(0, 20).map((tx) => {
                const isValas = /^valas$/i.test(tx.category);
                const isSaham = /^saham$/i.test(tx.category);
                const unitInfo = isValas
                  ? `${formatForeignCurrency(tx.unit || 0, tx.subcategory)} ${tx.subcategory.toUpperCase()}`
                  : isSaham
                    ? `${(tx.unit || 0).toLocaleString('id-ID')} lbr ${tx.subcategory}`
                    : `${tx.unit || 0} ${tx.subcategory}`;

                return (
                  <div
                    key={tx.id}
                    className="py-2.5 px-3 rounded-2xl bg-neutral-50/90 dark:bg-white/[0.03] flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="min-w-0">
                        <div className="font-semibold text-neutral-950 dark:text-neutral-100 text-xs sm:text-[13px] truncate">
                          {tx.action === -1 ? 'Jual ' : 'Beli '}
                          {unitInfo} @ {formatRp(tx.price || 0)} · {tx.category}
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                          {tx.account} · {formatDateLabel(tx.date)}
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
                        aria-label="Edit investasi"
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/10 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(tx)}
                        aria-label="Hapus investasi"
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
