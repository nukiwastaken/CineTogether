export type Role = "me" | "partner";
export type Kind = "movie" | "series";
export type WatchStatus = "want" | "watched" | "later";
export type ThemeName = "dark" | "light";

export type Scores = Partial<Record<Role, number>>;

export type Movie = {
  id: string;
  title: string;
  original: string;
  year: number;
  country: string;
  runtime: string;
  genres: string[];
  rating: number;
  kind: Kind;
  overview: string;
  poster: string;
  tone: [string, string];
};

export type Entry = {
  status: WatchStatus | null;
  previousWatchStatus?: "want" | "later" | null;
  favorite: boolean;
  addedAt: number;
  watchedAt?: number;
  scores: Scores;
  comment?: string;
};

export type Collection = {
  id: string;
  title: string;
  description: string;
  movieIds: string[];
};

export type ModalState =
  | { type: "rate"; movieId: string }
  | { type: "status"; movieId: string }
  | { type: "random" }
  | { type: "together" }
  | { type: "invite" }
  | { type: "accept-invite" }
  | { type: "edit-watched"; movieId: string }
  | { type: "create-collection" }
  | { type: "fill-collection"; collectionId: string }
  | null;

export type Toast = { id: string; text: string };

export type LocalProfile = { username?: string; status: string; avatar: string | null; banner: string | null; favoriteIds: string[] };

export type Persisted = {
  v: 1;
  authed: boolean;
  names: Record<Role, string>;
  profiles?: Partial<Record<Role, LocalProfile>>;
  active: Role;
  theme: ThemeName;
  tonightId: string | null;
  entries: Record<string, Entry>;
  collections: Collection[];
};
