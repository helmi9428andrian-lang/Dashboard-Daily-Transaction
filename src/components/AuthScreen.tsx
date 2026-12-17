import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ChevronRight,
  LineChart,
  Lock,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  TrendingUp,
  Upload,
  UserPlus,
} from 'lucide-react';
import type { UserProfile } from '../types/finance';
import { PROFILE_COLORS } from '../services/localProfiles';
import {
  AnimatedNumber,
  WORTHFUL_SPRING,
} from './WorthfulPrimitives';

interface AuthScreenProps {
  isDark: boolean;
  onToggleDark: () => void;
  profiles: UserProfile[];
  lockedProfile?: UserProfile | null;
  onSelectProfile: (profile: UserProfile, pin?: string) => Promise<boolean>;
  onCreateProfile: (name: string, color: string, pin?: string) => Promise<void>;
  onImportBackupFile: (rawText: string) => Promise<void>;
}

type StageModuleId = 'cashflow' | 'calendar' | 'assets';

interface StageModule {
  id: StageModuleId;
  label: string;
  caption: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const STAGE_MODULES: StageModule[] = [
  {
    id: 'cashflow',
    label: 'Arus Kas',
    caption: 'Grafik pertumbuhan & sub-kategori',
    Icon: TrendingUp,
  },
  {
    id: 'calendar',
    label: 'Kalender',
    caption: 'Aktivitas harian & jadwal E-Bill',
    Icon: CalendarDays,
  },
  {
    id: 'assets',
    label: 'Aset & Valas',
    caption: 'Saham IDX & kurs BNI e-Rate',
    Icon: LineChart,
  },
];

const STAGE_DURATION_MS = 6500;

/* --- Illustrative interactive preview data (product panorama) --- */

interface TrajectoryPoint {
  month: string;
  x: number;
  y: number;
  value: number;
  delta: string;
  positive: boolean;
}

const TRAJECTORY_POINTS: TrajectoryPoint[] = [
  { month: 'Jul', x: 14, y: 94, value: 118400000, delta: '+2,1%', positive: true },
  { month: 'Agu', x: 72, y: 80, value: 124900000, delta: '+5,5%', positive: true },
  { month: 'Sep', x: 130, y: 86, value: 122150000, delta: '-2,2%', positive: false },
  { month: 'Okt', x: 188, y: 60, value: 133800000, delta: '+9,5%', positive: true },
  { month: 'Nov', x: 246, y: 44, value: 141200000, delta: '+5,5%', positive: true },
  { month: 'Des', x: 306, y: 20, value: 148620000, delta: '+5,3%', positive: true },
];

interface PreviewSubCategory {
  name: string;
  pct: number;
  amount: string;
  widthClass: string;
}

interface PreviewCategory {
  id: string;
  name: string;
  shortName: string;
  pct: number;
  amount: string;
  barClass: string;
  widthClass: string;
  subs: PreviewSubCategory[];
}

const SUB_OPACITY_CLASSES = ['opacity-100', 'opacity-65', 'opacity-35'];

const PREVIEW_CATEGORIES: PreviewCategory[] = [
  {
    id: 'food',
    name: 'Makanan & Minuman',
    shortName: 'Makanan',
    pct: 38,
    amount: 'Rp 4,5 jt',
    barClass: 'bg-orange-500',
    widthClass: 'w-[38%]',
    subs: [
      { name: 'Makan Harian', pct: 52, amount: 'Rp 2,3 jt', widthClass: 'w-[52%]' },
      { name: 'Kopi & Camilan', pct: 28, amount: 'Rp 1,3 jt', widthClass: 'w-[28%]' },
      { name: 'Bahan Dapur', pct: 20, amount: 'Rp 900 rb', widthClass: 'w-[20%]' },
    ],
  },
  {
    id: 'bills',
    name: 'Tagihan & Utilitas',
    shortName: 'Tagihan',
    pct: 24,
    amount: 'Rp 2,8 jt',
    barClass: 'bg-amber-500',
    widthClass: 'w-[24%]',
    subs: [
      { name: 'Listrik PLN', pct: 48, amount: 'Rp 1,3 jt', widthClass: 'w-[48%]' },
      { name: 'Internet Fiber', pct: 32, amount: 'Rp 900 rb', widthClass: 'w-[32%]' },
      { name: 'Air & BPJS', pct: 20, amount: 'Rp 600 rb', widthClass: 'w-[20%]' },
    ],
  },
  {
    id: 'invest',
    name: 'Alokasi Aset',
    shortName: 'Aset',
    pct: 20,
    amount: 'Rp 2,4 jt',
    barClass: 'bg-emerald-500',
    widthClass: 'w-[20%]',
    subs: [
      { name: 'Saham IDX', pct: 65, amount: 'Rp 1,6 jt', widthClass: 'w-[65%]' },
      { name: 'Valas USD', pct: 35, amount: 'Rp 800 rb', widthClass: 'w-[35%]' },
    ],
  },
  {
    id: 'transport',
    name: 'Transportasi',
    shortName: 'Transport',
    pct: 18,
    amount: 'Rp 2,1 jt',
    barClass: 'bg-sky-500',
    widthClass: 'w-[18%]',
    subs: [
      { name: 'BBM & Tol', pct: 60, amount: 'Rp 1,3 jt', widthClass: 'w-[60%]' },
      { name: 'Parkir & Ojek', pct: 40, amount: 'Rp 800 rb', widthClass: 'w-[40%]' },
    ],
  },
];

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const INCOME_DAYS = new Set([1, 15, 25]);
const EXPENSE_DAYS = new Set([2, 4, 6, 9, 12, 14, 18, 21, 24, 27]);

interface PreviewBill {
  day: number;
  title: string;
  amount: string;
  status: string;
  toneClass: string;
}

const PREVIEW_BILLS: PreviewBill[] = [
  {
    day: 10,
    title: 'BPJS Kesehatan',
    amount: 'Rp 150.000',
    status: 'Lunas',
    toneClass: 'text-emerald-700 dark:text-emerald-400',
  },
  {
    day: 15,
    title: 'Listrik PLN',
    amount: 'Rp 640.000',
    status: 'Jatuh tempo',
    toneClass: 'text-amber-700 dark:text-amber-300',
  },
  {
    day: 20,
    title: 'Internet Fiber',
    amount: 'Rp 425.000',
    status: 'Terjadwal',
    toneClass: 'text-sky-700 dark:text-sky-300',
  },
  {
    day: 25,
    title: 'Iuran Lingkungan',
    amount: 'Rp 275.000',
    status: 'Terjadwal',
    toneClass: 'text-sky-700 dark:text-sky-300',
  },
];

const BILL_DAYS = new Set(PREVIEW_BILLS.map((b) => b.day));

interface PreviewAsset {
  symbol: string;
  name: string;
  price: string;
  change: string;
  positive: boolean;
  series: number[];
}

const PREVIEW_ASSETS: PreviewAsset[] = [
  {
    symbol: 'IHSG',
    name: 'Indeks Harga Saham Gabungan',
    price: '7.284,40',
    change: '+0,84%',
    positive: true,
    series: [19, 17, 20, 15, 16, 11, 12, 7],
  },
  {
    symbol: 'BBCA',
    name: 'Bank Central Asia Tbk',
    price: 'Rp 10.125',
    change: '+1,50%',
    positive: true,
    series: [21, 19, 18, 16, 14, 15, 10, 6],
  },
  {
    symbol: 'USD / IDR',
    name: 'Kurs BNI e-Rate',
    price: 'Rp 16.185',
    change: '-0,18%',
    positive: false,
    series: [10, 12, 9, 14, 13, 16, 15, 17],
  },
  {
    symbol: 'SGD / IDR',
    name: 'Kurs BNI e-Rate',
    price: 'Rp 12.040',
    change: '+0,22%',
    positive: true,
    series: [18, 16, 17, 15, 14, 13, 11, 10],
  },
];

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function formatIdr(val: number): string {
  return `Rp ${Math.round(val).toLocaleString('id-ID')}`;
}

function getInitials(raw: string): string {
  return (
    raw
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'P'
  );
}

/* --- Sub-views for the 4 interactive panorama modules --- */

const CashflowPreview: React.FC = () => {
  const [activeMonthIdx, setActiveMonthIdx] = useState(5);
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);

