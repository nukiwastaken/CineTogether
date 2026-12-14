"use client";

import { accountLogin } from "@/lib/account-name";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { Plus, UserRound } from "lucide-react";
import { AuthFrame } from "./auth-frame";
import { Avatar, Boot, Button, Field } from "./ui";
import { cn } from "@/lib/cn";
import { provisionLibrary, type LibraryMode } from "@/lib/cloud-library";
import { firebase, firebaseError } from "@/lib/firebase";
import type { Role } from "@/lib/types";
import type { CloudSession } from "@/lib/use-cloud-session";

function ModeSwitch({ mode, onChange }: { mode: LibraryMode; onChange: (mode: LibraryMode) => void }) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-full border border-line bg-card p-1" role="group" aria-label="Режим библиотеки">
      {(["duo", "solo"] as const).map((value) => (
        <button key={value} type="button" aria-pressed={mode === value} onClick={() => onChange(value)}
          className={cn("rounded-full px-3 py-2.5 text-sm font-semibold transition", mode === value ? "bg-accent text-accent-ink" : "text-muted hover:text-ink")}>
          {value === "duo" ? "Для двоих" : "Для одного"}
        </button>
      ))}
    </div>
  );
}

export function CloudAuth({ page, session }: { page: "login" | "register" | "forgot"; session: CloudSession }) {
  const router = useRouter();
  const [preferredMode, setMode] = useState<LibraryMode | null>(null);
  const [join, setJoin] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [repeat, setRepeat] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const library = session.library;
  const mode = preferredMode ?? library?.mode ?? "duo";
  const setup = page === "register";
  const recovery = page === "forgot";

  useEffect(() => {
    if (recovery || !session.ready) return;
    if (library && session.entered) router.replace("/");
    else if (session.needsSetup && !setup) router.replace("/register");
    else if (library && setup) router.replace("/login");
  }, [library, recovery, router, session.entered, session.needsSetup, session.ready, setup]);

  function enter(invite = false) {
    session.enter(invite);
    router.replace("/");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { auth } = firebase();
      if (recovery) {
        try {
          await sendPasswordResetEmail(auth, email.trim());
        } catch (cause) {
          if (!(typeof cause === "object" && cause && "code" in cause && cause.code === "auth/user-not-found")) throw cause;
        }
        setSent(true);
      } else if (setup) {
        if (!name.trim()) throw new Error("Укажите имя профиля.");
        const invitation = code.trim().toLowerCase();
        if (join && !/^[a-f0-9]{32}$/.test(invitation)) throw new Error("Проверьте код приглашения.");
        if (!auth.currentUser && password !== repeat) throw new Error("Пароли не совпадают.");
        const user = auth.currentUser ?? (await createUserWithEmailAndPassword(auth, accountLogin(email, true), password)).user;
        await provisionLibrary(user, name.trim(), mode, join ? invitation : undefined);
        router.replace("/login");
      } else {
        const credentials = await signInWithEmailAndPassword(auth, accountLogin(email, false), password);
        setPassword("");
        // The account subscription decides which layout and profiles to show.
        if (credentials.user) setMode(null);
      }
    } catch (cause) {
      setError(firebaseError(cause));
    } finally {
      setBusy(false);
    }
  }

  async function switchAccount() {
    setError("");
    setBusy(true);
    try {
      await session.logout();
      setEmail("");
      setPassword("");
      router.replace("/login");
    } catch (cause) {
      setError(firebaseError(cause));
    } finally {
      setBusy(false);
    }
  }

  if (!session.ready) return <Boot />;
  const choosing = !recovery && Boolean(library);
  const roles: Role[] = mode === "duo" ? ["me", "partner"] : ["me"];
  const title = choosing ? "Кто смотрит?" : recovery ? "Новый пароль" : setup ? "Создать аккаунт" : "Войти";
  const text = choosing ? "" : recovery ? "Восстановление по почте доступно только для старых аккаунтов с реальным адресом."
    : setup ? "" : "Войдите, чтобы открыть свою библиотеку на этом устройстве.";

  return (
    <AuthFrame title={title} text={text} footer={
      recovery || (setup && !session.user)
        ? <Link href="/login" className="font-semibold text-ink">Вернуться ко входу</Link>
        : !setup && !library
          ? <Link href="/register" className="font-semibold text-ink">Создать аккаунт или принять приглашение</Link>
          : null
    }>
      <div className="space-y-4">
        {!recovery && <ModeSwitch mode={mode} onChange={(value) => { setMode(value); if (value === "solo") setJoin(false); }} />}
        {session.error && !recovery ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-love">{session.error}</p>
            <Button onClick={session.retry}>Повторить</Button>
            {session.user && <Button variant="ghost" disabled={busy} onClick={() => void switchAccount()}>Сменить аккаунт</Button>}
          </div>
        ) : choosing && library ? (
          <>
            {mode === library.mode ? (
              <div className={cn("grid gap-3", mode === "duo" ? "grid-cols-2" : "grid-cols-1")}>
                {roles.map((role) => {
                  const vacant = role === "partner" && !library.hasPartner;
                  const own = role === library.active;
                  const profile = library.profiles?.[role];
                  return (
                    <button key={role} type="button" disabled={busy} onClick={() => own || vacant ? enter(vacant) : void switchAccount()}
                      className="relative grid min-h-36 justify-items-center content-center gap-2 overflow-hidden rounded-3xl border border-line bg-card px-3 py-5 text-center transition hover:-translate-y-0.5 hover:border-accent focus-visible:outline focus-visible:outline-accent">
                      {profile?.banner && <img src={profile.banner} alt="" className="absolute inset-0 size-full object-cover opacity-25" />}
                      <span className="relative">
                        {vacant ? <Plus size={28} aria-hidden /> : <Avatar name={library.names[role]} role={role} src={profile?.avatar} />}
                      </span>
                      <span className="relative break-all text-sm font-semibold">{vacant ? "Пригласить партнёра" : library.names[role]}</span>
                      {!own && !vacant && <span className="relative text-xs text-muted">Войти в этот профиль</span>}
                    </button>
                  );
                })}
              </div>
            ) : <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">У этого аккаунта библиотека {library.mode === "duo" ? "для двоих" : "для одного"}.</p>}
            <Button variant="ghost" className="w-full" disabled={busy} onClick={() => void switchAccount()}><UserRound size={16} /> Войти в другой аккаунт</Button>
          </>
        ) : sent ? (
          <p role="status" className="rounded-2xl border border-line bg-card p-4 text-sm">Если для этой почты есть аккаунт, на неё придёт письмо со ссылкой для восстановления.</p>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {setup && mode === "duo" && (
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" checked={join} onChange={(e) => setJoin(e.target.checked)} />
                У меня есть приглашение
              </label>
            )}
            {setup && <Field label="Имя профиля" value={name} onChange={(e) => setName(e.target.value)} maxLength={58} required />}
            {setup && join && <Field label="Код приглашения" value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} required />}
            {(!setup || !session.user) && <Field label={recovery ? "Почта старого аккаунта" : "Никнейм"} placeholder={recovery ? "" : "@nukizy"} type={recovery ? "email" : "text"} autoCapitalize="none" spellCheck={false} autoComplete={recovery ? "email" : "username"} value={email} onChange={(e) => setEmail(e.target.value)} required />}
            {!recovery && (!setup || !session.user) && <Field label="Пароль" type="password" autoComplete={setup ? "new-password" : "current-password"}
              minLength={setup ? 6 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required />}
            {setup && !session.user && <Field label="Повторите пароль" type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} required />}
            {setup && !session.user && <p className="text-sm text-muted">Никнейм · 3–20 латинских букв, цифр или _. Сохраните пароль в менеджере паролей. У аккаунтов без почты нет сброса пароля по ссылке.</p>}
            <Button type="submit" className="h-12 w-full" disabled={busy}>
              {busy ? "Подождите…" : recovery ? "Отправить ссылку" : setup ? (join ? "Присоединиться" : "Создать библиотеку") : "Войти"}
            </Button>
            {setup && session.user && <Button variant="ghost" className="w-full" type="button" disabled={busy} onClick={() => void switchAccount()}>Сменить аккаунт</Button>}
            {!setup && !recovery && <Link href="/forgot" className="block text-sm font-semibold text-accent">Восстановить старый аккаунт по почте</Link>}
          </form>
        )}
        {error && <p role="alert" className="text-sm text-love">{error}</p>}
      </div>
    </AuthFrame>
  );
}
