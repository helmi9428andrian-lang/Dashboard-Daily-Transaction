import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, CreditCard, Trash2, X } from 'lucide-react';
import type {
  AccountGroup,
  AccountTemplateItem,
  CardSurfacePattern,
  LuxuryCardFinish,
} from '../types/finance';
import {
  getBankCardVisualTheme,
  LUXURY_CARD_FINISHES,
} from '../utils/financeEngine';
import { formatRp } from '../utils/format';
import {
  AnimatedNumber,
  WORTHFUL_CARD_SPRING,
  WORTHFUL_SHEET_SPRING,
  WORTHFUL_SPRING,
} from './WorthfulPrimitives';

export const EmvChipSvg: React.FC<{ tone: 'gold' | 'silver'; compact?: boolean }> = ({
  tone,
  compact = false,
}) => {
  const gradId = tone === 'gold' ? 'emvGoldGrad' : 'emvSilverGrad';
  const strokeColor = tone === 'gold' ? '#785A28' : '#525866';
  return (
    <svg
      viewBox="0 0 36 26"
      aria-hidden="true"
      className={compact ? 'w-7 h-5 shrink-0' : 'w-9 h-6.5 shrink-0'}
    >
      <defs>
        <linearGradient id="emvGoldGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F6E2B3" />
          <stop offset="48%" stopColor="#D4AF6A" />
          <stop offset="100%" stopColor="#A67C37" />
        </linearGradient>
        <linearGradient id="emvSilverGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F4F6FA" />
          <stop offset="50%" stopColor="#CBD2DE" />
          <stop offset="100%" stopColor="#949EAE" />
        </linearGradient>
      </defs>
      <rect
        x="0.75"
        y="0.75"
        width="34.5"
        height="24.5"
        rx="4.5"
        fill={`url(#${gradId})`}
        stroke={strokeColor}
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <path
        d="M12 1V25M24 1V25M1 9H12M24 9H35M1 17H12M24 17H35M12 13H24"
        stroke={strokeColor}
        strokeOpacity="0.42"
        strokeWidth="0.9"
        fill="none"
      />
    </svg>
  );
};

