export async function wikidataRequest(qid: string): Promise<unknown> {
  if (!/^Q\d+$/.test(qid)) return null;
  const response = await fetch(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`, { headers: { accept: "application/json", "user-agent": "CineTogether/1.0 (watch link; local catalog)" }, signal: AbortSignal.timeout(20000), next: { revalidate: 86400 } });
  return response.ok ? response.json() : null;
}
