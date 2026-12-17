import type {
  AccountFlow,
  AccountGroup,
  AccountTemplateItem,
  AppConfig,
  CardSurfacePattern,
  CompareMode,
  DaySummary,
  DeltaInfo,
  Holding,
  KursMap,
  LuxuryCardFinish,
  PeriodPreset,
  PeriodRange,
  PeriodStats,
  Transaction,
} from '../types/finance';
import {
  addDaysISO,
  addMonthsISO,
  formatCompactRp,
  formatDateLabel,
  formatRp,
  lastDayOfMonth,
  todayISO,
} from './format';

export const DEFAULT_KURS: KursMap = {
  USD: { b: 15850, j: 16050, ts: 'Catatan awal' },
  SGD: { b: 11820, j: 11980, ts: 'Catatan awal' },
  JPY: { b: 103.5, j: 106.2, ts: 'Catatan awal' },
  GBP: { b: 20150, j: 20450, ts: 'Catatan awal' },
  EUR: { b: 16780, j: 17050, ts: 'Catatan awal' },
};

export const DEFAULT_ACCOUNT_TEMPLATES: AccountTemplateItem[] = [
  { name: 'Bank 1 (BCA)', group: 'Bank' },
  { name: 'Bank 2 (Mandiri)', group: 'Bank' },
  { name: 'Bank 3 (BNI)', group: 'Bank' },
  { name: 'Seabank', group: 'Bank' },
  { name: 'GoPay', group: 'E-Wallet' },
  { name: 'OVO', group: 'E-Wallet' },
  { name: 'Dana', group: 'E-Wallet' },
  { name: 'ShopeePay', group: 'E-Wallet' },
  { name: 'Dompet Tunai', group: 'Tunai' },
  { name: 'BNI Valas', group: 'Investasi' },
  { name: 'Bibit', group: 'Investasi' },
  { name: 'RDN / Sekuritas', group: 'Investasi' },
];

export const DEFAULT_EXPENSE_CATEGORY_MAP: Record<string, string[]> = {
  'Makanan & Minuman': ['Makan Siang', 'Kopi & Jajan', 'Belanja Bulanan', 'GoFood / Pesan Antar'],
  Transportasi: ['Ojek Online', 'BBM & Tol', 'Parkir', 'Transportasi Umum'],
  'Tagihan & Utilitas': ['Listrik & Air', 'Internet & WiFi', 'Pulsa & Paket Data', 'Asuransi / BPJS'],
  'Tempat Tinggal': ['Sewa & IPL', 'Cicilan Rumah', 'Perawatan Rumah'],
  Belanja: ['Kebutuhan Harian', 'Pakaian', 'Elektronik', 'Marketplace'],
  Kesehatan: ['Obat & Klinik', 'Gym & Vitamin'],
  Hiburan: ['Streaming & Cloud', 'Tiket Bioskop', 'Hobi & Liburan'],
  'Keluarga & Sosial': ['Orang Tua / Keluarga', 'Hadiah & Donasi'],
  Lainnya: ['Biaya Admin Bank', 'Lain-lain'],
};

export const DEFAULT_INCOME_CATEGORY_MAP: Record<string, string[]> = {
  Gaji: ['Gaji Pokok', 'Tunjangan', 'Lembur'],
  Freelance: ['Proyek', 'Konsultasi', 'Desain / Jasa'],
  Bonus: ['THR', 'Insentif / Komisi'],
  Dividen: ['Bunga Tabungan', 'Dividen Saham', 'Imbal Hasil'],
  'Hadiah / Refund': ['Cashback', 'Refund', 'Pemberian'],
  Lainnya: ['Pemasukan Lain'],
};

export function resolvePresetRange(preset: PeriodPreset, allTransactions: Transaction[]): PeriodRange {
  const t = todayISO();
  const y = t.slice(0, 4);
  if (preset === 'mtd') return { from: `${t.slice(0, 8)}01`, to: t };
  if (preset === 'ytd') return { from: `${y}-01-01`, to: t };
  if (preset === 'm3') return { from: addDaysISO(addMonthsISO(t, -3), 1), to: t };
  if (preset === 'm6') return { from: addDaysISO(addMonthsISO(t, -6), 1), to: t };
  if (preset === 'h1') return { from: `${y}-01-01`, to: `${y}-06-30` };
  if (preset === 'h2') return { from: `${y}-07-01`, to: `${y}-12-31` };
  if (preset === 'pm') {
    const pm = addMonthsISO(`${t.slice(0, 8)}01`, -1);
    return { from: pm, to: lastDayOfMonth(pm.slice(0, 7)) };
  }
  if (preset === 'all') {
    const dates = allTransactions.map((r) => r.date).sort();
    return { from: dates[0] || `${y}-01-01`, to: dates[dates.length - 1] || t };
  }
  return { from: `${t.slice(0, 8)}01`, to: t };
}

export function computeCompareRange(period: PeriodRange, mode: CompareMode): PeriodRange | null {
  if (mode === 'none') return null;
  if (mode === 'yoy') {
    return {
      from: addMonthsISO(period.from, -12),
      to: addMonthsISO(period.to, -12),
    };
  }
  const spanDays =
    Math.round(
      (new Date(`${period.to}T00:00:00Z`).getTime() -
        new Date(`${period.from}T00:00:00Z`).getTime()) /
        864e5
    ) + 1;
  return {
    from: addDaysISO(period.from, -spanDays),
    to: addDaysISO(period.from, -1),
  };
}

export function isCashflowTx(tx: Transaction): boolean {
  return tx.type === 0 || tx.type === 1;
}

export function filterByPeriod(transactions: Transaction[], period: PeriodRange): Transaction[] {
  return transactions.filter((r) => r.date >= period.from && r.date <= period.to);
}

export function buildCalendarAndDays(
  cashflowInPeriod: Transaction[]
): { days: DaySummary[]; calendar: DaySummary[] } {
  const map: Record<string, DaySummary> = {};
  for (const r of cashflowInPeriod) {
    if (!map[r.date]) {
      map[r.date] = { d: r.date, i: 0, e: 0, n: 0, tx: [] };
    }
    const day = map[r.date];
    day.n += 1;
    day.tx.push(r);
    if (r.type === 1) day.i += r.amount;
    else day.e += r.amount;
  }

  const keys = Object.keys(map).sort();
  const days = keys.map((k) => map[k]);
  const calendar: DaySummary[] = [];

  if (keys.length > 0) {
    let cursor = new Date(`${keys[0]}T00:00:00Z`);
    const end = new Date(`${keys[keys.length - 1]}T00:00:00Z`);
    while (cursor <= end) {
      const k = cursor.toISOString().slice(0, 10);
      calendar.push(map[k] || { d: k, i: 0, e: 0, n: 0, tx: [] });
      cursor = new Date(cursor.getTime() + 864e5);
    }
  }

  return { days, calendar };
}

export function computeStats(cashflowRows: Transaction[]): PeriodStats {
  const s: PeriodStats = {
    i: 0,
    e: 0,
    ce: {},
    ci: {},
    ai: {},
    de: {},
    di: {},
    max: null,
  };

  for (const r of cashflowRows) {
    const cat = r.category || 'Tanpa kategori';
    if (r.type === 1) {
      s.i += r.amount;
      s.ci[cat] = (s.ci[cat] || 0) + r.amount;
      s.ai[r.account] = (s.ai[r.account] || 0) + r.amount;
      s.di[r.date] = (s.di[r.date] || 0) + r.amount;
    } else if (r.type === 0) {
      s.e += r.amount;
      s.ce[cat] = (s.ce[cat] || 0) + r.amount;
      s.de[r.date] = (s.de[r.date] || 0) + r.amount;
      if (!s.max || r.amount > s.max.amount) s.max = r;
    }
  }

  return s;
}

