import { getTitleBundle, tmdbErrorResponse } from "@/lib/tmdb";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const bundle = await getTitleBundle(decodeURIComponent(id));
    if (!bundle) return Response.json({ error: "missing" }, { status: 404 });
    return Response.json(bundle);
  } catch (error) {
    return tmdbErrorResponse(error);
  }
}
