import type {
  AccountGroup,
  AccountTemplateItem,
  AppConfig,
  BillFrequency,
  BillStatus,
  EBill,
  KursMap,
  LuxuryCardFinish,
  Transaction,
  TransactionType,
  UserProfile,
} from '../types/finance';
import { normalizeBillDueDateISO, resolveBillAnchorDay } from '../utils/ebill';
import { DEFAULT_ACCOUNT_TEMPLATES, DEFAULT_KURS } from '../utils/financeEngine';
import { todayISO } from '../utils/format';

export const DEFAULT_WATCHLIST = ['BBCA', 'BBRI', 'BMRI', 'TLKM', 'ASII', 'BRIS'];

export const PROFILE_COLORS = [
  '#10B981', // Emerald
  '#3B82F6', // Blue
  '#8B5CF6', // Violet
  '#F59E0B', // Amber
  '#EC4899', // Pink
  '#111827', // Obsidian
];

const LS_PROFILES_KEY = '101fin_profiles_v1';
const LS_ACTIVE_PROFILE_KEY = '101fin_active_profile_v1';
const LEGACY_TX_KEY = 'artha_transactions_v2';

const VALID_GROUPS: AccountGroup[] = ['Bank', 'E-Wallet', 'Tunai', 'Investasi', 'Lainnya'];
const VALID_FREQUENCIES: BillFrequency[] = ['monthly', 'weekly', 'yearly', 'once'];
const VALID_CARD_FINISHES: LuxuryCardFinish[] = [
  'auto',
  'obsidian-gold',
  'emerald-vault',
  'midnight-sapphire',
  'champagne-bronze',
  'burgundy-velvet',
  'titanium-slate',
  'pearl-platinum',
  'rose-quartz',
  'royal-amethyst',
  'sunset-copper',
  'jade-mist',
  'arctic-cobalt',
];

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function generateLocalId(prefix = 'id'): string {
  const clean = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'id';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${clean}-${Date.now()}-${rand}`;
}

export async function hashProfilePin(profileId: string, pin: string): Promise<string> {
  const normalized = pin.trim();
  if (!normalized) return '';
  const input = `101fin:${profileId}:${normalized}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-HTTPS environments without crypto.subtle
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

export async function verifyProfilePin(profile: UserProfile, pin: string): Promise<boolean> {
  if (!profile.pinHash) return true;
  const computed = await hashProfilePin(profile.id, pin);
  return computed === profile.pinHash;
}

export function makeDefaultConfig(): AppConfig {
  return {
    prices: {},
    kurs: { ...DEFAULT_KURS },
    watchlist: [...DEFAULT_WATCHLIST],
    accountTemplates: [...DEFAULT_ACCOUNT_TEMPLATES],
  };
}

export function sanitizeConfig(cfg: Partial<AppConfig>): AppConfig {
  const prices: Record<string, number> = {};
  if (cfg.prices && typeof cfg.prices === 'object') {
    let count = 0;
    for (const [k, v] of Object.entries(cfg.prices)) {
      if (count >= 100) break;
      const cleanKey = String(k).trim().slice(0, 80);
      if (cleanKey && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        prices[cleanKey] = v;
        count++;
      }
    }
  }

  const kurs: KursMap = {};
  const sourceKurs = cfg.kurs && typeof cfg.kurs === 'object' ? cfg.kurs : DEFAULT_KURS;
  let kCount = 0;
  for (const [code, entry] of Object.entries({ ...DEFAULT_KURS, ...sourceKurs })) {
    if (kCount >= 30) break;
    const cleanCode = String(code).trim().toUpperCase().slice(0, 10);
    if (cleanCode && entry && typeof entry === 'object') {
      kurs[cleanCode] = {
        b: typeof entry.b === 'number' && Number.isFinite(entry.b) ? Math.max(0, entry.b) : 0,
        j: typeof entry.j === 'number' && Number.isFinite(entry.j) ? Math.max(0, entry.j) : 0,
        ts: String(entry.ts || '').slice(0, 80),
      };
      kCount++;
    }
  }

  const watchlist = Array.isArray(cfg.watchlist)
    ? Array.from(
        new Set(
          cfg.watchlist
            .map((s) => String(s).trim().toUpperCase().slice(0, 12))
            .filter(Boolean)
        )
      ).slice(0, 40)
    : [...DEFAULT_WATCHLIST];

  const accountTemplates: AccountTemplateItem[] =
    Array.isArray(cfg.accountTemplates) && cfg.accountTemplates.length > 0
      ? cfg.accountTemplates
          .map((item) => {
            const name = String(item?.name || '').trim().slice(0, 80);
            const rawGroup = String(item?.group || 'Bank') as AccountGroup;
            const group: AccountGroup = VALID_GROUPS.includes(rawGroup) ? rawGroup : 'Lainnya';
            const rawFinish = String(item?.cardFinish || 'auto') as LuxuryCardFinish;
            const cardFinish: LuxuryCardFinish | undefined =
              item?.cardFinish && VALID_CARD_FINISHES.includes(rawFinish)
                ? rawFinish
                : undefined;
            const cleanLast4 = String(item?.last4 || '')
              .replace(/\D/g, '')
              .slice(0, 4);
            const rawInit = Number(item?.initialBalance);
            const initialBalance =
              Number.isFinite(rawInit) && rawInit > 0
                ? Math.min(100_000_000_000_000, Math.round(rawInit))
                : undefined;
            const customCard = item?.customCard === true ? true : undefined;
            const createdAt = item?.createdAt ? String(item.createdAt).slice(0, 40) : undefined;
            const out: AccountTemplateItem = { name, group };
            if (cardFinish && cardFinish !== 'auto') out.cardFinish = cardFinish;
            if (cleanLast4.length === 4) out.last4 = cleanLast4;
            if (initialBalance) out.initialBalance = initialBalance;
            if (customCard) out.customCard = true;
            if (createdAt) out.createdAt = createdAt;
            return out;
          })
          .filter((item) => item.name.length > 0)
          .slice(0, 60)
      : [...DEFAULT_ACCOUNT_TEMPLATES];

  return {
    prices,
    kurs,
    watchlist,
    accountTemplates,
  };
}

function sanitizeDateString(d: string): string {
  const clean = String(d || '').trim().slice(0, 10);
  if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(clean)) return clean;
  return todayISO();
}

