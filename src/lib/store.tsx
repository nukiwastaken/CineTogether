"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { migrateTitleId } from "./title-id";
import { isPersistedLibrary, loadLibrary, newDesktopLibrary, saveLibrary } from "./../desktop/persistence";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { changeCollection, importLocalLibrary, patchEntry, randomId, removeEntry, writeProfile, writeTonight, type CloudLibrary } from "./cloud-library";
import { firebaseEnabled, firebaseError } from "./firebase";
import { useCloudSession, type CloudSession } from "./use-cloud-session";
import type { Collection, Entry, LocalProfile, ModalState, Persisted, Role, ThemeName, Toast, WatchStatus } from "./types";

const STORAGE_KEY = "cinetogether.v1";
const THEME_KEY = "cinetogether.theme";

type State = Persisted & {
  ready: boolean;
  modal: ModalState;
  toasts: Toast[];
};

type Action =
  | { type: "hydrate"; data: Persisted }
  | { type: "login"; names?: Persisted["names"]; active?: Role }
  | { type: "logout" }
  | { type: "active"; role: Role }
  | { type: "theme"; theme: ThemeName }
  | { type: "reseed" }
  | { type: "wishlist"; movieId: string }
  | { type: "unwishlist"; movieId: string }
  | { type: "watched"; movieId: string }
  | { type: "unwatch"; movieId: string }
  | { type: "profile"; role: Role; name: string; profile: LocalProfile }
  | { type: "status"; movieId: string; status: WatchStatus }
  | { type: "favorite"; movieId: string; value?: boolean }
  | { type: "score"; movieId: string; role: Role; score?: number }
  | { type: "comment"; movieId: string; comment: string }
  | { type: "watched-at"; movieId: string; watchedAt: number }
  | { type: "remove"; movieId: string }
  | { type: "tonight"; movieId: string | null }
  | { type: "collection-create"; collection: Collection }
  | { type: "collection-delete"; id: string }
  | { type: "collection-toggle"; collectionId: string; movieId: string }
  | { type: "modal"; modal: ModalState }
  | { type: "toast"; toast: Toast }
  | { type: "dismiss"; id: string };

const blankEntry = (): Entry => ({
  status: "want",
  favorite: false,
  addedAt: Date.now(),
  scores: {},
});

