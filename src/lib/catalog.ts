import type { Kind } from "./types";

export const INVITE_CODE = "CINE-2048";

const KINOKINO_HOST = "www.kinokino.vip";

/** Standard Kinopoisk page with the host swapped to kinokino.vip. Path and query stay intact. */
export function kinopoiskToKinokino(raw: string) {
  const url = new URL(raw);
  if (!/(^|\.)kinopoisk\.ru$/i.test(url.hostname)) return raw;
  url.protocol = "https:";
  url.hostname = KINOKINO_HOST;
  return url.toString();
}

export function kinokinoUrl(kind: Kind, kinopoiskId: string) {
  const section = kind === "series" ? "series" : "film";
  return kinopoiskToKinokino(`https://www.kinopoisk.ru/${section}/${kinopoiskId}/`);
}

export function kinoboxEmbedUrl(id: string) {
  const url = new URL("https://fbcdnplayer.com/");
  url.searchParams.set("id", id);
  return url.href;
}
