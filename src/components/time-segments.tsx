import { Fragment, useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { formatTime, parseTime } from "@/lib/watch-time";

type Props = { parts: string[]; onChange: (parts: string[]) => void; onError: (message: string) => void };

export function TimeSegments({ parts, onChange, onError }: Props) {
  const selectOnClick = useRef(false);
  const fields = useRef<(HTMLInputElement | null)[]>([]);
  // Move only after React has committed the new value, so blur sees the latest digits.
  const nextFocus = useRef<number | null>(0);
  useLayoutEffect(() => {
    if (nextFocus.current !== null) fields.current[nextFocus.current]?.focus();
    nextFocus.current = null;
  });

  function update(i: number, value: string) {
    onError("");
    onChange(parts.map((part, index) => index === i ? value : part));
  }

  function navigate(e: KeyboardEvent<HTMLInputElement>, i: number) {
    const { selectionStart: start, selectionEnd: end, value } = e.currentTarget;
    const selected = start === 0 && end === value.length;
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const n = Math.min(i ? 59 : 99, Math.max(0, Number(value) + (e.key === "ArrowUp" ? 1 : -1)));
      update(i, String(n).padStart(2, "0"));
      requestAnimationFrame(() => fields.current[i]?.select());
    } else if (i && ((e.key === "Backspace" && !value) || (e.key === "ArrowLeft" && (selected || !end)))) {
      e.preventDefault();
      fields.current[i - 1]?.focus();
    } else if (i < 2 && (e.key === ":" || (e.key === "ArrowRight" && (selected || start === value.length)))) {
      e.preventDefault();
      fields.current[i + 1]?.focus();
    }
  }

  return (
    <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-start gap-2 pt-2">
      {["Часы", "Минуты", "Секунды"].map((label, i) => (
        <Fragment key={label}>
          {i > 0 && <span aria-hidden className="grid h-16 place-items-center text-2xl text-muted">:</span>}
          <label className="min-w-0 text-center">
            <input ref={el => { fields.current[i] = el; }} value={parts[i]} inputMode="numeric" autoComplete="off"
              className="h-16 w-full rounded-2xl border border-line bg-bg text-center text-3xl! font-semibold! tabular-nums! text-ink outline-none focus:border-accent-fg focus:ring-2 focus:ring-accent/30"
              onMouseDown={e => { selectOnClick.current = document.activeElement !== e.currentTarget; }}
              onClick={e => {
                if (selectOnClick.current && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) e.currentTarget.select();
                selectOnClick.current = false;
              }}
              onFocus={e => e.target.select()}
              onBlur={() => { if (parts[i].length === 1) onChange(parts.map((part, index) => index === i ? part.padStart(2, "0") : part)); }}
              onKeyDown={e => navigate(e, i)}
              onPaste={e => {
                e.preventDefault();
                const time = parseTime(e.clipboardData.getData("text"));
                if (time === null) return onError("Вставьте время в формате ММ:СС или ЧЧ:ММ:СС.");
                onError("");
                onChange(formatTime(time).split(":"));
                nextFocus.current = 2;
              }}
              onChange={e => {
                const value = e.target.value;
                if (!/^\d{0,2}$/.test(value)) return onError("Введите не более двух цифр в каждом поле.");
                update(i, value);
                if (parts[i].length === 1 && value.length === 2 && i < 2 && Number(value) <= (i ? 59 : 99)) {
                  nextFocus.current = i + 1;
                }
              }} />
            <span className="mt-2 block text-xs text-muted">{label}</span>
          </label>
        </Fragment>
      ))}
    </div>
  );
}
