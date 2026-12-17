import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Pencil,
  Plus,
  Receipt,
  Repeat,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { AccountTemplateItem, BillFrequency, EBill } from '../types/finance';
import { advanceBillDueDateISO } from '../utils/ebill';
import { formatDateLabel, formatRp, todayISO } from '../utils/format';
import {
  AnimatedNumber,
  getWorthfulCategoryMeta,
  WORTHFUL_SHEET_SPRING,
  WORTHFUL_SPRING,
} from './WorthfulPrimitives';

interface EBillsViewProps {
  bills: EBill[];
  accountTemplates: AccountTemplateItem[];
  onAddBill: () => void;
  onEditBill: (bill: EBill) => void;
  onDeleteBill: (bill: EBill) => void;
  onPayBill: (
    bill: EBill,
    opts: { account: string; recordExpense: boolean; advanceRecurring: boolean }
  ) => void;
  onTogglePaidStatus: (bill: EBill) => void;
}

type BillFilter = 'all' | 'unpaid' | 'urgent' | 'paid';

const FREQUENCY_LABEL: Record<BillFrequency, string> = {
  monthly: 'Bulanan',
  weekly: 'Mingguan',
  yearly: 'Tahunan',
  once: 'Sekali Bayar',
};

function diffDaysISO(targetISO: string, baseISO: string): number {
  const t = new Date(`${targetISO}T00:00:00Z`).getTime();
  const b = new Date(`${baseISO}T00:00:00Z`).getTime();
  if (!Number.isFinite(t) || !Number.isFinite(b)) return 0;
  return Math.round((t - b) / 86_400_000);
}

export function getBillUrgency(bill: EBill, today: string): {
  kind: 'paid' | 'overdue' | 'today' | 'soon' | 'upcoming';
  daysLeft: number;
  label: string;
} {
  if (bill.status === 'paid') {
    return {
      kind: 'paid',
      daysLeft: 9999,
      label: bill.lastPaidDate ? `Lunas · ${formatDateLabel(bill.lastPaidDate)}` : 'Sudah Lunas',
    };
  }
  const daysLeft = diffDaysISO(bill.dueDate, today);
  if (daysLeft < 0) {
    return {
      kind: 'overdue',
      daysLeft,
      label: `Terlewat ${Math.abs(daysLeft)} hari`,
    };
  }
  if (daysLeft === 0) {
    return {
      kind: 'today',
      daysLeft: 0,
      label: 'Jatuh tempo hari ini',
    };
  }
  if (daysLeft <= bill.remindDaysBefore) {
    return {
      kind: 'soon',
      daysLeft,
      label: `${daysLeft} hari lagi`,
    };
  }
  return {
    kind: 'upcoming',
    daysLeft,
    label: `${daysLeft} hari lagi`,
  };
}

