"use client";

import { CloudAuth } from "@/components/cloud-auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthFrame } from "@/components/auth-frame";
import { Boot, Button, Field } from "@/components/ui";
import { INVITE_CODE } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { useLibrary } from "@/lib/store";

export default function RegisterPage() {
  const { cloud } = useLibrary();
  return cloud ? <CloudAuth page="register" session={cloud} /> : <LocalRegisterPage />;
}

function LocalRegisterPage() {
  const { ready, names, login, toast } = useLibrary();
  const router = useRouter();
  const [mode, setMode] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [partner, setPartner] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  if (!ready) return <Boot />;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2 || !email.includes("@") || password.length < 4) {
      setError("Имя, почта и пароль от 4 символов.");
      return;
    }
    if (mode === "join" && code.trim().toUpperCase() !== INVITE_CODE) {
      setError("Код не найден. Для демо это CINE-2048.");
      return;
    }
    if (mode === "join") {
      login({ me: names.me, partner: name.trim() }, "partner");
      toast("Вы в общей гостиной");
    } else {
      login({ me: name.trim(), partner: partner.trim() || "Полина" }, "me");
      toast(`Гостиная создана. Код приглашения ${INVITE_CODE}`);
    }
    router.push("/");
  }

  return (
    <AuthFrame
      title="Регистрация"
      text="Локальные профили для двух человек на этом устройстве. Библиотека не синхронизируется с другими устройствами."
      footer={
        <>
          Уже есть аккаунт? <Link href="/login" className="font-semibold text-ink">Войти</Link>
        </>
      }
    >
      <div className="mb-4 grid grid-cols-2 rounded-full bg-card-2 p-1">
        {(
          [
            ["create", "Создать гостиную"],
            ["join", "У меня есть код"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setMode(id)} className={cn("rounded-full px-3 py-2 text-sm font-semibold", mode === id ? "bg-accent text-accent-ink" : "text-muted")}>
            {label}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Ваше имя" value={name} onChange={(event) => setName(event.target.value)} />
        {mode === "create" ? <Field label="Имя второго человека" value={partner} onChange={(event) => setPartner(event.target.value)} placeholder="Полина" /> : null}
        <Field label="Почта" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <Field label="Пароль" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        {mode === "join" ? <Field label="Код приглашения" value={code} onChange={(event) => setCode(event.target.value)} placeholder={INVITE_CODE} /> : null}
        {error ? <p className="text-sm text-love">{error}</p> : null}
        <Button type="submit" className="h-12 w-full">{mode === "join" ? "Присоединиться" : "Создать гостиную"}</Button>
      </form>
    </AuthFrame>
  );
}
