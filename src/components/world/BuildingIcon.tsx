import { AppWindow, BrickWall, Fence, Flower2, Hammer, House, Layers, TowerControl } from "lucide-react";
import type { BuildingId } from "@/types/game";

const ICONS: Record<BuildingId, typeof House> = {
  foundation: Layers,
  walls: BrickWall,
  roof: House,
  windows: AppWindow,
  garden: Flower2,
  fence: Fence,
  tower: TowerControl,
  workshop: Hammer,
};

const COLORS: Record<BuildingId, string> = {
  foundation: "bg-stone-200 text-stone-700",
  walls: "bg-amber-100 text-amber-700",
  roof: "bg-rose-100 text-rose-600",
  windows: "bg-sky-100 text-sky-600",
  garden: "bg-emerald-100 text-emerald-600",
  fence: "bg-orange-100 text-orange-700",
  tower: "bg-indigo-100 text-indigo-600",
  workshop: "bg-violet-100 text-violet-600",
};

export function BuildingIcon({ id, className = "h-11 w-11" }: { id: BuildingId; className?: string }) {
  const Icon = ICONS[id];
  return (
    <span className={`grid shrink-0 place-items-center rounded-2xl ${COLORS[id]} ${className}`}>
      <Icon className="h-5 w-5" />
    </span>
  );
}
