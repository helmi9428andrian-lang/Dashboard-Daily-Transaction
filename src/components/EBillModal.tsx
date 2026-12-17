import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BellRing, X } from 'lucide-react';
import type { AccountTemplateItem, BillFrequency, EBill } from '../types/finance';
import {
  isDay31ISO,
  normalizeBillDueDateISO,
  resolveBillAnchorDay,
} from '../utils/ebill';
import { todayISO } from '../utils/format';
import { FormattedNumberInput } from './FormattedNumberInput';
import { WorthfulDatePicker } from './WorthfulDatePicker';
import { WORTHFUL_SHEET_SPRING, WORTHFUL_SPRING } from './WorthfulPrimitives';

interface EBillModalProps {
  open: boolean;
  editingBill: EBill | null;
  initialDueDate?: string | null;
  accountTemplates: AccountTemplateItem[];
  onSave: (billData: Omit<EBill, 'id'>, editId: string | null) => void;
  onClose: () => void;
}

const BILL_PRESETS = [
  { title: 'Listrik PLN', category: 'Tagihan & Utilitas' },
  { title: 'Internet / WiFi', category: 'Internet & Pulsa' },
  { title: 'Air PDAM', category: 'Tagihan & Utilitas' },
  { title: 'BPJS Kesehatan', category: 'Asuransi' },
  { title: 'Cicilan / KPR', category: 'Cicilan' },
  { title: 'Langganan Digital', category: 'Langganan' },
];

const BILL_CATEGORIES = [
  'Tagihan & Utilitas',
  'Internet & Pulsa',
  'Langganan',
  'Cicilan',
  'Asuransi',
  'Tempat Tinggal',
  'Pendidikan',
  'Lainnya',
];

const FREQUENCY_OPTIONS: { id: BillFrequency; label: string }[] = [
  { id: 'monthly', label: 'Bulanan' },
  { id: 'weekly', label: 'Mingguan' },
  { id: 'yearly', label: 'Tahunan' },
  { id: 'once', label: 'Sekali Bayar' },
];

const REMIND_OPTIONS = [
  { value: 0, label: 'Hari H' },
  { value: 1, label: 'H-1' },
  { value: 3, label: 'H-3' },
  { value: 7, label: 'H-7' },
  { value: 14, label: 'H-14' },
];

