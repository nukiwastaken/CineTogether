import { getHomeShelves, tmdbErrorResponse } from "@/lib/tmdb";
export async function GET() {
  try { return Response.json({ shelves: await getHomeShelves() }); }
  catch (error) { return tmdbErrorResponse(error); }
}
