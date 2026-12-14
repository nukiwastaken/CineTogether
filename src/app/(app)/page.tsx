"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Shuffle, Users } from "lucide-react";
import { MovieCard } from "@/components/movie-card";
import { buttonClass, EmptyState, Page } from "@/components/ui";
import { GenreShelves } from "@/components/genre-shelves";
import { Poster } from "@/components/poster";
import { tmdbErrorText, useResolvedMovies } from "@/lib/movies";
import { useLibrary } from "@/lib/store";
import type { Movie } from "@/lib/types";

function WatchedRail({ movies }: { movies: Movie[] }) {
  return (
    <div className="rail -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      {movies.map((movie) => (
        <div key={movie.id} className="w-[46%] shrink-0 snap-start sm:w-[190px] lg:w-[204px]">
          <MovieCard movie={movie} showScores />
        </div>
      ))}
    </div>
  );
}

export default function HomePage() {
  const router = useRouter();
  const { entries, names, tonightId, setTonight, openModal, active, hasPartner, cloud } = useLibrary();
  const watchedIds = Object.keys(entries).filter((id) => entries[id].status === "watched");
  const { movies, waiting: loadingMovies, keyError } = useResolvedMovies(tonightId ? [...watchedIds, tonightId] : watchedIds);
  const watched = movies
    .filter((movie) => entries[movie.id]?.status === "watched")
    .sort((a, b) => (entries[b.id]?.watchedAt ?? 0) - (entries[a.id]?.watchedAt ?? 0));
  const tonight = tonightId ? movies.find((movie) => movie.id === tonightId) : undefined;

  return (
    <Page>
      <section className="rise">
        <p className="text-xs font-medium uppercase tracking-[0.22em] text-faint">
          {hasPartner ? `Гостиная · ${names.me} и ${names.partner}` : `Библиотека · ${names[active]}`}
        </p>
        <h1 className="mt-3 max-w-4xl font-serif text-[40px] leading-[1.02] sm:text-6xl lg:text-[68px]">Что будем смотреть сегодня?</h1>
        <form onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); const q = String(form.get("q") ?? "").trim(); router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search"); }} className="mt-8 flex flex-col gap-3 lg:flex-row">
          <label className="relative min-w-0 flex-1">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-faint" size={20} />
            <input
              name="q"
              placeholder="Название, жанр или настроение"
              className="h-16 w-full rounded-full border border-line bg-elev pl-14 pr-5 text-base outline-none transition focus:border-accent"
            />
          </label>
          <div className="grid grid-cols-2 gap-3 lg:flex">
            <button type="button" onClick={() => openModal({ type: "random" })} className={buttonClass("ghost", "h-16 px-5")}>
              <Shuffle size={18} /> Случайный фильм
            </button>
            {cloud?.library?.mode !== "solo" && <button type="button" onClick={() => openModal({ type: "together" })} className={buttonClass("primary", "h-16 px-5")}>
              <Users size={18} /> Выбрать вместе
            </button>}
          </div>
        </form>
      </section>

      {tonight && (
        <section className="mt-6 flex flex-wrap items-center gap-4 rounded-3xl border border-line bg-card p-3 pr-4">
          <Poster movie={tonight} alt="" className="h-16 w-12 rounded-xl" />
          <div className="min-w-0 flex-1">
            <p className="text-xs uppercase tracking-[0.16em] text-accent">Сегодня смотрим</p>
            <Link href={`/movie/${tonight.id}`} className="font-semibold hover:text-accent">
              {tonight.title}
            </Link>
          </div>
          <button type="button" onClick={() => setTonight(null)} className="text-sm text-faint hover:text-ink">
            Сбросить
          </button>
        </section>
      )}

      <GenreShelves />

      <section className="mt-12">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-3xl sm:text-4xl">Недавно просмотренные</h2>
            <p className="mt-1 text-sm text-muted">Последние вечера и ваши оценки рядом.</p>
          </div>
          <Link href="/watched" className="shrink-0 text-sm font-semibold text-accent-fg">
            Все
          </Link>
        </div>
        {keyError && watchedIds.length > 0 && <p className="mb-4 text-sm text-muted">{tmdbErrorText(keyError)}</p>}
        {watched.length ? (
          <WatchedRail movies={watched.slice(0, 8)} />
        ) : loadingMovies ? (
          <p className="text-sm text-faint">Собираем полку…</p>
        ) : (
          <EmptyState title="Ещё ничего не отмечено" text="После просмотра нажмите галочку на карточке — фильм появится здесь вместе с оценками." />
        )}
      </section>
    </Page>
  );
}
