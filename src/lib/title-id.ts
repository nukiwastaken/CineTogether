const LEGACY_TITLE_IDS: Record<string, string> = {
  interstellar: "m-157336",
  inception: "m-27205",
  lalaland: "m-313369",
  whiplash: "m-244786",
  parasite: "m-496243",
  spirited: "m-129",
  budapest: "m-120467",
  dune2: "m-693134",
  "past-lives": "m-840430",
  "poor-things": "m-792307",
  portrait: "m-531428",
  arrival: "m-329865",
  oppenheimer: "m-872585",
  eeaao: "m-545611",
  amelie: "m-194",
  her: "m-152601",
  coco: "m-354912",
  drive: "m-64690",
  dark: "t-70523",
  gambit: "t-87739",
  chernobyl: "t-87108",
  saul: "t-60059",
  tlou: "t-100088",
};

export function migrateTitleId(id: string) {
  return Object.prototype.hasOwnProperty.call(LEGACY_TITLE_IDS, id) ? LEGACY_TITLE_IDS[id] : id;
}

export function parseTitleId(id: string): { kind: "movie" | "tv"; tmdbId: number } | null {
  const match = /^(m|t)-(\d+)$/.exec(migrateTitleId(id));
  if (!match) return null;
  return { kind: match[1] === "m" ? "movie" : "tv", tmdbId: Number(match[2]) };
}

export function titleId(kind: "movie" | "tv", tmdbId: number) {
  return `${kind === "movie" ? "m" : "t"}-${tmdbId}`;
}
