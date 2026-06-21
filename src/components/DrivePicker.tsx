"use client";

// Bank-statement selector backed by Google Drive. Lists files via the server
// API route (which holds the service-account credentials) and, on selection,
// fetches the file's normalised transactions from the server.

import { useCallback, useEffect, useState } from "react";
import type { Transaction } from "@/lib/reconcile/types";

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
}

interface Props {
  onLoaded: (transactions: Transaction[], filename: string) => void;
  loadedCount: number | null;
  filename: string | null;
}

export function DrivePicker({ onLoaded, loadedCount, filename }: Props) {
  const [files, setFiles] = useState<DriveFile[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadList = useCallback(async () => {
    setRefreshing(true);
    setListError(null);
    try {
      const res = await fetch("/api/drive/files");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load files.");
      setFiles(data.files);
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Failed to load files.");
      setFiles([]);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  async function pick(file: DriveFile) {
    setLoadingId(file.id);
    setListError(null);
    try {
      const res = await fetch(`/api/drive/files/${file.id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load file.");
      onLoaded(data.transactions as Transaction[], file.name);
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Failed to load file.");
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">
          Bank statement (Google Drive)
        </h2>
        <button
          onClick={loadList}
          disabled={refreshing}
          className="text-xs text-slate-500 underline-offset-2 hover:underline disabled:opacity-50"
        >
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {loadedCount != null && (
        <div className="mb-2 rounded-md border border-line bg-canvas px-3 py-2">
          <p className="text-sm font-medium text-slate-700">{filename}</p>
          <p className="text-xs text-slate-500">
            {loadedCount} transactions loaded
          </p>
        </div>
      )}

      <div className="flex-1 overflow-auto rounded-md border border-line bg-canvas">
        {listError && (
          <p className="px-3 py-2 text-xs text-red-600">{listError}</p>
        )}
        {files == null && !listError && (
          <p className="px-3 py-3 text-xs text-slate-400">Loading files…</p>
        )}
        {files != null && files.length === 0 && !listError && (
          <p className="px-3 py-3 text-xs text-slate-400">
            No statements found in the configured Drive folder.
          </p>
        )}
        <ul>
          {files?.map((file) => (
            <li key={file.id}>
              <button
                onClick={() => pick(file)}
                disabled={loadingId === file.id}
                className="flex w-full items-center justify-between border-b border-line px-3 py-2 text-left hover:bg-slate-50 disabled:opacity-60"
              >
                <span className="truncate text-sm text-slate-700">
                  {file.name}
                </span>
                <span className="ml-2 shrink-0 text-xs text-slate-400">
                  {loadingId === file.id
                    ? "Loading…"
                    : new Date(file.modifiedTime).toLocaleDateString("en-SG")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
