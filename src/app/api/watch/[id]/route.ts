import { watchLinksForTitle } from "@/lib/kinopoisk";
import { tmdbErrorResponse } from "@/lib/tmdb";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const links = await watchLinksForTitle(decodeURIComponent(id));
    if (!links) return Response.json({ error: "missing" }, { status: 404 });
    return Response.json(links);
  } catch (error) {
    return tmdbErrorResponse(error);
  }
}
