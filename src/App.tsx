import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  FileSpreadsheet,
  Moon,
  Plus,
  RefreshCw,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react';
import { AccountsTransfersView } from './components/AccountsTransfersView';
import { AuthScreen } from './components/AuthScreen';
import { ChartFilterBar } from './components/ChartFilterBar';
import {
  BreakdownDonutCard,
  DailyCashflowChart,
  MonthlyBarsChart,
  MonthlyTrendChart,
} from './components/ChartsSection';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DailyLedger } from './components/DailyLedger';
import { EBillModal } from './components/EBillModal';
import { EBillsView, getBillUrgency } from './components/EBillsView';
import { ImportSpreadsheetModal } from './components/ImportSpreadsheetModal';
import { InvestmentsView } from './components/InvestmentsView';
import { KpiGrid } from './components/KpiGrid';
import { NetWorthHero } from './components/NetWorthHero';
import { PeriodToolbar } from './components/PeriodToolbar';
import { Sidebar, TopNavigationBar, UserAccountMenu } from './components/Sidebar';
import { SpendingHeatmapChart } from './components/SpendingHeatmapChart';
import { TransactionModal, type InvestPrefill } from './components/TransactionModal';
import { WalletCardModal } from './components/WalletCardModal';
import { WORTHFUL_SPRING } from './components/WorthfulPrimitives';
import {
  consumeLegacyTransactions,
  DEFAULT_WATCHLIST,
  deleteProfileData,
  downloadProfileBackupJson,
  generateLocalId,
  hashProfilePin,
  loadActiveProfileId,
  loadProfileBills,
  loadProfileConfig,
  loadProfiles,
  loadProfileTransactions,
  makeDefaultConfig,
  parseProfileBackupJson,
  PROFILE_COLORS,
  sanitizeBillRecord,
  sanitizeTransactionRecord,
  saveActiveProfileId,
  saveProfileBills,
  saveProfileConfig,
  saveProfiles,
  saveProfileTransactions,
  verifyProfilePin,
} from './services/localProfiles';
import type {
  AccountTemplateItem,
  AppConfig,
  BillFrequency,
  CompareMode,
  EBill,
  MarketQuote,
  NavSection,
  PeriodPreset,
  PeriodRange,
  ToastMessage,
  Transaction,
  TransactionType,
  UserProfile,
} from './types/finance';
import {
  applyChartFilters,
  buildCalendarAndDays,
  type ChartFilterState,
  computeAccountFlows,
  computeCompareRange,
  computeHoldings,
  computeNetWorthSeries,
  computeStats,
  createSampleTransactions,
  DEFAULT_ACCOUNT_TEMPLATES,
  filterByPeriod,
  generateInsights,
  isCashflowTx,
  isInvestmentAccountName,
  resolvePresetRange,
} from './utils/financeEngine';
import { formatDateLabel, lastDayOfMonth, nowTimeHHMM, todayISO } from './utils/format';
import {
  dedupKey,
  downloadTemplateExcel,
  exportFinancePDF,
  exportTransactionsExcel,
} from './utils/spreadsheet';

const LS_THEME_KEY = 'artha_theme_v1';

