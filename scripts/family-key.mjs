import {writeFileSync} from "node:fs";
const env = process.env;
const tokenUrl = new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL);
tokenUrl.searchParams.set("audience", "cinetogether-family-build");
const response = await fetch(tokenUrl, {
  headers: {authorization: "Bearer " + env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}, redirect: "error"
});
if (!response.ok) throw Error("GitHub OIDC unavailable");
const {value} = await response.json();
const url = new URL("/functions/v1/family-build", env.NEXT_PUBLIC_SUPABASE_URL);
const request = await fetch(url, {method: "POST", headers: {"x-workflow-token": value},redirect: "error"});
if (!request.ok) throw Error("Family build authorization failed: " + request.status);
const key = (await request.text()).trim();
if (!/^[a-f0-9]{32}$/i.test(key)) throw Error("Invalid catalog credential");
console.log("::add-mask::" + key);
writeFileSync(env.CINETOGETHER_FAMILY_KEY_FILE, key, {mode:0o600, flag:"wx"});
