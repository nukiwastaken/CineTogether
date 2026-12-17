import { pb } from "./pocketbase";
// Keeps the existing response shapes and cancellation semantics for every screen.
export async function catalogFetch(input: string, options?: { signal?: AbortSignal }): Promise<Response> {
  if (!input.startsWith("/api/") || new URL(input, location.href).origin !== location.origin) throw new Error("Invalid API path");
  return fetch(input, {...options, headers:{Authorization:pb.authStore.token},redirect:"error",cache:"no-store"});
}
