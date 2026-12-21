"use client";

import Link from "next/link";
import { Bookmark, Check, Info, Star } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useLibrary } from "@/lib/store";
import type { Movie } from "@/lib/types";
import { Poster } from "./poster";
import { ScoreLine } from "./scores";
import { Avatar, Ratings, StatusBadge } from "./ui";

export function AddedBy({ movieId }: { movieId: string }) {
  const { cloud, names, profiles, hasPartner } = useLibrary();
  const role = cloud?.library?.addedBy[movieId];
  if (!hasPartner || !role) return null;
  const name = names[role];
  return (
    <div className="mt-2 flex min-w-0 items-center gap-1.5 text-xs text-muted" title={name}>
      <Avatar role={role} name={name} src={profiles?.[role]?.avatar} size="sm" />
      <span className="truncate">Добавил <span className="font-medium text-ink">{name}</span></span>
    </div>
  );
}

function IconAction({
  label,
  active,
  onClick,
  href,
  children,
}: {
  label: string;
  active?: boolean;
  onClick?: () => void;
  href?: string;
  children: ReactNode;
}) {
  const className = cn(
    "grid size-9 place-items-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur transition hover:bg-accent hover:text-accent-ink",
    active && "bg-accent text-accent-ink",
  );
  if (href) {
    return (
      <Link href={href} aria-label={label} title={label} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={className}>
      {children}
    </button>
  );
}

function Actions({ movieId, className, hideBookmark = false }: { movieId: string; className?: string; hideBookmark?: boolean }) {
  const { entries, addToWishlist, toggleWatched, openModal } = useLibrary();
  const entry = entries[movieId];
  return (
    <div className={cn("flex gap-1.5", className)}>
      {hideBookmark ? null : (
        <IconAction label={entry?.status === "want" || entry?.status === "later" ? "Убрать из вишлиста" : "Добавить в вишлист"} active={entry?.status === "want" || entry?.status === "later"} onClick={() => addToWishlist(movieId)}>
          <Bookmark size={16} />
        </IconAction>
      )}
      <IconAction label={entry?.status === "watched" ? "Снять отметку о просмотре" : "Отметить просмотренным"} active={entry?.status === "watched"} onClick={() => toggleWatched(movieId)}>
        <Check size={16} />
      </IconAction>
      <IconAction label="Оценить" onClick={() => openModal({ type: "rate", movieId })}>
        <Star size={16} />
      </IconAction>
      <IconAction label="Подробнее" href={`/movie/${movieId}`}>
        <Info size={16} />
      </IconAction>
    </div>
  );
}

export function MovieCover({ movie, href, label, children, fallbackClassName }: {
  movie?: Movie;
  fallbackClassName?: string;
  href: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-card-2 shadow-[var(--shadow)] ring-1 ring-white/10">
      {movie && <Poster fallbackClassName={fallbackClassName} key={movie.poster} movie={movie} alt="" className="absolute inset-0 h-full w-full transition duration-500 group-hover:scale-[1.04]" />}
      <Link href={href} aria-label={label} className="absolute inset-0 z-10 focus-visible:outline-offset-[-4px]" />
      {children}
    </div>
  );
}

export function MovieCard({
  movie,
  note,
  showScores = false,
  layout = "card",
  footer,
}: {
  movie: Movie;
  note?: string;
  showScores?: boolean;
  layout?: "card" | "row" | "search";
  footer?: ReactNode;
}) {
  const { entries, addToWishlist } = useLibrary();
  const entry = entries[movie.id];

  if (layout === "card") {
    return (
      <article className="group">
        <MovieCover movie={movie} href={`/movie/${movie.id}`} label={movie.title}>
          <StatusBadge entry={entry} className="absolute left-2 top-2 z-20" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 hidden bg-gradient-to-t from-black/85 via-black/35 to-transparent p-2.5 opacity-0 transition md:group-hover:pointer-events-auto md:group-hover:block md:group-hover:opacity-100">
            <Actions movieId={movie.id} className="justify-center" />
          </div>
        </MovieCover>
        <div className="px-0.5 pt-2.5">
          <Link href={`/movie/${movie.id}`} className="line-clamp-2 text-[15px] font-semibold leading-tight hover:text-accent">
            {movie.title}
          </Link>
          <p className="mt-1 truncate text-xs text-faint">
            {movie.original} · {movie.year}
            {movie.kind === "series" ? " · сериал" : ""}
          </p>
          {movie.genres.length ? <p className="mt-1 truncate text-xs text-muted">{movie.genres.slice(0, 2).join(" · ")}</p> : null}
          <Ratings movie={movie} className="mt-1.5" />
          <AddedBy movieId={movie.id} />
          {note ? <p className="mt-1 text-[11px] text-faint">{note}</p> : null}
          {showScores ? (
            <div className="mt-1.5">
              <ScoreLine movieId={movie.id} />
            </div>
          ) : null}
          <div className="mt-2 md:hidden">
            <Actions movieId={movie.id} />
          </div>
          {footer ? <div className="mt-2">{footer}</div> : null}
        </div>
      </article>
    );
  }

  return (
    <article className="flex gap-3 rounded-2xl border border-line bg-card p-3 transition hover:bg-card-2 sm:gap-4 sm:p-4">
      <Link href={`/movie/${movie.id}`} className="relative block w-[72px] shrink-0 sm:w-[86px]" aria-label={movie.title}>
        <Poster movie={movie} alt="" className="aspect-[2/3] w-full rounded-xl" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge entry={entry} />
          {movie.kind === "series" ? <span className="text-[11px] uppercase tracking-[0.14em] text-faint">Сериал</span> : null}
        </div>
        <Link href={`/movie/${movie.id}`} className="mt-1 text-base font-semibold leading-tight hover:text-accent sm:text-lg">
          {movie.title}
        </Link>
        <p className="mt-0.5 truncate text-sm text-faint">
          {[movie.original, movie.year || null, movie.country || null].filter(Boolean).join(" · ")}
        </p>
        {movie.genres.length ? <p className="mt-1 text-xs text-muted">{movie.genres.join(" · ")}</p> : null}
        <Ratings movie={movie} className="mt-2" />
        {layout === "search" ? <p className="mt-2 line-clamp-2 text-sm text-muted">{movie.overview}</p> : null}
        <AddedBy movieId={movie.id} />
        {note ? <p className="mt-1 text-xs text-faint">{note}</p> : null}
        {showScores ? (
          <div className="mt-2">
            <ScoreLine movieId={movie.id} />
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {layout === "search" && !entry ? (
            <button type="button" onClick={() => addToWishlist(movie.id)} className="rounded-full bg-accent px-3.5 py-2 text-sm font-semibold text-accent-ink">
              В вишлист
            </button>
          ) : null}
          <Actions
            movieId={movie.id}
            hideBookmark={layout === "search" && !entry}
            className="[&_a]:border-line [&_a]:bg-card-2 [&_a]:text-ink [&_button]:border-line [&_button]:bg-card-2 [&_button]:text-ink"
          />
          {footer}
        </div>
      </div>
    </article>
  );
}