export const ContactlessGlyph: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M7.2 7.2a4 4 0 0 1 0 5.6M10.1 4.9a7.2 7.2 0 0 1 0 10.2M13 2.8a10.2 10.2 0 0 1 0 14.4"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const LuxuryCardSurfaceOverlay: React.FC<{
  accentLine?: string;
  pattern?: CardSurfacePattern;
  isLight?: boolean;
}> = ({ accentLine = 'border-white/20', pattern = 'arcs', isLight = false }) => {
  const strokeCls = isLight ? 'text-neutral-900 opacity-[0.075]' : 'text-white opacity-[0.1]';
  return (
    <>
      {/* Subtle satin metallic inner rim */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-[inherit] border ${accentLine}`}
      />
      {/* Soft top-left specular metallic sheen */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -top-24 -left-20 w-72 h-72 rounded-full blur-2xl ${
          isLight ? 'bg-white/70' : 'bg-white/[0.11]'
        }`}
      />
      {/* Bespoke geometric motif per finish */}
      {pattern === 'arcs' && (
        <svg
          viewBox="0 0 200 140"
          aria-hidden="true"
          className={`pointer-events-none absolute right-0 bottom-0 w-44 h-32 ${strokeCls}`}
        >
          <circle cx="170" cy="130" r="42" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="170" cy="130" r="64" fill="none" stroke="currentColor" strokeWidth="0.9" />
          <circle cx="170" cy="130" r="88" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <circle cx="170" cy="130" r="112" fill="none" stroke="currentColor" strokeWidth="0.7" />
        </svg>
      )}
      {pattern === 'waves' && (
        <svg
          viewBox="0 0 240 120"
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 w-full h-28 ${strokeCls}`}
          preserveAspectRatio="none"
        >
          <path d="M0 78 C 55 46, 115 104, 180 68 C 205 55, 224 58, 240 66" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path d="M0 94 C 65 62, 125 116, 192 80 C 214 68, 228 72, 240 79" fill="none" stroke="currentColor" strokeWidth="1" />
          <path d="M0 110 C 75 78, 138 124, 204 94 C 222 86, 232 88, 240 93" fill="none" stroke="currentColor" strokeWidth="0.85" />
        </svg>
      )}
      {pattern === 'rings' && (
        <svg
          viewBox="0 0 220 150"
          aria-hidden="true"
          className={`pointer-events-none absolute -right-4 -top-4 w-48 h-36 ${strokeCls}`}
        >
          <circle cx="150" cy="48" r="24" fill="none" stroke="currentColor" strokeWidth="1.1" />
          <circle cx="150" cy="48" r="44" fill="none" stroke="currentColor" strokeWidth="0.9" strokeDasharray="4 4" />
          <circle cx="150" cy="48" r="66" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <circle cx="116" cy="86" r="34" fill="none" stroke="currentColor" strokeWidth="0.85" />
        </svg>
      )}
      {pattern === 'prism' && (
        <svg
          viewBox="0 0 220 140"
          aria-hidden="true"
          className={`pointer-events-none absolute right-0 inset-y-0 h-full w-48 ${strokeCls}`}
        >
          <polygon points="150,8 220,70 150,132 96,70" fill="none" stroke="currentColor" strokeWidth="1" />
          <polygon points="178,24 224,70 178,116 132,70" fill="none" stroke="currentColor" strokeWidth="0.85" />
          <line x1="96" y1="70" x2="220" y2="70" stroke="currentColor" strokeWidth="0.7" />
        </svg>
      )}
      {pattern === 'linen' && (
        <svg
          viewBox="0 0 240 140"
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 w-full h-full ${strokeCls}`}
          preserveAspectRatio="none"
        >
          {[18, 36, 54, 72, 90, 108, 126].map((y) => (
            <line key={y} x1="0" y1={y} x2="240" y2={y - 16} stroke="currentColor" strokeWidth="0.7" />
          ))}
        </svg>
      )}
      {pattern === 'mesh' && (
        <svg
          viewBox="0 0 200 140"
          aria-hidden="true"
          className={`pointer-events-none absolute right-0 bottom-0 w-44 h-32 ${strokeCls}`}
        >
          <circle cx="148" cy="96" r="56" fill="currentColor" fillOpacity="0.32" />
          <circle cx="176" cy="54" r="38" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="118" cy="116" r="28" fill="none" stroke="currentColor" strokeWidth="0.9" />
        </svg>
      )}
    </>
  );
};

interface WalletCardModalProps {
  open: boolean;
  editingWallet: AccountTemplateItem | null;
  existingNames: string[];
  onSave: (item: AccountTemplateItem, previousName?: string) => void;
  onDelete?: (name: string) => void;
  onClose: () => void;
}

const QUICK_WALLET_PRESETS: { name: string; group: AccountGroup }[] = [
  { name: 'BCA Prioritas', group: 'Bank' },
  { name: 'Mandiri', group: 'Bank' },
  { name: 'BNI', group: 'Bank' },
  { name: 'BRI', group: 'Bank' },
  { name: 'Bank Jago', group: 'Bank' },
  { name: 'SeaBank', group: 'Bank' },
  { name: 'GoPay', group: 'E-Wallet' },
  { name: 'OVO', group: 'E-Wallet' },
  { name: 'Dana', group: 'E-Wallet' },
  { name: 'Dompet Tunai', group: 'Tunai' },
];

const ACCOUNT_GROUPS: AccountGroup[] = ['Bank', 'E-Wallet', 'Tunai', 'Investasi', 'Lainnya'];

function formatNumericInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

function parseNumericInput(formatted: string): number {
  const digits = formatted.replace(/\D/g, '');
  if (!digits) return 0;
  return Math.min(100_000_000_000_000, parseInt(digits, 10) || 0);
}