export function sanitizeTransactionRecord(
  tx: Partial<Transaction>,
  forcedId?: string
): Transaction {
  const rawType = Number(tx.type);
  const type: TransactionType =
    rawType === 1 || rawType === 2 || rawType === 3 ? rawType : 0;
  const amount = Math.min(100_000_000_000_000, Math.max(1, Math.round(Number(tx.amount) || 1)));
  const id = String(forcedId || tx.id || generateLocalId('tx')).replace(/[^a-zA-Z0-9_-]/g, '') || generateLocalId('tx');

  const base: Transaction = {
    id,
    date: sanitizeDateString(String(tx.date || '')),
    time: String(tx.time || '00:00').trim().slice(0, 8) || '00:00',
    account: String(tx.account || 'Akun Utama').trim().slice(0, 80) || 'Akun Utama',
    category: String(tx.category || 'Lainnya').trim().slice(0, 80) || 'Lainnya',
    subcategory: String(tx.subcategory || '').trim().slice(0, 80),
    note: String(tx.note || '').trim().slice(0, 250),
    amount,
    type,
  };

  if (type === 3) {
    base.action = tx.action === -1 ? -1 : 1;
    base.unit = Math.min(1_000_000_000_000, Math.max(0, Number(tx.unit) || 0));
    base.price = Math.min(1_000_000_000_000, Math.max(0, Number(tx.price) || 0));
  }

  return base;
}

export function sanitizeBillRecord(
  bill: Partial<EBill>,
  forcedId?: string
): EBill {
  const rawFreq = String(bill.frequency || 'monthly') as BillFrequency;
  const frequency: BillFrequency = VALID_FREQUENCIES.includes(rawFreq) ? rawFreq : 'monthly';
  const status: BillStatus = bill.status === 'paid' ? 'paid' : 'unpaid';
  const rawLastPaid = String(bill.lastPaidDate || '').trim().slice(0, 10);
  const lastPaidDate = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(rawLastPaid) ? rawLastPaid : '';
  const id = String(forcedId || bill.id || generateLocalId('bill')).replace(/[^a-zA-Z0-9_-]/g, '') || generateLocalId('bill');
  const dueDate = normalizeBillDueDateISO(sanitizeDateString(String(bill.dueDate || '')));
  const isMonthAnchored = frequency === 'monthly' || frequency === 'yearly';

  const record: EBill = {
    id,
    title: String(bill.title || 'Tagihan').trim().slice(0, 80) || 'Tagihan',
    category: String(bill.category || 'Tagihan & Utilitas').trim().slice(0, 80) || 'Tagihan & Utilitas',
    amount: Math.min(100_000_000_000_000, Math.max(1, Math.round(Number(bill.amount) || 1))),
    dueDate,
    frequency,
    remindDaysBefore: Math.min(
      30,
      Math.max(0, Math.round(Number.isFinite(Number(bill.remindDaysBefore)) ? Number(bill.remindDaysBefore) : 3))
    ),
    account: String(bill.account || '').trim().slice(0, 80),
    status,
    lastPaidDate,
    note: String(bill.note || '').trim().slice(0, 250),
  };

  if (isMonthAnchored) {
    record.anchorDay = resolveBillAnchorDay(dueDate, bill.anchorDay);
  }

  return record;
}

