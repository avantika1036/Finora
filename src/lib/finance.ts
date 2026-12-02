import { Account, Budget, Data, Txn } from "../types";
import { dateKey, monthKey } from "./format";

export function rateToBase(currency: string | undefined, baseCurrency: string, rates: Record<string, number> = {}) {
  const code = currency || baseCurrency;
  if (code === baseCurrency) return 1;
  const rate = Number(rates[code]);
  return Number.isFinite(rate) && rate > 0 ? rate : 0;
}

export function convertToBase(amount: number, currency: string | undefined, baseCurrency: string, rates: Record<string, number> = {}) {
  return amount * rateToBase(currency, baseCurrency, rates);
}

export function convertBetweenCurrencies(amount: number, fromCurrency: string, toCurrency: string, baseCurrency: string, rates: Record<string, number> = {}) {
  const fromRate = rateToBase(fromCurrency, baseCurrency, rates);
  const toRate = rateToBase(toCurrency, baseCurrency, rates);
  if (!fromRate || !toRate) return null;
  return amount * fromRate / toRate;
}

/** Converts a transaction amount to base currency, preferring the rate snapshotted at entry time. */
export function txnToBase(txn: Txn, account: Account | undefined, baseCurrency: string, rates: Record<string, number> = {}) {
  const snapshot = Number(txn.rateToBase);
  const effective = Number.isFinite(snapshot) && snapshot > 0
    ? snapshot
    : rateToBase(account?.currency, baseCurrency, rates);
  return txn.amount * effective;
}

/** Current ledger balance for one account, including transfers and cross-currency destination amounts. */
export function calculateAccountBalance(account: Account, txns: Txn[]) {
  return txns.reduce((balance, txn) => {
    if (txn.kind === "transfer") {
      if (txn.accountId === account.id) return balance + (account.type === "debt" ? txn.amount : -txn.amount);
      if (txn.toAccountId === account.id) {
        const incoming = Number.isFinite(txn.toAmount) ? Number(txn.toAmount) : txn.amount;
        return balance + (account.type === "debt" ? -incoming : incoming);
      }
      return balance;
    }
    if (txn.accountId !== account.id) return balance;
    const change = txn.kind === "income" ? txn.amount : -txn.amount;
    return balance + (account.type === "debt" ? -change : change);
  }, account.opening);
}

/** Assets minus liabilities, converted using user-managed rates. Missing rates contribute zero and are surfaced in Settings. */
export function calculateNetWorth(accounts: Account[], txns: Txn[], baseCurrency = "INR", rates: Record<string, number> = {}) {
  return accounts.reduce((total, account) => {
    const balance = calculateAccountBalance(account, txns);
    const signed = account.type === "debt" ? -balance : balance;
    return total + convertToBase(signed, account.currency || baseCurrency, baseCurrency, rates);
  }, 0);
}

export function calculateNetWorthSeries(data: Data, days = 30, today = new Date()) {
  const points: number[] = [];
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const cutoff = new Date(end.getFullYear(), end.getMonth(), end.getDate() - offset);
    const cutoffKey = dateKey(cutoff);
    const knownTransactions = data.txns.filter((txn) => dateKey(new Date(txn.date)) <= cutoffKey);
    const knownAccounts = data.accounts.filter((account) => !account.createdAt || dateKey(new Date(account.createdAt)) <= cutoffKey);
    points.push(calculateNetWorth(knownAccounts, knownTransactions, data.currency, data.exchangeRates));
  }
  return points;
}

export function calculateMonthlyCategorySpend(
  txns: Txn[], categoryId: string, month = monthKey(), accounts: Account[] = [], baseCurrency = "INR", rates: Record<string, number> = {},
) {
  const accountMap = new Map(accounts.map((account) => [account.id, account]));
  return txns
    .filter((txn) => txn.kind === "expense" && txn.categoryId === categoryId && dateKey(new Date(txn.date)).slice(0, 7) === month)
    .reduce((sum, txn) => sum + txnToBase(txn, accountMap.get(txn.accountId), baseCurrency, rates), 0);
}

export function calculateBudgetProgress(budget: Budget, txns: Txn[], accounts: Account[] = [], baseCurrency = "INR", rates: Record<string, number> = {}) {
  const spent = calculateMonthlyCategorySpend(txns, budget.categoryId, budget.month, accounts, baseCurrency, rates);
  return { spent, remaining: budget.amount - spent, percentage: budget.amount > 0 ? spent / budget.amount : 0 };
}
