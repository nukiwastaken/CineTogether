import { headers } from "next/headers";
import { catalogRequest } from "./catalog-request";
export async function tmdbRequest<T>(path: string, params: Record<string,string|number|undefined>) {
  const token = (await headers()).get("authorization") ?? "";
  return catalogRequest<T>(process.env.NEXT_PUBLIC_POCKETBASE_URL || "http://127.0.0.1:8090",token,path,params);
}
