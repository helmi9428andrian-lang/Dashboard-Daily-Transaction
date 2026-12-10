import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  ChevronDown,
  Download,
  FileDown,
  FileJson,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  Lock,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import type { NavSection, UserProfile } from '../types/finance';
import { PROFILE_COLORS } from '../services/localProfiles';
import { WORTHFUL_SHEET_SPRING, WORTHFUL_SPRING } from './WorthfulPrimitives';

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  onAddTransaction: () => void;
  urgentBillsCount?: number;
}

export const WORTHFUL_NAV_ITEMS: {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Ringkasan', shortLabel: 'Ringkasan', icon: LayoutGrid },
  { id: 'ledger', label: 'Kalender', shortLabel: 'Kalender', icon: BookOpen },
  { id: 'accounts', label: 'Dompet', shortLabel: 'Dompet', icon: Wallet },
  { id: 'investments', label: 'Aset', shortLabel: 'Aset', icon: TrendingUp },
  { id: 'ebill', label: 'E-Bill', shortLabel: 'E-Bill', icon: Receipt },
];

export const TopNavigationBar: React.FC<{
  active: NavSection;
  onSelect: (section: NavSection) => void;
}> = ({ onSelect }) => {
  return (
    <header className="sticky top-0 z-30 bg-[#F5F5F7]/85 dark:bg-black/80 backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.08]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onSelect('overview')}
          className="text-lg font-extrabold tracking-tight text-neutral-950 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-lg"
        >
          101Financial
        </button>
      </div>
    </header>
  );
};

export interface UserAccountMenuProps {
  profile: UserProfile;
  profiles: UserProfile[];
  totalCount: number;
  billsCount: number;
  onSwitchProfile: (profile: UserProfile) => void;
  onCreateProfile: (name: string, color: string, pin?: string) => Promise<void>;
  onDeleteProfile: (profile: UserProfile) => void;
  onOpenProfileGate: () => void;
  onOpenImport: () => void;
  onDownloadTemplate: () => void;
  onExportExcel: () => void;
  onExportPdfReport: () => void;
  onExportPdfCharts: () => void;
  onExportJsonBackup: () => void;
  onImportJsonBackup: (rawText: string) => Promise<void>;
  onLoadSampleData: () => void;
  onRequestClearData: () => void;
}

