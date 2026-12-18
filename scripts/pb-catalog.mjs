import {fixture,register,post} from "./pb-fixture.mjs";
import {createServer} from "node:http";
import {once} from "node:events";
import assert from "node:assert/strict";
import {build} from "esbuild";
const {client,stop}=await fixture(18091);
let hits=0;
const mock=createServer((req,res)=>{
  hits++;
  assert.equal(req.headers.authorization,"Bearer fixture");
  assert.match(req.url,/language=ru-RU&include_adult=false/);
  res.writeHead(req.url.startsWith("/movie/404?")?404:200,{"content-type":"application/json"});
  res.end(JSON.stringify({genres:[{id:1,name:"test"}]}))
});
try {
  mock.listen(18092,"127.0.0.1");await once(mock,"listening");
  const pb=client();
  await assert.rejects(post(pb,"tmdb",{path:"/genre/movie/list",params:{}}),{status:401});
  await register(pb,"catalog",crypto.randomUUID());
  const built=await build({stdin:{contents:'export {tmdbRequest} from "./src/desktop/tmdb-transport";export {pb} from "./src/lib/pocketbase";',resolveDir:process.cwd()},bundle:true,format:"esm",platform:"node",write:false,define:{"process.env.NEXT_PUBLIC_POCKETBASE_URL":JSON.stringify(pb.baseURL)}});
  const mod=await import("data:text/javascript;base64,"+Buffer.from(built.outputFiles[0].contents).toString("base64"));
  mod.pb.authStore.save(pb.authStore.token,pb.authStore.record);
  for(let i=0;i<2;i++)assert.equal((await mod.tmdbRequest("/genre/movie/list",{})).genres[0].id,1);
  assert.equal(hits,1);
  await assert.rejects(mod.tmdbRequest("/movie/404",{}),{code:"not_found"});
  for(const [path,params] of [["/search/movie",{query:"test",page:501}],["/movie/1",{api_key:"x"}],["https://example.org",{}],["/movie/1/../2",{}]])
    await assert.rejects(post(pb,"tmdb",{path,params}),{status:400});
  assert.equal(hits,2);
  const other=client();
  await register(other,"catalog2",crypto.randomUUID());
  const movie=(user,id)=>post(user,"tmdb",{path:"/movie/"+id,params:{}});
  // Two cached/uncached genre calls and one 404 have already consumed three slots.
  for(let i=1;i<=116;i++) await movie(pb,i);
  const burst=await Promise.allSettled([movie(pb,117),movie(pb,118)]);
  assert.equal(burst.filter(r=>r.status==="fulfilled").length,1);
  assert.equal(burst.find(r=>r.status==="rejected").reason.status,429);
  assert.equal(hits,119);
  for(let i=201;i<=281;i++) await movie(other,i);
  assert.equal(hits,200);
  await assert.rejects(movie(other,282),{status:429});
  await movie(other,281); // Last response is still cached despite global saturation.
  assert.equal(hits,200);
  console.log("Per-user limit, global limit and cached reads OK");
  console.log("Desktop -> PocketBase -> local TMDB fixture OK")
} finally {mock.close();await stop()}