export const EBillModal: React.FC<EBillModalProps> = ({
  open,
  editingBill,
  initialDueDate,
  accountTemplates,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Tagihan & Utilitas');
  const [amountStr, setAmountStr] = useState('');
  const [dueDate, setDueDate] = useState(() => normalizeBillDueDateISO(todayISO()));
  const [adjustedFrom31, setAdjustedFrom31] = useState(false);
  const [frequency, setFrequency] = useState<BillFrequency>('monthly');
  const [remindDaysBefore, setRemindDaysBefore] = useState(3);
  const [account, setAccount] = useState('');
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const accountNames = useMemo(() => {
    const names = Array.from(new Set(accountTemplates.map((a) => a.name).filter(Boolean)));
    return names.length > 0 ? names : ['BCA', 'Mandiri', 'GoPay', 'Tunai'];
  }, [accountTemplates]);

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    if (editingBill) {
      const rawDue = editingBill.dueDate || todayISO();
      setTitle(editingBill.title);
      setCategory(editingBill.category || 'Tagihan & Utilitas');
      setAmountStr(String(editingBill.amount));
      setDueDate(normalizeBillDueDateISO(rawDue));
      setAdjustedFrom31(isDay31ISO(rawDue));
      setFrequency(editingBill.frequency);
      setRemindDaysBefore(editingBill.remindDaysBefore);
      setAccount(editingBill.account || accountNames[0] || '');
      setNote(editingBill.note || '');
    } else {
      const rawDue = initialDueDate || todayISO();
      setTitle('');
      setCategory('Tagihan & Utilitas');
      setAmountStr('');
      setDueDate(normalizeBillDueDateISO(rawDue));
      setAdjustedFrom31(isDay31ISO(rawDue));
      setFrequency('monthly');
      setRemindDaysBefore(3);
      setAccount(accountNames[0] || '');
      setNote('');
    }
  }, [open, editingBill, initialDueDate, accountNames]);

  const handleDueDateChange = (nextISO: string) => {
    setDueDate(normalizeBillDueDateISO(nextISO));
    setAdjustedFrom31(isDay31ISO(nextISO));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const numAmount = Math.round(Number(amountStr) || 0);
    if (!cleanTitle) {
      setErrorMsg('Nama tagihan wajib diisi.');
      return;
    }
    if (numAmount <= 0) {
      setErrorMsg('Nominal tagihan harus lebih dari Rp 0.');
      return;
    }

    const normalizedDue = normalizeBillDueDateISO(dueDate);
    const isMonthAnchored = frequency === 'monthly' || frequency === 'yearly';
    const prevNormalizedDue = editingBill
      ? normalizeBillDueDateISO(editingBill.dueDate)
      : '';
    const dateUnchanged = Boolean(editingBill && normalizedDue === prevNormalizedDue);
    const anchorDay = isMonthAnchored
      ? resolveBillAnchorDay(
          normalizedDue,
          dateUnchanged ? editingBill?.anchorDay : undefined
        )
      : undefined;

    onSave(
      {
        title: cleanTitle,
        category: category.trim() || 'Tagihan & Utilitas',
        amount: numAmount,
        dueDate: normalizedDue,
        ...(anchorDay !== undefined ? { anchorDay } : {}),
        frequency,
        remindDaysBefore,
        account: account.trim(),
        status: editingBill?.status || 'unpaid',
        lastPaidDate: editingBill?.lastPaidDate || '',
        note: note.trim(),
      },
      editingBill?.id || null
    );
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={editingBill ? 'Edit Pengingat Tagihan' : 'Tambah Pengingat Tagihan'}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={WORTHFUL_SHEET_SPRING}
            className="relative z-10 w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-white dark:bg-[#16161B] border border-black/[0.06] dark:border-white/[0.08] shadow-2xl p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-black/[0.05] dark:border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                  <BellRing className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-neutral-950 dark:text-white">
                    {editingBill ? 'Edit Tagihan E-Bill' : 'Tambah Pengingat Tagihan'}
                  </h2>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Otomatis tampil di kalender sesuai tanggal jatuh tempo
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup modal tagihan"
                className="p-2 rounded-full text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {!editingBill && (
                <div>
                  <span className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1.5">
                    Template Cepat
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {BILL_PRESETS.map((preset) => (
                      <button
                        key={preset.title}
                        type="button"
                        onClick={() => {
                          setTitle(preset.title);
                          setCategory(preset.category);
                        }}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                          title === preset.title
                            ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950'
                            : 'bg-neutral-100 dark:bg-white/[0.06] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/80 dark:hover:bg-white/[0.1]'
                        }`}
                      >
                        {preset.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1">
                    Nama Tagihan *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="cth. Listrik PLN / IndiHome"
                    className="w-full px-3 py-2 text-xs bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1">
                    Kategori
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
                  >
                    {BILL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1">
                    Nominal Tagihan *
                  </label>
                  <FormattedNumberInput
                    value={amountStr}
                    prefix="Rp"
                    placeholder="250.000"
                    required
                    onValueChange={(str) => setAmountStr(str)}
                    inputClassName="w-full px-3 py-2 text-xs font-mono-num tabular-nums bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1">
                    Tanggal Jatuh Tempo *
                  </label>
                  <WorthfulDatePicker value={dueDate} onChange={handleDueDateChange} />
                  {adjustedFrom31 && (
                    <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                      Tanggal 31 otomatis dimajukan ke tanggal 30.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1">
                    Siklus Tagihan
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-100/90 dark:bg-white/[0.05]">
                    {FREQUENCY_OPTIONS.map((f) => {
                      const act = frequency === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setFrequency(f.id)}
                          className={`relative px-2 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                            act
                              ? 'text-neutral-950 dark:text-white'
                              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                          }`}
                        >
                          {act && (
                            <motion.span
                              layoutId="worthful-bill-freq-pill"
                              transition={WORTHFUL_SPRING}
                              className="absolute inset-0 rounded-lg bg-white dark:bg-[#232328] shadow-xs"
                            />
                          )}
                          <span className="relative z-10">{f.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1">
                    Pengingat Sebelum Jatuh Tempo
                  </label>
                  <select
                    value={remindDaysBefore}
                    onChange={(e) => setRemindDaysBefore(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
                  >
                    {REMIND_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1">
                    Akun Pembayaran Utama
                  </label>
                  <select
                    value={account}
                    onChange={(e) => setAccount(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
                  >
                    <option value="">Pilih nanti</option>
                    {accountNames.map((acc) => (
                      <option key={acc} value={acc}>
                        {acc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1">
                    ID Pelanggan / Catatan
                  </label>
                  <input
                    type="text"
                    maxLength={250}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="cth. ID PLN 5312xxxxx"
                    className="w-full px-3 py-2 text-xs bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white"
                  />
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {errorMsg}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold rounded-full border border-black/[0.08] dark:border-white/[0.1] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold rounded-full bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors cursor-pointer"
                >
                  {editingBill ? 'Simpan Perubahan' : 'Simpan Pengingat'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
