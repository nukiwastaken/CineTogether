"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Poster } from "@/components/poster";
import { buttonClass, Page } from "@/components/ui";
import { titlesCount } from "@/lib/format";
import { useResolvedMovies } from "@/lib/movies";
import { useLibrary } from "@/lib/store";

export default function CollectionsPage() {
  const { collections, openModal } = useLibrary();
  const { movies } = useResolvedMovies(collections.flatMap((collection) => collection.movieIds));
  const byId = new Map(movies.map((movie) => [movie.id, movie]));
  return (
    <Page>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-faint">Подборки</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl">Коллекции</h1>
          <p className="mt-2 max-w-xl text-muted">Не лента, а полки: дождь, космос, один сезон на двоих.</p>
        </div>
        <button type="button" onClick={() => openModal({ type: "create-collection" })} className={buttonClass()}>
          <Plus size={16} /> Новая коллекция
        </button>
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {collections.map((collection) => {
          const posters = collection.movieIds.map((id) => byId.get(id)).filter((movie) => movie != null).slice(0, 3);
          return (
            <Link key={collection.id} href={`/collections/${collection.id}`} className="group overflow-hidden rounded-3xl border border-line bg-card transition hover:-translate-y-0.5 hover:border-accent">
              <div className="relative h-52 overflow-hidden bg-[radial-gradient(circle_at_20%_20%,color-mix(in_srgb,var(--accent)_35%,transparent),transparent_55%),var(--card-2)]">
                {posters.map((movie, index) => (
                  <div key={movie.id} className="absolute top-6" style={{ left: 28 + index * 48, transform: `rotate(${index * 4 - 4}deg)` }}>
                    <Poster movie={movie} alt="" className="aspect-[2/3] w-28 rounded-xl shadow-2xl ring-1 ring-black/30" />
                  </div>
                ))}
              </div>
              <div className="p-5">
                <h2 className="font-serif text-3xl group-hover:text-accent">{collection.title}</h2>
                <p className="mt-1 text-sm text-muted">{collection.description}</p>
                <p className="mt-3 text-xs uppercase tracking-[0.14em] text-faint">{titlesCount(collection.movieIds.length)}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </Page>
  );
}
