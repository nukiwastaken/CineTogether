import { mediaRequest, useSupabase } from "./profile-media";
import { parseLabel, profileLabel } from "./account-name";
import type { User } from "firebase/auth";
import {
  arrayRemove, arrayUnion, collection, doc, getDocFromServer, onSnapshot, runTransaction,
  serverTimestamp, setDoc, writeBatch, type DocumentData,
} from "firebase/firestore";
import { getBlob, ref, uploadString } from "firebase/storage";
import { firebase } from "./firebase";
import type { Collection, Entry, LocalProfile, Persisted, Role } from "./types";

export type LibraryMode = "solo" | "duo";
type LibraryDocument = {
  mode: LibraryMode;
  ownerUid: string;
  partnerUid: string | null;
  inviteId: string | null;
  tonightId: string | null;
};
type ProfileDocument = Pick<LocalProfile, "status" | "favoriteIds"> & {
  name: string;
  avatar?: string | null;
  banner?: string | null;
};

export type CloudLibrary = Pick<Persisted, "active" | "names" | "profiles" | "tonightId" | "collections" | "entries"> & {
  id: string;
  mode: LibraryMode;
  hasPartner: boolean;
  canInvite: boolean;
  pending: boolean;
  cached: boolean;
};

const emptyProfile = { status: "", favoriteIds: [], avatar: null, banner: null };
export function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
const libraryRef = (id: string) => doc(firebase().db, "libraries", id);
const accountRef = (uid: string) => doc(firebase().db, "users", uid);

export async function provisionLibrary(user: User, name: string, mode: LibraryMode, invitation?: string) {
  const { db } = firebase();
  const account = accountRef(user.uid);
  const code = invitation?.trim().toLowerCase();
  if (code && !/^[a-f0-9]{32}$/.test(code)) throw new Error("Проверьте код приглашения.");

  const newLibrary = doc(collection(db, "libraries"));
  await runTransaction(db, async (tx) => {
    if ((await tx.get(account)).exists()) return;
    let library = newLibrary;
    if (code) {
      const inviteRef = doc(db, "invites", code);
      const invite = await tx.get(inviteRef);
      const data = invite.data();
      if (!data) throw new Error("Приглашение не найдено или срок его действия истёк.");
      // Membership, the account and its profile appear in the same commit.
      library = libraryRef(data.libraryId);
      tx.update(library, { partnerUid: user.uid });
      tx.update(inviteRef, { acceptedBy: user.uid });
    } else {
      tx.set(library, { mode, ownerUid: user.uid, partnerUid: null, inviteId: null, tonightId: null });
    }
    tx.set(account, { libraryId: library.id });
    tx.set(doc(library, "profiles", user.uid), { ...emptyProfile, name: profileLabel(name, user.email) });
  });
}

export async function createInvitation(libraryId: string) {
  const { db } = firebase();
  const code = randomId();
  const batch = writeBatch(db);
  batch.set(doc(db, "invites", code), { libraryId, createdAt: serverTimestamp(), acceptedBy: null });
  batch.update(libraryRef(libraryId), { inviteId: code, mode: "duo" });
  await batch.commit();
  return code;
}

export function watchAccount(uid: string, receive: (id: string | null) => void, fail: (error: Error) => void) {
  return onSnapshot(accountRef(uid), { includeMetadataChanges: true }, (snap) => {
    if (snap.exists() || !snap.metadata.fromCache) receive(snap.data()?.libraryId ?? null);
  }, fail);
}

