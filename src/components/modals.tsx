"use client";

import { catalogFetch } from "@/lib/api";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";
import { isTauri } from "@tauri-apps/api/core";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { acceptInvitation, createInvitation } from "@/lib/cloud-library";
import { cloudError } from "@/lib/pocketbase";
import { INVITE_CODE } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { tmdbErrorText, useMovie, useRememberMovies, useResolvedMovies, type TmdbErrorCode } from "@/lib/movies";
import { useLibrary } from "@/lib/store";
import type { Movie, WatchStatus } from "@/lib/types";
import { Poster } from "./poster";
import { CoupleScores } from "./scores";
import { Button, buttonClass, Field } from "./ui";

function Frame({
  title,
  text,
  wide,
  children,
}: {
  title: string;
  text?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const { closeModal } = useLibrary();
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={closeModal}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
        className={cn("modal-pop max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-line bg-elev p-5 shadow-2xl sm:rounded-3xl sm:p-6", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-3xl leading-none">{title}</h2>
            {text ? <p className="mt-2 text-sm text-muted">{text}</p> : null}
          </div>
          <button type="button" onClick={closeModal} aria-label="Закрыть" className="grid size-9 place-items-center rounded-full bg-card-2">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function usePool() {
  const { entries } = useLibrary();
  const remember = useRememberMovies();
  const wantIds = Object.entries(entries).filter(([, entry]) => entry.status === "want").map(([id]) => id);
  const pendingIds = Object.entries(entries).filter(([, entry]) => entry.status !== "watched").map(([id]) => id);
  const want = useResolvedMovies(wantIds);
  const pending = useResolvedMovies(pendingIds);
  const [popular, setPopular] = useState<Movie[]>([]);
  const [popularError, setPopularError] = useState<TmdbErrorCode>("");
  const libraryEmpty = wantIds.length === 0 && pendingIds.length === 0;

  useEffect(() => {
    if (!libraryEmpty) return;
    let ignore = false;
    catalogFetch("/api/tmdb/search?kind=movie")
      .then((response) => response.json())
      .then((data: { movies?: Movie[]; error?: TmdbErrorCode }) => {
        if (ignore) return;
        if (data.error) {
          setPopularError(data.error);
          return;
        }
        remember(data.movies ?? [], false);
        setPopular(data.movies ?? []);
      })
      .catch(() => {
        if (!ignore) setPopularError("upstream");
      });
    return () => {
      ignore = true;
    };
  }, [libraryEmpty, remember]);

  if (want.movies.length) return { movies: want.movies, note: "Берём из вишлиста — так меньше споров.", waiting: false, keyError: "" as TmdbErrorCode };
  if (wantIds.length && want.waiting) return { movies: [], note: "", waiting: true, keyError: want.keyError };
  if (pending.movies.length) return { movies: pending.movies, note: "В активном вишлисте пусто, смотрим отложенное.", waiting: false, keyError: "" as TmdbErrorCode };
  if (pendingIds.length && pending.waiting) return { movies: [], note: "", waiting: true, keyError: pending.keyError };
  return {
    movies: popular,
    note: "Вишлист пуст. Берём из популярного на TMDB.",
    waiting: popular.length === 0 && !popularError,
    keyError: popularError,
  };
}

function Picker({ mode }: { mode: "random" | "together" }) {
  const pool = usePool();
  const { closeModal, setTonight, toast } = useLibrary();
  const router = useRouter();
  const [id, setId] = useState(pool.movies[0]?.id ?? "");
  const [spin, setSpin] = useState(false);
  const movie = pool.movies.find((item) => item.id === id) ?? pool.movies[0];

  function shuffle() {
    if (!pool.movies.length) return;
    setSpin(true);
    window.setTimeout(() => {
      setId((current) => {
        if (pool.movies.length === 1) return pool.movies[0].id;
        let next = current;
        let guard = 0;
        while (next === current && guard < 6) {
          next = pool.movies[Math.floor(Math.random() * pool.movies.length)].id;
          guard += 1;
        }
        return next;
      });
      setSpin(false);
    }, 380);
  }

  if (!movie) {
    return (
      <Frame title={pool.waiting ? "Собираем варианты" : "Не из чего выбрать"} text={pool.keyError ? tmdbErrorText(pool.keyError) : pool.waiting ? "Смотрим, что есть в вишлисте." : "Добавьте фильмы в вишлист, и мы разыграем вечер."}>
        <Button onClick={closeModal}>Понятно</Button>
      </Frame>
    );
  }

  return (
    <Frame title={mode === "together" ? "Выбрать вместе" : "Случайный фильм"} text={pool.note}>
      <div className={cn("grid gap-4 sm:grid-cols-[150px_1fr]", spin && "opacity-60")}>
        <Poster movie={movie} alt={movie.title} className="aspect-[2/3] w-full rounded-2xl" />
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-faint">{movie.year}</p>
          <h3 className="mt-1 font-serif text-3xl leading-tight">{movie.title}</h3>
          <p className="mt-1 text-sm text-faint">{movie.original}</p>
          <p className="mt-3 text-sm text-muted">{movie.overview}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button type="button" variant="ghost" onClick={shuffle}>
          Другой
        </Button>
        {mode === "together" ? (
          <Button
            type="button"
            onClick={() => {
              setTonight(movie.id);
              toast(`Сегодня смотрим «${movie.title}»`);
              closeModal();
            }}
          >
            Берём этот
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => {
              closeModal();
              router.push(`/movie/${movie.id}`);
            }}
          >
            Открыть
          </Button>
        )}
      </div>
    </Frame>
  );
}

const statuses: Array<{ id: WatchStatus; label: string; text: string }> = [
  { id: "want", label: "Хочу посмотреть", text: "Вернуть в общий вишлист" },
  { id: "watched", label: "Просмотрен", text: "Вечер уже состоялся" },
  { id: "later", label: "Отложен", text: "Не сейчас, но не выбрасываем" },
];

function StatusModal({ movieId }: { movieId: string }) {
  const { entries, setStatus, toggleFavorite, removeMovie, closeModal } = useLibrary();
  const { movie, waiting, keyError } = useMovie(movieId);
  const entry = entries[movieId];
  if (!movie) {
    return (
      <Frame title="Статус" text={keyError ? tmdbErrorText(keyError) : waiting ? "Загружаем карточку…" : "Фильм не найден"}>
        <Button onClick={closeModal}>Закрыть</Button>
      </Frame>
    );
  }
  return (
    <Frame title="Статус" text={movie.title}>
      <div className="space-y-2">
        {statuses.map((status) => (
          <button
            key={status.id}
            type="button"
            onClick={() => {
              setStatus(movieId, status.id);
              closeModal();
            }}
            className={cn(
              "flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left",
              entry?.status === status.id ? "border-accent bg-card" : "border-line bg-card-2",
            )}
          >
            <span>
              <span className="block font-semibold">{status.label}</span>
              <span className="text-sm text-muted">{status.text}</span>
            </span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            toggleFavorite(movieId);
            closeModal();
          }}
          className="flex w-full items-center justify-between rounded-2xl border border-line bg-card-2 px-4 py-3 text-left"
        >
          <span>
            <span className="block font-semibold">Любимый</span>
            <span className="text-sm text-muted">{entry?.favorite ? "Сейчас в любимых" : "Отметить сердечком"}</span>
          </span>
        </button>
        {entry ? (
          <button
            type="button"
            onClick={() => {
              removeMovie(movieId);
              closeModal();
            }}
            className="w-full rounded-2xl px-4 py-3 text-left text-sm text-faint hover:text-love"
          >
            Убрать из библиотеки
          </button>
        ) : null}
      </div>
    </Frame>
  );
}

function RateModal({ movieId }: { movieId: string }) {
  const { closeModal } = useLibrary();
  const { movie, waiting, keyError } = useMovie(movieId);
  if (!movie) {
    return (
      <Frame title="Оценка" text={keyError ? tmdbErrorText(keyError) : waiting ? "Загружаем карточку…" : "Фильм не найден"}>
        <Button onClick={closeModal}>Закрыть</Button>
      </Frame>
    );
  }
  return (
    <Frame title="Оценка" text={`${movie.title}. Шкала от 1 до 10, каждый ставит свою.`} wide>
      <CoupleScores movieId={movieId} />
    </Frame>
  );
}

function EditWatched({ movieId }: { movieId: string }) {
  const { entries, setComment, setWatchedAt, closeModal, toast } = useLibrary();
  const { movie, waiting, keyError } = useMovie(movieId);
  const entry = entries[movieId];
  const [comment, setLocal] = useState(entry?.comment ?? "");
  const [date, setDate] = useState(() => {
    const stamp = entry?.watchedAt ?? Date.now();
    const value = new Date(stamp);
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${value.getFullYear()}-${month}-${day}`;
  });
  if (!movie) {
    return (
      <Frame title="Просмотр" text={keyError ? tmdbErrorText(keyError) : waiting ? "Загружаем карточку…" : "Фильм не найден"}>
        <Button onClick={closeModal}>Закрыть</Button>
      </Frame>
    );
  }
  return (
    <Frame title="Просмотр" text={movie.title} wide>
      <label className="mb-4 block text-sm text-muted">
        Дата просмотра
        <input
          type="date"
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            const [year, month, day] = event.target.value.split("-").map(Number);
            if (year && month && day) setWatchedAt(movieId, new Date(year, month - 1, day, 12).getTime());
          }}
          className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-bg px-4 text-ink"
        />
      </label>
      <CoupleScores movieId={movieId} />
      <label className="mt-5 block text-sm text-muted">
        Комментарий
        <textarea
          value={comment}
          onChange={(event) => setLocal(event.target.value)}
          rows={3}
          className="mt-1.5 w-full resize-none rounded-2xl border border-line bg-bg px-4 py-3 text-ink outline-none focus:border-accent"
          placeholder="Пара фраз после титров"
        />
      </label>
      <Button
        className="mt-4"
        onClick={() => {
          setComment(movieId, comment.trim());
          toast("Сохранили заметку");
          closeModal();
        }}
      >
        Сохранить
      </Button>
    </Frame>
  );
}

function AcceptInviteModal() {
  const { cloud, closeModal } = useLibrary();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const library = cloud?.library;
  const [confirmed, setConfirmed] = useState<number | null>(null);
  const hasData = Boolean(library && (library.tonightId || library.collections.length || Object.keys(library.entries).length));
  const code = input.trim().toLowerCase();
  const valid = /^[a-f0-9]{32}$/.test(code);
  const canJoin = valid && (!hasData || confirmed === library?.revision) && !cloud.error;

  return <Frame title="Принять приглашение" text="Вставьте код, который прислал партнёр. Он действует 24 часа.">
    {!library?.canInvite ? <p role="alert">Вы уже в парной библиотеке.</p> :
      <form className="space-y-4" onSubmit={async event => {
        event.preventDefault();
        if (busy || !canJoin) return;
        setBusy(true);
        setError("");
        try {
          await acceptInvitation(library, code, hasData);
        } catch (cause) {
          setError(cloudError(cause));
          setBusy(false);
        }
      }}>
        <Field label="Код приглашения" autoFocus autoComplete="off" autoCapitalize="none"
          spellCheck={false} placeholder="Вставьте код из 32 символов" value={input} disabled={busy}
          onChange={event => { setInput(event.target.value); setConfirmed(null); setError(""); }} />
        {code && !valid && <p className="text-sm text-muted">Код состоит из 32 символов — цифр и букв от A до F.</p>}
        {hasData && <div className="space-y-3 rounded-2xl bg-card p-4 text-sm">
          <p>Личная библиотека станет общей. Партнёр увидит ваши фильмы, сериалы, оценки, комментарии и подборки. Для совпадающих записей сохранятся статус и комментарий партнёра, а оценки будут у каждого свои.</p>
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1" disabled={busy} checked={confirmed === library.revision}
              onChange={event => setConfirmed(event.target.checked ? library.revision : null)} />
            Перенести мои записи в общую библиотеку
          </label>
        </div>}
        <p className="text-sm text-muted">Ваш профиль и избранное станут видны партнёру. Ваши прежние приглашения перестанут действовать.</p>
        {error && <p role="alert" className="text-sm text-love">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!canJoin || busy}>{busy ? "Подключаемся…" : "Присоединиться"}</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={closeModal}>Отмена</Button>
        </div>
      </form>}
  </Frame>;
}

function InviteModal() {
  const { toast, cloud } = useLibrary();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (cloud?.library) {
    const { id, canInvite, mode } = cloud.library;
    return (
      <Frame title="Пригласить партнёра" text={mode === "solo"
        ? "Приглашение превратит текущую библиотеку в парную. Ваши фильмы и оценки останутся в ней."
        : "Поделитесь кодом с партнёром. Его можно использовать один раз в течение 24 часов."}>
        {!canInvite ? <p className="text-sm text-muted">В библиотеке уже два участника.</p> : code ? (
          <div className="space-y-3">
            <code className="block select-all break-all rounded-2xl bg-card p-4 text-center text-sm">{code}</code>
            <Button className="w-full" onClick={async () => {
              try {
                if (isTauri()) await writeText(code);
                else await navigator.clipboard.writeText(code);
                toast("Код скопирован");
              } catch {
                setError("Скопируйте код из поля вручную.");
              }
            }}>Скопировать код</Button>
          </div>
        ) : <Button className="w-full" disabled={busy} onClick={async () => {
          setBusy(true);
          setError("");
          try {
            setCode(await createInvitation(id));
          } catch (cause) {
            setError(cloudError(cause));
          } finally {
            setBusy(false);
          }
        }}>{busy ? "Создаём…" : "Создать код"}</Button>}
        {error && <p role="alert" className="mt-3 text-sm text-love">{error}</p>}
      </Frame>
    );
  }
  return (
    <Frame title="Второй профиль" text="Этот код отмечает второй профиль на этом устройстве. Для передачи библиотеки на другое устройство используйте File → Export Library.">
      <p className="rounded-2xl bg-card px-4 py-5 text-center font-serif text-4xl tracking-[0.18em]">{INVITE_CODE}</p>
      <Button
        className="mt-4 w-full"
        onClick={async () => {
          try {
            if (isTauri()) await writeText(INVITE_CODE);
            else await navigator.clipboard.writeText(INVITE_CODE);
            toast("Код скопирован");
          } catch {
            toast(`Код: ${INVITE_CODE}`);
          }
        }}
      >
        Скопировать код
      </Button>
    </Frame>
  );
}

function TitlePicker({ selected, onToggle }: { selected: string[]; onToggle: (id: string) => void }) {
  const remember = useRememberMovies();
  const { movies: chosen } = useResolvedMovies(selected);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Movie[]>([]);
  const [error, setError] = useState<TmdbErrorCode>("");
  const searching = q.trim().length >= 2;

  useEffect(() => {
    if (!searching) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      catalogFetch(`/api/tmdb/search?q=${encodeURIComponent(q.trim())}`, { signal: controller.signal })
        .then((response) => response.json())
        .then((data: { movies?: Movie[]; error?: TmdbErrorCode }) => {
          if (data.error) {
            setError(data.error);
            setResults([]);
            return;
          }
          setError("");
          remember(data.movies ?? [], false);
          setResults(data.movies ?? []);
        })
        .catch(() => {});
    }, 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [q, searching, remember]);

  const list = searching ? results : chosen;
  return (
    <div className="mt-4">
      <input
        value={q}
        onChange={(event) => setQ(event.target.value)}
        placeholder="Найти любой фильм или сериал"
        className="h-12 w-full rounded-2xl border border-line bg-bg px-4 outline-none focus:border-accent"
      />
      {error ? <p className="mt-2 text-sm text-muted">{tmdbErrorText(error)}</p> : null}
      <div className="mt-3 max-h-64 space-y-1 overflow-y-auto pr-1">
        {list.map((movie) => {
          const on = selected.includes(movie.id);
          return (
            <label key={movie.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-card">
              <input type="checkbox" checked={on} onChange={() => onToggle(movie.id)} />
              <span className="text-sm">
                {movie.title} <span className="text-faint">{movie.year || ""}</span>
              </span>
            </label>
          );
        })}
        {!searching && !list.length ? <p className="px-2 py-3 text-sm text-faint">Введите хотя бы две буквы названия.</p> : null}
        {searching && !list.length && !error ? <p className="px-2 py-3 text-sm text-faint">Ничего не нашли</p> : null}
      </div>
    </div>
  );
}

function CreateCollection() {
  const { createCollection, closeModal } = useLibrary();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <Frame title="Новая коллекция" text="Например: дождливое воскресенье или фильмы короче двух часов." wide>
      <div className="grid gap-3">
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Название" className="h-12 rounded-2xl border border-line bg-bg px-4 outline-none focus:border-accent" />
        <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Короткое описание" className="h-12 rounded-2xl border border-line bg-bg px-4 outline-none focus:border-accent" />
      </div>
      <TitlePicker
        selected={picked}
        onToggle={(id) => setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))}
      />
      <Button
        className="mt-4"
        disabled={!title.trim()}
        onClick={() => {
          createCollection(title.trim(), description.trim() || "Наша подборка", picked);
          closeModal();
        }}
      >
        Создать
      </Button>
    </Frame>
  );
}

function FillCollection({ collectionId }: { collectionId: string }) {
  const { collections, toggleInCollection } = useLibrary();
  const collection = collections.find((item) => item.id === collectionId);
  if (!collection) return null;
  return (
    <Frame title={collection.title} text="Отметьте, что входит в подборку." wide>
      <TitlePicker selected={collection.movieIds} onToggle={(id) => toggleInCollection(collection.id, id)} />
    </Frame>
  );
}

export function Modals() {
  const { modal, closeModal } = useLibrary();
  const closeRef = useRef(closeModal);
  closeRef.current = closeModal;
  const path = usePathname();

  useEffect(() => {
    if (!modal) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [modal]);

  useEffect(() => {
    closeRef.current();
  }, [path]);

  if (!modal) return null;
  if (modal.type === "random") return <Picker mode="random" />;
  if (modal.type === "together") return <Picker mode="together" />;
  if (modal.type === "rate") return <RateModal movieId={modal.movieId} />;
  if (modal.type === "status") return <StatusModal movieId={modal.movieId} />;
  if (modal.type === "edit-watched") return <EditWatched movieId={modal.movieId} />;
  if (modal.type === "accept-invite") return <AcceptInviteModal />;
  if (modal.type === "invite") return <InviteModal />;
  if (modal.type === "create-collection") return <CreateCollection />;
  if (modal.type === "fill-collection") return <FillCollection collectionId={modal.collectionId} />;
  return null;
}

export function Toasts() {
  const { toasts } = useLibrary();
  return (
    <div className="pointer-events-none fixed bottom-24 right-3 z-[70] flex w-[min(100%-1.5rem,320px)] flex-col gap-2 md:bottom-6" aria-live="polite">
      {toasts.map((item) => (
        <div key={item.id} className="modal-pop pointer-events-auto rounded-2xl border border-line bg-elev px-4 py-3 text-sm shadow-xl">
          {item.text}
        </div>
      ))}
    </div>
  );
}

export const quietLink = buttonClass("ghost");
