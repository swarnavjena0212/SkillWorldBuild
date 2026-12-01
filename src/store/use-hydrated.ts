"use client";

import { useSyncExternalStore } from "react";
import { useGameStore } from "./game-store";

const subscribe = (cb: () => void) => useGameStore.persist.onFinishHydration(cb);

/**
 * localStorage is only readable in the browser. The server snapshot is always `false`,
 * so the first client render matches the server; then the saved world swaps in.
 */
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => useGameStore.persist.hasHydrated(), () => false);
}
