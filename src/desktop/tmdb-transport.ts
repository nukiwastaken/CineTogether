import { invoke } from "@tauri-apps/api/core";
import { TmdbError } from "@/lib/tmdb-error";
export async function tmdbRequest<T>(path: string, params: Record<string, string | number | undefined>): Promise<T> {
  try {
    return await invoke<T>("tmdb_request", { path, params: Object.fromEntries(Object.entries(params).filter(([, v]) => v != null && v !== "").map(([k, v]) => [k, String(v)])) });
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "upstream";
    throw new TmdbError((["missing_key", "rejected", "not_found", "rate_limited", "timeout", "keychain"] as const).find((c) => c === code) ?? "upstream");
  }
}
