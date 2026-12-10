import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, RefreshCw, X } from 'lucide-react';
import { FormattedNumberInput } from './FormattedNumberInput';
import type {
  AccountGroup,
  AccountTemplateItem,
  KursMap,
  MarketQuote,
  Transaction,
  TransactionType,
} from '../types/finance';
import {
  DEFAULT_EXPENSE_CATEGORY_MAP,
  DEFAULT_INCOME_CATEGORY_MAP,
  isInvestmentAccountName,
  normalizeInvestmentTransaction,
} from '../utils/financeEngine';
import {
  formatForeignCurrency,
  formatRp,
  getCurrencyInfo,
  nowTimeHHMM,
  todayISO,
} from '../utils/format';
import {
  getWorthfulCategoryMeta,
  WORTHFUL_SHEET_SPRING,
  WORTHFUL_SPRING,
} from './WorthfulPrimitives';
import { WorthfulDatePicker } from './WorthfulDatePicker';

export interface InvestPrefill {
  category: string;
  subcategory: string;
  price?: number;
}

interface TransactionModalProps {
  open: boolean;
  editingTx: Transaction | null;
  initialType: TransactionType;
  prefillInvest?: InvestPrefill | null;
  allTransactions: Transaction[];
  accountTemplates: AccountTemplateItem[];
  watchlist?: string[];
  kurs: KursMap;
  liveQuotes?: Record<string, MarketQuote>;
  liveFx?: Record<string, MarketQuote>;
  onAddAccountTemplate: (item: AccountTemplateItem) => void;
  onSave: (txData: Omit<Transaction, 'id'>, editId: string | null) => void;
  onClose: () => void;
  onNotify: (type: 'error' | 'info' | 'success', text: string) => void;
}

const TYPE_LABELS: { id: TransactionType; label: string }[] = [
  { id: 0, label: 'Pengeluaran' },
  { id: 1, label: 'Pemasukan' },
  { id: 2, label: 'Transfer' },
  { id: 3, label: 'Investasi / Valas' },
];

const FIELD_LABELS: Record<TransactionType, [string, string, string]> = {
  0: ['Akun / Bank', 'Kategori Pengeluaran', 'Subkategori'],
  1: ['Akun / Bank', 'Kategori Pemasukan', 'Subkategori'],
  2: ['Dari Akun', 'Ke Akun', ''],
  3: ['Akun Sumber', 'Jenis Instrumen', 'Nama / Kode Instrumen'],
};

const INVEST_TYPES = ['Saham', 'Valas', 'Reksa dana', 'Emas', 'SBN', 'Crypto', 'Lainnya'];
const VALAS_SUGGESTIONS = ['USD', 'SGD', 'JPY', 'GBP', 'EUR', 'AUD', 'MYR', 'CNY', 'HKD'];
const GROUP_ORDER: AccountGroup[] = ['Bank', 'E-Wallet', 'Tunai', 'Investasi', 'Lainnya'];
const GROUP_LABELS: Record<AccountGroup, string> = {
  Bank: 'Rekening Bank',
  'E-Wallet': 'E-Wallet / Dompet Digital',
  Tunai: 'Kas & Tunai',
  Investasi: 'Investasi & Valas',
  Lainnya: 'Akun Lainnya',
};

const CUSTOM_VAL = '__CUSTOM__';

function inferAccountGroup(name: string): AccountGroup {
  if (isInvestmentAccountName(name)) return 'Investasi';
  if (/(gopay|ovo|dana|shopee|linkaja|isaku|wallet|sakuku|qris)/i.test(name)) return 'E-Wallet';
  if (/(tunai|cash|dompet)/i.test(name)) return 'Tunai';
  return 'Bank';
}

function formatConvertedValasUnit(rpAmount: number, rate: number): string {
  if (!(rpAmount > 0) || !(rate > 0)) return '';
  const raw = rpAmount / rate;
  const factor = raw < 1 ? 10000 : 100;
  const rounded = Math.round(raw * factor) / factor;
  return rounded > 0 ? String(rounded) : '';
}

const INPUT_BASE_CLASS =
  'w-full bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.1] rounded-2xl px-3.5 py-2.5 text-sm text-neutral-950 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-900/20 dark:focus:ring-white/25 transition-shadow';

