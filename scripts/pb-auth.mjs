import {fixture,register,post} from "./pb-fixture.mjs";
import assert from "node:assert/strict";
const {client,stop}=await fixture();
const a=client(), b=client(), password=crypto.randomUUID();
try {
  await register(a,"first",password);
  await assert.rejects(register(b,"first",password));
  await register(b,"second",password);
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
