import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { connectStorageEmulator, getStorage } from "firebase/storage";

const options = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
};

export const firebaseEnabled = Boolean(options.apiKey && options.projectId && options.appId);
let services: ReturnType<typeof initialize> | undefined;

function initialize() {
  const app = initializeApp(options);
  const auth = getAuth(app);
  auth.languageCode = "ru";
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  const storage = options.storageBucket ? getStorage(app) : null;
  if (process.env.NEXT_PUBLIC_FIREBASE_USE_EMULATORS === "true") {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
    if (storage) connectStorageEmulator(storage, "127.0.0.1", 9199);
  }
  return { auth, db, storage };
}

export function firebase() {
  return services ??= initialize();
}

export function firebaseError(error: unknown): string {
  const code = typeof error === "object" && error && "code" in error ? error.code : "";
  switch (code) {
    case "auth/invalid-email": return "Проверьте никнейм или адрес почты.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found": return "Проверьте никнейм и пароль.";
    case "auth/email-already-in-use": return "Этот никнейм занят. Выберите другой или войдите.";
    case "auth/weak-password": return "Выберите пароль длиной от 6 символов.";
    case "auth/too-many-requests": return "Слишком много попыток. Попробуйте позже.";
    case "auth/network-request-failed":
    case "unavailable": return "Нет связи с Firebase. Проверьте подключение.";
    case "permission-denied": return "Firebase отклонил запрос. Проверьте права доступа и срок приглашения.";
    default: return error instanceof Error && !code ? error.message : "Не удалось выполнить запрос к Firebase.";
  }
}
