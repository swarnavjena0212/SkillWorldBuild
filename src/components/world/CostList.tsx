import type { Cost, ResourceKey, Resources } from "@/types/game";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { cn } from "@/lib/utils";

/** Shows a cost; any resource the player can't cover is highlighted with the shortfall. */
export function CostList({ cost, have, size = "md" }: { cost: Cost; have: Resources; size?: "sm" | "md" }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {(Object.keys(cost) as ResourceKey[]).map((k) => {
        const need = cost[k] ?? 0;
        const short = have[k] < need;
        return (
          <span
            key={k}
            className={cn(
              "inline-flex items-center gap-1 rounded-full font-bold tabular-nums",
              size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm",
              short ? "bg-rose-50 text-rose-600 ring-1 ring-rose-200" : "bg-surface text-ink",
            )}
            title={short ? `Need ${need - have[k]} more ${k}` : undefined}
          >
            <ResourceIcon kind={k} size={size === "sm" ? 13 : 15} />
            {need}
          </span>
        );
      })}
    </span>
  );
}
