"use client";

import { catalogFetch } from "@/lib/api";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Movie } from "@/lib/types";
import { Poster } from "./poster";
import { Logo } from "./ui";

export function AuthFrame({
  title,
  text,
  children,
  footer,
}: {
  title: string;
  text: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const [posters, setPosters] = useState<Movie[]>([]);
  useEffect(() => {
    let ignore = false;
    catalogFetch("/api/tmdb/search?kind=movie")
      .then((response) => response.json())
      .then((data: { movies?: Movie[] }) => {
        if (!ignore) setPosters((data.movies ?? []).filter((movie) => movie.poster).slice(0, 6));
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden auth-poster-wall bg-[#12141c] lg:block">
        <div className="absolute inset-0 grid grid-cols-3 gap-3 p-8 opacity-90">
          {posters.map((movie, index) => (
            <Poster key={movie.id} movie={movie} alt="" className={`aspect-[2/3] rounded-2xl ${index % 2 ? "translate-y-8" : ""}`} />
          ))}
        </div>
        <div className="auth-poster-scrim absolute inset-0 bg-gradient-to-t from-[#0c0d11] via-[#0c0d11]/30 to-transparent" />
        <div className="auth-poster-caption absolute bottom-0 p-10 text-white">
          <p className="mt-3 max-w-sm font-serif text-4xl leading-tight">Ваши фильмы всегда под рукой.</p>
        </div>
      </aside>
      <main className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-[420px]">
          <Logo />
          <h1 className="mt-8 font-serif text-4xl leading-tight">{title}</h1>
          {text && <p className="mt-2 text-sm text-muted">{text}</p>}
          <div className="mt-8">{children}</div>
          <div className="mt-6 text-sm text-muted">{footer}</div>
          <p className="mt-10 text-xs text-faint">
            <Link href="/" className="hover:text-ink">
              На главную
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
