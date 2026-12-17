import React, { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Car,
  Coins,
  Gamepad2,
  Gift,
  HeartPulse,
  Home,
  ShoppingBag,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';

export const WORTHFUL_SPRING = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 28,
  mass: 0.85,
};

export const WORTHFUL_CARD_SPRING = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 24,
  mass: 0.9,
};

export const WORTHFUL_SHEET_SPRING = {
  type: 'spring' as const,
  stiffness: 310,
  damping: 30,
  mass: 0.9,
};

interface AnimatedNumberProps {
  value: number;
  formatter: (val: number) => string;
  className?: string;
  durationMs?: number;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  formatter,
  className = '',
  durationMs = 460,
}) => {
  const [display, setDisplay] = useState<number>(value);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    const startVal = currentRef.current;
    const target = Number.isFinite(value) ? value : 0;
    if (startVal === target) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      // Expo-out settling curve inspired by iOS spring numeric ticks
      const eased = 1 - Math.pow(1 - t, 3.6);
      const next = startVal + (target - startVal) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return <span className={className}>{formatter(Math.round(display))}</span>;
};

export function getWorthfulCategoryMeta(category: string, type: number) {
  const c = (category || '').toLowerCase();
  if (type === 1) {
    if (/gaji|freelance|konsultasi/i.test(c)) {
      return {
        Icon: Briefcase,
        box: 'bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
        tint: '#10B981',
      };
    }
    if (/hadiah|refund|bonus|cashback/i.test(c)) {
      return {
        Icon: Gift,
        box: 'bg-teal-100/90 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300',
        tint: '#14B8A6',
      };
    }
    if (/dividen|bunga|imbal/i.test(c)) {
      return {
        Icon: TrendingUp,
        box: 'bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
        tint: '#059669',
      };
    }
    return {
      Icon: Coins,
      box: 'bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
      tint: '#10B981',
    };
  }
  if (/makan|minum|kopi|kuliner|food/i.test(c)) {
    return {
      Icon: Utensils,
      box: 'bg-orange-100/90 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300',
      tint: '#F97316',
    };
  }
  if (/transport|ojek|bbm|parkir|tol/i.test(c)) {
    return {
      Icon: Car,
      box: 'bg-sky-100/90 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300',
      tint: '#0EA5E9',
    };
  }
  if (/rumah|tinggal|sewa|kos|ipl/i.test(c)) {
    return {
      Icon: Home,
      box: 'bg-violet-100/90 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300',
      tint: '#7C3AED',
    };
  }
  if (/tagihan|utilitas|listrik|internet|pulsa|asuransi/i.test(c)) {
    return {
      Icon: Zap,
      box: 'bg-amber-100/90 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300',
      tint: '#F59E0B',
    };
  }
  if (/belanja|market|pakaian|elektronik/i.test(c)) {
    return {
      Icon: ShoppingBag,
      box: 'bg-pink-100/90 dark:bg-pink-500/20 text-pink-700 dark:text-pink-300',
      tint: '#EC4899',
    };
  }
  if (/sehat|obat|gym|dokter/i.test(c)) {
    return {
      Icon: HeartPulse,
      box: 'bg-rose-100/90 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300',
      tint: '#F43F5E',
    };
  }
  if (/hiburan|game|bioskop|hobi|libur|streaming/i.test(c)) {
    return {
      Icon: Gamepad2,
      box: 'bg-purple-100/90 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300',
      tint: '#8B5CF6',
    };
  }
  if (/keluarga|sosial|donasi|hadiah/i.test(c)) {
    return {
      Icon: Users,
      box: 'bg-teal-100/90 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300',
      tint: '#14B8A6',
    };
  }
  return {
    Icon: Wallet,
    box: 'bg-neutral-100 dark:bg-white/[0.09] text-neutral-700 dark:text-neutral-200',
    tint: '#64748B',
  };
}