export function topEntry(map: Record<string, number>): [string, number] | null {
  const keys = Object.keys(map).sort((a, b) => map[b] - map[a]);
  return keys.length > 0 ? [keys[0], map[keys[0]]] : null;
}

export function computeDelta(
  current: number,
  previous: number | undefined,
  upIsGood: boolean
): DeltaInfo | null {
  if (!previous) return null;
  const pct = ((current - previous) / previous) * 100;
  const isGood = upIsGood ? pct >= 0 : pct <= 0;
  return {
    text: `${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct).toFixed(0)}%`,
    isGood,
    pct,
  };
}

export function generateInsights(
  s: PeriodStats,
  c: PeriodStats | null,
  calendarLength: number
): { income: string[]; expense: string[] } {
  const nd = calendarLength || 1;
  const I: string[] = [];
  const E: string[] = [];

  const chg = (a: number, b: number) =>
    b
      ? `${a >= b ? 'naik' : 'turun'} ${Math.abs(((a - b) / b) * 100).toFixed(0)}% dari ${formatRp(b)}`
      : 'belum ada data pembanding';

  if (!s.i && !s.e) {
    return {
      income: [],
      expense: ['Tidak ada transaksi pemasukan atau pengeluaran pada periode ini.'],
    };
  }

  I.push(`Total pemasukan ${formatRp(s.i)} (${c ? chg(s.i, c.i) : 'tanpa pembanding'}).`);
  const ti = topEntry(s.ci);
  if (ti && s.i > 0) {
    I.push(`Sumber terbesar: ${ti[0]}, menyumbang ${Math.round((ti[1] / s.i) * 100)}% dari pemasukan.`);
  }
  const ta = topEntry(s.ai);
  if (ta) {
    I.push(`Akun penerima terbesar: ${ta[0]} (${formatRp(ta[1])}).`);
  }
  const td = topEntry(s.di);
  if (td) {
    I.push(`Hari pemasukan tertinggi: ${formatDateLabel(td[0])} (${formatRp(td[1])}).`);
  }
  I.push(
    `Rata-rata ${formatRp(s.i / nd)} per hari; tercatat pemasukan di ${Object.keys(s.di).length} dari ${nd} hari.`
  );

  E.push(
    `Total pengeluaran ${formatRp(s.e)} (${c ? chg(s.e, c.e) : 'tanpa pembanding'}), rata-rata ${formatRp(s.e / nd)} per hari.`
  );
  const te = topEntry(s.ce);
  if (te && s.e > 0) {
    E.push(`Kategori terbesar: ${te[0]}, porsi ${Math.round((te[1] / s.e) * 100)}% dari pengeluaran.`);
  }
  if (c) {
    const df: Record<string, number> = {};
    Object.keys(s.ce).forEach((k) => {
      df[k] = s.ce[k] - (c.ce[k] || 0);
    });
    Object.keys(c.ce).forEach((k) => {
      if (!(k in df)) df[k] = -c.ce[k];
    });
    const ks = Object.keys(df).sort((a, b) => df[b] - df[a]);
    if (ks.length > 0) {
      if (df[ks[0]] > 0) {
        E.push(`Kenaikan terbesar: ${ks[0]} (+${formatCompactRp(df[ks[0]])}).`);
      }
      const last = ks[ks.length - 1];
      if (df[last] < 0) {
        E.push(`Penurunan terbesar: ${last} (${formatCompactRp(df[last])}).`);
      }
    }
  }
  if (s.max) {
    E.push(
      `Pengeluaran tunggal terbesar: ${formatRp(s.max.amount)} (${s.max.category || 'Tanpa kategori'}${s.max.note ? `, ${s.max.note}` : ''}) pada ${formatDateLabel(s.max.date)}.`
    );
  }
  const tdy = topEntry(s.de);
  if (tdy) {
    E.push(
      `Hari pengeluaran tertinggi: ${formatDateLabel(tdy[0])} (${formatRp(tdy[1])}); ${Math.max(0, nd - Object.keys(s.de).length)} hari tanpa pengeluaran.`
    );
  }
  if (s.i > 0) {
    E.push(
      `Selisih bersih ${formatRp(s.i - s.e)}, tingkat tabungan ${Math.round(((s.i - s.e) / s.i) * 100)}% dari pemasukan.`
    );
  }

  return { income: I, expense: E };
}

const INVEST_ACCOUNT_RE =
  /(bni\s*valas|valas|bibit|bareksa|stockbit|ajaib|pluang|indodax|tokocrypto|pegadaian|rdn|sekuritas|nanovest|treasury|pintu|reku|tanamduit|ipot|mirae|bions|most|trimegah|invest)/i;

const INVEST_CATEGORY_RE =
  /^(saham|reksa\s*dana|reksadana|emas|sbn|valas|crypto|kripto|obligasi|deposito|investasi|invest)$/i;

export function isInvestmentAccountName(name: string): boolean {
  return INVEST_ACCOUNT_RE.test(String(name || '').trim());
}

export function isInvestmentCategory(cat: string): boolean {
  return INVEST_CATEGORY_RE.test(String(cat || '').trim());
}

export function normalizeInvestmentTransaction(
  tx: Omit<Transaction, 'id'>
): Omit<Transaction, 'id'> {
  if (tx.type === 3) {
    const unit = tx.unit && tx.unit > 0 ? tx.unit : 1;
    const price = tx.price && tx.price > 0 ? tx.price : tx.amount;
    return {
      ...tx,
      subcategory: tx.subcategory || tx.note || tx.account || 'Aset',
      action: tx.action === -1 ? -1 : 1,
      unit,
      price,
    };
  }

  // Auto-route Expense or Income on dedicated investment accounts/categories straight to Investment Instruments
  if (
    (tx.type === 0 || tx.type === 1) &&
    (isInvestmentAccountName(tx.account) || isInvestmentCategory(tx.category))
  ) {
    const inferredType = isInvestmentCategory(tx.category)
      ? tx.category
      : /valas/i.test(tx.account)
        ? 'Valas'
        : 'Investasi';
    const inferredSymbol =
      tx.subcategory ||
      (/valas/i.test(inferredType) && /\b(USD|SGD|JPY|GBP|EUR|AUD)\b/i.test(`${tx.note} ${tx.category}`)
        ? (`${tx.note} ${tx.category}`.match(/\b(USD|SGD|JPY|GBP|EUR|AUD)\b/i)?.[1].toUpperCase() ?? tx.account)
        : tx.note || tx.category || tx.account);
    const unit = tx.unit && tx.unit > 0 ? tx.unit : 1;
    const price = tx.price && tx.price > 0 ? tx.price : tx.amount;

    return {
      ...tx,
      type: 3,
      category: inferredType,
      subcategory: inferredSymbol,
      action: tx.type === 1 ? -1 : 1,
      unit,
      price,
    };
  }

  return tx;
}

