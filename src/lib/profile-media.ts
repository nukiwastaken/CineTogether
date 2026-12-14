import { firebase } from "./firebase";

const endpoint = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const useSupabase = Boolean(endpoint && process.env.NEXT_PUBLIC_FIREBASE_USE_EMULATORS !== "true");

export async function mediaRequest(path: string, method: "GET" | "POST" | "DELETE", body?: Blob) {
  const user = firebase().auth.currentUser;
  if (!user || !endpoint) throw new Error("Для загрузки изображения войдите в аккаунт.");
  const url = new URL("/functions/v1/profile-media", endpoint);
  url.searchParams.set("path", path);
  const response = await fetch(url, {
    method, body, redirect: "error",
    headers: { "X-Firebase-Token": "Bearer " + await user.getIdToken(), "X-User": user.uid },
  });
  if (!response.ok) throw new Error("Не удалось обработать изображение профиля. Код " + response.status);
  return response;
}
