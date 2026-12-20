"use client";
import { useState } from "react";
import { pb } from "@/lib/pocketbase";
import { Button, Page } from "@/components/ui";
import { cloudError } from "@/lib/pocketbase";
import type { Role } from "@/lib/types";
import { useLibrary } from "@/lib/store";
import { UpdateSettings } from "@/desktop/updater";

export default function SettingsPage() {
  const { cloud } = useLibrary();
  return <Page>
    {cloud && <LocalImport />}
    <CatalogConnection />
    <UpdateSettings />
    <section id="help" className="mt-6 max-w-2xl rounded-3xl border border-line bg-card p-5 sm:p-7"><h2 className="font-serif text-2xl">Справка и атрибуция</h2><p className="mt-2 text-sm text-muted">{cloud ? "В десктопном приложении можно экспортировать резервную копию через меню File." : "Создавайте резервные копии в меню File. Данные хранятся на этом устройстве."}</p><img src="/tmdb.svg" width={82} height={30} alt="TMDB" className="mt-4"/><p className="mt-2 text-xs text-muted">This product uses the TMDB API but is not endorsed or certified by TMDB.</p></section>
  </Page>;
}

function CatalogConnection() {
  const [status, setStatus] = useState<"idle" | "checking" | "online" | "offline">("idle");
  async function check() {
    setStatus("checking");
    try {
      await pb.send("/api/cine/tmdb", { method:"POST", body:{path:"/genre/movie/list",params:{}} });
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
      setError(cloudError(cause));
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
