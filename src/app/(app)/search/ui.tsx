"use client";

import { catalogFetch } from "@/lib/api";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { MovieCard } from "@/components/movie-card";
import { EmptyState, Page, Select } from "@/components/ui";
import { titlesCount } from "@/lib/format";
import { tmdbErrorText, useRememberMovies, type TmdbErrorCode } from "@/lib/movies";
import { cn } from "@/lib/cn";
import type { Movie } from "@/lib/types";

const kinds = [
  { id: "all", label: "Все" },
  { id: "movie", label: "Фильмы" },
  { id: "series", label: "Сериалы" },
] as const;

type SearchPayload = {
  movies?: Movie[];
  page?: number;
  totalPages?: number;
  total?: number;
  genres?: string[];
  error?: TmdbErrorCode;
};

export function SearchScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const remember = useRememberMovies();
  const query = params.get("q") ?? "";
  const [q, setQ] = useState(query);
  const [kind, setKind] = useState<(typeof kinds)[number]["id"]>(() => params.get("kind") === "movie" ? "movie" : params.get("kind") === "series" ? "series" : "all");
  const [year, setYear] = useState("");
  const [genre, setGenre] = useState(params.get("genre") || "all");
  const filterKey = `${q.trim()}|${kind}|${year}|${genre}`;
  const [genres, setGenres] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [seenFilter, setSeenFilter] = useState(filterKey);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [results, setResults] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<TmdbErrorCode>("");
  if (seenFilter !== filterKey) {
    setSeenFilter(filterKey);
    setPage(1);
  }

  useEffect(() => setQ(query), [query]);

  function commit(next: string) {
    setQ(next);
    const nextParams = new URLSearchParams(params.toString());
    if (next.trim()) nextParams.set("q", next);
    else nextParams.delete("q");
    const suffix = nextParams.toString();
    router.replace(suffix ? `/search?${suffix}` : "/search", { scroll: false });
  }

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const search = new URLSearchParams();
      if (q.trim()) search.set("q", q.trim());
      if (kind !== "all") search.set("kind", kind);
      if (/^\d{4}$/.test(year)) search.set("year", year);
      if (genre !== "all") search.set("genre", genre);
      search.set("page", String(page));
      setLoading(true);
      catalogFetch(`/api/tmdb/search?${search}`, { signal: controller.signal })
        .then(async (response) => {
          const data = (await response.json()) as SearchPayload;
          if (data.error) {
            setError(data.error);
            if (page === 1) setResults([]);
            return;
          }
          const movies = data.movies ?? [];
          setError("");
          setGenres(data.genres ?? []);
          setTotal(data.total ?? movies.length);
          setTotalPages(data.totalPages ?? 1);
          remember(movies, false);
          setResults((current) => {
            const merged = page === 1 ? movies : [...current, ...movies];
            const seen = new Set<string>();
            return merged.filter((movie) => {
              if (seen.has(movie.id)) return false;
              seen.add(movie.id);
              return true;
            });
          });
        })
        .catch((reason: unknown) => {
          if (reason instanceof DOMException && reason.name === "AbortError") return;
          setError("upstream");
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, q.trim() ? 280 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [filterKey, page, q, kind, year, genre, remember]);

  const trimmed = Boolean(q.trim() || year || genre !== "all" || kind !== "all");

  return (
    <Page>
      <p className="text-xs uppercase tracking-[0.18em] text-faint">Каталог</p>
      <h1 className="mt-2 font-serif text-4xl sm:text-5xl">Поиск фильмов</h1>
      <label className="relative mt-6 block">
        <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-faint" size={22} />
        <input
          value={q}
          onChange={(event) => commit(event.target.value)}
          placeholder="Любое название: Интерстеллар, драма, Париж..."
          className="h-16 w-full rounded-full border border-line bg-elev pl-14 pr-5 text-lg outline-none focus:border-accent"
        />
      </label>
      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-2">
          {kinds.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setKind(item.id)}
              className={cn("rounded-full px-4 py-2 text-sm font-semibold", kind === item.id ? "bg-accent text-accent-ink" : "bg-card-2 text-muted")}
            >
              {item.label}
            </button>
          ))}
        </div>
        <input
          value={year}
          onChange={(event) => setYear(event.target.value.replace(/\D/g, "").slice(0, 4))}
          inputMode="numeric"
          placeholder="Год"
          aria-label="Год выпуска"
          className="h-11 w-28 rounded-full border border-line bg-card px-4 text-sm outline-none focus:border-accent"
        />
        <Select value={genre} onChange={(event) => setGenre(event.target.value)} aria-label="Жанр">
          <option value="all">Все жанры</option>
          {genres.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        {trimmed && (
          <button
            type="button"
            className="text-sm text-faint hover:text-ink"
            onClick={() => {
              setKind("all");
              setYear("");
              setGenre("all");
              commit("");
            }}
          >
            Сбросить
          </button>
        )}
      </div>
      <p className="mt-4 text-sm text-muted">
        {loading && page === 1 ? "Ищем в TMDB…" : error ? tmdbErrorText(error) : q.trim() ? `${titlesCount(total)} в каталоге TMDB` : "Сейчас на экране популярное. Введите название, чтобы найти любой фильм."}
      </p>
      <div className="mt-5 space-y-3">
        {results.map((movie) => (
          <MovieCard key={movie.id} movie={movie} layout="search" />
        ))}
      </div>
      {!loading && !results.length && (
        <div className="mt-6">
          <EmptyState
            title={error === "missing_key" || error === "rejected" ? "Каталог временно недоступен" : "Ничего не нашли"}
            text={error ? tmdbErrorText(error) : "Попробуйте другое название или снимите фильтр по году и жанру."}
          />
        </div>
      )}
      {page < totalPages && results.length > 0 && (
        <button type="button" onClick={() => setPage((current) => current + 1)} disabled={loading} className="mt-6 rounded-full bg-card-2 px-5 py-3 text-sm font-semibold disabled:opacity-50">
          {loading ? "Загружаем…" : "Показать ещё"}
        </button>
      )}
    </Page>
  );
}
