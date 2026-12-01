"use client";

import { CloudLightning, FolderCheck, Hammer, Medal, Swords, Trophy, Wrench } from "lucide-react";
import type { ActivityItem, ActivityKind } from "@/types/game";
import { ResourceIcon } from "./ResourceIcon";
import { cn, timeAgo } from "@/lib/utils";

const META: Record<ActivityKind, { icon: typeof Swords; cls: string }> = {
  challenge: { icon: Swords, cls: "bg-violet-100 text-violet-600" },
  upgrade: { icon: Hammer, cls: "bg-amber-100 text-amber-700" },
  achievement: { icon: Medal, cls: "bg-gold-200 text-gold-600" },
  league: { icon: Trophy, cls: "bg-sky-100 text-sky-600" },
  calamity: { icon: CloudLightning, cls: "bg-slate-200 text-slate-700" },
  repair: { icon: Wrench, cls: "bg-emerald-100 text-emerald-600" },
  project: { icon: FolderCheck, cls: "bg-emerald-100 text-emerald-700" },
};

export function ActivityFeed({ items, limit = 6 }: { items: ActivityItem[]; limit?: number }) {
  if (!items.length) return <p className="py-6 text-center text-sm text-muted">Nothing yet. Solve your first challenge!</p>;
  return (
    <ul className="space-y-1">
      {items.slice(0, limit).map((a) => {
        const m = META[a.kind];
        return (
          <li key={a.id} className="flex items-start gap-3 rounded-2xl p-2 hover:bg-surface">
            <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", m.cls)}>
              <m.icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold leading-snug text-ink">{a.title}</p>
              <p className="text-xs text-muted">
                {a.detail ? `${a.detail} · ` : ""}
                {timeAgo(a.at)}
              </p>
            </div>
            {a.reward && (
              <div className="flex shrink-0 flex-wrap justify-end gap-1.5 text-xs font-bold">
                {(["xp", "wood", "stone", "gold"] as const).map((k) =>
                  a.reward?.[k] ? (
                    <span key={k} className="flex items-center gap-0.5">
                      <ResourceIcon kind={k} size={13} />+{a.reward[k]}
                    </span>
                  ) : null,
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
