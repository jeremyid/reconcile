// Unit tests for the pure reconciliation engine and parsers.
// Run with: npm test  (uses Node's built-in test runner + type stripping).

import assert from "node:assert/strict";
import { test } from "node:test";
import { reconcile } from "../src/lib/reconcile/engine.ts";
import { parseCsv, normaliseDate } from "../src/lib/reconcile/parsers.ts";
import { parseAmount } from "../src/lib/reconcile/currency.ts";
import {
  buildQuickbooksImportCsv,
  buildExceptionsCsv,
} from "../src/lib/reconcile/report.ts";
import type { Transaction } from "../src/lib/reconcile/types.ts";

function txn(
  source: "bank" | "quickbooks",
  id: string,
  date: string,
  amount: number,
  description = ""
): Transaction {
  return { id: `${source}-${id}`, source, date, amount, description, raw: {} };
}

test("parseAmount handles accounting formats", () => {
  assert.equal(parseAmount("1,234.56"), 1234.56);
  assert.equal(parseAmount("(1,234.56)"), -1234.56);
  assert.equal(parseAmount("S$ 50.00"), 50);
  assert.equal(parseAmount("-50.00 CR"), -50);
  assert.equal(parseAmount(""), 0);
});

test("normaliseDate handles DD/MM/YYYY and ISO", () => {
  assert.equal(normaliseDate("2025-01-05"), "2025-01-05");
  assert.equal(normaliseDate("05/01/2025"), "2025-01-05");
  assert.equal(normaliseDate("13/01/2025"), "2025-01-13"); // unambiguous day
});

test("exact matches on equal amount + date", () => {
  const bank = [txn("bank", "0", "2025-01-05", -100, "ACME Corp")];
  const qbo = [txn("quickbooks", "0", "2025-01-05", -100, "Acme")];
  const result = reconcile(bank, qbo);
  assert.equal(result.matched.length, 1);
  assert.equal(result.matched[0].confidence, "exact");
  assert.equal(result.unmatchedBank.length, 0);
  assert.equal(result.unmatchedQuickbooks.length, 0);
});

test("fuzzy match within date tolerance, not beyond", () => {
  const bank = [txn("bank", "0", "2025-01-05", 250)];
  const qbo = [txn("quickbooks", "0", "2025-01-07", 250)];
  const within = reconcile(bank, qbo, { dateToleranceDays: 3 });
  assert.equal(within.matched.length, 1);
  assert.equal(within.matched[0].confidence, "fuzzy");

  const beyond = reconcile(bank, qbo, { dateToleranceDays: 1 });
  assert.equal(beyond.matched.length, 0);
  assert.equal(beyond.unmatchedBank.length, 1);
  assert.equal(beyond.unmatchedQuickbooks.length, 1);
});

test("differing amounts never match", () => {
  const bank = [txn("bank", "0", "2025-01-05", -100)];
  const qbo = [txn("quickbooks", "0", "2025-01-05", -100.01)];
  const result = reconcile(bank, qbo);
  assert.equal(result.matched.length, 0);
  assert.equal(result.summary.difference, 0.01);
});

test("exact pass is not stolen by a fuzzy candidate", () => {
  // Two QBO rows of the same amount; the same-day one must win.
  const bank = [txn("bank", "0", "2025-01-05", 500)];
  const qbo = [
    txn("quickbooks", "0", "2025-01-04", 500, "early"),
    txn("quickbooks", "1", "2025-01-05", 500, "exact"),
  ];
  const result = reconcile(bank, qbo);
  assert.equal(result.matched.length, 1);
  assert.equal(result.matched[0].quickbooks.description, "exact");
  assert.equal(result.unmatchedQuickbooks.length, 1);
});

test("CSV with debit/credit columns parses to signed amounts", () => {
  const csv =
    "Date,Description,Debit,Credit\n" +
    "05/01/2025,Rent,1500.00,\n" +
    "06/01/2025,Invoice 22,,2000.00\n";
  const { transactions } = parseCsv(csv, "bank");
  assert.equal(transactions.length, 2);
  assert.equal(transactions[0].amount, -1500);
  assert.equal(transactions[1].amount, 2000);
});

test("report emits QuickBooks 3-column format for bank-only items", () => {
  const bank = [txn("bank", "0", "2025-01-05", -100, "Bank fee")];
  const qbo: Transaction[] = [];
  const result = reconcile(bank, qbo);
  const csv = buildQuickbooksImportCsv(result);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines[0], "Date,Description,Amount");
  assert.equal(lines[1], "05/01/2025,Bank fee,-100.00");

  const exceptions = buildExceptionsCsv(result);
  assert.ok(exceptions.includes("Bank only (missing from QuickBooks)"));
});
