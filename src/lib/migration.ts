import { Account, Category, Data, Txn } from "../types";

const normaliseName = (value: string) => value.trim().toLocaleLowerCase();

const iconForLegacyCategory = (name: string) => {
  const key = normaliseName(name);
  if (key.includes("grocer") || key.includes("market")) return "cart-outline";
  if (key.includes("transport") || key.includes("travel") || key.includes("trip")) return "car-outline";
  if (key.includes("food") || key.includes("dining") || key.includes("restaurant")) return "restaurant-outline";
  if (key.includes("shop")) return "bag-handle-outline";
  if (key.includes("home") || key.includes("rent")) return "home-outline";
  if (key.includes("health") || key.includes("medical")) return "fitness-outline";
  if (key.includes("salary") || key.includes("business")) return "briefcase-outline";
  return "pricetag-outline";
};

const incomeLike = (name: string) => /salary|income|interest|business|bonus|refund|cashback/.test(normaliseName(name));

/**
 * Imports the old Spendy local transaction/category format into Finora's ledger.
 * Returns null when there is no meaningful legacy data to import.
 */
export function migrateLegacySpendy(
  rawTransactions: unknown,
  rawCategories: unknown,
  defaults: Category[],
): Data | null {
  const legacyTransactions = Array.isArray(rawTransactions) ? rawTransactions : [];
  const legacyCategories = Array.isArray(rawCategories) ? rawCategories : [];
  if (legacyTransactions.length === 0 && legacyCategories.length === 0) return null;

  const categories: Category[] = defaults.map((category) => ({ ...category }));
  const palette = ["#35C59A", "#55A9D6", "#B49AF5", "#D6A34D", "#E08D79", "#6FA7A0", "#8CA0B5"];

  const findOrCreateCategory = (nameValue: unknown, kind: "expense" | "income") => {
    const name = typeof nameValue === "string" && nameValue.trim() ? nameValue.trim() : kind === "income" ? "Other income" : "Other";
    const key = normaliseName(name);
    const alias = key === "food" || key === "food & drink" ? "dining" : key === "other" && kind === "income" ? "other-income" : "";
    const existing = categories.find((category) => category.kind === kind && (normaliseName(category.name) === key || (!!alias && category.id === alias)));
    if (existing) return existing.id;

    const idBase = `legacy-${kind}-${key.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "other"}`;
    let id = idBase;
    let suffix = 2;
    while (categories.some((category) => category.id === id)) id = `${idBase}-${suffix++}`;
    categories.push({
      id,
      name,
      icon: iconForLegacyCategory(name),
      color: palette[categories.length % palette.length],
      kind,
      isCustom: true,
    });
    return id;
  };

  // Keep old custom categories even when they have not been used yet.
  legacyCategories.forEach((value) => {
    if (typeof value === "string") findOrCreateCategory(value, incomeLike(value) ? "income" : "expense");
    else if (value && typeof value === "object" && typeof (value as any).name === "string") {
      const name = (value as any).name as string;
      findOrCreateCategory(name, incomeLike(name) ? "income" : "expense");
    }
  });

  const accountId = "legacy-personal-account";
  const txns: Txn[] = legacyTransactions.flatMap((value, index) => {
    if (!value || typeof value !== "object") return [];
    const legacy = value as Record<string, unknown>;
    const kind: "income" | "expense" = legacy.type === "income" || legacy.kind === "income" ? "income" : "expense";
    const amount = Number(legacy.amount);
    if (!Number.isFinite(amount) || amount <= 0) return [];
    const rawDate = typeof legacy.date === "string" ? legacy.date : "";
    const parsedDate = rawDate ? new Date(rawDate) : new Date();
    const date = Number.isNaN(parsedDate.getTime()) ? new Date().toISOString() : parsedDate.toISOString();
    const categoryName = typeof legacy.category === "string" ? legacy.category : typeof legacy.categoryName === "string" ? legacy.categoryName : "Other";
    const categoryId = findOrCreateCategory(categoryName, kind);
    const note = typeof legacy.title === "string" ? legacy.title : typeof legacy.note === "string" ? legacy.note : "";
    const id = typeof legacy.id === "string" || typeof legacy.id === "number" ? `legacy-${String(legacy.id)}` : `legacy-transaction-${index + 1}`;
    return [{
      id,
      accountId,
      categoryId,
      kind,
      amount: Math.round(amount * 100) / 100,
      note,
      date,
    }];
  });

  const accounts: Account[] = txns.length > 0
    ? [{ id: accountId, name: "Personal account", type: "bank", opening: 0 }]
    : [];

  return {
    accounts,
    txns,
    categories,
    recurring: [],
    budgets: [],
    goals: [],
    currency: "INR",
    exchangeRates: { INR: 1 },
  };
}
