import { isTauri } from "@tauri-apps/api/core";
// Keeps the existing response shapes and cancellation semantics for every screen.
export async function catalogFetch(input: string, options?: { signal?: AbortSignal }): Promise<Response> {
  if (!isTauri()) return fetch(input, options);
  const signal = options?.signal;
  signal?.throwIfAborted();
  const operation = (async () => {
    const { searchCatalog, getTitles, getTitleBundle, getHomeShelves } = await import("./tmdb");
    const { TmdbError } = await import("./tmdb-error");
    const url = new URL(input, "https://local.invalid");
    try {
      let data: unknown;
      if (url.pathname === "/api/tmdb/search") {
        data = await searchCatalog({ q: url.searchParams.get("q") ?? "", kind: url.searchParams.get("kind") ?? "all", year: url.searchParams.get("year") ?? "", genre: url.searchParams.get("genre") ?? "", page: Number(url.searchParams.get("page") ?? 1) });
      } else if (url.pathname === "/api/tmdb/home") {
        data = { shelves: await getHomeShelves() };
      } else if (url.pathname === "/api/tmdb/titles") {
        data = { movies: await getTitles((url.searchParams.get("ids") ?? "").split(",").filter(Boolean)) };
      } else if (url.pathname.startsWith("/api/tmdb/title/")) {
        data = await getTitleBundle(decodeURIComponent(url.pathname.slice("/api/tmdb/title/".length)));
      } else if (url.pathname.startsWith("/api/watch/")) {
        const { watchLinksForTitle } = await import("./kinopoisk");
        const links = await watchLinksForTitle(decodeURIComponent(url.pathname.slice("/api/watch/".length)));
        data = links;
      } else throw new Error("Unknown catalog route");
      return Response.json(data ?? { error: "missing" }, { status: data ? 200 : 404 });
    } catch (error) {
      const nativeCode = typeof error === "object" && error && "code" in error ? String(error.code) : "";
      const code = error instanceof TmdbError ? error.code : (["missing_key", "rejected", "not_found", "upstream", "rate_limited", "timeout", "keychain"] as string[]).includes(nativeCode) ? nativeCode : "upstream";
      return Response.json({ error: code }, { status: code === "not_found" ? 404 : code === "upstream" ? 502 : 503 });
    }
  })();
  if (!signal) return operation;
  return new Promise((resolve, reject) => {
    const abort = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", abort, { once: true });
    operation.then((response) => { if (!signal.aborted) resolve(response); }, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}