export function computeAccountFlows(
  allTransactions: Transaction[],
  period: PeriodRange,
  accountTemplates: AccountTemplateItem[] = []
): AccountFlow[] {
  const m: Record<
    string,
    {
      a: string;
      i: number;
      e: number;
      ti: number;
      to: number;
      v: number;
      txCount: number;
      expenseCount: number;
      incomeCount: number;
      transferCount: number;
      investCount: number;
    }
  > = {};

  const templateMap = new Map<string, AccountTemplateItem>();
  for (const tpl of accountTemplates) {
    templateMap.set(tpl.name.toLowerCase(), tpl);
  }

  const ensure = (acc: string) => {
    const key = acc || 'Lainnya';
    if (!m[key]) {
      m[key] = {
        a: key,
        i: 0,
        e: 0,
        ti: 0,
        to: 0,
        v: 0,
        txCount: 0,
        expenseCount: 0,
        incomeCount: 0,
        transferCount: 0,
        investCount: 0,
      };
    }
    return m[key];
  };

  // Ensure saved custom wallet cards & templates with opening balance appear immediately
  for (const tpl of accountTemplates) {
    if (tpl.customCard || (tpl.initialBalance && tpl.initialBalance > 0)) {
      ensure(tpl.name);
    }
  }

  for (const r of filterByPeriod(allTransactions, period)) {
    if (r.type === 1) {
      const x = ensure(r.account);
      x.i += r.amount;
      x.txCount += 1;
      x.incomeCount += 1;
    } else if (r.type === 0) {
      const x = ensure(r.account);
      x.e += r.amount;
      x.txCount += 1;
      x.expenseCount += 1;
    } else if (r.type === 2) {
      const src = ensure(r.account);
      src.to += r.amount;
      src.txCount += 1;
      src.transferCount += 1;

      const dst = ensure(r.category);
      dst.ti += r.amount;
      dst.txCount += 1;
      dst.transferCount += 1;
    } else if (r.type === 3) {
      const x = ensure(r.account);
      x.v += (r.action === -1 ? -1 : 1) * r.amount;
      x.txCount += 1;
      x.investCount += 1;
    }
  }

  return Object.values(m)
    .map((x) => {
      const tpl = templateMap.get(x.a.toLowerCase());
      const initialBalance = tpl?.initialBalance || 0;
      const isInv =
        tpl?.group === 'Investasi' ||
        isInvestmentAccountName(x.a) ||
        (x.investCount > 0 && x.expenseCount === 0 && x.incomeCount === 0);
      return {
        account: x.a,
        income: x.i,
        expense: x.e,
        transferIn: x.ti,
        transferOut: x.to,
        investNet: x.v,
        initialBalance,
        net: initialBalance + x.i - x.e + x.ti - x.to - x.v,
        weight: initialBalance + x.i + x.e + x.ti + x.to + Math.abs(x.v),
        txCount: x.txCount,
        expenseCount: x.expenseCount,
        incomeCount: x.incomeCount,
        transferCount: x.transferCount,
        investCount: x.investCount,
        isInvestment: isInv,
        cardFinish: tpl?.cardFinish,
        last4: tpl?.last4,
        templateGroup: tpl?.group,
        isCustomCard: tpl?.customCard,
      };
    })
    .sort((a, b) => b.txCount - a.txCount || b.weight - a.weight);
}

export function computeHoldings(allTransactions: Transaction[], config: AppConfig): Holding[] {
  const map: Record<
    string,
    { key: string; j: string; n: string; bu: number; ba: number; su: number }
  > = {};

  for (const r of allTransactions) {
    if (r.type !== 3) continue;
    const j = r.category || 'Lainnya';
    const n = r.subcategory || r.note || r.account || 'Tanpa nama';
    const k = `${j}|${n}`;
    if (!map[k]) map[k] = { key: k, j, n, bu: 0, ba: 0, su: 0 };
    const u = r.unit && r.unit > 0 ? r.unit : 1;
    if (r.action === -1) {
      map[k].su += u;
    } else {
      map[k].bu += u;
      map[k].ba += r.amount;
    }
  }

  return Object.values(map).map((x) => {
    const units = x.bu - x.su;
    const avgPrice = x.bu > 0 ? x.ba / x.bu : 0;
    const costBasis = units * avgPrice;
    const rawPrice =
      x.j === 'Valas' ? (config.kurs[x.n.toUpperCase()] || {}).j : config.prices[x.key];
    const currentPrice = rawPrice && rawPrice > 0 ? rawPrice : null;
    const currentValue = currentPrice !== null ? units * currentPrice : null;

    return {
      key: x.key,
      instrumentType: x.j,
      symbol: x.n,
      buyUnits: x.bu,
      buyAmount: x.ba,
      sellUnits: x.su,
      units,
      avgPrice,
      costBasis,
      currentPrice,
      currentValue,
    };
  });
}

export type BreakdownMode = 'cat' | 'sub' | 'acc';

export type AmountRangeFilter = 'all' | 'ge50k' | 'ge100k' | 'ge500k' | 'ge1m' | 'lt100k';

export interface ChartFilterState {
  account: string;         // '' = Semua Akun
  category: string;        // '' = Semua Kategori
  amountRange: AmountRangeFilter;
}

export function applyChartFilters(
  rows: Transaction[],
  filter: ChartFilterState
): Transaction[] {
  return rows.filter((r) => {
    if (filter.account && r.account !== filter.account) return false;
    if (filter.category && (r.category || 'Tanpa kategori') !== filter.category) return false;
    if (filter.amountRange === 'ge50k' && r.amount < 50_000) return false;
    if (filter.amountRange === 'ge100k' && r.amount < 100_000) return false;
    if (filter.amountRange === 'ge500k' && r.amount < 500_000) return false;
    if (filter.amountRange === 'ge1m' && r.amount < 1_000_000) return false;
    if (filter.amountRange === 'lt100k' && r.amount >= 100_000) return false;
    return true;
  });
}

export function groupBreakdown(
  rows: Transaction[],
  type: 0 | 1,
  mode: BreakdownMode
): Record<string, number> {
  const g: Record<string, number> = {};
  for (const r of rows) {
    if (r.type === type) {
      let key = 'Tanpa nama';
      if (mode === 'acc') key = r.account || 'Tanpa akun';
      else if (mode === 'sub') key = r.subcategory || r.category || 'Tanpa subkategori';
      else key = r.category || 'Tanpa kategori';
      g[key] = (g[key] || 0) + r.amount;
    }
  }
  return g;
}

export function getAllMonths(cashflowRows: Transaction[]): string[] {
  const s = new Set<string>();
  for (const r of cashflowRows) {
    s.add(r.date.slice(0, 7));
  }
  return Array.from(s).sort();
}

