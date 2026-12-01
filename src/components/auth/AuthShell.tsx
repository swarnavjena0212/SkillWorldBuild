"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { IsoWorld } from "@/components/world/IsoWorld";
import { backendHealth } from "@/lib/api";

const SHOWCASE = { foundation: 2, walls: 2, roof: 2, windows: 1, garden: 2, fence: 1, furniture: 1, workshop: 0 };

export function useBackendMode() {
  const [mode, setMode] = useState<"checking" | "server" | "local">("checking");
  useEffect(() => {
    let alive = true;
    backendHealth().then((h) => alive && setMode(h ? "server" : "local"));
    return () => {
      alive = false;
    };
  }, []);
  return mode;
}

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const mode = useBackendMode();
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Logo />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-4xl font-bold tracking-[-0.02em] text-ink">{title}</h1>
          <p className="mt-2 text-muted">{subtitle}</p>
          {mode === "local" && (
            <p className="mt-5 flex gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <b>Development mode:</b> the SkillSprint server isn&apos;t running, so accounts are stored only in this browser (passwords are hashed, but this is not production-secure).
              </span>
            </p>
          )}
          <div className="mt-7">{children}</div>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-[#f3f1fb] lg:block">
        <div className="absolute inset-10 overflow-hidden rounded-[32px] shadow-[0_30px_70px_-30px_rgba(23,26,61,0.45)]">
          <IsoWorld buildings={SHOWCASE} view="focus" className="h-full" />
        </div>
        <div className="absolute inset-x-10 bottom-10 rounded-b-[32px] bg-gradient-to-t from-night-950/85 to-transparent p-8 pt-24 text-white">
          <p className="font-display text-2xl font-semibold leading-snug">&ldquo;I practised joins to finish my porch. Then I used them at work the next day.&rdquo;</p>
          <p className="mt-2 text-sm text-white/70">Hana S. · Gold league, SQL Intermediate</p>
        </div>
      </div>
    </div>
  );
}

export const inputCls = (invalid: boolean) =>
  `h-12 w-full rounded-2xl border bg-white px-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-muted/60 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15 ${invalid ? "border-rose-400" : "border-line"}`;

export function FieldError({ msg }: { msg?: string }) {
  return msg ? (
    <span className="mt-1.5 block text-sm font-medium text-rose-600" role="alert">
      {msg}
    </span>
  ) : null;
}
