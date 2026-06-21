// Report generation.
//
// The actionable output of a run is the set of unreconciled items. The primary
// deliverable is a CSV of the bank-only transactions (present on the statement
// but missing from the books) formatted for QuickBooks Online's 3-column bank
// import: `Date, Description, Amount`. An accountant uploads this straight back
// into QuickBooks (Banking → Upload from file) to create the missing entries.
//
// QuickBooks Online's 3-column CSV import spec:
//   - One header row: Date, Description, Amount
//   - Date in a single consistent format (we use DD/MM/YYYY for SG locale)
//   - Amount: positive for money in, negative for money out (one column)

import Papa from "papaparse";
import type { ReconciliationResult, Transaction } from "./types";

/** ISO `YYYY-MM-DD` -> `DD/MM/YYYY` for QuickBooks import. */
function toQuickbooksDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function toImportRows(transactions: Transaction[]) {
  return transactions.map((t) => ({
    Date: toQuickbooksDate(t.date),
    Description: t.description || "(no description)",
    // Two-decimal string, sign preserved — QBO reads negatives as money out.
    Amount: t.amount.toFixed(2),
  }));
}

/**
 * Build the QuickBooks-import CSV for bank transactions missing from the books.
 * This is the file the user downloads and re-uploads into QuickBooks.
 */
export function buildQuickbooksImportCsv(result: ReconciliationResult): string {
  const rows = toImportRows(result.unmatchedBank);
  // unparse always emits the header row, even when there are no data rows,
  // so the user still gets a valid, correctly-shaped template.
  return Papa.unparse(
    { fields: ["Date", "Description", "Amount"], data: rows },
    { newline: "\r\n" }
  );
}

/**
 * Build a fuller "exceptions" CSV documenting every unreconciled item on both
 * sides, for the team's own review (not for QuickBooks import). Includes which
 * side the discrepancy is on so it can be triaged.
 */
export function buildExceptionsCsv(result: ReconciliationResult): string {
  const rows = [
    ...result.unmatchedBank.map((t) => ({
      Side: "Bank only (missing from QuickBooks)",
      Date: toQuickbooksDate(t.date),
      Description: t.description,
      Amount: t.amount.toFixed(2),
    })),
    ...result.unmatchedQuickbooks.map((t) => ({
      Side: "QuickBooks only (missing from bank)",
      Date: toQuickbooksDate(t.date),
      Description: t.description,
      Amount: t.amount.toFixed(2),
    })),
  ];
  return Papa.unparse(
    { fields: ["Side", "Date", "Description", "Amount"], data: rows },
    { newline: "\r\n" }
  );
}

/** A timestamped, filesystem-safe filename for a downloaded report. */
export function reportFilename(prefix: string, ext = "csv"): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${prefix}-${stamp}.${ext}`;
}
