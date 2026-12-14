"use client";

import { CloudAuth } from "@/components/cloud-auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthFrame } from "@/components/auth-frame";
import { Boot, Button, Field } from "@/components/ui";
import { useLibrary } from "@/lib/store";

export default function LoginPage() {
  const { cloud } = useLibrary();
  return cloud ? <CloudAuth page="login" session={cloud} /> : <LocalLoginPage />;
}

function LocalLoginPage() {
  const { ready, authed, login, toast } = useLibrary();
  const router = useRouter();
  const [email, setEmail] = useState("nikita@cinetogether.app");
  const [password, setPassword] = useState("demo");
  const [error, setError] = useState("");

  if (!ready) return <Boot />;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!email.includes("@") || password.length < 4) {
      setError("Нужны почта и пароль от 4 символов.");
      return;
    }
    const partner = email.toLowerCase().includes("polina") ? "partner" : "me";
    login(undefined, partner);
    toast("Вы в гостиной");
    router.push("/");
  }

  return (
    <AuthFrame
      title="Вход"
      text="Общая библиотека уже на месте. Демо-пароль — любой, от четырёх символов."
      footer={
        <>
          Нет аккаунта? <Link href="/register" className="font-semibold text-ink">Регистрация</Link>
          <span className="px-2 text-faint">·</span>
          <Link href="/forgot" className="hover:text-ink">Забыли пароль</Link>
        </>
      }
    >
      {authed && (
        <Link href="/" className="mb-4 block rounded-2xl bg-card-2 px-4 py-3 text-sm">
          Вы уже в гостиной. Перейти к фильмам.
        </Link>
      )}
      <form onSubmit={submit} className="space-y-4">
        <Field label="Почта" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <Field label="Пароль" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        {error ? <p className="text-sm text-love">{error}</p> : null}
        <Button type="submit" className="h-12 w-full">Войти</Button>
      </form>
      <Button
        type="button"
        variant="ghost"
        className="mt-3 h-12 w-full"
        onClick={() => {
          login();
          router.push("/");
        }}
      >
        Открыть демо-гостиную
      </Button>
    </AuthFrame>
  );
}
