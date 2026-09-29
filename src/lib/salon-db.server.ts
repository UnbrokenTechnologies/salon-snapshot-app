import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Trusted server-only client used to reach the private `salon` schema through
 * the locked-down `public.salon_*` RPC surface. Never import from a component.
 */
let cached: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (cached) return cached;
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"]!;
  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input as RequestInfo, { ...init, headers });
      },
    },
  });
  return cached;
}

export async function rpc<T = unknown>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await getClient().rpc(name, args);
  if (error) {
    const code = (error.message || "").match(/[A-Z_]{4,}/)?.[0];
    throw new Error(code ?? error.message);
  }
  return data as T;
}
