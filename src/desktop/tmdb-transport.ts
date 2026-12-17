import { origin, pb } from "@/lib/pocketbase";
import { catalogRequest } from "@/lib/catalog-request";
export function tmdbRequest<T>(path: string, params: Record<string,string|number|undefined>) {
  return catalogRequest<T>(origin,pb.authStore.token,path,params);
}
