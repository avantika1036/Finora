import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Account, Budget, Category, Data, Goal, RecurringItem, Txn } from "./types";
import { applyTheme, ThemeMode } from "./theme";
import { advanceDate, dateKey, monthKey, uid } from "./lib/format";
import { calculateAccountBalance, calculateNetWorth, calculateNetWorthSeries, calculateMonthlyCategorySpend, convertToBase, rateToBase } from "./lib/finance";
import { fetchExchangeRates } from "./lib/fx";
import { hasPin, hasBiometricPreference, setBiometricPreference } from "./lib/security";
import { migrateLegacySpendy } from "./lib/migration";
import { deleteAllStoredReceipts, deleteStoredReceipt } from "./lib/receipts";
import { deduplicateImportedTransactions } from "./lib/csvImport";
import { decryptVaultJson, ENCRYPTED_DATA_KEY, LEGACY_FINORA_DATA_KEY, migratePlaintextToEncryptedVault, persistEncryptedVault, removeLegacySpendyKeys } from "./lib/secureData";
import { checkGoalNudges, checkLowBalance, notifyBudgetAlert, syncRecurringReminders, syncWeeklySummary } from "./lib/reminders";

const LOCK_AFTER_MS = 30_000;
const THEME_MODE_KEY = "@finora_theme_mode";

export const defaultCategories: Category[] = [
  { id: "groceries", name: "Groceries", icon: "cart-outline", color: "#34D399", kind: "expense" },
  { id: "transport", name: "Transport", icon: "car-outline", color: "#FBBF24", kind: "expense" },
  { id: "dining", name: "Dining", icon: "restaurant-outline", color: "#FB7185", kind: "expense" },
  { id: "shopping", name: "Shopping", icon: "bag-handle-outline", color: "#8B8BF5", kind: "expense" },
  { id: "bills", name: "Bills", icon: "receipt-outline", color: "#38BDF8", kind: "expense" },
  { id: "health", name: "Health", icon: "fitness-outline", color: "#C084FC", kind: "expense" },
  { id: "education", name: "Education", icon: "book-outline", color: "#FB923C", kind: "expense" },
  { id: "home", name: "Home", icon: "home-outline", color: "#2DD4BF", kind: "expense" },
  { id: "other", name: "Other", icon: "ellipsis-horizontal", color: "#9BAFC3", kind: "expense" },
  { id: "salary", name: "Salary", icon: "briefcase-outline", color: "#34D399", kind: "income" },
  { id: "business", name: "Business", icon: "stats-chart-outline", color: "#38BDF8", kind: "income" },
  { id: "interest", name: "Interest", icon: "trending-up-outline", color: "#B49AF5", kind: "income" },
  { id: "other-income", name: "Other income", icon: "add-circle-outline", color: "#9BAFC3", kind: "income" },
];

const empty: Data = {
  accounts: [], txns: [], categories: defaultCategories, recurring: [], budgets: [], goals: [], currency: "INR", exchangeRates: { INR: 1 },
};

