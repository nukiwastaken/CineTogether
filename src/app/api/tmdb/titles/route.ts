import { getTitles, tmdbErrorResponse } from "@/lib/tmdb";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const ids = (url.searchParams.get("ids") ?? "").split(",").map((id) => id.trim()).filter(Boolean);
  try {
    const movies = await getTitles(ids);
    return Response.json({ movies });
  } catch (error) {
    return tmdbErrorResponse(error);
  }
}
