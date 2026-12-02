"use client";

import { useEffect, useRef } from "react";
import { api } from "@/lib/api";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";

interface Grant {
  id: string;
  title: string;
  source_type: string;
  xp: number;
  wood: number;
  stone: number;
  gold: number;
  league_points: number;
}

/**
 * Pulls rewards the server decided (missions, battles, team challenges, interviews) into the
 * player's world. Grants are claimed on the server first and only the claimed ones are applied,
 * so a reward can never be applied twice, even across tabs.
 */
export function RewardSync() {
  const mode = useGameStore((s) => s.auth.mode);
  const status = useGameStore((s) => s.auth.status);
  const apply = useGameStore((s) => s.applyServerRewards);
  const toast = useUi((u) => u.toast);
  const busy = useRef(false);

  useEffect(() => {
    if (status !== "authenticated" || mode !== "server") return;
    async function sync() {
      if (busy.current) return;
      busy.current = true;
      try {
        const pending = await api<Grant[]>("/api/rewards/pending");
        if (!pending.length) return;
        const claimed = await api<Grant[]>("/api/rewards/claim", { body: { ids: pending.map((g) => g.id) } });
        apply(claimed);
        const xp = claimed.reduce((a, g) => a + g.xp, 0);
        if (claimed.length) toast({ tone: "reward", title: claimed.length === 1 ? claimed[0].title : `${claimed.length} rewards added`, body: `+${xp} XP and resources are now in your world.` });
      } catch {
        /* backend unavailable: try again on the next event */
      } finally {
        busy.current = false;
      }
    }
    void sync();
    const onFocus = () => void sync();
    window.addEventListener("ss:rewards", onFocus);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("ss:rewards", onFocus);
      window.removeEventListener("focus", onFocus);
    };
  }, [status, mode, apply, toast]);
  return null;
}
