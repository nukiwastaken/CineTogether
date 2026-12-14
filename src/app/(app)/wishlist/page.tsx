"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { LayoutGrid, List, Search } from "lucide-react";
import { MovieCard } from "@/components/movie-card";
import { buttonClass, EmptyState, Page, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ago, titlesCount } from "@/lib/format";
import { tmdbErrorText, useResolvedMovies } from "@/lib/movies";
import { useLibrary } from "@/lib/store";

type SortKey = "added" | "rating" | "year";
type Bucket = "all" | "want" | "later" | "love";

export default function WishlistPage() {
  const { entries } = useLibrary();
  const shelfIds = Object.entries(entries).filter(([, entry]) => entry.status !== "watched").map(([id]) => id);
  const { movies: shelf, waiting, keyError } = useResolvedMovies(shelfIds);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("added");
  const [genre, setGenre] = useState("all");
  const [bucket, setBucket] = useState<Bucket>("all");
  const [grid, setGrid] = useState(true);
  const genres = useMemo(
    () => [...new Set(shelf.flatMap((movie) => movie.genres))].sort((a, b) => a.localeCompare(b, "ru")),
    [shelf],
  );

  const movies = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = shelf.filter((movie) => {
      const entry = entries[movie.id];
      if (!entry || entry.status === "watched") return false;
      if (bucket === "want" && entry.status !== "want") return false;
      if (bucket === "later" && entry.status !== "later") return false;
      if (bucket === "love" && !entry.favorite) return false;
      if (genre !== "all" && !movie.genres.includes(genre)) return false;
      if (!needle) return true;
      return `${movie.title} ${movie.original}`.toLowerCase().includes(needle);
    });
    const stamp = (id: string) => entries[id]?.addedAt ?? 0;
    list.sort((a, b) => {
      if (sort === "rating") return b.rating - a.rating;
      if (sort === "year") return b.year - a.year;
      return stamp(b.id) - stamp(a.id);
    });
    return list;
  }, [entries, shelf, q, sort, genre, bucket]);

  const buckets: Array<{ id: Bucket; label: string }> = [
    { id: "all", label: "Все" },
    { id: "want", label: "Хочу посмотреть" },
    { id: "later", label: "Отложенные" },
    { id: "love", label: "Любимые" },
  ];

  return (
    <Page>
      <p className="text-xs uppercase tracking-[0.18em] text-faint">Общий список</p>
      <h1 className="mt-2 font-serif text-4xl sm:text-5xl">Наш вишлист</h1>
      <p className="mt-2 text-muted">{titlesCount(movies.length)} ждут своего вечера.</p>
      <div className="mt-6 flex flex-col gap-3 xl:flex-row xl:items-center">
        <label className="relative min-w-0 flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-faint" />
          <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Поиск внутри списка" className="h-11 w-full rounded-full border border-line bg-elev pl-10 pr-4 text-sm outline-none focus:border-accent" />
        </label>
        <Select value={sort} onChange={(event) => setSort(event.target.value as SortKey)} className="h-11 rounded-full border border-line bg-card px-4 text-sm" aria-label="Сортировка">
          <option value="added">По дате добавления</option>
          <option value="rating">По рейтингу TMDB</option>
          <option value="year">По году выпуска</option>
        </Select>
        <Select value={genre} onChange={(event) => setGenre(event.target.value)} className="h-11 rounded-full border border-line bg-card px-4 text-sm" aria-label="Жанр">
          <option value="all">Все жанры</option>
          {genres.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </Select>
        <div className="flex rounded-full border border-line p-1">
          <button type="button" aria-label="Сетка" onClick={() => setGrid(true)} className={cn("grid size-9 place-items-center rounded-full", grid && "bg-card-2")}>
            <LayoutGrid size={16} />
          </button>
          <button type="button" aria-label="Список" onClick={() => setGrid(false)} className={cn("grid size-9 place-items-center rounded-full", !grid && "bg-card-2")}>
            <List size={16} />
          </button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {buckets.map((item) => (
          <button key={item.id} type="button" onClick={() => setBucket(item.id)} className={cn("rounded-full px-3 py-1.5 text-sm", bucket === item.id ? "bg-accent text-accent-ink" : "bg-card-2 text-muted")}>
            {item.label}
          </button>
        ))}
      </div>
      {keyError ? <p className="mt-4 text-sm text-muted">{tmdbErrorText(keyError)}</p> : null}
      {waiting && !movies.length ? <p className="mt-8 text-sm text-faint">Загружаем вишлист…</p> : movies.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="В этом виде списка пусто" text="Снимите фильтр или добавьте фильм из поиска." action={<Link href="/search" className={buttonClass()}>Открыть поиск</Link>} />
        </div>
      ) : grid ? (
        <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          {movies.map((movie) => (
            <MovieCard key={movie.id} movie={movie} note={ago(entries[movie.id]?.addedAt ?? Date.now())} />
          ))}
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {movies.map((movie) => (
            <MovieCard key={movie.id} movie={movie} layout="row" note={`добавили ${ago(entries[movie.id]?.addedAt ?? Date.now())}`} />
          ))}
        </div>
      )}
    </Page>
  );
}
