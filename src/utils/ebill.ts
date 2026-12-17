import type { BillFrequency, EBill } from '../types/finance';
import { lastDayOfMonth, pad2, todayISO } from './format';

export const MAX_BILL_DUE_DAY = 30;

/**
 * Ensures an E-Bill due date never falls on the 31st of a month.
 * Day 31 is moved earlier to day 30; all other valid dates (1–30) stay unchanged.
 */
export function normalizeBillDueDateISO(dateISO: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return dateISO;
  const day = parseInt(dateISO.slice(8, 10), 10);
  if (day === 31) {
    return `${dateISO.slice(0, 7)}-${pad2(MAX_BILL_DUE_DAY)}`;
  }
  return dateISO;
}

export function isDay31ISO(dateISO: string): boolean {
  return /^\d{4}-\d{2}-31$/.test(dateISO);
}

/**
 * Extracts the preferred recurring day-of-month (1–30), capping 31 at 30.
 */
export function resolveBillAnchorDay(dueDate: string, anchorDay?: number): number {
  if (typeof anchorDay === 'number' && Number.isFinite(anchorDay)) {
    const rounded = Math.round(anchorDay);
    if (rounded >= 1 && rounded <= 31) return Math.min(rounded, MAX_BILL_DUE_DAY);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    const parsed = parseInt(dueDate.slice(8, 10), 10);
    if (parsed >= 1 && parsed <= 31) return Math.min(parsed, MAX_BILL_DUE_DAY);
  }
  return 1;
}

/**
 * Builds a valid YYYY-MM-DD in (year, month 1..12) for a bill's preferred day,
 * keeping the exact day except 31 -> 30 (and capping to shorter months like Feb 28/29).
 */
export function formatBillDateForMonth(
  year: number,
  month: number,
  preferredDay: number,
  daysInMonth?: number
): string {
  const ym = `${year}-${pad2(month)}`;
  const monthMax =
    daysInMonth ?? (parseInt(lastDayOfMonth(ym).slice(8, 10), 10) || 28);
  const effectiveDay = Math.min(Math.max(1, preferredDay), MAX_BILL_DUE_DAY, monthMax);
  return `${ym}-${pad2(effectiveDay)}`;
}

/**
 * Computes the next cycle's due date for a recurring E-Bill.
 * Preserves anchorDay (1–30) so monthly/yearly bills return to their scheduled day
 * after shorter months like February, while never landing on day 31.
 */
export function advanceBillDueDateISO(
  dueDate: string,
  freq: BillFrequency,
  anchorDay?: number
): string {
  const parts = dueDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return normalizeBillDueDateISO(todayISO());
  }
  const [y, m, d] = parts;
  const targetDay = resolveBillAnchorDay(dueDate, anchorDay);

  if (freq === 'weekly') {
    const dt = new Date(Date.UTC(y, m - 1, d + 7));
    return normalizeBillDueDateISO(dt.toISOString().slice(0, 10));
  }
  if (freq === 'monthly') {
    const nextMonthIdx = m; // 0-indexed next month relative to (m - 1)
    const targetY = y + Math.floor(nextMonthIdx / 12);
    const targetM = (nextMonthIdx % 12) + 1;
    return formatBillDateForMonth(targetY, targetM, targetDay);
  }
  if (freq === 'yearly') {
    return formatBillDateForMonth(y + 1, m, targetDay);
  }
  return normalizeBillDueDateISO(dueDate);
}

export interface PeriodBillItem {
  bill: EBill;
  date: string;
  paid: boolean;
}

export interface PeriodBillSummary {
  total: number;
  paidTotal: number;
  unpaidTotal: number;
  count: number;
  paidCount: number;
  unpaidCount: number;
  items: PeriodBillItem[];
}

const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;

/**
 * Summarizes E-Bill occurrences (paid and unpaid/projected recurring) within [fromISO, toISO].
 * Respects the day-31 -> day-30 rule and preserves recurring anchorDay across shorter months.
 */
