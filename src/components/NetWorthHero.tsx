import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Maximize2,
  Pencil,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import type { AccountFlow } from '../types/finance';
import {
  getBankCardVisualTheme,
  type NetWorthSummary,
} from '../utils/financeEngine';
import { formatCompactRp, formatRp } from '../utils/format';
import {
  ContactlessGlyph,
  EmvChipSvg,
  LuxuryCardSurfaceOverlay,
} from './WalletCardModal';
import {
  AnimatedNumber,
  WORTHFUL_CARD_SPRING,
  WORTHFUL_SHEET_SPRING,
  WORTHFUL_SPRING,
} from './WorthfulPrimitives';

interface NetWorthHeroProps {
  netWorth: NetWorthSummary;
  accounts: AccountFlow[];
  activeAccountFilter?: string;
  onNavigateAccounts: () => void;
  onSelectWallet?: (accountName: string) => void;
  onAddWallet: () => void;
  onEditWallet?: (accountName: string) => void;
}

type CurveMetric = 'total' | 'cash' | 'invest';

export const NetWorthHero: React.FC<NetWorthHeroProps> = ({
  netWorth,
  accounts,
  activeAccountFilter = '',
  onNavigateAccounts,
  onSelectWallet,
  onAddWallet,
  onEditWallet,
}) => {
  const [metric, setMetric] = useState<CurveMetric>('total');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [lockedIdx, setLockedIdx] = useState<number | null>(null);
  const [selectedStackIdx, setSelectedStackIdx] = useState<number>(0);
  const [expandedInsightOpen, setExpandedInsightOpen] = useState(false);

  const cashSharePct = useMemo(() => {
    const absCash = Math.max(0, netWorth.cashBalance);
    const absInv = Math.max(0, netWorth.investMarketValue);
    const sum = absCash + absInv;
    return sum > 0 ? Math.round((absCash / sum) * 100) : 100;
  }, [netWorth]);

  const topWallets = useMemo(
    () =>
      [...accounts]
        .filter((a) => !a.isInvestment)
        .sort((a, b) => {
          const customDiff = (b.isCustomCard ? 1 : 0) - (a.isCustomCard ? 1 : 0);
          if (customDiff !== 0) return customDiff;
          return Math.abs(b.net) - Math.abs(a.net) || b.txCount - a.txCount;
        })
        .slice(0, 5),
    [accounts]
  );

  const displayedWallets = topWallets.length > 0 ? topWallets : accounts.slice(0, 5);

  const points = netWorth.points;
  const W = 680;
  const H = 192;
  const padL = 12;
  const padR = 12;
  const padT = 18;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const seriesValues = useMemo(
    () =>
      points.map((p) =>
        metric === 'cash' ? p.cash : metric === 'invest' ? p.invest : p.total
      ),
    [points, metric]
  );

  const minVal = seriesValues.length > 0 ? Math.min(...seriesValues, 0) : 0;
  const maxVal = seriesValues.length > 0 ? Math.max(...seriesValues, 1) : 1;
  const valSpan = Math.max(1, maxVal - minVal);

  const coords = seriesValues.map((v, i) => {
    const x =
      points.length <= 1
        ? padL + plotW / 2
        : padL + (i / (points.length - 1)) * plotW;
    const y = padT + plotH - ((v - minVal) / valSpan) * plotH;
    return { x, y, v, pt: points[i] };
  });

  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = ((p0.x + p1.x) / 2).toFixed(1);
      d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  };

  const linePath = buildSmoothPath(coords);
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${H - padB} L ${coords[0].x.toFixed(1)} ${H - padB} Z`
      : '';

  const activePointIdx =
    hoverIdx !== null && coords[hoverIdx]
      ? hoverIdx
      : lockedIdx !== null && coords[lockedIdx]
        ? lockedIdx
        : null;
  const activeCoord = activePointIdx !== null ? coords[activePointIdx] : null;
  const isDeltaPositive = netWorth.monthDelta >= 0;

  // Scrubbed hero number: updates smoothly when hovering or tapping along Worthful spline
  const currentBaselineValue =
    metric === 'cash'
      ? netWorth.cashBalance
      : metric === 'invest'
        ? netWorth.investMarketValue
        : netWorth.totalNetWorth;
  const displayHeadlineValue = activeCoord ? activeCoord.v : currentBaselineValue;
  const displayCashValue = activeCoord ? activeCoord.pt.cash : netWorth.cashBalance;
  const displayInvestValue = activeCoord
    ? activeCoord.pt.invest
    : netWorth.investMarketValue;

  const strokeColor =
    metric === 'invest' ? '#0EA5E9' : metric === 'cash' ? '#111827' : '#10B981';

  const resolveSvgIndex = (ev: React.PointerEvent<SVGRectElement>) => {
    if (coords.length === 0) return null;
    const svg = ev.currentTarget.ownerSVGElement;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / rect.width) * W;
    return Math.max(
      0,
      Math.min(
        coords.length - 1,
        Math.round(((px - padL) / plotW) * Math.max(1, coords.length - 1))
      )
    );
  };

  const handleSvgPointerMove = (ev: React.PointerEvent<SVGRectElement>) => {
    const idx = resolveSvgIndex(ev);
    if (idx !== null) setHoverIdx(idx);
  };

  const handleSvgClick = (ev: React.PointerEvent<SVGRectElement>) => {
    const idx = resolveSvgIndex(ev);
    if (idx === null) return;
    setLockedIdx((prev) => (prev === idx ? null : idx));
  };

  return (
    <>
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left 7 cols: Worthful Soft Mint Net Worth Tile + Scrubbing Spline */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={WORTHFUL_SPRING}
          className="lg:col-span-7 bento-card worthful-tile-mint p-5 sm:p-6 flex flex-col justify-between relative overflow-hidden"
        >
          <div>
            {/* Row 1: Stationary top bar — label on left, metric tabs ALWAYS visible & fixed on right */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-emerald-900/80 dark:text-emerald-300/90 truncate">
                  {activeCoord
                    ? `${
                        metric === 'cash'
                          ? 'Kas & Bank'
                          : metric === 'invest'
                            ? 'Investasi & Valas'
                            : 'Kekayaan Bersih'
                      } · ${activeCoord.pt.label}`
                    : metric === 'cash'
                      ? 'Total Kas & Bank'
                      : metric === 'invest'
                        ? 'Total Investasi & Valas'
                        : 'Total Kekayaan Bersih (Net Worth)'}
                </span>
                {lockedIdx !== null && (
                  <button
                    type="button"
                    onClick={() => setLockedIdx(null)}
                    className="text-[11px] font-bold text-neutral-700 dark:text-neutral-200 underline underline-offset-2 shrink-0"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                <div
                  className="inline-flex rounded-full bg-black/[0.06] dark:bg-white/[0.08] p-1"
                  role="tablist"
                  aria-label="Pilih metrik grafik kekayaan bersih"
                >
                  {(
                    [
                      ['total', 'Total'],
                      ['cash', 'Kas'],
                      ['invest', 'Aset'],
                    ] as const
                  ).map(([k, lbl]) => {
                    const active = metric === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setMetric(k)}
                        className={`relative px-3 py-1 text-xs font-bold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'text-neutral-950 dark:text-white'
                            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="worthful-nw-metric-pill"
                            transition={WORTHFUL_SPRING}
                            className="absolute inset-0 rounded-full bg-white dark:bg-[#232328] shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{lbl}</span>
                      </button>
                    );
                  })}
                </div>

                {points.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setExpandedInsightOpen(true)}
                    aria-label="Perluas wawasan Net Worth"
                    title="Lihat rincian lengkap"
                    className="p-2 rounded-full bg-white/75 dark:bg-white/[0.08] text-neutral-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/[0.15] transition-colors shrink-0 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Row 2: Hero Headline + Stable Delta Line */}
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 min-h-[42px]">
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight font-mono-num tabular-nums text-neutral-950 dark:text-white">
                <AnimatedNumber
                  value={displayHeadlineValue}
                  formatter={formatRp}
                  durationMs={activeCoord ? 120 : 480}
                />
              </h2>
              {points.length > 0 && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold font-mono-num tabular-nums ${
                    activeCoord
                      ? 'text-neutral-600 dark:text-neutral-300'
                      : isDeltaPositive
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {!activeCoord &&
                    (isDeltaPositive ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    ))}
                  <span>
                    {activeCoord
                      ? `Posisi ${activeCoord.pt.label}`
                      : `${isDeltaPositive ? '+' : '−'}${formatCompactRp(
                          Math.abs(netWorth.monthDelta)
                        )}${
                          netWorth.monthDeltaPct !== null
                            ? ` (${netWorth.monthDeltaPct >= 0 ? '+' : ''}${netWorth.monthDeltaPct.toFixed(1)}%)`
                            : ''
                        }`}
                  </span>
                </span>
              )}
            </div>

            {/* Cash vs Investment animated proportion bar + clickable metric breakdown */}
            <div className="mt-4 space-y-2.5">
              <div className="h-2 w-full rounded-full bg-black/[0.07] dark:bg-white/[0.08] overflow-hidden flex">
                <motion.div
                  className="h-full bg-emerald-600 dark:bg-emerald-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${cashSharePct}%` }}
                  transition={WORTHFUL_SPRING}
                />
                <motion.div
                  className="h-full bg-sky-500 dark:bg-sky-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(0, 100 - cashSharePct)}%` }}
                  transition={WORTHFUL_SPRING}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setMetric((m) => (m === 'cash' ? 'total' : 'cash'))}
                  className={`inline-flex items-center gap-2 px-2 py-1 -ml-2 rounded-lg transition-colors cursor-pointer ${
                    metric === 'cash'
                      ? 'bg-white/75 dark:bg-white/[0.1] text-neutral-950 dark:text-white'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-xs bg-emerald-600 dark:bg-emerald-400 shrink-0" />
                  <span>Kas &amp; Bank</span>
                  <span className="font-mono-num tabular-nums font-bold text-neutral-950 dark:text-white">
                    {formatRp(displayCashValue)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setMetric((m) => (m === 'invest' ? 'total' : 'invest'))}
                  className={`inline-flex items-center gap-2 px-2 py-1 -mr-2 rounded-lg transition-colors cursor-pointer ${
                    metric === 'invest'
                      ? 'bg-white/75 dark:bg-white/[0.1] text-neutral-950 dark:text-white'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-xs bg-sky-500 dark:bg-sky-400 shrink-0" />
                  <span>Investasi &amp; Valas</span>
                  <span className="font-mono-num tabular-nums font-bold text-neutral-950 dark:text-white">
                    {formatRp(displayInvestValue)}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Animated Net Worth Spline with Pointer Scrubbing & Tap Lock */}
          <div className="mt-5 relative">
            {points.length === 0 ? (
              <div className="h-[164px] flex items-center justify-center rounded-2xl bg-white/60 dark:bg-white/[0.04] text-xs text-neutral-600 dark:text-neutral-400">
                Catat transaksi pertama untuk melihat kurva pertumbuhan kekayaan bersih.
              </div>
            ) : (
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="w-full h-[174px] overflow-visible select-none"
                role="img"
                aria-label="Grafik pertumbuhan kekayaan bersih bulanan"
              >
                <defs>
                  <linearGradient id="worthfulNwHeroGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
                    <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {[0.25, 0.5, 0.75, 1].map((t) => {
                  const y = padT + plotH * (1 - t);
                  return (
                    <line
                      key={t}
                      x1={padL}
                      x2={W - padR}
                      y1={y}
                      y2={y}
                      className="stroke-emerald-950/10 dark:stroke-white/[0.08]"
                      strokeDasharray="3 4"
                      strokeWidth={1}
                    />
                  );
                })}

                {areaPath && (
                  <motion.path
                    key={`area-${metric}-${points.length}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.4 }}
                    d={areaPath}
                    fill="url(#worthfulNwHeroGrad)"
                  />
                )}
                {linePath && (
                  <motion.path
                    key={`line-${metric}-${points.length}`}
                    initial={{ pathLength: 0, opacity: 0.4 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                    d={linePath}
                    fill="none"
                    stroke={strokeColor}
                    className={metric === 'cash' ? 'dark:stroke-white' : undefined}
                    strokeWidth={2.8}
                    strokeLinecap="round"
                  />
                )}

                {activeCoord && (
                  <g>
                    <line
                      x1={activeCoord.x}
                      x2={activeCoord.x}
                      y1={padT}
                      y2={H - padB}
                      className="stroke-neutral-900/35 dark:stroke-white/40"
                      strokeDasharray="3 3"
                      strokeWidth={1.2}
                    />
                    <circle
                      cx={activeCoord.x}
                      cy={activeCoord.y}
                      r={10}
                      fill={strokeColor}
                      fillOpacity={0.2}
                    />
                    <circle
                      cx={activeCoord.x}
                      cy={activeCoord.y}
                      r={5}
                      fill={strokeColor}
                      className="stroke-white dark:stroke-[#0D1E16]"
                      strokeWidth={2}
                    />
                  </g>
                )}

                {coords.map((c, idx) => {
                  const showLabel =
                    points.length <= 8 ||
                    idx === 0 ||
                    idx === points.length - 1 ||
                    idx % Math.ceil(points.length / 6) === 0;
                  return (
                    <g key={c.pt.month}>
                      {showLabel && (
                        <text
                          x={c.x}
                          y={H - 5}
                          textAnchor="middle"
                          fontSize={10}
                          className={
                            activePointIdx === idx
                              ? 'fill-neutral-950 dark:fill-white font-bold'
                              : 'fill-neutral-500 dark:fill-neutral-400 font-medium'
                          }
                        >
                          {c.pt.label}
                        </text>
                      )}
                      {activePointIdx !== idx && points.length <= 12 && (
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r={3}
                          fill={strokeColor}
                          className="stroke-white dark:stroke-[#0D1E16]"
                          strokeWidth={1.6}
                        />
                      )}
                    </g>
                  );
                })}

                <rect
                  x={padL}
                  y={0}
                  width={Math.max(1, plotW)}
                  height={H}
                  fill="transparent"
                  className="cursor-ew-resize"
                  onPointerMove={handleSvgPointerMove}
                  onPointerLeave={() => setHoverIdx(null)}
                  onClick={handleSvgClick}
                />
              </svg>
            )}
          </div>
        </motion.div>

        {/* Right 5 cols: Luxury Private-Banking Interactive Wallet Card Stack */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...WORTHFUL_SPRING, delay: 0.05 }}
          className="lg:col-span-5 bento-card p-5 sm:p-6 flex flex-col justify-between overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-neutral-950 dark:bg-amber-200/15 text-amber-200 dark:text-amber-300 flex items-center justify-center shrink-0 shadow-xs">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold tracking-tight text-neutral-950 dark:text-white truncate">
                  Dompet &amp; Kartu
                </h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                  Pilih kartu untuk menonjolkan &amp; menyaring
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                transition={WORTHFUL_SPRING}
                onClick={onAddWallet}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-full bg-neutral-950 hover:bg-neutral-800 dark:bg-amber-100 dark:hover:bg-white text-white dark:text-neutral-950 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </motion.button>

              <button
                type="button"
                onClick={onNavigateAccounts}
                className="inline-flex items-center gap-1 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Semua ({accounts.length})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {displayedWallets.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center rounded-[26px] border border-dashed border-black/[0.1] dark:border-amber-200/20 bg-gradient-to-br from-neutral-50 to-neutral-100/60 dark:from-[#17171B] dark:to-[#111114] p-6">
              <div className="w-11 h-11 rounded-full bg-neutral-950 dark:bg-amber-200/15 text-amber-200 dark:text-amber-300 flex items-center justify-center mb-3 shadow-sm">
                <Plus className="w-5 h-5" />
              </div>
              <p className="text-sm font-extrabold text-neutral-950 dark:text-white">
                Koleksi Kartu Dompet Kosong
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 max-w-[230px]">
                Tambahkan rekening bank, e-wallet, atau kas tunai dengan tampilan kartu metalik pribadi.
              </p>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={WORTHFUL_SPRING}
                onClick={onAddWallet}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-neutral-950 hover:bg-neutral-800 dark:bg-amber-100 dark:hover:bg-white text-white dark:text-neutral-950 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Kartu Dompet</span>
              </motion.button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-3 py-1">
              <div className="relative flex flex-col">
                {displayedWallets.map((acc, idx) => {
                  const theme = getBankCardVisualTheme(
                    acc.account,
                    acc.isInvestment,
                    acc.cardFinish,
                    acc.last4,
                    acc.templateGroup
                  );
                  const isLight = Boolean(theme.isLight);
                  const isFocused = selectedStackIdx === idx;
                  const isFiltered = activeAccountFilter === acc.account;
                  const offsetY =
                    idx === 0
                      ? 0
                      : idx <= selectedStackIdx
                        ? -8 * idx
                        : 14;

                  return (
                    <motion.div
                      key={acc.account}
                      role="button"
                      tabIndex={0}
                      layout
                      onClick={() => {
                        setSelectedStackIdx(idx);
                        if (onSelectWallet) onSelectWallet(acc.account);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedStackIdx(idx);
                          if (onSelectWallet) onSelectWallet(acc.account);
                        }
                      }}
                      whileHover={{ y: -6, scale: 1.015 }}
                      whileTap={{ scale: 0.985 }}
                      animate={{
                        y: isFocused ? -4 : offsetY,
                        scale: isFocused ? 1.015 : 0.96 + idx * 0.01,
                      }}
                      transition={WORTHFUL_CARD_SPRING}
                      style={{ zIndex: isFocused ? 30 : 10 + idx }}
                      className={`group relative w-full overflow-hidden rounded-[26px] bg-gradient-to-br ${theme.gradient} p-4 text-left ${
                        isLight ? 'text-neutral-950' : 'text-white'
                      } shadow-[0_14px_30px_-10px_rgba(0,0,0,0.34)] cursor-pointer luxury-card-sheen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                        idx > 0 ? '-mt-7' : ''
                      } ${
                        isFiltered
                          ? 'ring-2 ring-neutral-950 dark:ring-amber-200 ring-offset-2 ring-offset-white dark:ring-offset-[#121215]'
                          : ''
                      }`}
                    >
                      <LuxuryCardSurfaceOverlay
                        accentLine={theme.accentLine}
                        pattern={theme.pattern}
                        isLight={isLight}
                      />

                      <div className="relative z-10 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <EmvChipSvg tone={theme.chipTone} compact />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`text-[11px] font-extrabold tracking-[0.12em] truncate ${
                                    isLight ? 'text-neutral-950' : 'text-white/95'
                                  }`}
                                >
                                  {theme.brandLabel}
                                </span>
                                <span
                                  className={`text-[9px] tracking-[0.16em] hidden sm:inline ${
                                    isLight ? 'text-neutral-500' : 'text-amber-100/70'
                                  }`}
                                >
                                  {theme.tierLabel}
                                </span>
                              </div>
                              <div
                                className={`text-[10px] font-mono-num tabular-nums tracking-wider ${
                                  isLight ? 'text-neutral-500' : 'text-white/65'
                                }`}
                              >
                                •••• {theme.maskedDigits}
                              </div>
                            </div>
                          </div>
                          <div
                            className={`mt-2 text-sm font-bold truncate ${
                              isLight ? 'text-neutral-950' : 'text-white'
                            }`}
                          >
                            {acc.account}
                          </div>
                        </div>

                        <div className="text-right shrink-0 flex flex-col items-end">
                          <div className="flex items-center gap-1.5 mb-1">
                            {onEditWallet && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEditWallet(acc.account);
                                }}
                                aria-label={`Atur kartu ${acc.account}`}
                                title="Atur tampilan & saldo awal kartu"
                                className={`p-1.5 rounded-full opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer ${
                                  isLight
                                    ? 'bg-black/[0.06] hover:bg-black/[0.12] text-neutral-700 hover:text-neutral-950'
                                    : 'bg-white/10 hover:bg-white/20 text-white/80 hover:text-white'
                                }`}
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            )}
                            <ContactlessGlyph
                              className={`w-3.5 h-3.5 ${
                                isLight ? 'text-neutral-500' : 'text-white/60'
                              }`}
                            />
                          </div>
                          <div className="text-base font-extrabold font-mono-num tabular-nums tracking-tight">
                            {formatRp(acc.net)}
                          </div>
                          <div
                            className={`text-[11px] font-mono-num tabular-nums ${
                              isLight ? 'text-neutral-600' : 'text-white/75'
                            }`}
                          >
                            {acc.txCount > 0
                              ? `${acc.txCount} transaksi`
                              : acc.initialBalance > 0
                                ? 'Saldo awal'
                                : 'Siap dipakai'}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onAddWallet}
                className="mt-1 w-full py-2.5 px-4 rounded-full border border-dashed border-black/[0.12] dark:border-white/[0.14] hover:border-neutral-950/30 dark:hover:border-amber-200/40 bg-neutral-50/70 dark:bg-white/[0.02] hover:bg-neutral-100/80 dark:hover:bg-white/[0.05] text-xs font-bold text-neutral-700 dark:text-neutral-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Dompet Baru ke Kartu</span>
              </button>
            </div>
          )}
        </motion.div>
      </section>

      {/* Expandable Full-Insight Modal Sheet (Worthful Expandable Tile Behavior) */}
      <AnimatePresence>
        {expandedInsightOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm"
            onClick={() => setExpandedInsightOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.96 }}
              transition={WORTHFUL_SHEET_SPRING}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-xl bento-card rounded-t-3xl sm:rounded-3xl p-6 max-h-[85vh] overflow-y-auto shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                <div>
                  <h3 className="text-base font-extrabold text-neutral-950 dark:text-white">
                    Riwayat Kekayaan Bersih Bulanan
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Akumulasi kas bank, dompet digital, serta nilai pasar investasi &amp; valas
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedInsightOpen(false)}
                  aria-label="Tutup rincian"
                  className="p-2 rounded-xl text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/[0.08] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4 divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {[...points].reverse().map((pt) => (
                  <div
                    key={pt.month}
                    className="py-3 flex items-center justify-between gap-4 text-xs"
                  >
                    <div>
                      <div className="font-bold text-neutral-950 dark:text-white">
                        {pt.label}
                      </div>
                      <div className="text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono-num tabular-nums">
                        Kas {formatCompactRp(pt.cash)} · Investasi {formatCompactRp(pt.invest)}
                      </div>
                    </div>
                    <div className="text-right font-mono-num tabular-nums">
                      <div className="text-sm font-extrabold text-neutral-950 dark:text-white">
                        {formatRp(pt.total)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
