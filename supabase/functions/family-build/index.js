import { createRemoteJWKSet, jwtVerify } from "npm:jose@6";
const issuer = "https://token.actions.githubusercontent.com";
const keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks"));
const repositories = new Map([
  ["nukiwastaken/CineTogetherWindows", "1496632058"],
  ["nukiwastaken/CineTogether", "1496304941"],
]);

Deno.serve(async (req) => {
  const deny = () => new Response(null, {status:403});
  if (req.method !== "POST") return deny();
  try {
    const {payload: p} = await jwtVerify(req.headers.get("x-workflow-token") ?? "", keys, {
      issuer, audience: "cinetogether-family-build", algorithms: ["RS256"], maxTokenAge: "5m",
    });
    if (!repositories.has(p.repository) || repositories.get(p.repository) !== p.repository_id ||
        p.repository_visibility !== "private" || p.ref !== "refs/heads/main" ||
        p.workflow_ref !== p.repository + "/.github/workflows/desktop.yml@refs/heads/main" ||
        !["push", "workflow_dispatch"].includes(p.event_name)) return deny();
    const key = Deno.env.get("CINETOG_FAMILY_TMDB");
    if (!key) return deny();
    return new Response(key, {headers: {"Cache-Control":"no-store", "Content-Type":"text/plain"}});
  } catch { return deny(); }
});
