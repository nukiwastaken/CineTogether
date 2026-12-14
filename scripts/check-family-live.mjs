// Explicit, opt-in live test. Firestore rules retain the isolated test library.
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { initializeApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, deleteUser, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getFirestore, writeBatch, updateDoc, terminate } from "firebase/firestore";
import { accountLogin, profileLabel } from "../src/lib/account-name.ts";
if (!process.argv.includes("--live")) throw Error("Run only with --live and --env-file=.env.production");
const app = initializeApp({apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY, projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID});
const auth = getAuth(app);
const db = getFirestore(app);
const nick = "ct_" + randomBytes(7).toString("hex");
const password = randomBytes(32).toString("hex");
const libraryId = randomBytes(10).toString("hex");
const url = new URL("/functions/v1/profile-media",process.env.NEXT_PUBLIC_SUPABASE_URL);
const file = Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA","base64");
let user, profile;
const paths = [];
async function media(method, path, uid = user.uid) {
  url.searchParams.set("path",path);
  return fetch(url,{method,headers:{"X-User":uid,"X-Firebase-Token":"Bearer "+await user.getIdToken(),"Content-Type":"image/webp"},body:method === "POST" ? file : undefined,redirect:"error"});
}
try {
  user = (await createUserWithEmailAndPassword(auth,accountLogin(nick,true),password)).user;
  console.log("Firebase sign-up OK");
  await signOut(auth);
  user = (await signInWithEmailAndPassword(auth,accountLogin("@"+nick.toUpperCase(),false),password)).user;
  const uid = user.uid;
  const batch = writeBatch(db);
  const library = doc(db,"libraries",libraryId);
  profile = doc(library,"profiles",uid);
  batch.set(library,{mode:"solo",ownerUid:uid,partnerUid:null,inviteId:null,tonightId:null});
  batch.set(doc(db,"users",uid),{libraryId});
  batch.set(profile,{name:profileLabel("Проверка",user.email),status:"",favoriteIds:[],avatar:null,banner:null});
  await batch.commit();
  console.log("Firestore profile OK");
  for (const kind of ["avatar","banner"]) {
    const path = ["profiles",libraryId,uid,kind,randomBytes(16).toString("hex")].join("/");
    assert.equal((await media("POST",path)).status,204);
    paths.push(path);
    await updateDoc(profile,{[kind]:path});
    const result = await media("GET",path);
    assert.equal(result.status,200);
    assert.deepEqual(Buffer.from(await result.arrayBuffer()),file);
    assert.equal((await media("DELETE",path)).status,409);
    assert.equal((await media("GET",path,"wrongUid")).status,403);
    assert.equal((await fetch(url)).status,403);
    console.log(kind,"read and access checks OK");
  }
} catch (e) { console.error(e.code || e.name,e.actual,e.expected);process.exitCode=1; }
finally {
  try {
    if (paths.length) {
      await updateDoc(profile,{avatar:null,banner:null});
      for (const path of paths) assert.equal((await media("DELETE",path)).status,204);
      console.log("Deleted test images");
    }
  } finally {
    if (auth.currentUser) { await deleteUser(auth.currentUser); console.log("Deleted test login"); }
    await terminate(db);
  }
}
