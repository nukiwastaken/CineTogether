import type { Scores } from "./types";

export function plural(n: number, one: string, few: string, many: string) {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

export function titlesCount(n: number) {
  return `${n} ${plural(n, "фильм", "фильма", "фильмов")}`;
}

export function ago(ts: number) {
  const days = Math.max(0, Math.round((Date.now() - ts) / 86_400_000));
  if (days <= 0) return "сегодня";
  if (days === 1) return "вчера";
  if (days < 30) return `${days} ${plural(days, "день", "дня", "дней")} назад`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} ${plural(months, "месяц", "месяца", "месяцев")} назад`;
  const years = Math.max(1, Math.round(months / 12));
  return `${years} ${plural(years, "год", "года", "лет")} назад`;
}

export function formatDate(ts: number) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(ts));
}

export function toInputDate(ts: number) {
  const date = new Date(ts);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function fromInputDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return Date.now();
  return new Date(year, month - 1, day, 12).getTime();
}

export function formatScore(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function jointScore(scores: Scores | undefined) {
  if (!scores) return null;
  const values = [scores.me, scores.partner].filter((n): n is number => typeof n === "number");
  if (!values.length) return null;
  const average = values.reduce((sum, n) => sum + n, 0) / values.length;
  return Math.round(average * 10) / 10;
}

export function initials(name: string) {
  return name.trim().slice(0, 1).toUpperCase() || "?";
}
