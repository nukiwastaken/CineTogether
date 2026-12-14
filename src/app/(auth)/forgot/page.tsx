"use client";

import { CloudAuth } from "@/components/cloud-auth";
import Link from "next/link";
import { useState } from "react";
import { AuthFrame } from "@/components/auth-frame";
import { Boot, Button, Field } from "@/components/ui";
import { useLibrary } from "@/lib/store";

export default function ForgotPage() {
  const { cloud } = useLibrary();
  return cloud ? <CloudAuth page="forgot" session={cloud} /> : <LocalForgotPage />;
}

function LocalForgotPage() {
  const { ready } = useLibrary();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  if (!ready) return <Boot />;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!email.includes("@")) {
      setError("Укажите почту, на которую регистрировались.");
      return;
    }
    setError("");
    setSent(true);
  }

  return (
    <AuthFrame
      title="Новый пароль"
      text="В этой демонстрации письмо не уходит. Для входа подойдёт любой пароль от четырёх символов."
      footer={<Link href="/login" className="font-semibold text-ink">Вернуться ко входу</Link>}
    >
      {sent ? (
        <div className="rounded-3xl border border-line bg-card p-5">
          <h2 className="font-serif text-2xl">Если аккаунт есть, инструкция была бы здесь</h2>
          <p className="mt-2 text-sm text-muted">Почта {email} никуда не отправлена: это локальная гостиная в браузере. Откройте вход и задайте пароль заново.</p>
          <Link href="/login" className="mt-4 inline-flex rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink">
            Ко входу
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Почта" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          {error ? <p className="text-sm text-love">{error}</p> : null}
          <Button type="submit" className="h-12 w-full">Продолжить</Button>
        </form>
      )}
    </AuthFrame>
  );
}
