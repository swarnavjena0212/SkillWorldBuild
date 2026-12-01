import type { AvatarId } from "@/types/game";
import { cn } from "@/lib/utils";

interface AvatarStyle {
  label: string;
  bg: string;
  skin: string;
  hair: string;
  shirt: string;
  style: "bob" | "curly" | "bun" | "spiky" | "long" | "cap";
  glasses?: boolean;
}

export const AVATARS: Record<AvatarId, AvatarStyle> = {
  nova: { label: "Nova", bg: "#8b5cf6", skin: "#f2c9a4", hair: "#2a1b4a", shirt: "#fcc93f", style: "bob" },
  pixel: { label: "Pixel", bg: "#10b981", skin: "#8d5a3c", hair: "#1c1410", shirt: "#ffffff", style: "curly", glasses: true },
  sage: { label: "Sage", bg: "#f59e0b", skin: "#e9b98d", hair: "#6b3a1f", shirt: "#0f766e", style: "bun" },
  blaze: { label: "Blaze", bg: "#f43f5e", skin: "#f7d6b8", hair: "#ea6a1f", shirt: "#1e1b4b", style: "spiky" },
  luna: { label: "Luna", bg: "#0ea5e9", skin: "#c68a62", hair: "#1e2a5a", shirt: "#f472b6", style: "long" },
  atlas: { label: "Atlas", bg: "#4f46e5", skin: "#a8704c", hair: "#111111", shirt: "#10b981", style: "cap" },
};

export const AVATAR_IDS = Object.keys(AVATARS) as AvatarId[];

function Hair({ a }: { a: AvatarStyle }) {
  switch (a.style) {
    case "bob":
      return <path d="M17 31c0-10 6.5-16 15-16s15 6 15 16v6h-4v-8c-4-1-9-4-11-8-2 4-7 7-11 8v8h-4z" fill={a.hair} />;
    case "curly":
      return (
        <g fill={a.hair}>
          {[[20, 24], [26, 18], [33, 16], [40, 18], [45, 24], [18, 30], [46, 30]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={6} />
          ))}
        </g>
      );
    case "bun":
      return (
        <g fill={a.hair}>
          <circle cx={32} cy={12} r={6} />
          <path d="M18 30c0-9 6-14 14-14s14 5 14 14c-5-3-10-6-14-6s-9 3-14 6z" />
        </g>
      );
    case "spiky":
      return <path d="M18 29l2-9 4 4 3-8 4 6 4-8 3 8 5-5 1 8 2 4c-7-4-21-4-28 0z" fill={a.hair} />;
    case "long":
      return <path d="M17 32c0-11 6.5-17 15-17s15 6 15 17v14h-5V31c-3-4-7-6-10-10-3 4-7 6-10 10v15h-5z" fill={a.hair} />;
    case "cap":
      return (
        <g>
          <path d="M18 27c0-8 6-13 14-13s14 5 14 13z" fill={a.hair === "#111111" ? "#fcc93f" : a.hair} />
          <rect x={30} y={25} width={22} height={4} rx={2} fill="#e0a10f" />
        </g>
      );
  }
}

export function Avatar({ id, size = 40, className, ring }: { id: AvatarId; size?: number; className?: string; ring?: boolean }) {
  const a = AVATARS[id] ?? AVATARS.nova;
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={cn("shrink-0 rounded-full", ring && "ring-2 ring-white/80 ring-offset-2 ring-offset-transparent", className)}
      role="img"
      aria-label={`${a.label} avatar`}
    >
      <circle cx={32} cy={32} r={32} fill={a.bg} />
      <circle cx={32} cy={32} r={32} fill="url(#av-sheen)" opacity={0.35} />
      <defs>
        <radialGradient id="av-sheen" cx="30%" cy="25%" r="70%">
          <stop offset="0%" stopColor="#fff" />
          <stop offset="100%" stopColor="#fff" stopOpacity={0} />
        </radialGradient>
      </defs>
      <path d="M12 64c2-12 10-17 20-17s18 5 20 17z" fill={a.shirt} />
      <rect x={28} y={40} width={8} height={8} rx={3} fill={a.skin} />
      <circle cx={32} cy={31} r={13} fill={a.skin} />
      <Hair a={a} />
      <circle cx={27} cy={32} r={1.8} fill="#1b1538" />
      <circle cx={37} cy={32} r={1.8} fill="#1b1538" />
      <circle cx={24} cy={36} r={2.2} fill="#ff8fa3" opacity={0.45} />
      <circle cx={40} cy={36} r={2.2} fill="#ff8fa3" opacity={0.45} />
      <path d="M28.5 37.5c2 2 5 2 7 0" stroke="#1b1538" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      {a.glasses && (
        <g stroke="#1b1538" strokeWidth={1.4} fill="none">
          <circle cx={27} cy={32} r={4} />
          <circle cx={37} cy={32} r={4} />
          <path d="M31 32h2" />
        </g>
      )}
    </svg>
  );
}
