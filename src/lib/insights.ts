import { Account, Category, Txn } from "../types";
import { convertToBase } from "./finance";
import { dateKey } from "./format";

export type PeriodTotals = { income: number; expense: number; net: number; count: number };
type FxContext = { accounts?: Account[]; baseCurrency?: string; rates?: Record<string, number> };

export function transactionsInRange(txns: Txn[], from: string, to: string) {
  return txns.filter((txn) => {
    if (txn.kind === "transfer") return false;
    const key = dateKey(new Date(txn.date));
    return key >= from && key <= to;
  });
}

function amountInBase(txn: Txn, accountMap: Map<string, Account>, baseCurrency: string, rates: Record<string, number>) {
  const currency = accountMap.get(txn.accountId)?.currency || baseCurrency;
  return convertToBase(txn.amount, currency, baseCurrency, rates);
}

export function summarizeRange(txns: Txn[], from: string, to: string, context: FxContext = {}): PeriodTotals {
  const filtered = transactionsInRange(txns, from, to);
  const accounts = new Map((context.accounts ?? []).map((account) => [account.id, account]));
  const baseCurrency = context.baseCurrency ?? "INR";
  const rates = context.rates ?? {};
  const income = filtered.filter((txn) => txn.kind === "income").reduce((sum, txn) => sum + amountInBase(txn, accounts, baseCurrency, rates), 0);
  const expense = filtered.filter((txn) => txn.kind === "expense").reduce((sum, txn) => sum + amountInBase(txn, accounts, baseCurrency, rates), 0);
  return { income, expense, net: income - expense, count: filtered.length };
}

export function monthlyTrend(txns: Txn[], count: number, endDate = new Date(), context: FxContext = {}) {
  const months: { key: string; label: string; income: number; expense: number; net: number }[] = [];
  const end = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const month = new Date(end.getFullYear(), end.getMonth() - offset, 1);
    const from = dateKey(month);
    const to = dateKey(new Date(month.getFullYear(), month.getMonth() + 1, 0));
    const totals = summarizeRange(txns, from, to, context);
    months.push({ key: from.slice(0, 7), label: month.toLocaleDateString("en-IN", { month: "short" }), income: totals.income, expense: totals.expense, net: totals.net });
  }
  return months;
}

export function categoryBreakdown(txns: Txn[], categories: Category[], from: string, to: string, context: FxContext = {}) {
  const expenses = transactionsInRange(txns, from, to).filter((txn) => txn.kind === "expense");
  const accounts = new Map((context.accounts ?? []).map((account) => [account.id, account]));
  const baseCurrency = context.baseCurrency ?? "INR";
  const rates = context.rates ?? {};
  const totals = new Map<string, number>();
  expenses.forEach((txn) => totals.set(txn.categoryId, (totals.get(txn.categoryId) ?? 0) + amountInBase(txn, accounts, baseCurrency, rates)));
  return categories.map((category) => ({ category, amount: totals.get(category.id) ?? 0 })).filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount);
}
