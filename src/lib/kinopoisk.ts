import { wikidataRequest } from "@/lib/wikidata-transport";
import { kinokinoUrl, kinoboxEmbedUrl } from "./catalog";
import { parseTitleId } from "./title-id";
import { getWikidataId } from "./tmdb";
import type { Kind } from "./types";

const cache = new Map<string, { at: number; id: string | null }>();
const TTL = 24 * 60 * 60 * 1000;

type KpClaim = { mainsnak?: { datavalue?: { value?: unknown } } };

type WikidataEntity = {
  entities?: Record<string, { claims?: { P2603?: KpClaim[] } }>;
};

function kinopoiskIdFromEntity(payload: unknown, qid: string) {
  const claims = (payload as WikidataEntity).entities?.[qid]?.claims?.P2603;
  for (const claim of claims ?? []) {
    const value = claim.mainsnak?.datavalue?.value;
    if (typeof value === "string" && /^\d+$/.test(value)) return value;
  }
  return null;
}

async function kinopoiskIdFromWikidata(qid: string) {
  const data = await wikidataRequest(qid);
  return data ? kinopoiskIdFromEntity(data, qid) : null;
}

async function resolveWatchId(rawId: string) {
  const parsed = parseTitleId(rawId);
  if (!parsed) return null;
  const key = `${parsed.kind}:${parsed.tmdbId}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < TTL) {
    return cached.id;
  }

  const qid = await getWikidataId(parsed.kind, parsed.tmdbId);
  const kinopoiskId = qid && /^Q\d+$/.test(qid) ? await kinopoiskIdFromWikidata(qid) : null;
  cache.set(key, { at: Date.now(), id: kinopoiskId });
  return kinopoiskId;
}

export async function watchLinksForTitle(rawId: string) {
  const parsed = parseTitleId(rawId);
  if (!parsed) return null;
  const id = await resolveWatchId(rawId);
  if (!id) return null;
  const kind: Kind = parsed.kind === "tv" ? "series" : "movie";
  return { url: kinokinoUrl(kind, id), embed: kinoboxEmbedUrl(id) };
}
