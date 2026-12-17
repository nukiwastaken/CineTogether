"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar, Button, Field, Page } from "@/components/ui";
import { BannerCropper } from "@/components/banner-cropper";
import { MovieCard } from "@/components/movie-card";
import { catalogFetch } from "@/lib/api";
import { useRememberMovies, useResolvedMovies, tmdbErrorText, type TmdbErrorCode } from "@/lib/movies";
import { cloudError } from "@/lib/pocketbase";
import { useLibrary } from "@/lib/store";
import type { Kind, LocalProfile, Movie, Role } from "@/lib/types";

const empty: LocalProfile = { status: "", avatar: null, banner: null, favoriteIds: [] };
async function decode(file: File) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) throw new Error("Выберите JPG, PNG или WebP до 10 МБ.");
  const image = await createImageBitmap(file);
  if (image.width * image.height > 60_000_000) { image.close(); throw new Error("Разрешение изображения слишком велико."); }
  return image;
}
export default function ProfilePage({ partner = false }: { partner?: boolean }) {
  const { names, active, profiles, saveProfile, toast, cloud, hasPartner } = useLibrary();
  const role: Role = partner ? (active === "me" ? "partner" : "me") : active;
  if (partner && !hasPartner) return <Page><Link href="/profile" className="text-accent">Открыть мой профиль</Link></Page>;
  return <Profile key={role} role={role} name={names[role]} profile={profiles?.[role] ?? empty}
    editable={!cloud || active === role} hasPartner={hasPartner} synced={Boolean(cloud)} onSave={async (name, profile) => {
      await saveProfile(role, name, profile);
      toast("Профиль сохранён");
    }} />;
}
function Profile({ role, name, profile, editable, hasPartner, synced, onSave }: { role: Role; name: string; profile: LocalProfile; editable: boolean; hasPartner: boolean; synced: boolean; onSave: (name: string, profile: LocalProfile) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile);
  const [displayName, setName] = useState(name);
  const [error, setError] = useState("");
  const [crop, setCrop] = useState<ImageBitmap | null>(null);
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState<Kind | null>(null);
  const { movies } = useResolvedMovies(profile.favoriteIds);
  useEffect(() => () => crop?.close(), [crop]);
  async function loadImage(file: File, kind: "avatar" | "banner") {
    setBusy(true); setError("");
    try {
      const image = await decode(file);
      if (kind === "banner") { setCrop(image); return; }
      try {
        const canvas = document.createElement("canvas"); canvas.width = canvas.height = 384;
        const context = canvas.getContext("2d"); if (!context) throw new Error("Не удалось обработать изображение.");
        const size = Math.min(image.width,image.height);
        context.drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,384,384);
        const avatar = canvas.toDataURL("image/webp",.8);
        if (avatar.length > 300_000) throw new Error("Аватар слишком большой после обработки.");
        setDraft(d => ({ ...d, avatar }));
      } finally { image.close(); }
    } catch(e) { setError(e instanceof Error ? e.message : "Не удалось загрузить изображение"); }
    finally { setBusy(false); }
  }
  return <Page>
    <div className="overflow-hidden rounded-3xl border border-line bg-card">
      <div className="aspect-[4/1] bg-gradient-to-br from-card-2 to-elev">{profile.banner && <img src={profile.banner} alt="Баннер профиля" className="size-full object-cover" />}</div>
      <div className="relative flex flex-wrap items-end justify-between gap-4 p-5"><div className="-mt-12"><div className="w-fit rounded-full border-4 border-card"><Avatar name={name} role={role} src={profile.avatar} size="lg" /></div><h1 className="mt-2 font-serif text-4xl">{name}</h1>{profile.username && <p className="mt-1 text-base text-muted">@{profile.username}</p>}<p className="mt-1 text-muted">{profile.status}</p></div>
        {editable && !editing && !picker && <Button variant="ghost" onClick={() => { setDraft(profile); setName(name); setError(""); setEditing(true); }}>Редактировать профиль</Button>}
      </div>
    </div>
    {hasPartner && <div className="mt-4 flex gap-5 text-sm text-accent-fg"><Link href="/profile">Мой профиль</Link><Link href="/profile/partner">Второй профиль</Link></div>}
    {editing && <form className="mt-6 max-w-2xl space-y-4 rounded-3xl border border-line bg-card p-5" onSubmit={async (e) => {
      e.preventDefault();
      if (!displayName.trim() || crop || busy) return;
      setBusy(true);
      setError("");
      try {
        await onSave(displayName.trim(), { ...draft, favoriteIds: profile.favoriteIds });
        setEditing(false);
      } catch (cause) {
        setError(cloudError(cause));
      } finally {
        setBusy(false);
      }
    }}>
      <Field label="Имя" value={displayName} maxLength={profile.username ? 78 - profile.username.length : 80} onChange={e => setName(e.target.value)} required />
      <Field label="Статус" value={draft.status} maxLength={160} onChange={e => setDraft(d => ({ ...d, status: e.target.value }))} />
      <div className="grid gap-3 sm:grid-cols-2">{(["avatar", "banner"] as const).map(kind => <div key={kind} className="min-w-0 rounded-2xl bg-card-2 p-3">{draft[kind] && <img src={draft[kind]} alt="Предпросмотр" className="mb-2 max-h-24 rounded-lg" />}<label className="block text-sm">{kind === "avatar" ? "Аватар" : "Баннер"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="mt-2 block w-full text-xs" onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void loadImage(file, kind); }} /></label>{draft[kind] && <button type="button" className="mt-2 text-xs underline" onClick={() => setDraft(d => ({ ...d, [kind]: synced ? "" : null }))}>Удалить</button>}</div>)}</div>
      {crop && <BannerCropper image={crop} onCancel={() => setCrop(null)} onApply={banner => { setDraft(d => ({ ...d, banner })); setCrop(null); }} />}
      {error && <p role="alert" className="text-sm text-love">{error}</p>}
      <div className="flex gap-2"><Button type="submit" disabled={!displayName.trim() || busy || Boolean(crop)}>Сохранить</Button><Button type="button" variant="ghost" onClick={() => { setCrop(null); setEditing(false); }}>Отмена</Button></div>
    </form>}
    {(["movie", "series"] as const).map(kind => {
      const films = kind === "movie";
      const items = movies.filter(movie => movie.kind === kind);
      const prefix = films ? "m-" : "t-";
      const ids = profile.favoriteIds.filter(id => id.startsWith(prefix));
      return <section key={kind} className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-3xl">{films ? "Избранные фильмы" : "Избранные сериалы"}</h2>
          {editable && !editing && !picker && <Button variant="ghost" onClick={() => setPicker(kind)}>
            {films ? "Добавить фильм" : "Добавить сериал"}
          </Button>}
        </div>
        {picker === kind && editable && <FavoritePicker kind={kind} ids={ids} items={items}
          remaining={100 - profile.favoriteIds.length + ids.length}
          onCancel={() => setPicker(null)}
          onSave={async selected => {
            const kept = profile.favoriteIds.filter(id => !id.startsWith(prefix) || selected.includes(id));
            const added = selected.filter(id => !kept.includes(id));
            await onSave(name, { ...profile, favoriteIds: [...kept, ...added] });
            setPicker(null);
          }} />}
        {items.length > 0 && <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {items.map(movie => <MovieCard key={movie.id} movie={movie} />)}
        </div>}
        {!ids.length && picker !== kind && <p className="mt-3 text-muted">
          {films ? "Пока нет избранных фильмов." : "Пока нет избранных сериалов."}
        </p>}
      </section>;
    })}
  </Page>;
}

