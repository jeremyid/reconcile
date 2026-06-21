"use client";

// Headline metrics for a reconciliation run. The "difference" card is the one
// accountants watch: zero means the two sides tie out.

import type { ReconciliationSummary } from "@/lib/reconcile/types";
import { formatMoney } from "@/lib/reconcile/currency";

function Card({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "good" | "warn";
}) {
  const valueColor =
    tone === "good"
      ? "text-emerald-700"
      : tone === "warn"
        ? "text-red-700"
        : "text-slate-900";
  return (
    <div className="rounded-md border border-line bg-canvas px-4 py-3">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 font-mono text-lg tabular-nums ${valueColor}`}>
        {value}
      </p>
      {sub && <p className="text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

export function SummaryCards({ summary }: { summary: ReconciliationSummary }) {
  const balanced = Math.abs(summary.difference) < 0.005;
  const unmatched =
    summary.unmatchedBankCount + summary.unmatchedQuickbooksCount;

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Card
        label="Matched"
        value={String(summary.matchedCount)}
        sub={`of ${summary.bankCount} bank · ${summary.quickbooksCount} QB`}
        tone="good"
      />
      <Card
        label="Unreconciled"
        value={String(unmatched)}
        sub={`${summary.unmatchedBankCount} bank · ${summary.unmatchedQuickbooksCount} QB`}
        tone={unmatched > 0 ? "warn" : "good"}
      />
      <Card
        label="Bank total"
        value={formatMoney(summary.bankTotal, summary.currency)}
        sub="net movement"
      />
      <Card
        label="Difference"
        value={formatMoney(summary.difference, summary.currency)}
        sub={balanced ? "balanced" : "bank − QuickBooks"}
        tone={balanced ? "good" : "warn"}
      />
    </div>
  );
}
