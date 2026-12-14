import { invoke } from "@tauri-apps/api/core";
export async function wikidataRequest(qid: string) { return invoke<unknown>("wikidata_request", { qid }); }
