import { Crown, Flame, Hammer, Home, Link2, ShieldCheck, Sigma, Sparkles, Target, Trophy, Umbrella } from "lucide-react";
import type { BadgeIcon } from "@/data/badges";
import { cn } from "@/lib/utils";

const ICONS = { spark: Sparkles, flame: Flame, link: Link2, sigma: Sigma, home: Home, shield: ShieldCheck, trophy: Trophy, crown: Crown, hammer: Hammer, umbrella: Umbrella, target: Target };

/** Hexagonal badge medallion. */
export function BadgeGlyph({ icon, color, size = 48, locked, className }: { icon: BadgeIcon; color: string; size?: number; locked?: boolean; className?: string }) {
  const Icon = ICONS[icon];
  return (
    <span className={cn("relative grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      <svg viewBox="0 0 48 48" width={size} height={size} className="absolute inset-0">
        <path d="M24 2l19 11v22L24 46 5 35V13z" fill={locked ? "#d7dceb" : color} />
        <path d="M24 2l19 11v22L24 46z" fill="#000" opacity={0.12} />
        <path d="M24 7l15 8.7v16.6L24 41 9 32.3V15.7z" fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={1.5} />
      </svg>
      <Icon className="relative text-white" style={{ width: size * 0.42, height: size * 0.42 }} strokeWidth={2.4} />
    </span>
  );
}