function freshSeed(): Persisted {
  const day = 86_400_000;
  const ago = (days: number) => Date.now() - days * day;
  const entry = (partial: Partial<Entry> & Pick<Entry, "status" | "addedAt">): Entry => ({
    favorite: false,
    scores: {},
    ...partial,
  });

  return {
    v: 1,
    authed: true,
    names: { me: "Никита", partner: "Полина" },
    active: "me",
    theme: "dark",
    tonightId: null,
    entries: {
      "m-157336": entry({
        status: "watched",
        favorite: true,
        addedAt: ago(80),
        watchedAt: ago(3),
        scores: { me: 9, partner: 10 },
        comment: "Почти не разговаривали до титров. Саундтрек до сих пор включаем на кухне.",
      }),
      "m-27205": entry({
        status: "watched",
        addedAt: ago(60),
        watchedAt: ago(21),
        scores: { me: 9, partner: 8 },
        comment: "Полина уверена, что волчок упал. Никита — что нет.",
      }),
      "m-313369": entry({
        status: "watched",
        favorite: true,
        addedAt: ago(50),
        watchedAt: ago(6),
        scores: { me: 8, partner: 10 },
        comment: "Концовку пересматриваем отдельно. Чай стынет.",
      }),
      "m-244786": entry({
        status: "watched",
        addedAt: ago(40),
        watchedAt: ago(12),
        scores: { me: 9, partner: 7 },
        comment: "Сильно. После него выбрали что-то тихое.",
      }),
      "m-496243": entry({
        status: "watched",
        favorite: true,
        addedAt: ago(34),
        watchedAt: ago(9),
        scores: { me: 10, partner: 9 },
        comment: "Обсуждали ещё час. Кажется, это наш общий максимум.",
      }),
      "m-129": entry({
        status: "watched",
        favorite: true,
        addedAt: ago(28),
        watchedAt: ago(2),
        scores: { me: 9, partner: 10 },
        comment: "Уютнее, чем помнилось. Оставили свет только от экрана.",
      }),
      "m-120467": entry({
        status: "watched",
        addedAt: ago(24),
        watchedAt: ago(15),
        scores: { me: 8, partner: 8 },
      }),
      "t-87739": entry({
        status: "watched",
        addedAt: ago(18),
        watchedAt: ago(4),
        scores: { me: 8, partner: 9 },
        comment: "Серия за серией, пока не кончился чай.",
      }),
      "m-354912": entry({
        status: "watched",
        addedAt: ago(16),
        watchedAt: ago(30),
        scores: { me: 8, partner: 9 },
      }),
      "m-693134": entry({ status: "want", addedAt: ago(2) }),
      "m-840430": entry({ status: "want", addedAt: ago(5) }),
      "m-792307": entry({ status: "want", addedAt: ago(9) }),
      "m-531428": entry({ status: "want", addedAt: ago(140) }),
      "m-872585": entry({ status: "want", addedAt: ago(96) }),
      "m-152601": entry({ status: "want", addedAt: ago(70) }),
      "t-60059": entry({ status: "want", addedAt: ago(120) }),
      "t-70523": entry({ status: "want", addedAt: ago(45) }),
      "m-329865": entry({ status: "later", addedAt: ago(22) }),
      "t-100088": entry({ status: "later", addedAt: ago(19) }),
    },
    collections: [
      {
        id: "quiet",
        title: "Тихий вечер",
        description: "Когда не хочется взрывов, только разговор и плед.",
        movieIds: ["m-313369", "m-531428", "m-840430", "m-152601", "m-194", "m-354912"],
      },
      {
        id: "space",
        title: "Космос и время",
        description: "Большие фильмы, которые лучше начинать заранее.",
        movieIds: ["m-157336", "m-27205", "m-693134", "m-329865", "m-872585"],
      },
      {
        id: "serials",
        title: "Один сезон и спать",
        description: "Сериалы, которые можно растянуть на несколько ночей.",
        movieIds: ["t-87739", "t-87108", "t-70523", "t-100088", "t-60059"],
      },
      {
        id: "bright",
        title: "Чтобы стало легче",
        description: "Цвет, музыка и немного воздуха после тяжёлой недели.",
        movieIds: ["m-120467", "m-129", "m-354912", "m-194", "m-545611"],
      },
    ],
  };
}

function renameDemoNames(text: string): string {
  return text.replaceAll("Алекс", "Никита").replaceAll("Мира", "Полина");
}

function migratePersisted(data: Persisted, renameExamples = true): Persisted {
  const entries: Persisted["entries"] = Object.create(null);
  for (const [id, entry] of Object.entries(data.entries)) {
    const migrated = { ...entry };
    if (renameExamples && migrated.comment) migrated.comment = renameDemoNames(migrated.comment);
    entries[migrateTitleId(id)] = migrated;
  }
  return {
    ...data,
    names: renameExamples ? {
      me: renameDemoNames(data.names.me),
      partner: renameDemoNames(data.names.partner),
    } : data.names,
    tonightId: data.tonightId ? migrateTitleId(data.tonightId) : null,
    entries,
    collections: data.collections.map((collection) => ({
      ...collection,
      movieIds: collection.movieIds.map(migrateTitleId),
    })),
  };
}

function loadLegacy(renameExamples = true): Persisted | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Persisted;
    if (data.v !== 1 || !data.entries || !data.names || !data.collections) return null;
    return migratePersisted(data, renameExamples);
  } catch {
    return null;
  }
}

async function exportableLibrary(data: Persisted): Promise<Persisted> {
  const profiles = { ...data.profiles };
  await Promise.all((["me", "partner"] as const).map(async (role) => {
    const profile = profiles[role];
    if (!profile) return;
    const encode = async (url: string | null) => {
      if (!url?.startsWith("blob:")) return url;
      const blob = await (await fetch(url)).blob();
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    };
    const [avatar, banner] = await Promise.all([encode(profile.avatar), encode(profile.banner)]);
    profiles[role] = { ...profile, avatar, banner };
  }));
  return { ...data, profiles };
}