export function watchLibrary(id: string, uid: string, receive: (data: CloudLibrary) => void, fail: (error: Error) => void) {
  const library = libraryRef(id);
  let meta: LibraryDocument | undefined;
  let collections: Collection[] | undefined;
  let rawEntries: [string, DocumentData][] | undefined;
  let rawProfiles: [string, ProfileDocument][] | undefined;
  const metadata = new Map<string, { hasPendingWrites: boolean; fromCache: boolean }>();
  const media = new Map<string, Promise<string | null>>();
  const mediaUrls = new Map<string, string>();
  let generation = 0;
  let disposed = false;

  function imageUrl(path?: string | null) {
    const storage = firebase().storage;
    if (!path || (!storage && !useSupabase)) return Promise.resolve(null);
    const cached = media.get(path);
    if (cached) return cached;
    const file = useSupabase ? mediaRequest(path, "GET").then(r => r.blob()) : getBlob(ref(storage!, path), 1024 * 1024);
    const loading = file.then((blob) => {
      if (disposed) return null;
      const url = URL.createObjectURL(blob);
      mediaUrls.set(path, url);
      return url;
    }).catch(() => { media.delete(path); return null; });
    media.set(path, loading);
    return loading;
  }

  function publish() {
    if (!meta || !collections || !rawEntries || !rawProfiles || disposed) return;
    const current = ++generation;
    const { ownerUid, partnerUid, mode, tonightId } = meta;
    const active: Role = ownerUid === uid ? "me" : "partner";
    const names = { me: "Первый профиль", partner: "Второй профиль" };
    const profiles: NonNullable<Persisted["profiles"]> = {};
    const tasks = rawProfiles.map(async ([profileUid, data]) => {
      const role = profileUid === ownerUid ? "me" : profileUid === partnerUid ? "partner" : null;
      if (!role) return;
      const { name, username } = parseLabel(data.name);
      names[role] = name;
      profiles[role] = {
        username, status: data.status, favoriteIds: data.favoriteIds,
        avatar: mediaUrls.get(data.avatar ?? "") ?? null,
        banner: mediaUrls.get(data.banner ?? "") ?? null,
      };
      const [avatar, banner] = await Promise.all([imageUrl(data.avatar), imageUrl(data.banner)]);
      profiles[role] = { username, status: data.status, favoriteIds: data.favoriteIds, avatar, banner };
    });
    const entries = Object.fromEntries(rawEntries.map(([entryId, data]) => {
      const scores: Entry["scores"] = {};
      if (typeof data.scores?.[ownerUid] === "number") scores.me = data.scores[ownerUid];
      if (partnerUid && typeof data.scores?.[partnerUid] === "number") scores.partner = data.scores[partnerUid];
      return [entryId, {
        status: data.status ?? null, favorite: data.favorite ?? false, addedAt: data.addedAt ?? 0,
        watchedAt: data.watchedAt ?? undefined, previousWatchStatus: data.previousWatchStatus,
        comment: data.comment, scores,
      } satisfies Entry];
    }));
    const snapshots = [...metadata.values()];
    const result = {
      id, mode, active, names, profiles: { ...profiles }, tonightId, entries, collections,
      hasPartner: Boolean(partnerUid), canInvite: active === "me" && !partnerUid,
      pending: snapshots.some((value) => value.hasPendingWrites),
      cached: snapshots.some((value) => value.fromCache),
    };
    receive(result);
    void Promise.all(tasks).then(() => {
      if (!disposed && generation === current) receive({ ...result, profiles });
    });
  }

  const options = { includeMetadataChanges: true };
  const cleanups = [
    onSnapshot(library, options, (snap) => {
      if (!snap.exists()) return;
      meta = snap.data() as LibraryDocument;
      metadata.set("library", snap.metadata);
      publish();
    }, fail),
    onSnapshot(collection(library, "entries"), options, (snap) => {
      rawEntries = snap.docs.map((entry) => [entry.id, entry.data()]);
      metadata.set("entries", snap.metadata);
      publish();
    }, fail),
    onSnapshot(collection(library, "profiles"), options, (snap) => {
      rawProfiles = snap.docs.map((profile) => [profile.id, profile.data() as ProfileDocument]);
      metadata.set("profiles", snap.metadata);
      publish();
    }, fail),
    onSnapshot(collection(library, "collections"), options, (snap) => {
      collections = snap.docs.map((item) => {
        const { title, description, movieIds, createdAt } = item.data();
        return { id: item.id, title, description, movieIds, createdAt: createdAt ?? 0 };
      }).sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id))
        .map(({ createdAt: _createdAt, ...item }) => item);
      metadata.set("collections", snap.metadata);
      publish();
    }, fail),
  ];
  return () => {
    disposed = true;
    cleanups.forEach((close) => close());
    mediaUrls.forEach((url) => URL.revokeObjectURL(url));
  };
}

