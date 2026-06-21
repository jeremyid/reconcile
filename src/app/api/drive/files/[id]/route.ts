// GET /api/drive/files/:id
// Downloads a single Drive file and returns it as normalised transactions.
// Parsing happens server-side so the same engine code path is used regardless
// of source, and the client receives clean JSON rather than raw CSV.

import { NextRequest, NextResponse } from "next/server";
import { downloadFileAsCsv } from "@/lib/google/drive";
import { parseCsv } from "@/lib/reconcile/parsers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const fileId = params.id;
  if (!fileId) {
    return NextResponse.json({ error: "Missing file id." }, { status: 400 });
  }

  try {
    const csv = await downloadFileAsCsv(fileId);
    const { transactions, warnings } = parseCsv(csv, "bank");
    return NextResponse.json({ transactions, warnings });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `Failed to download file: ${message}` },
      { status: 500 }
    );
  }
}
