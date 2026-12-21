"use client";

import { isTauri } from "@tauri-apps/api/core";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { Bookmark, Check, Copy, Pencil, Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { progressUser, useProgressUser } from "@/lib/use-progress-user";
import { deleteProgress, readProgress, subscribeProgress, type WatchProgress } from "@/lib/watch-progress";
import { formatTime } from "@/lib/watch-time";
import { MomentDialog } from "./moment-button";
import { Button, Select } from "./ui";

type Props = { titleId: string; playerOpen: boolean; toast: (message: string) => void };
type Episode = Pick<WatchProgress, "season" | "episode">;
const keyOf = (item: Episode) => item.season + ":" + item.episode;
const describe = (item: Episode) => `Сезон ${item.season} · Серия ${item.episode}`;

function routeEpisode(params: URLSearchParams) {
  const values = ["season", "episode"].map(name => params.getAll(name));
  if (values.every(list => !list.length)) return undefined;
  if (!values.every(list => list.length === 1 && /^[1-9]\d{0,3}$/.test(list[0]))) return null;
  return { season: Number(values[0][0]), episode: Number(values[1][0]) };
}

export function MomentPanel(props: Props) {
  const user = useProgressUser();
  return user ? <TitleMoments key={user + ":" + props.titleId} {...props} user={user} /> : null;
}

function TitleMoments({ user, titleId, ...props }: Props & { user: string }) {
  const params = useSearchParams();
  const route = titleId.startsWith("t-") ? routeEpisode(params) : undefined;
  const [rows, setRows] = useState<WatchProgress[]>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    let version = 0;
    let snapshot: WatchProgress[] | undefined;
    async function load() {
      if (!active || progressUser() !== user) return;
      const request = ++version;
      try {
        const result = await readProgress(titleId);
        if (!active || request !== version) return;
        snapshot = result;
        setRows(result);
        setError("");
      } catch (err) {
        if (!active || request !== version) return;
        const message = err instanceof Error ? err.message : "Не удалось загрузить момент.";
        setError(message);
      }
    }
    const unsubscribe = subscribeProgress(({ user: owner, id, record }) => {
      if (user !== owner || (record && record.titleId !== titleId)) return;
      if (!snapshot) { void load(); return; }
      const rest = snapshot.filter(row => row.id !== id);
      const addedEpisode = record && rest.length > 0 && rest.length === snapshot.length;
      version++;
      snapshot = record ? [record, ...rest].slice(0, 50) : rest;
      setRows(snapshot);
      setError("");
      // The per-title snapshot cannot tell whether the account reached 50 bookmarks.
      // A new episode can evict an older one in the same series.
      if (addedEpisode) void load();
    });
    void Promise.resolve().then(() => { if (!version) void load(); });
    return () => { active = false; unsubscribe(); };
  }, [titleId, user, retry]);

  if (error && !rows) return (
    <div role="status" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
      {error}
      <Button variant="quiet" onClick={() => { setError(""); setRetry(n => n + 1); }}>Повторить</Button>
    </div>
  );
  if (!rows) return null;
  return (
    <>
      <Controls key={route ? keyOf(route) : String(route)} {...props} titleId={titleId} route={route} rows={rows} />
      {error && <button className="mt-2 text-sm text-muted underline" onClick={() => setRetry(n => n + 1)}>
        Не удалось сверить список серий. Повторить
      </button>}
    </>
  );
}

function Controls({ rows, route, titleId, toast, playerOpen }: Props & {
  rows: WatchProgress[]; route?: Episode | null;
}) {
  const series = titleId.startsWith("t-");
  // An explicit missing/invalid episode must never select another bookmark for deletion.
  const [choice, setChoice] = useState<Episode | null | undefined>(route);
  const selected = choice === undefined ? rows[0] : choice && rows.find(row => keyOf(row) === keyOf(choice));
  const [editing, setEditing] = useState<Episode>();
  const [busy, setBusy] = useState(false);
  const deleting = useRef(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const time = selected ? formatTime(selected.position) : "";

  function open(item: Episode) {
    trigger.current = document.activeElement as HTMLElement;
    setEditing(item);
  }

  function close() {
    setEditing(undefined);
    requestAnimationFrame(() => {
      const target = trigger.current;
      if (target?.isConnected && container.current?.contains(target)) target.focus({ preventScroll: true });
      else container.current?.querySelector("button")?.focus({ preventScroll: true });
    });
  }

  function newEpisode() {
    const season = selected?.season ?? 1;
    let episode = selected?.episode ?? 0;
    do { episode = episode % 9999 + 1; }
    while (rows.some(row => row.season === season && row.episode === episode));
    open({ season, episode });
  }

  async function copy() {
    try {
      if (isTauri()) await writeText(time);
      else await navigator.clipboard.writeText(time);
      if (container.current) toast("Тайминг скопирован");
    } catch {
      if (container.current) toast("Не удалось скопировать тайминг. Проверьте доступ к буферу обмена.");
    }
  }

  async function finish() {
    if (!selected || deleting.current) return;
    deleting.current = true;
    setBusy(true);
    try {
      await deleteProgress(selected.id);
      if (container.current) {
        setChoice(rows.find(row => row.id !== selected.id) ?? selected);
        toast("Сохранённый момент удалён");
      }
    } catch (err) {
      if (container.current) toast(err instanceof Error ? err.message : "Не удалось удалить момент.");
    } finally {
      deleting.current = false;
      setBusy(false);
    }
  }

  if (!selected && !playerOpen && !rows.length && !editing && !busy) return null;
  return (
    <div ref={container} className="mt-4">
      <div className={selected
        ? "flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-card p-4"
        : "flex flex-wrap items-center justify-end gap-3"}>
        {selected && (
          <div className="flex items-center gap-3">
            <Bookmark size={20} className="text-accent-fg" />
            <div>
              <p className="text-xs text-muted">Сохранённый момент</p>
              <p className="text-2xl font-semibold tabular-nums">{time}</p>
            </div>
          </div>
        )}
        {series && rows.length > 0 && (rows.length > 1 || !selected ? (
          <Select aria-label="Сохранённый эпизод" disabled={busy} value={selected?.id ?? ""}
            onChange={event => setChoice(rows.find(row => row.id === event.target.value))}>
            {!selected && <option disabled value="">{choice ? describe(choice) : "Выберите эпизод"}</option>}
            {rows.map(row => <option key={row.id} value={row.id}>{describe(row)}</option>)}
          </Select>
        ) : <span className="text-sm text-muted">{describe(rows[0])}</span>)}
        <div className="flex flex-wrap items-center gap-2">
          {selected ? (
            <>
              <Button variant="quiet" onClick={copy}><Copy size={15} />Копировать тайминг</Button>
              <Button variant="ghost" disabled={busy} onClick={() => open(selected)}><Pencil size={15} />Обновить</Button>
              {series && <Button variant="ghost" disabled={busy} onClick={newEpisode}><Plus size={15} />Другая серия</Button>}
              <Button disabled={busy} onClick={finish}><Check size={16} />Досмотрел</Button>
            </>
          ) : (
            <Button variant="quiet" onClick={() => {
              if (series && !choice) newEpisode();
              else open(choice ?? { season: 0, episode: 0 });
            }}>
              <Bookmark size={16} className="text-accent-fg" />Запомнить момент
            </Button>
          )}
        </div>
      </div>
      {editing && createPortal(
        <MomentDialog titleId={titleId} initial={editing} rows={rows} onClose={close}
          onSaved={record => {
            if (!container.current) return;
            setChoice(record);
            close();
            toast("Момент сохранён");
          }} />, document.body
      )}
    </div>
  );
}
