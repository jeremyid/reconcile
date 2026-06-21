"use client";

// QuickBooks export upload. Reads the chosen CSV entirely in the browser and
// hands normalised transactions back to the parent — no upload to our servers,
// so sensitive ledger data never leaves the user's machine unnecessarily.

import { useRef, useState } from "react";
import { parseCsv } from "@/lib/reconcile/parsers";
import type { Transaction } from "@/lib/reconcile/types";

interface Props {
  onLoaded: (transactions: Transaction[], filename: string) => void;
  loadedCount: number | null;
  filename: string | null;
}

export function FileUpload({ onLoaded, loadedCount, filename }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  async function handleFile(file: File) {
    setError(null);
    setWarnings([]);
    if (!/\.(csv|txt)$/i.test(file.name)) {
      setError("Please choose a .csv file exported from QuickBooks Online.");
      return;
    }
    const text = await file.text();
    const { transactions, warnings } = parseCsv(text, "quickbooks");
    if (transactions.length === 0) {
      setError("No transactions found in that file.");
      return;
    }
    setWarnings(warnings);
    onLoaded(transactions, file.name);
  }

  return (
    <div className="flex h-full flex-col">
      <h2 className="mb-2 text-sm font-semibold text-slate-700">
        QuickBooks export
      </h2>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
        onClick={() => inputRef.current?.click()}
        className={`flex flex-1 cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed px-4 py-8 text-center transition-colors ${
          dragging
            ? "border-slate-400 bg-slate-50"
            : "border-line bg-canvas hover:border-slate-300"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
        {loadedCount != null ? (
          <div>
            <p className="text-sm font-medium text-slate-700">{filename}</p>
            <p className="text-xs text-slate-500">
              {loadedCount} transactions loaded · click to replace
            </p>
          </div>
        ) : (
          <div>
            <p className="text-sm font-medium text-slate-600">
              Drop QuickBooks CSV here
            </p>
            <p className="text-xs text-slate-400">or click to browse</p>
          </div>
        )}
      </div>

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      {warnings.length > 0 && (
        <details className="mt-2 text-xs text-amber-600">
          <summary className="cursor-pointer">
            {warnings.length} parsing warning(s)
          </summary>
          <ul className="mt-1 list-disc pl-4">
            {warnings.slice(0, 10).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
