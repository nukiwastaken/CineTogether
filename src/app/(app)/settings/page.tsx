"use client";
import { useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Check, Eye, EyeOff, KeyRound, Trash2 } from "lucide-react";
import { Button, Page, buttonClass } from "@/components/ui";
import { firebaseError } from "@/lib/firebase";
import type { Role } from "@/lib/types";
import { useLibrary } from "@/lib/store";

type ApiError = { code?: string; message?: string };
function message(error: unknown) { return typeof error === "object" && error && "message" in error ? String((error as ApiError).message ?? "Не удалось обратиться к системному хранилищу ключей.") : "Не удалось обратиться к системному хранилищу ключей."; }
export default function SettingsPage() {
  const { cloud } = useLibrary();
  return <Page>
    {cloud && <LocalImport />}
    {process.env.CINETOGETHER_FAMILY === "1" ? <CatalogConnection /> : <PersonalApiSettings />}
    <section id="help" className="mt-6 max-w-2xl rounded-3xl border border-line bg-card p-5 sm:p-7"><h2 className="font-serif text-2xl">Справка и атрибуция</h2><p className="mt-2 text-sm text-muted">{cloud ? "В десктопном приложении можно экспортировать резервную копию через меню File." : "Создавайте резервные копии в меню File. Данные хранятся на этом устройстве."}</p><img src="/tmdb.svg" width={82} height={30} alt="TMDB" className="mt-4"/><p className="mt-2 text-xs text-muted">This product uses the TMDB API but is not endorsed or certified by TMDB.</p></section>
  </Page>;
}

function CatalogConnection() {
  const [status, setStatus] = useState<"idle" | "checking" | "online" | "offline">("idle");
  async function check() {
    setStatus("checking");
    try {
      await invoke("tmdb_test", { key: null });
      setStatus("online");
    } catch {
      setStatus("offline");
    }
  }
  return <section className="mt-6 max-w-2xl rounded-3xl border border-line bg-card p-5 sm:p-7">
    <h2 className="font-serif text-2xl">Каталог</h2>
    <Button className="mt-4" variant="ghost" disabled={status === "checking"} onClick={() => void check()}>
      {status === "checking" ? "Проверяем…" : "Проверить соединение"}
    </Button>
    {status === "online" && <p role="status" className="mt-3 text-sm text-good">Каталог доступен.</p>}
    {status === "offline" && <p role="status" className="mt-3 text-sm text-muted">Каталог временно недоступен. Попробуйте позже.</p>}
  </section>;
}