function withEntry(state: State, movieId: string, recipe: (entry: Entry) => Entry): State {
  const current = state.entries[movieId] ?? blankEntry();
  return { ...state, entries: { ...state.entries, [movieId]: recipe(current) } };
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "hydrate":
      return { ...action.data, ready: true, modal: null, toasts: [] };
    case "login":
      return {
        ...state,
        authed: true,
        names: action.names ?? state.names,
        active: action.active ?? state.active,
      };
    case "profile":
      return { ...state, names: { ...state.names, [action.role]: action.name }, profiles: { ...state.profiles, [action.role]: action.profile } };
    case "logout":
      return { ...state, authed: false, modal: null };
    case "active":
      return { ...state, active: action.role };
    case "theme":
      return { ...state, theme: action.theme };
    case "reseed": {
      const seed = freshSeed();
      return { ...seed, ready: true, authed: state.authed, theme: state.theme, modal: null, toasts: state.toasts };
    }
    case "wishlist":
      return withEntry(state, action.movieId, (entry) => ({
        ...entry,
        status: "want",
        addedAt: state.entries[action.movieId]?.addedAt ?? Date.now(),
      }));
    case "unwishlist": {
      const entries = { ...state.entries };
      delete entries[action.movieId];
      return {
        ...state,
        entries,
        tonightId: state.tonightId === action.movieId ? null : state.tonightId,
      };
    }
    case "watched":
      return withEntry(state, action.movieId, (entry) => ({
        ...entry,
        status: "watched",
        previousWatchStatus: state.entries[action.movieId]?.status === "watched" ? entry.previousWatchStatus : (entry.status === "later" || (state.entries[action.movieId] && entry.status === "want") ? entry.status : null),
        watchedAt: entry.watchedAt ?? Date.now(),
      }));
    case "unwatch":
      return withEntry(state, action.movieId, (entry) => ({ ...entry, status: entry.previousWatchStatus ?? null, watchedAt: undefined, previousWatchStatus: undefined }));
    case "status":
      return withEntry(state, action.movieId, (entry) => ({
        ...entry,
        status: action.status,
        watchedAt: action.status === "watched" ? entry.watchedAt ?? Date.now() : undefined,
        addedAt: entry.addedAt ?? Date.now(),
      }));
    case "favorite":
      return withEntry(state, action.movieId, (entry) => ({
        ...entry,
        favorite: action.value ?? !entry.favorite,
      }));
    case "score":
      return withEntry(state, action.movieId, (entry) => {
        const scores = { ...entry.scores };
        if (action.score == null) delete scores[action.role];
        else scores[action.role] = action.score;
        return { ...entry, scores };
      });
    case "comment":
      return withEntry(state, action.movieId, (entry) => ({ ...entry, comment: action.comment }));
    case "watched-at":
      return withEntry(state, action.movieId, (entry) => ({
        ...entry,
        status: "watched",
        watchedAt: action.watchedAt,
      }));
    case "remove": {
      const entries = { ...state.entries };
      delete entries[action.movieId];
      return {
        ...state,
        entries,
        tonightId: state.tonightId === action.movieId ? null : state.tonightId,
        collections: state.collections.map((collection) => ({
          ...collection,
          movieIds: collection.movieIds.filter((id) => id !== action.movieId),
        })),
      };
    }
    case "tonight":
      return { ...state, tonightId: action.movieId };
    case "collection-create":
      return { ...state, collections: [action.collection, ...state.collections] };
    case "collection-delete":
      return { ...state, collections: state.collections.filter((collection) => collection.id !== action.id) };
    case "collection-toggle":
      return {
        ...state,
        collections: state.collections.map((collection) => {
          if (collection.id !== action.collectionId) return collection;
          const has = collection.movieIds.includes(action.movieId);
          return {
            ...collection,
            movieIds: has
              ? collection.movieIds.filter((id) => id !== action.movieId)
              : [...collection.movieIds, action.movieId],
          };
        }),
      };
    case "modal":
      return { ...state, modal: action.modal };
    case "toast":
      return { ...state, toasts: [...state.toasts, action.toast] };
    case "dismiss":
      return { ...state, toasts: state.toasts.filter((toast) => toast.id !== action.id) };
    default:
      return state;
  }
}

