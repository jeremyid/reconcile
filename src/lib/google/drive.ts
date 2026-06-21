// Server-only Google Drive integration.
//
// SECURITY: This module must never be imported by client components. It reads
// the service-account credentials from server environment variables and is used
// exclusively from API routes / server code. `import "server-only"` makes a
// build fail loudly if it is ever pulled into a client bundle, so credentials
// cannot leak into the browser.

import "server-only";
import { google } from "googleapis";
import type { drive_v3 } from "googleapis";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.readonly";

// Mime types we treat as importable statements.
const SPREADSHEET_MIMES = [
  "text/csv",
  "application/vnd.google-apps.spreadsheet",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
];

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
}

function getPrivateKey(): string {
  const key = process.env.GOOGLE_PRIVATE_KEY;
  if (!key) throw new Error("GOOGLE_PRIVATE_KEY is not configured.");
  // Env vars store the key with literal "\n"; restore real newlines.
  return key.replace(/\\n/g, "\n");
}

/** Build an authenticated Drive client from the service-account credentials. */
function driveClient(): drive_v3.Drive {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  if (!email) {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_EMAIL is not configured.");
  }
  const auth = new google.auth.JWT({
    email,
    key: getPrivateKey(),
    scopes: [DRIVE_SCOPE],
  });
  return google.drive({ version: "v3", auth });
}

/**
 * List spreadsheet/CSV files in the configured bank-statements folder
 * (or a specific folder passed in), most-recently-modified first.
 */
export async function listStatementFiles(
  folderId = process.env.GOOGLE_DRIVE_FOLDER_ID
): Promise<DriveFile[]> {
  if (!folderId) throw new Error("GOOGLE_DRIVE_FOLDER_ID is not configured.");

  const drive = driveClient();
  const mimeFilter = SPREADSHEET_MIMES.map((m) => `mimeType='${m}'`).join(" or ");
  const res = await drive.files.list({
    q: `'${folderId}' in parents and trashed=false and (${mimeFilter})`,
    fields: "files(id,name,mimeType,modifiedTime,size)",
    orderBy: "modifiedTime desc",
    pageSize: 100,
    // Support files in Shared Drives as well as My Drive.
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });
  return (res.data.files ?? []) as DriveFile[];
}

/**
 * Download a Drive file's contents as CSV text.
 *
 * Native Google Sheets are exported to CSV; uploaded CSV/Excel files are
 * fetched as-is. Returns UTF-8 text ready for the CSV parser.
 */
export async function downloadFileAsCsv(fileId: string): Promise<string> {
  const drive = driveClient();

  const meta = await drive.files.get({
    fileId,
    fields: "mimeType,name",
    supportsAllDrives: true,
  });
  const mimeType = meta.data.mimeType ?? "";

  if (mimeType === "application/vnd.google-apps.spreadsheet") {
    const res = await drive.files.export(
      { fileId, mimeType: "text/csv" },
      { responseType: "text" }
    );
    return res.data as unknown as string;
  }

  const res = await drive.files.get(
    { fileId, alt: "media", supportsAllDrives: true },
    { responseType: "text" }
  );
  return res.data as unknown as string;
}