function FavoritePicker({ kind, ids, items, remaining, onCancel, onSave }: {
  kind: Kind;
  ids: string[];
  items: Movie[];
  remaining: number;
  onCancel: () => void;
  onSave: (ids: string[]) => Promise<void>;
}) {
  const [selected, setSelected] = useState(ids);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Movie[]>([]);
  const [catalogError, setCatalogError] = useState<TmdbErrorCode>("");
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const remember = useRememberMovies();
  const { movies } = useResolvedMovies(selected);
  const term = query.trim();

  useEffect(() => {
    setResults([]);
    setCatalogError("");
    setSearching(term.length >= 2);
    if (term.length < 2) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const response = await catalogFetch(`/api/tmdb/search?kind=${kind}&q=${encodeURIComponent(term)}`, { signal });
        const data: { movies?: Movie[]; error?: TmdbErrorCode } = await response.json();
        if (signal.aborted) return;
        const found = (data.movies ?? []).filter(movie => movie.kind === kind);
        setCatalogError(data.error ?? "");
        setResults(found);
        remember(found);
      } catch {
        if (!signal.aborted) setCatalogError("upstream");
      } finally {
        if (!signal.aborted) setSearching(false);
      }
    }, 280);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term, kind, remember]);

  const choices = new Map([...results, ...movies, ...items].map(movie => [movie.id, movie]));
  const full = selected.length >= remaining;
  return <div className="mt-4 max-w-2xl space-y-4 rounded-3xl border border-line bg-card p-5">
    <Field autoFocus label={kind === "movie" ? "Найти фильм" : "Найти сериал"}
      value={query} disabled={busy} onChange={event => setQuery(event.target.value)} />
    {searching && <p className="text-sm text-muted">Ищем…</p>}
    {catalogError && <p role="alert" className="text-sm text-love">{tmdbErrorText(catalogError)}</p>}
    {!searching && !catalogError && term.length >= 2 && !results.length &&
      <p className="text-sm text-muted">Ничего не найдено</p>}
    <div className="max-h-60 overflow-auto">
      {[...choices.values()].map(movie => {
        const checked = selected.includes(movie.id);
        return <label key={movie.id} className="flex items-center gap-2 py-2 text-sm">
          <input type="checkbox" checked={checked} disabled={busy || (!checked && full)}
            onChange={() => setSelected(current => checked
              ? current.filter(id => id !== movie.id) : [...current, movie.id])} />
          {movie.title} {movie.year > 0 && <span className="text-muted">{movie.year}</span>}
        </label>;
      })}
    </div>
    {full && <p className="text-sm text-muted">В избранном может быть до 100 фильмов и сериалов вместе.</p>}
    {error && <p role="alert" className="text-sm text-love">{error}</p>}
    <div className="flex gap-2">
      <Button disabled={busy || selected.length > remaining} onClick={async () => {
        setBusy(true);
        setError("");
        try { await onSave(selected); }
        catch (cause) { setError(cloudError(cause)); }
        finally { setBusy(false); }
      }}>Сохранить</Button>
      <Button variant="ghost" disabled={busy} onClick={onCancel}>Отмена</Button>
    </div>
  </div>;
}
