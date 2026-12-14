import { TmdbError } from "./tmdb-error";
// Web-only transport. The desktop build aliases this entire module to Rust IPC.
export async function tmdbRequest<T>(path: string, params: Record<string, string | number | undefined>): Promise<T> {
  const key = process.env.TMDB_API_KEY?.trim();
  const token = process.env.TMDB_READ_TOKEN?.trim();
  if (!key && !token) throw new TmdbError("missing_key");
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  url.searchParams.set("language", "ru-RU");
  url.searchParams.set("include_adult", "false");
  for (const [name, value] of Object.entries(params)) if (value != null && value !== "") url.searchParams.set(name, String(value));
  if (key) url.searchParams.set("api_key", key);
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}`, accept: "application/json" } : { accept: "application/json" }, signal: AbortSignal.timeout(20000), next: { revalidate: 1800 } });
  if (response.status === 401 || response.status === 403) throw new TmdbError("rejected");
  if (response.status === 404) throw new TmdbError("not_found");
  if (response.status === 429) throw new TmdbError("rate_limited");
  if (!response.ok) throw new TmdbError("upstream");
  return await response.json() as T;
}
