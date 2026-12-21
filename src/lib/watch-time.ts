export function parseTime(value: string): number | null {
  const parts = value.trim().split(":");
  if (parts.length === 2) parts.unshift("0");
  if (parts.length !== 3 || parts.some(part => !/^[0-9]{1,2}$/.test(part))) return null;
  const [hours, minutes, seconds] = parts.map(Number);
  return minutes < 60 && seconds < 60 ? hours * 3600 + minutes * 60 + seconds : null;
}

export function formatTime(position: number): string {
  if (!Number.isInteger(position) || position < 0 || position > 359999) throw new RangeError("Некорректное время");
  return [Math.floor(position / 3600), Math.floor(position / 60) % 60, position % 60]
    .map(n => String(n).padStart(2, "0")).join(":");
}
