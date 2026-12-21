"use client";

import { catalogFetch } from "@/lib/api";
import { invoke, isTauri } from "@tauri-apps/api/core";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { migrateTitleId, parseTitleId } from "./title-id";
import type { Movie } from "./types";

export type TmdbErrorCode = "" | "missing_key" | "rejected" | "upstream" | "rate_limited" | "timeout" | "keychain";

type MoviesApi = {
  cacheReady: boolean;
  byId: Record<string, Movie>;
  keyError: TmdbErrorCode;
  unresolved: string[];
  remember: (movies: Movie[], full?: boolean) => void;
  ensure: (ids: string[]) => void;
  ensureShelf: (ids: string[]) => void;
};

const MoviesContext = createContext<MoviesApi | null>(null);

function canonical(id: string) {
  const parsed = parseTitleId(id);
  return parsed ? `${parsed.kind === "movie" ? "m" : "t"}-${parsed.tmdbId}` : migrateTitleId(id);
}

export function MoviesProvider({ children }: { children: ReactNode }) {
  const [revision, setRevision] = useState(0);
  const [cacheReady, setCacheReady] = useState(!isTauri());
  const [byId, setById] = useState<Record<string, Movie>>({});
  const [keyError, setKeyError] = useState<TmdbErrorCode>("");
  const [unresolved, setUnresolved] = useState<string[]>([]);
  const fullIds = useRef(new Set<string>());
  const pending = useRef(new Set<string>());
  const failed = useRef(new Set<string>());
  useEffect(() => {
    if (!isTauri()) return;
    let alive = true;
    void invoke<Record<string, Movie>>("catalog_load").then((saved) => {
      if (alive) setById((current) => ({ ...saved, ...current }));
    }).catch(() => undefined).finally(() => { if (alive) setCacheReady(true); });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (!isTauri() || !cacheReady || !Object.keys(byId).length) return;
    const timer = window.setTimeout(() => { void invoke("catalog_save", { data: byId }).catch(() => undefined); }, 400);
    return () => window.clearTimeout(timer);
  }, [byId, cacheReady]);
  useEffect(() => {
    const retry = () => {
      failed.current.clear();
      fullIds.current.clear();
      setUnresolved([]);
      setKeyError("");
      setRevision((v) => v + 1);
    };
    window.addEventListener("cinetogether:api-changed", retry);
    window.addEventListener("online", retry);
    return () => { window.removeEventListener("cinetogether:api-changed", retry); window.removeEventListener("online", retry); };
  }, []);


  const remember = useCallback((movies: Movie[], full = false) => {
    if (!movies.length) return;
    setById((current) => {
      const next = { ...current };
      let changed = false;
      for (const movie of movies) {
        if (!full && fullIds.current.has(movie.id) && next[movie.id]) continue;
        next[movie.id] = movie;
        if (full) fullIds.current.add(movie.id);
        failed.current.delete(movie.id);
        changed = true;
      }
      return changed ? next : current;
    });
    setUnresolved((current) => current.filter((id) => !movies.some((movie) => movie.id === id)));
    setKeyError("");
  }, []);

  const ensure = useCallback((ids: string[]) => {
    const missing = [...new Set(ids.map(canonical).filter((id) => parseTitleId(id)))].filter(
      (id) => !fullIds.current.has(id) && !pending.current.has(id) && !failed.current.has(id),
    );
    if (!missing.length) return;
    missing.forEach((id) => pending.current.add(id));

    return catalogFetch(`/api/tmdb/titles?ids=${encodeURIComponent(missing.join(","))}`)
      .then(async (response) => {
        const data = (await response.json()) as { movies?: Movie[]; error?: TmdbErrorCode };
        if (data.error) {
          setKeyError(data.error);
          missing.forEach((id) => failed.current.add(id));
          setUnresolved((current) => [...new Set([...current, ...missing])]);
          return;
        }
        const found = data.movies ?? [];
        remember(found, true);
        const foundIds = new Set(found.map((movie) => movie.id));
        const absent = missing.filter((id) => !foundIds.has(id));
        absent.forEach((id) => failed.current.add(id));
        if (absent.length) setUnresolved((current) => [...new Set([...current, ...absent])]);
      })
      .catch(() => {
        setKeyError("upstream");
        missing.forEach((id) => failed.current.add(id));
        setUnresolved((current) => [...new Set([...current, ...missing])]);
      })
      .finally(() => {
        missing.forEach((id) => pending.current.delete(id));
      });
  }, [remember, revision]);

  // Scroll events may change the visible titles before a slow batch finishes.
  // Re-evaluate the current viewport on completion instead of queuing stale IDs.
  const shelfPending = useRef(false);
  const [shelfRevision, setShelfRevision] = useState(0);
  const ensureShelf = useCallback((ids: string[]) => {
    if (shelfPending.current) return;
    const batch = ensure(ids.slice(0, 4));
    if (!batch) return;
    shelfPending.current = true;
    void batch.finally(() => {
      shelfPending.current = false;
      setShelfRevision(value => value + 1);
    });
  }, [ensure, shelfRevision]);

  const api = useMemo<MoviesApi>(
    () => ({ cacheReady, byId, keyError, unresolved, remember, ensure, ensureShelf }),
    [cacheReady, byId, keyError, unresolved, remember, ensure, ensureShelf],
  );

  return <MoviesContext.Provider value={api}>{children}</MoviesContext.Provider>;
}

function useMovies() {
  const value = useContext(MoviesContext);
  if (!value) throw new Error("Каталог недоступен");
  return value;
}

// A shelf needs only the cached poster and title, not a full detail refresh.
export function useShelfMovies(visible: string[]) {
  const { byId, cacheReady, ensureShelf, unresolved } = useMovies();
  useEffect(() => {
    if (!cacheReady) return;
    const missing = [...new Set(visible)].filter(id => !byId[id] && !unresolved.includes(id));
    ensureShelf(missing);
  }, [visible, byId, cacheReady, ensureShelf, unresolved]);
  return byId;
}

export function useResolvedMovies(ids: string[]) {
  const { byId, ensure, unresolved, keyError } = useMovies();
  const stable = [...new Set(ids.filter(Boolean).map(canonical))].join("|");
  useEffect(() => {
    ensure(stable ? stable.split("|") : []);
  }, [stable, ensure]);

  return useMemo(() => {
    const list = stable ? stable.split("|") : [];
    const missed = new Set(unresolved);
    const movies = list.map((id) => byId[id]).filter((movie): movie is Movie => Boolean(movie));
    const waiting = list.some((id) => !byId[id] && !missed.has(id));
    return { movies, waiting, keyError };
  }, [stable, byId, unresolved, keyError]);
}

export function useMovie(id: string | null | undefined) {
  const { movies, waiting, keyError } = useResolvedMovies(id ? [id] : []);
  return { movie: movies[0], waiting, keyError };
}

export function useRememberMovies() {
  return useMovies().remember;
}

export function tmdbErrorText(code: TmdbErrorCode) {
  if (code === "rate_limited") return "Лимит запросов исчерпан. Подождите немного и попробуйте снова.";
  return code ? "Каталог временно недоступен. Попробуйте ещё раз позже." : "";
}