export const UserAccountMenu: React.FC<UserAccountMenuProps> = ({
  profile,
  profiles,
  totalCount,
  billsCount,
  onSwitchProfile,
  onCreateProfile,
  onDeleteProfile,
  onOpenProfileGate,
  onOpenImport,
  onDownloadTemplate,
  onExportExcel,
  onExportPdfReport,
  onExportPdfCharts,
  onExportJsonBackup,
  onImportJsonBackup,
  onLoadSampleData,
  onRequestClearData,
}) => {
  const [open, setOpen] = useState(false);
  const [showFormatInfo, setShowFormatInfo] = useState(false);
  const [addingProfile, setAddingProfile] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PROFILE_COLORS[1]);
  const [newPin, setNewPin] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const initials =
    profile.name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'P';

  const runAndClose = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  const handleAddProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) {
      setProfileErr('Nama profil wajib diisi.');
      return;
    }
    if (newPin.trim() && (newPin.trim().length < 4 || newPin.trim().length > 8)) {
      setProfileErr('PIN opsional harus 4–8 digit.');
      return;
    }
    setProfileErr('');
    await onCreateProfile(clean, newColor, newPin.trim() || undefined);
    setNewName('');
    setNewPin('');
    setAddingProfile(false);
    setOpen(false);
  };

  const handleJsonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await onImportJsonBackup(String(reader.result || ''));
        setOpen(false);
      } catch (err) {
        setProfileErr(
          err instanceof Error ? err.message : 'Gagal membaca file backup .json.'
        );
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setAddingProfile(false);
          setProfileErr('');
        }}
        aria-label="Buka profil dan pusat data"
        className="inline-flex items-center gap-2 p-1 pr-2.5 rounded-xl bg-white dark:bg-[#121215] border border-black/[0.07] dark:border-white/[0.1] hover:bg-neutral-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <div
          className="w-6 h-6 rounded-lg text-white text-[10px] font-extrabold flex items-center justify-center shrink-0"
          style={{ backgroundColor: profile.color || PROFILE_COLORS[0] }}
        >
          {initials}
        </div>
        <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 max-w-[110px] truncate hidden sm:inline">
          {profile.name}
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              aria-hidden="true"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Profil & Pusat Data"
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.97 }}
              transition={WORTHFUL_SHEET_SPRING}
              className="relative z-10 w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-[26px] sm:rounded-[26px] bg-white dark:bg-[#16161B] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl p-5 sm:p-6 space-y-5"
            >
              {/* Active Profile Header */}
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-2xl text-white text-sm font-extrabold flex items-center justify-center shrink-0 shadow-xs"
                    style={{ backgroundColor: profile.color || PROFILE_COLORS[0] }}
                  >
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-sm font-extrabold text-neutral-950 dark:text-white truncate">
                        {profile.name}
                      </h2>
                      {profile.pinHash && (
                        <Lock className="w-3 h-3 text-neutral-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Ruang Pribadi Individu · Tanpa Login Google
                    </p>
                    <p className="mt-1 text-[11px] font-mono-num tabular-nums text-neutral-400 dark:text-neutral-500">
                      {totalCount.toLocaleString('id-ID')} transaksi · {billsCount.toLocaleString('id-ID')} tagihan
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup profil"
                  className="p-1.5 rounded-xl text-neutral-500 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Multi-Profile Switcher Section */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Profil Individu ({profiles.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingProfile((v) => !v);
                      setProfileErr('');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-neutral-900 dark:text-white hover:opacity-80 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{addingProfile ? 'Batal' : 'Tambah Individu'}</span>
                  </button>
                </div>

                {addingProfile ? (
                  <form
                    onSubmit={(e) => void handleAddProfileSubmit(e)}
                    className="p-3.5 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-neutral-50/80 dark:bg-white/[0.03] space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Nama individu baru"
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-[#121215] border border-black/[0.07] dark:border-white/[0.1] rounded-xl text-neutral-950 dark:text-white"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={8}
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        placeholder="PIN 4-8 digit (opsional)"
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-[#121215] border border-black/[0.07] dark:border-white/[0.1] rounded-xl text-neutral-950 dark:text-white"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {PROFILE_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setNewColor(c)}
                            aria-label={`Warna ${c}`}
                            className={`w-5 h-5 rounded-full cursor-pointer ${
                              newColor === c
                                ? 'ring-2 ring-offset-1 ring-neutral-950 dark:ring-white'
                                : 'opacity-75'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 cursor-pointer"
                      >
                        Simpan &amp; Masuk
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {profiles.map((p) => {
                      const isCur = p.id === profile.id;
                      const pInit =
                        p.name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((w) => w[0]?.toUpperCase() || '')
                          .join('') || 'P';
                      return (
                        <div key={p.id} className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (!isCur) {
                                setOpen(false);
                                onSwitchProfile(p);
                              }
                            }}
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                              isCur
                                ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950'
                                : 'bg-neutral-100 dark:bg-white/[0.06] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200/80 dark:hover:bg-white/[0.1]'
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-md text-[9px] font-extrabold text-white flex items-center justify-center shrink-0"
                              style={{ backgroundColor: p.color || PROFILE_COLORS[0] }}
                            >
                              {pInit}
                            </span>
                            <span className="truncate max-w-[110px]">{p.name}</span>
                            {p.pinHash && <Lock className="w-3 h-3 opacity-70" />}
                            {isCur && <Check className="w-3 h-3" />}
                          </button>

                          {!isCur && profiles.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeleteProfile(p)}
                              aria-label={`Hapus profil ${p.name}`}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {profileErr && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {profileErr}
                  </p>
                )}
              </div>

              {/* Kelola Data & Laporan */}
              <div className="space-y-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Pusat Data &amp; Laporan
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Impor spreadsheet, cadangkan Excel/JSON untuk pindah perangkat, atau cetak PDF.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenImport)}
                    className="flex items-start gap-3 p-3.5 rounded-2xl worthful-tile-mint text-left cursor-pointer hover:opacity-95 transition-opacity"
                  >
                    <div className="p-2 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 shrink-0">
                      <Upload className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-neutral-950 dark:text-white block">
                        Import Excel / CSV
                      </span>
                      <span className="text-[11px] text-neutral-700 dark:text-neutral-300 mt-0.5 block">
                        Unggah mutasi &amp; catatan
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => runAndClose(onDownloadTemplate)}
                    className="flex items-start gap-3 p-3.5 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-neutral-50/80 dark:bg-white/[0.03] hover:bg-neutral-100/90 dark:hover:bg-white/[0.06] text-left transition-colors cursor-pointer"
                  >
                    <div className="p-2 rounded-xl bg-white dark:bg-white/[0.08] text-neutral-800 dark:text-neutral-200 shrink-0">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-neutral-950 dark:text-white block">
                        Unduh Template Excel
                      </span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 block">
                        Format siap isi (.xlsx)
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => runAndClose(onExportExcel)}
                    disabled={totalCount === 0}
                    className="flex items-start gap-3 p-3.5 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-neutral-50/80 dark:bg-white/[0.03] hover:bg-neutral-100/90 dark:hover:bg-white/[0.06] disabled:opacity-45 disabled:pointer-events-none text-left transition-colors cursor-pointer"
                  >
                    <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-neutral-950 dark:text-white block">
                        Ekspor Cadangan Excel
                      </span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 block">
                        {totalCount.toLocaleString('id-ID')} transaksi (.xlsx)
                      </span>
                    </div>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => runAndClose(onExportPdfReport)}
                      disabled={totalCount === 0}
                      className="flex flex-col justify-between p-3 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-neutral-50/80 dark:bg-white/[0.03] hover:bg-neutral-100/90 dark:hover:bg-white/[0.06] disabled:opacity-45 disabled:pointer-events-none text-left transition-colors cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-neutral-700 dark:text-neutral-200 mb-1.5" />
                      <div>
                        <span className="text-xs font-bold text-neutral-950 dark:text-white block">
                          PDF Laporan
                        </span>
                        <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                          Laba Rugi
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => runAndClose(onExportPdfCharts)}
                      disabled={totalCount === 0}
                      className="flex flex-col justify-between p-3 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-neutral-50/80 dark:bg-white/[0.03] hover:bg-neutral-100/90 dark:hover:bg-white/[0.06] disabled:opacity-45 disabled:pointer-events-none text-left transition-colors cursor-pointer"
                    >
                      <FileDown className="w-4 h-4 text-neutral-700 dark:text-neutral-200 mb-1.5" />
                      <div>
                        <span className="text-xs font-bold text-neutral-950 dark:text-white block">
                          PDF Diagram
                        </span>
                        <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                          Grafik
                        </span>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Full JSON Profile Backup / Restore across devices */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => runAndClose(onExportJsonBackup)}
                    className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-neutral-50 dark:bg-white/[0.03] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5 text-indigo-500" />
                    Backup Profil (.json)
                  </button>

                  <button
                    type="button"
                    onClick={() => jsonInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-neutral-50 dark:bg-white/[0.03] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-indigo-500" />
                    Pulihkan Backup (.json)
                  </button>
                </div>

                <input
                  ref={jsonInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleJsonUpload}
                />

                {/* Expandable supported formats info */}
                <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-neutral-50/60 dark:bg-white/[0.02] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowFormatInfo((v) => !v)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100/60 dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <span>Format Kolom Spreadsheet yang Didukung</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${showFormatInfo ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {showFormatInfo && (
                    <div className="px-3.5 pb-3 pt-1 space-y-2 text-[11px] text-neutral-600 dark:text-neutral-300 border-t border-black/[0.05] dark:border-white/[0.06]">
                      <p>
                        <strong className="text-neutral-900 dark:text-white">1. Template 101Financial:</strong>{' '}
                        Tanggal, Jam, Jenis, Akun, Kategori, Subkategori, Catatan, Nominal, Aksi, Unit, Harga.
                      </p>
                      <p>
                        <strong className="text-neutral-900 dark:text-white">2. Ekspor Aplikasi Pencatat:</strong>{' '}
                        Period, Accounts, Category, Subcategory, Note, IDR, Income/Expense.
                      </p>
                      <p>
                        <strong className="text-neutral-900 dark:text-white">3. Mutasi Bank / Kustom:</strong>{' '}
                        Kolom Pemasukan/Kredit dan Pengeluaran/Debit terpisah dapat dipetakan saat impor.
                      </p>
                    </div>
                  )}
                </div>

                {/* Sample & Reset Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => runAndClose(onLoadSampleData)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-black/[0.08] dark:border-white/[0.1] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Muat Data Contoh
                  </button>

                  {totalCount > 0 && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onRequestClearData)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Kosongkan Data Profil Ini
                    </button>
                  )}
                </div>
              </div>

              {/* Footer Lock / Switch Gate */}
              <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3">
                <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                  Tersimpan terpisah di browser perangkat ini
                </span>
                <button
                  type="button"
                  onClick={() => runAndClose(onOpenProfileGate)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Ganti / Kunci Profil</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* Unified floating bottom dock across Mobile, Tablet, and Laptop */
export const Sidebar: React.FC<SidebarProps> = ({
  active,
  onSelect,
  onAddTransaction,
  urgentBillsCount = 0,
}) => {
  const dockSlots = [
    WORTHFUL_NAV_ITEMS[0], // Ringkasan
    WORTHFUL_NAV_ITEMS[1], // Kalender
    null, // + Quick Add
    WORTHFUL_NAV_ITEMS[2], // Dompet
    WORTHFUL_NAV_ITEMS[3], // Aset
    WORTHFUL_NAV_ITEMS[4], // E-Bill
  ];

  return (
    <motion.nav
      aria-label="Navigasi utama"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={WORTHFUL_SPRING}
      className="fixed bottom-3.5 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-20px)] max-w-[560px] rounded-[24px] sm:rounded-[26px] bg-white/88 dark:bg-[#16161B]/88 backdrop-blur-2xl border border-black/[0.09] dark:border-white/[0.12] shadow-[0_14px_38px_-10px_rgba(0,0,0,0.22)] dark:shadow-[0_18px_46px_-8px_rgba(0,0,0,0.75)] px-1.5 sm:px-2.5 py-1.5 grid grid-cols-6 items-center gap-0.5 sm:gap-1"
    >
      {dockSlots.map((item, idx) => {
        if (!item) {
          return (
            <div key={`add-${idx}`} className="flex items-center justify-center">
              <motion.button
                type="button"
                whileHover={{ scale: 1.07 }}
                whileTap={{ scale: 0.9 }}
                transition={WORTHFUL_SPRING}
                onClick={onAddTransaction}
                aria-label="Catat transaksi baru"
                title="Catat Transaksi"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 shadow-md flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-5 h-5" />
              </motion.button>
            </div>
          );
        }

        const Icon = item.icon;
        const isActive = active === item.id;
        const showBillBadge = item.id === 'ebill' && urgentBillsCount > 0;

        return (
          <motion.button
            key={item.id}
            type="button"
            whileHover={{ y: -1.5 }}
            whileTap={{ scale: 0.93 }}
            transition={WORTHFUL_SPRING}
            onClick={() => onSelect(item.id)}
            className={`relative min-h-[46px] sm:min-h-[50px] flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-[18px] transition-colors cursor-pointer ${
              isActive
                ? 'text-neutral-950 dark:text-white font-bold'
                : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="worthful-floating-dock-pill"
                transition={WORTHFUL_SPRING}
                className="absolute inset-0 rounded-[18px] bg-neutral-950/[0.07] dark:bg-white/[0.12]"
              />
            )}
            <div className="relative z-10">
              <Icon
                className={`w-[18px] h-[18px] sm:w-5 sm:h-5 transition-transform ${
                  isActive ? 'scale-105' : ''
                }`}
              />
              {showBillBadge && (
                <span
                  aria-label={`${urgentBillsCount} tagihan butuh perhatian`}
                  className="absolute -top-1 -right-1.5 min-w-[14px] h-[14px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold leading-[14px] text-center shadow-xs"
                >
                  {urgentBillsCount > 9 ? '9+' : urgentBillsCount}
                </span>
              )}
            </div>
            <span className="relative z-10 text-[10px] sm:text-[11px] leading-none whitespace-nowrap">
              {item.shortLabel}
            </span>
          </motion.button>
        );
      })}
    </motion.nav>
  );
};