export function createSampleTransactions(): Transaction[] {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const maxDayThisMonth = now.getDate();

  const ym = (offset: number) => {
    const d = new Date(Date.UTC(y, m - 1 + offset, 1));
    return d.toISOString().slice(0, 7);
  };
  const m0 = ym(0);
  const m1 = ym(-1);
  const m2 = ym(-2);

  const dayStr = (monthStr: string, day: number, clampToday = false) => {
    const d = clampToday ? Math.min(day, maxDayThisMonth) : day;
    return `${monthStr}-${String(Math.max(1, d)).padStart(2, '0')}`;
  };

  return [
    // --- Bulan ke-1 (2 bulan lalu) ---
    { id: 'dum-01', date: dayStr(m2, 1), time: '08:55', account: 'Bank 1 (BCA)', category: 'Gaji', subcategory: 'Gaji Pokok', note: 'Gaji bulanan', amount: 12500000, type: 1 },
    { id: 'dum-02', date: dayStr(m2, 1), time: '09:30', account: 'Bank 1 (BCA)', category: 'Bank 2 (Mandiri)', subcategory: '', note: 'Sisihkan bayar tagihan & sewa', amount: 4200000, type: 2 },
    { id: 'dum-03', date: dayStr(m2, 1), time: '09:40', account: 'Bank 1 (BCA)', category: 'Seabank', subcategory: '', note: 'Dana kebutuhan harian', amount: 2200000, type: 2 },
    { id: 'dum-04', date: dayStr(m2, 2), time: '10:05', account: 'Bank 1 (BCA)', category: 'GoPay', subcategory: '', note: 'Top up ojek & makan', amount: 850000, type: 2 },
    { id: 'dum-05', date: dayStr(m2, 2), time: '10:15', account: 'Bank 2 (Mandiri)', category: 'Tempat Tinggal', subcategory: 'Sewa & IPL', note: 'Sewa tempat tinggal & IPL', amount: 3000000, type: 0 },
    { id: 'dum-06', date: dayStr(m2, 4), time: '12:25', account: 'Seabank', category: 'Makanan & Minuman', subcategory: 'Makan Siang', note: 'Makan siang kantor', amount: 420000, type: 0 },
    { id: 'dum-07', date: dayStr(m2, 6), time: '18:20', account: 'GoPay', category: 'Transportasi', subcategory: 'Ojek Online', note: 'Komuter mingguan', amount: 245000, type: 0 },
    { id: 'dum-08', date: dayStr(m2, 9), time: '13:10', account: 'GoPay', category: 'Makanan & Minuman', subcategory: 'GoFood / Pesan Antar', note: 'Pesan makan siang & kopi', amount: 215000, type: 0 },
    { id: 'dum-09', date: dayStr(m2, 12), time: '14:15', account: 'Bank 1 (BCA)', category: 'Bibit', subcategory: '', note: 'Top up reksa dana rutin', amount: 2000000, type: 2 },
    { id: 'dum-10', date: dayStr(m2, 12), time: '14:20', account: 'Bibit', category: 'Reksa dana', subcategory: 'RDPU Sucorinvest', note: 'Nabung rutin reksa dana pasar uang', amount: 2000000, type: 3, action: 1, unit: 1000, price: 2000 },
    { id: 'dum-11', date: dayStr(m2, 15), time: '16:40', account: 'Bank 3 (BNI)', category: 'Freelance', subcategory: 'Proyek', note: 'Jasa konsultasi akhir pekan', amount: 1850000, type: 1 },
    { id: 'dum-12', date: dayStr(m2, 18), time: '19:00', account: 'Bank 2 (Mandiri)', category: 'Tagihan & Utilitas', subcategory: 'Listrik & Air', note: 'Tagihan PLN & PDAM', amount: 465000, type: 0 },
    { id: 'dum-13', date: dayStr(m2, 20), time: '19:15', account: 'Bank 2 (Mandiri)', category: 'Tagihan & Utilitas', subcategory: 'Internet & WiFi', note: 'Tagihan WiFi rumah', amount: 365000, type: 0 },
    { id: 'dum-14', date: dayStr(m2, 23), time: '15:30', account: 'Seabank', category: 'Makanan & Minuman', subcategory: 'Belanja Bulanan', note: 'Belanja dapur & kebutuhan rumah', amount: 1120000, type: 0 },
    { id: 'dum-15', date: dayStr(m2, 26), time: '11:10', account: 'Bank 1 (BCA)', category: 'Dompet Tunai', subcategory: '', note: 'Tarik tunai ATM', amount: 500000, type: 2 },
    { id: 'dum-16', date: dayStr(m2, 27), time: '17:45', account: 'Dompet Tunai', category: 'Makanan & Minuman', subcategory: 'Kopi & Jajan', note: 'Jajan pasar & laundry', amount: 240000, type: 0 },

    // --- Bulan ke-2 (1 bulan lalu) ---
    { id: 'dum-17', date: dayStr(m1, 1), time: '09:00', account: 'Bank 1 (BCA)', category: 'Gaji', subcategory: 'Gaji Pokok', note: 'Gaji bulanan', amount: 12500000, type: 1 },
    { id: 'dum-18', date: dayStr(m1, 1), time: '09:20', account: 'Bank 1 (BCA)', category: 'Bank 2 (Mandiri)', subcategory: '', note: 'Alokasi sewa & tagihan', amount: 4200000, type: 2 },
    { id: 'dum-19', date: dayStr(m1, 1), time: '09:30', account: 'Bank 1 (BCA)', category: 'Seabank', subcategory: '', note: 'Dana belanja bulanan', amount: 2000000, type: 2 },
    { id: 'dum-20', date: dayStr(m1, 2), time: '10:00', account: 'Bank 2 (Mandiri)', category: 'Tempat Tinggal', subcategory: 'Sewa & IPL', note: 'Sewa tempat tinggal & IPL', amount: 3000000, type: 0 },
    { id: 'dum-21', date: dayStr(m1, 3), time: '12:15', account: 'Bank 1 (BCA)', category: 'GoPay', subcategory: '', note: 'Top up saldo GoPay', amount: 900000, type: 2 },
    { id: 'dum-22', date: dayStr(m1, 3), time: '12:20', account: 'Bank 1 (BCA)', category: 'OVO', subcategory: '', note: 'Top up OVO parkir & retail', amount: 400000, type: 2 },
    { id: 'dum-23', date: dayStr(m1, 5), time: '13:05', account: 'GoPay', category: 'Makanan & Minuman', subcategory: 'Kopi & Jajan', note: 'Kopi & makan siang', amount: 340000, type: 0 },
    { id: 'dum-24', date: dayStr(m1, 7), time: '14:00', account: 'Bank 3 (BNI)', category: 'Freelance', subcategory: 'Konsultasi', note: 'Proyek UI/UX paruh waktu', amount: 2400000, type: 1 },
    { id: 'dum-25', date: dayStr(m1, 9), time: '18:10', account: 'OVO', category: 'Transportasi', subcategory: 'Parkir', note: 'Parkir & tol harian', amount: 185000, type: 0 },
    { id: 'dum-26', date: dayStr(m1, 10), time: '10:30', account: 'Bank 1 (BCA)', category: 'BNI Valas', subcategory: '', note: 'Pindah dana tabungan USD', amount: 1605000, type: 2 },
    { id: 'dum-27', date: dayStr(m1, 10), time: '10:35', account: 'BNI Valas', category: 'Valas', subcategory: 'USD', note: 'Beli tabungan Dolar AS', amount: 1605000, type: 3, action: 1, unit: 100, price: 16050 },
    { id: 'dum-28', date: dayStr(m1, 14), time: '11:00', account: 'Bank 1 (BCA)', category: 'RDN / Sekuritas', subcategory: '', note: 'Setor RDN saham IDX', amount: 2200000, type: 2 },
    { id: 'dum-29', date: dayStr(m1, 14), time: '11:15', account: 'RDN / Sekuritas', category: 'Saham', subcategory: 'BBCA', note: 'Beli BBCA 2 lot', amount: 1160000, type: 3, action: 1, unit: 200, price: 5800 },
    { id: 'dum-30', date: dayStr(m1, 14), time: '11:20', account: 'RDN / Sekuritas', category: 'Saham', subcategory: 'BBRI', note: 'Beli BBRI 3 lot', amount: 930000, type: 3, action: 1, unit: 300, price: 3100 },
    { id: 'dum-31', date: dayStr(m1, 17), time: '16:30', account: 'Bank 3 (BNI)', category: 'Kesehatan', subcategory: 'Gym & Vitamin', note: 'Iuran olahraga & suplemen', amount: 450000, type: 0 },
    { id: 'dum-32', date: dayStr(m1, 19), time: '20:00', account: 'Bank 2 (Mandiri)', category: 'Tagihan & Utilitas', subcategory: 'Listrik & Air', note: 'PLN + PDAM', amount: 495000, type: 0 },
    { id: 'dum-33', date: dayStr(m1, 21), time: '20:10', account: 'Bank 2 (Mandiri)', category: 'Tagihan & Utilitas', subcategory: 'Internet & WiFi', note: 'Internet bulanan', amount: 365000, type: 0 },
    { id: 'dum-34', date: dayStr(m1, 24), time: '14:40', account: 'Seabank', category: 'Makanan & Minuman', subcategory: 'Belanja Bulanan', note: 'Belanja supermarket', amount: 1190000, type: 0 },
    { id: 'dum-35', date: dayStr(m1, 28), time: '09:00', account: 'Seabank', category: 'Dividen', subcategory: 'Bunga Tabungan', note: 'Bunga tabungan bulanan', amount: 95000, type: 1 },

    // --- Bulan berjalan (clamped agar tanggal tidak melewati hari ini) ---
    { id: 'dum-36', date: dayStr(m0, 1, true), time: '08:50', account: 'Bank 1 (BCA)', category: 'Gaji', subcategory: 'Gaji Pokok', note: 'Gaji bulanan', amount: 13000000, type: 1 },
    { id: 'dum-37', date: dayStr(m0, 1, true), time: '09:20', account: 'Bank 1 (BCA)', category: 'Bank 2 (Mandiri)', subcategory: '', note: 'Alokasi sewa & utilitas', amount: 4200000, type: 2 },
    { id: 'dum-38', date: dayStr(m0, 1, true), time: '09:25', account: 'Bank 1 (BCA)', category: 'Seabank', subcategory: '', note: 'Dana kebutuhan bulanan', amount: 2200000, type: 2 },
    { id: 'dum-39', date: dayStr(m0, 2, true), time: '10:05', account: 'Bank 2 (Mandiri)', category: 'Tempat Tinggal', subcategory: 'Sewa & IPL', note: 'Sewa tempat tinggal & IPL', amount: 3000000, type: 0 },
    { id: 'dum-40', date: dayStr(m0, 3, true), time: '11:10', account: 'Bank 1 (BCA)', category: 'GoPay', subcategory: '', note: 'Top up transportasi & makan', amount: 850000, type: 2 },
    { id: 'dum-41', date: dayStr(m0, 3, true), time: '11:15', account: 'Bank 1 (BCA)', category: 'Dana', subcategory: '', note: 'Top up pulsa & paket data', amount: 250000, type: 2 },
    { id: 'dum-42', date: dayStr(m0, 5, true), time: '12:30', account: 'GoPay', category: 'Transportasi', subcategory: 'Ojek Online', note: 'Transportasi harian', amount: 230000, type: 0 },
    { id: 'dum-43', date: dayStr(m0, 7, true), time: '13:00', account: 'Dana', category: 'Tagihan & Utilitas', subcategory: 'Pulsa & Paket Data', note: 'Paket data internet HP', amount: 125000, type: 0 },
    { id: 'dum-44', date: dayStr(m0, 9, true), time: '12:20', account: 'GoPay', category: 'Makanan & Minuman', subcategory: 'GoFood / Pesan Antar', note: 'Makan siang tim', amount: 265000, type: 0 },
    { id: 'dum-45', date: dayStr(m0, 11, true), time: '15:00', account: 'Bank 1 (BCA)', category: 'Bibit', subcategory: '', note: 'DCA reksa dana bulanan', amount: 1500000, type: 2 },
    { id: 'dum-46', date: dayStr(m0, 11, true), time: '15:05', account: 'Bibit', category: 'Reksa dana', subcategory: 'RDPU Sucorinvest', note: 'Tambah unit RDPU', amount: 1500000, type: 3, action: 1, unit: 745, price: 2013 },
    { id: 'dum-47', date: dayStr(m0, 13, true), time: '19:45', account: 'Seabank', category: 'Hiburan', subcategory: 'Tiket Bioskop', note: 'Nonton akhir pekan', amount: 150000, type: 0 },
    { id: 'dum-48', date: dayStr(m0, 15, true), time: '14:15', account: 'Seabank', category: 'Makanan & Minuman', subcategory: 'Belanja Bulanan', note: 'Belanja kebutuhan bulanan', amount: 980000, type: 0 },
    { id: 'dum-49', date: dayStr(m0, 16, true), time: '18:30', account: 'Bank 3 (BNI)', category: 'Keluarga & Sosial', subcategory: 'Orang Tua / Keluarga', note: 'Kiriman rutin keluarga', amount: 1000000, type: 0 },
    { id: 'dum-50', date: dayStr(m0, 18, true), time: '20:15', account: 'Bank 2 (Mandiri)', category: 'Tagihan & Utilitas', subcategory: 'Listrik & Air', note: 'Token listrik & air', amount: 455000, type: 0 },
    { id: 'dum-51', date: dayStr(m0, 20, true), time: '20:30', account: 'Bank 1 (BCA)', category: 'Hiburan', subcategory: 'Streaming & Cloud', note: 'Langganan musik & cloud', amount: 179000, type: 0 },
    { id: 'dum-52', date: dayStr(m0, 22, true), time: '10:00', account: 'Seabank', category: 'Dividen', subcategory: 'Bunga Tabungan', note: 'Bunga tabungan bulanan', amount: 105000, type: 1 },
  ];
}

