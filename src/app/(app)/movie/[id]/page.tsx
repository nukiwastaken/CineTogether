"use client";

import { catalogFetch } from "@/lib/api";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Bookmark, Check, ExternalLink, Heart, ListChecks, Play } from "lucide-react";
import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { AddedBy, MovieCard } from "@/components/movie-card";
import { MomentPanel } from "@/components/moment-panel";
import { Poster } from "@/components/poster";
import { CoupleScores } from "@/components/scores";
import { buttonClass, EmptyState, Page, Ratings } from "@/components/ui";
import { formatScore, jointScore } from "@/lib/format";
import { tmdbErrorText, useMovie, useRememberMovies } from "@/lib/movies";
import { useLibrary } from "@/lib/store";
import type { Movie } from "@/lib/types";

// The hosted player has a fixed 700px canvas and an 8px body margin.
const playerContentWidth = 700;
const playerContentHeight = Math.ceil(playerContentWidth * 9 / 16);
const playerBodyMargin = 8;

export default function MoviePage() {
  const params = useParams<{ id: string }>();
  const { movie, waiting, keyError } = useMovie(params.id);
  const remember = useRememberMovies();
  const [related, setRelated] = useState<Movie[]>([]);
  const [missing, setMissing] = useState(false);
  const [watchHref, setWatchHref] = useState<string | null>(null);
  const [embed, setEmbed] = useState<string | null>(null);
  const [openWatchId, setOpenWatchId] = useState<string | null>(null);
  const [playerScale, setPlayerScale] = useState(1);
  const playerRef = useRef<HTMLDivElement>(null);
  const playerOpen = Boolean(embed && openWatchId === params.id);
  useEffect(() => { if (playerOpen) playerRef.current?.scrollIntoView({ block: "start" }); }, [playerOpen]);
  const [watchReady, setWatchReady] = useState(false);
  const { entries, setComment, openModal, addToWishlist, toggleWatched, toggleFavorite, setTonight, toast } = useLibrary();
  const entry = movie ? entries[movie.id] : undefined;
  const [comment, setLocal] = useState(entry?.comment ?? "");

  useLayoutEffect(() => {
    const container = playerRef.current;
    if (!playerOpen || !container) return;

    setPlayerScale(container.clientWidth / playerContentWidth);
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setPlayerScale(entry.contentRect.width / playerContentWidth);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [playerOpen]);

  useEffect(() => {
    let ignore = false;
    setMissing(false);
    setRelated([]);
    catalogFetch(`/api/tmdb/title/${encodeURIComponent(params.id)}`)
      .then(async (response) => {
        const data = (await response.json()) as { movie?: Movie; related?: Movie[]; error?: string };
        if (ignore) return;
        if (data.error) return;
        if (!response.ok || !data.movie) {
          setMissing(true);
          return;
        }
        remember([data.movie], true);
        remember(data.related ?? [], false);
        setRelated(data.related ?? []);
      })
      .catch(() => {
        if (!ignore) setMissing(true);
      });
    return () => {
      ignore = true;
    };
  }, [params.id, remember]);

  useEffect(() => {
    setLocal(entry?.comment ?? "");
  }, [entry?.comment]);

  useEffect(() => {
    let ignore = false;
    setWatchHref(null);
    setEmbed(null);
    setOpenWatchId(null);
    setWatchReady(false);
    catalogFetch(`/api/watch/${encodeURIComponent(params.id)}`)
      .then(async (response) => {
        const data = (await response.json()) as { url?: string; embed?: string };
        if (ignore) return;
        if (response.ok && data.url) setWatchHref(data.url);
        if (response.ok && data.embed && /^https:\/\/fbcdnplayer\.com\/\?id=\d+$/.test(data.embed)) setEmbed(data.embed);
      })
      .catch(() => {})
      .finally(() => {
        if (!ignore) setWatchReady(true);
      });
    return () => {
      ignore = true;
    };
  }, [params.id]);

  useLayoutEffect(() => {
    if (movie) document.title = `${movie.title} · CineTogether`;
  }, [movie]);

  if (!movie) {
    return (
      <Page>
        <EmptyState
          title={keyError ? "Каталог временно недоступен" : waiting && !missing ? "Открываем карточку" : "Такого фильма нет"}
          text={keyError ? tmdbErrorText(keyError) : waiting && !missing ? "Запрашиваем TMDB." : "Возможно, ссылка устарела."}
          action={<Link href="/search" className={buttonClass()}>К поиску</Link>}
        />
      </Page>
    );
  }

  const joint = jointScore(entry?.scores);

  return (
    <div className="pb-28 md:pb-16">
      <div className="relative left-1/2 h-[380px] w-screen -translate-x-1/2 overflow-hidden sm:h-[460px]">
        <div className="absolute inset-0 scale-110 bg-cover bg-center blur-2xl" style={{ backgroundImage: `url(${movie.poster})` }} />
        <div className="absolute inset-0" style={{ backgroundImage: `linear-gradient(160deg, ${movie.tone[0]}, ${movie.tone[1]})`, opacity: 0.45 }} />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/75 to-bg/20" />
      </div>
      <Page className="relative -mt-56">
        <div className="grid items-end gap-6 md:grid-cols-[230px_1fr]">
          <Poster movie={movie} alt={movie.title} className="aspect-[2/3] w-[180px] rounded-3xl shadow-2xl ring-1 ring-white/15 md:w-full" />
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-faint">
              {movie.kind === "series" ? "Сериал" : "Фильм"} · {movie.year} · {movie.country}
            </p>
            <h1 className="mt-2 font-serif text-4xl leading-[1.05] sm:text-6xl">{movie.title}</h1>
            <p className="mt-2 text-lg text-muted">{movie.original}</p>
            <p className="mt-3 text-sm text-faint">
              {movie.runtime} · {movie.genres.join(" · ")}
            </p>
            <AddedBy movieId={movie.id} />
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink/90">{movie.overview}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={() => addToWishlist(movie.id)} className={buttonClass(entry?.status === "want" || entry?.status === "later" ? "quiet" : "primary")}>
                <Bookmark size={16} />
                {entry?.status === "want" || entry?.status === "later" ? "Убрать из вишлиста" : "Добавить в вишлист"}
              </button>
              <button type="button" onClick={() => toggleWatched(movie.id)} className={buttonClass(entry?.status === "watched" ? "quiet" : "good")}>
                <Check size={16} />
                {entry?.status === "watched" ? "Снять отметку о просмотре" : "Отметить просмотренным"}
              </button>
              <button type="button" onClick={() => openModal({ type: "status", movieId: movie.id })} className={buttonClass("ghost")}>
                <ListChecks size={16} /> Изменить статус
              </button>
              <button type="button" onClick={() => toggleFavorite(movie.id)} className={buttonClass(entry?.favorite ? "love" : "ghost")}>
                <Heart size={16} /> {entry?.favorite ? "В избранном" : "В избранное"}
              </button>
              <button type="button" className={buttonClass("ghost")} onClick={() => { setTonight(movie.id); toast(`Сегодня смотрим «${movie.title}»`); }}>Выбрать на вечер</button>
              {(embed || !watchReady) && <button type="button" disabled={!embed} aria-controls="watch-player" aria-expanded={playerOpen} className={buttonClass("ghost")} onClick={() => setOpenWatchId(playerOpen ? null : params.id)}><Play size={16} /> {playerOpen ? "Скрыть плеер" : "Смотреть"}</button>}
              {watchHref && <a href={watchHref} target={isTauri() ? undefined : "_blank"} rel="noreferrer" onClick={(event) => { if (isTauri()) { event.preventDefault(); void openUrl(watchHref).catch(() => toast("Не удалось открыть ссылку")); } }} className={buttonClass("ghost")}><ExternalLink size={16} /> Открыть в браузере</a>}
            </div>
          </div>
        </div>

        <div id="watch-player" ref={playerRef} hidden={!playerOpen} className="relative mt-8 aspect-video scroll-mt-20 overflow-hidden rounded-3xl bg-black ring-1 ring-line">
          {playerOpen && embed && (
            <iframe
              src={embed}
              title={`Видеоплеер · ${movie.title}`}
              className="absolute left-0 top-0 origin-top-left border-0"
              style={{
                width: playerContentWidth + playerBodyMargin * 2,
                height: playerContentHeight + playerBodyMargin * 2,
                transform: `scale(${playerScale}) translate(${-playerBodyMargin}px, ${-playerBodyMargin}px)`,
              }}
              sandbox="allow-scripts allow-same-origin allow-presentation"
              referrerPolicy="no-referrer"
              allow="encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
            />
          )}
        </div>
        <MomentPanel titleId={movie.id} playerOpen={playerOpen} toast={toast} />
        <div className="mt-10 grid gap-4 lg:grid-cols-2">
          <section className="rounded-3xl border border-line bg-card p-5">
            <h2 className="font-serif text-2xl">Рейтинги</h2>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Stat label="TMDB" value={movie.rating ? movie.rating.toFixed(1) : "—"} />
              <Stat label="Наша" value={formatScore(joint)} accent />
            </div>
            <div className="mt-4">
              <Ratings movie={movie} />
            </div>
          </section>
          <section className="rounded-3xl border border-line bg-card p-5">
            <h2 className="font-serif text-2xl">Смотрим вдвоём</h2>
            <p className="mt-1 mb-4 text-sm text-muted">Каждый ставит свою оценку от 1 до 10. Общая считается сразу.</p>
            <CoupleScores movieId={movie.id} />
          </section>
        </div>

        <section className="mt-4 rounded-3xl border border-line bg-card p-5">
          <h2 className="font-serif text-2xl">После просмотра</h2>
          <textarea
            value={comment}
            onChange={(event) => setLocal(event.target.value)}
            rows={3}
            placeholder="Коротко: что запомнилось и стоит ли пересматривать"
            className="mt-4 w-full resize-none rounded-2xl border border-line bg-bg px-4 py-3 outline-none focus:border-accent"
          />
          <button
            type="button"
            className={buttonClass("primary", "mt-3")}
            onClick={() => {
              setComment(movie.id, comment.trim());
              toast("Комментарий сохранён");
            }}
          >
            Сохранить комментарий
          </button>
        </section>

        <details className="mt-4 rounded-3xl border border-line bg-card px-5 py-4">
          <summary className="cursor-pointer text-sm font-semibold">Добавить в коллекцию</summary>
          <CollectionPicker movieId={movie.id} />
          <button type="button" onClick={() => openModal({ type: "create-collection" })} className="mt-3 text-sm text-faint hover:text-ink">
            Создать новую коллекцию
          </button>
        </details>

        {related.length > 0 && (
          <section className="mt-12">
            <h2 className="font-serif text-3xl">Рядом по настроению</h2>
            <div className="rail mt-4 flex gap-3 overflow-x-auto pb-2">
              {related.map((item) => (
                <div key={item.id} className="w-[46%] shrink-0 sm:w-[190px]">
                  <MovieCard movie={item} />
                </div>
              ))}
            </div>
          </section>
        )}
      </Page>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-2xl bg-card-2 px-3 py-4 text-center">
      <p className="text-[11px] uppercase tracking-[0.14em] text-faint">{label}</p>
      <p className={`mt-1 font-serif text-3xl tabular-nums ${accent ? "text-accent" : ""}`}>{value}</p>
    </div>
  );
}

function CollectionPicker({ movieId }: { movieId: string }) {
  const { collections, toggleInCollection } = useLibrary();
  if (!collections.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {collections.map((collection) => {
        const on = collection.movieIds.includes(movieId);
        return (
          <button key={collection.id} type="button" onClick={() => toggleInCollection(collection.id, movieId)} className={buttonClass(on ? "primary" : "ghost", "h-9 px-3 text-xs")}>
            {on ? "В коллекции" : "В коллекцию"}: {collection.title}
          </button>
        );
      })}
    </div>
  );
}
