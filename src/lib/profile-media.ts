import type { RecordModel } from "pocketbase";
import { pb } from "./pocketbase";
import type { LocalProfile } from "./types";

export function profileForm(library: string, name: string, profile: LocalProfile) {
  const form = new FormData();
  form.set("library", library);
  form.set("name", name);
  form.set("status", profile.status);
  form.set("favorites", JSON.stringify(profile.favoriteIds));
  for (const kind of ["avatar","banner"] as const) {
    const value = profile[kind];
    if (value === "") form.set(kind, "remove");
    if (value?.startsWith("data:image/webp;base64,")) {
      const bytes = Uint8Array.from(atob(value.split(",")[1]), c => c.charCodeAt(0));
      form.set(kind, new Blob([bytes], {type:"image/webp"}), kind+".webp");
    }
  }
  return form;
}

export function profileMedia() {
  const cache = new Map<string,string>();
  async function get(record: RecordModel, field: string, signal: AbortSignal) {
    const filename = record[field];
    if (!filename) return null;
    const key = record.id+"/"+filename;
    if (cache.has(key)) return cache.get(key)!;
    const token = await pb.files.getToken({signal});
    const response = await fetch(pb.files.getURL(record, filename, {token}), {signal, redirect:"error",cache:"no-store"});
    if (!response.ok) throw new Error("Не удалось загрузить изображение профиля.");
    const blob = await response.blob();
    signal.throwIfAborted();
    const url = URL.createObjectURL(blob);
    cache.set(key,url);
    return url;
  }
  function prune(records: RecordModel[]) {
    const keep = new Set(records.flatMap(r=>[r.id+"/"+r.avatar,r.id+"/"+r.banner]));
    for (const [key,url] of cache) if (!keep.has(key)) { URL.revokeObjectURL(url); cache.delete(key); }
  }
  return {get,prune};
}
