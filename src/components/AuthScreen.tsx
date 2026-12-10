import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Lock,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  Upload,
  UserPlus,
} from 'lucide-react';
import type { UserProfile } from '../types/finance';
import { PROFILE_COLORS } from '../services/localProfiles';
import { WORTHFUL_CARD_SPRING, WORTHFUL_SPRING } from './WorthfulPrimitives';

interface AuthScreenProps {
  isDark: boolean;
  onToggleDark: () => void;
  profiles: UserProfile[];
  lockedProfile?: UserProfile | null;
  onSelectProfile: (profile: UserProfile, pin?: string) => Promise<boolean>;
  onCreateProfile: (name: string, color: string, pin?: string) => Promise<void>;
  onImportBackupFile: (rawText: string) => Promise<void>;
}

const PREVIEW_CARDS = [
  {
    brand: 'BCA',
    digits: '•••• 4821',
    label: 'Tabungan Utama',
    amount: 'Rp 28.450.000',
    gradient: 'from-[#0F4C97] via-[#1363DF] to-[#082A5C]',
  },
  {
    brand: 'BNI VALAS',
    digits: '•••• 9012',
    label: 'Dolar AS · Kurs BNI Live',
    amount: '$ 1.450,00',
    gradient: 'from-[#0F3D3E] via-[#135D5E] to-[#0A2324]',
  },
  {
    brand: 'SEABANK',
    digits: '•••• 3190',
    label: 'Dompet Harian',
    amount: 'Rp 6.820.000',
    gradient: 'from-[#E85D04] via-[#F48C06] to-[#B91C1C]',
  },
];

