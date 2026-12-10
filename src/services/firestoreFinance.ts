import type { User } from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AccountGroup,
  AccountTemplateItem,
  AppConfig,
  BillFrequency,
  BillStatus,
  EBill,
  KursMap,
  Transaction,
  TransactionType,
} from '../types/finance';
import { DEFAULT_ACCOUNT_TEMPLATES, DEFAULT_KURS } from '../utils/financeEngine';
import { todayISO } from '../utils/format';

export const DEFAULT_WATCHLIST = ['BBCA', 'BBRI', 'BMRI', 'TLKM', 'ASII', 'BRIS'];

const VALID_GROUPS: AccountGroup[] = ['Bank', 'E-Wallet', 'Tunai', 'Investasi', 'Lainnya'];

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
  for (const [code, entry] of Object.entries(sourceKurs)) {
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
    : DEFAULT_WATCHLIST;

  const accountTemplates: AccountTemplateItem[] =
    Array.isArray(cfg.accountTemplates) && cfg.accountTemplates.length > 0
      ? cfg.accountTemplates
          .map((item) => {
            const name = String(item?.name || '').trim().slice(0, 80);
            const rawGroup = String(item?.group || 'Bank') as AccountGroup;
            const group: AccountGroup = VALID_GROUPS.includes(rawGroup) ? rawGroup : 'Lainnya';
            return { name, group };
          })
          .filter((item) => item.name.length > 0)
          .slice(0, 60)
      : DEFAULT_ACCOUNT_TEMPLATES;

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

export function sanitizeTransactionPayload(
  tx: Omit<Transaction, 'id'>,
  uid: string
): {
  uid: string;
  date: string;
  time: string;
  account: string;
  category: string;
  subcategory: string;
  note: string;
  amount: number;
  type: TransactionType;
  action?: 1 | -1;
  unit?: number;
  price?: number;
} {
  const type: TransactionType =
    tx.type === 1 || tx.type === 2 || tx.type === 3 ? tx.type : 0;
  const amount = Math.min(100_000_000_000_000, Math.max(1, Math.round(Number(tx.amount) || 1)));

  const base = {
    uid,
    date: sanitizeDateString(tx.date),
    time: String(tx.time || '00:00').trim().slice(0, 8) || '00:00',
    account: String(tx.account || 'Akun Utama').trim().slice(0, 80) || 'Akun Utama',
    category: String(tx.category || 'Lainnya').trim().slice(0, 80) || 'Lainnya',
    subcategory: String(tx.subcategory || '').trim().slice(0, 80),
    note: String(tx.note || '').trim().slice(0, 250),
    amount,
    type,
  };

  if (type === 3) {
    return {
      ...base,
      action: tx.action === -1 ? -1 : 1,
      unit: Math.min(1_000_000_000_000, Math.max(0, Number(tx.unit) || 0)),
      price: Math.min(1_000_000_000_000, Math.max(0, Number(tx.price) || 0)),
    };
  }

  return base;
}

export function generateSafeTxId(prefix = 'tx'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'tx';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${cleanPrefix}-${Date.now()}-${rand}`;
}

export async function ensureUserAccountDoc(
  user: User,
  fallbackConfig: AppConfig
): Promise<{ isNewUser: boolean }> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const email = (user.email || `${user.uid}@users.local`).slice(0, 254);
  const displayName = (user.displayName || email.split('@')[0] || 'Pengguna').slice(0, 120);
  const photoURL = user.photoURL ? user.photoURL.slice(0, 500) : '';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const sanitized = sanitizeConfig(fallbackConfig);
      await setDoc(ref, {
        uid: user.uid,
        email,
        displayName,
        ...(photoURL ? { photoURL } : {}),
        prices: sanitized.prices,
        kurs: sanitized.kurs,
        watchlist: sanitized.watchlist,
        accountTemplates: sanitized.accountTemplates,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { isNewUser: true };
    }

    const data = snap.data() as Record<string, unknown>;
    const needsSync =
      data.displayName !== displayName ||
      data.email !== email ||
      (photoURL ? data.photoURL !== photoURL : 'photoURL' in data);

    if (needsSync) {
      await updateDoc(ref, {
        displayName,
        email,
        ...(photoURL ? { photoURL } : { photoURL: deleteField() }),
        updatedAt: serverTimestamp(),
      });
    }
    return { isNewUser: false };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeUserConfig(
  uid: string,
  onConfig: (config: AppConfig) => void
): () => void {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const raw = snap.data() as Partial<AppConfig>;
      onConfig(
        sanitizeConfig({
          prices: raw.prices || {},
          kurs: { ...DEFAULT_KURS, ...(raw.kurs || {}) },
          watchlist: Array.isArray(raw.watchlist) ? raw.watchlist : DEFAULT_WATCHLIST,
          accountTemplates:
            Array.isArray(raw.accountTemplates) && raw.accountTemplates.length > 0
              ? raw.accountTemplates
              : DEFAULT_ACCOUNT_TEMPLATES,
        })
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeUserTransactions(
  uid: string,
  onTransactions: (list: Transaction[]) => void
): () => void {
  const path = `users/${uid}/transactions`;
  const q = query(collection(db, 'users', uid, 'transactions'), where('uid', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Transaction[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const txType = Number(data.type);
        const validType: TransactionType =
          txType === 1 || txType === 2 || txType === 3 ? txType : 0;
        const base: Transaction = {
          id: d.id,
          date: String(data.date || ''),
          time: String(data.time || '00:00'),
          account: String(data.account || ''),
          category: String(data.category || ''),
          subcategory: String(data.subcategory || ''),
          note: String(data.note || ''),
          amount: Number(data.amount) || 0,
          type: validType,
        };
        if (validType === 3) {
          base.action = data.action === -1 ? -1 : 1;
          base.unit = typeof data.unit === 'number' ? data.unit : 0;
          base.price = typeof data.price === 'number' ? data.price : 0;
        }
        return base;
      });
      onTransactions(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveUserConfig(uid: string, config: AppConfig): Promise<void> {
  const path = `users/${uid}`;
  const sanitized = sanitizeConfig(config);
  try {
    await updateDoc(doc(db, 'users', uid), {
      prices: sanitized.prices,
      kurs: sanitized.kurs,
      watchlist: sanitized.watchlist,
      accountTemplates: sanitized.accountTemplates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertTransaction(
  uid: string,
  txData: Omit<Transaction, 'id'>,
  editId: string | null
): Promise<string> {
  const payload = sanitizeTransactionPayload(txData, uid);
  const txId = editId ? editId.replace(/[^a-zA-Z0-9_-]/g, '') || generateSafeTxId() : generateSafeTxId();
  const path = `users/${uid}/transactions/${txId}`;
  const ref = doc(db, 'users', uid, 'transactions', txId);

  try {
    if (editId) {
      const updatePayload: Record<string, unknown> = {
        date: payload.date,
        time: payload.time,
        account: payload.account,
        category: payload.category,
        subcategory: payload.subcategory,
        note: payload.note,
        amount: payload.amount,
        type: payload.type,
        updatedAt: serverTimestamp(),
      };
      if (payload.type === 3) {
        updatePayload.action = payload.action;
        updatePayload.unit = payload.unit;
        updatePayload.price = payload.price;
      } else {
        updatePayload.action = deleteField();
        updatePayload.unit = deleteField();
        updatePayload.price = deleteField();
      }
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return txId;
  } catch (err) {
    handleFirestoreError(err, editId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteTransactionById(uid: string, txId: string): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function batchAddTransactions(
  uid: string,
  rows: Omit<Transaction, 'id'>[],
  prefix = 'imp'
): Promise<void> {
  if (rows.length === 0) return;
  const path = `users/${uid}/transactions`;
  const CHUNK = 350;

  try {
    for (let i = 0; i < rows.length; i += CHUNK) {
      const slice = rows.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      slice.forEach((row, idx) => {
        const id = `${prefix}-${Date.now()}-${i + idx}-${Math.random().toString(36).slice(2, 6)}`;
        const ref = doc(db, 'users', uid, 'transactions', id);
        batch.set(ref, {
          ...sanitizeTransactionPayload(row, uid),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function clearAllUserTransactions(
  uid: string,
  existingIds: string[]
): Promise<void> {
  if (existingIds.length === 0) return;
  const path = `users/${uid}/transactions`;
  const CHUNK = 350;

  try {
    for (let i = 0; i < existingIds.length; i += CHUNK) {
      const slice = existingIds.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      slice.forEach((id) => {
        batch.delete(doc(db, 'users', uid, 'transactions', id));
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function replaceAllUserTransactions(
  uid: string,
  existingIds: string[],
  rows: Omit<Transaction, 'id'>[]
): Promise<void> {
  await clearAllUserTransactions(uid, existingIds);
  await batchAddTransactions(uid, rows, 'imp');
}

/* -------------------------------------------------------------------------- */
/* E-Bill Reminders (/users/{uid}/bills/{billId})                             */
/* -------------------------------------------------------------------------- */

const VALID_BILL_FREQUENCIES: BillFrequency[] = ['monthly', 'weekly', 'yearly', 'once'];

export function sanitizeBillPayload(
  bill: Omit<EBill, 'id'>,
  uid: string
): {
  uid: string;
  title: string;
  category: string;
  amount: number;
  dueDate: string;
  frequency: BillFrequency;
  remindDaysBefore: number;
  account: string;
  status: BillStatus;
  lastPaidDate: string;
  note: string;
} {
  const frequency: BillFrequency = VALID_BILL_FREQUENCIES.includes(bill.frequency)
    ? bill.frequency
    : 'monthly';
  const status: BillStatus = bill.status === 'paid' ? 'paid' : 'unpaid';
  const rawLastPaid = String(bill.lastPaidDate || '').trim().slice(0, 10);
  const lastPaidDate = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(rawLastPaid) ? rawLastPaid : '';
  const remindDaysBefore = Math.min(
    30,
    Math.max(0, Math.round(Number.isFinite(Number(bill.remindDaysBefore)) ? Number(bill.remindDaysBefore) : 3))
  );

  return {
    uid,
    title: String(bill.title || 'Tagihan').trim().slice(0, 80) || 'Tagihan',
    category: String(bill.category || 'Tagihan & Utilitas').trim().slice(0, 80) || 'Tagihan & Utilitas',
    amount: Math.min(100_000_000_000_000, Math.max(1, Math.round(Number(bill.amount) || 1))),
    dueDate: sanitizeDateString(bill.dueDate),
    frequency,
    remindDaysBefore,
    account: String(bill.account || '').trim().slice(0, 80),
    status,
    lastPaidDate,
    note: String(bill.note || '').trim().slice(0, 250),
  };
}

export function subscribeUserBills(
  uid: string,
  onBills: (list: EBill[]) => void
): () => void {
  const path = `users/${uid}/bills`;
  const q = query(
    collection(db, 'users', uid, 'bills'),
    where('uid', '==', uid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: EBill[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const rawFreq = String(data.frequency || 'monthly') as BillFrequency;
        const frequency: BillFrequency = VALID_BILL_FREQUENCIES.includes(rawFreq)
          ? rawFreq
          : 'monthly';
        const status: BillStatus = data.status === 'paid' ? 'paid' : 'unpaid';

        return {
          id: d.id,
          title: String(data.title || ''),
          category: String(data.category || 'Tagihan & Utilitas'),
          amount: Number(data.amount) || 0,
          dueDate: String(data.dueDate || todayISO()),
          frequency,
          remindDaysBefore: Number.isFinite(Number(data.remindDaysBefore))
            ? Number(data.remindDaysBefore)
            : 3,
          account: String(data.account || ''),
          status,
          lastPaidDate: String(data.lastPaidDate || ''),
          note: String(data.note || ''),
        };
      });
      onBills(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function upsertBill(
  uid: string,
  billData: Omit<EBill, 'id'>,
  editId: string | null
): Promise<string> {
  const payload = sanitizeBillPayload(billData, uid);
  const billId = editId
    ? editId.replace(/[^a-zA-Z0-9_-]/g, '') || generateSafeTxId('bill')
    : generateSafeTxId('bill');
  const path = `users/${uid}/bills/${billId}`;
  const ref = doc(db, 'users', uid, 'bills', billId);

  try {
    if (editId) {
      await updateDoc(ref, {
        title: payload.title,
        category: payload.category,
        amount: payload.amount,
        dueDate: payload.dueDate,
        frequency: payload.frequency,
        remindDaysBefore: payload.remindDaysBefore,
        account: payload.account,
        status: payload.status,
        lastPaidDate: payload.lastPaidDate,
        note: payload.note,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return billId;
  } catch (err) {
    handleFirestoreError(err, editId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteBillById(uid: string, billId: string): Promise<void> {
  const path = `users/${uid}/bills/${billId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bills', billId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

