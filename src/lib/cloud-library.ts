import { command, pb, restore } from "./pocketbase";
import { profileForm, profileMedia } from "./profile-media";
import type { Collection, Entry, LocalProfile, Persisted, Role } from "./types";

export type LibraryMode = "solo" | "duo";
export type CloudLibrary = Pick<Persisted, "active" | "names" | "profiles" | "tonightId" | "collections" | "entries"> & {
  id: string;
  mode: LibraryMode;
  hasPartner: boolean;
  canInvite: boolean;
  revision: number;
  addedBy: Record<string, Role | undefined>;
};

export function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function provisionLibrary(name: string, mode: LibraryMode, code?: string) {
  await command("join", {name, mode, code});
  await restore();
}
export async function acceptInvitation(library: CloudLibrary, code: string, transfer: boolean) {
  await command("join", { library: library.id, revision: library.revision, code, accept: true, transfer });
  // Reopen with a fresh auth record, subscription and view of the new library.
  window.location.replace("#/");
  window.location.reload();
}
export async function createInvitation(library: string) {
  return (await command<{code:string}>("invite", {library})).code;
}
export function watchLibrary(id: string, uid: string, receive: (data: CloudLibrary) => void, fail: (error: unknown) => void) {
  const media = profileMedia();
  const controller = new AbortController();
  const close: Array<() => void> = [];
  let loading = false;
  let dirty = false;
  let revision = -1;
  let connected = false;
  const offline = () => {
    connected = false;
    fail(new Error("Нет связи с сервером. Изменения заблокированы."));
  };
  async function reload() {
    if (controller.signal.aborted || !connected) return;
    if (!pb.authStore.isValid) { offline(); return; }
    if (loading) { dirty = true; return; }
    loading = true;
    try {
      do {
        dirty = false;
        const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
        const meta = await pb.collection("libraries").getOne(id,{signal});
        if (meta.revision === revision) continue;
        const [profiles,entries,ratings,collections] = await Promise.all(
          ["profiles","entries","ratings","movie_collections"].map(table=>pb.collection(table).getFullList({signal,sort:"id"}))
        );
        const owner = profiles.find(p=>p.slot==="owner")!;
        const partner = profiles.find(p=>p.slot==="partner");
        if (!owner) throw new Error("Нет доступа к библиотеке.");
        const roleOf = (user: string): Role | undefined => {
          if (user === owner.user) return "me";
          if (partner && user === partner.user) return "partner";
        };
        const active = roleOf(uid);
        if (!active) throw new Error("Нет доступа к библиотеке.");
        const data: CloudLibrary = {
          id, active, revision:meta.revision, mode:meta.mode, tonightId:meta.tonightId || null,
          names:{me:owner.name,partner:partner?.name ?? "Второй профиль"},
          profiles:{}, entries:{}, addedBy:{}, hasPartner:!!partner, canInvite:active==="me" && !partner,
          collections:collections.sort((a,b)=>b.createdAt-a.createdAt || a.clientId.localeCompare(b.clientId))
            .map(c=>({id:c.clientId,title:c.title,description:c.description,movieIds:c.movieIds ?? []}))
        };
        const scores = new Map<string,Entry["scores"]>();
        for (const r of ratings) {
          const role = roleOf(r.user);
          if (!role) continue;
          const values: Entry["scores"] = scores.get(r.entry) ?? {};
          values[role] = r.score;
          scores.set(r.entry,values);
        }
        for (const row of entries) {
          data.addedBy[row.titleId] = roleOf(row.addedBy);
          data.entries[row.titleId] = {
            status:row.status || null, previousWatchStatus:row.previousWatchStatus || null,
            favorite:row.favorite, addedAt:row.addedAt, watchedAt:row.watchedAt || undefined,
            comment:row.comment, scores:scores.get(row.id) ?? {}
          };
        }
        for (const p of profiles) data.profiles![p.slot==="owner"?"me":"partner"] = {
          username:p.username, status:p.status, favoriteIds:p.favoriteIds ?? [],
          avatar:await media.get(p,"avatar",signal), banner:await media.get(p,"banner",signal)
        };
        const latest = await pb.collection("libraries").getOne(id,{signal});
        if (latest.revision !== meta.revision) { dirty = true; continue; }
        if (!connected || signal.aborted || !pb.realtime.isConnected) return;
        revision = latest.revision;
        media.prune(profiles);
        receive(data);
      } while (dirty && connected);
    } catch (error) {
      if (!controller.signal.aborted) { connected = false; fail(error); }
    } finally { loading = false; }
  }
  const listen = (dispose: () => void) => controller.signal.aborted ? dispose() : close.push(dispose);
  async function start() {
    listen(await pb.collection("libraries").subscribe(id,()=>void reload()));
    if (controller.signal.aborted) return;
    listen(await pb.realtime.subscribe("PB_CONNECT", () => {
      if (!controller.signal.aborted) { connected = true; revision = -1; void reload(); }
    }));
    if (!controller.signal.aborted) { connected = true; await reload(); }
  }
  pb.realtime.onDisconnect = offline;
  void start().catch(error=>{ if (!controller.signal.aborted) fail(error); });
  const heartbeat = setInterval(()=>void reload(),30000);
  window.addEventListener("offline",offline);
  window.addEventListener("cine:disconnect",offline);
  window.addEventListener("cine:reload",reload);
  return () => {
    controller.abort();
    clearInterval(heartbeat);
    window.removeEventListener("offline",offline);
    window.removeEventListener("cine:disconnect",offline);
    window.removeEventListener("cine:reload",reload);
    if (pb.realtime.onDisconnect === offline) pb.realtime.onDisconnect = undefined;
    close.forEach(fn=>fn());
    media.prune([]);
  };
}

export function writeProfile(id: string, name: string, profile: LocalProfile) {
  return command("profile",profileForm(id,name,profile));
}
export function patchEntry(library: string, movieId: string, patch: Record<string,unknown>, current?: Entry) {
  const expected = Object.fromEntries(Object.keys(patch).map(k=>[k,k==="favorite" ? !!current?.favorite : current?.[k as keyof Entry] || null]));
  return command("entry",{library,movieId,patch,expected});
}
export function removeEntry(library: string, movieId: string, full: boolean) {
  return command("remove",{library,movieId,full});
}
export function changeCollection(library: string, id: string, change: Collection | { movieId: string; add: boolean } | null) {
  return command(!change?"delete":"movieId" in change?"membership":"create",{...change,id,library});
}
export async function importLocalLibrary(library: string, data: Persisted, role: Role) {
  const items = [
    ...Object.entries(data.entries).map(([movieId,{addedAt,scores,status,previousWatchStatus,watchedAt,favorite,comment}])=>
      ({movieId,addedAt,score:scores[role],patch:{status,previousWatchStatus,watchedAt,favorite,comment}})),
    ...data.collections.map(({id,title,description,movieIds},i)=>({id,title,description,movieIds,createdAt:data.collections.length-i}))
  ];
  if (!items.length && !data.tonightId) throw new Error("В локальной копии нет фильмов или коллекций.");
  for (let i=0;i<Math.max(items.length,1);i+=100) {
    await command("import",{library,items:items.slice(i,i+100),tonightId:data.tonightId});
  }
}