export const WalletCardModal: React.FC<WalletCardModalProps> = ({
  open,
  editingWallet,
  existingNames,
  onSave,
  onDelete,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [group, setGroup] = useState<AccountGroup>('Bank');
  const [cardFinish, setCardFinish] = useState<LuxuryCardFinish>('obsidian-gold');
  const [last4, setLast4] = useState('');
  const [balanceText, setBalanceText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    if (editingWallet) {
      setName(editingWallet.name);
      setGroup(editingWallet.group);
      setCardFinish(editingWallet.cardFinish || 'auto');
      setLast4(editingWallet.last4 || '');
      setBalanceText(
        editingWallet.initialBalance && editingWallet.initialBalance > 0
          ? editingWallet.initialBalance.toLocaleString('id-ID')
          : ''
      );
    } else {
      setName('');
      setGroup('Bank');
      setCardFinish('obsidian-gold');
      setLast4('');
      setBalanceText('');
    }
  }, [open, editingWallet]);

  const previewName = name.trim() || 'Nama Dompet Baru';
  const previewBalance = parseNumericInput(balanceText);
  const previewTheme = getBankCardVisualTheme(
    previewName,
    group === 'Investasi',
    cardFinish,
    last4.length === 4 ? last4 : undefined,
    group
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMsg('Masukkan nama dompet atau rekening terlebih dahulu.');
      return;
    }

    const lower = cleanName.toLowerCase();
    const isDuplicate = existingNames.some(
      (n) =>
        n.toLowerCase() === lower &&
        (!editingWallet || editingWallet.name.toLowerCase() !== lower)
    );
    if (isDuplicate) {
      setErrorMsg(`Dompet "${cleanName}" sudah ada di daftar Anda.`);
      return;
    }

    if (last4.trim() && !/^\d{4}$/.test(last4.trim())) {
      setErrorMsg('4 digit kartu harus terdiri dari tepat 4 angka.');
      return;
    }

    const initialBalance = parseNumericInput(balanceText);
    const payload: AccountTemplateItem = {
      name: cleanName.slice(0, 80),
      group,
      cardFinish: cardFinish === 'auto' ? undefined : cardFinish,
      last4: last4.trim().length === 4 ? last4.trim() : undefined,
      initialBalance: initialBalance > 0 ? initialBalance : undefined,
      customCard: true,
      createdAt: editingWallet?.createdAt || new Date().toISOString(),
    };

    onSave(payload, editingWallet?.name);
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
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={editingWallet ? 'Atur Kartu Dompet' : 'Tambah Kartu Dompet Baru'}
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={WORTHFUL_SHEET_SPRING}
            className="relative z-10 w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-white dark:bg-[#131317] border border-black/[0.06] dark:border-white/[0.08] shadow-2xl p-5 sm:p-6 space-y-5"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-neutral-950 dark:bg-amber-200/15 text-amber-200 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <CreditCard className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold tracking-tight text-neutral-950 dark:text-white">
                    {editingWallet ? 'Atur Kartu Dompet' : 'Tambah Dompet & Kartu'}
                  </h2>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Tersimpan permanen di profil Anda dan tampil langsung di dek kartu.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup jendela tambah dompet"
                className="p-2 rounded-full text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Luxury Metal Card Preview */}
            <motion.div
              key={`${cardFinish}-${group}-${previewTheme.gradient}`}
              initial={{ opacity: 0.85, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={WORTHFUL_CARD_SPRING}
              className={`relative overflow-hidden rounded-[26px] bg-gradient-to-br ${previewTheme.gradient} p-5 sm:p-6 ${
                previewTheme.isLight ? 'text-neutral-950' : 'text-white'
              } shadow-[0_22px_48px_-14px_rgba(0,0,0,0.36)] luxury-card-sheen`}
            >
              <LuxuryCardSurfaceOverlay
                accentLine={previewTheme.accentLine}
                pattern={previewTheme.pattern}
                isLight={previewTheme.isLight}
              />

              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <EmvChipSvg tone={previewTheme.chipTone} />
                  <div>
                    <div
                      className={`text-xs font-extrabold tracking-[0.14em] ${
                        previewTheme.isLight ? 'text-neutral-950' : 'text-white/95'
                      }`}
                    >
                      {previewTheme.brandLabel}
                    </div>
                    <div
                      className={`text-[10px] font-medium tracking-[0.18em] mt-0.5 ${
                        previewTheme.isLight ? 'text-neutral-500' : 'text-amber-100/75'
                      }`}
                    >
                      {previewTheme.tierLabel}
                    </div>
                  </div>
                </div>
                <div
                  className={`flex items-center gap-2 ${
                    previewTheme.isLight ? 'text-neutral-600' : 'text-white/70'
                  }`}
                >
                  <span className="text-xs font-mono-num tabular-nums tracking-widest">
                    •••• {previewTheme.maskedDigits}
                  </span>
                  <ContactlessGlyph className="w-4 h-4 opacity-80" />
                </div>
              </div>

              <div className="relative z-10 mt-6 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <div
                    className={`text-[11px] truncate ${
                      previewTheme.isLight ? 'text-neutral-500' : 'text-white/65'
                    }`}
                  >
                    {previewTheme.groupLabel}
                  </div>
                  <div
                    className={`text-sm sm:text-base font-bold truncate mt-0.5 ${
                      previewTheme.isLight ? 'text-neutral-950' : 'text-white'
                    }`}
                  >
                    {previewName}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`text-[10px] ${
                      previewTheme.isLight ? 'text-neutral-500' : 'text-white/60'
                    }`}
                  >
                    Saldo Kartu
                  </div>
                  <div className="text-lg sm:text-xl font-extrabold font-mono-num tabular-nums tracking-tight">
                    <AnimatedNumber
                      value={previewBalance}
                      formatter={formatRp}
                      durationMs={220}
                    />
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Quick Bank/E-Wallet Presets (when creating new) */}
              {!editingWallet && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-2">
                    Pilihan Cepat
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_WALLET_PRESETS.map((preset) => {
                      const active = name.trim().toLowerCase() === preset.name.toLowerCase();
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => {
                            setName(preset.name);
                            setGroup(preset.group);
                            setErrorMsg('');
                          }}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-full border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 border-neutral-950 dark:border-white'
                              : 'bg-neutral-100/80 dark:bg-white/[0.05] border-transparent text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-white/[0.1]'
                          }`}
                        >
                          {preset.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Wallet Name */}
              <div>
                <label
                  htmlFor="wallet-name-input"
                  className="block text-xs font-bold text-neutral-800 dark:text-neutral-200 mb-1.5"
                >
                  Nama Dompet / Rekening *
                </label>
                <input
                  id="wallet-name-input"
                  type="text"
                  required
                  maxLength={60}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="cth. BCA Prioritas, Bank Jago, atau Tabungan Liburan"
                  className="w-full px-3.5 py-2.5 text-sm bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] rounded-2xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-amber-200"
                />
              </div>

              {/* Group Selector */}
              <div>
                <span className="block text-xs font-bold text-neutral-800 dark:text-neutral-200 mb-1.5">
                  Jenis Dompet
                </span>
                <div className="grid grid-cols-5 gap-1 p-1 rounded-full bg-neutral-100 dark:bg-white/[0.05]">
                  {ACCOUNT_GROUPS.map((grp) => {
                    const active = group === grp;
                    return (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setGroup(grp)}
                        className={`relative py-2 px-1 text-[11px] font-bold rounded-full transition-colors cursor-pointer whitespace-nowrap truncate ${
                          active
                            ? 'text-neutral-950 dark:text-white'
                            : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="luxury-wallet-group-pill"
                            transition={WORTHFUL_SPRING}
                            className="absolute inset-0 rounded-full bg-white dark:bg-[#24242B] shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{grp}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Opening Balance + Last 4 Digits */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7">
                  <label
                    htmlFor="wallet-balance-input"
                    className="block text-xs font-bold text-neutral-800 dark:text-neutral-200 mb-1.5"
                  >
                    Saldo Awal (Opsional)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-400">
                      Rp
                    </span>
                    <input
                      id="wallet-balance-input"
                      type="text"
                      inputMode="numeric"
                      value={balanceText}
                      onChange={(e) => setBalanceText(formatNumericInput(e.target.value))}
                      placeholder="0"
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm font-mono-num tabular-nums bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] rounded-2xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-amber-200"
                    />
                  </div>
                </div>

                <div className="sm:col-span-5">
                  <label
                    htmlFor="wallet-last4-input"
                    className="block text-xs font-bold text-neutral-800 dark:text-neutral-200 mb-1.5"
                  >
                    4 Digit Kartu (Opsional)
                  </label>
                  <input
                    id="wallet-last4-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={last4}
                    onChange={(e) =>
                      setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="cth. 8824"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-num tabular-nums tracking-widest bg-neutral-100/80 dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/[0.1] rounded-2xl text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-amber-200"
                  />
                </div>
              </div>

              {/* Luxury Metallic Material Picker (12 curated finishes + Auto) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                    Material &amp; Corak Kartu
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                    {cardFinish === 'auto'
                      ? 'Otomatis sesuai bank'
                      : (() => {
                          const found = LUXURY_CARD_FINISHES.find((f) => f.id === cardFinish);
                          return found ? `${found.name} · ${found.subtitle}` : '';
                        })()}
                  </span>
                </div>

                <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
                  {/* Auto Bank theme option */}
                  <button
                    type="button"
                    onClick={() => setCardFinish('auto')}
                    title="Otomatis mengikuti warna bank/e-wallet"
                    className={`group relative h-10 rounded-full border transition-all cursor-pointer flex items-center justify-center text-[10px] font-bold ${
                      cardFinish === 'auto'
                        ? 'border-neutral-950 dark:border-amber-200 ring-2 ring-neutral-950/20 dark:ring-amber-200/30 scale-[1.05]'
                        : 'border-black/[0.08] dark:border-white/[0.12] opacity-85 hover:opacity-100'
                    } bg-gradient-to-br from-[#0D3B7A] via-[#1354B2] to-[#0A4D3C] text-white`}
                  >
                    {cardFinish === 'auto' ? (
                      <Check className="w-4 h-4 text-white" />
                    ) : (
                      <span>Auto</span>
                    )}
                  </button>

                  {LUXURY_CARD_FINISHES.map((finish) => {
                    const selected = cardFinish === finish.id;
                    return (
                      <button
                        key={finish.id}
                        type="button"
                        onClick={() => setCardFinish(finish.id)}
                        title={`${finish.name} — ${finish.subtitle}`}
                        aria-label={`Pilih material ${finish.name}`}
                        style={{ background: finish.swatch }}
                        className={`relative h-10 rounded-full border transition-all cursor-pointer flex items-center justify-center ${
                          selected
                            ? 'border-neutral-950 dark:border-amber-200 ring-2 ring-neutral-950/25 dark:ring-amber-200/35 scale-[1.06]'
                            : 'border-black/[0.1] dark:border-white/[0.14] opacity-90 hover:opacity-100'
                        }`}
                      >
                        {selected && (
                          <Check
                            className={`w-4 h-4 drop-shadow-xs ${
                              finish.isLight ? 'text-neutral-950' : 'text-amber-100'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {errorMsg}
                </p>
              )}

              {/* Footer Buttons */}
              <div className="pt-2 flex items-center justify-between gap-2.5">
                {editingWallet && onDelete ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(editingWallet.name);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold rounded-full border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2.5 text-xs font-bold rounded-full border border-black/[0.08] dark:border-white/[0.1] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Batal
                  </button>
                )}

                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  transition={WORTHFUL_SPRING}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold rounded-full bg-neutral-950 hover:bg-neutral-800 dark:bg-amber-100 dark:hover:bg-white text-white dark:text-neutral-950 shadow-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {editingWallet ? 'Simpan Perubahan Kartu' : 'Simpan Kartu Dompet'}
                  </span>
                </motion.button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
