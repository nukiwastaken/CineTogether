import { tmdbRequest } from "@/lib/tmdb-transport";
import type { Kind, Movie } from "./types";
import { parseTitleId, titleId } from "./title-id";
import { TmdbError } from "./tmdb-error";

export { TmdbError } from "./tmdb-error";

const TONES: Array<[string, string]> = [
  ["#142033", "#c4552a"],
  ["#1a2433", "#e0a15a"],
  ["#241820", "#e45b8a"],
  ["#10241c", "#3dce97"],
  ["#2a1a12", "#f0b429"],
  ["#1b1630", "#8b7cff"],
  ["#1a120c", "#d4653a"],
  ["#101820", "#7eb6d6"],
];

type GenreMaps = {
  movie: Map<number, string>;
  tv: Map<number, string>;
  names: string[];
};

type ListItem = {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  overview?: string;
  poster_path?: string | null;
  vote_average?: number;
  genre_ids?: number[];
  origin_country?: string[];
};

type Detail = ListItem & {
  runtime?: number;
  number_of_seasons?: number;
  episode_run_time?: number[];
  genres?: Array<{ id: number; name: string }>;
  production_countries?: Array<{ name?: string }>;
  last_episode_to_air?: { runtime?: number } | null;
};

type ListResponse = {
  page?: number;
  total_pages?: number;
  total_results?: number;
  results?: ListItem[];
};

let genreCache: { at: number; maps: GenreMaps } | null = null;
const detailCache = new Map<string, { at: number; movie: Movie }>();
const DETAIL_TTL = 6 * 60 * 60 * 1000;

function toneFor(id: string): [string, string] {
  let hash = 0;
  for (const char of id) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

function posterUrl(path: string | null | undefined) {
  return path ? `https://image.tmdb.org/t/p/w500${path}` : "";
}

function roundRating(value: unknown) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 10) / 10;
}

function yearOf(date: string | undefined) {
  const year = Number(String(date ?? "").slice(0, 4));
  return Number.isFinite(year) && year > 0 ? year : 0;
}

function kindOf(value: "movie" | "tv"): Kind {
  return value === "tv" ? "series" : "movie";
}

async function tmdb<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  return tmdbRequest<T>(path, params);
}

async function genres(): Promise<GenreMaps> {
  if (genreCache && Date.now() - genreCache.at < DETAIL_TTL) return genreCache.maps;
  const [movie, tv] = await Promise.all([
    tmdb<{ genres?: Array<{ id: number; name: string }> }>("/genre/movie/list"),
    tmdb<{ genres?: Array<{ id: number; name: string }> }>("/genre/tv/list"),
  ]);
  const movieMap = new Map((movie.genres ?? []).map((genre) => [genre.id, genre.name]));
  const tvMap = new Map((tv.genres ?? []).map((genre) => [genre.id, genre.name]));
  const names = [...new Set([...movieMap.values(), ...tvMap.values()])].sort((a, b) => a.localeCompare(b, "ru"));
  const maps = { movie: movieMap, tv: tvMap, names };
  genreCache = { at: Date.now(), maps };
  return maps;
}

function fromList(item: ListItem, kind: "movie" | "tv", maps: GenreMaps): Movie {
  const id = titleId(kind, item.id);
  const names = kind === "tv" ? maps.tv : maps.movie;
  const title = item.title || item.name || item.original_title || item.original_name || "Без названия";
  return {
    id,
    title,
    original: item.original_title || item.original_name || title,
    year: yearOf(item.release_date || item.first_air_date),
    country: (item.origin_country ?? []).join(", "),
    runtime: "",
    genres: (item.genre_ids ?? []).map((genreId) => names.get(genreId)).filter((name): name is string => Boolean(name)),
    rating: roundRating(item.vote_average),
    kind: kindOf(kind),
    overview: item.overview || "",
    poster: posterUrl(item.poster_path),
    tone: toneFor(id),
  };
}

function runtimeOf(kind: "movie" | "tv", data: Detail) {
  if (kind === "movie") return data.runtime ? `${data.runtime} мин` : "";
  const episode = data.episode_run_time?.[0] || data.last_episode_to_air?.runtime;
  const seasons = data.number_of_seasons ? `${data.number_of_seasons} сез.` : "";
  const length = episode ? `${episode} мин` : "";
  return [seasons, length].filter(Boolean).join(" · ");
}

function fromDetail(kind: "movie" | "tv", data: Detail): Movie {
  const listed = fromList(data, kind, { movie: new Map(), tv: new Map(), names: [] });
  const countries = (data.production_countries ?? []).map((country) => country.name).filter((name): name is string => Boolean(name));
  return {
    ...listed,
    country: countries.join(", ") || listed.country,
    runtime: runtimeOf(kind, data),
    genres: (data.genres ?? []).map((genre) => genre.name).filter(Boolean),
    overview: data.overview || listed.overview,
  };
}

