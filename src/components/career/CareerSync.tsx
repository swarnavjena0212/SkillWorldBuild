"use client";

import { useEffect, useRef } from "react";
import { api } from "@/lib/api";
import { useGameStore } from "@/store/game-store";

interface Notice {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string;
}

/**
 * Moves Career Card notices (unlocks, eligibility, application status) from the server into the
 * bell. The server deduplicates and respects preferences; we mark each one delivered once shown.
 */
export function CareerSync() {
  const mode = useGameStore((s) => s.auth.mode);
  const status = useGameStore((s) => s.auth.status);
  const add = useGameStore((s) => s.addNotifications);
  const busy = useRef(false);

  useEffect(() => {
    if (status !== "authenticated" || mode !== "server") return;
    async function pull() {
      if (busy.current) return;
      busy.current = true;
      try {
        const items = await api<Notice[]>("/api/notifications");
        if (!items.length) return;
        await api("/api/notifications/delivered", { body: { ids: items.map((n) => n.id) } });
        add(items.map(({ title, body, href }) => ({ title, body, href })));
      } catch {
        /* backend unavailable: try again later */
      } finally {
        busy.current = false;
      }
    }
    void pull();
    const again = () => void pull();
    window.addEventListener("focus", again);
    window.addEventListener("ss:career", again);
    return () => {
      window.removeEventListener("focus", again);
      window.removeEventListener("ss:career", again);
    };
  }, [status, mode, add]);
  return null;
}
