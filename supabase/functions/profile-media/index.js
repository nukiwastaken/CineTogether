// Firestore checks the Firebase ID token against the user's private account
// and library. Do not use a privileged Google credential for these calls.
const project = "cinetogether-3caf9";
const db = "https://firestore.googleapis.com/v1/projects/" + project + "/databases/(default)/documents/";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, x-user, x-firebase-token",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (status) => new Response(null, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return reply(204);
  const authorization = req.headers.get("x-firebase-token");
  const uid = req.headers.get("x-user");
  const path = new URL(req.url).searchParams.get("path") ?? "";
  const parts = /^profiles\/([A-Za-z0-9_-]{1,128})\/([A-Za-z0-9_-]{1,128})\/(avatar|banner)\/[0-9a-f]{32}$/.exec(path);
  if (!authorization?.startsWith("Bearer ") || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid ?? "") || !parts) return reply(403);
  const [, library, owner, kind] = parts;
  if (!["GET", "POST", "DELETE"].includes(req.method)) return reply(405);
  if (req.method !== "GET" && owner !== uid) return reply(403);
  async function document(key) {
    const result = await fetch(db + key, { headers: { authorization }, redirect: "error" });
    if (!result.ok) return null;
    return (await result.json()).fields;
  }
  try {
    const account = await document("users/" + uid);
    if (account?.libraryId?.stringValue !== library) return reply(403);
    const profile = await document("libraries/" + library + "/profiles/" + owner);
    if (!profile) return reply(403);
    const current = profile[kind]?.stringValue === path;
    if (req.method === "GET" && !current) return reply(404);
    if (req.method !== "GET" && current) return reply(409);
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const headers = new Headers({ apikey: key, Authorization: "Bearer " + key });
    let body;
    if (req.method === "POST") {
      const size = Number(req.headers.get("content-length"));
      if (!size || size > 1048576) return reply(413);
      body = new Uint8Array(await req.arrayBuffer());
      const tag = (i) => String.fromCharCode(...body.slice(i,i+4));
      if (body.length !== size || tag(0) !== "RIFF" || tag(8) !== "WEBP") return reply(415);
      headers.set("Content-Type","image/webp");
    }
    const route = req.method === "GET" ? "authenticated/" : "";
    const response = await fetch(Deno.env.get("SUPABASE_URL") + "/storage/v1/object/" + route + path,
      { method: req.method, headers, body, redirect: "error" });
    if (!response.ok) return reply(response.status);
    if (req.method !== "GET") return reply(204);
    return new Response(response.body, { headers: { ...cors, "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff" } });
  } catch { return reply(502); }
});
