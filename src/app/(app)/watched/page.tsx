"use client";

import Link from "next/link";
import { formatDate, formatScore, jointScore, titlesCount } from "@/lib/format";
import { tmdbErrorText, useResolvedMovies } from "@/lib/movies";
import { useLibrary } from "@/lib/store";
import { AddedBy } from "@/components/movie-card";
import { Poster } from "@/components/poster";
import { buttonClass, EmptyState, Page, StatusBadge } from "@/components/ui";

export default function WatchedPage() {
  const { entries, names, openModal, hasPartner } = useLibrary();
  const watchedIds = Object.entries(entries).filter(([, entry]) => entry.status === "watched").map(([id]) => id);
  const { movies: loaded, waiting, keyError } = useResolvedMovies(watchedIds);
  const movies = loaded
    .filter((movie) => entries[movie.id]?.status === "watched")
    .sort((a, b) => (entries[b.id]?.watchedAt ?? 0) - (entries[a.id]?.watchedAt ?? 0));

  return (
    <Page>
      <p className="text-xs uppercase tracking-[0.18em] text-faint">Уже позади</p>
      <h1 className="mt-2 font-serif text-4xl sm:text-5xl">Просмотренные</h1>
      <p className="mt-2 max-w-xl text-muted">{titlesCount(movies.length)}. Дату, оценки и короткий комментарий можно поправить в любой момент.</p>
      {keyError ? <p className="mt-4 text-sm text-muted">{tmdbErrorText(keyError)}</p> : null}
      {waiting && !movies.length ? <p className="mt-8 text-sm text-faint">Загружаем просмотренное…</p> : null}
      <div className="mt-8 space-y-3">
        {movies.map((movie) => {
          const entry = entries[movie.id];
          const joint = jointScore(entry?.scores);
          return (
            <article key={movie.id} className="grid gap-4 rounded-3xl border border-line bg-card p-3 sm:grid-cols-[96px_1fr_auto] sm:p-4">
              <Link href={`/movie/${movie.id}`} className="block w-[84px] sm:w-auto">
                <Poster movie={movie} alt={movie.title} className="aspect-[2/3] w-full rounded-xl" />
              </Link>
              <div className="min-w-0">
                <StatusBadge entry={entry} />
                <Link href={`/movie/${movie.id}`} className="mt-2 block text-xl font-semibold hover:text-accent">
                  {movie.title}
                </Link>
                <p className="text-sm text-faint">
                  {movie.original} · {movie.year}
                  {entry?.watchedAt ? ` · смотрели ${formatDate(entry.watchedAt)}` : ""}
                </p>
                <AddedBy movieId={movie.id} />
                <p className="mt-3 text-sm">
                  <span className="text-muted">{names.me}: </span>
                  <b className="tabular-nums">{formatScore(entry?.scores.me)}/10</b>
                  {hasPartner && <><span className="px-2 text-faint">·</span>
                  <span className="text-muted">{names.partner}: </span>
                  <b className="tabular-nums">{formatScore(entry?.scores.partner)}/10</b>
                  <span className="px-2 text-faint">·</span>
                  <span className="text-muted">наша: </span>
                  <b className="tabular-nums text-accent">{formatScore(joint)}/10</b></>}
                </p>
                {entry?.comment ? <p className="mt-2 text-sm text-muted">«{entry.comment}»</p> : <p className="mt-2 text-sm text-faint">Комментария пока нет</p>}
              </div>
              <button type="button" onClick={() => openModal({ type: "edit-watched", movieId: movie.id })} className={buttonClass("quiet", "h-11 self-start")}>
                Изменить
              </button>
            </article>
          );
        })}
      </div>
      {!movies.length && (
        <div className="mt-8">
          <EmptyState title="Список просмотренного пуст" text="Отметьте фильм галочкой на карточке или на его странице." action={<Link href="/wishlist" className={buttonClass()}>Открыть вишлист</Link>} />
        </div>
      )}
    </Page>
  );
}
