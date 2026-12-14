import { Component, StrictMode, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Navigate, Outlet, Route, Routes, useNavigate } from "react-router-dom";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { Menu, MenuItem, PredefinedMenuItem } from "@tauri-apps/api/menu";
import { openUrl } from "@tauri-apps/plugin-opener";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import HomePage from "@/app/(app)/page";
import WishlistPage from "@/app/(app)/wishlist/page";
import WatchedPage from "@/app/(app)/watched/page";
import SearchPage from "@/app/(app)/search/page";
import CollectionsPage from "@/app/(app)/collections/page";
import CollectionPage from "@/app/(app)/collections/[id]/page";
import MoviePage from "@/app/(app)/movie/[id]/page";
import LoginPage from "@/app/(auth)/login/page";
import RegisterPage from "@/app/(auth)/register/page";
import ForgotPage from "@/app/(auth)/forgot/page";
import ProfilePage from "@/components/profile-page";
import SettingsPage from "@/app/(app)/settings/page";
import { LibraryProvider, useLibrary } from "@/lib/store";
import { MoviesProvider } from "@/lib/movies";
import { Shell } from "@/components/shell";
import { Boot } from "@/components/ui";
import { flushLibrary } from "./persistence";
import "@/app/globals.css";
import "@/styles/fonts.css";

function NativeBridge() {
  const navigate = useNavigate();
  const { toast, cloud } = useLibrary();
  const cloudMode = Boolean(cloud);
  useEffect(() => {
    if (!isTauri()) return;
    const updateTitle = () => { void getCurrentWindow().setTitle(document.title).catch(() => undefined); };
    updateTitle();
    const observer = new MutationObserver(updateTitle);
    observer.observe(document.querySelector("title") ?? document.head, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!isTauri()) return;
    let alive = true;
    let unlisten: (() => void) | undefined;
    const quit = () => flushLibrary().then(() => invoke("app_quit")).catch(() => toast("Не удалось сохранить изменения. Экспортируйте библиотеку перед выходом."));
    // Keep the WebView alive until queued writes finish, including Alt+F4.
    const close = process.env.CINETOGETHER_WINDOWS
      ? getCurrentWindow().onCloseRequested((event) => {
          event.preventDefault();
          if (alive) void quit();
        })
      : undefined;
    void listen<string>("desktop-menu", ({ payload }) => {
      if (payload === "settings") navigate("/settings");
      if (payload === "home") navigate("/");
      if (payload === "search") { navigate("/search"); requestAnimationFrame(() => document.querySelector<HTMLInputElement>('input[placeholder^="Любое название"]')?.focus()); }
      if (payload === "help") navigate("/settings#help");
      if (payload === "fullscreen") void getCurrentWindow().isFullscreen().then((value) => getCurrentWindow().setFullscreen(!value));
      if (payload === "import" || payload === "merge") void invoke<unknown | null>("library_import").then((data) => {
        const merge = cloudMode || payload === "merge";
        if (data && window.confirm(merge ? "Добавить записи из копии, не заменяя существующие?" : "Заменить текущую библиотеку импортированным файлом? Для сохранения текущей используйте File → Export Library.")) {
          window.dispatchEvent(new CustomEvent("cinetogether:import-library", { detail: { data, merge } }));
          navigate("/");
          if (!cloudMode) toast("Библиотека импортирована");
        }
      }).catch(() => toast("Файл не прочитан: проверьте доступ и формат библиотеки"));
      if (payload === "export") window.dispatchEvent(new Event("cinetogether:export-library"));
      if (payload === "quit") void quit();
    }).then((off) => { if (alive) unlisten = off; else off(); }).catch(() => undefined);
    return () => {
      alive = false;
      unlisten?.();
      void close?.then((off) => off());
    };
  }, [navigate, toast, cloudMode]);
  useEffect(() => {
    if (!isTauri()) return;
    const contextMenu = async (event: MouseEvent) => {
      if (!(event.target instanceof Element) || event.target.closest('input,textarea,[contenteditable="true"]')) return;
      const link = event.target.closest<HTMLAnchorElement>('a[href]');
      if (!link && !window.getSelection()?.toString()) return;
      event.preventDefault();
      const items: (MenuItem | PredefinedMenuItem)[] = [];
      if (window.getSelection()?.toString()) items.push(await PredefinedMenuItem.new({ item: "Copy" }));
      if (link) {
        const text = link.textContent?.trim() ?? "";
        items.push(await MenuItem.new({ text: "Скопировать название", action: () => { void writeText(text); } }));
        if (link.href.startsWith("https://www.kinokino.vip/")) items.push(await MenuItem.new({ text: "Открыть в браузере", action: () => { void openUrl(link.href); } }));
      }
      const menu = await Menu.new({ items });
      try { await menu.popup(); } finally { await menu.close(); await Promise.all(items.map((item) => item.close())); }
    };
    const handler = (event: MouseEvent) => { void contextMenu(event).catch(() => undefined); };
    document.addEventListener("contextmenu", handler);
    return () => document.removeEventListener("contextmenu", handler);
  }, []);
  return <Routes>
    <Route element={<DesktopAppLayout />}>
      <Route path="/" element={<HomePage />} /><Route path="/search" element={<SearchPage />} />
      <Route path="/wishlist" element={<WishlistPage />} /><Route path="/watched" element={<WatchedPage />} />
      <Route path="/collections" element={<CollectionsPage />} /><Route path="/collections/:id" element={<CollectionPage />} />
      <Route path="/profile" element={<ProfilePage />} /><Route path="/profile/partner" element={<ProfilePage partner />} />
      <Route path="/movie/:id" element={<MoviePage />} /><Route path="/settings" element={<SettingsPage />} />
    </Route>
    <Route path="/login" element={<LoginPage />} /><Route path="/register" element={<RegisterPage />} /><Route path="/forgot" element={<ForgotPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}
function DesktopAppLayout() {
  const { ready, authed } = useLibrary();
  if (!ready) return <Boot />;
  if (!authed) return <Navigate to="/login" replace />;
  return <Shell><Outlet /></Shell>;
}
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <main className="p-12"><h1 className="font-serif text-3xl">Не удалось открыть экран</h1><p className="mt-3 text-muted">Перезапустите CineTogether. Данные библиотеки хранятся отдельно от приложения.</p><button className="mt-5 text-accent" onClick={() => location.reload()}>Перезапустить</button></main> : this.props.children;
  }
}
createRoot(document.getElementById("root")!).render(<StrictMode><ErrorBoundary><HashRouter><LibraryProvider><MoviesProvider><NativeBridge /></MoviesProvider></LibraryProvider></HashRouter></ErrorBoundary></StrictMode>);
