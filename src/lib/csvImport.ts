import { Account, Category, Txn } from "../types";

export type CsvImportRow = Omit<Txn, "id">;
export type CsvImportResult = { rows: CsvImportRow[]; skipped: number; warnings: string[] };

export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '"') {
      if (quoted && source[i + 1] === '"') { cell += '"'; i += 1; }
      else quoted = !quoted;
    } else if (ch === "," && !quoted) {
      row.push(cell.trim()); cell = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && source[i + 1] === "\n") i += 1;
      row.push(cell.trim()); cell = "";
      if (row.some((v) => v.length)) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some((v) => v.length)) rows.push(row);
  if (quoted) throw new Error("The CSV contains an unfinished quoted field. Export the statement again and retry.");
  return rows;
}

const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const findColumn = (headers: string[], names: string[]) => headers.findIndex((header) => {
  const normalized = norm(header);
  return names.some((name) => normalized === name || normalized.startsWith(name));
});

function parseAmount(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const negativeByParens = /^\(.*\)$/.test(trimmed);
  const cleaned = trimmed.replace(/[()₹$£€\s,]/g, "").replace(/[A-Za-z]/g, "");
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return 0;
  return negativeByParens ? -Math.abs(parsed) : parsed;
}

function parseStatementDate(value: string): string | null {
  const text = value.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    const year = Number(text.slice(0, 4)), month = Number(text.slice(5, 7)), day = Number(text.slice(8, 10));
    const d = new Date(year, month - 1, day);
    return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day
      ? `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
      : null;
  }
  const numeric = text.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})$/);
  if (numeric) {
    // Indian bank statements commonly use DD/MM/YYYY; this is the documented import default.
    const day = Number(numeric[1]), month = Number(numeric[2]), year = Number(numeric[3].length === 2 ? `20${numeric[3]}` : numeric[3]);
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return null;
  }
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
  return null;
}

export function parseBankStatementCsv(
  text: string,
  defaultAccountId: string,
  accounts: Account[],
  categories: Category[],
): CsvImportResult {
  const allRows = parseCsvRows(text);
  if (allRows.length < 2) throw new Error("The CSV needs a header row and at least one transaction row.");
  const headers = allRows[0];
  const dateCol = findColumn(headers, ["date", "transactiondate", "valuedate", "posteddate", "bookingdate"]);
  const descCol = findColumn(headers, ["description", "narration", "details", "payee", "merchant", "particulars", "remarks", "transactiondetails"]);
  const amountCol = findColumn(headers, ["amount", "transactionamount", "value"]);
  const debitCol = findColumn(headers, ["debit", "withdrawal", "withdrawals", "dr", "debitamount"]);
  const creditCol = findColumn(headers, ["credit", "deposit", "deposits", "cr", "creditamount"]);
  const typeCol = findColumn(headers, ["type", "transactiontype", "drcr", "indicator"]);
  const categoryCol = findColumn(headers, ["category", "transactioncategory"]);
  const accountCol = findColumn(headers, ["account", "accountname", "accountnumber", "ledger"]);
  if (dateCol < 0 || (amountCol < 0 && debitCol < 0 && creditCol < 0)) {
    throw new Error("Could not recognise the statement columns. Include a Date column and an Amount column, or separate Debit and Credit columns.");
  }

  const accountByName = new Map(accounts.map((a) => [norm(a.name), a]));
  const categoryByName = new Map(categories.map((c) => [norm(c.name), c]));
  const defaultAccount = accounts.find((a) => a.id === defaultAccountId);
  if (!defaultAccount) throw new Error("Choose the account where imported transactions should be recorded.");

  const output: CsvImportRow[] = [];
  const warnings: string[] = [];
  let skipped = 0;
  allRows.slice(1).forEach((cells, index) => {
    const get = (col: number) => col >= 0 ? (cells[col] ?? "").trim() : "";
    const day = parseStatementDate(get(dateCol));
    let amount = amountCol >= 0 ? parseAmount(get(amountCol)) : 0;
    let kind: "income" | "expense" = amount < 0 ? "expense" : "income";
    if (debitCol >= 0 || creditCol >= 0) {
      const debit = Math.abs(parseAmount(get(debitCol)));
      const credit = Math.abs(parseAmount(get(creditCol)));
      if (debit > 0 && credit > 0) { skipped += 1; warnings.push(`Row ${index + 2}: both debit and credit values were present, so it was skipped.`); return; }
      if (debit > 0) { amount = debit; kind = "expense"; }
      else if (credit > 0) { amount = credit; kind = "income"; }
      else { skipped += 1; return; }
    } else {
      const indicator = norm(get(typeCol));
      if (["debit", "dr", "withdrawal", "withdraw", "expense", "paid", "payment"].includes(indicator)) kind = "expense";
      if (["credit", "cr", "deposit", "income", "received", "refund"].includes(indicator)) kind = "income";
      amount = Math.abs(amount);
    }
    if (!day || !(amount > 0) || !Number.isFinite(amount)) { skipped += 1; return; }
    const account = accountByName.get(norm(get(accountCol))) ?? defaultAccount;
    const desc = get(descCol) || (kind === "income" ? "Imported income" : "Imported expense");
    const matchedCategory = categoryByName.get(norm(get(categoryCol)));
    const fallbackCategory = categories.find((c) => c.kind === kind && c.id === (kind === "income" ? "other-income" : "other"));
    output.push({
      accountId: account.id,
      categoryId: matchedCategory?.kind === kind ? matchedCategory.id : fallbackCategory?.id ?? categories.find((c) => c.kind === kind)?.id ?? "other",
      kind,
      amount: Math.round(amount * 100) / 100,
      note: desc.slice(0, 180),
      date: new Date(`${day}T12:00:00`).toISOString(),
    });
  });
  if (!output.length) throw new Error("No usable transactions were found. Check the date and amount columns in your CSV.");
  return { rows: output, skipped, warnings: warnings.slice(0, 5) };
}

export function csvPreviewKey(row: CsvImportRow) {
  return `${row.date.slice(0, 10)}|${row.kind}|${row.amount.toFixed(2)}|${row.accountId}|${row.note.toLowerCase()}`;
}

/** Remove duplicates both against the saved ledger and within the selected CSV file. */
export function deduplicateImportedTransactions(existing: Txn[], incoming: CsvImportRow[]) {
  const signature = (item: Omit<Txn, "id"> | Txn) => [
    item.accountId, item.kind, Number(item.amount).toFixed(2), item.date.slice(0, 10),
    item.note.trim().toLowerCase(), item.toAccountId ?? "",
  ].join("|");
  const seen = new Set(existing.map(signature));
  const unique: CsvImportRow[] = [];
  for (const item of incoming) {
    const key = signature(item);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return { unique, duplicateCount: incoming.length - unique.length };
}
