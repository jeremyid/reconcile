# Reconcile

A financial reconciliation tool for accounting teams. It pulls **bank
statements from Google Drive**, accepts **QuickBooks Online CSV exports**,
matches the two datasets, and produces a **downloadable report of unreconciled
items formatted for QuickBooks import**.

- **Base / reporting currency:** SGD
- **Stack:** Next.js (App Router) · Tailwind CSS · Supabase · Google Drive API
- **Aesthetic:** minimalist, data-dense, slate/white

---

## How it works

```
┌──────────────────┐        ┌──────────────────────┐
│  Google Drive    │        │  QuickBooks Online    │
│  bank statements │        │  CSV export (browser) │
└────────┬─────────┘        └──────────┬───────────┘
         │ server-side (service account)│ parsed in-browser
         ▼                              ▼
   /api/drive/files[/:id] ──────► Reconciliation engine ──────► Reports
   (credentials stay server-side)  (pure TypeScript)            • QuickBooks import CSV
                                                                • Exceptions CSV
```

1. **Google Drive integration** (`src/lib/google/drive.ts`, `src/app/api/drive/…`)
   — a Google Cloud **service account** reads spreadsheets/CSVs from a shared
   Drive folder. Runs only on the server (`import "server-only"`); credentials
   never reach the browser.
2. **QuickBooks upload** (`src/components/FileUpload.tsx`) — the CSV is read and
   parsed entirely in the browser, so ledger data isn't shipped to our servers.
3. **Reconciliation engine** (`src/lib/reconcile/engine.ts`) — a pure,
   deterministic, unit-tested module. Matches on equal amount (to the cent) with
   a configurable date tolerance, in an exact-first then fuzzy pass.
4. **Reports** (`src/lib/reconcile/report.ts`) — a QuickBooks 3-column import CSV
   (`Date, Description, Amount`) of the bank-only items, plus a full exceptions
   report for both sides.

## Security

- **No API keys or credentials in frontend code.** All secrets are read from
  server-only environment variables. `src/lib/google/drive.ts` and
  `src/lib/supabase/server.ts` use `import "server-only"`, which makes the build
  fail if they're ever pulled into a client bundle.
- Only `NEXT_PUBLIC_*` values reach the browser: the Supabase URL + **anon** key
  (gated by Row Level Security) and the base currency. The Supabase
  **service-role** key and Google service-account key stay on the server.
- `.env*` files are git-ignored.

## Setup

```bash
npm install
cp .env.example .env.local   # then fill in real values
npm run dev                  # http://localhost:3000
```

### Environment variables

See `.env.example`. Summary:

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | client | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client | Supabase anon key (RLS-protected) |
| `SUPABASE_SERVICE_ROLE_KEY` | **server** | Privileged Supabase access |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | **server** | Drive service-account identity |
| `GOOGLE_PRIVATE_KEY` | **server** | Drive service-account key |
| `GOOGLE_DRIVE_FOLDER_ID` | **server** | Folder holding bank statements |
| `NEXT_PUBLIC_BASE_CURRENCY` | client | Reporting currency (default `SGD`) |

### Google Drive service account

1. In Google Cloud, create a service account and enable the **Drive API**.
2. Create a JSON key; copy `client_email` → `GOOGLE_SERVICE_ACCOUNT_EMAIL` and
   `private_key` → `GOOGLE_PRIVATE_KEY` (keep the `\n` escapes).
3. **Share** the Drive folder of bank statements with the service-account email
   (Viewer is enough), and set `GOOGLE_DRIVE_FOLDER_ID` to that folder's id.

### Supabase (optional persistence)

Run `supabase/schema.sql` in the Supabase SQL editor to create the
`reconciliations` table with Row Level Security so each user only sees their own
runs. The core reconciliation flow works without it — persistence is additive.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm test` | Run the engine/parser unit tests |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | Next.js lint |

## Supported input formats

The parser auto-detects columns by header name, so most bank/QuickBooks exports
work without configuration:

- **Date:** `Date`, `Transaction Date`, `Posting Date`, `Value Date`, … —
  ISO, `DD/MM/YYYY` (SG/UK default), and `D MMM YYYY` are understood.
- **Amount:** a single signed `Amount` column, **or** separate
  `Debit`/`Credit` (`Withdrawal`/`Deposit`, `Money out`/`Money in`) columns.
- **Description:** `Description`, `Memo`, `Details`, `Narrative`, `Payee`, …
- Accounting negatives `(1,234.56)` and currency symbols are handled.
