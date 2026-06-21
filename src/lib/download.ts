// Trigger a client-side file download from in-memory text. Used to deliver the
// generated QuickBooks-import and exceptions CSVs without a server round-trip.

export function downloadTextFile(
  filename: string,
  content: string,
  mime = "text/csv;charset=utf-8"
) {
  // Prepend a UTF-8 BOM so Excel opens the CSV with correct encoding.
  const blob = new Blob(["﻿", content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
