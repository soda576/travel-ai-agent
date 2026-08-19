import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const resolveFunctionsBaseUrl = (
  apiBaseUrl?: string,
  projectUrl?: string,
  isBrowser = typeof window !== "undefined",
): string | undefined => {
  const explicit = apiBaseUrl?.trim().replace(/\/$/, "");
  if (explicit) return explicit;

  const supabaseProject = projectUrl?.trim().replace(/\/$/, "");
  if (supabaseProject) {
    return supabaseProject.endsWith("/functions/v1") ? supabaseProject : `${supabaseProject}/functions/v1`;
  }

  return isBrowser ? "/functions/v1" : undefined;
};

export const getSupabaseFunctionHeaders = (anonKey: string | undefined): Record<string, string> =>
  anonKey
    ? { apikey: anonKey, Authorization: `Bearer ${anonKey}` }
    : {};

export const supabaseFunctionHeaders = getSupabaseFunctionHeaders(supabaseAnonKey);

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : undefined;
