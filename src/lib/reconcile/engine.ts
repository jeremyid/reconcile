// The reconciliation engine.
//
// Strategy: greedily match bank rows to QuickBooks rows in two passes.
//   1. Exact pass  — same amount AND same date. High confidence, done first so
//      a perfect match is never "stolen" by a fuzzy candidate.
//   2. Fuzzy pass  — same amount, dates within tolerance. Among the candidates
//      we pick the closest date, then the most similar description.
//
// Amount is the anchor on both passes: in double-entry bookkeeping the figure
// is what must agree to the cent, so we never match across differing amounts.
// Anything left unmatched on either side is a discrepancy the team must action.

import type {
  MatchedPair,
  ReconcileOptions,
  ReconciliationResult,
  ReconciliationSummary,
  Transaction,
} from "./types";
import { BASE_CURRENCY, sumAmounts, toCents } from "./currency";

const DEFAULT_DATE_TOLERANCE_DAYS = 3;

function daysBetween(a: string, b: string): number {
  if (!a || !b) return Number.POSITIVE_INFINITY;
  const ms = Math.abs(Date.parse(a) - Date.parse(b));
  if (Number.isNaN(ms)) return Number.POSITIVE_INFINITY;
  return Math.round(ms / 86_400_000);
}

/** Normalise a description for comparison: lowercase, alphanumeric tokens. */
function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 1)
  );
}

/** Jaccard similarity of two descriptions, in [0, 1]. */
function descriptionSimilarity(a: string, b: string): number {
  const sa = tokenize(a);
  const sb = tokenize(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let intersection = 0;
  for (const t of sa) if (sb.has(t)) intersection++;
  const union = sa.size + sb.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Reconcile a bank dataset against a QuickBooks dataset.
 *
 * Pure and deterministic — no I/O — so it is unit-testable and can run on the
 * server or client. Inputs are not mutated.
 */
export function reconcile(
  bank: Transaction[],
  quickbooks: Transaction[],
  options: ReconcileOptions = {}
): ReconciliationResult {
  const tolerance = options.dateToleranceDays ?? DEFAULT_DATE_TOLERANCE_DAYS;
  const currency = options.currency ?? BASE_CURRENCY;

  // Index QuickBooks rows by amount-in-cents for O(1) candidate lookup.
  const qboByAmount = new Map<number, Transaction[]>();
  for (const txn of quickbooks) {
    const key = toCents(txn.amount);
    const bucket = qboByAmount.get(key);
    if (bucket) bucket.push(txn);
    else qboByAmount.set(key, [txn]);
  }

  const matched: MatchedPair[] = [];
  const usedQbo = new Set<string>();

  const tryMatch = (bankTxn: Transaction, exactOnly: boolean) => {
    const candidates = (qboByAmount.get(toCents(bankTxn.amount)) ?? []).filter(
      (c) => !usedQbo.has(c.id)
    );
    if (candidates.length === 0) return false;

    let best: { txn: Transaction; gap: number; sim: number } | null = null;
    for (const candidate of candidates) {
      const gap = daysBetween(bankTxn.date, candidate.date);
      if (exactOnly) {
        if (gap !== 0) continue;
      } else if (gap > tolerance) {
        continue;
      }
      const sim = descriptionSimilarity(
        bankTxn.description,
        candidate.description
      );
      // Prefer the smaller date gap; break ties on description similarity.
      if (
        !best ||
        gap < best.gap ||
        (gap === best.gap && sim > best.sim)
      ) {
        best = { txn: candidate, gap, sim };
      }
    }

    if (!best) return false;
    usedQbo.add(best.txn.id);
    matched.push({
      bank: bankTxn,
      quickbooks: best.txn,
      confidence: best.gap === 0 ? "exact" : "fuzzy",
      dateGapDays: best.gap,
    });
    return true;
  };

  const unmatchedBank: Transaction[] = [];

  // Pass 1: exact (same amount + same date) for every bank row.
  const pending: Transaction[] = [];
  for (const bankTxn of bank) {
    if (!tryMatch(bankTxn, true)) pending.push(bankTxn);
  }
  // Pass 2: fuzzy (same amount, date within tolerance) for the leftovers.
  for (const bankTxn of pending) {
    if (!tryMatch(bankTxn, false)) unmatchedBank.push(bankTxn);
  }

  const unmatchedQuickbooks = quickbooks.filter((q) => !usedQbo.has(q.id));

  const bankTotal = sumAmounts(bank.map((t) => t.amount));
  const quickbooksTotal = sumAmounts(quickbooks.map((t) => t.amount));

  const summary: ReconciliationSummary = {
    bankCount: bank.length,
    quickbooksCount: quickbooks.length,
    matchedCount: matched.length,
    unmatchedBankCount: unmatchedBank.length,
    unmatchedQuickbooksCount: unmatchedQuickbooks.length,
    bankTotal,
    quickbooksTotal,
    difference: sumAmounts([bankTotal, -quickbooksTotal]),
    currency,
  };

  return { matched, unmatchedBank, unmatchedQuickbooks, summary };
}
