"use client";

// Tabbed, data-dense views of a reconciliation result: the unreconciled items
// on each side (the actionable output) plus the matched pairs for audit.

import { useState } from "react";
import type { ReconciliationResult, Transaction } from "@/lib/reconcile/types";
import { formatMoney } from "@/lib/reconcile/currency";

type Tab = "bank" | "quickbooks" | "matched";

function AmountCell({ amount, currency }: { amount: number; currency: string }) {
  return (
    <td
      className={`num ${amount < 0 ? "text-red-600" : "text-slate-700"}`}
    >
      {formatMoney(amount, currency)}
    </td>
  );
}

function UnmatchedTable({
  rows,
  currency,
  emptyLabel,
}: {
  rows: Transaction[];
  currency: string;
  emptyLabel: string;
}) {
  if (rows.length === 0) {
    return (
      <p className="px-3 py-6 text-center text-sm text-slate-400">
        {emptyLabel}
      </p>
    );
  }
  return (
    <table className="data-table">
      <thead>
        <tr>
          <th className="w-28">Date</th>
          <th>Description</th>
          <th className="w-36 text-right">Amount</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((t) => (
          <tr key={t.id}>
            <td className="whitespace-nowrap font-mono text-xs">{t.date}</td>
            <td>{t.description || "—"}</td>
            <AmountCell amount={t.amount} currency={currency} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ReconciliationTable({
  result,
}: {
  result: ReconciliationResult;
}) {
  const [tab, setTab] = useState<Tab>("bank");
  const { currency } = result.summary;

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "bank", label: "Bank only", count: result.unmatchedBank.length },
    {
      id: "quickbooks",
      label: "QuickBooks only",
      count: result.unmatchedQuickbooks.length,
    },
    { id: "matched", label: "Matched", count: result.matched.length },
  ];

  return (
    <div className="rounded-md border border-line bg-canvas">
      <div className="flex border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              tab === t.id
                ? "border-b-2 border-slate-800 text-slate-900"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {t.label}
            <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">
              {t.count}
            </span>
          </button>
        ))}
      </div>

      <div className="max-h-[28rem] overflow-auto">
        {tab === "bank" && (
          <UnmatchedTable
            rows={result.unmatchedBank}
            currency={currency}
            emptyLabel="Every bank transaction was matched in QuickBooks."
          />
        )}
        {tab === "quickbooks" && (
          <UnmatchedTable
            rows={result.unmatchedQuickbooks}
            currency={currency}
            emptyLabel="Every QuickBooks transaction was matched on the bank statement."
          />
        )}
        {tab === "matched" && (
          <table className="data-table">
            <thead>
              <tr>
                <th className="w-28">Bank date</th>
                <th>Bank description</th>
                <th className="w-28">QB date</th>
                <th>QB description</th>
                <th className="w-32 text-right">Amount</th>
                <th className="w-20 text-center">Match</th>
              </tr>
            </thead>
            <tbody>
              {result.matched.map((m, i) => (
                <tr key={i}>
                  <td className="whitespace-nowrap font-mono text-xs">
                    {m.bank.date}
                  </td>
                  <td>{m.bank.description || "—"}</td>
                  <td className="whitespace-nowrap font-mono text-xs">
                    {m.quickbooks.date}
                  </td>
                  <td>{m.quickbooks.description || "—"}</td>
                  <AmountCell amount={m.bank.amount} currency={currency} />
                  <td className="text-center">
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs ${
                        m.confidence === "exact"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                      title={
                        m.confidence === "fuzzy"
                          ? `${m.dateGapDays} day gap`
                          : "exact date + amount"
                      }
                    >
                      {m.confidence}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