export function summarizeBillsForPeriod(
  bills: EBill[],
  fromISO: string,
  toISO: string
): PeriodBillSummary {
  const empty: PeriodBillSummary = {
    total: 0,
    paidTotal: 0,
    unpaidTotal: 0,
    count: 0,
    paidCount: 0,
    unpaidCount: 0,
    items: [],
  };
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(fromISO) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(toISO) ||
    fromISO > toISO
  ) {
    return empty;
  }

  const fromMs = new Date(`${fromISO}T00:00:00Z`).getTime();
  const toMs = new Date(`${toISO}T00:00:00Z`).getTime();
  const fromYear = parseInt(fromISO.slice(0, 4), 10);
  const fromMonth = parseInt(fromISO.slice(5, 7), 10);
  const toYear = parseInt(toISO.slice(0, 4), 10);
  const toMonth = parseInt(toISO.slice(5, 7), 10);
  const fromMonthTotal = fromYear * 12 + (fromMonth - 1);
  const toMonthTotal = toYear * 12 + (toMonth - 1);

  const items: PeriodBillItem[] = [];
  const seen = new Set<string>();
  const push = (bill: EBill, date: string, paid: boolean) => {
    const key = `${bill.id}|${date}|${paid ? 1 : 0}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push({ bill, date, paid });
  };

  for (const bill of bills) {
    if (!bill.dueDate || bill.dueDate.length < 10 || bill.amount <= 0) continue;
    const dueDate = normalizeBillDueDateISO(bill.dueDate);

    if (bill.status === 'paid') {
      if (dueDate >= fromISO && dueDate <= toISO) {
        push(bill, dueDate, true);
      }
      continue;
    }

    // Count recurring cycle already paid inside this window after dueDate advanced forward
    const lastPaid =
      bill.lastPaidDate && /^\d{4}-\d{2}-\d{2}$/.test(bill.lastPaidDate)
        ? bill.lastPaidDate
        : '';
    if (
      lastPaid &&
      lastPaid >= fromISO &&
      lastPaid <= toISO &&
      bill.frequency !== 'once' &&
      dueDate > lastPaid
    ) {
      if (bill.frequency === 'monthly' && dueDate.slice(0, 7) !== lastPaid.slice(0, 7)) {
        push(bill, lastPaid, true);
      } else if (bill.frequency === 'yearly' && dueDate.slice(0, 4) !== lastPaid.slice(0, 4)) {
        push(bill, lastPaid, true);
      } else if (bill.frequency === 'weekly') {
        push(bill, lastPaid, true);
      }
    }

    if (bill.frequency === 'once') {
      if (dueDate >= fromISO && dueDate <= toISO) {
        push(bill, dueDate, false);
      }
      continue;
    }

    const dueYear = parseInt(dueDate.slice(0, 4), 10);
    const dueMonth = parseInt(dueDate.slice(5, 7), 10);
    const anchorDay = resolveBillAnchorDay(dueDate, bill.anchorDay);

    if (bill.frequency === 'monthly') {
      const dueMonthTotal = dueYear * 12 + (dueMonth - 1);
      if (dueMonthTotal > toMonthTotal) continue;
      if (dueDate >= fromISO && dueDate <= toISO) {
        push(bill, dueDate, false);
      }
      const startTotal = Math.max(dueMonthTotal + 1, fromMonthTotal);
      const endTotal = Math.min(toMonthTotal, startTotal + 120);
      for (let mt = startTotal; mt <= endTotal; mt++) {
        const y = Math.floor(mt / 12);
        const m = (mt % 12) + 1;
        const iso = formatBillDateForMonth(y, m, anchorDay);
        if (iso >= fromISO && iso <= toISO) {
          push(bill, iso, false);
        }
      }
    } else if (bill.frequency === 'yearly') {
      if (dueYear > toYear) continue;
      if (dueDate >= fromISO && dueDate <= toISO) {
        push(bill, dueDate, false);
      }
      const startY = Math.max(dueYear + 1, fromYear);
      const endY = Math.min(toYear, startY + 20);
      for (let y = startY; y <= endY; y++) {
        const iso = formatBillDateForMonth(y, dueMonth, anchorDay);
        if (iso >= fromISO && iso <= toISO) {
          push(bill, iso, false);
        }
      }
    } else if (bill.frequency === 'weekly') {
      const startMs = new Date(`${dueDate}T00:00:00Z`).getTime();
      if (!Number.isFinite(startMs)) continue;
      if (dueDate >= fromISO && dueDate <= toISO) {
        push(bill, dueDate, false);
      }
      const stepsToSkip =
        startMs < fromMs ? Math.max(1, Math.ceil((fromMs - startMs) / WEEK_MS)) : 1;
      let cursorMs = startMs + stepsToSkip * WEEK_MS;
      let guard = 0;
      while (cursorMs <= toMs + DAY_MS && guard < 120) {
        const iso = normalizeBillDueDateISO(new Date(cursorMs).toISOString().slice(0, 10));
        if (iso >= fromISO && iso <= toISO) {
          push(bill, iso, false);
        }
        cursorMs += WEEK_MS;
        guard++;
      }
    }
  }

  items.sort((a, b) => a.date.localeCompare(b.date) || a.bill.title.localeCompare(b.bill.title));

  let paidTotal = 0;
  let unpaidTotal = 0;
  let paidCount = 0;
  let unpaidCount = 0;
  for (const item of items) {
    if (item.paid) {
      paidTotal += item.bill.amount;
      paidCount += 1;
    } else {
      unpaidTotal += item.bill.amount;
      unpaidCount += 1;
    }
  }

  return {
    total: paidTotal + unpaidTotal,
    paidTotal,
    unpaidTotal,
    count: items.length,
    paidCount,
    unpaidCount,
    items,
  };
}