export const normaliseData = (raw: any): Data => {
  const baseCurrency = typeof raw?.currency === "string" ? raw.currency : "INR";
  const savedCategories: Category[] = Array.isArray(raw?.categories) ? raw.categories : [];
  const categoryMap = new Map<string, Category>();
  [...savedCategories, ...defaultCategories].forEach((cat) => categoryMap.set(cat.id, cat));
  const rawTransactions: any[] = Array.isArray(raw?.txns) ? raw.txns : [];
  const earliestTransactionByAccount = new Map<string, string>();
  rawTransactions.forEach((txn) => {
    if (!txn || typeof txn.accountId !== "string" || typeof txn.date !== "string") return;
    const timestamp = new Date(txn.date).getTime();
    if (!Number.isFinite(timestamp)) return;
    const prior = earliestTransactionByAccount.get(txn.accountId);
    if (!prior || timestamp < new Date(prior).getTime()) earliestTransactionByAccount.set(txn.accountId, new Date(timestamp).toISOString());
  });
  const accounts: Account[] = Array.isArray(raw?.accounts)
    ? raw.accounts.filter((a: any) => a && typeof a.id === "string" && typeof a.name === "string" && Number.isFinite(Number(a.opening)) && ["cash", "bank", "savings", "debt"].includes(a.type)).map((a: any) => ({
        ...a,
        opening: Number(a.opening),
        currency: typeof a.currency === "string" ? a.currency : baseCurrency,
        createdAt: typeof a.createdAt === "string" && Number.isFinite(new Date(a.createdAt).getTime())
          ? new Date(a.createdAt).toISOString()
          : earliestTransactionByAccount.get(a.id) ?? new Date().toISOString(),
      }))
    : [];
  const accountIds = new Set(accounts.map((a) => a.id));
  const txns: Txn[] = Array.isArray(raw?.txns)
    ? rawTransactions
        .filter((t: any) => t && typeof t.id === "string" && accountIds.has(t.accountId) && (t.kind !== "transfer" || accountIds.has(t.toAccountId)))
        .map((t: any) => ({
          id: t.id,
          accountId: t.accountId,
          toAccountId: typeof t.toAccountId === "string" ? t.toAccountId : undefined,
          categoryId: typeof t.categoryId === "string" ? t.categoryId : "other",
          kind: t.kind === "income" || t.kind === "transfer" ? t.kind : "expense",
          amount: Math.max(0, Number(t.amount) || 0),
          rateToBase: Number.isFinite(Number(t.rateToBase)) && Number(t.rateToBase) > 0 ? Number(t.rateToBase) : undefined,
          toAmount: Number.isFinite(Number(t.toAmount)) && Number(t.toAmount) > 0 ? Number(t.toAmount) : undefined,
          receipt: t.receipt && typeof t.receipt.uri === "string" && typeof t.receipt.name === "string" ? { uri: t.receipt.uri, name: t.receipt.name, mimeType: typeof t.receipt.mimeType === "string" ? t.receipt.mimeType : "application/octet-stream", size: Math.max(0, Number(t.receipt.size) || 0) } : undefined,
          note: typeof t.note === "string" ? t.note : "",
          date: typeof t.date === "string" ? t.date : new Date().toISOString(),
        }))
    : [];
  return {
    accounts,
    txns,
    categories: [...categoryMap.values()],
    recurring: Array.isArray(raw?.recurring) ? raw.recurring.filter((item: any) => item && typeof item.id === "string" && accountIds.has(item.accountId)).map((item: any) => ({ ...item, reminderEnabled: item.reminderEnabled === true, anchorDay: Number(item.anchorDay) || Number(String(item.nextDate ?? "").slice(8, 10)) || 1 })) : [],
    budgets: Array.isArray(raw?.budgets) ? raw.budgets.filter((b: any) => b && typeof b.id === "string" && Number(b.amount) > 0 && typeof b.month === "string") : [],
    goals: Array.isArray(raw?.goals) ? raw.goals.filter((g: any) => g && typeof g.id === "string" && Number(g.targetAmount) > 0) : [],
    currency: baseCurrency,
    exchangeRates: (() => {
      const source = raw?.exchangeRates && typeof raw.exchangeRates === "object" ? raw.exchangeRates : {};
      const rates: Record<string, number> = { [baseCurrency]: 1 };
      Object.entries(source).forEach(([code, value]) => {
        const rate = Number(value);
        if (typeof code === "string" && Number.isFinite(rate) && rate > 0) rates[code] = rate;
      });
      return rates;
    })(),
    displayName: typeof raw?.displayName === "string" ? raw.displayName.trim().slice(0, 40) : undefined,
    ratesUpdatedAt: typeof raw?.ratesUpdatedAt === "string" ? raw.ratesUpdatedAt : undefined,
  };
};

type NewTxn = Omit<Txn, "id">;
type Ctx = {
  data: Data;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  ready: boolean;
  storageError: string | null;
  unlocked: boolean;
  pinEnabled: boolean;
  biometricEnabled: boolean;
  setUnlocked: (v: boolean) => void;
  setPinEnabled: (v: boolean) => void;
  setBiometricEnabled: (v: boolean) => Promise<void>;
  addAccount: (a: Omit<Account, "id">) => void;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  removeAccount: (id: string) => void;
  addTxn: (t: NewTxn) => void;
  updateTxn: (id: string, t: NewTxn) => void;
  removeTxn: (id: string) => void;
  setCurrency: (c: string) => void;
  setExchangeRate: (currency: string, rate: number) => void;
  refreshRates: () => Promise<boolean>;
  setDisplayName: (name: string) => void;
  balanceInBase: (a: Account) => number;
  importTransactions: (items: Omit<Txn, "id">[]) => number;
  addCategory: (c: Omit<Category, "id" | "isCustom">) => void;
  removeCategory: (id: string) => void;
  saveBudget: (b: Omit<Budget, "id">, id?: string) => void;
  removeBudget: (id: string) => void;
  saveGoal: (g: Omit<Goal, "id">, id?: string) => void;
  removeGoal: (id: string) => void;
  saveRecurring: (r: Omit<RecurringItem, "id">, id?: string) => string;
  removeRecurring: (id: string) => void;
  toggleRecurring: (id: string) => void;
  recordRecurring: (id: string) => void;
  replaceData: (data: Data) => void;
  reset: () => void;
  balanceOf: (a: Account) => number;
  netWorth: number;
};

