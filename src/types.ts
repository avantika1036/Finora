export type AccountType = "cash" | "bank" | "savings" | "debt";
export type Account = { id: string; name: string; type: AccountType; opening: number; currency?: string; createdAt?: string; lowBalanceThreshold?: number };

export type ReceiptAttachment = {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
};

export type Category = {
  id: string;
  name: string;
  icon: string;
  color: string;
  kind: "expense" | "income";
  isCustom?: boolean;
};

export type TransactionKind = "expense" | "income" | "transfer";
export type Txn = {
  id: string;
  /** Source account for transfers; ordinary account for income/expense. */
  accountId: string;
  /** Destination account, only used when kind === "transfer". */
  toAccountId?: string;
  /** Destination amount for cross-currency transfers. */
  toAmount?: number;
  categoryId: string;
  kind: TransactionKind;
  amount: number;
  /** Exchange rate snapshot (base-currency units per 1 account-currency unit) captured when the txn was saved. */
  rateToBase?: number;
  note: string;
  date: string;
  receipt?: ReceiptAttachment;
};

export type RecurringFrequency = "weekly" | "monthly" | "yearly";
export type RecurringItem = {
  id: string;
  title: string;
  amount: number;
  kind: "expense" | "income";
  accountId: string;
  categoryId: string;
  frequency: RecurringFrequency;
  nextDate: string;
  active: boolean;
  reminderEnabled?: boolean;
  anchorDay?: number;
};

export type Budget = { id: string; categoryId: string; amount: number; month: string };
export type Goal = { id: string; name: string; targetAmount: number; savedAmount: number; targetDate?: string; color: string };

export type Data = {
  accounts: Account[];
  txns: Txn[];
  categories: Category[];
  recurring: RecurringItem[];
  budgets: Budget[];
  goals: Goal[];
  /** Reporting/display currency. Exchange rates express 1 unit of foreign currency in this base currency. */
  currency: string;
  exchangeRates: Record<string, number>;
  /** ISO timestamp of the last successful automatic rate refresh. */
  ratesUpdatedAt?: string;
  /** Optional display name shown in the home greeting. Stored inside the encrypted vault. */
  displayName?: string;
};