export const TransactionModal: React.FC<TransactionModalProps> = ({
  open,
  editingTx,
  initialType,
  prefillInvest,
  allTransactions,
  accountTemplates,
  watchlist = [],
  kurs,
  liveQuotes = {},
  liveFx = {},
  onAddAccountTemplate,
  onSave,
  onClose,
  onNotify,
}) => {
  const [type, setType] = useState<TransactionType>(0);
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState(nowTimeHHMM());

  const [account, setAccount] = useState('');
  const [isCustomAccount, setIsCustomAccount] = useState(false);
  const [customAccountGroup, setCustomAccountGroup] = useState<AccountGroup>('Bank');

  const [category, setCategory] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customTargetGroup, setCustomTargetGroup] = useState<AccountGroup>('Bank');

  const [subcategory, setSubcategory] = useState('');
  const [isCustomSubcategory, setIsCustomSubcategory] = useState(false);

  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [action, setAction] = useState<1 | -1>(1);
  const [unit, setUnit] = useState('');
  const [price, setPrice] = useState('');
  const [fetchingPrice, setFetchingPrice] = useState(false);
  const [priceManuallyEdited, setPriceManuallyEdited] = useState(false);
  const [lastEditedValasField, setLastEditedValasField] = useState<'amount' | 'unit'>('amount');

  const latestValuesRef = useRef({ amount, unit, lastEditedValasField });
  latestValuesRef.current = { amount, unit, lastEditedValasField };

  const groupedAccounts = useMemo(() => {
    const map = new Map<AccountGroup, string[]>();
    GROUP_ORDER.forEach((g) => map.set(g, []));
    const seen = new Set<string>();

    const addItem = (rawName: string, explicitGroup?: AccountGroup) => {
      const name = rawName.trim();
      if (!name) return;
      const lower = name.toLowerCase();
      if (seen.has(lower)) return;
      seen.add(lower);
      const grp = explicitGroup || inferAccountGroup(name);
      map.get(grp)?.push(name);
    };

    accountTemplates.forEach((t) => addItem(t.name, t.group));
    allTransactions.forEach((tx) => {
      addItem(tx.account);
      if (tx.type === 2) addItem(tx.category);
    });

    return GROUP_ORDER.map((g) => ({
      group: g,
      label: GROUP_LABELS[g],
      items: map.get(g) || [],
    })).filter((g) => g.items.length > 0);
  }, [accountTemplates, allTransactions]);

  const allKnownAccountNames = useMemo(
    () => groupedAccounts.flatMap((g) => g.items),
    [groupedAccounts]
  );

  const categoryMap = useMemo(() => {
    const baseSource =
      type === 1 ? DEFAULT_INCOME_CATEGORY_MAP : DEFAULT_EXPENSE_CATEGORY_MAP;
    const merged: Record<string, string[]> = {};

    for (const [cat, subs] of Object.entries(baseSource)) {
      merged[cat] = [...subs];
    }

    for (const tx of allTransactions) {
      if (tx.type !== type || (type !== 0 && type !== 1)) continue;
      const cat = (tx.category || '').trim();
      if (!cat) continue;
      if (!merged[cat]) merged[cat] = [];
      const sub = (tx.subcategory || '').trim();
      if (sub && !merged[cat].includes(sub)) {
        merged[cat].push(sub);
      }
    }

    return merged;
  }, [allTransactions, type]);

  const categoryOptions = useMemo(() => Object.keys(categoryMap), [categoryMap]);

  const subcategoryOptions = useMemo(() => {
    if (type === 3) {
      const inst = category.trim();
      const fromTx = allTransactions
        .filter(
          (t) =>
            t.type === 3 &&
            (!inst || t.category.toLowerCase() === inst.toLowerCase()) &&
            t.subcategory
        )
        .map((t) => t.subcategory.trim());

      if (/^valas$/i.test(inst)) {
        return Array.from(new Set([...VALAS_SUGGESTIONS, ...fromTx]));
      }
      if (/^saham$/i.test(inst)) {
        return Array.from(new Set([...watchlist, ...fromTx]));
      }
      return Array.from(new Set(fromTx));
    }

    const cat = category.trim();
    return cat ? categoryMap[cat] || [] : [];
  }, [allTransactions, category, categoryMap, type, watchlist]);

  useEffect(() => {
    if (!open) return;
    setIsCustomAccount(false);
    setIsCustomCategory(false);
    setIsCustomSubcategory(false);
    setCustomAccountGroup('Bank');
    setCustomTargetGroup('Bank');

    if (editingTx) {
      setType(editingTx.type);
      setDate(editingTx.date);
      setTime(editingTx.time || '00:00');
      setAccount(editingTx.account);
      setCategory(editingTx.category);
      setSubcategory(editingTx.subcategory);
      setNote(editingTx.note);
      setAmount(String(editingTx.amount));
      setAction(editingTx.action === -1 ? -1 : 1);
      setUnit(editingTx.unit != null ? String(editingTx.unit) : '');
      setPrice(editingTx.price != null ? String(editingTx.price) : '');
      setPriceManuallyEdited(true);
      setLastEditedValasField('unit');
    } else {
      setType(initialType);
      setDate(todayISO());
      setTime(nowTimeHHMM());
      setAccount(
        prefillInvest && /^saham$/i.test(prefillInvest.category)
          ? 'RDN / Sekuritas'
          : ''
      );
      setCategory(
        prefillInvest?.category || (initialType === 3 ? 'Saham' : '')
      );
      setSubcategory(prefillInvest?.subcategory || '');
      setNote('');
      setAmount('');
      setAction(1);
      setUnit(prefillInvest && /^saham$/i.test(prefillInvest.category) ? '100' : '');
      const prePrice =
        prefillInvest?.price && prefillInvest.price > 0
          ? String(prefillInvest.price)
          : '';
      setPrice(prePrice);
      setPriceManuallyEdited(false);
      setLastEditedValasField('amount');
      if (prefillInvest && /^saham$/i.test(prefillInvest.category) && prefillInvest.price) {
        setAmount(String(Math.round(100 * prefillInvest.price)));
      }
    }
  }, [open, editingTx, initialType, prefillInvest]);

  // Automatically populate live BNI e-Rate & convert Valas whenever currency/action changes
  useEffect(() => {
    if (!open || priceManuallyEdited) return;
    if (type !== 3 || !/^valas$/i.test(category.trim())) return;

    const code = subcategory.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) return;

    const applyLiveRate = (rate: number) => {
      if (!(rate > 0)) return;
      setPrice(String(rate));
      const { amount: curAmt, unit: curUnit, lastEditedValasField: lastField } =
        latestValuesRef.current;
      const amtNum = Number(curAmt);
      const unitNum = Number(curUnit);
      if (lastField === 'unit' && unitNum > 0) {
        setAmount(String(Math.round(unitNum * rate)));
      } else if (amtNum > 0) {
        setUnit(formatConvertedValasUnit(amtNum, rate));
      } else if (unitNum > 0) {
        setAmount(String(Math.round(unitNum * rate)));
      }
    };

    const live = liveFx[code];
    const saved = kurs[code];
    const directRate =
      action === -1
        ? live?.buy && live.buy > 0
          ? live.buy
          : saved?.b && saved.b > 0
            ? saved.b
            : live?.price
        : live?.sell && live.sell > 0
          ? live.sell
          : live?.price && live.price > 0
            ? live.price
            : saved?.j;

    if (directRate && directRate > 0) {
      applyLiveRate(directRate);
      return;
    }

    let cancelled = false;
    setFetchingPrice(true);
    fetch(`/api/market/quotes?fx=${encodeURIComponent(code)}`)
      .then((r) => r.json())
      .then((json: { fx?: Record<string, MarketQuote> }) => {
        if (cancelled) return;
        const q = json.fx?.[code];
        const fetchedRate = action === -1 ? q?.buy || q?.price : q?.sell || q?.price;
        if (fetchedRate && fetchedRate > 0) {
          applyLiveRate(Math.round(fetchedRate * 100) / 100);
        }
      })
      .catch(() => {
        // Silent fallback when offline
      })
      .finally(() => {
        if (!cancelled) setFetchingPrice(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, type, category, subcategory, action, priceManuallyEdited, liveFx, kurs]);

  const isValas = type === 3 && /^valas$/i.test(category.trim());
  const isSaham = type === 3 && /^saham$/i.test(category.trim());
  const valasCode = subcategory.trim().toUpperCase();
  const valasMeta = isValas && valasCode ? getCurrencyInfo(valasCode) : null;
  const activeLiveFx = isValas && valasCode ? liveFx[valasCode] : undefined;

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    setIsCustomCategory(false);
    setIsCustomSubcategory(false);
    setPriceManuallyEdited(false);
    if (!editingTx) {
      if (nextType === 3) {
        setCategory('Saham');
        setSubcategory('');
        setPrice('');
        setUnit('');
      } else {
        setCategory('');
        setSubcategory('');
      }
    }
  };

  const handleAmountChange = (nextAmount: string) => {
    setAmount(nextAmount);
    setLastEditedValasField('amount');
    if (isValas) {
      const amt = Number(nextAmount);
      const p = Number(price);
      if (amt > 0 && p > 0) {
        setUnit(formatConvertedValasUnit(amt, p));
      } else if (!nextAmount || amt <= 0) {
        setUnit('');
      }
    }
  };

  const handleUnitChange = (nextUnit: string) => {
    setUnit(nextUnit);
    setLastEditedValasField('unit');
    const u = Number(nextUnit);
    const p = Number(price);
    if (type === 3 && u > 0 && p > 0) {
      setAmount(String(Math.round(u * p)));
    } else if (isValas && (!nextUnit || u <= 0)) {
      setAmount('');
    }
  };

  const handlePriceChange = (nextPrice: string, isManual = true) => {
    setPrice(nextPrice);
    if (isManual) setPriceManuallyEdited(true);
    const p = Number(nextPrice);
    if (!(p > 0)) return;
    if (isValas && lastEditedValasField === 'amount' && Number(amount) > 0) {
      setUnit(formatConvertedValasUnit(Number(amount), p));
    } else if (type === 3 && Number(unit) > 0) {
      setAmount(String(Math.round(Number(unit) * p)));
    } else if (isValas && Number(amount) > 0) {
      setUnit(formatConvertedValasUnit(Number(amount), p));
    }
  };

  const handleFillBniRate = async () => {
    const code = subcategory.trim().toUpperCase();
    if (!code) {
      onNotify('info', 'Pilih atau masukkan kode mata uang terlebih dahulu (mis. USD, SGD, JPY).');
      return;
    }

    setPriceManuallyEdited(false);
    setFetchingPrice(true);
    try {
      const resp = await fetch(`/api/market/quotes?fx=${encodeURIComponent(code)}`);
      const json = (await resp.json()) as { fx?: Record<string, MarketQuote> };
      const q = json.fx?.[code];
      const liveRate = action === -1 ? q?.buy || q?.price : q?.sell || q?.price;
      const savedEntry = kurs[code];
      const rate =
        liveRate && liveRate > 0
          ? Math.round(liveRate * 100) / 100
          : action === -1
            ? savedEntry?.b
            : savedEntry?.j;

      if (rate && rate > 0) {
        handlePriceChange(String(rate), false);
        onNotify(
          'success',
          `Kurs ${action === -1 ? 'Beli' : 'Jual'} BNI ${code}: ${formatRp(rate)}${q?.rateUpdatedAt ? ` (${q.rateUpdatedAt})` : ''}.`
        );
      } else {
        onNotify('info', `Kurs untuk ${code} belum tersedia.`);
      }
    } catch {
      const entry = kurs[code];
      const fallbackRate = action === -1 ? entry?.b : entry?.j;
      if (fallbackRate && fallbackRate > 0) {
        handlePriceChange(String(fallbackRate), false);
        onNotify('info', `Menggunakan referensi kurs lokal BNI ${code}.`);
      } else {
        onNotify('error', 'Gagal mengambil kurs BNI live.');
      }
    } finally {
      setFetchingPrice(false);
    }
  };

  const handleFillLiveStockPrice = async () => {
    const ticker = subcategory.trim().toUpperCase().replace(/\.JK$/i, '');
    if (!ticker) {
      onNotify('info', 'Pilih atau masukkan kode emiten IDX terlebih dahulu (mis. BBCA, BBRI).');
      return;
    }
    const cached = liveQuotes[ticker];
    if (cached && cached.price > 0) {
      const nextUnit = unit || '100';
      setUnit(nextUnit);
      handlePriceChange(String(Math.round(cached.price)), false);
      if (Number(nextUnit) > 0) {
        setAmount(String(Math.round(Number(nextUnit) * Math.round(cached.price))));
      }
      return;
    }

    setFetchingPrice(true);
    try {
      const resp = await fetch(`/api/market/quotes?symbols=${encodeURIComponent(ticker)}`);
      const json = (await resp.json()) as { quotes?: Record<string, MarketQuote> };
      const quote = json.quotes?.[ticker];
      if (quote && quote.price > 0) {
        const rounded = Math.round(quote.price);
        const nextUnit = unit || '100';
        setUnit(nextUnit);
        handlePriceChange(String(rounded), false);
        if (Number(nextUnit) > 0) {
          setAmount(String(Math.round(Number(nextUnit) * rounded)));
        }
        onNotify('success', `Harga live ${ticker}: ${formatRp(rounded)}`);
      } else {
        onNotify('info', `Harga live untuk ${ticker} tidak ditemukan.`);
      }
    } catch {
      onNotify('error', 'Gagal mengambil harga live IHSG.');
    } finally {
      setFetchingPrice(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAcc = account.trim();
    const cleanCat = category.trim();
    if (!cleanAcc) {
      onNotify('error', 'Pilih atau masukkan akun terlebih dahulu.');
      return;
    }
    if (!cleanCat) {
      onNotify('error', type === 2 ? 'Pilih akun tujuan transfer.' : 'Pilih kategori transaksi.');
      return;
    }

    const parsedAmount = Math.round(Number(amount));
    if (!(parsedAmount > 0)) {
      onNotify('error', 'Nominal harus lebih besar dari 0.');
      return;
    }

    if (
      isCustomAccount &&
      !allKnownAccountNames.some((n) => n.toLowerCase() === cleanAcc.toLowerCase())
    ) {
      onAddAccountTemplate({ name: cleanAcc, group: customAccountGroup });
    }
    if (
      type === 2 &&
      isCustomCategory &&
      !allKnownAccountNames.some((n) => n.toLowerCase() === cleanCat.toLowerCase())
    ) {
      onAddAccountTemplate({ name: cleanCat, group: customTargetGroup });
    }

    onSave(
      normalizeInvestmentTransaction({
        date,
        time: time || '00:00',
        account: cleanAcc,
        category: cleanCat,
        subcategory: type === 2 ? '' : subcategory.trim(),
        note: note.trim(),
        amount: parsedAmount,
        type,
        ...(type === 3
          ? {
              action,
              unit: Number(unit) || 0,
              price: Number(price) || 0,
            }
          : {}),
      }),
      editingTx ? editingTx.id : null
    );
  };

  const [lblAccount, lblCategory, lblSubcategory] = FIELD_LABELS[type];
  const parsedUnit = Number(unit);
  const parsedPrice = Number(price);
  const parsedAmount = Number(amount);

  const accountSelectVal = isCustomAccount
    ? CUSTOM_VAL
    : allKnownAccountNames.includes(account)
      ? account
      : account
        ? CUSTOM_VAL
        : '';

  const categorySelectVal =
    type === 2
      ? isCustomCategory
        ? CUSTOM_VAL
        : allKnownAccountNames.includes(category)
          ? category
          : category
            ? CUSTOM_VAL
            : ''
      : type === 3
        ? isCustomCategory
          ? CUSTOM_VAL
          : INVEST_TYPES.includes(category)
            ? category
            : category
              ? CUSTOM_VAL
              : ''
        : isCustomCategory
          ? CUSTOM_VAL
          : categoryOptions.includes(category)
            ? category
            : category
              ? CUSTOM_VAL
              : '';

  const subcategorySelectVal = isCustomSubcategory
    ? CUSTOM_VAL
    : subcategoryOptions.includes(subcategory)
      ? subcategory
      : subcategory
        ? CUSTOM_VAL
        : '';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tx-modal-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.97 }}
            transition={WORTHFUL_SHEET_SPRING}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-white dark:bg-[#141418] border border-black/[0.08] dark:border-white/[0.1] rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            {/* Mobile grab bar */}
            <div className="sm:hidden w-10 h-1 rounded-full bg-neutral-300 dark:bg-white/20 mx-auto mb-3" />

            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400">
                  {editingTx ? 'Perbarui Catatan' : 'Catat Aktivitas'}
                </p>
                <h2
                  id="tx-modal-title"
                  className="text-lg font-extrabold tracking-tight text-neutral-950 dark:text-white"
                >
                  {editingTx ? 'Edit Transaksi' : 'Tambah Transaksi'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog"
                className="p-2 rounded-full bg-neutral-100 dark:bg-white/[0.08] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-white/[0.14] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Worthful sliding pill segmented type switcher */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-2xl bg-neutral-100 dark:bg-white/[0.06]">
                {TYPE_LABELS.map((item) => {
                  const active = type === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleTypeSwitch(item.id)}
                      className={`relative py-2 px-2 text-xs font-bold rounded-xl transition-colors whitespace-nowrap ${
                        active
                          ? 'text-neutral-950 dark:text-white'
                          : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="worthful-tx-type-pill"
                          transition={WORTHFUL_SPRING}
                          className="absolute inset-0 rounded-xl bg-white dark:bg-[#23232A] shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Hero Nominal Input for Expense / Income / Transfer */}
              <div className="rounded-2xl bg-neutral-100/75 dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.08] px-4 py-3">
                <label className="block">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-neutral-500 dark:text-neutral-400 mb-1">
                    Total Nominal (Rp)
                  </span>
                  <FormattedNumberInput
                    prefix="Rp"
                    required
                    min={1}
                    value={amount}
                    placeholder="0"
                    onValueChange={handleAmountChange}
                    inputClassName="w-full bg-transparent text-2xl sm:text-3xl font-extrabold font-mono-num tabular-nums tracking-tight text-neutral-950 dark:text-white focus:outline-none"
                  />
                </label>
              </div>

              {/* Tanggal right below nominal so the compact calendar popover opens with ample room */}
              <div>
                <span className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1">
                  Tanggal
                </span>
                <WorthfulDatePicker value={date} onChange={setDate} />
              </div>

              {/* Worthful Visual Category Picker Grid for Expense / Income */}
              {(type === 0 || type === 1) && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                      {lblCategory}
                    </span>
                    {category && !isCustomCategory && (
                      <span className="text-[11px] font-bold text-neutral-900 dark:text-white">
                        {category}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto pr-0.5">
                    {categoryOptions.map((cat) => {
                      const { Icon, box } = getWorthfulCategoryMeta(cat, type);
                      const selected = !isCustomCategory && category === cat;
                      return (
                        <motion.button
                          key={cat}
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => {
                            setIsCustomCategory(false);
                            setCategory(cat);
                            setSubcategory('');
                            setIsCustomSubcategory(false);
                          }}
                          className={`flex flex-col items-center gap-1.5 p-2 rounded-2xl border text-center transition-colors ${
                            selected
                              ? 'border-neutral-950 dark:border-white bg-neutral-100 dark:bg-white/[0.1]'
                              : 'border-black/[0.05] dark:border-white/[0.07] bg-neutral-50/70 dark:bg-white/[0.02] hover:bg-neutral-100/80 dark:hover:bg-white/[0.06]'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center ${box}`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <span className="text-[11px] font-semibold text-neutral-800 dark:text-neutral-200 leading-tight line-clamp-1">
                            {cat}
                          </span>
                        </motion.button>
                      );
                    })}
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => {
                        setIsCustomCategory(true);
                        setCategory('');
                        setSubcategory('');
                      }}
                      className={`flex flex-col items-center justify-center gap-1.5 p-2 rounded-2xl border border-dashed text-center transition-colors ${
                        isCustomCategory
                          ? 'border-neutral-950 dark:border-white bg-neutral-100 dark:bg-white/[0.1]'
                          : 'border-neutral-300 dark:border-white/20 text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-xl bg-neutral-200/70 dark:bg-white/[0.08] flex items-center justify-center">
                        <Plus className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-semibold leading-tight">
                        Lainnya
                      </span>
                    </motion.button>
                  </div>

                  {isCustomCategory && (
                    <input
                      type="text"
                      required
                      value={category}
                      placeholder="Nama kategori baru"
                      onChange={(e) => setCategory(e.target.value)}
                      className={`mt-2 ${INPUT_BASE_CLASS}`}
                    />
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">

                {type === 3 && (
                  <label className="block sm:col-span-2">
                    <span className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1">
                      Aksi Investasi
                    </span>
                    <select
                      value={String(action)}
                      onChange={(e) => {
                        setAction(e.target.value === '-1' ? -1 : 1);
                        setPriceManuallyEdited(false);
                      }}
                      className={INPUT_BASE_CLASS}
                    >
                      <option value="1">Beli</option>
                      <option value="-1">Jual</option>
                    </select>
                  </label>
                )}

                {/* Account Dropdown */}
                <div className="block">
                  <label className="block">
                    <span className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1">
                      {lblAccount}
                    </span>
                    <select
                      required={!isCustomAccount}
                      value={accountSelectVal}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === CUSTOM_VAL) {
                          setIsCustomAccount(true);
                          setAccount('');
                        } else {
                          setIsCustomAccount(false);
                          setAccount(v);
                        }
                      }}
                      className={INPUT_BASE_CLASS}
                    >
                      <option value="">— Pilih Akun —</option>
                      {groupedAccounts.map((grp) => (
                        <optgroup key={grp.group} label={grp.label}>
                          {grp.items.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                      <option value={CUSTOM_VAL}>+ Tambah akun baru…</option>
                    </select>
                  </label>
                  {(isCustomAccount || accountSelectVal === CUSTOM_VAL) && (
                    <div className="mt-2 flex gap-1.5">
                      <input
                        type="text"
                        required
                        value={account}
                        placeholder="Nama akun (mis. Bank Jago)"
                        onChange={(e) => setAccount(e.target.value)}
                        className="flex-1 min-w-0 bg-neutral-100/80 dark:bg-white/[0.05] border border-neutral-400 dark:border-white/25 rounded-xl px-3 py-1.5 text-xs text-neutral-950 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-900/20"
                      />
                      <select
                        aria-label="Jenis grup akun baru"
                        value={customAccountGroup}
                        onChange={(e) => setCustomAccountGroup(e.target.value as AccountGroup)}
                        className="bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] rounded-xl px-2 py-1.5 text-xs text-neutral-900 dark:text-neutral-100"
                      >
                        {GROUP_ORDER.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Target Account (type 2) or Instrument Type (type 3) */}
                {(type === 2 || type === 3) && (
                  <div className="block">
                    <label className="block">
                      <span className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1">
                        {lblCategory}
                      </span>

                      {type === 2 ? (
                        <select
                          required={!isCustomCategory}
                          value={categorySelectVal}
                          onChange={(e) => {
                            const v = e.target.value;
                            if (v === CUSTOM_VAL) {
                              setIsCustomCategory(true);
                              setCategory('');
                            } else {
                              setIsCustomCategory(false);
                              setCategory(v);
                            }
                          }}
                          className={INPUT_BASE_CLASS}
                        >
                          <option value="">— Pilih Akun Tujuan —</option>
                          {groupedAccounts.map((grp) => (
                            <optgroup key={grp.group} label={grp.label}>
                              {grp.items.map((item) => (
                                <option key={item} value={item}>
                                  {item}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                          <option value={CUSTOM_VAL}>+ Tambah akun tujuan baru…</option>
                        </select>
                      ) : (
                        <select
                          required={!isCustomCategory}
                          value={categorySelectVal}
                          onChange={(e) => {
                            const v = e.target.value;
                            setPriceManuallyEdited(false);
                            if (v === CUSTOM_VAL) {
                              setIsCustomCategory(true);
                              setCategory('');
                            } else {
                              setIsCustomCategory(false);
                              setCategory(v);
                              setSubcategory(/^valas$/i.test(v) ? 'USD' : '');
                              setIsCustomSubcategory(false);
                              if (!/^valas$/i.test(v)) {
                                setPrice('');
                              }
                            }
                          }}
                          className={INPUT_BASE_CLASS}
                        >
                          <option value="">— Pilih Jenis Instrumen —</option>
                          {INVEST_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                          <option value={CUSTOM_VAL}>+ Jenis instrumen lain…</option>
                        </select>
                      )}
                    </label>

                    {(isCustomCategory || categorySelectVal === CUSTOM_VAL) && (
                      <div className="mt-2 flex gap-1.5">
                        <input
                          type="text"
                          required
                          value={category}
                          placeholder={
                            type === 2 ? 'Nama akun tujuan baru' : 'Jenis instrumen'
                          }
                          onChange={(e) => setCategory(e.target.value)}
                          className="flex-1 min-w-0 bg-neutral-100/80 dark:bg-white/[0.05] border border-neutral-400 dark:border-white/25 rounded-xl px-3 py-1.5 text-xs text-neutral-950 dark:text-neutral-100 focus:outline-none"
                        />
                        {type === 2 && (
                          <select
                            aria-label="Jenis grup akun tujuan baru"
                            value={customTargetGroup}
                            onChange={(e) =>
                              setCustomTargetGroup(e.target.value as AccountGroup)
                            }
                            className="bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] rounded-xl px-2 py-1.5 text-xs text-neutral-900 dark:text-neutral-100"
                          >
                            {GROUP_ORDER.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Subcategory / Instrument Symbol Dropdown */}
                {type !== 2 && (
                  <div className="block">
                    <label className="block">
                      <span className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1">
                        {lblSubcategory}
                      </span>
                      <select
                        required={type === 3 && !isCustomSubcategory}
                        value={subcategorySelectVal}
                        onChange={(e) => {
                          const v = e.target.value;
                          setPriceManuallyEdited(false);
                          if (v === CUSTOM_VAL) {
                            setIsCustomSubcategory(true);
                            setSubcategory('');
                          } else {
                            setIsCustomSubcategory(false);
                            setSubcategory(v);
                          }
                        }}
                        className={INPUT_BASE_CLASS}
                      >
                        <option value="">
                          {type === 3 ? '— Pilih Kode / Aset —' : '— Opsional / Tidak ada —'}
                        </option>
                        {subcategoryOptions.map((sub) => {
                          const label = isValas
                            ? `${sub} (${getCurrencyInfo(sub).name})`
                            : sub;
                          return (
                            <option key={sub} value={sub}>
                              {label}
                            </option>
                          );
                        })}
                        <option value={CUSTOM_VAL}>
                          {type === 3
                            ? '+ Masukkan kode/aset lain…'
                            : '+ Tambah subkategori baru…'}
                        </option>
                      </select>
                    </label>
                    {(isCustomSubcategory || subcategorySelectVal === CUSTOM_VAL) && (
                      <input
                        type="text"
                        required={type === 3}
                        value={subcategory}
                        placeholder={
                          type === 3 ? 'mis. BBCA, USD, Antam' : 'Nama subkategori baru'
                        }
                        onChange={(e) => {
                          setPriceManuallyEdited(false);
                          setSubcategory(e.target.value);
                        }}
                        className="mt-2 w-full bg-neutral-100/80 dark:bg-white/[0.05] border border-neutral-400 dark:border-white/25 rounded-xl px-3 py-1.5 text-xs text-neutral-950 dark:text-neutral-100 focus:outline-none"
                      />
                    )}
                  </div>
                )}

                {type === 3 && (
                  <>
                    <div className="block">
                      <label className="block">
                        <span className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1">
                          {isValas && valasMeta
                            ? `Jumlah ${valasMeta.code} (${valasMeta.symbol.trim()})`
                            : isSaham
                              ? 'Jumlah Lembar (1 lot = 100 lbr)'
                              : 'Jumlah Unit'}
                        </span>
                        <FormattedNumberInput
                          allowDecimal
                          required
                          value={unit}
                          placeholder="0"
                          onValueChange={handleUnitChange}
                          inputClassName={`${INPUT_BASE_CLASS} font-mono-num tabular-nums`}
                        />
                      </label>
                      {isValas && valasMeta && parsedUnit > 0 && (
                        <span className="mt-1 block text-xs text-neutral-500 dark:text-neutral-400 font-mono-num tabular-nums">
                          Hasil konversi: {formatForeignCurrency(parsedUnit, valasMeta.code)}{' '}
                          {valasMeta.code}
                        </span>
                      )}
                      {isSaham && parsedUnit > 0 && (
                        <span className="mt-1 block text-xs text-neutral-500 dark:text-neutral-400">
                          Setara: {(parsedUnit / 100).toLocaleString('id-ID')} lot
                        </span>
                      )}
                    </div>

                    <div className="block">
                      <label className="block">
                        <span className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1">
                          {isValas && valasMeta
                            ? `Kurs ${action === -1 ? 'Beli' : 'Jual'} per 1 ${valasMeta.code} (Rp)`
                            : isSaham
                              ? 'Harga per Lembar (Rp)'
                              : 'Harga / Kurs per Unit (Rp)'}
                        </span>
                        <FormattedNumberInput
                          prefix="Rp"
                          allowDecimal
                          required
                          value={price}
                          placeholder="0"
                          onValueChange={(str) => handlePriceChange(str, true)}
                          inputClassName={`${INPUT_BASE_CLASS} font-mono-num tabular-nums`}
                        />
                      </label>
                    </div>

                    {isValas && valasMeta && (
                      <div className="sm:col-span-2 rounded-2xl worthful-tile-sky px-4 py-3 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-neutral-900 dark:text-white">
                            {activeLiveFx?.source === 'BNI e-Rate'
                              ? `Kurs BNI e-Rate (${valasMeta.code})`
                              : `Referensi Kurs ${valasMeta.code}`}
                          </span>
                          <span className="font-mono-num tabular-nums text-neutral-600 dark:text-neutral-300">
                            {activeLiveFx?.buy && activeLiveFx?.sell
                              ? `Jual ${formatRp(activeLiveFx.sell)} · Beli ${formatRp(activeLiveFx.buy)}`
                              : parsedPrice > 0
                                ? `${formatRp(parsedPrice)} / 1 ${valasMeta.code}`
                                : fetchingPrice
                                  ? 'Mengambil kurs BNI…'
                                  : 'Belum ada kurs'}
                          </span>
                        </div>
                        {parsedPrice > 0 && (parsedAmount > 0 || parsedUnit > 0) && (
                          <div className="text-xs font-mono-num tabular-nums font-bold text-sky-700 dark:text-sky-300">
                            {parsedAmount > 0 && parsedUnit > 0
                              ? `${action === -1 ? 'Jual' : 'Beli'}: ${formatRp(parsedAmount)} ⇄ ${formatForeignCurrency(parsedUnit, valasMeta.code)} ${valasMeta.code}`
                              : ''}
                          </div>
                        )}
                        {activeLiveFx?.rateUpdatedAt && (
                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            Update BNI: {activeLiveFx.rateUpdatedAt}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="sm:col-span-2 flex flex-wrap gap-2">
                      {isSaham ? (
                        <button
                          type="button"
                          onClick={handleFillLiveStockPrice}
                          disabled={fetchingPrice}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-neutral-100 dark:bg-white/[0.06] text-neutral-900 dark:text-white hover:bg-neutral-200 dark:hover:bg-white/[0.1] disabled:opacity-60 transition-colors"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${fetchingPrice ? 'animate-spin' : ''}`}
                          />
                          <span>
                            Ambil Harga Live IHSG (
                            {subcategory.trim().toUpperCase() || 'Emiten'})
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleFillBniRate}
                          disabled={fetchingPrice}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-neutral-100 dark:bg-white/[0.06] text-neutral-900 dark:text-white hover:bg-neutral-200 dark:hover:bg-white/[0.1] disabled:opacity-60 transition-colors"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${fetchingPrice ? 'animate-spin' : ''}`}
                          />
                          <span>
                            Perbarui Kurs BNI Live (
                            {subcategory.trim().toUpperCase() || 'Valas'})
                          </span>
                        </button>
                      )}
                    </div>
                  </>
                )}

                <label className="block sm:col-span-2">
                  <span className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1">
                    Catatan
                  </span>
                  <input
                    type="text"
                    value={note}
                    placeholder="Keterangan tambahan…"
                    onChange={(e) => setNote(e.target.value)}
                    className={INPUT_BASE_CLASS}
                  />
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-xs font-bold rounded-xl border border-black/[0.08] dark:border-white/[0.1] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors"
                >
                  Batal
                </button>
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.96 }}
                  transition={WORTHFUL_SPRING}
                  className="px-5 py-2.5 text-xs font-bold rounded-xl bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors"
                >
                  Simpan Transaksi
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
