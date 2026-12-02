"use client";

import { useEffect, useRef } from "react";
import { resumeSync, saveWorld } from "@/lib/game-sync";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";

/** Saves the player's world to the server shortly after it changes, and when the tab is hidden. */
export function GameSync() {
  const toast = useUi((u) => u.toast);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    void resumeSync().then((r) => {
      if (r === "loaded") toast({ tone: "info", title: "Loaded your latest progress", body: "Your world was updated on another device." });
    });
    const flush = async () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      const r = await saveWorld();
      if (r === "conflict") toast({ tone: "info", title: "Loaded your latest progress", body: "Your world was updated on another tab or device." });
    };
    const unsub = useGameStore.subscribe((s, prev) => {
      // Only world changes trigger a save (not auth changes like sign-out).
      if (s.auth !== prev.auth) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 1500);
    });
    const onHide = () => {
      if (document.visibilityState === "hidden" && timer.current) void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      unsub();
      document.removeEventListener("visibilitychange", onHide);
      if (timer.current) void flush();
    };
  }, [toast]);
  return null;
}
