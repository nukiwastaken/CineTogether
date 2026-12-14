import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Persisted } from "@/lib/types";
const KEY = "cinetogether.v1";
export function isPersistedLibrary(value: unknown): value is Persisted {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<Persisted>;
  return data.v === 1 && Boolean(data.names?.me) && Boolean(data.names?.partner) && Boolean(data.entries && typeof data.entries === "object") && Array.isArray(data.collections) && ["me", "partner"].includes(data.active ?? "") && ["dark", "light"].includes(data.theme ?? "");
}
export function newDesktopLibrary(): Persisted {
  const theme = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  return { v: 1, authed: true, names: { me: "Никита", partner: "Полина" }, active: "me", theme, tonightId: null, entries: {}, collections: [] };
}
export async function loadLibrary(legacyLoad: () => Persisted | null): Promise<Persisted> {
  if (!isTauri()) return legacyLoad() ?? newDesktopLibrary();
  const stored = await invoke<Persisted | null>("library_load");
  if (stored && isPersistedLibrary(stored)) return stored;
  // An in-origin web library (if present) is migrated automatically; otherwise use the JSON import.
  let legacy: Persisted | null = null;
  try { const raw = localStorage.getItem(KEY); if (raw) { const parsed: unknown = JSON.parse(raw); if (isPersistedLibrary(parsed)) legacy = parsed; } } catch { /* a damaged legacy browser store is left untouched */ }
  return legacy ?? newDesktopLibrary();
}
let persistenceQueue: Promise<unknown> = Promise.resolve();
let lastSaveError: unknown;
export function saveLibrary(data: Persisted): Promise<unknown> {
  if (isTauri()) {
    const save = persistenceQueue.then(() => invoke<void>("library_save", { data })).then(() => { lastSaveError = undefined; });
    persistenceQueue = save.catch((error: unknown) => { lastSaveError = error; });
    return save;
  }
  localStorage.setItem(KEY, JSON.stringify(data));
  localStorage.setItem("cinetogether.theme", data.theme);
  return Promise.resolve();
}
export async function flushLibrary() {
  await persistenceQueue;
  if (lastSaveError) throw lastSaveError;
}
