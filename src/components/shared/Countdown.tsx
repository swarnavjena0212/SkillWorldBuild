"use client";

import { useEffect, useState } from "react";
import { formatCountdown, weekBounds } from "@/lib/league";

/** Time left in the weekly league. Only rendered after hydration, so reading the clock is safe. */
export function Countdown({ className }: { className?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <span className={className}>{formatCountdown(weekBounds(now).end - now)}</span>;
}

export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