function writeCloudAction(library: CloudLibrary, uid: string, state: State, action: Action) {
  const { id } = library;
  switch (action.type) {
    case "wishlist":
    case "watched":
    case "unwatch":
    case "status":
    case "favorite":
    case "comment":
    case "watched-at": {
      const current = state.entries[action.movieId];
      const next = reducer(state, action).entries[action.movieId];
      const initial = current ? {} : { addedAt: next.addedAt };
      const patch: Record<string, unknown> = { ...initial };
      switch (action.type) {
        case "wishlist": patch.status = next.status; break;
        case "favorite": patch.favorite = next.favorite; break;
        case "comment": patch.comment = next.comment; break;
        default:
          patch.status = next.status;
          patch.watchedAt = next.watchedAt ?? null;
          if (action.type === "watched" || action.type === "unwatch") {
            patch.previousWatchStatus = next.previousWatchStatus ?? null;
          }
      }
      return patchEntry(id, action.movieId, patch);
    }
    case "score": {
      if (action.role !== library.active) return;
      const initial = state.entries[action.movieId] ? {} : { addedAt: Date.now() };
      return patchEntry(id, action.movieId, { ...initial, scores: { [uid]: action.score ?? null } });
    }
    case "unwishlist":
    case "remove": return removeEntry(id, action.movieId, library, action.type === "remove");
    case "tonight": return writeTonight(id, action.movieId);
    case "collection-create": return changeCollection(id, action.collection.id, action.collection);
    case "collection-delete": return changeCollection(id, action.id, null);
    case "collection-toggle": {
      const item = library.collections.find((collection) => collection.id === action.collectionId);
      if (item) return changeCollection(id, item.id, { movieId: action.movieId, add: !item.movieIds.includes(action.movieId) });
      return;
    }
  }
}

const initialState: State = {
  ...freshSeed(),
  authed: false,
  ready: false,
  modal: null,
  toasts: [],
};

type Library = State & {
  other: Role;
  cloud: CloudSession | null;
  hasPartner: boolean;
  importLegacy: (role: Role, data?: unknown) => Promise<void>;
  login: (names?: Persisted["names"], active?: Role) => void;
  logout: () => Promise<void>;
  setActive: (role: Role) => void;
  toggleTheme: () => void;
  reseed: () => void;
  addToWishlist: (movieId: string) => void;
  markWatched: (movieId: string) => void;
  toggleWatched: (movieId: string) => void;
  saveProfile: (role: Role, name: string, profile: LocalProfile) => Promise<void>;
  setStatus: (movieId: string, status: WatchStatus) => void;
  toggleFavorite: (movieId: string) => void;
  setScore: (movieId: string, role: Role, score?: number) => void;
  setComment: (movieId: string, comment: string) => void;
  setWatchedAt: (movieId: string, watchedAt: number) => void;
  removeMovie: (movieId: string) => void;
  setTonight: (movieId: string | null) => void;
  createCollection: (title: string, description: string, movieIds: string[]) => void;
  deleteCollection: (id: string) => void;
  toggleInCollection: (collectionId: string, movieId: string) => void;
  openModal: (modal: Exclude<ModalState, null>) => void;
  closeModal: () => void;
  toast: (text: string) => void;
};

const LibraryContext = createContext<Library | null>(null);

