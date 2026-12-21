"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import type { Movie } from "@/lib/types";

export function Poster({ movie, className, alt = "", fallbackClassName }: { movie: Movie; className?: string; alt?: string; fallbackClassName?: string }) {
  const [failed, setFailed] = useState(!movie.poster);

  return (
    <div
      className={cn("relative overflow-hidden bg-card-2", className)}
      style={{ backgroundImage: `linear-gradient(160deg, ${movie.tone[0]}, ${movie.tone[1]})` }}
    >
      {!failed && (
        <img
          src={movie.poster}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
      {failed && (
        <div className={cn("absolute inset-0 flex flex-col justify-between p-3 text-white", fallbackClassName)}>
          <span className="text-[10px] uppercase tracking-[0.18em] text-white/75">{movie.year}</span>
          <span className="font-serif text-xl leading-tight drop-shadow">{movie.title}</span>
        </div>
      )}
    </div>
  );
}