const snapshotRate = (d: Data, accountId: string) => {
  const account = d.accounts.find((a) => a.id === accountId);
  const rate = rateToBase(account?.currency, d.currency, d.exchangeRates);
  return rate > 0 ? rate : undefined;
};

const StoreCtx = createContext<Ctx>(null as unknown as Ctx);
export const useStore = () => useContext(StoreCtx);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>(empty);
  const [themeMode, setThemeModeState] = useState<ThemeMode>("dark");
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(true);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [biometricEnabled, setBiometricEnabledState] = useState(false);
  const backgroundedAt = useRef<number | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [encryptedRaw, legacyFinoraRaw, hasStoredPin, biometric, legacyTransactionsRaw, legacyCategoriesRaw, savedThemeMode] = await Promise.all([
        AsyncStorage.getItem(ENCRYPTED_DATA_KEY),
        AsyncStorage.getItem(LEGACY_FINORA_DATA_KEY),
        hasPin(),
        hasBiometricPreference(),
        AsyncStorage.getItem("@spendy_transactions"),
        AsyncStorage.getItem("@spendy_custom_categories"),
        AsyncStorage.getItem(THEME_MODE_KEY).catch(() => null),
      ]);

      let loaded: Data;
      if (encryptedRaw) {
        // Do not silently create a new key or overwrite a vault if the original key is unavailable.
        loaded = normaliseData(JSON.parse(await decryptVaultJson(encryptedRaw)));
        // Remove stale plaintext copies only after the encrypted vault has been
        // successfully authenticated and parsed.
        if (legacyFinoraRaw !== null) await AsyncStorage.removeItem(LEGACY_FINORA_DATA_KEY);
        if (legacyTransactionsRaw !== null || legacyCategoriesRaw !== null) await removeLegacySpendyKeys();
      } else if (legacyFinoraRaw) {
        loaded = normaliseData(JSON.parse(legacyFinoraRaw));
        await migratePlaintextToEncryptedVault(JSON.stringify(loaded));
        if (legacyTransactionsRaw !== null || legacyCategoriesRaw !== null) await removeLegacySpendyKeys();
      } else {
        const parseLegacyArray = (rawValue: string | null, keyName: string): unknown[] => {
          if (rawValue === null) return [];
          let parsed: unknown;
          try { parsed = JSON.parse(rawValue); }
          catch { throw new Error(`The existing ${keyName} data could not be read. Finora has left the original records untouched.`); }
          if (!Array.isArray(parsed)) throw new Error(`The existing ${keyName} data has an unexpected format. Finora has left the original records untouched.`);
          return parsed;
        };
        const legacyTransactions = parseLegacyArray(legacyTransactionsRaw, "transaction");
        const legacyCategories = parseLegacyArray(legacyCategoriesRaw, "category");
        loaded = normaliseData(migrateLegacySpendy(legacyTransactions, legacyCategories, defaultCategories) ?? { ...empty, categories: [...defaultCategories] });
        await persistEncryptedVault(JSON.stringify(loaded));
        // Delete old plaintext keys only after the encrypted vault write succeeded.
        if (legacyTransactionsRaw !== null || legacyCategoriesRaw !== null) await removeLegacySpendyKeys();
      }

      if (!mounted) return;
      const initialTheme: ThemeMode = savedThemeMode === "light" ? "light" : "dark";
      applyTheme(initialTheme);
      setThemeModeState(initialTheme);
      setData(loaded);
      setPinEnabled(hasStoredPin);
      setBiometricEnabledState(hasStoredPin && biometric);
      setUnlocked(!hasStoredPin);
      setStorageError(null);
    })().catch((error) => {
      console.error("Finora secure vault could not be opened.", error);
      if (mounted) setStorageError("Finora could not unlock its encrypted local data. Your records have not been erased or replaced. Do not uninstall the app or clear its storage. Restore from an encrypted backup or contact support.");
    }).finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!ready || storageError) return;
    const snapshot = JSON.stringify(data);
    const task = saveQueue.current.catch(() => undefined).then(() => persistEncryptedVault(snapshot));
    saveQueue.current = task;
    task.catch((error) => console.error("Finora encrypted data could not be saved.", error));
  }, [data, ready, storageError]);

  // Keep scheduled payment reminders in sync whenever recurring items change.
  useEffect(() => {
    if (!ready || storageError) return;
    void syncRecurringReminders(data.recurring).catch(() => undefined);
  }, [data.recurring, ready, storageError]);

  // Weekly spending summary, refreshed whenever ledger data changes.
  useEffect(() => {
    if (!ready || storageError) return;
    void syncWeeklySummary({ txns: data.txns, accounts: data.accounts, currency: data.currency, exchangeRates: data.exchangeRates }).catch(() => undefined);
  }, [data.txns, data.accounts, data.currency, data.exchangeRates, ready, storageError]);

  // Weekly goal pace nudges and daily low-balance alerts.
  useEffect(() => {
    if (!ready || storageError) return;
    void checkGoalNudges(data.goals, data.currency).catch(() => undefined);
    void checkLowBalance(data.accounts.map((a) => ({ id: a.id, name: a.name, balance: balanceOf(a), currency: a.currency || data.currency, threshold: a.lowBalanceThreshold }))).catch(() => undefined);
  }, [data.goals, data.accounts, data.txns, data.currency, ready, storageError]);

  // Notify once per budget per month when spending crosses the limit.
  const alertedBudgets = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!ready || storageError) return;
    const month = monthKey();
    for (const budget of data.budgets) {
      if (budget.month !== month) continue;
      const key = `${budget.id}:${month}`;
      if (alertedBudgets.current.has(key)) continue;
      const spent = monthlySpendForCategory(data, budget.categoryId, month);
      if (spent > budget.amount) {
        alertedBudgets.current.add(key);
        const categoryName = data.categories.find((cat) => cat.id === budget.categoryId)?.name ?? "Category";
        void notifyBudgetAlert(categoryName, spent, budget.amount);
      }
    }
  }, [data, ready, storageError]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background" || state === "inactive") backgroundedAt.current = Date.now();
      else if (state === "active" && pinEnabled && backgroundedAt.current && Date.now() - backgroundedAt.current > LOCK_AFTER_MS) setUnlocked(false);
      if (state === "active") backgroundedAt.current = null;
    });
    return () => sub.remove();
  }, [pinEnabled]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    applyTheme(mode);
    setThemeModeState(mode);
    void AsyncStorage.setItem(THEME_MODE_KEY, mode).catch((error) => console.error("Finora theme preference could not be saved.", error));
  }, []);

  const balanceOf = useCallback((account: Account) => calculateAccountBalance(account, data.txns), [data.txns]);
  const netWorth = useMemo(() => calculateNetWorth(data.accounts, data.txns, data.currency, data.exchangeRates), [data.accounts, data.txns, data.currency, data.exchangeRates]);
  const balanceInBase = useCallback((account: Account) => convertToBase(balanceOf(account), account.currency || data.currency, data.currency, data.exchangeRates), [balanceOf, data.currency, data.exchangeRates]);
  const updateBiometric = useCallback(async (enabled: boolean) => {
    if (enabled && !pinEnabled) throw new Error("Enable the app PIN before enabling biometrics.");
    await setBiometricPreference(enabled);
    setBiometricEnabledState(enabled);
  }, [pinEnabled]);

  const refreshRates = useCallback(async () => {
    try {
      const fetched = await fetchExchangeRates(data.currency);
      if (!Object.keys(fetched).length) return false;
      setData((d) => {
        const exchangeRates = { ...d.exchangeRates, [d.currency]: 1 };
        Object.entries(fetched).forEach(([code, rate]) => { exchangeRates[code] = rate; });
        // Codes the API doesn't cover keep their existing (possibly manual) rate.
        return { ...d, exchangeRates, ratesUpdatedAt: new Date().toISOString() };
      });
      return true;
    } catch {
      return false;
    }
  }, [data.currency]);

  // Refresh public reference rates once per day when the app opens (and on currency change).
  const lastFxAttempt = useRef(0);
  useEffect(() => {
    if (!ready || storageError) return;
    const updated = data.ratesUpdatedAt ? new Date(data.ratesUpdatedAt).getTime() : 0;
    if (Date.now() - updated < 24 * 60 * 60 * 1000 || Date.now() - lastFxAttempt.current < 60_000) return;
    lastFxAttempt.current = Date.now();
    void refreshRates();
  }, [ready, storageError, data.currency, data.ratesUpdatedAt, refreshRates]);

  const value = useMemo<Ctx>(() => ({
    data, themeMode, setThemeMode, ready, storageError, unlocked, pinEnabled, biometricEnabled, setUnlocked, setPinEnabled,
    setBiometricEnabled: updateBiometric, balanceOf, balanceInBase, netWorth,
    setExchangeRate: (currency, rate) => setData((d) => ({ ...d, exchangeRates: { ...d.exchangeRates, [currency]: rate } })),
    refreshRates,
    setDisplayName: (name) => setData((d) => ({ ...d, displayName: name.trim().slice(0, 40) || undefined })),
    importTransactions: (items) => {
      const { unique } = deduplicateImportedTransactions(data.txns, items);
      if (unique.length) setData((d) => ({ ...d, txns: [...unique.map((item) => ({ ...item, id: uid(), rateToBase: snapshotRate(d, item.accountId) })), ...d.txns] }));
      return unique.length;
    },
    addAccount: (account) => setData((d) => ({ ...d, accounts: [...d.accounts, { ...account, id: uid(), createdAt: new Date().toISOString() }] })),
    updateAccount: (id, patch) => setData((d) => ({ ...d, accounts: d.accounts.map((a) => a.id === id ? { ...a, ...patch } : a) })),
    removeAccount: (id) => {
      data.txns.filter((t) => t.accountId === id || t.toAccountId === id).forEach((t) => { if (t.receipt?.uri) void deleteStoredReceipt(t.receipt.uri); });
      setData((d) => ({
        ...d,
        accounts: d.accounts.filter((a) => a.id !== id),
        txns: d.txns.filter((t) => t.accountId !== id && t.toAccountId !== id),
        recurring: d.recurring.filter((r) => r.accountId !== id),
      }));
    },
    addTxn: (txn) => setData((d) => ({ ...d, txns: [{ ...txn, id: uid(), rateToBase: snapshotRate(d, txn.accountId) }, ...d.txns] })),
    updateTxn: (id, txn) => {
      const old = data.txns.find((item) => item.id === id);
      if (old?.receipt?.uri && old.receipt.uri !== txn.receipt?.uri) void deleteStoredReceipt(old.receipt.uri);
      setData((d) => ({ ...d, txns: d.txns.map((t) => t.id === id ? { ...txn, id, rateToBase: snapshotRate(d, txn.accountId) } : t) }));
    },
    removeTxn: (id) => {
      const old = data.txns.find((item) => item.id === id);
      if (old?.receipt?.uri) void deleteStoredReceipt(old.receipt.uri);
      setData((d) => ({ ...d, txns: d.txns.filter((t) => t.id !== id) }));
    },
    setCurrency: (currency) => setData((d) => {
      if (currency === d.currency) return d;
      const oldRates = { ...d.exchangeRates, [d.currency]: 1 };
      const oldBasePerNewBase = Number(oldRates[currency]);
      const exchangeRates: Record<string, number> = { [currency]: 1 };
      if (Number.isFinite(oldBasePerNewBase) && oldBasePerNewBase > 0) {
        Object.entries(oldRates).forEach(([code, rate]) => {
          if (code !== currency && Number.isFinite(rate) && rate > 0) exchangeRates[code] = rate / oldBasePerNewBase;
        });
      }
      const used = new Set(d.accounts.map((account) => account.currency || d.currency));
      used.forEach((code) => { if (code !== currency && !(exchangeRates[code] > 0)) exchangeRates[code] = 0; });
      return { ...d, currency, exchangeRates };
    }),
    addCategory: (category) => setData((d) => ({ ...d, categories: [...d.categories, { ...category, id: `custom-${uid()}`, isCustom: true }] })),
    removeCategory: (id) => setData((d) => {
      if (d.txns.some((t) => t.categoryId === id) || d.recurring.some((r) => r.categoryId === id) || d.budgets.some((b) => b.categoryId === id)) return d;
      return { ...d, categories: d.categories.filter((cat) => cat.id !== id) };
    }),
    saveBudget: (budget, id) => setData((d) => {
      const editing = id ? d.budgets.find((b) => b.id === id) : undefined;
      const duplicate = d.budgets.find((b) => b.id !== editing?.id && b.categoryId === budget.categoryId && b.month === budget.month);
      if (duplicate) return { ...d, budgets: d.budgets.filter((b) => b.id !== editing?.id).map((b) => b.id === duplicate.id ? { ...budget, id: duplicate.id } : b) };
      if (editing) return { ...d, budgets: d.budgets.map((b) => b.id === editing.id ? { ...budget, id: editing.id } : b) };
      return { ...d, budgets: [...d.budgets, { ...budget, id: uid() }] };
    }),
    removeBudget: (id) => setData((d) => ({ ...d, budgets: d.budgets.filter((b) => b.id !== id) })),
    saveGoal: (goal, id) => setData((d) => id ? { ...d, goals: d.goals.map((g) => g.id === id ? { ...goal, id } : g) } : { ...d, goals: [...d.goals, { ...goal, id: uid() }] }),
    removeGoal: (id) => setData((d) => ({ ...d, goals: d.goals.filter((g) => g.id !== id) })),
    saveRecurring: (item, id) => {
      const savedId = id ?? uid();
      setData((d) => id
        ? { ...d, recurring: d.recurring.map((r) => r.id === id ? { ...item, anchorDay: item.anchorDay ?? r.anchorDay, id } : r) }
        : { ...d, recurring: [...d.recurring, { ...item, anchorDay: item.anchorDay ?? Number(item.nextDate.slice(8, 10)), id: savedId }] });
      return savedId;
    },
    removeRecurring: (id) => setData((d) => ({ ...d, recurring: d.recurring.filter((r) => r.id !== id) })),
    toggleRecurring: (id) => setData((d) => ({ ...d, recurring: d.recurring.map((r) => r.id === id ? { ...r, active: !r.active } : r) })),
    recordRecurring: (id) => setData((d) => {
      const item = d.recurring.find((r) => r.id === id);
      if (!item || !item.active || item.nextDate > dateKey(new Date())) return d;
      const due = new Date(`${item.nextDate}T12:00:00`);
      if (Number.isNaN(due.getTime())) return d;
      const txn: Txn = { id: uid(), accountId: item.accountId, categoryId: item.categoryId, kind: item.kind, amount: item.amount, note: item.title, date: due.toISOString() };
      return { ...d, txns: [txn, ...d.txns], recurring: d.recurring.map((r) => r.id === id ? { ...r, nextDate: advanceDate(r.nextDate, r.frequency, r.anchorDay) } : r) };
    }),
    replaceData: (next) => {
      const normalized = normaliseData(next);
      const retained = new Set(normalized.txns.map((txn) => txn.receipt?.uri).filter((uri): uri is string => !!uri));
      data.txns.forEach((txn) => { if (txn.receipt?.uri && !retained.has(txn.receipt.uri)) void deleteStoredReceipt(txn.receipt.uri); });
      setData(normalized);
      // This is called only after a user explicitly selects and decrypts a valid backup.
      // The next persistence pass creates a fresh device key if the previous one was lost.
      setStorageError(null);
      setUnlocked(true);
    },
    reset: () => {
      void deleteAllStoredReceipts();
      setData({ ...empty, categories: [...defaultCategories] });
    },
  }), [data, themeMode, setThemeMode, ready, storageError, unlocked, pinEnabled, biometricEnabled, updateBiometric, balanceOf, balanceInBase, netWorth]);

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export const netWorthSeries = (data: Data, _netWorth?: number, days = 30) => calculateNetWorthSeries(data, days);
export const monthlySpendForCategory = (data: Data, categoryId: string, month?: string) => calculateMonthlyCategorySpend(data.txns, categoryId, month, data.accounts, data.currency, data.exchangeRates);
