import { searchCatalog, tmdbErrorResponse } from "@/lib/tmdb";

export async function GET(request: Request) {
  const url = new URL(request.url);
  try {
    const data = await searchCatalog({
      q: url.searchParams.get("q") ?? "",
      kind: url.searchParams.get("kind") ?? "all",
      year: url.searchParams.get("year") ?? "",
      genre: url.searchParams.get("genre") ?? "",
      page: Number(url.searchParams.get("page") ?? "1"),
    });
    return Response.json(data);
  } catch (error) {
    return tmdbErrorResponse(error);
  }
}