function PersonalApiSettings() {
  const { toast } = useLibrary();
  const [configured, setConfigured] = useState(false);
  const [embedded, setEmbedded] = useState(false);
  const [key, setKey] = useState("");
  const [show, setShow] = useState(false);
  const [operation, setOperation] = useState<"load" | "test" | "save" | "remove" | null>(isTauri() ? "load" : null);
  const [verified, setVerified] = useState<"entered" | "saved" | null>(null);
  const [error, setError] = useState("");
  const busy = operation !== null;

  useEffect(() => {
    if (!isTauri()) return;
    let active = true;
    void invoke<{ configured: boolean; embedded: boolean }>("tmdb_key_status")
      .then(({ configured, embedded }) => {
        if (!active) return;
        setConfigured(configured);
        setEmbedded(embedded);
      })
      .catch((error: unknown) => { if (active) setError(message(error)); })
      .finally(() => { if (active) setOperation(null); });
    return () => { active = false; };
  }, []);

  async function test() {
    const enteredKey = key.trim();
    setOperation("test");
    setError("");
    setVerified(null);
    try {
      await invoke("tmdb_test", { key: enteredKey || null });
      setVerified(enteredKey ? "entered" : "saved");
    } catch (error) {
      setError(message(error));
    } finally {
      setOperation(null);
    }
  }

  async function save() {
    setOperation("save");
    setError("");
    try {
      await invoke("tmdb_key_save", { key });
      setConfigured(true);
      setKey("");
      setShow(false);
      setVerified(verified === "entered" ? "saved" : null);
      window.dispatchEvent(new Event("cinetogether:api-changed"));
      toast("TMDB API Key сохранён в системном хранилище ключей");
    } catch (error) {
      setError(message(error));
    } finally {
      setOperation(null);
    }
  }

  async function remove() {
    if (!window.confirm("Удалить ключ TMDB из системного хранилища ключей?")) return;
    setOperation("remove");
    setError("");
    try {
      await invoke("tmdb_key_delete");
      setConfigured(false);
      setKey("");
      setShow(false);
      setVerified(null);
      window.dispatchEvent(new Event("cinetogether:api-changed"));
      toast("TMDB API Key удалён");
    } catch (error) {
      setError(message(error));
    } finally {
      setOperation(null);
    }
  }
  return <>
    <p className="text-xs uppercase tracking-[0.18em] text-faint">Настройки · API</p><h1 className="mt-2 font-serif text-4xl sm:text-5xl">TMDB</h1>
    <p className="mt-3 max-w-2xl text-muted">{embedded
      ? "Каталог использует ключ, встроенный в эту семейную сборку."
      : "Для каталога можно сохранить личный API Key или API Read Access Token в системном хранилище ключей. Локальная библиотека доступна и без ключа."}</p>
    {!isTauri()&&<div className="mt-6 rounded-2xl border border-line bg-card p-4 text-sm text-muted">Управление ключом доступно в установленном десктопном приложении CineTogether.</div>}
    <section className="mt-8 max-w-2xl rounded-3xl border border-line bg-card p-5 sm:p-7">
      <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-card-2 text-accent"><KeyRound size={20}/></span><div><h2 className="font-semibold">API Key</h2><p className="text-sm text-faint">{embedded ? "Для замены ключа установите новую семейную сборку." : configured ? "Ключ хранится в системном хранилище ключей." : busy ? "Проверяем настройки…" : "Ключ ещё не настроен"}</p></div></div>
      {!embedded && operation !== "load" && <label className="mt-6 block text-sm text-muted">TMDB API Key / Read Access Token
        <span className="mt-2 flex h-12 items-center rounded-2xl border border-line bg-bg focus-within:border-accent"><input autoComplete="off" spellCheck={false} disabled={busy || !isTauri()} value={key} onChange={(event) => {
          setKey(event.target.value);
          setVerified(null);
          setError("");
        }} type={show?"text":"password"} placeholder={configured?"Введите новый ключ для замены":"Введите свой ключ"} className="h-full min-w-0 flex-1 bg-transparent px-4 outline-none"/><button type="button" onClick={()=>setShow(!show)} aria-label={show?"Скрыть ключ":"Показать ключ"} className="px-4 text-faint">{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></span>
      </label>}
      <div className="mt-4 flex flex-wrap gap-2">
        {!embedded && operation !== "load" && <Button disabled={!key.trim()||busy||!isTauri()} onClick={()=>void save()}>{operation==="save"?"Сохраняем…":"Сохранить"}</Button>}
        <Button variant="ghost" disabled={busy||(!key.trim()&&!configured)||!isTauri()} onClick={()=>void test()}>{operation==="test"?"Проверяем…":"Проверить соединение"}</Button>
        {configured && !embedded && <button disabled={busy} onClick={()=>void remove()} className={buttonClass("quiet")}><Trash2 size={16}/>Удалить ключ</button>}
      </div>
      {verified&&<p role="status" className="mt-4 flex items-center gap-2 text-sm text-good"><Check size={16}/>{verified==="saved"?"Подключение к TMDB работает.":"Введённый ключ работает. Нажмите «Сохранить», чтобы использовать его в приложении."}</p>}
      {error&&<p role="alert" className="mt-4 text-sm text-love">{error}</p>}
      <p className="mt-5 text-xs leading-relaxed text-faint">Ключ передаётся только Rust-командам и используется для запросов к api.themoviedb.org. Он не включается в JavaScript, файлы библиотеки или логи.</p>
    </section>
    {!embedded && operation !== "load" && <section className="mt-6 max-w-2xl rounded-3xl border border-line bg-card p-5 sm:p-7"><h2 className="font-serif text-2xl">Получить личный ключ</h2><p className="mt-2 text-sm text-muted">Зарегистрируйтесь в TMDB, откройте настройки API и запросите ключ для личного приложения.</p><button onClick={()=>{ const url = "https://www.themoviedb.org/settings/api"; if (isTauri()) void openUrl(url).catch(() => setError("Не удалось открыть браузер.")); else window.open(url, "_blank", "noopener,noreferrer"); }} className="mt-4 text-sm font-semibold text-accent">Открыть настройки TMDB ↗</button></section>}
  </>;
}

function LocalImport() {
  const { importLegacy } = useLibrary();
  const [role, setRole] = useState<Role>("me");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function importData(file?: File) {
    setBusy(true);
    setError("");
    try {
      const data = file ? JSON.parse(await file.text()) : undefined;
      await importLegacy(role, data);
    } catch (cause) {
      setError(firebaseError(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-10 max-w-2xl rounded-3xl border border-line bg-card p-5 sm:p-7">
      <h2 className="font-serif text-2xl">Перенос локальной библиотеки</h2>
      <p className="mt-2 text-sm text-muted">Фильмы и коллекции из копии дополнят облачную библиотеку. Оценки выбранного профиля будут привязаны к вашему аккаунту.</p>
      <label className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        Профиль в локальной копии
        <select value={role} onChange={(e) => setRole(e.target.value as Role)} disabled={busy} className="rounded-xl border border-line bg-bg px-3 py-2">
          <option value="me">Первый профиль</option>
          <option value="partner">Второй профиль</option>
        </select>
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button type="button" disabled={busy} onClick={() => void importData()}>{busy ? "Переносим…" : "Перенести с этого устройства"}</Button>
        <label className="text-sm text-muted">
          Использовать JSON-копию
          <input type="file" accept=".json,application/json" disabled={busy} className="mt-1 block max-w-full" onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void importData(file);
          }} />
        </label>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-love">{error}</p>}
    </section>
  );
}
