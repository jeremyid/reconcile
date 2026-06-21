"use client";

// Reconciliation dashboard. Orchestrates the full flow:
//   1. Load a bank statement from Google Drive (server-fetched).
//   2. Upload a QuickBooks Online CSV export (parsed in-browser).
//   3. Run the reconciliation engine.
//   4. Review discrepancies and download QuickBooks-import / exceptions CSVs.
//
// The engine is pure TypeScript, so the comparison runs instantly client-side
// once both datasets are loaded.

import { useMemo, useState } from "react";
import { DrivePicker } from "@/components/DrivePicker";
import { FileUpload } from "@/components/FileUpload";
import { SummaryCards } from "@/components/SummaryCards";
import { ReconciliationTable } from "@/components/ReconciliationTable";
import { ReportDownload } from "@/components/ReportDownload";
import { reconcile } from "@/lib/reconcile/engine";
import type { Transaction } from "@/lib/reconcile/types";

interface Dataset {
  transactions: Transaction[];
  filename: string;
}

const DEFAULT_TOLERANCE = 3;

export default function Page() {
  const [bank, setBank] = useState<Dataset | null>(null);
  const [quickbooks, setQuickbooks] = useState<Dataset | null>(null);
  const [tolerance, setTolerance] = useState(DEFAULT_TOLERANCE);

  const result = useMemo(() => {
    if (!bank || !quickbooks) return null;
    return reconcile(bank.transactions, quickbooks.transactions, {
      dateToleranceDays: tolerance,
    });
  }, [bank, quickbooks, tolerance]);

  return (
    <div className="space-y-6">
      {/* Step 1 + 2: load both datasets. */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="min-h-[16rem] rounded-md border border-line bg-surface p-4">
          <DrivePicker
            onLoaded={(transactions, filename) =>
              setBank({ transactions, filename })
            }
            loadedCount={bank?.transactions.length ?? null}
            filename={bank?.filename ?? null}
          />
        </div>
        <div className="min-h-[16rem] rounded-md border border-line bg-surface p-4">
          <FileUpload
            onLoaded={(transactions, filename) =>
              setQuickbooks({ transactions, filename })
            }
            loadedCount={quickbooks?.transactions.length ?? null}
            filename={quickbooks?.filename ?? null}
          />
        </div>
      </section>

      {/* Controls */}
      <section className="flex flex-wrap items-center gap-4 rounded-md border border-line bg-canvas px-4 py-3">
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Date tolerance
          <select
            value={tolerance}
            onChange={(e) => setTolerance(Number(e.target.value))}
            className="rounded border border-line bg-canvas px-2 py-1 text-sm"
          >
            {[0, 1, 2, 3, 5, 7].map((d) => (
              <option key={d} value={d}>
                {d === 0 ? "Same day" : `± ${d} day${d > 1 ? "s" : ""}`}
              </option>
            ))}
          </select>
        </label>
        <span className="text-xs text-slate-400">
          Transactions match on equal amount within the date tolerance.
        </span>
      </section>

      {/* Step 3 + 4: results. */}
      {!result ? (
        <section className="rounded-md border border-dashed border-line bg-surface px-6 py-12 text-center">
          <p className="text-sm text-slate-500">
            Load a bank statement and a QuickBooks export to begin
            reconciliation.
          </p>
        </section>
      ) : (
        <section className="space-y-4">
          <SummaryCards summary={result.summary} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-700">
              Unreconciled items
            </h2>
            <ReportDownload result={result} />
          </div>
          <ReconciliationTable result={result} />
        </section>
      )}
    </div>
  );
}
