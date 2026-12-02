"use client";

import { forwardRef } from "react";
import { AvatarView } from "@/components/avatar/AvatarView";
import { Avatar } from "@/components/shared/Avatar";
import type { AvatarConfig } from "@/types/avatar";
import { cn } from "@/lib/utils";

export type CardTheme = "classic" | "silver" | "gold" | "platinum" | "quantum";
export type CardFinish = "matte" | "gloss" | "holo";

export interface CardFace {
  display_name: string;
  handle: string;
  number: string;
  tier_name: string;
  since?: number;
  level?: number;
  skill_tier?: string;
  missions?: number;
  verified?: number;
}

const TIER_WORD: Record<string, string> = { none: "Not started", practised: "Practised", demonstrated: "Demonstrated", project_proven: "Project-proven" };

/**
 * The SkillProof Card face. An achievement badge, deliberately unlike a payment card: no network
 * logos, no card-style number, and a "not a payment card" label. Sizes scale with the card width
 * (container query units), so it renders identically in the studio, on profiles and in exports.
 */
export const SkillProofCard = forwardRef<HTMLDivElement, { face: CardFace; theme: CardTheme; finish: CardFinish; avatar?: AvatarConfig | null; tilt?: boolean; className?: string }>(function SkillProofCard({ face, theme, finish, avatar, tilt = true, className }, ref) {
  const light = theme === "silver" || theme === "gold" || theme === "platinum";
  const line1 = [face.level !== undefined ? `SQL level ${face.level}` : null, face.skill_tier ? TIER_WORD[face.skill_tier] ?? face.skill_tier : null].filter(Boolean).join(" · ");
  const line2 = [face.missions !== undefined ? `${face.missions} mission${face.missions === 1 ? "" : "s"}` : null, face.verified !== undefined ? `${face.verified} verified` : null, face.since ? `since ${face.since}` : null].filter(Boolean).join(" · ");
  return (
    <div ref={ref} className={cn("sp-card", `sp-${theme}`, tilt && "tilt", className)} role="img" aria-label={`${face.tier_name} SkillProof card for ${face.display_name}. Not a payment card.`}>
      {finish === "gloss" && <div className="sp-layer sp-sheen" />}
      {finish === "holo" && <div className="sp-layer sp-holo" />}
      <div className="sp-content">
        <div className="flex items-start justify-between">
          <div className="font-display font-semibold leading-none" style={{ fontSize: "5cqw" }}>
            SkillSprint
            <span className="mt-[0.6cqw] block font-sans font-bold tracking-[0.22em] opacity-75" style={{ fontSize: "2.6cqw" }}>
              SKILLPROOF
            </span>
          </div>
          <div className="text-right">
            <span className="block font-bold uppercase tracking-[0.22em] opacity-90" style={{ fontSize: "3.2cqw" }}>
              {face.tier_name}
            </span>
            <span className="mt-[1.4cqw] block tracking-wider opacity-60" style={{ fontSize: "2.4cqw" }}>
              NOT A PAYMENT CARD
            </span>
          </div>
        </div>
        <div className="sp-chip mt-[3.4cqw]" aria-hidden />
        <p className="mt-[3.4cqw] font-mono tracking-[0.18em]" style={{ fontSize: "4.3cqw" }}>
          {face.number}
        </p>
        <div className="mt-auto flex items-end gap-[3cqw]">
          <span className={cn("shrink-0 overflow-hidden rounded-full", light ? "ring-2 ring-black/15" : "ring-2 ring-white/60")} style={{ width: "13cqw", height: "13cqw" }}>
            {avatar ? <AvatarView config={avatar} size={200} className="h-full w-full" /> : <Avatar id="nova" size={200} className="h-full w-full" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold leading-tight" style={{ fontSize: "4.4cqw" }}>
              {face.display_name}
            </span>
            <span className="block truncate opacity-75" style={{ fontSize: "2.9cqw" }}>
              skillproof/{face.handle}
            </span>
          </span>
          {(line1 || line2) && (
            <span className="shrink-0 text-right leading-snug opacity-90" style={{ fontSize: "2.9cqw" }}>
              {line1 && <b className="block font-bold">{line1}</b>}
              {line2 && <span className="block">{line2}</span>}
            </span>
          )}
        </div>
      </div>
    </div>
  );
});