export interface NetWorthPoint {
  month: string;
  label: string;
  cash: number;
  invest: number;
  total: number;
}

export interface NetWorthSummary {
  totalNetWorth: number;
  cashBalance: number;
  investMarketValue: number;
  investCostBasis: number;
  monthDelta: number;
  monthDeltaPct: number | null;
  points: NetWorthPoint[];
}

const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function computeNetWorthSeries(
  allTransactions: Transaction[],
  config: AppConfig
): NetWorthSummary {
  const holdings = computeHoldings(allTransactions, config);
  const investMarketValue = holdings.reduce(
    (sum, h) => sum + (h.currentValue !== null ? h.currentValue : h.costBasis),
    0
  );
  const investCostBasis = holdings.reduce((sum, h) => sum + h.costBasis, 0);

  const initialWalletCash = (config.accountTemplates || []).reduce((sum, tpl) => {
    const val = tpl.initialBalance || 0;
    if (val <= 0) return sum;
    return sum + val;
  }, 0);

  const sorted = [...allTransactions].sort((a, b) =>
    `${a.date}${a.time}` < `${b.date}${b.time}` ? -1 : 1
  );

  if (sorted.length === 0) {
    if (initialWalletCash > 0) {
      const ym = todayISO().slice(0, 7);
      const mIdx = Math.max(0, Math.min(11, parseInt(ym.slice(5, 7), 10) - 1));
      const pt: NetWorthPoint = {
        month: ym,
        label: `${MONTH_SHORT_ID[mIdx]} '${ym.slice(2, 4)}`,
        cash: initialWalletCash,
        invest: 0,
        total: initialWalletCash,
      };
      return {
        totalNetWorth: initialWalletCash,
        cashBalance: initialWalletCash,
        investMarketValue: 0,
        investCostBasis: 0,
        monthDelta: initialWalletCash,
        monthDeltaPct: null,
        points: [pt],
      };
    }

    return {
      totalNetWorth: 0,
      cashBalance: 0,
      investMarketValue: 0,
      investCostBasis: 0,
      monthDelta: 0,
      monthDeltaPct: null,
      points: [],
    };
  }

  const monthMap = new Map<string, { cash: number; invest: number }>();
  let runningCash = initialWalletCash;
  let runningInvestCost = 0;

  for (const tx of sorted) {
    const ym = tx.date.slice(0, 7);
    if (tx.type === 1) {
      runningCash += tx.amount;
    } else if (tx.type === 0) {
      runningCash -= tx.amount;
    } else if (tx.type === 3) {
      const signed = (tx.action === -1 ? -1 : 1) * tx.amount;
      runningCash -= signed;
      runningInvestCost = Math.max(0, runningInvestCost + signed);
    }
    monthMap.set(ym, { cash: runningCash, invest: runningInvestCost });
  }

  const months = Array.from(monthMap.keys()).sort();
  const points: NetWorthPoint[] = months.map((ym, idx) => {
    const snap = monthMap.get(ym)!;
    const isLatest = idx === months.length - 1;
    const investVal = isLatest ? investMarketValue : snap.invest;
    const mIdx = Math.max(0, Math.min(11, parseInt(ym.slice(5, 7), 10) - 1));
    return {
      month: ym,
      label: `${MONTH_SHORT_ID[mIdx]} '${ym.slice(2, 4)}`,
      cash: snap.cash,
      invest: investVal,
      total: snap.cash + investVal,
    };
  });

  const latest = points[points.length - 1];
  const prev = points.length >= 2 ? points[points.length - 2] : null;
  const monthDelta = prev ? latest.total - prev.total : latest.total;
  const monthDeltaPct =
    prev && Math.abs(prev.total) > 0 ? (monthDelta / Math.abs(prev.total)) * 100 : null;

  return {
    totalNetWorth: latest.total,
    cashBalance: runningCash,
    investMarketValue,
    investCostBasis,
    monthDelta,
    monthDeltaPct,
    points,
  };
}