export async function writeProfile(id: string, uid: string, name: string, profile: LocalProfile) {
  const storage = firebase().storage;
  const patch: ProfileDocument = { name: profileLabel(name, firebase().auth.currentUser?.email), status: profile.status, favoriteIds: profile.favoriteIds };
  const target = doc(libraryRef(id), "profiles", uid);
  const kinds = ["avatar", "banner"] as const;
  const changed = kinds.filter(kind => profile[kind] === "" || profile[kind]?.startsWith("data:"));
  const previous = useSupabase && changed.length ? (await getDocFromServer(target)).data() : null;
  const uploaded: string[] = [];
  const remove = (path: string) => mediaRequest(path, "DELETE").catch(() => undefined);
  try {
    for (const kind of changed) {
      const image = profile[kind];
      if (!image) { patch[kind] = null; continue; }
      const path = ["profiles", id, uid, kind, randomId()].join("/");
      if (useSupabase) {
        const bytes = Uint8Array.from(atob(image.split(",")[1]), c => c.charCodeAt(0));
        await mediaRequest(path, "POST", new Blob([bytes], { type: "image/webp" }));
        uploaded.push(path);
      } else {
        if (!storage) throw new Error("Хранилище изображений не подключено.");
        await uploadString(ref(storage, path), image, "data_url");
      }
      patch[kind] = path;
    }
    await setDoc(target, patch, { merge: true });
  } catch (error) {
    await Promise.all(uploaded.map(remove));
    throw error;
  }
  if (previous) await Promise.all(changed.map(kind => previous[kind] && remove(previous[kind])));
}

export function patchEntry(id: string, movieId: string, patch: DocumentData) {
  return setDoc(doc(libraryRef(id), "entries", movieId), patch, { merge: true });
}

export function writeTonight(id: string, tonightId: string | null) {
  return setDoc(libraryRef(id), { tonightId }, { merge: true });
}

export async function removeEntry(id: string, movieId: string, data: CloudLibrary, removeFromCollections: boolean) {
  const library = libraryRef(id);
  const batch = writeBatch(firebase().db);
  batch.delete(doc(library, "entries", movieId));
  if (data.tonightId === movieId) batch.update(library, { tonightId: null });
  if (removeFromCollections) {
    for (const item of data.collections) {
      if (item.movieIds.includes(movieId)) {
        batch.update(doc(library, "collections", item.id), { movieIds: arrayRemove(movieId) });
      }
    }
  }
  await batch.commit();
}

export function changeCollection(id: string, itemId: string, change: Collection | { movieId: string; add: boolean } | null) {
  const target = doc(libraryRef(id), "collections", itemId);
  if (!change) {
    const batch = writeBatch(firebase().db);
    batch.delete(target);
    return batch.commit();
  }
  if ("movieId" in change) {
    return setDoc(target, {
      movieIds: change.add ? arrayUnion(change.movieId) : arrayRemove(change.movieId),
    }, { merge: true });
  }
  return setDoc(target, { title: change.title, description: change.description, movieIds: change.movieIds, createdAt: Date.now() });
}

export async function importLocalLibrary(id: string, uid: string, data: Persisted, role: Role) {
  const library = libraryRef(id);
  const { db } = firebase();
  const work = [
    ...Object.entries(data.entries).map(([movieId, entry]) => ({
      target: doc(library, "entries", movieId),
      data: {
        status: entry.status, favorite: entry.favorite, addedAt: entry.addedAt, addedBy: uid,
        ...(entry.watchedAt != null && { watchedAt: entry.watchedAt }),
        ...(entry.previousWatchStatus != null && { previousWatchStatus: entry.previousWatchStatus }),
        ...(entry.comment != null && { comment: entry.comment }),
        ...(entry.scores[role] != null && { scores: { [uid]: entry.scores[role] } }),
      },
      score: entry.scores[role],
    })),
    ...data.collections.map(({ id: collectionId, ...item }, index) => ({
      target: doc(library, "collections", collectionId),
      data: { ...item, createdAt: data.collections.length - index },
      score: undefined,
    })),
  ];
  if (!work.length && !data.tonightId) throw new Error("В локальной копии нет фильмов или коллекций.");
  for (let offset = 0; offset < work.length; offset += 100) {
    const group = work.slice(offset, offset + 100);
    await runTransaction(db, async (tx) => {
      const saved = await Promise.all(group.map((item) => tx.get(item.target)));
      group.forEach((item, index) => {
        if (!saved[index].exists()) tx.set(item.target, item.data);
        else if (item.score != null && !(uid in (saved[index].data()?.scores ?? {}))) {
          tx.set(item.target, { scores: { [uid]: item.score } }, { merge: true });
        }
      });
    });
  }
  if (data.tonightId) {
    await runTransaction(db, async (tx) => {
      if (!(await tx.get(library)).data()?.tonightId) tx.update(library, { tonightId: data.tonightId });
    });
  }
}
