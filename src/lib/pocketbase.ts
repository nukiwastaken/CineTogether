import PocketBase, { BaseAuthStore, ClientResponseError } from "pocketbase";
import { invoke, isTauri } from "@tauri-apps/api/core";

export const origin = process.env.NEXT_PUBLIC_POCKETBASE_URL || "http://127.0.0.1:8090";
export const pb = new PocketBase(origin, new BaseAuthStore());
pb.autoCancellation(false);
let writable = false;
export function setWritable(value: boolean) { writable = value; }
export function disconnected() {
  setWritable(false);
  window.dispatchEvent(new Event("cine:disconnect"));
}

export function cloudError(error: unknown) {
  if (error instanceof ClientResponseError) {
    if (!error.status) return "Нет связи с сервером. Изменения заблокированы.";
    if (error.status === 401) return "Сессия истекла. Войдите снова.";
    if (error.status === 429) return "Слишком много запросов. Попробуйте позже.";
    if (error.url.endsWith("/join") && error.status === 409) return "Библиотека изменилась. Откройте приглашение заново.";
    if (error.status === 409) return "Данные уже изменились. Проверьте обновлённую библиотеку.";
    if (error.response.data?.username?.code === "validation_not_unique") return "Этот никнейм занят.";
    if (error.url.endsWith("/auth-with-password")) return "Проверьте никнейм и пароль.";
    if (error.url.endsWith("/join")) return "Проверьте код приглашения. Он действует 24 часа, подходит для другого аккаунта и используется один раз.";
    if (error.url.endsWith("/register") && error.status === 403) return "Регистрация недоступна. Проверьте код регистрации или обратитесь к администратору.";
    if (error.status === 403) return "Операция недоступна для этого аккаунта.";
    return "Сервер отклонил запрос. Проверьте введённые данные.";
  }
  return error instanceof Error ? error.message : "Не удалось выполнить операцию.";
}

export async function command<T = void>(action: string, body: FormData | Record<string, unknown>) {
  if (action !== "register" && !pb.authStore.isValid) {
    await logout();
    throw new Error("Сессия истекла. Войдите снова.");
  }
  if (!["register", "join"].includes(action) && (!writable || !pb.realtime.isConnected)) {
    throw new Error("Нет связи с сервером. Изменения заблокированы.");
  }
  try {
    return await pb.send<T>("/api/cine/" + action, { method: "POST", body, signal: AbortSignal.timeout(20000) });
  } catch (error) {
    if (error instanceof ClientResponseError) {
      if (!error.status) disconnected();
      if (error.status === 401) await logout();
      if (error.status === 409) window.dispatchEvent(new Event("cine:reload"));
    }
    throw error;
  }
}

// A second viewer can confirm one rating without replacing the device session.
export async function confirmViewerScore(library: string, movieId: string, username: string, password: string, score: number | null) {
  if (!writable || !pb.realtime.isConnected) throw new Error("Нет связи с сервером.");
  const viewer = new PocketBase(origin, new BaseAuthStore());
  try {
    const { record } = await viewer.collection("users").authWithPassword(username, password, {
      signal: AbortSignal.timeout(12000),
    });
    if (record.library !== library || record.id === pb.authStore.record?.id || record.username !== username) {
      throw new Error("Выберите второй профиль этой библиотеки.");
    }
    if (!writable || !pb.realtime.isConnected || pb.authStore.record?.library !== library) {
      throw new Error("Библиотека недоступна. Откройте её заново.");
    }
    await viewer.send("/api/cine/entry", {
      method: "POST", body: { library, movieId, score }, signal: AbortSignal.timeout(20000),
    });
    window.dispatchEvent(new Event("cine:reload"));
  } finally {
    viewer.authStore.clear();
  }
}

let vault = Promise.resolve();
function persist(token: string) {
  if (!isTauri()) return Promise.resolve();
  const task = vault.then(() => invoke<void>("session_save", { value: token ? JSON.stringify({origin, token}) : null }));
  vault = task.catch(() => {});
  return task;
}
export async function logout() {
  setWritable(false);
  sessionStorage.removeItem("cinetogether.selectedUid");
  pb.authStore.clear();
  await persist("");
}
export async function login(username: string, password: string, register: boolean, registrationCode?: string) {
  if (register && new TextEncoder().encode(password).length > 72) throw new Error("Пароль должен занимать не более 72 байт.");
  if (register) await command("register", { username, password, registrationCode });
  const result = await pb.collection("users").authWithPassword(username, password);
  try { await persist(result.token); }
  catch { pb.authStore.clear(); throw new Error("Не удалось сохранить сессию в системном хранилище."); }
}
let restoring: Promise<void> | undefined;
export function restore() {
  return restoring ??= refresh().finally(() => { restoring = undefined; });
}
async function refresh() {
  await vault;
  const before = pb.authStore.token;
  let token = before;
  if (!token && isTauri()) {
    const raw = await invoke<string | null>("session_read");
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved.origin === origin) token = saved.token;
    }
  }
  if (!token || pb.authStore.token !== before) return;
  const temporary = new PocketBase(origin, new BaseAuthStore());
  temporary.authStore.save(token, null);
  try {
    const result = await temporary.collection("users").authRefresh({signal:AbortSignal.timeout(12000)});
    if (pb.authStore.token !== before) return;
    await persist(result.token);
    if (pb.authStore.token === before) pb.authStore.save(result.token, result.record);
  } catch (err) {
    if (err instanceof ClientResponseError && [401,403].includes(err.status)) {
      if (pb.authStore.token === before) await logout();
      return;
    }
    throw err;
  }
}
