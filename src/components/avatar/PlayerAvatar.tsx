"use client";

import { Avatar } from "@/components/shared/Avatar";
import { useGameStore } from "@/store/game-store";
import { AvatarView } from "./AvatarView";

/** The signed-in player's avatar everywhere in the app: their custom avatar if made, else their preset. */
export function PlayerAvatar({ size = 40, className }: { size?: number; className?: string }) {
  const { avatarConfig, avatar, name } = useGameStore((s) => s.profile);
  if (avatarConfig) return <AvatarView config={avatarConfig} size={size} className={className} label={`${name}'s avatar`} />;
  return <Avatar id={avatar} size={size} className={className} />;
}
