import { CloudLightning, Mountain, Snowflake, Sparkles } from "lucide-react";
import type { CalamityType } from "@/types/game";

const ICONS = { storm: CloudLightning, earthquake: Mountain, blizzard: Snowflake, meteor: Sparkles };

export function CalamityIcon({ type, className = "h-5 w-5" }: { type: CalamityType; className?: string }) {
  const Icon = ICONS[type];
  return <Icon className={className} />;
}
