// CSV parsing + normalisation for both data sources.
//
// Bank statements and QuickBooks Online exports use wildly inconsistent column
// headers ("Date" vs "Transaction Date" vs "Posting Date"; one "Amount" column
// vs separate "Debit"/"Credit" columns). Rather than hard-code one bank's
// format, we detect columns by matching header names against known aliases.

import Papa from "papaparse";
import type { Transaction, TransactionSource } from "./types";
import { parseAmount } from "./currency";

// Candidate header names, lower-cased, in priority order.
const DATE_KEYS = [
  "date",
  "transaction date",
  "posting date",
  "posted date",
  "value date",
  "txn date",
];
const DESC_KEYS = [
  "description",
  "memo",
  "memo/description",
  "details",
  "narrative",
  "payee",
  "name",
  "reference",
  "particulars",
];
const AMOUNT_KEYS = ["amount", "value", "txn amount", "transaction amount"];
const DEBIT_KEYS = ["debit", "withdrawal", "withdrawals", "money out", "paid out"];
const CREDIT_KEYS = ["credit", "deposit", "deposits", "money in", "paid in"];

function findKey(headers: string[], candidates: string[]): string | undefined {
  const lower = headers.map((h) => h.trim().toLowerCase());
  for (const candidate of candidates) {
    const idx = lower.indexOf(candidate);
    if (idx !== -1) return headers[idx];
  }
  // Fall back to a partial/contains match.
  for (const candidate of candidates) {
    const idx = lower.findIndex((h) => h.includes(candidate));
    if (idx !== -1) return headers[idx];
  }
  return undefined;
}

/**
 * Normalise a date string to ISO `YYYY-MM-DD`.
 *
 * Accepts ISO, `DD/MM/YYYY` (default for SG/UK bank exports), `MM/DD/YYYY`
 * when unambiguous, and `D MMM YYYY`. Returns "" if it can't be parsed so the
 * caller can decide how to handle it rather than guessing a wrong date.
 */
export function normaliseDate(value: string): string {
  const s = (value || "").trim();
  if (!s) return "";

  // Already ISO (YYYY-MM-DD or full ISO timestamp).
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  // Numeric D/M/Y or M/D/Y with - . or / separators.
  const dmy = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
  if (dmy) {
    let [, a, b, y] = dmy;
    let day = parseInt(a, 10);
    let month = parseInt(b, 10);
    // If the first field can't be a day, it must be the month (US format).
    if (day > 12 && month <= 12) {
      // a=day, b=month — already correct.
    } else if (month > 12 && day <= 12) {
      [day, month] = [month, day];
    }
    let year = parseInt(y, 10);
    if (year < 100) year += year < 70 ? 2000 : 1900;
    return `${year}-${pad(month)}-${pad(day)}`;
  }

  // "5 Jan 2025" / "5 January 2025" / "Jan 5, 2025"
  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) {
    const d = new Date(parsed);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  return "";
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export interface ParseResult {
  transactions: Transaction[];
  /** Non-fatal problems (unparseable dates, skipped rows) for the UI. */
  warnings: string[];
}

/**
 * Parse raw CSV text into normalised transactions.
 *
 * @param csv      Raw CSV file contents.
 * @param source   Which dataset this is, used for ids + the report later.
 */
export function parseCsv(csv: string, source: TransactionSource): ParseResult {
  const warnings: string[] = [];
  const parsed = Papa.parse<Record<string, string>>(csv, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });

  if (parsed.errors.length) {
    for (const e of parsed.errors.slice(0, 5)) {
      warnings.push(`Row ${e.row}: ${e.message}`);
    }
  }

  const headers = parsed.meta.fields ?? [];
  if (headers.length === 0) {
    return { transactions: [], warnings: ["No header row found in CSV."] };
  }

  const dateKey = findKey(headers, DATE_KEYS);
  const descKey = findKey(headers, DESC_KEYS);
  const amountKey = findKey(headers, AMOUNT_KEYS);
  const debitKey = findKey(headers, DEBIT_KEYS);
  const creditKey = findKey(headers, CREDIT_KEYS);

  if (!dateKey) warnings.push("Could not find a date column.");
  if (!amountKey && !debitKey && !creditKey) {
    warnings.push("Could not find an amount (or debit/credit) column.");
  }

  const transactions: Transaction[] = [];

  parsed.data.forEach((row, index) => {
    const rawDate = dateKey ? row[dateKey] ?? "" : "";
    const date = normaliseDate(rawDate);
    if (rawDate && !date) {
      warnings.push(`Row ${index + 2}: unrecognised date "${rawDate}".`);
    }

    const description = (descKey ? row[descKey] ?? "" : "").trim();

    let amount: number;
    if (amountKey && (row[amountKey] ?? "").trim() !== "") {
      amount = parseAmount(row[amountKey]);
    } else {
      // Separate debit/credit columns: credits add, debits subtract.
      const credit = creditKey ? Math.abs(parseAmount(row[creditKey])) : 0;
      const debit = debitKey ? Math.abs(parseAmount(row[debitKey])) : 0;
      amount = credit - debit;
    }

    // Skip rows that are entirely empty (no date, no amount, no description).
    if (!date && amount === 0 && !description) return;

    transactions.push({
      id: `${source}-${index}`,
      date,
      description,
      amount,
      source,
      raw: row,
    });
  });

  return { transactions, warnings };
}