function TitleSync() {
  const path = usePathname();
  useLayoutEffect(() => {
    if (path.startsWith("/movie/") || /^\/collections\/.+/.test(path)) return;
    const titles: Record<string, string> = {
      "/": "CineTogether",
      "/search": "Поиск фильмов · CineTogether",
      "/wishlist": "Вишлист · CineTogether",
      "/watched": "Просмотренные · CineTogether",
      "/collections": "Коллекции · CineTogether",
      "/profile": "Профиль · CineTogether",
      "/profile/partner": "Второй профиль · CineTogether",
      "/settings": "Настройки · CineTogether",
      "/login": "Вход · CineTogether",
      "/register": "Регистрация · CineTogether",
      "/forgot": "Новый пароль · CineTogether",
    };
    document.title = titles[path] ?? "CineTogether";
  }, [path]);
  return null;
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [localState, dispatch] = useReducer(reducer, initialState);
  const session = useCloudSession();
  const state: State = !firebaseEnabled ? localState : {
    ...localState, ...session.library,
    entries: session.library?.entries ?? {},
    collections: session.library?.collections ?? [],
    tonightId: session.library?.tonightId ?? null,
    ready: session.ready,
    authed: Boolean(session.entered && session.library),
  };
  const [desktopStorageOk, setDesktopStorageOk] = useState(!isTauri());
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (firebaseEnabled) {
      void loadLibrary(loadLegacy).then((data) => {
        const savedTheme = localStorage.getItem(THEME_KEY);
        dispatch({ type: "theme", theme: savedTheme === "light" || savedTheme === "dark" ? savedTheme : data.theme });
      }).catch(() => undefined);
      return;
    }
    if (!isTauri()) {
      dispatch({ type: "hydrate", data: loadLegacy() ?? freshSeed() });
      return;
    }
    void loadLibrary(loadLegacy).then((data) => {
      setDesktopStorageOk(true);
      dispatch({ type: "hydrate", data });
    }).catch(() => {
      setDesktopStorageOk(false);
      dispatch({ type: "hydrate", data: newDesktopLibrary() });
      dispatch({ type: "toast", toast: { id: "storage-load-error", text: "Библиотека не прочитана: проверьте файл в папке данных приложения, данные не перезаписаны." } });
    });
  }, []);

  useEffect(() => {
    if (!state.ready) return;
    document.documentElement.setAttribute("data-theme", state.theme);
    if (firebaseEnabled) return;
    const { ready: _ready, modal: _modal, toasts: _toasts, ...persisted } = state;
    if (desktopStorageOk) void saveLibrary(persisted).catch(() => {
      setDesktopStorageOk(false);
      dispatch({ type: "toast", toast: { id: "storage-save-error", text: "Не удалось сохранить библиотеку. Проверьте доступ к папке данных приложения." } });
    });
    if (!isTauri()) localStorage.setItem(THEME_KEY, state.theme);
  }, [state, desktopStorageOk]);

  useEffect(() => {
    if (state.ready && isTauri()) void getCurrentWindow().setTheme(state.theme).catch(() => undefined);
  }, [state.ready, state.theme]);

  useEffect(() => {
    if (!isTauri()) return;
    const onImport = (event: Event) => {
      const { data, merge } = (event as CustomEvent<{data: Persisted; merge: boolean}>).detail;
      if (firebaseEnabled) {
        void apiRef.current?.importLegacy(data.active, data).catch((error: unknown) => apiRef.current?.toast(firebaseError(error)));
        return;
      }
      if (isPersistedLibrary(data)) {
        setDesktopStorageOk(true);
        const imported = migratePersisted(data);
        if (!merge) { dispatch({ type: "hydrate", data: imported }); return; }
        const { ready: _ready, modal: _modal, toasts: _toasts, ...current } = stateRef.current;
        const existing = new Set(current.collections.map(c => c.id));
        dispatch({ type: "hydrate", data: { ...current, entries: { ...imported.entries, ...current.entries }, collections: [...current.collections, ...imported.collections.filter(c => !existing.has(c.id))], tonightId: current.tonightId ?? imported.tonightId } });
      }
    };
    const onExport = () => {
      const current = stateRef.current;
      const { names, profiles, active, theme, tonightId, entries, collections } = current;
      const data: Persisted = { v: 1, authed: true, names, profiles, active, theme, tonightId, entries, collections };
      if (firebaseEnabled && !current.authed) return;
      void exportableLibrary(data).then((snapshot) => invoke<boolean>("library_export", { data: snapshot })).then((saved) => {
        if (saved) apiRef.current?.toast("Библиотеку экспортировали");
      }).catch(() => apiRef.current?.toast("Не удалось экспортировать библиотеку"));
    };
    window.addEventListener("cinetogether:import-library", onImport);
    window.addEventListener("cinetogether:export-library", onExport);
    return () => {
      window.removeEventListener("cinetogether:import-library", onImport);
      window.removeEventListener("cinetogether:export-library", onExport);
    };
  }, []);

  const api = useMemo<Library>(() => {
    const toast = (text: string) => {
      const id = Math.random().toString(36).slice(2);
      dispatch({ type: "toast", toast: { id, text } });
      window.setTimeout(() => dispatch({ type: "dismiss", id }), 2800);
    };

    const cloud = firebaseEnabled ? session : null;
    const apply = (action: Action) => {
      if (!firebaseEnabled) {
        dispatch(action);
        return;
      }
      const { library, user } = session;
      if (!library || !user || !session.entered) return;
      void Promise.resolve(writeCloudAction(library, user.uid, stateRef.current, action)).catch((error: unknown) => toast(firebaseError(error)));
    };

    return {
      ...state,
      cloud,
      hasPartner: cloud ? Boolean(cloud.library?.hasPartner) : true,
      importLegacy: async (role, data) => {
        if (!session.library || !session.user || !session.entered) throw new Error("Сначала откройте облачную библиотеку.");
        const legacy = data === undefined ? await loadLibrary(() => loadLegacy(false)) : data;
        if (!isPersistedLibrary(legacy)) throw new Error("Формат локальной библиотеки не распознан.");
        await importLocalLibrary(session.library.id, session.user.uid, migratePersisted(legacy, false), role);
        toast("Локальная библиотека перенесена");
      },
      other: state.active === "me" ? "partner" : "me",
      login: (names, active) => dispatch({ type: "login", names, active }),
      logout: async () => {
        if (cloud) await cloud.logout();
        dispatch({ type: "logout" });
      },
      setActive: (role) => { if (!cloud) dispatch({ type: "active", role }); },
      toggleTheme: () => {
        const theme = state.theme === "dark" ? "light" : "dark";
        localStorage.setItem(THEME_KEY, theme);
        dispatch({ type: "theme", theme });
      },
      reseed: () => {
        if (cloud) return;
        dispatch({ type: "reseed" });
        toast("Вернули примеры в гостиную");
      },
      addToWishlist: (movieId) => {
        const entry = stateRef.current.entries[movieId];
        if (entry?.status === "watched") {
          toast("Фильм уже в просмотренных");
          return;
        }
        if (entry?.status === "want" || entry?.status === "later") {
          apply({ type: "unwishlist", movieId });
          toast("Убрали из вишлиста");
          return;
        }
        apply({ type: "wishlist", movieId });
        toast("Добавили в вишлист");
      },
      saveProfile: async (role, name, profile) => {
        if (!cloud) dispatch({ type: "profile", role, name, profile });
        else if (cloud.library && cloud.user && role === cloud.library.active) {
          await writeProfile(cloud.library.id, cloud.user.uid, name, profile);
        }
      },
      toggleWatched: (movieId) => {
        const watched = stateRef.current.entries[movieId]?.status === "watched";
        apply({ type: watched ? "unwatch" : "watched", movieId });
        toast(watched ? "Сняли отметку о просмотре" : "Отметили как просмотренное");
      },
      markWatched: (movieId) => {
        if (stateRef.current.entries[movieId]?.status === "watched") {
          toast("Уже в просмотренных");
          return;
        }
        apply({ type: "watched", movieId });
        toast("Отметили как просмотренное");
      },
      setStatus: (movieId, status) => {
        apply({ type: "status", movieId, status });
        const labels: Record<WatchStatus, string> = {
          want: "Хочу посмотреть",
          watched: "Просмотрен",
          later: "Отложен",
        };
        toast(`Статус: ${labels[status]}`);
      },
      toggleFavorite: (movieId) => {
        const next = !stateRef.current.entries[movieId]?.favorite;
        apply({ type: "favorite", movieId, value: next });
        toast(next ? "В любимых" : "Убрали из любимых");
      },
      setScore: (movieId, role, score) => apply({ type: "score", movieId, role, score }),
      setComment: (movieId, comment) => apply({ type: "comment", movieId, comment }),
      setWatchedAt: (movieId, watchedAt) => apply({ type: "watched-at", movieId, watchedAt }),
      removeMovie: (movieId) => {
        apply({ type: "remove", movieId });
        toast("Убрали из библиотеки");
      },
      setTonight: (movieId) => apply({ type: "tonight", movieId }),
      createCollection: (title, description, movieIds) => {
        apply({
          type: "collection-create",
          collection: { id: `col-${randomId()}`, title, description, movieIds },
        });
        toast("Коллекция создана");
      },
      deleteCollection: (id) => {
        apply({ type: "collection-delete", id });
        toast("Коллекция удалена");
      },
      toggleInCollection: (collectionId, movieId) => apply({ type: "collection-toggle", collectionId, movieId }),
      openModal: (modal) => dispatch({ type: "modal", modal }),
      closeModal: () => dispatch({ type: "modal", modal: null }),
      toast,
    };
  }, [state, session]);

  const apiRef = useRef(api);
  apiRef.current = api;

  return (
    <LibraryContext.Provider value={api}>
      <TitleSync />
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const value = useContext(LibraryContext);
  if (!value) throw new Error("Библиотека недоступна");
  return value;
}