export interface HeatmapDayCell {
  date: string;
  amount: number;
  txCount: number;
  level: 0 | 1 | 2 | 3 | 4;
  inRange: boolean;
}

export interface HeatmapWeekColumn {
  weekIndex: number;
  monthLabel: string;
  days: HeatmapDayCell[];
}

export interface SpendingHeatmapData {
  weeks: HeatmapWeekColumn[];
  totalSpent: number;
  activeDays: number;
  maxDayAmount: number;
  maxDayDate: string;
}

export function computeSpendingHeatmap(
  cashflowRows: Transaction[],
  endDateISO?: string,
  weeksCount = 18
): SpendingHeatmapData {
  const dailyMap = new Map<string, { amount: number; count: number }>();
  for (const tx of cashflowRows) {
    if (tx.type !== 0) continue;
    const cur = dailyMap.get(tx.date) || { amount: 0, count: 0 };
    cur.amount += tx.amount;
    cur.count += 1;
    dailyMap.set(tx.date, cur);
  }

  const endStr =
    endDateISO ||
    Array.from(dailyMap.keys()).sort().pop() ||
    todayISO();
  const endDate = new Date(`${endStr}T00:00:00Z`);
  // Align end week to Sunday (Mon=0 ... Sun=6)
  const endDow = (endDate.getUTCDay() + 6) % 7;
  const gridEnd = new Date(endDate.getTime() + (6 - endDow) * 864e5);
  const totalDays = weeksCount * 7;
  const gridStart = new Date(gridEnd.getTime() - (totalDays - 1) * 864e5);

  const nonZeroValues: number[] = [];
  let totalSpent = 0;
  let maxDayAmount = 0;
  let maxDayDate = '';

  const rawCells: { date: string; amount: number; count: number; inRange: boolean }[] = [];
  for (let i = 0; i < totalDays; i++) {
    const cur = new Date(gridStart.getTime() + i * 864e5);
    const iso = cur.toISOString().slice(0, 10);
    const inRange = cur <= endDate;
    const entry = dailyMap.get(iso);
    const amount = entry?.amount || 0;
    const count = entry?.count || 0;
    if (inRange && amount > 0) {
      nonZeroValues.push(amount);
      totalSpent += amount;
      if (amount > maxDayAmount) {
        maxDayAmount = amount;
        maxDayDate = iso;
      }
    }
    rawCells.push({ date: iso, amount, count, inRange });
  }

  const sortedVals = [...nonZeroValues].sort((a, b) => a - b);
  const q1 = sortedVals[Math.floor(sortedVals.length * 0.25)] || 0;
  const q2 = sortedVals[Math.floor(sortedVals.length * 0.5)] || 0;
  const q3 = sortedVals[Math.floor(sortedVals.length * 0.75)] || 0;

  const getLevel = (amount: number): 0 | 1 | 2 | 3 | 4 => {
    if (amount <= 0) return 0;
    if (amount <= q1) return 1;
    if (amount <= q2) return 2;
    if (amount <= q3) return 3;
    return 4;
  };

  const weeks: HeatmapWeekColumn[] = [];
  let lastMonthLabeled = '';
  for (let w = 0; w < weeksCount; w++) {
    const slice = rawCells.slice(w * 7, w * 7 + 7);
    const firstValid = slice.find((c) => c.date);
    const ym = firstValid ? firstValid.date.slice(0, 7) : '';
    let monthLabel = '';
    if (ym && ym !== lastMonthLabeled) {
      const mIdx = Math.max(0, Math.min(11, parseInt(ym.slice(5, 7), 10) - 1));
      monthLabel = MONTH_SHORT_ID[mIdx];
      lastMonthLabeled = ym;
    }

    weeks.push({
      weekIndex: w,
      monthLabel,
      days: slice.map((c) => ({
        date: c.date,
        amount: c.amount,
        txCount: c.count,
        level: getLevel(c.amount),
        inRange: c.inRange,
      })),
    });
  }

  return {
    weeks,
    totalSpent,
    activeDays: nonZeroValues.length,
    maxDayAmount,
    maxDayDate,
  };
}

export interface BankCardVisualTheme {
  gradient: string;
  brandLabel: string;
  groupLabel: string;
  maskedDigits: string;
  chipTone: 'gold' | 'silver';
  accentLine: string;
  tierLabel: string;
  pattern: CardSurfacePattern;
  isLight?: boolean;
}

export interface LuxuryFinishPreset {
  id: LuxuryCardFinish;
  name: string;
  subtitle: string;
  gradient: string;
  swatch: string;
  chipTone: 'gold' | 'silver';
  accentLine: string;
  tierLabel: string;
  pattern: CardSurfacePattern;
  isLight?: boolean;
}

