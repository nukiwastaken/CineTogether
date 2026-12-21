"use client";

import Link from "next/link";
import { Film, LoaderCircle, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useShelfMovies } from "@/lib/movies";
import { progressUser as account, useProgressUser } from "@/lib/use-progress-user";
import { deleteProgress, readProgress, subscribeProgress, type WatchProgress } from "@/lib/watch-progress";
import { formatTime } from "@/lib/watch-time";
import { MovieCover } from "./movie-card";
import { MovieRail } from "./movie-rail";

type Props = { toast: (message: string) => void };

export function ContinueWatching({ toast }: Props) {
  const user = useProgressUser();
  return user ? <PersonalShelf key={user} user={user} toast={toast} /> : null;
}

function PersonalShelf({ user, toast }: Props & { user: string }) {
  const [rows, setRows] = useState<WatchProgress[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [removing, setRemoving] = useState<Set<string>>(new Set());
  const pending = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    let dirty = false;
    let loading = false;
    // Serialize reads. A mutation during a read invalidates that snapshot.
    async function refresh() {
      dirty = true;
      if (loading) return;
      loading = true;
      while (active && dirty && account() === user) {
        dirty = false;
        try {
          const result = await readProgress();
          if (!active || dirty || account() !== user) continue;
          setRows(result.filter(row => row.user === user));
          setFailed(false);
        } catch {
          if (active && !dirty && account() === user) setFailed(true);
        }
      }
      loading = false;
    }
    const unsubscribe = subscribeProgress(change => {
      if (change.user !== user) return;
      if (!change.record) {
        setRows(current => current?.filter(row => row.id !== change.id) ?? null);
        if (!loading) return;
      }
      // A save can evict a different bookmark on the server.
      void refresh();
    });
    void Promise.resolve().then(() => { if (active) void refresh(); });
    return () => { active = false; unsubscribe(); };
  }, [user, retry]);

  async function remove(id: string) {
    if (pending.current.has(id) || account() !== user) return;
    pending.current.add(id);
    setRemoving(new Set(pending.current));
    try {
      await deleteProgress(id);
      if (account() === user) toast("Момент убран из продолжения просмотра");
    } catch (error) {
      if (account() === user) toast(error instanceof Error ? error.message : "Не удалось убрать момент.");
    } finally {
      pending.current.delete(id);
      setRemoving(new Set(pending.current));
    }
  }

  if (!failed && !rows?.length) return null;
  return (
    <section className="mt-14" aria-labelledby="continue-title">
      <h2 id="continue-title" className="mb-4 font-serif text-3xl sm:text-4xl">Продолжить просмотр</h2>
      {failed && (
        <p role="status" className="mb-3 text-sm text-muted">
          Не удалось загрузить сохранённые моменты.{" "}
          <button type="button" className="text-accent-fg underline" onClick={() => {
            setFailed(false);
            setRetry(n => n + 1);
          }}>Повторить</button>
        </p>
      )}
      {!!rows?.length && <ProgressRail rows={rows} removing={removing} remove={remove} />}
    </section>
  );
}

function ProgressRail({ rows, removing, remove }: {
  rows: WatchProgress[];
  removing: Set<string>;
  remove: (id: string) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<string[]>([]);
  const movies = useShelfMovies(visible);

  useEffect(() => {
    const root = rail.current;
    if (!root) return;
    const ids = new Map<Element, string>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) ids.set(entry.target, (entry.target as HTMLElement).dataset.title!);
        else ids.delete(entry.target);
      }
      setVisible([...ids.values()]);
    }, { root, rootMargin: "0px 210px" });
    root.querySelectorAll("[data-title]").forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [rows]);

  return (
    <MovieRail railRef={rail}>
      {rows.map(row => {
        const movie = movies[row.titleId];
        const series = row.titleId.startsWith("t-");
        const title = movie?.title || (series ? "Сериал" : "Фильм") + " №" + row.titleId.slice(2);
        const episode = series ? `Сезон ${row.season} · Серия ${row.episode}` : "";
        const time = formatTime(row.position);
        const href = "/movie/" + row.titleId + (series ? `?season=${row.season}&episode=${row.episode}` : "");
        const label = [title, episode, time].filter(Boolean).join(", ");
        const busy = removing.has(row.id);
        return (
          <article key={row.id} data-title={row.titleId} className="group">
            <MovieCover movie={movie} href={href} label={label} fallbackClassName="pb-12 [&>span:last-child]:line-clamp-3">
              {!movie && <Film aria-hidden className="pointer-events-none absolute inset-0 m-auto size-10 text-faint" />}
              <span className="pointer-events-none absolute bottom-2 left-2 z-20 flex items-center gap-1.5 rounded-full bg-black/85 px-2.5 py-1 text-sm font-semibold tabular-nums text-white">
                <Play size={13} fill="currentColor" aria-hidden />{time}
              </span>
              <button type="button" disabled={busy} onClick={() => remove(row.id)}
                aria-label={`Убрать из продолжения просмотра — ${label}`} title="Убрать из продолжения просмотра"
                className="absolute right-2 top-2 z-20 grid size-8 place-items-center rounded-full border border-white/20 bg-black/75 text-white hover:bg-black focus-visible:ring-2 focus-visible:ring-white disabled:cursor-wait">
                {busy ? <LoaderCircle size={16} className="animate-spin" /> : <X size={16} />}
              </button>
            </MovieCover>
            <Link href={href} className="mt-2.5 block min-h-[3.75rem] px-0.5">
              <span className="line-clamp-2 text-[15px] font-semibold leading-tight hover:text-accent">{title}</span>
              {series && <span className="mt-1 block text-xs text-muted">{episode}</span>}
            </Link>
          </article>
        );
      })}
    </MovieRail>
  );
}
