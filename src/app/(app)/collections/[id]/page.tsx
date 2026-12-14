"use client";

import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { MovieCard } from "@/components/movie-card";
import { buttonClass, EmptyState, Page } from "@/components/ui";
import { titlesCount } from "@/lib/format";
import { useResolvedMovies } from "@/lib/movies";
import { useLibrary } from "@/lib/store";

export default function CollectionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { collections, deleteCollection, openModal, toggleInCollection } = useLibrary();
  const collection = collections.find((item) => item.id === params.id);
  const { movies } = useResolvedMovies(collection?.movieIds ?? []);
  const [confirm, setConfirm] = useState(false);

  useLayoutEffect(() => {
    if (collection) document.title = `${collection.title} · CineTogether`;
  }, [collection]);

  if (!collection) {
    return (
      <Page>
        <EmptyState title="Коллекция не найдена" text="Её могли удалить из этой гостиной." action={<Link href="/collections" className={buttonClass()}>Все коллекции</Link>} />
      </Page>
    );
  }

  return (
    <Page>
      <Link href="/collections" className="text-sm text-faint hover:text-ink">
        Все коллекции
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl sm:text-5xl">{collection.title}</h1>
          <p className="mt-2 max-w-xl text-muted">{collection.description}</p>
          <p className="mt-2 text-sm text-faint">{titlesCount(movies.length)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass("ghost")} onClick={() => openModal({ type: "fill-collection", collectionId: collection.id })}>
            Изменить состав
          </button>
          {confirm ? (
            <>
              <button
                type="button"
                className={buttonClass("love")}
                onClick={() => {
                  deleteCollection(collection.id);
                  router.push("/collections");
                }}
              >
                Удалить
              </button>
              <button type="button" className={buttonClass("quiet")} onClick={() => setConfirm(false)}>
                Оставить
              </button>
            </>
          ) : (
            <button type="button" className={buttonClass("quiet")} onClick={() => setConfirm(true)}>
              Удалить коллекцию
            </button>
          )}
        </div>
      </div>
      {movies.length ? (
        <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
          {movies.map((movie) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              footer={
                <button type="button" className="text-xs text-faint hover:text-love" onClick={() => toggleInCollection(collection.id, movie.id)}>
                  Убрать
                </button>
              }
            />
          ))}
        </div>
      ) : (
        <div className="mt-8">
          <EmptyState title="В коллекции пока пусто" text="Добавьте фильмы из каталога — полка сразу станет понятной." action={<button type="button" className={buttonClass()} onClick={() => openModal({ type: "fill-collection", collectionId: collection.id })}>Добавить фильмы</button>} />
        </div>
      )}
    </Page>
  );
}
