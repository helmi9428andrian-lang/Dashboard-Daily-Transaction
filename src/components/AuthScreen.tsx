import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { motion } from 'motion/react';
import { Moon, ShieldCheck, Sun } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { WORTHFUL_CARD_SPRING, WORTHFUL_SPRING } from './WorthfulPrimitives';

interface AuthScreenProps {
  isDark: boolean;
  onToggleDark: () => void;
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

export const AuthScreen: React.FC<AuthScreenProps> = ({ isDark, onToggleDark }) => {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeCardIdx, setActiveCardIdx] = useState<number>(2);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setErrorMsg('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Login dibatalkan sebelum selesai.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg(
          'Pop-up login diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setErrorMsg(
          `Domain "${host}" belum didaftarkan di Firebase Authentication (Authorized Domains). Tambahkan domain ini di Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else {
        setErrorMsg('Gagal masuk dengan Google. Silakan coba lagi.');
      }
    } finally {
      setSigningIn(false);
    }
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
                Seluruh kartu, kalender belanja, dan aset dalam satu aplikasi.
              </h2>
            </div>

            {/* Interactive Apple-Wallet card deck preview */}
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

          {/* Right Sign-in Panel */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...WORTHFUL_SPRING, delay: 0.06 }}
            className="lg:col-span-6 bento-card p-6 sm:p-8 flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Ruang Kerja Pribadi
              </p>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-neutral-950 dark:text-white leading-tight text-balance">
                Masuk ke Akun 101Financial Anda
              </h1>
              <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                Setiap akun Google memiliki buku kas, kartu dompet, kalender belanja, serta portofolio saham dan valas BNI e-Rate yang terpisah secara pribadi.
              </p>
            </div>

            <div className="my-8">
              <motion.button
                type="button"
                whileHover={{ scale: 1.015 }}
                whileTap={{ scale: 0.98 }}
                transition={WORTHFUL_SPRING}
                onClick={() => void handleGoogleSignIn()}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-3 px-4 py-3.5 text-sm font-bold rounded-2xl bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 disabled:opacity-60 transition-colors"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
                  />
                  <path
                    fill="#34A853"
                    d="M3.5 7.4l3.2 2.3C7.6 7.9 9.6 6.6 12 6.6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 8.3 2.4 5.1 4.5 3.5 7.4z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M12 21.6c2.5 0 4.6-.8 6.2-2.3l-2.9-2.4c-.8.6-1.9 1-3.3 1-2.5 0-4.6-1.7-5.4-4l-3.2 2.5C5 19.4 8.2 21.6 12 21.6z"
                  />
                  <path
                    fill="#4285F4"
                    d="M21.2 12.2c0-.6-.1-1.2-.2-1.8H12v3.9h5.4c-.3 1.4-1.1 2.5-2.1 3.2l2.9 2.4c1.7-1.6 3-4.1 3-7.7z"
                  />
                </svg>
                <span>{signingIn ? 'Menghubungkan ke Google…' : 'Lanjutkan dengan Google'}</span>
              </motion.button>

              {errorMsg && (
                <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400 leading-relaxed">
                  {errorMsg}
                </p>
              )}
            </div>

            <div className="pt-5 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2 text-xs text-neutral-500 dark:text-neutral-400">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Data transaksi tersimpan pribadi per akun Google Anda, lengkap dengan impor Excel/CSV serta laporan PDF.
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
};
