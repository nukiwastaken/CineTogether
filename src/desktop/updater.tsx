"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Button } from "@/components/ui";

const releaseUrl = "https://github.com/nukiwastaken/CineTogether/releases/latest";

type AvailableUpdate = { status: "available"; version: string; notes: string | null; automatic: boolean };
type CheckResult = AvailableUpdate | { status: "current" | "unconfigured" };
type UpdateState = CheckResult | { status: "idle" | "checking" | "installed" }
  | { status: "error"; message: string }
  | { status: "downloading"; downloaded: number; total: number | null };

type UpdateControls = {
  state: UpdateState;
  check: (announce?: boolean) => Promise<void>;
  install: (update: AvailableUpdate) => Promise<void>;
  restart: () => Promise<void>;
};

const Updates = createContext<UpdateControls | null>(null);

export function UpdatesProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<UpdateState>({ status: "idle" });
  const [announce, setAnnounce] = useState(false);
  const started = useRef(false);
  const busy = useRef(false);

  const check = useCallback(async (announceResult = false) => {
    if (busy.current) return;
    busy.current = true;
    setAnnounce(false);
    setState({ status: "checking" });
    try {
      const result = await invoke<CheckResult>("check_update");
      setState(result);
      setAnnounce(announceResult && result.status === "available");
    } catch {
      setState({ status: "error", message: "Не удалось проверить обновления. Попробуйте ещё раз." });
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    if (!isTauri() || started.current) return;
    started.current = true;
    void check(true);
  }, [check]);

  async function install(update: AvailableUpdate) {
    if (busy.current) return;
    busy.current = true;
    try {
      if (!update.automatic) {
        await openUrl(releaseUrl);
        return;
      }

      setState({ status: "downloading", downloaded: 0, total: null });
      const progress = new Channel<{ downloaded: number; total: number | null }>();
      progress.onmessage = ({ downloaded, total }) => {
        setState(current => current.status === "downloading" ? { status: "downloading", downloaded, total } : current);
      };
      await invoke("install_update", { version: update.version, progress });
      setState({ status: "installed" });
    } catch {
      setState({ status: "error", message: update.automatic
        ? "Не удалось скачать, проверить подпись или установить обновление."
        : "Не удалось открыть GitHub Releases. Проверьте браузер и попробуйте ещё раз." });
    } finally {
      busy.current = false;
    }
  }

  async function restart() {
    try {
      await invoke("restart_after_update");
    } catch {
      setState({ status: "error", message: "Обновление установлено. Закройте приложение и откройте его снова." });
    }
  }

  const controls = { state, check, install, restart };
  return <Updates.Provider value={isTauri() ? controls : null}>
    {children}
    {announce && <aside aria-label="Обновление CineTogether" className="fixed bottom-5 right-5 z-50 max-h-[75vh] w-[calc(100%_-_2.5rem)] max-w-[26rem] overflow-auto rounded-3xl border border-line bg-card p-5 shadow-xl">
      <button type="button" className="float-right text-sm text-muted" onClick={() => setAnnounce(false)}>Скрыть</button>
      <h2 className="mb-2 font-serif text-2xl">Обновление</h2>
      <UpdateDetails {...controls} />
    </aside>}
  </Updates.Provider>;
}

export function UpdateSettings() {
  const controls = useContext(Updates);
  if (!controls) return null;
  const { state, check } = controls;
  return <section className="mt-6 max-w-2xl rounded-3xl border border-line bg-card p-5 sm:p-7">
    <h2 className="mb-2 font-serif text-2xl">Обновления</h2>
    <UpdateDetails {...controls} />
    {state.status !== "installed" && <div className="mt-3">
      <Button disabled={state.status === "checking" || state.status === "downloading"} onClick={() => void check()}>Проверить обновления</Button>
    </div>}
  </section>;
}

function UpdateDetails({ state, install, restart }: UpdateControls) {
  switch (state.status) {
    case "available":
      return <div className="space-y-2">
        <p>Доступна версия {state.version}</p>
        {state.notes && <p className="whitespace-pre-wrap break-words text-sm text-muted">{state.notes}</p>}
        {!state.automatic && <p className="text-sm text-muted">На GitHub выберите установщик того же типа, который использовали раньше (EXE или MSI). Закройте CineTogether и запустите скачанный установщик.</p>}
        <Button onClick={() => void install(state)}>{state.automatic ? "Скачать и установить" : "Открыть GitHub Releases"}</Button>
      </div>;
    case "downloading": {
      const percent = state.total ? Math.min(100, Math.floor(state.downloaded * 100 / state.total)) : undefined;
      const text = percent === 100 ? "Проверяем подпись и устанавливаем…"
        : percent == null ? `Скачано ${(state.downloaded / 1048576).toFixed(1)} МБ` : `Скачивание… ${percent}%`;
      return <div>
        <p role="status">{text}</p>
        <progress aria-label="Скачивание обновления" className="w-full" max={100} value={percent ?? undefined} />
      </div>;
    }
    case "installed":
      return <div className="space-y-2"><p role="status">Обновление установлено.</p><Button onClick={() => void restart()}>Перезапустить CineTogether</Button></div>;
    case "checking":
      return <p role="status">Проверяем обновления…</p>;
    case "current":
      return <p role="status">Установлена актуальная версия.</p>;
    case "unconfigured":
      return <p role="status">В этой сборке обновления не настроены.</p>;
    case "error":
      return <p role="status">{state.message}</p>;
    default:
      return null;
  }
}