export const AuthScreen: React.FC<AuthScreenProps> = ({
  isDark,
  onToggleDark,
  profiles,
  lockedProfile,
  onSelectProfile,
  onCreateProfile,
  onImportBackupFile,
}) => {
  const [activeCardIdx, setActiveCardIdx] = useState<number>(2);
  const [mode, setMode] = useState<'list' | 'create'>(
    profiles.length === 0 ? 'create' : 'list'
  );
  const [unlockTarget, setUnlockTarget] = useState<UserProfile | null>(
    lockedProfile || null
  );
  const [pinInput, setPinInput] = useState('');
  const [name, setName] = useState('');
  const [color, setColor] = useState(PROFILE_COLORS[0]);
  const [newPin, setNewPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const backupInputRef = useRef<HTMLInputElement | null>(null);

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
    <div className="min-h-screen flex flex-col bg-[#F5F5F7] dark:bg-black text-neutral-950 dark:text-neutral-100">
      <header className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <span className="text-lg font-extrabold tracking-tight text-neutral-950 dark:text-white whitespace-nowrap shrink-0">
          101Financial
        </span>
        <button
          type="button"
          onClick={onToggleDark}
          aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          className="p-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#121215] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.08] transition-colors"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Worthful Interactive Wallet & Net Worth Showcase Tile */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={WORTHFUL_SPRING}
            className="lg:col-span-6 bento-card worthful-tile-mint p-6 sm:p-8 flex flex-col justify-between overflow-hidden"
          >
            <div>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Kekayaan Bersih &amp; Arus Kas Pribadi
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-neutral-950 dark:text-white text-balance">
                Seluruh kartu, kalender belanja, E-Bill, dan aset dalam satu aplikasi.
              </h2>
            </div>

            <div className="mt-8 relative pt-2">
              {PREVIEW_CARDS.map((c, idx) => {
                const isSelected = activeCardIdx === idx;
                return (
                  <motion.button
                    key={c.brand}
                    type="button"
                    onClick={() => setActiveCardIdx(idx)}
                    whileHover={{ y: -6 }}
                    animate={{
                      y: isSelected ? -8 : 0,
                      scale: isSelected ? 1.02 : 0.96 + idx * 0.015,
                    }}
                    transition={WORTHFUL_CARD_SPRING}
                    className={`relative w-full text-left rounded-2xl bg-gradient-to-r ${c.gradient} p-4 text-white shadow-lg cursor-pointer ${
                      idx > 0 ? '-mt-8' : ''
                    } ${isSelected ? 'z-20 ring-2 ring-white/50' : 'z-10 opacity-95'}`}
                  >
                    <div className="flex items-center justify-between text-xs opacity-90">
                      <span className="font-extrabold tracking-wider">{c.brand}</span>
                      <span className="font-mono-num">{c.digits}</span>
                    </div>
                    <div className="mt-2.5 flex items-baseline justify-between gap-2">
                      <span className="text-xs text-white/80">{c.label}</span>
                      <span className="text-base font-extrabold font-mono-num tabular-nums">
                        {c.amount}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>

          {/* Right Multi-Profile Workspace Entry */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...WORTHFUL_SPRING, delay: 0.06 }}
            className="lg:col-span-6 bento-card p-6 sm:p-8 flex flex-col justify-between space-y-6"
          >
            <div>
              <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Tanpa Login Google
              </p>
              <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-neutral-950 dark:text-white leading-tight text-balance">
                {unlockTarget
                  ? `Buka Profil ${unlockTarget.name}`
                  : mode === 'create'
                    ? 'Buat Ruang Keuangan Pribadi'
                    : 'Pilih Profil Individu'}
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                {unlockTarget
                  ? 'Masukkan PIN profil untuk membuka catatan transaksi dan E-Bill pribadi Anda.'
                  : 'Setiap individu memiliki buku kas, dompet, portofolio, dan E-Bill yang tersimpan terpisah langsung di perangkat Anda.'}
              </p>
            </div>

            {unlockTarget ? (
              <form onSubmit={(e) => void handleUnlockSubmit(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1.5">
                    PIN Profil
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="password"
                      inputMode="numeric"
                      autoFocus
                      required
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Masukkan PIN profil"
                      className="w-full pl-10 pr-3.5 py-3 text-sm bg-neutral-100/80 dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] rounded-2xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-white"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {errorMsg}
                  </p>
                )}

                <div className="flex items-center gap-2.5">
                  {profiles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setUnlockTarget(null);
                        setPinInput('');
                        setErrorMsg('');
                      }}
                      className="px-4 py-3 text-xs font-bold rounded-2xl border border-black/[0.08] dark:border-white/[0.1] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.06] cursor-pointer"
                    >
                      Pilih Profil Lain
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold rounded-2xl bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <span>{busy ? 'Membuka…' : 'Masuk Dashboard'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            ) : mode === 'list' && profiles.length > 0 ? (
              <div className="space-y-3">
                <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                  {profiles.map((p) => {
                    const initials =
                      p.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((w) => w[0]?.toUpperCase() || '')
                        .join('') || 'P';
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={busy}
                        onClick={() => void handleChooseProfile(p)}
                        className="w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-black/[0.07] dark:border-white/[0.09] bg-neutral-50/80 dark:bg-white/[0.04] hover:bg-neutral-100 dark:hover:bg-white/[0.08] transition-colors text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl text-white text-xs font-extrabold flex items-center justify-center shrink-0"
                            style={{ backgroundColor: p.color || PROFILE_COLORS[0] }}
                          >
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <span className="text-sm font-bold text-neutral-950 dark:text-white block truncate">
                              {p.name}
                            </span>
                            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              {p.pinHash ? 'Dilindungi PIN' : 'Ketuk untuk langsung masuk'}
                            </span>
                          </div>
                        </div>
                        {p.pinHash ? (
                          <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
                        ) : (
                          <ArrowRight className="w-4 h-4 text-neutral-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {errorMsg && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {errorMsg}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('create');
                      setErrorMsg('');
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold rounded-2xl bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    Tambah Profil Baru
                  </button>

                  <button
                    type="button"
                    onClick={() => backupInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold rounded-2xl border border-black/[0.08] dark:border-white/[0.1] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    Pulihkan Backup (.json)
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleCreateSubmit(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1.5">
                    Nama Individu / Profil *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="cth. Helmi, Sinta, atau Pribadi"
                    className="w-full px-3.5 py-2.5 text-sm bg-neutral-100/80 dark:bg-white/[0.06] border border-black/[0.07] dark:border-white/[0.1] rounded-2xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1.5">
                      Warna Profil
                    </label>
                    <div className="flex items-center gap-2 py-1">
                      {PROFILE_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setColor(c)}
                          aria-label={`Pilih warna ${c}`}
                          className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                            color === c
                              ? 'scale-110 ring-2 ring-offset-2 ring-neutral-950 dark:ring-white dark:ring-offset-[#121215]'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-1.5">
                      PIN Keamanan (Opsional)
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={8}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      placeholder="Kosongkan jika tanpa PIN"
                      className="w-full px-3 py-2 text-xs bg-neutral-100/80 dark:bg-white/[0.06] border border-black/[0.07] dark:border-white/[0.1] rounded-xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-white"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {errorMsg}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {profiles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('list');
                        setErrorMsg('');
                      }}
                      className="px-4 py-3 text-xs font-bold rounded-2xl border border-black/[0.08] dark:border-white/[0.1] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.06] cursor-pointer"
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
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold rounded-2xl bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{busy ? 'Menyiapkan…' : 'Masuk Dashboard'}</span>
                  </motion.button>
                </div>

                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Atau pulihkan dari file Backup Profil (.json)
                </button>
              </form>
            )}

            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleBackupUpload}
            />

            <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2 text-xs text-neutral-500 dark:text-neutral-400">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Setiap orang yang membuka link ini mendapat ruang penyimpanan terpisah, dan bisa berpindah antar profil atau mencadangkan data lewat menu Profil.
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
};