  const linePath = useMemo(() => buildSmoothPath(TRAJECTORY_POINTS), []);
  const areaPath = useMemo(() => {
    const first = TRAJECTORY_POINTS[0];
    const last = TRAJECTORY_POINTS[TRAJECTORY_POINTS.length - 1];
    return `${linePath} L ${last.x} 112 L ${first.x} 112 Z`;
  }, [linePath]);

  const activePoint = TRAJECTORY_POINTS[activeMonthIdx];
  const activeCategory = useMemo(
    () => PREVIEW_CATEGORIES.find((c) => c.id === selectedCatId) ?? null,
    [selectedCatId]
  );

  return (
    <div className="flex flex-col justify-between gap-3 sm:gap-4 h-full">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between gap-x-4 gap-y-1">
        <div>
          <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
            Total Kekayaan Bersih · {activePoint.month}
          </p>
          <div className="mt-0.5 flex items-baseline gap-2">
            <AnimatedNumber
              value={activePoint.value}
              formatter={formatIdr}
              className="text-xl sm:text-[26px] font-extrabold tracking-tight font-mono-num text-neutral-950 dark:text-white"
            />
            <span
              className={`text-xs font-bold font-mono-num ${
                activePoint.positive
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {activePoint.delta}
            </span>
          </div>
        </div>

        {/* Compact single-line cashflow on mobile */}
        <p className="flex sm:hidden items-center gap-2 text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
          <span>
            Masuk <strong className="font-mono-num text-neutral-900 dark:text-neutral-100">24,5 jt</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Keluar <strong className="font-mono-num text-neutral-900 dark:text-neutral-100">11,8 jt</strong>
          </span>
        </p>

        {/* Two-column cashflow on desktop */}
        <div className="hidden sm:flex items-center gap-4 text-[11px] tabular-nums">
          <div>
            <span className="text-neutral-500 dark:text-neutral-400 block">Masuk</span>
            <span className="font-bold text-neutral-900 dark:text-neutral-100 font-mono-num">
              Rp 24,5 jt
            </span>
          </div>
          <span aria-hidden="true" className="w-px h-6 bg-black/[0.08] dark:bg-white/[0.1]" />
          <div>
            <span className="text-neutral-500 dark:text-neutral-400 block">Keluar</span>
            <span className="font-bold text-neutral-900 dark:text-neutral-100 font-mono-num">
              Rp 11,8 jt
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 sm:gap-5 items-end">
        {/* Interactive smooth trajectory chart */}
        <div className="sm:col-span-7">
          <svg
            viewBox="0 0 320 116"
            className="w-full h-[88px] sm:h-[126px] overflow-visible"
            role="img"
            aria-label="Grafik tren kekayaan bersih enam bulan"
          >
            <defs>
              <linearGradient id="auth-spline-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
              </linearGradient>
            </defs>

            {[28, 60, 92].map((y) => (
              <line
                key={y}
                x1="8"
                y1={y}
                x2="312"
                y2={y}
                stroke="currentColor"
                strokeWidth="1"
                className="text-neutral-900/[0.06] dark:text-white/[0.07]"
              />
            ))}

            <motion.path
              d={areaPath}
              fill="url(#auth-spline-fill)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            />

            <motion.path
              d={linePath}
              fill="none"
              stroke="#10B981"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0.5 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            />

            <motion.line
              initial={false}
              animate={{ x: activePoint.x }}
              transition={WORTHFUL_SPRING}
              x1="0"
              y1="14"
              x2="0"
              y2="110"
              stroke="currentColor"
              strokeDasharray="2 3"
              strokeWidth="1"
              className="text-emerald-600/35 dark:text-emerald-400/35"
            />

            <motion.g
              initial={false}
              animate={{ x: activePoint.x, y: activePoint.y }}
              transition={WORTHFUL_SPRING}
            >
              <circle r="10" className="fill-emerald-500/18 dark:fill-emerald-400/20" />
              <circle
                r="4.5"
                className="fill-emerald-600 dark:fill-emerald-400 stroke-white dark:stroke-[#111115]"
                strokeWidth="2"
              />
            </motion.g>

            {TRAJECTORY_POINTS.map((pt, idx) => (
              <circle
                key={pt.month}
                cx={pt.x}
                cy={pt.y}
                r="18"
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setActiveMonthIdx(idx)}
                onClick={() => setActiveMonthIdx(idx)}
              />
            ))}
          </svg>

          <div className="mt-1 grid grid-cols-6 gap-1">
            {TRAJECTORY_POINTS.map((pt, idx) => {
              const selected = idx === activeMonthIdx;
              return (
                <button
                  key={pt.month}
                  type="button"
                  onClick={() => setActiveMonthIdx(idx)}
                  onMouseEnter={() => setActiveMonthIdx(idx)}
                  className={`py-0.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {pt.month}
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive category -> sub-category breakdown */}
        <div className="sm:col-span-5">
          <div className="flex items-center justify-between gap-2 mb-2 sm:mb-2.5">
            {activeCategory ? (
              <button
                type="button"
                onClick={() => setSelectedCatId(null)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-900 dark:text-white hover:opacity-75 transition-opacity cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                <span className="truncate max-w-[160px]">{activeCategory.shortName}</span>
              </button>
            ) : (
              <span className="text-[11px] font-bold text-neutral-700 dark:text-neutral-200">
                Kategori
              </span>
            )}
            <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
              {activeCategory ? 'Sub-kategori' : 'Ketuk untuk detail'}
            </span>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {activeCategory ? (
              <motion.div
                key={`sub-${activeCategory.id}`}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                {/* Compact segmented bar + legend on mobile */}
                <div className="sm:hidden space-y-2">
                  <div className="flex h-2 rounded-full overflow-hidden gap-0.5 bg-neutral-900/[0.06] dark:bg-white/[0.08]">
                    {activeCategory.subs.map((sub, i) => (
                      <motion.div
                        key={sub.name}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{
                          duration: 0.4,
                          delay: i * 0.04,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className={`${sub.widthClass} h-full rounded-full origin-left ${activeCategory.barClass} ${SUB_OPACITY_CLASSES[i] ?? 'opacity-40'}`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                    {activeCategory.subs.map((sub, i) => (
                      <span key={sub.name} className="inline-flex items-center gap-1.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeCategory.barClass} ${SUB_OPACITY_CLASSES[i] ?? 'opacity-40'}`}
                        />
                        <span className="font-medium text-neutral-800 dark:text-neutral-200">
                          {sub.name}
                        </span>
                        <span className="font-mono-num text-neutral-500 dark:text-neutral-400">
                          {sub.pct}%
                        </span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Stacked sub-category bars on desktop */}
                <div className="hidden sm:block space-y-3">
                  {activeCategory.subs.map((sub, i) => (
                    <div key={sub.name}>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                          {sub.name}
                        </span>
                        <span className="font-mono-num text-neutral-500 dark:text-neutral-400">
                          {sub.pct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-neutral-900/[0.06] dark:bg-white/[0.08] overflow-hidden">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: sub.pct / 100 }}
                          transition={{
                            duration: 0.45,
                            delay: i * 0.05,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className={`h-full rounded-full origin-left ${activeCategory.barClass}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="root-cats"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                {/* Compact single segmented bar + 2x2 grid on mobile */}
                <div className="sm:hidden space-y-2">
                  <div className="flex h-2 rounded-full overflow-hidden gap-0.5 bg-neutral-900/[0.06] dark:bg-white/[0.08]">
                    {PREVIEW_CATEGORIES.map((cat, i) => (
                      <motion.button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCatId(cat.id)}
                        aria-label={`Lihat sub-kategori ${cat.name}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{
                          duration: 0.45,
                          delay: i * 0.04,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className={`${cat.widthClass} h-full rounded-full origin-left cursor-pointer ${cat.barClass}`}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                    {PREVIEW_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCatId(cat.id)}
                        className="flex items-center justify-between gap-1.5 py-0.5 text-left text-[11px] rounded-lg active:bg-neutral-900/[0.05] dark:active:bg-white/[0.07] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cat.barClass}`} />
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate">
                            {cat.shortName}
                          </span>
                        </span>
                        <span className="font-mono-num text-neutral-500 dark:text-neutral-400 shrink-0">
                          {cat.pct}%
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Clean stacked category bars on desktop */}
                <div className="hidden sm:block space-y-2.5">
                  {PREVIEW_CATEGORIES.map((cat, i) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCatId(cat.id)}
                      className="group w-full text-left cursor-pointer focus-visible:outline-none"
                    >
                      <div className="flex items-center justify-between text-[11px] mb-1 gap-1">
                        <span className="font-semibold text-neutral-800 dark:text-neutral-200 group-hover:text-neutral-950 dark:group-hover:text-white inline-flex items-center gap-0.5 truncate">
                          {cat.shortName}
                          <ChevronRight className="w-3 h-3 opacity-0 -translate-x-0.5 group-hover:opacity-65 group-hover:translate-x-0 transition-all shrink-0" />
                        </span>
                        <span className="font-mono-num text-neutral-500 dark:text-neutral-400 shrink-0">
                          {cat.pct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-neutral-900/[0.06] dark:bg-white/[0.08] overflow-hidden">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: cat.pct / 100 }}
                          transition={{
                            duration: 0.5,
                            delay: i * 0.055,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className={`h-full rounded-full origin-left ${cat.barClass}`}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="pt-2.5 sm:pt-3 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-neutral-500 dark:text-neutral-400">
        <span>
          Surplus <strong className="font-mono-num text-emerald-700 dark:text-emerald-400">+Rp 12,7 jt</strong>
        </span>
        <span>
          Hemat <strong className="font-mono-num text-neutral-900 dark:text-neutral-100">51,7%</strong>
        </span>
      </div>
    </div>
  );
};

const CalendarPreview: React.FC = () => {
  const [selectedDay, setSelectedDay] = useState<number>(15);
  const days = useMemo(() => Array.from({ length: 28 }, (_, i) => i + 1), []);
  const selectedBill =
    PREVIEW_BILLS.find((b) => b.day === selectedDay) ?? PREVIEW_BILLS[1];

  return (
    <div className="flex flex-col justify-between gap-3 sm:gap-4 h-full">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 sm:gap-5 items-start">
        <div className="sm:col-span-7">
          <div className="flex items-baseline justify-between mb-2 sm:mb-2.5">
            <p className="text-xs font-bold text-neutral-900 dark:text-white">
              Kalender &amp; E-Bill
            </p>
            <span className="text-[10px] sm:text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              4 E-Bill aktif
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {WEEKDAYS.map((d) => (
              <span
                key={d}
                className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500"
              >
                {d}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {days.map((day, idx) => {
              const hasBill = BILL_DAYS.has(day);
              const hasIn = INCOME_DAYS.has(day);
              const hasOut = EXPENSE_DAYS.has(day);
              const isSelected = selectedDay === day;

              return (
                <motion.button
                  key={day}
                  type="button"
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    duration: 0.24,
                    delay: Math.min(idx * 0.008, 0.18),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  onClick={() => hasBill && setSelectedDay(day)}
                  disabled={!hasBill}
                  aria-label={hasBill ? `Tanggal ${day}, ada jadwal E-Bill` : `Tanggal ${day}`}
                  className={`relative h-7 sm:h-9 rounded-lg sm:rounded-xl flex flex-col items-center justify-center text-[10px] sm:text-[11px] font-mono-num transition-colors ${
                    hasBill ? 'cursor-pointer font-bold' : 'cursor-default font-medium'
                  } ${
                    isSelected
                      ? 'text-white dark:text-neutral-950'
                      : hasBill
                        ? 'text-neutral-900 dark:text-white bg-amber-500/[0.1] dark:bg-amber-400/[0.12] hover:bg-amber-500/[0.18]'
                        : 'text-neutral-600 dark:text-neutral-400 bg-neutral-900/[0.025] dark:bg-white/[0.025]'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="auth-cal-day"
                      transition={WORTHFUL_SPRING}
                      className="absolute inset-0 rounded-xl bg-neutral-950 dark:bg-white"
                    />
                  )}
                  <span className="relative z-10 leading-none">{day}</span>
                  <span className="relative z-10 mt-1 flex items-center gap-0.5 h-1">
                    {hasIn && (
                      <span
                        className={`w-1 h-1 rounded-full ${
                          isSelected ? 'bg-emerald-400 dark:bg-emerald-600' : 'bg-emerald-500'
                        }`}
                      />
                    )}
                    {hasOut && (
                      <span
                        className={`w-1 h-1 rounded-full ${
                          isSelected ? 'bg-rose-300 dark:bg-rose-600' : 'bg-rose-400'
                        }`}
                      />
                    )}
                    {hasBill && (
                      <span
                        className={`w-1 h-1 rounded-full ${
                          isSelected ? 'bg-amber-300 dark:bg-amber-600' : 'bg-amber-500'
                        }`}
                      />
                    )}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        <div className="sm:col-span-5">
          {/* Compact active bill row on mobile */}
          <div className="sm:hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={selectedBill.day}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="px-3 py-2 rounded-2xl bg-neutral-900/[0.045] dark:bg-white/[0.07] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-neutral-950 dark:text-white truncate">
                    {selectedBill.title}
                  </p>
                  <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
                    Tgl {selectedBill.day} ·{' '}
                    <span className={`font-semibold ${selectedBill.toneClass}`}>
                      {selectedBill.status}
                    </span>
                  </p>
                </div>
                <span className="text-xs font-bold font-mono-num text-neutral-900 dark:text-neutral-100 shrink-0">
                  {selectedBill.amount}
                </span>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Full interactive bill list on desktop */}
          <div className="hidden sm:block">
            <div className="flex items-baseline justify-between mb-2.5">
              <p className="text-xs font-bold text-neutral-900 dark:text-white">
                Jadwal E-Bill
              </p>
              <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400">
                Pilih tanggal
              </span>
            </div>

            <div className="space-y-1.5">
              {PREVIEW_BILLS.map((bill, idx) => {
                const active = selectedDay === bill.day;
                return (
                  <motion.button
                    key={bill.title}
                    type="button"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...WORTHFUL_SPRING, delay: idx * 0.045 }}
                    onClick={() => setSelectedDay(bill.day)}
                    className="relative w-full text-left px-3 py-2.5 rounded-2xl transition-colors cursor-pointer"
                  >
                    {active && (
                      <motion.span
                        layoutId="auth-bill-row"
                        transition={WORTHFUL_SPRING}
                        className="absolute inset-0 rounded-2xl bg-neutral-900/[0.06] dark:bg-white/[0.09]"
                      />
                    )}
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-neutral-950 dark:text-white truncate">
                          {bill.title}
                        </p>
                        <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
                          Tgl {bill.day} · <span className={`font-semibold ${bill.toneClass}`}>{bill.status}</span>
                        </p>
                      </div>
                      <span className="text-xs font-bold font-mono-num text-neutral-900 dark:text-neutral-100 shrink-0">
                        {bill.amount}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="pt-2.5 sm:pt-3 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] text-neutral-500 dark:text-neutral-400">
        <div className="flex items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Masuk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
            Keluar
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            E-Bill
          </span>
        </div>
        <span>Total tagihan · <strong className="font-mono-num text-neutral-900 dark:text-neutral-100">Rp 1.490.000</strong></span>
      </div>
    </div>
  );
};

const AssetsPreview: React.FC = () => {
  return (
    <div className="flex flex-col justify-between gap-3 sm:gap-4 h-full">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <div>
          <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
            Nilai Portofolio &amp; Valuta Asing
          </p>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="text-xl sm:text-[26px] font-extrabold tracking-tight font-mono-num text-neutral-950 dark:text-white">
              Rp 84.350.000
            </span>
            <span className="text-xs font-bold font-mono-num text-emerald-700 dark:text-emerald-400">
              +3,82%
            </span>
          </div>
        </div>
        <span className="hidden sm:inline text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
          IDX · Kurs BNI e-Rate
        </span>
      </div>

      <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
        {PREVIEW_ASSETS.map((item, idx) => {
          const pts = item.series.map((y, i) => ({
            x: (i / (item.series.length - 1)) * 84 + 2,
            y,
          }));
          const path = buildSmoothPath(pts);
          const stroke = item.positive ? '#10B981' : '#F43F5E';

          return (
            <motion.div
              key={item.symbol}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...WORTHFUL_SPRING, delay: idx * 0.05 }}
              className="py-1.5 sm:py-2.5 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold tracking-tight text-neutral-950 dark:text-white">
                  {item.symbol}
                </p>
                <p className="hidden sm:block text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                  {item.name}
                </p>
              </div>

              <svg
                viewBox="0 0 88 26"
                className="w-20 sm:w-24 h-6 shrink-0 overflow-visible"
                aria-hidden="true"
              >
                <motion.path
                  d={path}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="2"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0.4 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{
                    duration: 0.65,
                    delay: idx * 0.07,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                />
              </svg>

              <div className="text-right shrink-0 min-w-[82px]">
                <p className="text-xs font-bold font-mono-num text-neutral-950 dark:text-white">
                  {item.price}
                </p>
                <p
                  className={`text-[11px] font-bold font-mono-num ${
                    item.positive
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {item.change}
                </p>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="pt-3 border-t border-black/[0.05] dark:border-white/[0.06] space-y-2">
        <div className="flex h-1.5 rounded-full overflow-hidden gap-1 bg-neutral-900/[0.04] dark:bg-white/[0.05]">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="w-[58%] rounded-full origin-left bg-emerald-500"
          />
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="w-[42%] rounded-full origin-left bg-sky-500"
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
          <span>Saham IDX · <strong className="font-mono-num text-neutral-900 dark:text-neutral-100">58%</strong></span>
          <span>Valas USD &amp; SGD · <strong className="font-mono-num text-neutral-900 dark:text-neutral-100">42%</strong></span>
        </div>
      </div>
    </div>
  );
};

/* --- Main Auth / Entry Screen --- */

export const AuthScreen: React.FC<AuthScreenProps> = ({
  isDark,
  onToggleDark,
  profiles,
  lockedProfile,
  onSelectProfile,
  onCreateProfile,
  onImportBackupFile,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [activeModuleIdx, setActiveModuleIdx] = useState(0);
  const [stagePaused, setStagePaused] = useState(false);

  const [mode, setMode] = useState<'list' | 'create'>(
    profiles.length === 0 ? 'create' : 'list'
  );
  const [unlockTarget, setUnlockTarget] = useState<UserProfile | null>(
    lockedProfile || null
  );
  const [pinInput, setPinInput] = useState('');
  const [pinShakeKey, setPinShakeKey] = useState(0);
  const [name, setName] = useState('');
  const [color, setColor] = useState(PROFILE_COLORS[0]);
  const [newPin, setNewPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (lockedProfile) {
      setUnlockTarget(lockedProfile);
      setPinInput('');
      setErrorMsg('');
    }
  }, [lockedProfile]);

  useEffect(() => {
    if (profiles.length === 0) {
      setMode('create');
    }
  }, [profiles.length]);

  useEffect(() => {
    if (prefersReducedMotion || stagePaused) return;
    const timer = window.setTimeout(() => {
      setActiveModuleIdx((prev) => (prev + 1) % STAGE_MODULES.length);
    }, STAGE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [activeModuleIdx, stagePaused, prefersReducedMotion]);

  const activeModule = STAGE_MODULES[activeModuleIdx];
  const panelKey = unlockTarget
    ? `unlock-${unlockTarget.id}`
    : mode === 'list' && profiles.length > 0
      ? 'list'
      : 'create';

  const handleChooseProfile = async (p: UserProfile) => {
    setErrorMsg('');
    if (p.pinHash) {
      setUnlockTarget(p);
      setPinInput('');
      return;
    }
    setBusy(true);
    try {
      await onSelectProfile(p);
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTarget) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const ok = await onSelectProfile(unlockTarget, pinInput);
      if (!ok) {
        setErrorMsg('PIN tidak cocok. Silakan coba lagi.');
        setPinShakeKey((k) => k + 1);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMsg('Masukkan nama profil terlebih dahulu.');
      return;
    }
    if (newPin.trim() && (newPin.trim().length < 4 || newPin.trim().length > 8)) {
      setErrorMsg('PIN opsional harus 4 sampai 8 digit/karakter.');
      return;
    }
    setErrorMsg('');
    setBusy(true);
    try {
      await onCreateProfile(cleanName, color, newPin.trim() || undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleBackupUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await onImportBackupFile(String(reader.result || ''));
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Gagal membaca file backup profil.'
        );
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-clip bg-[#F5F5F7] dark:bg-[#050507] text-neutral-950 dark:text-neutral-100">
      {/* Subtle ambient atmospheric backdrop (compositor-only) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : { x: [0, 36, -18, 0], y: [0, 22, -16, 0], scale: [1, 1.06, 0.97, 1] }
          }
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-36 -left-24 w-[460px] h-[460px] rounded-full bg-emerald-400/[0.16] dark:bg-emerald-500/[0.1] blur-3xl"
        />
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : { x: [0, -30, 20, 0], y: [0, -24, 18, 0], scale: [1, 0.96, 1.05, 1] }
          }
          transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-40 right-[-80px] w-[500px] h-[500px] rounded-full bg-sky-400/[0.14] dark:bg-sky-500/[0.09] blur-3xl"
        />
      </div>

      {/* Minimal Top Bar (desktop) */}
      <header className="hidden lg:flex relative z-10 w-full max-w-[1220px] mx-auto px-8 pt-6 items-center justify-end">
        <motion.button
          type="button"
          onClick={onToggleDark}
          whileTap={{ scale: 0.92 }}
          transition={WORTHFUL_SPRING}
          aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          className="w-11 h-11 rounded-full inline-flex items-center justify-center border border-black/[0.07] dark:border-white/[0.1] bg-white/85 dark:bg-[#121215]/85 backdrop-blur-md text-neutral-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={isDark ? 'sun' : 'moon'}
              initial={{ opacity: 0, rotate: -35, scale: 0.7 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 35, scale: 0.7 }}
              transition={{ duration: 0.18 }}
              className="inline-flex"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </header>

      {/* Main Balanced Entry Composition */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-8 py-4 sm:py-6">
        <div className="w-full max-w-[1220px] grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-9 items-center">
          {/* Left: Holistic Value Proposition + Interactive Animated Panorama */}
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={WORTHFUL_SPRING}
            aria-label="Ringkasan fitur 101Financial"
            className="lg:col-span-7 min-w-0"
          >
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-[clamp(1.85rem,3.8vw,3.4rem)] font-extrabold tracking-[-0.04em] leading-[1.02] text-neutral-950 dark:text-white">
                101Financial
              </h1>
              <motion.button
                type="button"
                onClick={onToggleDark}
                whileTap={{ scale: 0.92 }}
                transition={WORTHFUL_SPRING}
                aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
                className="lg:hidden w-10 h-10 rounded-full inline-flex items-center justify-center border border-black/[0.07] dark:border-white/[0.1] bg-white/85 dark:bg-[#121215]/85 backdrop-blur-md text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer shrink-0"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </motion.button>
            </div>

            {/* Interactive Product Panorama Stage */}
            <div
              onPointerEnter={() => setStagePaused(true)}
              onPointerLeave={() => setStagePaused(false)}
              onFocusCapture={() => setStagePaused(true)}
              onBlurCapture={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setStagePaused(false);
                }
              }}
              className="mt-3 sm:mt-6 rounded-[26px] sm:rounded-[32px] border border-black/[0.06] dark:border-white/[0.08] bg-white/88 dark:bg-[#111115]/88 backdrop-blur-xl shadow-[0_18px_46px_-22px_rgba(15,23,42,0.12)] dark:shadow-[0_22px_54px_-22px_rgba(0,0,0,0.72)] overflow-hidden"
            >
              {/* Module Switcher Header */}
              <div className="px-3 sm:px-5 py-2 sm:py-3 flex items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Pilih tampilan fitur"
                  className="flex items-center gap-0.5 p-1 rounded-full bg-neutral-900/[0.045] dark:bg-white/[0.06] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-w-full"
                >
                  {STAGE_MODULES.map((mod, idx) => {
                    const active = idx === activeModuleIdx;
                    const Icon = mod.Icon;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveModuleIdx(idx)}
                        className={`relative px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'text-white dark:text-neutral-950'
                            : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="auth-stage-pill"
                            transition={WORTHFUL_SPRING}
                            className="absolute inset-0 rounded-full bg-neutral-950 dark:bg-white"
                          />
                        )}
                        <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                        <span className="relative z-10">{mod.label}</span>
                      </button>
                    );
                  })}
                </div>

                <span className="hidden md:inline text-[11px] font-medium text-neutral-400 dark:text-neutral-500 whitespace-nowrap shrink-0">
                  Pratinjau Interaktif
                </span>
              </div>

              {/* Thin compositor-only auto-cycle hairline */}
              <div className="h-[2px] w-full bg-black/[0.04] dark:bg-white/[0.06] overflow-hidden">
                {!prefersReducedMotion && !stagePaused && (
                  <motion.div
                    key={`stage-timer-${activeModuleIdx}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: STAGE_DURATION_MS / 1000, ease: 'linear' }}
                    className="h-full origin-left bg-neutral-950/35 dark:bg-white/40"
                  />
                )}
              </div>

              {/* Active Module Stage Body */}
              <div className="p-4 sm:p-6 min-h-0 sm:min-h-[324px] flex flex-col">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeModule.id}
                    role="tabpanel"
                    aria-label={activeModule.caption}
                    initial={{ opacity: 0, y: 12, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.99 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="flex-1 flex flex-col"
                  >
                    {activeModule.id === 'cashflow' && <CashflowPreview />}
                    {activeModule.id === 'calendar' && <CalendarPreview />}
                    {activeModule.id === 'assets' && <AssetsPreview />}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </motion.section>

          {/* Right: Fluid Multi-Profile Access Card */}
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...WORTHFUL_SPRING, delay: 0.08 }}
            aria-label="Akses profil lokal"
            className="lg:col-span-5 bento-card p-5 sm:p-8 flex flex-col justify-between gap-4 sm:gap-6"
          >
            <AnimatePresence mode="wait" initial={false}>
              {panelKey.startsWith('unlock-') && unlockTarget ? (
                <motion.div
                  key={panelKey}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-6"
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className="w-12 h-12 rounded-full text-white text-sm font-extrabold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: unlockTarget.color || PROFILE_COLORS[0] }}
                    >
                      {getInitials(unlockTarget.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                        Profil Terkunci PIN
                      </p>
                      <h2 className="mt-0.5 text-2xl font-extrabold tracking-tight text-neutral-950 dark:text-white leading-tight truncate">
                        {unlockTarget.name}
                      </h2>
                      <p className="mt-1.5 text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                        Masukkan PIN untuk membuka catatan transaksi, dompet, dan E-Bill profil ini.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={(e) => void handleUnlockSubmit(e)} className="space-y-4">
                    <div>
                      <label
                        htmlFor="auth-pin-input"
                        className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1.5"
                      >
                        PIN Profil
                      </label>
                      <motion.div
                        key={pinShakeKey}
                        animate={
                          pinShakeKey > 0 && !prefersReducedMotion
                            ? { x: [0, -6, 6, -4, 4, 0] }
                            : undefined
                        }
                        transition={{ duration: 0.32 }}
                        className="relative"
                      >
                        <Lock className="w-4 h-4 text-neutral-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-pin-input"
                          type="password"
                          inputMode="numeric"
                          autoFocus
                          required
                          value={pinInput}
                          onChange={(e) => setPinInput(e.target.value)}
                          placeholder="Masukkan PIN profil"
                          className="w-full pl-11 pr-4 py-3 text-sm bg-neutral-100/85 dark:bg-white/[0.06] border border-transparent focus:border-black/15 dark:focus:border-white/20 rounded-2xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-950/15 dark:focus:ring-white/20 transition-colors"
                        />
                      </motion.div>
                    </div>

                    {errorMsg && (
                      <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                        {errorMsg}
                      </p>
                    )}

                    <div className="flex items-center gap-2.5 pt-1">
                      {profiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setUnlockTarget(null);
                            setPinInput('');
                            setErrorMsg('');
                          }}
                          className="px-4 min-h-[46px] text-xs font-bold rounded-full border border-black/[0.08] dark:border-white/[0.12] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          Profil Lain
                        </button>
                      )}
                      <motion.button
                        type="submit"
                        disabled={busy}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.985 }}
                        transition={WORTHFUL_SPRING}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-5 min-h-[46px] text-sm font-bold rounded-full bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <span>{busy ? 'Membuka…' : 'Masuk Dashboard'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </motion.button>
                    </div>
                  </form>
                </motion.div>
              ) : panelKey === 'list' ? (
                <motion.div
                  key="list"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-5"
                >
                  <div>
                    <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                      Akses Lokal · Tanpa Login Google
                    </p>
                    <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-neutral-950 dark:text-white leading-tight text-balance">
                      Pilih Profil Anda
                    </h2>
                    <p className="mt-1.5 text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                      Setiap individu memiliki buku kas, dompet, portofolio, dan E-Bill yang terpisah.
                    </p>
                  </div>

                  <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
                    {profiles.map((p, idx) => (
                      <motion.button
                        key={p.id}
                        type="button"
                        disabled={busy}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ ...WORTHFUL_SPRING, delay: idx * 0.04 }}
                        whileHover={{ x: 2 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => void handleChooseProfile(p)}
                        className="group w-full flex items-center justify-between gap-3 p-3.5 rounded-[22px] bg-neutral-100/80 dark:bg-white/[0.045] hover:bg-neutral-200/75 dark:hover:bg-white/[0.09] transition-colors text-left cursor-pointer disabled:opacity-60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-full text-white text-xs font-extrabold flex items-center justify-center shrink-0"
                            style={{ backgroundColor: p.color || PROFILE_COLORS[0] }}
                          >
                            {getInitials(p.name)}
                          </div>
                          <div className="min-w-0">
                            <span className="text-sm font-bold text-neutral-950 dark:text-white block truncate">
                              {p.name}
                            </span>
                            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              {p.pinHash ? 'Dilindungi PIN' : 'Ketuk untuk masuk'}
                            </span>
                          </div>
                        </div>
                        {p.pinHash ? (
                          <Lock className="w-4 h-4 text-neutral-400 group-hover:text-neutral-700 dark:group-hover:text-neutral-200 transition-colors shrink-0 mr-0.5" />
                        ) : (
                          <ArrowRight className="w-4 h-4 text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0 mr-0.5" />
                        )}
                      </motion.button>
                    ))}
                  </div>

                  {errorMsg && (
                    <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      {errorMsg}
                    </p>
                  )}

                  <div className="space-y-2.5 pt-1">
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.985 }}
                      transition={WORTHFUL_SPRING}
                      onClick={() => {
                        setMode('create');
                        setErrorMsg('');
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 min-h-[46px] text-sm font-bold rounded-full bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Tambah Profil Baru</span>
                    </motion.button>

                    <button
                      type="button"
                      onClick={() => backupInputRef.current?.click()}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-xs font-bold rounded-full border border-black/[0.08] dark:border-white/[0.11] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Pulihkan Backup (.json)</span>
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="create"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-5"
                >
                  <div>
                    <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                      Mulai Tanpa Login Google
                    </p>
                    <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-neutral-950 dark:text-white leading-tight text-balance">
                      Buat Profil Baru
                    </h2>
                    <p className="mt-1.5 text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                      Siapkan ruang pencatatan pribadi yang tersimpan terpisah langsung di perangkat Anda.
                    </p>
                  </div>

                  {/* Live profile badge preview */}
                  <div className="flex items-center gap-3 p-3 rounded-[22px] bg-neutral-100/75 dark:bg-white/[0.04]">
                    <motion.div
                      key={color}
                      initial={{ scale: 0.9 }}
                      animate={{ scale: 1 }}
                      transition={WORTHFUL_SPRING}
                      className="w-10 h-10 rounded-full text-white text-xs font-extrabold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: color }}
                    >
                      {getInitials(name || 'A')}
                    </motion.div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-neutral-950 dark:text-white truncate">
                        {name.trim() || 'Nama Profil Anda'}
                      </p>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {newPin.trim() ? 'Akan dilindungi PIN' : 'Akses cepat tanpa PIN'}
                      </p>
                    </div>
                  </div>

                  <form onSubmit={(e) => void handleCreateSubmit(e)} className="space-y-4">
                    <div>
                      <label
                        htmlFor="auth-name-input"
                        className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1.5"
                      >
                        Nama Individu / Profil *
                      </label>
                      <input
                        id="auth-name-input"
                        type="text"
                        required
                        maxLength={60}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="cth. Helmi, Sinta, atau Pribadi"
                        className="w-full px-4 py-3 text-sm bg-neutral-100/85 dark:bg-white/[0.06] border border-transparent focus:border-black/15 dark:focus:border-white/20 rounded-2xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-950/15 dark:focus:ring-white/20 transition-colors"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                      <div>
                        <span className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-2">
                          Warna Profil
                        </span>
                        <div className="flex flex-wrap items-center gap-2 py-0.5">
                          {PROFILE_COLORS.map((c) => (
                            <motion.button
                              key={c}
                              type="button"
                              whileHover={{ scale: 1.12 }}
                              whileTap={{ scale: 0.92 }}
                              transition={WORTHFUL_SPRING}
                              onClick={() => setColor(c)}
                              aria-label={`Pilih warna ${c}`}
                              aria-pressed={color === c}
                              className={`w-7 h-7 rounded-full cursor-pointer transition-opacity ${
                                color === c
                                  ? 'ring-2 ring-offset-2 ring-neutral-950 dark:ring-white dark:ring-offset-[#121215]'
                                  : 'opacity-80 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="auth-newpin-input"
                          className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1.5"
                        >
                          PIN Keamanan (Opsional)
                        </label>
                        <input
                          id="auth-newpin-input"
                          type="password"
                          inputMode="numeric"
                          maxLength={8}
                          value={newPin}
                          onChange={(e) => setNewPin(e.target.value)}
                          placeholder="4–8 digit, opsional"
                          className="w-full px-3.5 py-2.5 text-xs bg-neutral-100/85 dark:bg-white/[0.06] border border-transparent focus:border-black/15 dark:focus:border-white/20 rounded-2xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-950/15 dark:focus:ring-white/20 transition-colors"
                        />
                      </div>
                    </div>

                    {errorMsg && (
                      <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                        {errorMsg}
                      </p>
                    )}

                    <div className="flex items-center gap-2.5 pt-1">
                      {profiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('list');
                            setErrorMsg('');
                          }}
                          className="px-4 min-h-[46px] text-xs font-bold rounded-full border border-black/[0.08] dark:border-white/[0.12] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          Kembali
                        </button>
                      )}

                      <motion.button
                        type="submit"
                        disabled={busy}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.985 }}
                        transition={WORTHFUL_SPRING}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-5 min-h-[46px] text-sm font-bold rounded-full bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{busy ? 'Menyiapkan…' : 'Masuk Dashboard'}</span>
                      </motion.button>
                    </div>

                    <button
                      type="button"
                      onClick={() => backupInputRef.current?.click()}
                      className="w-full inline-flex items-center justify-center gap-2 py-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Pulihkan dari file backup (.json)</span>
                    </button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>

            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleBackupUpload}
            />

            <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] flex items-start gap-2.5 text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Data setiap profil tersimpan terpisah di perangkat Anda dan dapat dicadangkan atau dipindah kapan saja lewat menu Profil.
              </span>
            </div>
          </motion.section>
        </div>
      </main>
    </div>
  );
};