function loadThemeStorage(): 'dark' | 'light' | null {
  try {
    const raw = localStorage.getItem(LS_THEME_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as 'dark' | 'light' | null;
  } catch {
    return null;
  }
}

function saveThemeStorage(val: 'dark' | 'light'): void {
  try {
    localStorage.setItem(LS_THEME_KEY, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Ringkasan',
  ledger: 'Buku Kas Harian',
  accounts: 'Dompet & Kartu',
  investments: 'Aset & Valas',
  ebill: 'E-Bill & Pengingat',
};

function advanceDueDateISO(dueDate: string, freq: BillFrequency): string {
  const parts = dueDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return todayISO();
  const [y, m, d] = parts;
  if (freq === 'weekly') {
    const dt = new Date(Date.UTC(y, m - 1, d + 7));
    return dt.toISOString().slice(0, 10);
  }
  if (freq === 'monthly') {
    const nextMonthIdx = m; // 0-indexed next month relative to (m - 1)
    const targetY = y + Math.floor(nextMonthIdx / 12);
    const targetM = (nextMonthIdx % 12) + 1;
    const maxDay = parseInt(lastDayOfMonth(`${targetY}-${String(targetM).padStart(2, '0')}`).slice(8, 10), 10) || 28;
    const clampedD = Math.min(d, maxDay);
    return `${targetY}-${String(targetM).padStart(2, '0')}-${String(clampedD).padStart(2, '0')}`;
  }
  if (freq === 'yearly') {
    const targetY = y + 1;
    const maxDay = parseInt(lastDayOfMonth(`${targetY}-${String(m).padStart(2, '0')}`).slice(8, 10), 10) || 28;
    const clampedD = Math.min(d, maxDay);
    return `${targetY}-${String(m).padStart(2, '0')}-${String(clampedD).padStart(2, '0')}`;
  }
  return dueDate;
}

export default function App() {
  const [profiles, setProfiles] = useState<UserProfile[]>(() => loadProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string | null>(() => {
    const loaded = loadProfiles();
    const savedId = loadActiveProfileId();
    if (savedId && loaded.some((p) => p.id === savedId)) return savedId;
    return loaded[0]?.id ?? null;
  });
  const [unlockedProfileId, setUnlockedProfileId] = useState<string | null>(() => {
    const loaded = loadProfiles();
    const savedId = loadActiveProfileId();
    const target = (savedId && loaded.find((p) => p.id === savedId)) || loaded[0] || null;
    if (target && !target.pinHash) return target.id;
    return null;
  });
  const [gateOpen, setGateOpen] = useState<boolean>(false);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [bills, setBills] = useState<EBill[]>([]);
  const [config, setConfig] = useState<AppConfig>(makeDefaultConfig);
  const configRef = useRef<AppConfig>(config);
  configRef.current = config;

  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = loadThemeStorage();
    if (saved) return saved === 'dark';
    return typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [activeNav, setActiveNav] = useState<NavSection>('overview');

  const [preset, setPreset] = useState<PeriodPreset>('all');
  const [period, setPeriod] = useState<PeriodRange>(() =>
    resolvePresetRange('all', [])
  );
  const [compareMode, setCompareMode] = useState<CompareMode>('prev');

  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});
  const [highlightedDay, setHighlightedDay] = useState<string | null>(null);
  const [chartFilter, setChartFilter] = useState<ChartFilterState>({
    account: '',
    category: '',
    amountRange: 'all',
  });

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalInitialType, setTxModalInitialType] = useState<TransactionType>(0);
  const [prefillInvest, setPrefillInvest] = useState<InvestPrefill | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<EBill | null>(null);
  const [billInitialDueDate, setBillInitialDueDate] = useState<string | null>(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<AccountTemplateItem | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);

  // Live IHSG / Forex market tracking
  const [liveQuotes, setLiveQuotes] = useState<Record<string, MarketQuote>>({});
  const [liveFx, setLiveFx] = useState<Record<string, MarketQuote>>({});
  const [ihsgQuote, setIhsgQuote] = useState<MarketQuote | null>(null);
  const [isSyncingLive, setIsSyncingLive] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoTrackLive, setAutoTrackLive] = useState(true);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    danger: boolean;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'Lanjutkan',
    danger: false,
    onConfirm: () => {},
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) || null,
    [profiles, activeProfileId]
  );

  const isDashboardUnlocked = Boolean(
    !gateOpen && activeProfile && unlockedProfileId === activeProfile.id
  );

  // Sync dark class
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    saveThemeStorage(isDark ? 'dark' : 'light');
  }, [isDark]);

  // Load isolated profile dataset whenever active unlocked profile changes
  useEffect(() => {
    if (!isDashboardUnlocked || !activeProfile) {
      setTransactions([]);
      setBills([]);
      setConfig(makeDefaultConfig());
      return;
    }

    const pid = activeProfile.id;
    let loadedTxs = loadProfileTransactions(pid);
    const legacy = consumeLegacyTransactions();
    if (legacy.length > 0) {
      const existingKeys = new Set(loadedTxs.map(dedupKey));
      const extra = legacy.filter((tx) => {
        const k = dedupKey(tx);
        if (existingKeys.has(k)) return false;
        existingKeys.add(k);
        return true;
      });
      if (extra.length > 0) {
        loadedTxs = [...loadedTxs, ...extra];
        saveProfileTransactions(pid, loadedTxs);
      }
    }

    setTransactions(loadedTxs);
    setBills(loadProfileBills(pid));
    setConfig(loadProfileConfig(pid));
    setExpandedDays({});
    setHighlightedDay(null);
  }, [isDashboardUnlocked, activeProfile]);

  // Keep non-custom period aligned as transactions load or change
  useEffect(() => {
    if (preset !== 'custom') {
      setPeriod(resolvePresetRange(preset, transactions));
    }
  }, [preset, transactions]);

  const updateAndPersistConfig = useCallback(
    (updater: (prev: AppConfig) => AppConfig | null) => {
      const next = updater(configRef.current);
      if (!next) return;
      setConfig(next);
      if (activeProfile && unlockedProfileId === activeProfile.id) {
        saveProfileConfig(activeProfile.id, next);
      }
    },
    [activeProfile, unlockedProfileId]
  );

  // Derived financial datasets
  const allCashflowRows = useMemo(
    () => transactions.filter(isCashflowTx),
    [transactions]
  );

  const cashflowInPeriod = useMemo(
    () => filterByPeriod(allCashflowRows, period),
    [allCashflowRows, period]
  );

  const { days, calendar } = useMemo(
    () => buildCalendarAndDays(cashflowInPeriod),
    [cashflowInPeriod]
  );

  // Chart filter options & filtered datasets
  const chartAccounts = useMemo(() => {
    const s = new Set<string>();
    allCashflowRows.forEach((r) => {
      if (r.account) s.add(r.account);
    });
    return Array.from(s).sort();
  }, [allCashflowRows]);

  const chartCategories = useMemo(() => {
    const s = new Set<string>();
    allCashflowRows.forEach((r) => {
      if (r.category) s.add(r.category);
    });
    return Array.from(s).sort();
  }, [allCashflowRows]);

  const filteredPeriodCashflow = useMemo(
    () => applyChartFilters(cashflowInPeriod, chartFilter),
    [cashflowInPeriod, chartFilter]
  );

  const filteredAllCashflow = useMemo(
    () => applyChartFilters(allCashflowRows, chartFilter),
    [allCashflowRows, chartFilter]
  );

  const { calendar: filteredCalendar } = useMemo(
    () => buildCalendarAndDays(filteredPeriodCashflow),
    [filteredPeriodCashflow]
  );

  const activeFilterLabel = useMemo(() => {
    const parts: string[] = [];
    if (chartFilter.account) parts.push(chartFilter.account);
    if (chartFilter.category) parts.push(chartFilter.category);
    if (chartFilter.amountRange === 'lt100k') parts.push('< Rp100 rb');
    else if (chartFilter.amountRange === 'ge50k') parts.push('≥ Rp50 rb');
    else if (chartFilter.amountRange === 'ge100k') parts.push('≥ Rp100 rb');
    else if (chartFilter.amountRange === 'ge500k') parts.push('≥ Rp500 rb');
    else if (chartFilter.amountRange === 'ge1m') parts.push('≥ Rp1 jt');
    return parts.join(' · ');
  }, [chartFilter]);

  const stats = useMemo(() => computeStats(cashflowInPeriod), [cashflowInPeriod]);

  const compareStats = useMemo(() => {
    const cmpRange = computeCompareRange(period, compareMode);
    if (!cmpRange) return null;
    const rows = filterByPeriod(allCashflowRows, cmpRange);
    return computeStats(rows);
  }, [allCashflowRows, period, compareMode]);

  const insights = useMemo(
    () => generateInsights(stats, compareStats, calendar.length),
    [stats, compareStats, calendar.length]
  );

  const accountTemplates = useMemo(
    () => config.accountTemplates || DEFAULT_ACCOUNT_TEMPLATES,
    [config.accountTemplates]
  );

  const accounts = useMemo(
    () => computeAccountFlows(transactions, period, accountTemplates),
    [transactions, period, accountTemplates]
  );

  const transfersInPeriod = useMemo(
    () =>
      filterByPeriod(
        transactions.filter((t) => t.type === 2),
        period
      ).sort((a, b) => (`${a.date}${a.time}` < `${b.date}${b.time}` ? 1 : -1)),
    [transactions, period]
  );

  const holdings = useMemo(
    () => computeHoldings(transactions, config),
    [transactions, config]
  );

  const netWorth = useMemo(
    () => computeNetWorthSeries(transactions, config),
    [transactions, config]
  );

  const watchlist = config.watchlist || DEFAULT_WATCHLIST;

  // Collect all IDX stock symbols & foreign currencies to query live market quotes
  const stockSymbolKeys = useMemo(() => {
    const syms = new Set<string>(watchlist);
    const holdingKeyByTicker: Record<string, string[]> = {};
    for (const r of transactions) {
      if (r.type !== 3) continue;
      const j = r.category || 'Lainnya';
      const n = r.subcategory || r.note || r.account || 'Tanpa nama';
      if (/^saham$/i.test(j) && n) {
        const clean = n.trim().toUpperCase().replace(/\.JK$/i, '');
        if (/^[A-Z0-9]{2,10}$/.test(clean)) {
          syms.add(clean);
          const key = `${j}|${n}`;
          if (!holdingKeyByTicker[clean]) holdingKeyByTicker[clean] = [];
          if (!holdingKeyByTicker[clean].includes(key)) {
            holdingKeyByTicker[clean].push(key);
          }
        }
      }
    }
    return {
      tickers: Array.from(syms),
      holdingKeyByTicker,
    };
  }, [transactions, watchlist]);

  const fxCodes = useMemo(() => {
    const codes = new Set<string>(['USD', 'SGD', 'JPY', 'GBP', 'EUR', 'AUD', 'MYR', 'CNY', 'HKD']);
    for (const r of transactions) {
      if (r.type !== 3) continue;
      const j = r.category || '';
      const n = r.subcategory || '';
      if (/^valas$/i.test(j) && n) {
        const c = n.trim().toUpperCase();
        if (/^[A-Z]{3}$/.test(c)) codes.add(c);
      }
    }
    return Array.from(codes);
  }, [transactions]);

  const fetchLiveMarketData = useCallback(
    async (syncKursToo = false) => {
      setIsSyncingLive(true);
      try {
        const symbolsParam = ['^JKSE', ...stockSymbolKeys.tickers].join(',');
        const fxParam = fxCodes.join(',');
        const resp = await fetch(
          `/api/market/quotes?symbols=${encodeURIComponent(symbolsParam)}&fx=${encodeURIComponent(fxParam)}`
        );
        if (!resp.ok) throw new Error('Market API error');
        const data = (await resp.json()) as {
          quotes?: Record<string, MarketQuote>;
          fx?: Record<string, MarketQuote>;
          fetchedAt?: string;
        };

        const quotes = data.quotes || {};
        const fx = data.fx || {};

        if (quotes['^JKSE']) {
          setIhsgQuote(quotes['^JKSE']);
        }
        setLiveQuotes(quotes);
        setLiveFx(fx);

        const nowStr = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setLastSyncAt(nowStr);

        updateAndPersistConfig((prev) => {
          let pricesChanged = false;
          const nextPrices = { ...prev.prices };
          for (const [ticker, keys] of Object.entries(stockSymbolKeys.holdingKeyByTicker)) {
            const q = quotes[ticker];
            if (q && q.price > 0) {
              const rounded = Math.round(q.price);
              for (const k of keys) {
                if (nextPrices[k] !== rounded) {
                  nextPrices[k] = rounded;
                  pricesChanged = true;
                }
              }
            }
          }

          let kursChanged = false;
          const nextKurs = { ...prev.kurs };
          const fallbackTs = `${new Date().toLocaleDateString('id-ID')} ${new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          })}`;

          for (const [code, q] of Object.entries(fx)) {
            if (!q || !(q.price > 0)) continue;
            const hasBniPair = typeof q.buy === 'number' && q.buy > 0 && typeof q.sell === 'number' && q.sell > 0;
            if (!hasBniPair && !syncKursToo) continue;

            const decimals = code === 'JPY' || code === 'KRW' || code === 'THB' ? 2 : 0;
            const factor = 10 ** decimals;
            const nextSell = hasBniPair
              ? Math.round((q.sell as number) * 100) / 100
              : Math.round(q.price * 1.006 * factor) / factor;
            const nextBuy = hasBniPair
              ? Math.round((q.buy as number) * 100) / 100
              : Math.round(q.price * 0.994 * factor) / factor;
            const nextTs = hasBniPair
              ? `${q.rateUpdatedAt || fallbackTs} (BNI e-Rate)`
              : `${fallbackTs} (Live)`;

            const existing = prev.kurs[code];
            if (!existing || existing.b !== nextBuy || existing.j !== nextSell || existing.ts !== nextTs) {
              nextKurs[code] = { b: nextBuy, j: nextSell, ts: nextTs };
              kursChanged = true;
            }
          }

          if (!pricesChanged && !kursChanged) return null;

          return {
            ...prev,
            prices: nextPrices,
            kurs: nextKurs,
          };
        });

        if (syncKursToo) {
          notify('success', 'Kurs BNI (e-Rate) & harga saham IHSG live berhasil disinkronkan.');
        }
      } catch {
        if (syncKursToo) {
          notify('error', 'Gagal mengambil data pasar live. Periksa koneksi server.');
        }
      } finally {
        setIsSyncingLive(false);
      }
    },
    [fxCodes, notify, stockSymbolKeys, updateAndPersistConfig]
  );

  // Fetch live market data once profile is unlocked, then every 60s
  useEffect(() => {
    if (!isDashboardUnlocked) return;
    void fetchLiveMarketData(false);
  }, [isDashboardUnlocked, fetchLiveMarketData]);

  useEffect(() => {
    if (!isDashboardUnlocked || !autoTrackLive) return;
    const timer = window.setInterval(() => {
      void fetchLiveMarketData(false);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [isDashboardUnlocked, autoTrackLive, fetchLiveMarketData]);

  const investmentsInPeriod = useMemo(
    () =>
      filterByPeriod(
        transactions.filter((t) => t.type === 3),
        period
      ).sort((a, b) => (`${a.date}${a.time}` < `${b.date}${b.time}` ? 1 : -1)),
    [transactions, period]
  );

  const txCountInPeriod = useMemo(
    () => days.reduce((acc, d) => acc + d.n, 0),
    [days]
  );

  // Handlers
  const handleSelectPreset = (nextPreset: PeriodPreset) => {
    setPreset(nextPreset);
    if (nextPreset !== 'custom') {
      setPeriod(resolvePresetRange(nextPreset, transactions));
    }
    setExpandedDays({});
  };

  const handleChangeRange = (from: string, to: string) => {
    setPreset('custom');
    setPeriod({ from, to });
    setExpandedDays({});
  };

  const handleOpenTxForm = (
    type: TransactionType = 0,
    tx: Transaction | null = null,
    investPrefill: InvestPrefill | null = null
  ) => {
    setTxModalInitialType(type);
    setEditingTx(tx);
    setPrefillInvest(investPrefill);
    setTxModalOpen(true);
  };

  const handleSaveTx = (data: Omit<Transaction, 'id'>, editId: string | null) => {
    if (!activeProfile || !isDashboardUnlocked) return;
    const record = sanitizeTransactionRecord(data, editId || generateLocalId('tx'));
    setTransactions((prev) => {
      const next = editId
        ? prev.map((t) => (t.id === editId ? record : t))
        : [record, ...prev];
      saveProfileTransactions(activeProfile.id, next);
      return next;
    });
    setTxModalOpen(false);
    setEditingTx(null);
    notify(
      'success',
      editId
        ? data.type === 3
          ? 'Transaksi diperbarui di Instrumen Investasi.'
          : 'Transaksi berhasil diperbarui.'
        : data.type === 3
          ? 'Transaksi langsung dicatat ke Instrumen Investasi.'
          : 'Transaksi baru berhasil disimpan ke profil Anda.'
    );
  };

  const handleRequestDeleteTx = (tx: Transaction) => {
    if (!activeProfile || !isDashboardUnlocked) return;
    const pid = activeProfile.id;
    setConfirmState({
      open: true,
      title: 'Hapus Transaksi',
      message: `Yakin ingin menghapus transaksi "${tx.category}${tx.note ? ` · ${tx.note}` : ''}" pada ${formatDateLabel(tx.date)}?`,
      confirmLabel: 'Hapus',
      danger: true,
      onConfirm: () => {
        setConfirmState((s) => ({ ...s, open: false }));
        setTransactions((prev) => {
          const next = prev.filter((item) => item.id !== tx.id);
          saveProfileTransactions(pid, next);
          return next;
        });
        notify('info', 'Transaksi telah dihapus.');
      },
    });
  };

  const urgentBillsCount = useMemo(() => {
    const today = todayISO();
    return bills.filter((b) => {
      const { kind } = getBillUrgency(b, today);
      return kind === 'overdue' || kind === 'today' || kind === 'soon';
    }).length;
  }, [bills]);

  const handleSaveBill = (billData: Omit<EBill, 'id'>, editId: string | null) => {
    if (!activeProfile || !isDashboardUnlocked) return;
    const record = sanitizeBillRecord(billData, editId || generateLocalId('bill'));
    setBills((prev) => {
      const next = editId
        ? prev.map((b) => (b.id === editId ? record : b))
        : [...prev, record];
      saveProfileBills(activeProfile.id, next);
      return next;
    });
    notify(
      'success',
      editId ? 'Pengingat tagihan diperbarui.' : 'Pengingat E-Bill baru ditambahkan.'
    );
  };

  const handleDeleteBill = (bill: EBill) => {
    if (!activeProfile || !isDashboardUnlocked) return;
    const pid = activeProfile.id;
    setConfirmState({
      open: true,
      title: 'Hapus Pengingat Tagihan',
      message: `Hapus pengingat E-Bill "${bill.title}"?`,
      confirmLabel: 'Hapus Tagihan',
      danger: true,
      onConfirm: () => {
        setConfirmState((s) => ({ ...s, open: false }));
        setBills((prev) => {
          const next = prev.filter((b) => b.id !== bill.id);
          saveProfileBills(pid, next);
          return next;
        });
        notify('info', `Tagihan "${bill.title}" telah dihapus.`);
      },
    });
  };

  const handlePayBill = (
    bill: EBill,
    opts: { account: string; recordExpense: boolean; advanceRecurring: boolean }
  ) => {
    if (!activeProfile || !isDashboardUnlocked) return;
    const pid = activeProfile.id;
    const today = todayISO();

    if (opts.recordExpense) {
      const txRecord = sanitizeTransactionRecord(
        {
          date: today,
          time: nowTimeHHMM(),
          account: opts.account,
          category: bill.category || 'Tagihan & Utilitas',
          subcategory: bill.title,
          note: bill.note || `Pembayaran ${bill.title}`,
          amount: bill.amount,
          type: 0,
        },
        generateLocalId('tx')
      );
      setTransactions((prev) => {
        const next = [txRecord, ...prev];
        saveProfileTransactions(pid, next);
        return next;
      });
    }

    const nextDueDate = opts.advanceRecurring
      ? advanceDueDateISO(bill.dueDate, bill.frequency)
      : bill.dueDate;
    const nextStatus = opts.advanceRecurring ? 'unpaid' : 'paid';

    const updatedBill = sanitizeBillRecord(
      {
        title: bill.title,
        category: bill.category,
        amount: bill.amount,
        dueDate: nextDueDate,
        frequency: bill.frequency,
        remindDaysBefore: bill.remindDaysBefore,
        account: opts.account || bill.account,
        status: nextStatus,
        lastPaidDate: today,
        note: bill.note,
      },
      bill.id
    );

    setBills((prev) => {
      const next = prev.map((b) => (b.id === bill.id ? updatedBill : b));
      saveProfileBills(pid, next);
      return next;
    });

    notify(
      'success',
      opts.advanceRecurring
        ? `${bill.title} dibayar! Jatuh tempo berikutnya dijadwalkan ${formatDateLabel(nextDueDate)}.`
        : `${bill.title} ditandai sudah lunas.`
    );
  };

  const handleQuickPayBillFromCalendar = (bill: EBill) => {
    const defaultAccount =
      bill.account ||
      accountTemplates.find((a) => a.group !== 'Investasi')?.name ||
      'Dompet Tunai';
    handlePayBill(bill, {
      account: defaultAccount,
      recordExpense: true,
      advanceRecurring: bill.frequency !== 'once',
    });
  };

  const handleOpenAddBillAtDate = (date: string) => {
    setEditingBill(null);
    setBillInitialDueDate(date);
    setBillModalOpen(true);
  };

  const handleToggleBillPaidStatus = (bill: EBill) => {
    if (!activeProfile || !isDashboardUnlocked) return;
    const nextStatus = bill.status === 'paid' ? 'unpaid' : 'paid';
    const updatedBill = sanitizeBillRecord(
      {
        ...bill,
        status: nextStatus,
        lastPaidDate: nextStatus === 'paid' ? todayISO() : bill.lastPaidDate,
      },
      bill.id
    );
    setBills((prev) => {
      const next = prev.map((b) => (b.id === bill.id ? updatedBill : b));
      saveProfileBills(activeProfile.id, next);
      return next;
    });
    notify(
      'info',
      nextStatus === 'paid'
        ? `${bill.title} ditandai lunas.`
        : `${bill.title} dikembalikan ke belum lunas.`
    );
  };

  const handleImportRows = (
    incomingRows: Omit<Transaction, 'id'>[],
    mode: 'add' | 'replace'
  ) => {
    if (!activeProfile || !isDashboardUnlocked) return;
    const pid = activeProfile.id;

    const executeImport = () => {
      if (mode === 'replace') {
        const sanitized = incomingRows.map((r) =>
          sanitizeTransactionRecord(r, generateLocalId('imp'))
        );
        saveProfileTransactions(pid, sanitized);
        setTransactions(sanitized);
        setPreset('all');
        notify('success', `${sanitized.length} transaksi berhasil dimuat ke profil Anda.`);
      } else {
        const existingKeys = new Set(transactions.map(dedupKey));
        const toAdd: Transaction[] = [];
        let skippedDup = 0;

        incomingRows.forEach((r) => {
          const k = dedupKey(r);
          if (existingKeys.has(k)) {
            skippedDup++;
          } else {
            existingKeys.add(k);
            toAdd.push(sanitizeTransactionRecord(r, generateLocalId('imp')));
          }
        });

        const next = [...transactions, ...toAdd];
        saveProfileTransactions(pid, next);
        setTransactions(next);
        if (transactions.length === 0 && toAdd.length > 0) {
          setPreset('all');
        }
        notify(
          'success',
          `${toAdd.length} transaksi ditambahkan${skippedDup > 0 ? `, ${skippedDup} duplikat dilewati` : ''}.`
        );
      }
    };

    if (mode === 'replace' && transactions.length > 0) {
      setConfirmState({
        open: true,
        title: 'Ganti Seluruh Data Dashboard',
        message: `Seluruh ${transactions.length} transaksi saat ini akan digantikan oleh ${incomingRows.length} transaksi dari file spreadsheet. Lanjutkan?`,
        confirmLabel: 'Ya, Ganti Data',
        danger: true,
        onConfirm: () => {
          setConfirmState((s) => ({ ...s, open: false }));
          executeImport();
        },
      });
    } else {
      executeImport();
    }
  };

  const handleLoadSampleData = () => {
    if (!activeProfile || !isDashboardUnlocked) return;
    const samples = createSampleTransactions().map(({ id: _id, ...rest }) =>
      sanitizeTransactionRecord(rest, generateLocalId('sample'))
    );
    setTransactions((prev) => {
      const next = [...prev, ...samples];
      saveProfileTransactions(activeProfile.id, next);
      return next;
    });
    setPreset('all');
    setExpandedDays({});
    notify(
      'success',
      `${samples.length} transaksi contoh dimuat ke profil "${activeProfile.name}".`
    );
  };

  const handleRequestClearData = () => {
    if (!activeProfile || !isDashboardUnlocked) return;
    const pid = activeProfile.id;
    const pName = activeProfile.name;
    setConfirmState({
      open: true,
      title: 'Kosongkan Semua Data',
      message: `Semua transaksi di profil "${pName}" akan dihapus permanen. Pastikan Anda sudah mencadangkan melalui Ekspor Excel atau Backup JSON jika diperlukan.`,
      confirmLabel: 'Kosongkan Data',
      danger: true,
      onConfirm: () => {
        setConfirmState((s) => ({ ...s, open: false }));
        saveProfileTransactions(pid, []);
        setTransactions([]);
        setExpandedDays({});
        notify('info', `Seluruh data transaksi di profil "${pName}" telah dikosongkan.`);
      },
    });
  };

  const handleJumpToDay = (date: string) => {
    setExpandedDays((prev) => ({ ...prev, [date]: true }));
    setHighlightedDay(date);
    setTimeout(() => {
      const el = document.getElementById(`day-row-${date}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleExportPdf = (kind: 'laporan' | 'diagram') => {
    exportFinancePDF(kind, {
      period,
      stats,
      cashflowRows: cashflowInPeriod,
      calendar,
      accounts,
      holdings,
      insightsIncome: insights.income,
      insightsExpense: insights.expense,
    });
    notify('success', `PDF ${kind === 'laporan' ? 'Laporan' : 'Diagram'} berhasil diunduh.`);
  };

  const handleUpdatePrice = (key: string, price: number) => {
    updateAndPersistConfig((prev) => ({
      ...prev,
      prices: { ...prev.prices, [key]: price },
    }));
  };

  const handleUpdateKurs = (currency: string, field: 'b' | 'j', value: number) => {
    const now = new Date();
    const ts = `${now.toLocaleDateString('id-ID')} ${now.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    updateAndPersistConfig((prev) => {
      const cur = prev.kurs[currency] || { b: 0, j: 0, ts: '' };
      return {
        ...prev,
        kurs: {
          ...prev.kurs,
          [currency]: {
            ...cur,
            [field]: value,
            ts,
          },
        },
      };
    });
  };

  const handleAddWatchlist = (ticker: string) => {
    const clean = ticker.trim().toUpperCase().replace(/\.JK$/i, '');
    if (!clean) return;
    updateAndPersistConfig((prev) => {
      const current = prev.watchlist || DEFAULT_WATCHLIST;
      if (current.includes(clean)) return null;
      return { ...prev, watchlist: [clean, ...current] };
    });
    notify('success', `Emiten ${clean} ditambahkan ke daftar pantau IHSG.`);
  };

  const handleRemoveWatchlist = (ticker: string) => {
    updateAndPersistConfig((prev) => ({
      ...prev,
      watchlist: (prev.watchlist || DEFAULT_WATCHLIST).filter((s) => s !== ticker),
    }));
  };

  const handleAddAccountTemplate = (item: AccountTemplateItem) => {
    const clean = item.name.trim();
    if (!clean) return;
    updateAndPersistConfig((prev) => {
      const current = prev.accountTemplates || DEFAULT_ACCOUNT_TEMPLATES;
      if (current.some((t) => t.name.toLowerCase() === clean.toLowerCase())) {
        return null;
      }
      return {
        ...prev,
        accountTemplates: [
          ...current,
          {
            ...item,
            name: clean,
            customCard: true,
            createdAt: item.createdAt || new Date().toISOString(),
          },
        ],
      };
    });
    notify('success', `Dompet "${clean}" ditambahkan dan tersimpan ke kartu Anda.`);
  };

  const handleOpenAddWallet = () => {
    setEditingWallet(null);
    setWalletModalOpen(true);
  };

  const handleOpenEditWallet = (accountName: string) => {
    const existing = accountTemplates.find(
      (t) => t.name.toLowerCase() === accountName.toLowerCase()
    );
    if (existing) {
      setEditingWallet(existing);
    } else {
      const inferredGroup = isInvestmentAccountName(accountName)
        ? 'Investasi'
        : /gopay|ovo|dana|shopee|linkaja/i.test(accountName)
          ? 'E-Wallet'
          : /tunai|cash|dompet/i.test(accountName)
            ? 'Tunai'
            : 'Bank';
      setEditingWallet({
        name: accountName,
        group: inferredGroup,
        customCard: true,
      });
    }
    setWalletModalOpen(true);
  };

  const handleSaveWalletCard = (item: AccountTemplateItem, previousName?: string) => {
    const clean = item.name.trim();
    if (!clean) return;

    updateAndPersistConfig((prev) => {
      const current = prev.accountTemplates || DEFAULT_ACCOUNT_TEMPLATES;
      const targetKey = (previousName || clean).toLowerCase();
      const idx = current.findIndex((t) => t.name.toLowerCase() === targetKey);
      const nextItem: AccountTemplateItem = {
        ...item,
        name: clean,
        customCard: true,
        createdAt: item.createdAt || new Date().toISOString(),
      };
      const nextList =
        idx >= 0
          ? current.map((t, i) => (i === idx ? nextItem : t))
          : [...current, nextItem];
      return {
        ...prev,
        accountTemplates: nextList,
      };
    });

    // If wallet was renamed, keep existing transactions synced to the new wallet name
    if (
      previousName &&
      previousName !== clean &&
      activeProfile &&
      isDashboardUnlocked
    ) {
      const pid = activeProfile.id;
      setTransactions((prev) => {
        let changed = false;
        const next = prev.map((tx) => {
          const matchAccount = tx.account === previousName;
          const matchTransferTarget = tx.type === 2 && tx.category === previousName;
          if (!matchAccount && !matchTransferTarget) return tx;
          changed = true;
          return {
            ...tx,
            account: matchAccount ? clean : tx.account,
            category: matchTransferTarget ? clean : tx.category,
          };
        });
        if (changed) saveProfileTransactions(pid, next);
        return changed ? next : prev;
      });
    }

    notify(
      'success',
      previousName
        ? `Kartu dompet "${clean}" diperbarui dan tersimpan.`
        : `Kartu dompet "${clean}" ditambahkan dan tersimpan.`
    );
  };

  const handleRemoveAccountTemplate = (name: string) => {
    updateAndPersistConfig((prev) => ({
      ...prev,
      accountTemplates: (prev.accountTemplates || DEFAULT_ACCOUNT_TEMPLATES).filter(
        (t) => t.name !== name
      ),
    }));
    notify('info', `Dompet "${name}" dihapus dari daftar kartu.`);
  };

  const handleRefreshDashboard = async () => {
    setIsRefreshing(true);
    setHighlightedDay(null);
    await fetchLiveMarketData(true);
    setTimeout(() => setIsRefreshing(false), 300);
  };

  const handleSelectProfile = async (
    target: UserProfile,
    pin?: string
  ): Promise<boolean> => {
    if (target.pinHash) {
      const ok = await verifyProfilePin(target, pin || '');
      if (!ok) return false;
    }
    saveActiveProfileId(target.id);
    setActiveProfileId(target.id);
    setUnlockedProfileId(target.id);
    setGateOpen(false);
    setPreset('all');
    notify('info', `Membuka profil ${target.name}.`);
    return true;
  };

  const handleCreateProfile = async (
    name: string,
    color: string,
    pin?: string
  ): Promise<void> => {
    const id = generateLocalId('prof');
    const pinHash = pin ? await hashProfilePin(id, pin) : undefined;
    const nextProfile: UserProfile = {
      id,
      name: name.trim().slice(0, 60) || 'Profil',
      color,
      pinHash,
      createdAt: new Date().toISOString(),
    };
    const nextList = [...profiles, nextProfile];
    saveProfiles(nextList);
    saveProfileConfig(id, makeDefaultConfig());
    saveProfileTransactions(id, []);
    saveProfileBills(id, []);
    saveActiveProfileId(id);
    setProfiles(nextList);
    setActiveProfileId(id);
    setUnlockedProfileId(id);
    setGateOpen(false);
    setPreset('all');
    notify('success', `Profil "${nextProfile.name}" siap digunakan.`);
  };

  const handleSwitchProfile = (target: UserProfile) => {
    if (target.pinHash) {
      saveActiveProfileId(target.id);
      setActiveProfileId(target.id);
      setUnlockedProfileId(null);
      setGateOpen(true);
      return;
    }
    saveActiveProfileId(target.id);
    setActiveProfileId(target.id);
    setUnlockedProfileId(target.id);
    setGateOpen(false);
    setPreset('all');
    notify('info', `Beralih ke profil ${target.name}.`);
  };

  const handleDeleteProfile = (target: UserProfile) => {
    if (target.id === activeProfile?.id || profiles.length <= 1) return;
    setConfirmState({
      open: true,
      title: 'Hapus Profil Individu',
      message: `Hapus profil "${target.name}" beserta seluruh transaksi, dompet, dan E-Bill di dalamnya? Tindakan ini tidak bisa dibatalkan.`,
      confirmLabel: 'Hapus Profil',
      danger: true,
      onConfirm: () => {
        setConfirmState((s) => ({ ...s, open: false }));
        deleteProfileData(target.id);
        const nextList = profiles.filter((p) => p.id !== target.id);
        saveProfiles(nextList);
        setProfiles(nextList);
        notify('info', `Profil "${target.name}" telah dihapus.`);
      },
    });
  };

  const handleExportJsonBackup = () => {
    if (!activeProfile) return;
    downloadProfileBackupJson(activeProfile, transactions, bills, config);
    notify('success', `Backup profil "${activeProfile.name}" (.json) berhasil diunduh.`);
  };

  const handleImportJsonBackup = async (rawText: string) => {
    const parsed = parseProfileBackupJson(rawText);
    const id = generateLocalId('prof');
    const existingNames = new Set(profiles.map((p) => p.name.toLowerCase()));
    let candidateName = parsed.profileName || 'Profil Backup';
    if (existingNames.has(candidateName.toLowerCase())) {
      candidateName = `${candidateName} (Backup)`;
    }
    const restoredProfile: UserProfile = {
      id,
      name: candidateName.slice(0, 60),
      color: PROFILE_COLORS[profiles.length % PROFILE_COLORS.length],
      createdAt: new Date().toISOString(),
    };
    const nextList = [...profiles, restoredProfile];
    saveProfiles(nextList);
    saveProfileTransactions(id, parsed.transactions);
    saveProfileBills(id, parsed.bills);
    saveProfileConfig(id, parsed.config);
    saveActiveProfileId(id);
    setProfiles(nextList);
    setActiveProfileId(id);
    setUnlockedProfileId(id);
    setGateOpen(false);
    setPreset('all');
    notify(
      'success',
      `Profil "${restoredProfile.name}" dipulihkan (${parsed.transactions.length} transaksi, ${parsed.bills.length} E-Bill).`
    );
  };

  if (!isDashboardUnlocked || !activeProfile) {
    return (
      <MotionConfig reducedMotion="user">
        <AuthScreen
          isDark={isDark}
          onToggleDark={() => setIsDark((d) => !d)}
          profiles={profiles}
          lockedProfile={activeProfile && activeProfile.pinHash ? activeProfile : null}
          onSelectProfile={handleSelectProfile}
          onCreateProfile={handleCreateProfile}
          onImportBackupFile={handleImportJsonBackup}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#F5F5F7] dark:bg-black text-neutral-950 dark:text-neutral-100 pb-24 sm:pb-28">
        {/* Worthful 3-zone Top Navigation Bar */}
        <TopNavigationBar
          active={activeNav}
          onSelect={setActiveNav}
        />

        {/* Unified Floating Dock Navigation */}
        <Sidebar
          active={activeNav}
          onSelect={setActiveNav}
          onAddTransaction={() => handleOpenTxForm(0, null)}
          urgentBillsCount={urgentBillsCount}
        />

        {/* Main Workspace Container */}
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
          {/* Workspace Header & Utility Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-neutral-950 dark:text-white truncate">
                {SECTION_TITLES[activeNav]}
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                {activeNav === 'ebill'
                  ? `${bills.length} pengingat tagihan tersimpan`
                  : `${formatDateLabel(period.from)} – ${formatDateLabel(period.to)}`}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleRefreshDashboard()}
                disabled={isRefreshing || isSyncingLive}
                aria-label="Refresh dashboard"
                title="Refresh data & harga pasar live"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full border border-black/[0.05] dark:border-white/[0.08] bg-white dark:bg-[#121215] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/[0.06] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRefreshing || isSyncingLive ? 'animate-spin' : ''}`}
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDark((d) => !d)}
                aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
                className="p-2 rounded-full border border-black/[0.05] dark:border-white/[0.08] bg-white dark:bg-[#121215] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/[0.06] transition-colors cursor-pointer shadow-xs"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <UserAccountMenu
                profile={activeProfile}
                profiles={profiles}
                totalCount={transactions.length}
                billsCount={bills.length}
                onSwitchProfile={handleSwitchProfile}
                onCreateProfile={handleCreateProfile}
                onDeleteProfile={handleDeleteProfile}
                onOpenProfileGate={() => {
                  setUnlockedProfileId(null);
                  setGateOpen(true);
                }}
                onOpenImport={() => setImportModalOpen(true)}
                onDownloadTemplate={() => {
                  downloadTemplateExcel();
                  notify('success', 'Template Excel berhasil diunduh.');
                }}
                onExportExcel={() => {
                  exportTransactionsExcel(transactions);
                  notify('success', 'File Excel cadangan berhasil diunduh.');
                }}
                onExportPdfReport={() => handleExportPdf('laporan')}
                onExportPdfCharts={() => handleExportPdf('diagram')}
                onExportJsonBackup={handleExportJsonBackup}
                onImportJsonBackup={handleImportJsonBackup}
                onLoadSampleData={handleLoadSampleData}
                onRequestClearData={handleRequestClearData}
              />
            </div>
          </div>

          {/* Period filter bar across data views */}
          {activeNav !== 'ebill' && (
            <PeriodToolbar
              preset={preset}
              period={period}
              compareMode={compareMode}
              onSelectPreset={handleSelectPreset}
              onChangeRange={handleChangeRange}
              onChangeCompare={setCompareMode}
            />
          )}

          {/* Empty state banner when active profile has no transactions yet */}
          {transactions.length === 0 && activeNav !== 'ebill' && (
            <section className="bento-card worthful-tile-mint p-6 sm:p-8">
              <div className="max-w-2xl">
                <h2 className="text-xl font-extrabold tracking-tight text-neutral-950 dark:text-white text-balance">
                  Selamat Datang, {activeProfile.name}
                </h2>
                <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  Ruang keuangan profil {activeProfile.name} sudah siap. Mulai catat transaksi pertama, impor file Excel/CSV Anda, atau muat data contoh 3 bulan untuk mencoba seluruh grafik Net Worth, kartu dompet, dan kalender pengeluaran.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleOpenTxForm(0, null)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Catat Transaksi
                  </button>

                  <button
                    type="button"
                    onClick={() => setImportModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.06] text-neutral-800 dark:text-neutral-100 hover:bg-white dark:hover:bg-white/[0.1] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-4 h-4" />
                    Import Spreadsheet
                  </button>

                  <button
                    type="button"
                    onClick={downloadTemplateExcel}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.06] text-neutral-800 dark:text-neutral-100 hover:bg-white dark:hover:bg-white/[0.1] transition-colors whitespace-nowrap shrink-0"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    Unduh Template Excel
                  </button>

                  <button
                    type="button"
                    onClick={handleLoadSampleData}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.06] text-neutral-800 dark:text-neutral-100 hover:bg-white dark:hover:bg-white/[0.1] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Muat Data Contoh
                  </button>
                </div>
              </div>
            </section>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeNav}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-5"
            >
              {/* View 1: Worthful Overview Bento Grid */}
              {activeNav === 'overview' && (
                <>
                  <NetWorthHero
                    netWorth={netWorth}
                    accounts={accounts}
                    activeAccountFilter={chartFilter.account}
                    onNavigateAccounts={() => setActiveNav('accounts')}
                    onSelectWallet={(accName) => {
                      setChartFilter((prev) => ({
                        ...prev,
                        account: prev.account === accName ? '' : accName,
                      }));
                    }}
                    onAddWallet={handleOpenAddWallet}
                    onEditWallet={handleOpenEditWallet}
                  />

              <KpiGrid
                stats={stats}
                compareStats={compareStats}
                calendarDays={calendar.length}
                txCount={txCountInPeriod}
              />

              <ChartFilterBar
                filter={chartFilter}
                accounts={chartAccounts}
                categories={chartCategories}
                filteredCount={filteredPeriodCashflow.length}
                totalCount={cashflowInPeriod.length}
                onChange={setChartFilter}
                onReset={() =>
                  setChartFilter({ account: '', category: '', amountRange: 'all' })
                }
              />

              <SpendingHeatmapChart
                cashflowRows={filteredPeriodCashflow}
                bills={bills}
                endDateISO={period.to}
                onSelectDay={handleJumpToDay}
                onEditTransaction={(tx) => handleOpenTxForm(tx.type, tx)}
                onEditBill={(bill) => {
                  setEditingBill(bill);
                  setBillInitialDueDate(null);
                  setBillModalOpen(true);
                }}
                onQuickPayBill={handleQuickPayBillFromCalendar}
                onAddBillAtDate={handleOpenAddBillAtDate}
                onOpenEBills={() => setActiveNav('ebill')}
                activeFilterLabel={activeFilterLabel}
              />

              <DailyCashflowChart
                calendar={filteredCalendar}
                onSelectDay={handleJumpToDay}
                activeFilterLabel={activeFilterLabel}
              />

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <BreakdownDonutCard
                  title="Rincian Pengeluaran"
                  rows={filteredPeriodCashflow}
                  type={0}
                  globalAccountFilter={chartFilter.account}
                  onEditTransaction={(tx) => handleOpenTxForm(tx.type, tx)}
                />
                <BreakdownDonutCard
                  title="Rincian Pemasukan"
                  rows={filteredPeriodCashflow}
                  type={1}
                  globalAccountFilter={chartFilter.account}
                  onEditTransaction={(tx) => handleOpenTxForm(tx.type, tx)}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <MonthlyTrendChart
                  allCashflowRows={filteredAllCashflow}
                  activeFilterLabel={activeFilterLabel}
                />
                <MonthlyBarsChart
                  allCashflowRows={filteredAllCashflow}
                  period={period}
                  onSelectMonth={handleChangeRange}
                  activeFilterLabel={activeFilterLabel}
                />
              </div>

              <DailyLedger
                days={days}
                expandedDays={expandedDays}
                onToggleDay={(d) =>
                  setExpandedDays((prev) => ({ ...prev, [d]: !prev[d] }))
                }
                onEdit={(tx) => handleOpenTxForm(tx.type, tx)}
                onDelete={handleRequestDeleteTx}
                highlightedDay={highlightedDay}
              />
            </>
          )}

          {/* View 2: Kalender & Buku Kas */}
          {activeNav === 'ledger' && (
            <div className="space-y-5">
              <SpendingHeatmapChart
                cashflowRows={filteredPeriodCashflow}
                bills={bills}
                endDateISO={period.to}
                onSelectDay={handleJumpToDay}
                onEditTransaction={(tx) => handleOpenTxForm(tx.type, tx)}
                onEditBill={(bill) => {
                  setEditingBill(bill);
                  setBillInitialDueDate(null);
                  setBillModalOpen(true);
                }}
                onQuickPayBill={handleQuickPayBillFromCalendar}
                onAddBillAtDate={handleOpenAddBillAtDate}
                onOpenEBills={() => setActiveNav('ebill')}
                activeFilterLabel={activeFilterLabel}
              />
              <DailyLedger
                days={days}
                expandedDays={expandedDays}
                onToggleDay={(d) =>
                  setExpandedDays((prev) => ({ ...prev, [d]: !prev[d] }))
                }
                onEdit={(tx) => handleOpenTxForm(tx.type, tx)}
                onDelete={handleRequestDeleteTx}
                highlightedDay={highlightedDay}
              />
            </div>
          )}

          {/* View 3: Accounts & Transfers */}
          {activeNav === 'accounts' && (
            <AccountsTransfersView
              accounts={accounts}
              transfers={transfersInPeriod}
              accountTemplates={accountTemplates}
              onAddAccountTemplate={handleAddAccountTemplate}
              onRemoveAccountTemplate={handleRemoveAccountTemplate}
              onOpenAddWallet={handleOpenAddWallet}
              onOpenEditWallet={handleOpenEditWallet}
              onAddTransfer={() => handleOpenTxForm(2, null)}
              onEdit={(tx) => handleOpenTxForm(tx.type, tx)}
              onDelete={handleRequestDeleteTx}
            />
          )}

          {/* View 4: Investments & Forex */}
          {activeNav === 'investments' && (
            <InvestmentsView
              holdings={holdings}
              investmentAccounts={accounts.filter((a) => a.isInvestment)}
              investTransactions={investmentsInPeriod}
              config={config}
              liveQuotes={liveQuotes}
              liveFx={liveFx}
              ihsgQuote={ihsgQuote}
              isSyncingLive={isSyncingLive}
              autoTrackLive={autoTrackLive}
              lastSyncAt={lastSyncAt}
              watchlist={watchlist}
              onToggleAutoTrack={() => setAutoTrackLive((v) => !v)}
              onRefreshLive={() => void fetchLiveMarketData(false)}
              onSyncLiveKurs={() => void fetchLiveMarketData(true)}
              onAddWatchlist={handleAddWatchlist}
              onRemoveWatchlist={handleRemoveWatchlist}
              onQuickBuyStock={(ticker, price) =>
                handleOpenTxForm(3, null, {
                  category: 'Saham',
                  subcategory: ticker,
                  price,
                })
              }
              onUpdatePrice={handleUpdatePrice}
              onUpdateKurs={handleUpdateKurs}
              onAddInvestment={() => handleOpenTxForm(3, null)}
              onEdit={(tx) => handleOpenTxForm(tx.type, tx)}
              onDelete={handleRequestDeleteTx}
            />
          )}

          {/* View 5: E-Bill & Pengingat Tagihan */}
          {activeNav === 'ebill' && (
              <EBillsView
                bills={bills}
                accountTemplates={accountTemplates}
                onAddBill={() => {
                  setEditingBill(null);
                  setBillModalOpen(true);
                }}
                onEditBill={(bill) => {
                  setEditingBill(bill);
                  setBillModalOpen(true);
                }}
                onDeleteBill={handleDeleteBill}
                onPayBill={(bill, opts) => void handlePayBill(bill, opts)}
                onTogglePaidStatus={(bill) => void handleToggleBillPaidStatus(bill)}
              />
            )}
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 border-t border-black/[0.06] dark:border-white/[0.08] text-xs text-neutral-500 dark:text-neutral-400">
          Data tersimpan terpisah untuk profil {activeProfile.name} di perangkat ini. Anda dapat berpindah profil atau mencadangkan data (.json / Excel) di menu Profil. Transfer antar akun dan investasi tidak dihitung sebagai pemasukan atau pengeluaran.
        </footer>

        {/* Modals */}
        <TransactionModal
          open={txModalOpen}
          editingTx={editingTx}
          initialType={txModalInitialType}
          prefillInvest={prefillInvest}
          allTransactions={transactions}
          accountTemplates={accountTemplates}
          watchlist={watchlist}
          kurs={config.kurs}
          liveQuotes={liveQuotes}
          liveFx={liveFx}
          onAddAccountTemplate={handleAddAccountTemplate}
          onSave={(data, id) => handleSaveTx(data, id)}
          onClose={() => {
            setTxModalOpen(false);
            setEditingTx(null);
            setPrefillInvest(null);
          }}
          onNotify={notify}
        />

        <EBillModal
          open={billModalOpen}
          editingBill={editingBill}
          initialDueDate={billInitialDueDate}
          accountTemplates={accountTemplates}
          onSave={(data, id) => handleSaveBill(data, id)}
          onClose={() => {
            setBillModalOpen(false);
            setEditingBill(null);
            setBillInitialDueDate(null);
          }}
        />

        <WalletCardModal
          open={walletModalOpen}
          editingWallet={editingWallet}
          existingNames={accountTemplates.map((t) => t.name)}
          onSave={handleSaveWalletCard}
          onDelete={(name) => handleRemoveAccountTemplate(name)}
          onClose={() => {
            setWalletModalOpen(false);
            setEditingWallet(null);
          }}
        />

        <ImportSpreadsheetModal
          open={importModalOpen}
          onClose={() => setImportModalOpen(false)}
          onImport={handleImportRows}
        />

        <ConfirmDialog
          open={confirmState.open}
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          danger={confirmState.danger}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
        />

        {/* Spring Toast Stack */}
        <div
          className="fixed bottom-24 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
          aria-live="polite"
        >
          <AnimatePresence>
            {toasts.map((toast) => (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: 14, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                transition={WORTHFUL_SPRING}
                className={`pointer-events-auto px-4 py-3 rounded-2xl border shadow-xl backdrop-blur-md text-xs font-semibold ${
                  toast.type === 'error'
                    ? 'bg-rose-50/95 dark:bg-rose-950/95 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                    : toast.type === 'success'
                      ? 'bg-emerald-50/95 dark:bg-emerald-950/95 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-white/95 dark:bg-[#18181C]/95 border-black/[0.08] dark:border-white/[0.12] text-neutral-900 dark:text-neutral-100'
                }`}
              >
                {toast.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
