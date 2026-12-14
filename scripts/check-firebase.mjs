import assert from "node:assert/strict";
import { deleteApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "firebase/auth";
import {
  collection, connectFirestoreEmulator, disableNetwork, doc, enableNetwork, getDoc, getFirestore,
  onSnapshot, runTransaction, serverTimestamp, setDoc, writeBatch,
} from "firebase/firestore";
import { connectStorageEmulator, getBytes, getStorage, ref, uploadBytes } from "firebase/storage";

const projectId = "demo-cinetogether";
const apps = [];
const code = crypto.randomUUID().replaceAll("-", "");
const libraryId = crypto.randomUUID();

async function client(label) {
  const app = initializeApp({ projectId, apiKey: "demo-key", storageBucket: `${projectId}.appspot.com` }, label);
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const storage = getStorage(app);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
  const email = `${label}-${libraryId}@example.test`;
  const { user } = await createUserWithEmailAndPassword(auth, email, "test-password");
  return { auth, email, db, storage, uid: user.uid };
}

const denied = (operation) => assert.rejects(operation, (error) => error.code === "permission-denied");
const profile = (name) => ({ name, status: "", favoriteIds: [], avatar: null, banner: null });
const entry = (client, id) => doc(client.db, "libraries", libraryId, "entries", id);

function waitForEntry(target, check) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      close();
      reject(new Error("Timed out waiting for real-time updates"));
    }, 10000);
    const close = onSnapshot(target, (snapshot) => {
      if (!check(snapshot.data())) return;
      clearTimeout(timeout);
      close();
      resolve();
    }, (error) => {
      clearTimeout(timeout);
      close();
      reject(error);
    });
  });
}

async function join(client, name) {
  await runTransaction(client.db, async (tx) => {
    const invitation = doc(client.db, "invites", code);
    const snapshot = await tx.get(invitation);
    const library = doc(client.db, "libraries", snapshot.data().libraryId);
    tx.update(library, { partnerUid: client.uid });
    tx.update(invitation, { acceptedBy: client.uid });
    tx.set(doc(client.db, "users", client.uid), { libraryId });
    tx.set(doc(library, "profiles", client.uid), profile(name));
  });
}

try {
  const [owner, partner, stranger] = await Promise.all([client("owner"), client("partner"), client("stranger")]);
  const library = doc(owner.db, "libraries", libraryId);
  const batch = writeBatch(owner.db);
  batch.set(library, { ownerUid: owner.uid, partnerUid: null, mode: "solo", inviteId: null, tonightId: null });
  batch.set(doc(owner.db, "users", owner.uid), { libraryId });
  batch.set(doc(library, "profiles", owner.uid), profile("Owner"));
  await batch.commit();
  await setDoc(entry(owner, "m-1"), { status: "want", addedAt: Date.now() });

  const invite = writeBatch(owner.db);
  invite.set(doc(owner.db, "invites", code), { libraryId, createdAt: serverTimestamp(), acceptedBy: null });
  invite.update(library, { mode: "duo", inviteId: code });
  await invite.commit();

  await denied(getDoc(entry(stranger, "m-1")));
  await denied(setDoc(doc(stranger.db, "users", stranger.uid), { libraryId }));
  await join(partner, "Partner");
  await denied(join(stranger, "Stranger"));
  assert.equal((await getDoc(entry(partner, "m-1"))).data().status, "want");

  const received = waitForEntry(entry(owner, "m-2"), (data) => data?.status === "want");
  await Promise.all([received, setDoc(entry(partner, "m-2"), { status: "want", addedAt: Date.now() })]);
  await Promise.all([
    setDoc(entry(owner, "m-2"), { scores: { [owner.uid]: 8 } }, { merge: true }),
    setDoc(entry(partner, "m-2"), { scores: { [partner.uid]: 9 } }, { merge: true }),
  ]);
  assert.deepEqual((await getDoc(entry(owner, "m-2"))).data().scores, { [owner.uid]: 8, [partner.uid]: 9 });
  await denied(setDoc(entry(partner, "m-2"), { scores: { [owner.uid]: 3 } }, { merge: true }));
  await denied(setDoc(doc(partner.db, "libraries", libraryId, "profiles", owner.uid), profile("Other")));
  await setDoc(doc(collection(library, "collections"), "test"), {
    title: "Test", description: "", movieIds: ["m-2"], createdAt: Date.now(),
  });
  assert.deepEqual((await getDoc(doc(partner.db, "libraries", libraryId, "collections", "test"))).data().movieIds, ["m-2"]);

  await disableNetwork(partner.db);
  const localPending = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { close(); reject(new Error("No offline write observed")); }, 10000);
    const close = onSnapshot(entry(partner, "m-3"), { includeMetadataChanges: true }, (snap) => {
      if (!snap.metadata.hasPendingWrites || snap.data()?.status !== "want") return;
      clearTimeout(timeout);
      close();
      resolve();
    });
  });
  const queued = setDoc(entry(partner, "m-3"), { status: "want", addedAt: Date.now() });
  await localPending;
  const synchronized = waitForEntry(entry(owner, "m-3"), (data) => data?.status === "want");
  await enableNetwork(partner.db);
  await Promise.all([queued, synchronized]);

  const path = `profiles/${libraryId}/${owner.uid}/avatar/${crypto.randomUUID().replaceAll("-", "")}`;
  await uploadBytes(ref(owner.storage, path), Uint8Array.of(1, 2, 3), { contentType: "image/png" });
  assert.equal((await getBytes(ref(partner.storage, path))).byteLength, 3);
  await assert.rejects(getBytes(ref(stranger.storage, path)), { code: "storage/unauthorized" });
  await setDoc(library, { tonightId: "m-2" }, { merge: true });
  await sendPasswordResetEmail(partner.auth, partner.email);
  await signOut(partner.auth);
  const login = await signInWithEmailAndPassword(partner.auth, partner.email, "test-password");
  assert.equal(login.user.uid, partner.uid);
  const account = await getDoc(doc(partner.db, "users", partner.uid));
  assert.equal(account.data().libraryId, libraryId);
  assert.equal((await getDoc(doc(partner.db, "libraries", libraryId))).data().tonightId, "m-2");
  assert.deepEqual((await getDoc(entry(partner, "m-2"))).data().scores, { [owner.uid]: 8, [partner.uid]: 9 });
  console.log("Firebase emulator checks passed");
} finally {
  await Promise.all(apps.map(deleteApp));
}
