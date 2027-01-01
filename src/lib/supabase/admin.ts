import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "@/lib/env";

/**
 * Server-only admin client using SUPABASE_SERVICE_ROLE_KEY.
 * Used strictly by token-verified inbound webhooks and CRON_SECRET-verified scheduled jobs
 * where no browser user session cookie exists.
 */
export function createSupabaseAdminClient() {
  const { url, serviceRoleKey } = getSupabaseConfig();
  if (!url || !serviceRoleKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required for server-to-server webhook/cron ingestion in Supabase mode."
    );
  }
  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
