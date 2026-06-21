// Currency + numeric helpers. The base currency is SGD; we store and compare
// every amount in cents (integers) internally to avoid floating-point drift —
// e.g. 0.1 + 0.2 !== 0.3 in IEEE-754, which would create phantom discrepancies.

export const BASE_CURRENCY =
  process.env.NEXT_PUBLIC_BASE_CURRENCY?.trim() || "SGD";

/** Round a number to whole cents, returned as a Number with 2 decimals. */
export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

/**
 * Parse a money string from a CSV cell into a number.
 *
 * Handles the messy real-world formats accountants paste in:
 *   "1,234.56"   -> 1234.56
 *   "(1,234.56)" -> -1234.56   (accounting negatives)
 *   "S$ 1,234.56"-> 1234.56
 *   "-50.00 CR"  -> -50
 *   ""           -> 0
 */
export function parseAmount(value: string | number | undefined | null): number {
  if (value === undefined || value === null) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;

  let s = value.trim();
  if (!s) return 0;

  // Parenthesised numbers are negative in accounting notation.
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }

  // Strip currency symbols, codes, and thousands separators — keep digits,
  // a single sign, and the decimal point.
  s = s.replace(/[^0-9.\-]/g, "");

  const n = parseFloat(s);
  if (!Number.isFinite(n)) return 0;
  return negative ? -Math.abs(n) : n;
}

/** Format an amount for display, e.g. `S$1,234.56` / `-S$50.00`. */
export function formatMoney(amount: number, currency = BASE_CURRENCY): string {
  try {
    return new Intl.NumberFormat("en-SG", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
    }).format(amount);
  } catch {
    // Unknown currency code — fall back to a plain formatted number.
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/** Sum a list of amounts without floating-point accumulation error. */
export function sumAmounts(amounts: number[]): number {
  const cents = amounts.reduce((acc, a) => acc + toCents(a), 0);
  return fromCents(cents);
}
