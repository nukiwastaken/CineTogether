import { ClientResponseError } from "pocketbase";
import { cloudError, pb } from "./pocketbase";
import { parseTime } from "./watch-time";

export type MomentInput = { titleId: string; season: number; episode: number; position: number };
export type WatchProgress = MomentInput & { id: string; user: string; created: string; updated: string };
type Change = { user: string; id: string; record: WatchProgress | null };
const listeners = new Set<(change: Change) => void>();

export function subscribeProgress(listener: (change: Change) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function momentInput(titleId: string, season: string, episode: string, time: string): MomentInput {
  if (!/^[mt]-[1-9][0-9]{0,11}$/.test(titleId)) throw new Error("Некорректный идентификатор.");
  const series = titleId.startsWith("t-");
  if (series && ![season, episode].every(n => /^\d{1,4}$/.test(n) && Number(n) > 0)) {
    throw new Error("Укажите сезон и серию от 1 до 9999.");
  }
  const position = parseTime(time);
  if (position === null) throw new Error("Часы — от 00 до 99, минуты и секунды — от 00 до 59.");
  return { titleId, season: series ? Number(season) : 0, episode: series ? Number(episode) : 0, position };
}

async function request<T>(send: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const user = pb.authStore.record?.id;
  if (!user || !pb.authStore.isValid) throw new Error("Войдите в аккаунт снова.");
  try {
    const result = await send(AbortSignal.timeout(20000));
    if (pb.authStore.record?.id !== user) throw new Error("Аккаунт изменился. Откройте окно заново.");
    return result;
  } catch (error) {
    if (error instanceof ClientResponseError && !error.status) {
      throw new Error("Нет связи с сервером. Проверьте подключение и повторите попытку.");
    }
    throw new Error(cloudError(error));
  }
}

export function readProgress(titleId?: string) {
  return request(async signal => {
    const page = await pb.collection("watch_progress").getList<WatchProgress>(1, 50, {
      sort: "-updated,-id", skipTotal: true, signal,
      filter: titleId ? pb.filter("titleId = {:titleId}", { titleId }) : "",
    });
    return page.items;
  });
}

export async function saveProgress({ titleId, season, episode, position }: MomentInput) {
  const record = await request(signal => pb.send<WatchProgress>("/api/cine/watch-progress/save", {
    method: "POST", body: { titleId, season, episode, position }, signal,
  }));
  listeners.forEach(fn => fn({ user: record.user, id: record.id, record }));
  return record;
}

export async function deleteProgress(id: string) {
  const user = pb.authStore.record?.id;
  await request(signal => pb.send<void>("/api/cine/watch-progress/" + encodeURIComponent(id), {
    method: "DELETE", signal,
  }));
  if (user) listeners.forEach(fn => fn({ user, id, record: null }));
}
