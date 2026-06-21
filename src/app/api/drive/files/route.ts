// GET /api/drive/files
// Lists the bank-statement spreadsheets in the configured Google Drive folder.
// Runs entirely on the server; credentials never reach the client.

import { NextResponse } from "next/server";
import { listStatementFiles } from "@/lib/google/drive";

// Drive access uses Node APIs (googleapis), so force the Node.js runtime.
export const runtime = "nodejs";
// Always fetch fresh — the folder's contents change as statements are added.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const files = await listStatementFiles();
    return NextResponse.json({ files });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `Failed to list Drive files: ${message}` },
      { status: 500 }
    );
  }
}