export const LUXURY_CARD_FINISHES: LuxuryFinishPreset[] = [
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    subtitle: 'Matte black metal & emas',
    gradient: 'from-[#17171B] via-[#0C0C0F] to-[#1D1912]',
    swatch: 'linear-gradient(135deg, #1E1D22 0%, #09090B 60%, #B8934A 100%)',
    chipTone: 'gold',
    accentLine: 'border-amber-200/25',
    tierLabel: 'PRIVATE RESERVE',
    pattern: 'arcs',
  },
  {
    id: 'pearl-platinum',
    name: 'Pearl Platinum',
    subtitle: 'Titanium perak terang minimalis',
    gradient: 'from-[#F6F7FA] via-[#E5E8EF] to-[#D4D9E3]',
    swatch: 'linear-gradient(135deg, #FFFFFF 0%, #E4E8F0 55%, #C1C9D6 100%)',
    chipTone: 'silver',
    accentLine: 'border-black/[0.09]',
    tierLabel: 'PLATINUM LIGHT',
    pattern: 'prism',
    isLight: true,
  },
  {
    id: 'emerald-vault',
    name: 'Emerald Vault',
    subtitle: 'Hijau zamrud private banking',
    gradient: 'from-[#06382C] via-[#0A4D3C] to-[#041E17]',
    swatch: 'linear-gradient(135deg, #0D5C48 0%, #052B21 70%, #C6A45C 100%)',
    chipTone: 'gold',
    accentLine: 'border-emerald-200/25',
    tierLabel: 'WEALTH EDITION',
    pattern: 'rings',
  },
  {
    id: 'midnight-sapphire',
    name: 'Midnight Sapphire',
    subtitle: 'Biru safir satin mewah',
    gradient: 'from-[#0B1F44] via-[#123269] to-[#061126]',
    swatch: 'linear-gradient(135deg, #183E80 0%, #091836 72%, #A6C1EE 100%)',
    chipTone: 'silver',
    accentLine: 'border-sky-200/25',
    tierLabel: 'SIGNATURE',
    pattern: 'waves',
  },
  {
    id: 'champagne-bronze',
    name: 'Champagne Bronze',
    subtitle: 'Perunggu hangat & sampanye',
    gradient: 'from-[#3B2C1E] via-[#543E28] to-[#21170E]',
    swatch: 'linear-gradient(135deg, #6B4F33 0%, #2E2115 70%, #E7CBA0 100%)',
    chipTone: 'gold',
    accentLine: 'border-amber-100/30',
    tierLabel: 'PRESTIGE',
    pattern: 'linen',
  },
  {
    id: 'rose-quartz',
    name: 'Rose Quartz',
    subtitle: 'Satin rose gold lembut',
    gradient: 'from-[#7A444F] via-[#9E5F68] to-[#522B35]',
    swatch: 'linear-gradient(135deg, #C78C92 0%, #8E505B 62%, #F2D1C9 100%)',
    chipTone: 'gold',
    accentLine: 'border-rose-100/30',
    tierLabel: 'ATELIER ROSE',
    pattern: 'waves',
  },
  {
    id: 'burgundy-velvet',
    name: 'Burgundy Velvet',
    subtitle: 'Merlot gelap & rose gold',
    gradient: 'from-[#3A0E1E] via-[#56162C] to-[#1E060E]',
    swatch: 'linear-gradient(135deg, #691A35 0%, #290914 70%, #E8B4A0 100%)',
    chipTone: 'gold',
    accentLine: 'border-rose-200/25',
    tierLabel: 'PREMIER',
    pattern: 'arcs',
  },
  {
    id: 'royal-amethyst',
    name: 'Royal Amethyst',
    subtitle: 'Ungu imperial beludru',
    gradient: 'from-[#281548] via-[#412170] to-[#170B2B]',
    swatch: 'linear-gradient(135deg, #5A2E9C 0%, #241242 68%, #D4B8FF 100%)',
    chipTone: 'silver',
    accentLine: 'border-violet-200/25',
    tierLabel: 'IMPERIAL',
    pattern: 'rings',
  },
  {
    id: 'sunset-copper',
    name: 'Sunset Copper',
    subtitle: 'Tembaga hangat brushed metal',
    gradient: 'from-[#6B2F14] via-[#9A481F] to-[#3D1809]',
    swatch: 'linear-gradient(135deg, #BD5A2A 0%, #5B240E 68%, #F4C496 100%)',
    chipTone: 'gold',
    accentLine: 'border-orange-200/30',
    tierLabel: 'COPPER CRAFT',
    pattern: 'mesh',
  },
  {
    id: 'jade-mist',
    name: 'Jade Mist',
    subtitle: 'Giok teal satin modern',
    gradient: 'from-[#0E4A4B] via-[#156969] to-[#082E30]',
    swatch: 'linear-gradient(135deg, #1E8280 0%, #0C3F40 68%, #9BE8DF 100%)',
    chipTone: 'silver',
    accentLine: 'border-teal-200/25',
    tierLabel: 'JADE SELECT',
    pattern: 'waves',
  },
  {
    id: 'arctic-cobalt',
    name: 'Arctic Cobalt',
    subtitle: 'Biru kobalt elektrik satin',
    gradient: 'from-[#10388C] via-[#1B53C2] to-[#091E54]',
    swatch: 'linear-gradient(135deg, #2563EB 0%, #0F2B70 68%, #93C5FD 100%)',
    chipTone: 'silver',
    accentLine: 'border-blue-200/30',
    tierLabel: 'INFINITE',
    pattern: 'prism',
  },
  {
    id: 'titanium-slate',
    name: 'Titanium Slate',
    subtitle: 'Brushed dark titanium',
    gradient: 'from-[#2A2D35] via-[#3A3F4B] to-[#1A1C22]',
    swatch: 'linear-gradient(135deg, #4B5260 0%, #20232B 70%, #D8DEE9 100%)',
    chipTone: 'silver',
    accentLine: 'border-white/25',
    tierLabel: 'TITANIUM',
    pattern: 'linen',
  },
];

function deterministicLast4(name: string): string {
  let hash = 1337;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % 10000;
  }
  return String(Math.abs(hash)).padStart(4, '0');
}

function groupToDisplayLabel(group?: AccountGroup, isInvestment = false): string {
  if (group === 'Bank') return 'Rekening Bank';
  if (group === 'E-Wallet') return 'E-Wallet';
  if (group === 'Tunai') return 'Kas Tunai';
  if (group === 'Investasi') return 'Investasi & Valas';
  if (group === 'Lainnya') return 'Dompet Khusus';
  return isInvestment ? 'Investasi' : 'Akun Keuangan';
}

