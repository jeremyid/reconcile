"use client";

// Download controls for the two generated reports:
//  1. QuickBooks-import CSV — bank-only items, ready to upload into QuickBooks.
//  2. Exceptions CSV — every unreconciled item on both sides, for review.

import type { ReconciliationResult } from "@/lib/reconcile/types";
import {
  buildExceptionsCsv,
  buildQuickbooksImportCsv,
  reportFilename,
} from "@/lib/reconcile/report";
import { downloadTextFile } from "@/lib/download";

export function ReportDownload({
  result,
}: {
  result: ReconciliationResult;
}) {
  const bankOnly = result.unmatchedBank.length;
  const totalExceptions =
    bankOnly + result.unmatchedQuickbooks.length;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        onClick={() =>
          downloadTextFile(
            reportFilename("quickbooks-import"),
            buildQuickbooksImportCsv(result)
          )
        }
        disabled={bankOnly === 0}
        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        title="Date, Description, Amount — upload via QuickBooks → Banking → Upload from file"
      >
        Download QuickBooks import ({bankOnly})
      </button>

      <button
        onClick={() =>
          downloadTextFile(
            reportFilename("reconciliation-exceptions"),
            buildExceptionsCsv(result)
          )
        }
        disabled={totalExceptions === 0}
        className="rounded-md border border-line bg-canvas px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Download exceptions report ({totalExceptions})
      </button>
    </div>
  );
}