function matches(movie: Movie, year: string, genre: string) {
  if (year && String(movie.year) !== year) return false;
  if (genre && !movie.genres.some((name) => name.toLowerCase() === genre.toLowerCase())) return false;
  return true;
}

async function discover(kind: "movie" | "tv", page: number, year: string, genreId: number | undefined, maps: GenreMaps, minVotes?: number) {
  const path = kind === "movie" ? "/discover/movie" : "/discover/tv";
  const data = await tmdb<ListResponse>(path, {
    page,
    sort_by: "popularity.desc",
    "vote_count.gte": minVotes,
    include_adult: "false",
    ...(kind === "movie"
      ? { primary_release_year: year || undefined, with_genres: genreId }
      : { first_air_date_year: year || undefined, with_genres: genreId }),
  });
  return {
    movies: (data.results ?? []).map((item) => fromList(item, kind, maps)),
    page: data.page ?? page,
    totalPages: Math.min(data.total_pages ?? 1, 500),
    total: data.total_results ?? 0,
  };
}

async function searchKind(kind: "movie" | "tv", query: string, page: number, year: string, maps: GenreMaps) {
  const path = kind === "movie" ? "/search/movie" : "/search/tv";
  const data = await tmdb<ListResponse>(path, {
    query,
    page,
    include_adult: "false",
    ...(kind === "movie" ? { year: year || undefined } : { first_air_date_year: year || undefined }),
  });
  return {
    movies: (data.results ?? []).map((item) => fromList(item, kind, maps)),
    page: data.page ?? page,
    totalPages: Math.min(data.total_pages ?? 1, 500),
    total: data.total_results ?? 0,
  };
}

export async function searchCatalog(input: { q: string; kind: string; year: string; genre: string; page: number }) {
  const maps = await genres();
  const query = input.q.trim();
  const year = /^\d{4}$/.test(input.year) ? input.year : "";
  const genre = input.genre.trim();
  const page = Number.isSafeInteger(input.page) ? Math.min(500, Math.max(1, input.page)) : 1;
  const kind = input.kind === "movie" || input.kind === "series" ? input.kind : "all";
  const movieGenre = [...maps.movie.entries()].find(([, name]) => name.toLowerCase() === genre.toLowerCase())?.[0];
  const tvGenre = [...maps.tv.entries()].find(([, name]) => name.toLowerCase() === genre.toLowerCase())?.[0];

  if (!query && kind === "movie") {
    const found = await discover("movie", page, year, movieGenre, maps);
    return { ...found, genres: maps.names };
  }
  if (!query && kind === "series") {
    const found = await discover("tv", page, year, tvGenre, maps);
    return { ...found, genres: maps.names };
  }
  if (!query) {
    const [movies, shows] = await Promise.all([
      discover("movie", page, year, movieGenre, maps),
      discover("tv", page, year, tvGenre, maps),
    ]);
    const merged: Movie[] = [];
    const length = Math.max(movies.movies.length, shows.movies.length);
    for (let index = 0; index < length; index += 1) {
      if (movies.movies[index]) merged.push(movies.movies[index]);
      if (shows.movies[index]) merged.push(shows.movies[index]);
    }
    return {
      movies: merged,
      page,
      totalPages: Math.max(movies.totalPages, shows.totalPages),
      total: movies.total + shows.total,
      genres: maps.names,
    };
  }

  if (kind === "movie" || kind === "series") {
    const media = kind === "series" ? "tv" : "movie";
    const found = await searchKind(media, query, page, year, maps);
    return {
      ...found,
      movies: found.movies.filter((movie) => matches(movie, "", genre)),
      genres: maps.names,
    };
  }

  const data = await tmdb<ListResponse>("/search/multi", { query, page, include_adult: "false" });
  const movies = (data.results ?? [])
    .filter((item) => item.media_type === "movie" || item.media_type === "tv")
    .map((item) => fromList(item, item.media_type === "tv" ? "tv" : "movie", maps))
    .filter((movie) => matches(movie, year, genre));
  return {
    movies,
    page: data.page ?? page,
    totalPages: Math.min(data.total_pages ?? 1, 500),
    total: data.total_results ?? movies.length,
    genres: maps.names,
  };
}

export type HomeShelf = {
  id: string;
  title: string;
  text: string;
  href: string;
  movies: Movie[];
};

