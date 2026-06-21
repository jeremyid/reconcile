// Browser-side Supabase client.
//
// Uses ONLY the public anon key (safe to ship to the browser — it is gated by
// Row Level Security). The service-role key must never appear in this file or
// any other client-imported module.

import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
