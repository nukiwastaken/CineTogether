"use client";

import { cn } from "@/lib/cn";
import { formatScore, jointScore } from "@/lib/format";
import { useLibrary } from "@/lib/store";
import type { Role } from "@/lib/types";
import { Avatar } from "./ui";

function ScoreScale({ value, onChange, label }: { value?: number; onChange: (next?: number) => void; label: string }) {
  return (
    <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10" role="group" aria-label={label}>
      {Array.from({ length: 10 }, (_, index) => index + 1).map((score) => {
        const on = value != null && score <= value;
        return (
          <button
            key={score}
            type="button"
            aria-pressed={score === value}
            onClick={() => onChange(score === value ? undefined : score)}
            className={cn(
              "h-10 rounded-xl text-sm font-semibold tabular-nums transition",
              on ? "bg-accent text-accent-ink" : "bg-card-2 text-muted hover:text-ink",
              score === value && "ring-2 ring-ink/30",
            )}
          >
            {score}
          </button>
        );
      })}
    </div>
  );
}

export function CoupleScores({ movieId }: { movieId: string }) {
  const { entries, names, active, setScore, hasPartner, cloud } = useLibrary();
  const scores = entries[movieId]?.scores ?? {};
  const joint = jointScore(scores);
  const filled = [scores.me, scores.partner].filter((score) => score != null).length;
  const rows: Role[] = hasPartner ? ["me", "partner"] : [active];

  return (
    <div className="grid items-center gap-6 md:grid-cols-[1fr_150px]">
      <div className="space-y-5">
        {rows.map((role) => (
          <div key={role}>
            <div className="mb-2 flex items-center gap-2">
              <Avatar name={names[role]} role={role} size="sm" />
              <div>
                <p className="text-sm font-semibold">
                  {names[role]}
                  {active === role ? <span className="ml-2 text-xs font-medium text-accent">моя оценка</span> : null}
                </p>
                <p className="text-xs text-faint">{scores[role] != null ? `${formatScore(scores[role])}/10` : "пока нет"}</p>
              </div>
            </div>
            {(!cloud || role === active) && <ScoreScale label={`Оценка, ${names[role]}`} value={scores[role]} onChange={(score) => setScore(movieId, role, score)} />}
          </div>
        ))}
      </div>
      {hasPartner && <div className="grid justify-items-center gap-1 rounded-3xl border border-line bg-card px-4 py-5 text-center">
        <p className="text-[11px] uppercase tracking-[0.16em] text-faint">
          {filled === 2 ? "наша оценка" : filled === 1 ? "пока одна" : "без оценок"}
        </p>
        <p className="font-serif text-5xl leading-none tabular-nums">{formatScore(joint)}</p>
        <p className="text-xs text-muted">{joint == null ? "поставьте оценку" : "из 10"}</p>
      </div>}
    </div>
  );
}

export function ScoreLine({ movieId }: { movieId: string }) {
  const { entries, names, hasPartner, active } = useLibrary();
  const scores = entries[movieId]?.scores;
  const joint = jointScore(scores);
  if (!scores || (scores.me == null && scores.partner == null)) return null;
  if (!hasPartner) return <p className="text-xs text-muted">Моя оценка {formatScore(scores[active])}/10</p>;
  return (
    <p className="text-xs text-muted">
      <span className="text-ink">{names.me}</span> {formatScore(scores.me)}
      <span className="px-1.5 text-faint">·</span>
      <span className="text-ink">{names.partner}</span> {formatScore(scores.partner)}
      <span className="px-1.5 text-faint">·</span>
      наша <span className="font-semibold text-accent tabular-nums">{formatScore(joint)}</span>
    </p>
  );
}
