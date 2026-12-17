import { TmdbError, type TmdbErrorCode } from "./tmdb-error";

export async function catalogRequest<T>(origin: string, token: string, path: string, params: Record<string,string|number|undefined>): Promise<T> {
  if (!token) throw new TmdbError("rejected");
  try {
    const response = await fetch(origin+"/api/cine/tmdb", {
      method:"POST", headers:{Authorization:token,"Content-Type":"application/json"},
      body:JSON.stringify({path,params:Object.fromEntries(Object.entries(params).filter(([,v])=>v!=null && v!==""))}),
      signal:AbortSignal.timeout(22000), redirect:"error", cache:"no-store"
    });
    const data = await response.json();
    if (!response.ok) {
      const code: TmdbErrorCode = response.status===429 ? "rate_limited" : data.code || "upstream";
      throw new TmdbError(code);
    }
    return data as T;
  } catch (error) {
    if (error instanceof TmdbError) throw error;
    throw new TmdbError(error instanceof Error && error.name==="TimeoutError" ? "timeout":"upstream");
  }
}