export const EBillsView: React.FC<EBillsViewProps> = ({
  bills,
  accountTemplates,
  onAddBill,
  onEditBill,
  onDeleteBill,
  onPayBill,
  onTogglePaidStatus,
}) => {
  const today = todayISO();
  const [filter, setFilter] = useState<BillFilter>('all');
  const [search, setSearch] = useState('');
  const [payingBill, setPayingBill] = useState<EBill | null>(null);
  const [payAccount, setPayAccount] = useState('');
  const [recordExpense, setRecordExpense] = useState(true);
  const [advanceRecurring, setAdvanceRecurring] = useState(true);
  const [notifStatus, setNotifStatus] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const accountNames = useMemo(() => {
    const list = Array.from(new Set(accountTemplates.map((a) => a.name).filter(Boolean)));
    return list.length > 0 ? list : ['BCA', 'Mandiri', 'GoPay', 'Tunai'];
  }, [accountTemplates]);

  const enrichedBills = useMemo(() => {
    return bills
      .map((bill) => ({ bill, urgency: getBillUrgency(bill, today) }))
      .sort((a, b) => {
        const order = { overdue: 0, today: 1, soon: 2, upcoming: 3, paid: 4 };
        const diff = order[a.urgency.kind] - order[b.urgency.kind];
        if (diff !== 0) return diff;
        return a.bill.dueDate.localeCompare(b.bill.dueDate);
      });
  }, [bills, today]);

  const summary = useMemo(() => {
    let unpaidSum = 0;
    let unpaidCount = 0;
    let urgentSum = 0;
    let urgentCount = 0;
    let paidSum = 0;
    let paidCount = 0;

    for (const { bill, urgency } of enrichedBills) {
      if (urgency.kind === 'paid') {
        paidSum += bill.amount;
        paidCount += 1;
      } else {
        unpaidSum += bill.amount;
        unpaidCount += 1;
        if (urgency.kind === 'overdue' || urgency.kind === 'today' || urgency.kind === 'soon') {
          urgentSum += bill.amount;
          urgentCount += 1;
        }
      }
    }

    return { unpaidSum, unpaidCount, urgentSum, urgentCount, paidSum, paidCount };
  }, [enrichedBills]);

  const visibleBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedBills.filter(({ bill, urgency }) => {
      if (filter === 'unpaid' && urgency.kind === 'paid') return false;
      if (
        filter === 'urgent' &&
        urgency.kind !== 'overdue' &&
        urgency.kind !== 'today' &&
        urgency.kind !== 'soon'
      ) {
        return false;
      }
      if (filter === 'paid' && urgency.kind !== 'paid') return false;
      if (!q) return true;
      return (
        bill.title.toLowerCase().includes(q) ||
        bill.category.toLowerCase().includes(q) ||
        bill.account.toLowerCase().includes(q) ||
        bill.note.toLowerCase().includes(q)
      );
    });
  }, [enrichedBills, filter, search]);

  const openPayDialog = (bill: EBill) => {
    setPayingBill(bill);
    setPayAccount(bill.account || accountNames[0] || 'Tunai');
    setRecordExpense(true);
    setAdvanceRecurring(bill.frequency !== 'once');
  };

  const handleConfirmPay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingBill) return;
    onPayBill(payingBill, {
      account: payAccount || accountNames[0] || 'Tunai',
      recordExpense,
      advanceRecurring: payingBill.frequency !== 'once' && advanceRecurring,
    });
    setPayingBill(null);
  };

  const handleEnableBrowserReminder = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
      setNotifStatus(perm);
    }
    if (perm === 'granted') {
      const urgentList = enrichedBills.filter(
        ({ urgency }) =>
          urgency.kind === 'overdue' || urgency.kind === 'today' || urgency.kind === 'soon'
      );
      const body =
        urgentList.length > 0
          ? `${urgentList.length} tagihan butuh perhatian: ${urgentList
              .slice(0, 3)
              .map((x) => `${x.bill.title} (${formatRp(x.bill.amount)})`)
              .join(', ')}`
          : 'Tidak ada tagihan yang mendekati jatuh tempo hari ini.';
      new Notification('Pengingat E-Bill · 101Financial', { body });
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bento Summary */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={WORTHFUL_SPRING}
          className="bento-card worthful-tile-mint p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
              Tagihan Belum Lunas
            </span>
            <div className="w-8 h-8 rounded-xl bg-neutral-950/10 dark:bg-white/10 text-neutral-900 dark:text-white flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 text-2xl font-extrabold font-mono-num tabular-nums text-neutral-950 dark:text-white">
            <AnimatedNumber value={summary.unpaidSum} formatter={formatRp} />
          </div>
          <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-300 font-mono-num tabular-nums">
            {summary.unpaidCount} tagihan aktif menunggu pembayaran
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...WORTHFUL_SPRING, delay: 0.04 }}
          className={`bento-card p-5 ${
            summary.urgentCount > 0
              ? 'bg-amber-50/90 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-500/25'
              : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
              Segera &amp; Terlewat
            </span>
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                summary.urgentCount > 0
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : 'bg-neutral-100 dark:bg-white/[0.08] text-neutral-500 dark:text-neutral-400'
              }`}
            >
              <BellRing className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 text-2xl font-extrabold font-mono-num tabular-nums text-neutral-950 dark:text-white">
            <AnimatedNumber value={summary.urgentSum} formatter={formatRp} />
          </div>
          <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-300 font-mono-num tabular-nums">
            {summary.urgentCount > 0
              ? `${summary.urgentCount} tagihan masuk masa pengingat`
              : 'Semua tagihan masih aman'}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...WORTHFUL_SPRING, delay: 0.08 }}
          className="bento-card p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
              Selesai / Lunas
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 text-2xl font-extrabold font-mono-num tabular-nums text-emerald-700 dark:text-emerald-300">
            <AnimatedNumber value={summary.paidSum} formatter={formatRp} />
          </div>
          <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400 font-mono-num tabular-nums">
            {summary.paidCount} tagihan sekali bayar telah lunas
          </p>
        </motion.div>
      </section>

      {/* Main E-Bill List Card */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={WORTHFUL_SPRING}
        className="bento-card p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-neutral-950 dark:text-white">
              Daftar Pengingat E-Bill
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Catat tagihan rutin agar tidak telat bayar dan otomatis masuk ke pengeluaran.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {notifStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void handleEnableBrowserReminder()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full border border-black/[0.06] dark:border-white/[0.09] bg-neutral-50 dark:bg-white/[0.05] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.09] transition-colors cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {notifStatus === 'granted' ? 'Cek Notifikasi' : 'Aktifkan Pengingat'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onAddBill}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-full bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Tagihan</span>
            </button>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-full bg-neutral-100/90 dark:bg-white/[0.05] overflow-x-auto max-w-full">
            {(
              [
                ['all', `Semua (${bills.length})`],
                ['unpaid', `Belum Bayar (${summary.unpaidCount})`],
                ['urgent', `Segera (${summary.urgentCount})`],
                ['paid', `Lunas (${summary.paidCount})`],
              ] as const
            ).map(([k, lbl]) => {
              const act = filter === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`relative px-3.5 py-1 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    act
                      ? 'text-neutral-950 dark:text-white'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {act && (
                    <motion.span
                      layoutId="worthful-ebill-filter-pill"
                      transition={WORTHFUL_SPRING}
                      className="absolute inset-0 rounded-full bg-white dark:bg-[#232328] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{lbl}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari tagihan, ID pelanggan…"
              className="w-full pl-9 pr-3.5 py-2 text-xs bg-neutral-100/80 dark:bg-white/[0.05] rounded-full text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
            />
          </div>
        </div>

        {/* Bill List */}
        {bills.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-black/[0.1] dark:border-white/[0.12] space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-neutral-100 dark:bg-white/[0.06] text-neutral-700 dark:text-neutral-200 flex items-center justify-center mx-auto">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div className="max-w-sm mx-auto space-y-1">
              <p className="text-sm font-bold text-neutral-950 dark:text-white">
                Belum Ada Pengingat E-Bill
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                Tambahkan tagihan listrik PLN, internet, BPJS, cicilan, atau langganan bulanan agar Anda selalu diingatkan sebelum jatuh tempo.
              </p>
            </div>
            <button
              type="button"
              onClick={onAddBill}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Pengingat Pertama
            </button>
          </div>
        ) : visibleBills.length === 0 ? (
          <div className="py-10 text-center text-xs text-neutral-500 dark:text-neutral-400">
            Tidak ada tagihan yang cocok dengan pencarian atau filter ini.
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleBills.map(({ bill, urgency }) => {
              const { Icon, box } = getWorthfulCategoryMeta(bill.category, 0);

              return (
                <div
                  key={bill.id}
                  className={`rounded-[24px] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    urgency.kind === 'overdue'
                      ? 'bg-rose-50/75 dark:bg-rose-950/25'
                      : urgency.kind === 'today' || urgency.kind === 'soon'
                        ? 'bg-amber-50/80 dark:bg-amber-950/25'
                        : 'bg-neutral-50/85 dark:bg-white/[0.035]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${box}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-neutral-950 dark:text-white truncate">
                          {bill.title}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                            urgency.kind === 'overdue'
                              ? 'text-rose-600 dark:text-rose-400'
                              : urgency.kind === 'today' || urgency.kind === 'soon'
                                ? 'text-amber-700 dark:text-amber-300'
                                : urgency.kind === 'paid'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-neutral-500 dark:text-neutral-400'
                          }`}
                        >
                          {urgency.kind === 'overdue' && <AlertTriangle className="w-3 h-3" />}
                          · {urgency.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                        <span>Jatuh tempo: {formatDateLabel(bill.dueDate)}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Repeat className="w-3 h-3" />
                          {FREQUENCY_LABEL[bill.frequency]}
                        </span>
                        <span>·</span>
                        <span>Pengingat {bill.remindDaysBefore === 0 ? 'Hari H' : `H-${bill.remindDaysBefore}`}</span>
                        {bill.account && (
                          <>
                            <span>·</span>
                            <span>Akun {bill.account}</span>
                          </>
                        )}
                      </div>

                      {bill.note && (
                        <p className="text-[11px] text-neutral-600 dark:text-neutral-300 truncate">
                          Catatan: {bill.note}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-black/[0.05] dark:border-white/[0.06]">
                    <div className="text-left sm:text-right mr-1">
                      <div className="text-sm sm:text-base font-extrabold font-mono-num tabular-nums text-neutral-950 dark:text-white">
                        {formatRp(bill.amount)}
                      </div>
                      <div className="text-[10px] text-neutral-400 dark:text-neutral-500">
                        {bill.category}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {bill.status === 'unpaid' ? (
                        <button
                          type="button"
                          onClick={() => openPayDialog(bill)}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold rounded-full bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Bayar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onTogglePaidStatus(bill)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-full border border-black/[0.08] dark:border-white/[0.1] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.08] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Belum Lunas
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onEditBill(bill)}
                        aria-label={`Edit ${bill.title}`}
                        className="p-2 rounded-full text-neutral-500 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteBill(bill)}
                        aria-label={`Hapus ${bill.title}`}
                        className="p-2 rounded-full text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </motion.section>

      {/* Pay & Record Transaction Modal */}
      <AnimatePresence>
        {payingBill && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setPayingBill(null)}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Konfirmasi Pembayaran Tagihan"
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.97 }}
              transition={WORTHFUL_SHEET_SPRING}
              className="relative z-10 w-full sm:max-w-md rounded-t-[26px] sm:rounded-[26px] bg-white dark:bg-[#16161B] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-neutral-950 dark:text-white">
                    Konfirmasi Pembayaran
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {payingBill.title} · {formatRp(payingBill.amount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayingBill(null)}
                  className="p-1.5 rounded-xl text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmPay} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1">
                    Sumber Dana / Akun Pembayaran
                  </label>
                  <select
                    value={payAccount}
                    onChange={(e) => setPayAccount(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] rounded-xl text-neutral-950 dark:text-white"
                  >
                    {accountNames.map((acc) => (
                      <option key={acc} value={acc}>
                        {acc}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-neutral-50 dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.07] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recordExpense}
                    onChange={(e) => setRecordExpense(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-neutral-300 text-neutral-900"
                  />
                  <div>
                    <span className="text-xs font-bold text-neutral-950 dark:text-white block">
                      Catat otomatis sebagai Pengeluaran
                    </span>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Menambahkan transaksi keluar ke buku kas dan memperbarui saldo dompet.
                    </span>
                  </div>
                </label>

                {payingBill.frequency !== 'once' && (
                  <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-neutral-50 dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.07] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={advanceRecurring}
                      onChange={(e) => setAdvanceRecurring(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-neutral-300 text-neutral-900"
                    />
                    <div>
                      <span className="text-xs font-bold text-neutral-950 dark:text-white block">
                        Jadwalkan jatuh tempo siklus berikutnya
                      </span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        Berikutnya:{' '}
                        {formatDateLabel(
                          advanceBillDueDateISO(
                            payingBill.dueDate,
                            payingBill.frequency,
                            payingBill.anchorDay
                          )
                        )}{' '}
                        ({FREQUENCY_LABEL[payingBill.frequency]}).
                      </span>
                    </div>
                  </label>
                )}

                <div className="pt-1 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPayingBill(null)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-black/[0.08] dark:border-white/[0.1] text-neutral-700 dark:text-neutral-200 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
                  >
                    Tandai Sudah Dibayar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
