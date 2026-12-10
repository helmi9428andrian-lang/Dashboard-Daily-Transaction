import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDateLabel, formatMonthLabel, todayISO } from '../utils/format';
import { WORTHFUL_SPRING } from './WorthfulPrimitives';

interface WorthfulDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (nextISO: string) => void;
  id?: string;
}

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function offsetISO(baseISO: string, deltaDays: number): string {
  const d = new Date(`${baseISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export const WorthfulDatePicker: React.FC<WorthfulDatePickerProps> = ({
  value,
  onChange,
  id,
}) => {
  const today = todayISO();
  const yesterday = offsetISO(today, -1);
  const safeValue = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : today;

  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(safeValue.slice(0, 7));
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setViewMonth(safeValue.slice(0, 7));
    }
  }, [open, safeValue]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const shiftMonth = (delta: number) => {
    const [y, m] = viewMonth.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setViewMonth(d.toISOString().slice(0, 7));
  };

  const daysGrid = useMemo(() => {
    const [y, m] = viewMonth.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const startDow = (first.getUTCDay() + 6) % 7; // Mon=0..Sun=6
    const cells: (null | { day: number; iso: string })[] = [];
    for (let i = 0; i < startDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        iso: `${viewMonth}-${String(d).padStart(2, '0')}`,
      });
    }
    return cells;
  }, [viewMonth]);

  const displayLabel =
    safeValue === today
      ? `Hari ini · ${formatDateLabel(safeValue)}`
      : safeValue === yesterday
        ? `Kemarin · ${formatDateLabel(safeValue)}`
        : formatDateLabel(safeValue);

  const pickDate = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`w-full flex items-center justify-between gap-2 bg-neutral-100/80 dark:bg-white/[0.05] border rounded-2xl px-3.5 py-2.5 text-sm text-left transition-all ${
          open
            ? 'border-neutral-950 dark:border-white ring-2 ring-neutral-900/15 dark:ring-white/20'
            : 'border-black/[0.07] dark:border-white/[0.1] hover:bg-neutral-200/60 dark:hover:bg-white/[0.08]'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <CalendarDays className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0" />
          <span className="font-semibold text-neutral-950 dark:text-white truncate">
            {displayLabel}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-neutral-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={WORTHFUL_SPRING}
            role="dialog"
            aria-label="Pilih tanggal transaksi"
            className="absolute left-0 top-full mt-2 z-50 w-[290px] sm:w-[306px] rounded-[22px] bg-white dark:bg-[#1B1B21] border border-black/[0.09] dark:border-white/[0.14] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.28)] dark:shadow-[0_24px_56px_-10px_rgba(0,0,0,0.8)] p-3.5"
          >
            {/* Compact Month Header */}
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Bulan sebelumnya"
                className="p-1.5 rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.08] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-extrabold tracking-tight text-neutral-950 dark:text-white">
                {formatMonthLabel(viewMonth)}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Bulan berikutnya"
                className="p-1.5 rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.08] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Weekday labels */}
            <div className="grid grid-cols-7 gap-1 mb-1">
              {WEEKDAYS.map((w) => (
                <div
                  key={w}
                  className="text-center text-[10px] font-semibold text-neutral-400 dark:text-neutral-500 py-0.5"
                >
                  {w}
                </div>
              ))}
            </div>

            {/* Compact Day Grid */}
            <div className="grid grid-cols-7 gap-1">
              {daysGrid.map((cell, idx) => {
                if (!cell) {
                  return <div key={`pad-${idx}`} className="h-8" />;
                }
                const isSelected = cell.iso === safeValue;
                const isToday = cell.iso === today;
                return (
                  <motion.button
                    key={cell.iso}
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => pickDate(cell.iso)}
                    className={`h-8 w-full rounded-xl text-xs font-mono-num tabular-nums flex flex-col items-center justify-center transition-colors relative ${
                      isSelected
                        ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 font-bold shadow-xs'
                        : isToday
                          ? 'bg-neutral-100 dark:bg-white/[0.1] text-neutral-950 dark:text-white font-bold ring-1 ring-neutral-950/20 dark:ring-white/30'
                          : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.08] font-medium'
                    }`}
                  >
                    <span>{cell.day}</span>
                  </motion.button>
                );
              })}
            </div>

            {/* Quick Presets */}
            <div className="mt-2.5 pt-2.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => pickDate(today)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    safeValue === today
                      ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950'
                      : 'bg-neutral-100 dark:bg-white/[0.07] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/80 dark:hover:bg-white/[0.12]'
                  }`}
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => pickDate(yesterday)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    safeValue === yesterday
                      ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950'
                      : 'bg-neutral-100 dark:bg-white/[0.07] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/80 dark:hover:bg-white/[0.12]'
                  }`}
                >
                  Kemarin
                </button>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-2 py-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              >
                Tutup
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
