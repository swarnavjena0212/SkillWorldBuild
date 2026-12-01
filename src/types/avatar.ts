export type AvatarStyle = "cartoon3d" | "minimal" | "anime" | "pixel";
export type HairStyle = "short" | "sidepart" | "spiky" | "buzz" | "bald" | "bob" | "long" | "wavy" | "ponytail" | "curly" | "afro" | "bun";
export type FaceShape = "oval" | "round" | "square" | "heart" | "long";
export type EyeShape = "round" | "almond" | "narrow" | "smiling";
export type BrowStyle = "soft" | "straight" | "arched" | "thick";
export type NoseStyle = "small" | "button" | "wide" | "long";
export type MouthStyle = "smile" | "grin" | "neutral" | "soft";
export type FacialHair = "none" | "stubble" | "moustache" | "goatee" | "beard";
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
  /* Facial features (optional so avatars saved before they existed keep working). */
  face?: FaceShape;
  eyes?: EyeShape;
  eyeColor?: string;
  brows?: BrowStyle;
  nose?: NoseStyle;
  mouth?: MouthStyle;
  facialHair?: FacialHair;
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
export const SKIN_TONES = ["#fbe3d3", "#f6d7c3", "#f1c7a5", "#e8b991", "#e0ac83", "#d29a6e", "#c68a62", "#b47a52", "#a8704c", "#8d5a3b", "#7a4b32", "#5c3726"];
export const HAIR_COLORS = ["#0f0d0c", "#1f1a17", "#3a2519", "#4a2f22", "#6b4226", "#8a5a35", "#b07a45", "#d1a35d", "#e6c27a", "#b8452c", "#9aa0a6", "#e5e7eb", "#2f3f8f", "#7c3aed"];
export const EYE_COLORS = ["#2b1d14", "#4a3020", "#6b4a2b", "#4d6b3a", "#3f6f8f", "#5b6770"];
export const FACE_SHAPES: { id: FaceShape; label: string }[] = [
  { id: "oval", label: "Oval" },
  { id: "round", label: "Round" },
  { id: "square", label: "Square" },
  { id: "heart", label: "Heart" },
  { id: "long", label: "Long" },
];
export const EYE_SHAPES: { id: EyeShape; label: string }[] = [
  { id: "round", label: "Round" },
  { id: "almond", label: "Almond" },
  { id: "narrow", label: "Narrow" },
  { id: "smiling", label: "Smiling" },
];
export const BROW_STYLES: { id: BrowStyle; label: string }[] = [
  { id: "soft", label: "Soft" },
  { id: "straight", label: "Straight" },
  { id: "arched", label: "Arched" },
  { id: "thick", label: "Thick" },
];
export const NOSE_STYLES: { id: NoseStyle; label: string }[] = [
  { id: "small", label: "Small" },
  { id: "button", label: "Button" },
  { id: "wide", label: "Wide" },
  { id: "long", label: "Long" },
];
export const MOUTH_STYLES: { id: MouthStyle; label: string }[] = [
  { id: "smile", label: "Smile" },
  { id: "grin", label: "Big smile" },
  { id: "soft", label: "Soft smile" },
  { id: "neutral", label: "Neutral" },
];
export const FACIAL_HAIR: { id: FacialHair; label: string }[] = [
  { id: "none", label: "None" },
  { id: "stubble", label: "Stubble" },
  { id: "moustache", label: "Moustache" },
  { id: "goatee", label: "Goatee" },
  { id: "beard", label: "Full beard" },
];
export const OUTFIT_COLORS = ["#7c3aed", "#2563eb", "#10b981", "#f59e0b", "#ef4444", "#0f172a", "#64748b"];
export const BACKGROUNDS = ["#ddd6fe", "#bfdbfe", "#bbf7d0", "#fde68a", "#fecaca", "#e2e8f0", "#1e1b4b"];
export const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: "short", label: "Short" },
  { id: "sidepart", label: "Side part" },
  { id: "spiky", label: "Spiky" },
  { id: "buzz", label: "Buzz cut" },
  { id: "bald", label: "Bald" },
  { id: "bob", label: "Bob" },
  { id: "long", label: "Long" },
  { id: "wavy", label: "Wavy" },
  { id: "ponytail", label: "Ponytail" },
  { id: "curly", label: "Curly" },
  { id: "afro", label: "Afro" },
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
  face: "oval",
  eyes: "round",
  eyeColor: EYE_COLORS[1],
  brows: "soft",
  nose: "small",
  mouth: "smile",
  facialHair: "none",
  source: "designed",
};

/** Fills in facial features for avatars saved before those options existed. */
export function withFeatures(c: AvatarConfig): Required<Omit<AvatarConfig, "image">> & Pick<AvatarConfig, "image"> {
  return { ...DEFAULT_AVATAR, ...c, face: c.face ?? "oval", eyes: c.eyes ?? "round", eyeColor: c.eyeColor ?? EYE_COLORS[1], brows: c.brows ?? "soft", nose: c.nose ?? "small", mouth: c.mouth ?? "smile", facialHair: c.facialHair ?? "none" };
}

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
    face: pick(FACE_SHAPES).id,
    eyes: pick(EYE_SHAPES).id,
    eyeColor: pick(EYE_COLORS),
    brows: pick(BROW_STYLES).id,
    nose: pick(NOSE_STYLES).id,
    mouth: pick(MOUTH_STYLES).id,
    facialHair: pick(["none", "none", "none", "stubble", "moustache", "goatee", "beard"] as FacialHair[]),
    source: "designed",
  };
}
