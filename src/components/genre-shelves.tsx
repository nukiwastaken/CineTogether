"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { catalogFetch } from "@/lib/api";
import { tmdbErrorText, useRememberMovies, type TmdbErrorCode } from "@/lib/movies";
import type { HomeShelf } from "@/lib/tmdb";
import { MovieCard } from "./movie-card";
import { buttonClass, EmptyState } from "./ui";

export function GenreShelves() {
  const remember = useRememberMovies();
  const [shelves, setShelves] = useState<HomeShelf[]>([]);
  const [error, setError] = useState<TmdbErrorCode>("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let controller: AbortController;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      setLoading(true);
      void catalogFetch("/api/tmdb/home", { signal }).then((r) => r.json()).then((data: { shelves?: HomeShelf[]; error?: TmdbErrorCode }) => {
        if (signal.aborted) return;
        setError(data.error ?? "");
        setShelves(data.shelves ?? []);
        remember(data.shelves?.flatMap((s) => s.movies) ?? []);
      }).catch(() => { if (!signal.aborted) setError("upstream"); }).finally(() => { if (!signal.aborted) setLoading(false); });
    };
    load();
    window.addEventListener("cinetogether:api-changed", load);
    return () => { controller.abort(); window.removeEventListener("cinetogether:api-changed", load); };
  }, [remember]);
  return <div className="mt-14 space-y-14">
    {loading && !shelves.length && <p role="status" className="text-sm text-faint">Загружаем жанровые подборки…</p>}
    {error && error !== "missing_key" && <p role="status" className="rounded-2xl border border-line bg-card px-4 py-3 text-sm text-muted">{tmdbErrorText(error)}</p>}
    {shelves.map((shelf) => <section key={shelf.id}>
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl sm:text-4xl">{shelf.title}</h2>
          <p className="mt-1 text-sm text-muted">{shelf.text}</p>
        </div>
        <Link className="shrink-0 text-sm font-semibold text-accent-fg" href={shelf.href}>Весь раздел →</Link>
      </div>
      {shelf.movies.length ? (
        <div className="rail -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {shelf.movies.map((movie) => <div key={movie.id} className="w-[46%] shrink-0 snap-start sm:w-[190px] lg:w-[204px]"><MovieCard movie={movie} /></div>)}
        </div>
      ) : (
        <EmptyState title="Полка пустая" text="В подборке пока нет фильмов." action={<Link href={shelf.href} className={buttonClass()}>Открыть каталог</Link>} />
      )}
    </section>)}
  </div>;
}