export function getBankCardVisualTheme(
  accountName: string,
  isInvestment = false,
  customFinish?: LuxuryCardFinish,
  customLast4?: string,
  templateGroup?: AccountGroup
): BankCardVisualTheme {
  const n = accountName.toLowerCase();
  const maskedDigits =
    customLast4 && /^\d{4}$/.test(customLast4)
      ? customLast4
      : deterministicLast4(accountName);

  const inferBrandLabel = () => {
    if (/bca/i.test(n)) return 'BCA';
    if (/mandiri/i.test(n)) return 'MANDIRI';
    if (/bni\s*valas/i.test(n)) return 'BNI VALAS';
    if (/bni/i.test(n)) return 'BNI';
    if (/bri/i.test(n)) return 'BRI';
    if (/bsi/i.test(n)) return 'BSI';
    if (/cimb/i.test(n)) return 'CIMB NIAGA';
    if (/seabank/i.test(n)) return 'SEABANK';
    if (/jago/i.test(n)) return 'BANK JAGO';
    if (/blu/i.test(n)) return 'BLU BCA';
    if (/gopay/i.test(n)) return 'GOPAY';
    if (/ovo/i.test(n)) return 'OVO';
    if (/dana/i.test(n)) return 'DANA';
    if (/shopee/i.test(n)) return 'SHOPEEPAY';
    if (/bibit/i.test(n)) return 'BIBIT';
    if (/rdn|sekuritas|stockbit|ajaib|ipot|mirae/i.test(n)) return 'RDN';
    if (/tunai|cash|dompet/i.test(n)) return 'TUNAI';
    return (accountName.trim().slice(0, 12) || 'DOMPET').toUpperCase();
  };

  if (customFinish && customFinish !== 'auto') {
    const preset = LUXURY_CARD_FINISHES.find((f) => f.id === customFinish);
    if (preset) {
      return {
        gradient: preset.gradient,
        brandLabel: inferBrandLabel(),
        groupLabel: groupToDisplayLabel(templateGroup, isInvestment),
        maskedDigits,
        chipTone: preset.chipTone,
        accentLine: preset.accentLine,
        tierLabel: preset.tierLabel,
        pattern: preset.pattern,
        isLight: preset.isLight,
      };
    }
  }

  if (/bca/i.test(n)) {
    return {
      gradient: 'from-[#0D3B7A] via-[#1354B2] to-[#072047]',
      brandLabel: 'BCA',
      groupLabel: templateGroup ? groupToDisplayLabel(templateGroup) : 'Rekening Bank',
      maskedDigits,
      chipTone: 'gold',
      accentLine: 'border-sky-200/25',
      tierLabel: 'PRIORITAS',
      pattern: 'waves',
    };
  }
  if (/mandiri/i.test(n)) {
    return {
      gradient: 'from-[#091E3A] via-[#123866] to-[#1A477C]',
      brandLabel: 'MANDIRI',
      groupLabel: templateGroup ? groupToDisplayLabel(templateGroup) : 'Rekening Bank',
      maskedDigits,
      chipTone: 'gold',
      accentLine: 'border-amber-200/25',
      tierLabel: 'SIGNATURE',
      pattern: 'arcs',
    };
  }
  if (/bni\s*valas/i.test(n)) {
    return {
      gradient: 'from-[#0B3536] via-[#115052] to-[#071D1E]',
      brandLabel: 'BNI VALAS',
      groupLabel: 'Investasi & Valas',
      maskedDigits,
      chipTone: 'gold',
      accentLine: 'border-amber-200/25',
      tierLabel: 'GLOBAL FX',
      pattern: 'mesh',
    };
  }
  if (/bni/i.test(n)) {
    return {
      gradient: 'from-[#0B4B59] via-[#116A7D] to-[#072F38]',
      brandLabel: 'BNI',
      groupLabel: templateGroup ? groupToDisplayLabel(templateGroup) : 'Rekening Bank',
      maskedDigits,
      chipTone: 'gold',
      accentLine: 'border-teal-200/25',
      tierLabel: 'EMERALD',
      pattern: 'rings',
    };
  }
  if (/bri/i.test(n)) {
    return {
      gradient: 'from-[#0A3264] via-[#124B91] to-[#072245]',
      brandLabel: 'BRI',
      groupLabel: templateGroup ? groupToDisplayLabel(templateGroup) : 'Rekening Bank',
      maskedDigits,
      chipTone: 'gold',
      accentLine: 'border-blue-200/25',
      tierLabel: 'PRIVATE',
      pattern: 'prism',
    };
  }
  if (/seabank/i.test(n)) {
    return {
      gradient: 'from-[#B84306] via-[#D96B08] to-[#7D2206]',
      brandLabel: 'SEABANK',
      groupLabel: 'Bank Digital',
      maskedDigits,
      chipTone: 'silver',
      accentLine: 'border-amber-100/25',
      tierLabel: 'DIGITAL',
      pattern: 'mesh',
    };
  }
  if (/jago/i.test(n)) {
    return {
      gradient: 'from-[#3E136B] via-[#591E96] to-[#240942]',
      brandLabel: 'BANK JAGO',
      groupLabel: 'Bank Digital',
      maskedDigits,
      chipTone: 'gold',
      accentLine: 'border-amber-200/25',
      tierLabel: 'POCKET',
      pattern: 'rings',
    };
  }
  if (/gopay/i.test(n)) {
    return {
      gradient: 'from-[#035E8C] via-[#0A7EB8] to-[#023D5E]',
      brandLabel: 'GOPAY',
      groupLabel: 'E-Wallet',
      maskedDigits,
      chipTone: 'silver',
      accentLine: 'border-sky-200/25',
      tierLabel: 'WALLET',
      pattern: 'waves',
    };
  }
  if (/ovo/i.test(n)) {
    return {
      gradient: 'from-[#33288F] via-[#4C2CA8] to-[#211B5E]',
      brandLabel: 'OVO',
      groupLabel: 'E-Wallet',
      maskedDigits,
      chipTone: 'silver',
      accentLine: 'border-indigo-200/25',
      tierLabel: 'WALLET',
      pattern: 'prism',
    };
  }
  if (/dana/i.test(n)) {
    return {
      gradient: 'from-[#163EA8] via-[#1E53D6] to-[#112B75]',
      brandLabel: 'DANA',
      groupLabel: 'E-Wallet',
      maskedDigits,
      chipTone: 'silver',
      accentLine: 'border-blue-200/25',
      tierLabel: 'WALLET',
      pattern: 'linen',
    };
  }
  if (/shopee/i.test(n)) {
    return {
      gradient: 'from-[#A61C1C] via-[#C94112] to-[#7A1212]',
      brandLabel: 'SHOPEEPAY',
      groupLabel: 'E-Wallet',
      maskedDigits,
      chipTone: 'silver',
      accentLine: 'border-orange-200/25',
      tierLabel: 'WALLET',
      pattern: 'mesh',
    };
  }
  if (/bibit/i.test(n)) {
    return {
      gradient: 'from-[#055C43] via-[#077A59] to-[#043B2B]',
      brandLabel: 'BIBIT',
      groupLabel: 'Investasi',
      maskedDigits,
      chipTone: 'gold',
      accentLine: 'border-emerald-200/25',
      tierLabel: 'PORTFOLIO',
      pattern: 'rings',
    };
  }
  if (/rdn|sekuritas|stockbit|ajaib|ipot|mirae/i.test(n)) {
    return {
      gradient: 'from-[#18212F] via-[#263347] to-[#0E141D]',
      brandLabel: 'RDN',
      groupLabel: 'Pasar Modal',
      maskedDigits,
      chipTone: 'gold',
      accentLine: 'border-slate-200/20',
      tierLabel: 'SECURITIES',
      pattern: 'prism',
    };
  }
  if (/tunai|cash|dompet/i.test(n)) {
    return {
      gradient: 'from-[#F4F5F8] via-[#E6E9F0] to-[#D6DBE5]',
      brandLabel: 'TUNAI',
      groupLabel: 'Kas Tunai',
      maskedDigits,
      chipTone: 'silver',
      accentLine: 'border-black/[0.08]',
      tierLabel: 'RESERVE',
      pattern: 'linen',
      isLight: true,
    };
  }

  return {
    gradient: isInvestment
      ? 'from-[#17171B] via-[#242038] to-[#0D0D12]'
      : 'from-[#17171B] via-[#23252C] to-[#0C0C0F]',
    brandLabel: inferBrandLabel(),
    groupLabel: groupToDisplayLabel(templateGroup, isInvestment),
    maskedDigits,
    chipTone: 'gold',
    accentLine: 'border-amber-200/25',
    tierLabel: isInvestment ? 'WEALTH' : 'PRIVATE',
    pattern: isInvestment ? 'rings' : 'arcs',
  };
}

