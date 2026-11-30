export const money = (n: number, cur = "INR") => {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: cur, maximumFractionDigits: 2 }).format(Number.isFinite(n) ? n : 0);
  } catch {
    return `${cur} ${(Number.isFinite(n) ? n : 0).toFixed(2)}`;
  }
};

export const day = (iso: string) => {
  const d = parseDate(iso);
  return d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—";
};

export const dateKey = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export const parseDate = (value: string) => {
  if (!value) return null;
  const d = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const isDateKey = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = parseDate(value);
  return !!parsed && dateKey(parsed) === value;
};
export const monthKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`;
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const greeting = (name?: string) => {
  const trimmed = name?.trim();
  if (trimmed) return `Hi, ${trimmed}`;
  const h = new Date().getHours();
  return h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 21 ? "Good evening" : "Good night";
};

export function advanceDate(dateKeyValue: string, frequency: "weekly" | "monthly" | "yearly", preferredDay?: number) {
  const current = parseDate(dateKeyValue) ?? new Date();
  const dayOfMonth = Math.min(31, Math.max(1, preferredDay ?? current.getDate()));
  const next = new Date(current);
  if (frequency === "weekly") next.setDate(next.getDate() + 7);
  if (frequency === "monthly") {
    next.setDate(1);
    next.setMonth(next.getMonth() + 1);
    const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(dayOfMonth, lastDay));
  }
  if (frequency === "yearly") {
    const month = next.getMonth();
    next.setDate(1);
    next.setFullYear(next.getFullYear() + 1);
    const lastDay = new Date(next.getFullYear(), month + 1, 0).getDate();
    next.setMonth(month);
    next.setDate(Math.min(dayOfMonth, lastDay));
  }
  return dateKey(next);
}
