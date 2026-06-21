// Shared domain types for the reconciliation engine.
//
// A "transaction" is the normalised shape we use regardless of whether a row
// originated from a bank statement (via Google Drive) or a QuickBooks Online
// export. Normalising both sides into the same shape is what lets the engine
// compare them.

export type TransactionSource = "bank" | "quickbooks";

export interface Transaction {
  /** Stable identifier within its source dataset (row index or bank ref). */
  id: string;
  /** Transaction date, normalised to ISO `YYYY-MM-DD`. */
  date: string;
  /** Free-text description / payee / memo. */
  description: string;
  /**
   * Signed amount in the base currency (SGD). Positive = money in (credit),
   * negative = money out (debit). All comparisons happen on this value.
   */
  amount: number;
  /** Where this row came from. */
  source: TransactionSource;
  /** The original, untouched row for display and report round-tripping. */
  raw: Record<string, string>;
}

export type MatchConfidence = "exact" | "fuzzy";

/** A bank row paired with the QuickBooks row it reconciles against. */
export interface MatchedPair {
  bank: Transaction;
  quickbooks: Transaction;
  confidence: MatchConfidence;
  /** Whole days between the two dates (0 for same-day). */
  dateGapDays: number;
}

/**
 * The full result of a reconciliation run. "Unreconciled" items are the
 * actionable output: rows on one side with no counterpart on the other.
 */
export interface ReconciliationResult {
  matched: MatchedPair[];
  /** In the bank statement but not found in QuickBooks. */
  unmatchedBank: Transaction[];
  /** In QuickBooks but not found on the bank statement. */
  unmatchedQuickbooks: Transaction[];
  summary: ReconciliationSummary;
}

export interface ReconciliationSummary {
  bankCount: number;
  quickbooksCount: number;
  matchedCount: number;
  unmatchedBankCount: number;
  unmatchedQuickbooksCount: number;
  /** Sum of bank amounts. */
  bankTotal: number;
  /** Sum of QuickBooks amounts. */
  quickbooksTotal: number;
  /** bankTotal - quickbooksTotal, the headline discrepancy. */
  difference: number;
  currency: string;
}

export interface ReconcileOptions {
  /**
   * Maximum number of days two transactions can differ by and still match.
   * Bank settlement frequently lags the books by a day or two.
   */
  dateToleranceDays?: number;
  /** Reporting currency code (defaults to SGD). */
  currency?: string;
}