export function loadProfiles(): UserProfile[] {
  const raw = safeReadJson<unknown[]>(LS_PROFILES_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is UserProfile => Boolean(item && typeof item === 'object' && 'id' in item && 'name' in item))
    .map((item) => ({
      id: String(item.id).replace(/[^a-zA-Z0-9_-]/g, '') || generateLocalId('usr'),
      name: String(item.name || 'Profil').trim().slice(0, 60) || 'Profil',
      color: String(item.color || PROFILE_COLORS[0]),
      pinHash: item.pinHash ? String(item.pinHash) : undefined,
      createdAt: String(item.createdAt || new Date().toISOString()),
    }));
}

export function saveProfiles(list: UserProfile[]): void {
  safeWriteJson(LS_PROFILES_KEY, list);
}

export function loadActiveProfileId(): string | null {
  try {
    return localStorage.getItem(LS_ACTIVE_PROFILE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveProfileId(profileId: string | null): void {
  try {
    if (!profileId) localStorage.removeItem(LS_ACTIVE_PROFILE_KEY);
    else localStorage.setItem(LS_ACTIVE_PROFILE_KEY, profileId);
  } catch {
    // Ignore storage error
  }
}

function txKey(profileId: string): string {
  return `101fin_p_${profileId}_tx_v1`;
}
function billsKey(profileId: string): string {
  return `101fin_p_${profileId}_bills_v1`;
}
function cfgKey(profileId: string): string {
  return `101fin_p_${profileId}_cfg_v1`;
}

export function loadProfileTransactions(profileId: string): Transaction[] {
  const raw = safeReadJson<unknown[]>(txKey(profileId), []);
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => sanitizeTransactionRecord((item || {}) as Partial<Transaction>));
}

export function saveProfileTransactions(profileId: string, txs: Transaction[]): void {
  safeWriteJson(txKey(profileId), txs);
}

export function loadProfileBills(profileId: string): EBill[] {
  const raw = safeReadJson<unknown[]>(billsKey(profileId), []);
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => sanitizeBillRecord((item || {}) as Partial<EBill>));
}

export function saveProfileBills(profileId: string, bills: EBill[]): void {
  safeWriteJson(billsKey(profileId), bills);
}

export function loadProfileConfig(profileId: string): AppConfig {
  const raw = safeReadJson<Partial<AppConfig> | null>(cfgKey(profileId), null);
  return raw ? sanitizeConfig(raw) : makeDefaultConfig();
}

export function saveProfileConfig(profileId: string, config: AppConfig): void {
  safeWriteJson(cfgKey(profileId), sanitizeConfig(config));
}

export function deleteProfileData(profileId: string): void {
  try {
    localStorage.removeItem(txKey(profileId));
    localStorage.removeItem(billsKey(profileId));
    localStorage.removeItem(cfgKey(profileId));
  } catch {
    // Ignore
  }
}

export function consumeLegacyTransactions(): Transaction[] {
  const legacy = safeReadJson<unknown[]>(LEGACY_TX_KEY, []);
  if (!Array.isArray(legacy) || legacy.length === 0) return [];
  try {
    localStorage.removeItem(LEGACY_TX_KEY);
  } catch {
    // Ignore
  }
  return legacy.map((item) => sanitizeTransactionRecord((item || {}) as Partial<Transaction>));
}

export interface ProfileBackupPayload {
  version: 1;
  exportedAt: string;
  profileName: string;
  transactions: Transaction[];
  bills: EBill[];
  config: AppConfig;
}

export function downloadProfileBackupJson(
  profile: UserProfile,
  transactions: Transaction[],
  bills: EBill[],
  config: AppConfig
): void {
  const payload: ProfileBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profileName: profile.name,
    transactions,
    bills,
    config: sanitizeConfig(config),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'profil';
  a.href = url;
  a.download = `101financial-backup-${safeName}-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseProfileBackupJson(rawText: string): {
  profileName: string;
  transactions: Transaction[];
  bills: EBill[];
  config: AppConfig;
} {
  const parsed = JSON.parse(rawText) as Partial<ProfileBackupPayload>;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.transactions)) {
    throw new Error('Format file backup tidak valid. Gunakan file .json hasil ekspor 101Financial.');
  }
  const transactions = parsed.transactions
    .slice(0, 15000)
    .map((item) => sanitizeTransactionRecord((item || {}) as Partial<Transaction>));
  const bills = Array.isArray(parsed.bills)
    ? parsed.bills.slice(0, 500).map((item) => sanitizeBillRecord((item || {}) as Partial<EBill>))
    : [];
  const config = sanitizeConfig((parsed.config || {}) as Partial<AppConfig>);
  const profileName = String(parsed.profileName || 'Profil').trim().slice(0, 60) || 'Profil';

  return { profileName, transactions, bills, config };
}
