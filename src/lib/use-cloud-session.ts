"use client";

import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { watchAccount, watchLibrary, type CloudLibrary } from "./cloud-library";
import { firebase, firebaseEnabled, firebaseError } from "./firebase";

export function useCloudSession() {
  const [user, setUser] = useState<User | null>(null);
  const [library, setLibrary] = useState<CloudLibrary | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [ready, setReady] = useState(!firebaseEnabled);
  const [inviteRequested, setInviteRequested] = useState(false);
  const [entered, setEntered] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!firebaseEnabled) return;
    let closeAccount: (() => void) | undefined;
    let closeLibrary: (() => void) | undefined;
    let active = true;
    const fail = (cause: unknown) => {
      if (!active) return;
      setError(firebaseError(cause));
      setReady(true);
    };
    let closeAuth: (() => void) | undefined;
    try {
      closeAuth = onAuthStateChanged(firebase().auth, (current) => {
        closeAccount?.();
        closeLibrary?.();
        closeLibrary = undefined;
        setUser(current);
        setLibrary(null);
        setNeedsSetup(false);
        setError("");
        setReady(!current);
        setEntered(Boolean(current && sessionStorage.getItem("cinetogether.selectedUid") === current.uid));
        if (!current) return;
        let subscribedId: string | null = null;
        closeAccount = watchAccount(current.uid, (id) => {
          if (!id) {
            setNeedsSetup(true);
            setReady(true);
            return;
          }
          setNeedsSetup(false);
          if (subscribedId === id) return;
          subscribedId = id;
          closeLibrary?.();
          closeLibrary = watchLibrary(id, current.uid, (data) => {
            setLibrary(data);
            setReady(true);
          }, fail);
        }, fail);
      }, fail);
    } catch (cause) {
      fail(cause);
    }
    return () => {
      active = false;
      closeAuth?.();
      closeAccount?.();
      closeLibrary?.();
    };
  }, [attempt]);

  return {
    user, library, needsSetup, ready, entered, error, inviteRequested,
    clearInviteRequest: () => setInviteRequested(false),
    enter(invite = false) {
      if (!user || !library) return;
      sessionStorage.setItem("cinetogether.selectedUid", user.uid);
      setEntered(true);
      setInviteRequested(invite);
    },
    async logout() {
      await signOut(firebase().auth);
      sessionStorage.removeItem("cinetogether.selectedUid");
      setEntered(false);
    },
    retry() {
      setError("");
      setReady(false);
      setAttempt((value) => value + 1);
    },
  };
}

export type CloudSession = ReturnType<typeof useCloudSession>;
