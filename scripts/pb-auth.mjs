import {fixture,register,post,issue} from "./pb-fixture.mjs";
import {DatabaseSync} from "node:sqlite";
import {createHash} from "node:crypto";
import {copyFileSync,mkdtempSync} from "node:fs";
import {resolve} from "node:path";
import assert from "node:assert/strict";
const {client,stop,dir}=await fixture();
const a=client(), b=client(), password=crypto.randomUUID();
try {
  await register(a,"first",password);
  const signup=(username,registrationCode)=>post(b,"register",{username,password,registrationCode});
  const hash=code=>createHash("sha256").update(code).digest("hex");
  await assert.rejects(signup("missing"),{status:403});
  await assert.rejects(b.collection("users").create({username:"bypass",password,passwordConfirm:password}),{status:403});
  await assert.rejects(a.collection("registration_invites").create({codeHash:hash(password),expiresAt:new Date().toISOString()}),{status:403});
  await assert.rejects(a.collection("registration_invites").getFullList(),{status:403});
  const expired=issue(b), revoked=issue(b);
  const db=new DatabaseSync(dir+"/data.db");
  try {
    assert.equal(db.prepare("UPDATE registration_invites SET expiresAt='2000-01-01 00:00:00.000Z' WHERE codeHash=?").run(hash(expired)).changes,1);
    assert.equal(db.prepare("UPDATE registration_invites SET revoked=1 WHERE codeHash=?").run(hash(revoked)).changes,1);
  } finally {db.close()}
  await assert.rejects(signup("expired",expired),{status:403});
  await assert.rejects(signup("revoked",revoked),{status:403});
  const valid=issue(b);
  await assert.rejects(signup("first",valid),{status:400});
  await signup("second",valid);
  await assert.rejects(signup("replay",valid),{status:403});
  const race=issue(b);
  const results=await Promise.allSettled([signup("race_a",race),signup("race_b",race)]);
  assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
  assert.equal(results.find(r=>r.status==="rejected").reason.status,403);
  await b.collection("users").authWithPassword("second",password);
  console.log("Registration, rollback, access rules, expiry, revocation, replay and race OK");
  const {id}=await post(a,"join",{mode:"solo",name:"Первый"});
  await a.collection("users").authRefresh();
  assert.equal((await a.collection("libraries").getOne(id)).mode,"solo");
  await assert.rejects(b.collection("libraries").getOne(id));
  await assert.rejects(b.collection("users").update(b.authStore.record.id,{library:id}));
  const {code}=await post(a,"invite",{library:id});
  await post(b,"join",{code,mode:"duo",name:"Второй"});
  await b.collection("users").authRefresh();
  assert.equal((await b.collection("profiles").getFullList()).length,2);
  console.log("Auth, isolation and join OK")
} finally {await stop()}

// Seed a real account against the original schema, then upgrade the same database.
const legacy=mkdtempSync(resolve("server/test-migrations-"));
const copy=file=>copyFileSync("server/pb_migrations/"+file,legacy+"/"+file);
copy("1797000000_library.js");
const old=await fixture(18094,legacy);
const existing=old.client();
try {
  const db=new DatabaseSync(old.dir+"/data.db");
  const source=new DatabaseSync(dir+"/data.db",{readOnly:true});
  try {
    const row=source.prepare("SELECT id, username, password, tokenKey FROM users WHERE username='first'").get();
    db.prepare("INSERT INTO users (id,username,password,tokenKey,email) VALUES (?,?,?,?,?)").run(row.id,row.username,row.password,row.tokenKey,"legacy@example.invalid");
  } finally {db.close();source.close()}
  await existing.collection("users").authWithPassword("first",password);
} finally {await old.stop()}
copy("1797000001_registration_invites.js");
await old.start();
try {
  await existing.collection("users").authRefresh();
  await existing.collection("users").authWithPassword("first",password);
  assert.equal(existing.authStore.record.username,"first");
  const full=new DatabaseSync(old.dir+"/data.db");
  try {
    const insert=full.prepare("INSERT INTO users (id,username,password,tokenKey,email) VALUES (?,?,?,?,?)");
    for(let i=1;i<20;i++) insert.run(String(i).padStart(15,"0"),"test"+i,"disabled",crypto.randomUUID(),"test"+i+"@example.invalid");
    const registrationCode=issue(existing);
    await assert.rejects(post(old.client(),"register",{username:"overflow",password,registrationCode}),{status:403});
    assert.equal(full.prepare("SELECT count(*) AS n FROM users").get().n,20);
    assert.equal(full.prepare("SELECT usedAt FROM registration_invites").get().usedAt,"");
  } finally {full.close()}
  console.log("20-user cap leaves invitation unused");
  console.log("Pre-migration login and session refresh OK");
} finally {await old.stop()}
