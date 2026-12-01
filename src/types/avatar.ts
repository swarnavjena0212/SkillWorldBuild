export type AvatarStyle = "cartoon3d" | "minimal" | "anime" | "pixel";
export type HairStyle = "short" | "buzz" | "bob" | "long" | "curly" | "bun" | "wavy";
export type OutfitStyle = "tee" | "hoodie" | "shirt" | "blazer";
export type Accessory = "none" | "glasses" | "headphones" | "cap" | "earrings";

/** A user's avatar. Never contains the original photo, only design choices or a generated illustration. */
export interface AvatarConfig {
  style: AvatarStyle;
  skin: string;
  hair: HairStyle;
  hairColor: string;
  outfit: OutfitStyle;
  outfitColor: string;
  background: string;
  accessory: Accessory;
  source: "designed" | "photo-illustrated" | "photo-ai";
  /** Present only when a configured AI service returned a generated illustration. */
  image?: string;
}

export const AVATAR_STYLES: { id: AvatarStyle; label: string }[] = [
  { id: "cartoon3d", label: "3D cartoon" },
  { id: "minimal", label: "Minimal illustration" },
  { id: "anime", label: "Anime-inspired" },
  { id: "pixel", label: "Pixel art" },
];
export const SKIN_TONES = ["#f6d7c3", "#f1c7a5", "#e0ac83", "#c68a62", "#a8704c", "#7a4b32"];
export const HAIR_COLORS = ["#1f1a17", "#4a2f22", "#8a5a35", "#d1a35d", "#b8452c", "#6b6f7a", "#2f3f8f"];
export const OUTFIT_COLORS = ["#7c3aed", "#2563eb", "#10b981", "#f59e0b", "#ef4444", "#0f172a", "#64748b"];
export const BACKGROUNDS = ["#ddd6fe", "#bfdbfe", "#bbf7d0", "#fde68a", "#fecaca", "#e2e8f0", "#1e1b4b"];
export const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: "short", label: "Short" },
  { id: "buzz", label: "Buzz cut" },
  { id: "bob", label: "Bob" },
  { id: "long", label: "Long" },
  { id: "wavy", label: "Wavy" },
  { id: "curly", label: "Curly" },
  { id: "bun", label: "Bun" },
];
export const OUTFITS: { id: OutfitStyle; label: string }[] = [
  { id: "tee", label: "T-shirt" },
  { id: "hoodie", label: "Hoodie" },
  { id: "shirt", label: "Shirt" },
  { id: "blazer", label: "Blazer" },
];
export const ACCESSORIES: { id: Accessory; label: string }[] = [
  { id: "none", label: "None" },
  { id: "glasses", label: "Glasses" },
  { id: "headphones", label: "Headphones" },
  { id: "cap", label: "Cap" },
  { id: "earrings", label: "Earrings" },
];

export const DEFAULT_AVATAR: AvatarConfig = {
  style: "cartoon3d",
  skin: SKIN_TONES[1],
  hair: "short",
  hairColor: HAIR_COLORS[1],
  outfit: "hoodie",
  outfitColor: OUTFIT_COLORS[0],
  background: BACKGROUNDS[0],
  accessory: "none",
  source: "designed",
};

export function randomAvatar(style: AvatarStyle = "cartoon3d"): AvatarConfig {
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];
  return {
    style,
    skin: pick(SKIN_TONES),
    hair: pick(HAIR_STYLES).id,
    hairColor: pick(HAIR_COLORS),
    outfit: pick(OUTFITS).id,
    outfitColor: pick(OUTFIT_COLORS.slice(0, 5)),
    background: pick(BACKGROUNDS.slice(0, 6)),
    accessory: pick(["none", "none", "glasses", "headphones", "earrings"] as Accessory[]),
    source: "designed",
  };
}