const HOME_SHELVES: Array<{ id: string; title: string; text: string; genreId?: number }> = [
  {
    id: "popular",
    title: "Сейчас популярно",
    text: "Фильмы, которые чаще всего смотрят на этой неделе.",
  },
  {
    id: "horror",
    title: "Ужасы",
    text: "Темно, напряжённо и лучше не одному.",
    genreId: 27,
  },
  {
    id: "action",
    title: "Боевик",
    text: "Погони, удары и громкий вечер.",
    genreId: 28,
  },
  {
    id: "comedy",
    title: "Комедия",
    text: "Когда хочется лёгкий фильм на двоих.",
    genreId: 35,
  },
  {
    id: "romance",
    title: "Романтика",
    text: "Истории, которые приятно смотреть вместе.",
    genreId: 10749,
  },
];

function withPosters(movies: Movie[], limit = 16) {
  const seen = new Set<string>();
  const next: Movie[] = [];
  for (const movie of movies) {
    if (!movie.poster || seen.has(movie.id)) continue;
    seen.add(movie.id);
    next.push(movie);
    if (next.length >= limit) break;
  }
  return next;
}

export async function getHomeShelves(): Promise<HomeShelf[]> {
  const maps = await genres();
  return Promise.all(
    HOME_SHELVES.map(async ({ genreId, ...shelf }) => {
      const filter = new URLSearchParams({ kind: "movie" });
      if (!genreId) {
        const data = await tmdb<ListResponse>("/trending/movie/week");
        const movies = (data.results ?? []).map((item) => fromList(item, "movie", maps));
        return { ...shelf, href: `/search?${filter}`, movies: withPosters(movies) };
      }
      const genre = maps.movie.get(genreId);
      if (genre) filter.set("genre", genre);
      const found = await discover("movie", 1, "", genreId, maps, 80);
      return { ...shelf, href: `/search?${filter}`, movies: withPosters(found.movies) };
    }),
  );
}

export async function getWikidataId(kind: "movie" | "tv", tmdbId: number) {
  const data = await tmdb<{ wikidata_id?: string | null }>(`/${kind}/${tmdbId}/external_ids`);
  return data.wikidata_id || null;
}

export async function getTitle(rawId: string): Promise<Movie | null> {
  const parsed = parseTitleId(rawId);
  if (!parsed) return null;
  const id = titleId(parsed.kind, parsed.tmdbId);
  const cached = detailCache.get(id);
  if (cached && Date.now() - cached.at < DETAIL_TTL) return cached.movie;

  try {
    const path = parsed.kind === "movie" ? `/movie/${parsed.tmdbId}` : `/tv/${parsed.tmdbId}`;
    const data = await tmdb<Detail>(path);
    const movie = fromDetail(parsed.kind, data);
    if (detailCache.size >= 1000) detailCache.delete(detailCache.keys().next().value!);
    detailCache.set(id, { at: Date.now(), movie });
    return movie;
  } catch (error) {
    if (error instanceof TmdbError && error.code === "not_found") return null;
    throw error;
  }
}

export async function getTitles(rawIds: string[]) {
  const ids = [...new Set(rawIds)].slice(0, 80);
  const movies: Movie[] = [];
  const queue = [...ids];
  async function worker() {
    while (queue.length) {
      const id = queue.shift();
      if (!id) return;
      const movie = await getTitle(id);
      if (movie) movies.push(movie);
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, ids.length) }, () => worker()));
  const order = new Map(ids.map((id, index) => [parseTitleId(id) ? titleId(parseTitleId(id)!.kind, parseTitleId(id)!.tmdbId) : id, index]));
  return movies.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

export async function getTitleBundle(rawId: string) {
  const movie = await getTitle(rawId);
  if (!movie) return null;
  const parsed = parseTitleId(movie.id);
  if (!parsed) return { movie, related: [] as Movie[] };
  const maps = await genres();
  const path = parsed.kind === "movie" ? `/movie/${parsed.tmdbId}/recommendations` : `/tv/${parsed.tmdbId}/recommendations`;
  try {
    const data = await tmdb<ListResponse>(path);
    const related = (data.results ?? []).slice(0, 8).map((item) => fromList(item, parsed.kind, maps));
    return { movie, related };
  } catch (error) {
    if (error instanceof TmdbError && error.code === "not_found") return { movie, related: [] as Movie[] };
    throw error;
  }
}

export function tmdbErrorResponse(error: unknown) {
  if (error instanceof TmdbError && (error.code === "missing_key" || error.code === "rejected")) {
    return Response.json({ error: error.code }, { status: 503 });
  }
  return Response.json({ error: "upstream" }, { status: 502 });
}

export function clearCatalogCache() { genreCache = null; detailCache.clear(); }
