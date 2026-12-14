"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { Bookmark, Eye, Folder, Home, LogOut, Moon, RotateCcw, Search, Settings, Sun, UserRound } from "lucide-react";
import { cn } from "@/lib/cn";
import { useLibrary } from "@/lib/store";
import { Modals, Toasts } from "./modals";
import { Avatar, Logo } from "./ui";

const links = [
  { href: "/", label: "Главная", icon: Home },
  { href: "/wishlist", label: "Вишлист", icon: Bookmark },
  { href: "/watched", label: "Просмотренные", icon: Eye },
  { href: "/collections", label: "Коллекции", icon: Folder },
  { href: "/search", label: "Поиск", icon: Search },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <>
      {links.map((link) => {
        const active = link.href === "/" ? path === "/" : path.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            className={cn(
              "rounded-full px-3 py-2 text-sm transition",
              active ? "bg-card-2 font-semibold text-ink" : "text-muted hover:text-ink",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { names, active, profiles, theme, toggleTheme, setActive, logout, reseed, openModal, cloud, hasPartner, toast } = useLibrary();
  const [menu, setMenu] = useState(false);
  const inviteRequested = cloud?.inviteRequested;
  useEffect(() => {
    if (!inviteRequested || !cloud) return;
    if (cloud.library?.canInvite) openModal({ type: "invite" });
    cloud.clearInviteRequest();
  }, [inviteRequested, cloud, openModal]);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenu(false);
  }, [path]);

  useEffect(() => {
    if (!menu) return;
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenu(false);
    };
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, [menu]);

  return (
    <div className="relative z-40 min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-[1320px] items-center gap-3 px-4 sm:px-6">
          <Logo />
          <nav className="ml-4 hidden items-center gap-1 lg:flex">
            <NavLinks />
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/search" className="grid size-10 place-items-center rounded-full border border-line text-muted lg:hidden" aria-label="Поиск фильмов">
              <Search size={18} />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              className="grid size-10 place-items-center rounded-full border border-line text-muted hover:text-ink"
              aria-label={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {cloud?.library && <span role="status" className="hidden text-xs text-faint sm:block">
              {cloud.error ? "Ошибка связи" : cloud.library.cached ? "Без связи" : cloud.library.pending ? "Синхронизация…" : "Синхронизировано"}
            </span>}
            <div className="relative" ref={menuRef}>
              <button type="button" onClick={() => setMenu((open) => !open)} className="rounded-full" aria-label="Профиль" aria-expanded={menu}>
                <Avatar name={names[active]} role={active} src={profiles?.[active]?.avatar} />
              </button>
              {menu && (
                <div className="absolute right-0 mt-2 w-64 rounded-3xl border border-line bg-elev p-2 shadow-2xl">
                  {!cloud && <><p className="px-3 py-2 text-xs uppercase tracking-[0.16em] text-faint">Кто у экрана</p>
                  {(["me", "partner"] as const).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setActive(role)}
                      className={cn("flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left", active === role && "bg-card-2")}
                    >
                      <Avatar name={names[role]} role={role} src={profiles?.[role]?.avatar} size="sm" />
                      <span>
                        <span className="block text-sm font-semibold">{names[role]}</span>
                        <span className="text-xs text-faint">{role === "me" ? "первый" : "второй"} в гостиной</span>
                      </span>
                    </button>
                  ))}
                  <div className="my-1 h-px bg-line" /></>}
                  <Link href="/profile" className="block rounded-2xl px-3 py-2 text-sm hover:bg-card-2">Мой профиль</Link>
                  {hasPartner && <Link href="/profile/partner" className="block rounded-2xl px-3 py-2 text-sm hover:bg-card-2">Второй профиль</Link>}
                  {(!cloud || cloud.library?.canInvite) && <button type="button" onClick={() => { setMenu(false); openModal({ type: "invite" }); }} className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-sm hover:bg-card-2">
                    <UserRound size={16} /> {cloud?.library?.mode === "solo" ? "Добавить партнёра" : "Пригласить"}
                  </button>}
                  <Link href="/settings" onClick={() => setMenu(false)} className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-sm hover:bg-card-2">
                    <Settings size={16} /> Настройки
                  </Link>
                  {!cloud && <button type="button" onClick={reseed} className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-sm hover:bg-card-2">
                    <RotateCcw size={16} /> Вернуть примеры
                  </button>}
                  <button
                    type="button"
                    onClick={() => {
                      void logout().then(() => router.push("/login")).catch(() => toast("Не удалось выйти из аккаунта"));
                    }}
                    className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-sm text-muted hover:bg-card-2 hover:text-ink"
                  >
                    <LogOut size={16} /> Выйти
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
      {process.env.CINETOGETHER_FAMILY !== "1" && <ApiKeyNotice />}
      <main>{children}</main>
      <footer className="mx-auto hidden max-w-[1320px] items-center justify-between px-6 py-8 text-xs text-faint md:flex">
        <p>CineTogether · {cloud?.library?.mode === "solo" ? "личная библиотека" : "гостиная для двоих"}</p>
        <p>Каталог и постеры: TMDB</p>
      </footer>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 backdrop-blur-xl lg:hidden">
        <div className="grid grid-cols-5 px-1 pt-1" style={{ paddingBottom: "calc(0.4rem + env(safe-area-inset-bottom))" }}>
          {links.map((link) => {
            const active = link.href === "/" ? path === "/" : path.startsWith(link.href);
            const Icon = link.icon;
            return (
              <Link key={link.href} href={link.href} className={cn("flex flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[10px]", active ? "text-accent" : "text-faint")}>
                <Icon size={18} />
                {link.label === "Просмотренные" ? "Смотрели" : link.label}
              </Link>
            );
          })}
        </div>
      </nav>
      <Modals />
      <Toasts />
    </div>
  );
}

function ApiKeyNotice() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!isTauri()) return;
    void invoke<{ configured: boolean }>("tmdb_key_status").then(({ configured }) => setVisible(!configured)).catch(() => undefined);
  }, []);
  if (!visible) return null;
  return (
    <div className="border-b border-line bg-card px-4 py-3 text-sm sm:px-6">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-3">
        <span className="flex-1 text-muted">Добавьте свой TMDB API Key, чтобы включить каталог и постеры. Библиотека уже доступна локально.</span>
        <Link href="/settings" className="font-semibold text-accent">Настроить API</Link>
        <button type="button" onClick={() => setVisible(false)} className="text-faint hover:text-ink">Скрыть</button>
      </div>
    </div>
  );
}
