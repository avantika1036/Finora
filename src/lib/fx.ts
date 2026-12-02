/**
 * Fetches daily reference exchange rates from Frankfurter (ECB data, free, no key).
 * Returns rates expressed as base-currency units per 1 unit of each foreign code —
 * the same convention as Data.exchangeRates. Nothing personal is sent; this is a
 * read-only GET for public reference data. Offline failures are the caller's problem.
 */
export async function fetchExchangeRates(baseCurrency: string): Promise<Record<string, number>> {
  const response = await fetch(`https://api.frankfurter.app/latest?base=${encodeURIComponent(baseCurrency)}`);
  if (!response.ok) throw new Error(`Rate fetch failed (${response.status})`);
  const json = await response.json();
  const rates = json?.rates;
  if (!rates || typeof rates !== "object") throw new Error("Unexpected rate response");
  const out: Record<string, number> = {};
  for (const [code, value] of Object.entries(rates)) {
    // API gives units of `code` per 1 base unit; we store base units per 1 `code` unit.
    const perBase = Number(value);
    if (Number.isFinite(perBase) && perBase > 0) out[code] = 1 / perBase;
  }
  return out;
}
