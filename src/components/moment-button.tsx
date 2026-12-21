"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { momentInput, saveProgress, type WatchProgress } from "@/lib/watch-progress";
import { formatTime } from "@/lib/watch-time";
import { ModalFrame } from "./modal-frame";
import { Button, Field } from "./ui";
import { TimeSegments } from "./time-segments";

type Props = {
  titleId: string;
  rows: WatchProgress[];
  initial: { season: number; episode: number };
  onClose: () => void;
  onSaved: (record: WatchProgress) => void;
};

export function MomentDialog({ titleId, rows, initial, onClose, onSaved }: Props) {
  const series = titleId.startsWith("t-");
  const [season, setSeason] = useState(String(initial.season));
  const [episode, setEpisode] = useState(String(initial.episode));
  const [drafts, setDrafts] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(rows.map(row => [row.season + ":" + row.episode, formatTime(row.position).split(":")]))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [inputError, setInputError] = useState("");
  const pending = useRef(false);
  const key = series ? Number(season) + ":" + Number(episode) : "0:0";
  const parts = drafts[key] ?? ["00", "00", "00"];

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, []);

  function close() {
    if (!pending.current) onClose();
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") { event.preventDefault(); close(); }
    if (event.key !== "Tab") return;
    const controls = (event.target as HTMLElement).closest('[role="dialog"]')?.querySelectorAll<HTMLElement>("button:enabled,input:enabled");
    if (!controls?.length) return;
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && event.target === first || !event.shiftKey && event.target === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current || inputError) return;
    try {
      const input = momentInput(titleId, season, episode, parts.join(":"));
      pending.current = true;
      setSaving(true);
      setError("");
      onSaved(await saveProgress(input));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить момент.");
      setSaving(false);
    } finally {
      pending.current = false;
    }
  }

  return (
    <div tabIndex={-1} onKeyDown={navigate}>
      <ModalFrame title="Запомнить момент" text="На каком моменте вы остановились?" onClose={close}>
        <form onSubmit={submit} noValidate>
          <fieldset disabled={saving} className="min-w-0">
            <TimeSegments parts={parts} onError={setInputError} onChange={next => {
              setError("");
              setDrafts(prev => ({ ...prev, [key]: next }));
            }} />
            {series && (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <Field label="Сезон" inputMode="numeric" value={season} onFocus={e => e.target.select()}
                  onChange={e => { setSeason(e.target.value); setError(""); setInputError(""); }} />
                <Field label="Серия" inputMode="numeric" value={episode} onFocus={e => e.target.select()}
                  onChange={e => { setEpisode(e.target.value); setError(""); setInputError(""); }} />
              </div>
            )}
            {(inputError || error) && <p role="alert" className="mt-4 text-sm text-ink">{inputError || error}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={close}>Отмена</Button>
              <Button type="submit" disabled={saving || !!inputError}>{saving ? "Сохраняем…" : "Сохранить"}</Button>
            </div>
          </fieldset>
        </form>
      </ModalFrame>
    </div>
  );
}
