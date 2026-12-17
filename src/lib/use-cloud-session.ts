"use client";

import { useEffect, useState } from "react";
import { watchLibrary, type CloudLibrary } from "./cloud-library";
import { cloudError, logout, pb, restore, setWritable } from "./pocketbase";
import type { RecordModel } from "pocketbase";

export function useCloudSession() {
  const [user, setUser] = useState<RecordModel | null>(null);
  const [library, setLibrary] = useState<CloudLibrary | null>(null);
  const [ready, setReady] = useState(false);
  const [inviteRequested, setInviteRequested] = useState(false);
  const [entered, setEntered] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let close: (() => void) | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    function fail(cause: unknown) {
      if (!active) return;
      setWritable(false);
      setError(cloudError(cause));
      setReady(true);
      retry ??= setTimeout(() => setAttempt(n => n + 1), 5000);
    }
    const change = () => {
      if (!active) return;
      clearTimeout(retry);
      retry = undefined;
      close?.();
      setWritable(false);
      const record = pb.authStore.record;
      setUser(record);
      setEntered(Boolean(record && sessionStorage.getItem("cinetogether.selectedUid") === record.id));
      setLibrary(old => old && old.id === record?.library ? old : null);
      if (!record) setInviteRequested(false);
      if (!record?.library) { setReady(true); setError(""); return; }
      setReady(previous => previous && sessionStorage.getItem("cinetogether.selectedUid") === record.id);
      close = watchLibrary(record.library, record.id, data => {
        if (!active) return;
        clearTimeout(retry);
        retry = undefined;
        setLibrary(data);
        setError("");
        setWritable(true);
        setReady(true);
      }, fail);
    };
    const off = pb.authStore.onChange(change);
    void restore().then(() => { if (!close) change(); }).catch(fail);
    const refresh = setInterval(() => { if (pb.authStore.token) void restore().catch(fail); }, 30 * 60_000);
    return () => { active = false; setWritable(false); clearInterval(refresh); clearTimeout(retry); off(); close?.(); };
  }, [attempt]);
  return {
    user, library, needsSetup: Boolean(user && !user.library), ready, entered, error, inviteRequested,
    clearInviteRequest: () => setInviteRequested(false),
    enter(invite = false) {
      if (!user || !library || error) return;
      sessionStorage.setItem("cinetogether.selectedUid", user.id);
      setEntered(true);
      setInviteRequested(invite);
    },
    logout,
    retry() { setError(""); setReady(false); setAttempt(n => n + 1); },
  };
}

export type CloudSession = ReturnType<typeof useCloudSession>;
