"use client";

import { useSyncExternalStore } from "react";
import { pb } from "./pocketbase";

const subscribeAuth = (notify: () => void) => pb.authStore.onChange(notify);
export const progressUser = () => pb.authStore.isValid ? pb.authStore.record?.id : undefined;

export function useProgressUser() {
  return useSyncExternalStore(subscribeAuth, progressUser, () => undefined);
}
