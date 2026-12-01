"use client";

import { useId } from "react";
import type { AvatarConfig } from "@/types/avatar";
import { shade } from "@/components/world/iso";
import { cn } from "@/lib/utils";

/* ---------------- vector styles (cartoon3d, minimal, anime) ---------------- */

function BackHair({ c }: { c: AvatarConfig }) {
  const fill = c.hairColor;
  switch (c.hair) {
    case "long":
      return <path d="M24 46c0-18 10-28 24-28s24 10 24 28v30H62V50H34v26H24z" fill={fill} />;
    case "bob":
      return <path d="M25 46c0-17 10-27 23-27s23 10 23 27v14h-9V48H34v12h-9z" fill={fill} />;
    case "wavy":
      return <path d="M24 46c0-18 10-28 24-28s24 10 24 28c0 8 4 12 2 20-3 6-7 4-8 0V50H34v16c-1 4-5 6-8 0-2-8 2-12-2-20z" fill={fill} />;
    case "curly":
      return (
        <g fill={fill}>
          {[[28, 34], [35, 26], [44, 22], [53, 22], [61, 27], [67, 35], [26, 44], [70, 44], [27, 53], [69, 53]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={8} />
          ))}
        </g>
      );
    default:
      return null;
  }
}

function FrontHair({ c }: { c: AvatarConfig }) {
  const fill = c.hairColor;
  switch (c.hair) {
    case "buzz":
      return <path d="M31 40c1-11 8-17 17-17s16 6 17 17c-5-4-11-6-17-6s-12 2-17 6z" fill={fill} opacity={0.85} />;
    case "short":
      return <path d="M30 42c0-13 8-20 18-20s18 7 18 20c-3-2-5-6-6-10-6 5-16 7-24 5-2 2-4 4-6 5z" fill={fill} />;
    case "bun":
      return (
        <g fill={fill}>
          <circle cx={48} cy={16} r={8} />
          <path d="M30 42c0-13 8-20 18-20s18 7 18 20c-6-6-12-9-18-9s-12 3-18 9z" />
        </g>
      );
    case "curly":
      return (
        <g fill={fill}>
          {[[34, 31], [42, 27], [50, 26], [58, 29], [63, 35]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={6.5} />
          ))}
        </g>
      );
    default: // bob, long, wavy share a side-swept fringe
      return <path d="M30 44c0-14 8-22 18-22s18 8 18 22c-8-3-14-8-17-14-3 7-10 12-19 14z" fill={fill} />;
  }
}

function Outfit({ c, grad }: { c: AvatarConfig; grad?: string }) {
  const base = grad ? `url(#${grad})` : c.outfitColor;
  const dark = shade(c.outfitColor, -0.2);
  return (
    <g>
      <path d="M16 96c2-17 15-26 32-26s30 9 32 26z" fill={base} />
      {c.outfit === "tee" && <path d="M40 71c2 5 14 5 16 0" stroke={dark} strokeWidth={2.2} fill="none" strokeLinecap="round" />}
      {c.outfit === "hoodie" && (
        <g>
          <path d="M34 72c3 8 25 8 28 0l4 3c-4 11-32 11-36 0z" fill={dark} />
          <path d="M44 80v9M52 80v9" stroke="#fff" strokeOpacity={0.8} strokeWidth={1.6} strokeLinecap="round" />
        </g>
      )}
      {c.outfit === "shirt" && (
        <g>
          <path d="M40 71l8 10 8-10" fill="#fff" />
          <path d="M40 71l8 10-6 4zM56 71l-8 10 6 4z" fill={shade(c.outfitColor, 0.35)} />
          <circle cx={48} cy={88} r={1.3} fill={dark} />
        </g>
      )}
      {c.outfit === "blazer" && (
        <g>
          <path d="M42 71h12l-6 16z" fill="#fff" />
          <path d="M36 73l12 23-14-4zM60 73l-12 23 14-4z" fill={dark} />
        </g>
      )}
    </g>
  );
}

function Face({ c }: { c: AvatarConfig }) {
  const ink = "#1b1538";
  if (c.style === "anime") {
    return (
      <g>
        {[38, 58].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={49} rx={4.6} ry={6} fill="#fff" />
            <ellipse cx={x} cy={50} rx={3.6} ry={5} fill={c.hairColor === "#1f1a17" ? "#4b3f72" : shade(c.hairColor, -0.1)} />
            <circle cx={x} cy={50.5} r={2} fill={ink} />
            <circle cx={x - 1.4} cy={47.5} r={1.3} fill="#fff" />
            <path d={`M${x - 5} 43.5q5 -3 10 0`} stroke={ink} strokeWidth={1.6} fill="none" strokeLinecap="round" />
          </g>
        ))}
        <path d="M47 57q1 1.2 2 0" stroke={shade(c.skin, -0.35)} strokeWidth={1.2} fill="none" strokeLinecap="round" />
        <path d="M44 61q4 3 8 0" stroke={ink} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <ellipse cx={33} cy={57} rx={3.2} ry={1.8} fill="#ff8fa3" opacity={0.45} />
        <ellipse cx={63} cy={57} rx={3.2} ry={1.8} fill="#ff8fa3" opacity={0.45} />
      </g>
    );
  }
  if (c.style === "minimal") {
    return (
      <g>
        <circle cx={40} cy={50} r={2} fill={ink} />
        <circle cx={56} cy={50} r={2} fill={ink} />
        <path d="M43 59q5 4 10 0" stroke={ink} strokeWidth={1.8} fill="none" strokeLinecap="round" />
      </g>
    );
  }
  // cartoon3d
  return (
    <g>
      {[40, 56].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={50} rx={3.6} ry={4.2} fill="#fff" />
          <circle cx={x + 0.4} cy={50.6} r={2.4} fill={ink} />
          <circle cx={x - 0.5} cy={49.4} r={0.9} fill="#fff" />
          <path d={`M${x - 4} 43.5q4 -2.2 8 0`} stroke={shade(c.hairColor, -0.1)} strokeWidth={1.8} fill="none" strokeLinecap="round" />
        </g>
      ))}
      <path d="M46.5 55q1.5 2 3 0" stroke={shade(c.skin, -0.3)} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <path d="M42 60q6 5 12 0" stroke={ink} strokeWidth={1.9} fill="none" strokeLinecap="round" />
      <circle cx={35} cy={57} r={3} fill="#ff8fa3" opacity={0.35} />
      <circle cx={61} cy={57} r={3} fill="#ff8fa3" opacity={0.35} />
    </g>
  );
}

function AccessoryLayer({ c, layer }: { c: AvatarConfig; layer: "back" | "front" }) {
  const dark = "#1f2937";
  if (c.accessory === "glasses" && layer === "front") {
    return (
      <g stroke={dark} strokeWidth={1.8} fill="none">
        <circle cx={40} cy={50} r={6} fill="#fff" fillOpacity={0.15} />
        <circle cx={56} cy={50} r={6} fill="#fff" fillOpacity={0.15} />
        <path d="M46 50h4M34 49l-4-1M62 49l4-1" />
      </g>
    );
  }
  if (c.accessory === "headphones") {
    return layer === "back" ? (
      <path d="M26 50c0-17 10-28 22-28s22 11 22 28" stroke={dark} strokeWidth={4} fill="none" strokeLinecap="round" />
    ) : (
      <g fill={dark}>
        <rect x={22} y={45} width={8} height={14} rx={4} />
        <rect x={66} y={45} width={8} height={14} rx={4} />
      </g>
    );
  }
  if (c.accessory === "cap" && layer === "front") {
    return (
      <g>
        <path d="M29 38c0-11 8-17 19-17s19 6 19 17z" fill={c.outfitColor} />
        <path d="M48 36h24c2 0 2 4 0 4H48z" fill={shade(c.outfitColor, -0.25)} />
        <circle cx={48} cy={21.5} r={1.8} fill={shade(c.outfitColor, -0.25)} />
      </g>
    );
  }
  if (c.accessory === "earrings" && layer === "front") {
    return (
      <g fill="#f4ac1b">
        <circle cx={29.5} cy={60} r={2} />
        <circle cx={66.5} cy={60} r={2} />
      </g>
    );
  }
  return null;
}

/* ---------------- pixel style: computed on a 16×16 grid ---------------- */

function pixelGrid(c: AvatarConfig): string[][] {
  const N = 16;
  const grid: string[][] = Array.from({ length: N }, () => Array(N).fill(c.background));
  const inHead = (x: number, y: number) => (x - 8) ** 2 / 3.7 ** 2 + (y - 7.6) ** 2 / 4.3 ** 2 <= 1;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const cx = x + 0.5;
      const cy = y + 0.5;
      // body
      if (y >= 13 && Math.abs(cx - 8) <= 4.5 + (y - 13)) grid[y][x] = c.outfitColor;
      if (y === 12 && x >= 7 && x <= 8) grid[y][x] = c.skin;
      // long hair behind
      const backLong = (c.hair === "long" || c.hair === "wavy") && cy > 5 && cy < 13 && (cx < 4.6 || cx > 11.4) && cx > 3 && cx < 13;
      const backBob = c.hair === "bob" && cy > 5 && cy < 10.5 && (cx < 4.6 || cx > 11.4) && cx > 3 && cx < 13;
      if (backLong || backBob) grid[y][x] = c.hairColor;
      if (inHead(cx, cy)) grid[y][x] = c.skin;
      // top hair
      const top = (x - 8) ** 2 / 4.3 ** 2 + (y - 6.8) ** 2 / 4.6 ** 2 <= 1;
      const limit = c.hair === "buzz" ? 4 : c.hair === "short" ? 5 : 5.6;
      if (top && cy < limit) grid[y][x] = c.hairColor;
      if (c.hair === "curly" && (x - 8) ** 2 / 5.3 ** 2 + (y - 5.8) ** 2 / 4.2 ** 2 <= 1 && cy < 6.5) grid[y][x] = c.hairColor;
      if (c.hair === "bun" && (cx - 8) ** 2 + (cy - 1.6) ** 2 <= 2.2) grid[y][x] = c.hairColor;
    }
  const ink = "#1b1538";
  grid[8][6] = ink;
  grid[8][9] = ink;
  grid[10][7] = "#b4536b";
  grid[10][8] = "#b4536b";
  if (c.accessory === "glasses") for (const x of [5, 7, 8, 10]) grid[8][x] = "#1f2937";
  if (c.accessory === "headphones") {
    for (const y of [7, 8, 9]) {
      grid[y][3] = "#1f2937";
      grid[y][12] = "#1f2937";
    }
    for (let x = 4; x <= 11; x++) grid[2][x] = "#1f2937";
  }
  if (c.accessory === "cap") {
    for (let y = 2; y <= 4; y++) for (let x = 4; x <= 11; x++) grid[y][x] = c.outfitColor;
    for (let x = 8; x <= 13; x++) grid[5][x] = shade(c.outfitColor, -0.25);
  }
  if (c.accessory === "earrings") {
    grid[9][4] = "#f4ac1b";
    grid[9][11] = "#f4ac1b";
  }
  return grid;
}

export function AvatarView({ config, size = 48, className, label = "Avatar" }: { config: AvatarConfig; size?: number; className?: string; label?: string }) {
  const uid = useId().replace(/:/g, "");
  if (config.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={config.image} alt={label} width={size} height={size} className={cn("shrink-0 rounded-full object-cover", className)} />;
  }
  if (config.style === "pixel") {
    const grid = pixelGrid(config);
    return (
      <svg viewBox="0 0 16 16" width={size} height={size} className={cn("shrink-0 rounded-full", className)} shapeRendering="crispEdges" role="img" aria-label={label}>
        {grid.map((row, y) => row.map((fill, x) => <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={fill} />))}
      </svg>
    );
  }
  const shaded = config.style === "cartoon3d";
  const skinFill = shaded ? `url(#skin-${uid})` : config.skin;
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} className={cn("shrink-0 rounded-full", className)} role="img" aria-label={label}>
      <defs>
        <radialGradient id={`bg-${uid}`} cx="35%" cy="25%" r="80%">
          <stop offset="0%" stopColor={shade(config.background, 0.35)} />
          <stop offset="100%" stopColor={config.background} />
        </radialGradient>
        <radialGradient id={`skin-${uid}`} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor={shade(config.skin, 0.18)} />
          <stop offset="100%" stopColor={shade(config.skin, -0.08)} />
        </radialGradient>
        <linearGradient id={`cloth-${uid}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={shade(config.outfitColor, 0.15)} />
          <stop offset="100%" stopColor={shade(config.outfitColor, -0.2)} />
        </linearGradient>
        <clipPath id={`clip-${uid}`}>
          <circle cx={48} cy={48} r={48} />
        </clipPath>
      </defs>
      <g clipPath={`url(#clip-${uid})`}>
        <rect width={96} height={96} fill={shaded ? `url(#bg-${uid})` : config.background} />
        <AccessoryLayer c={config} layer="back" />
        <BackHair c={config} />
        <Outfit c={config} grad={shaded ? `cloth-${uid}` : undefined} />
        <rect x={42} y={60} width={12} height={13} rx={4} fill={shade(config.skin, -0.12)} />
        <ellipse cx={30} cy={52} rx={4} ry={5} fill={config.skin} />
        <ellipse cx={66} cy={52} rx={4} ry={5} fill={config.skin} />
        <ellipse cx={48} cy={48} rx={config.style === "anime" ? 17 : 18} ry={config.style === "anime" ? 20 : 19.5} fill={skinFill} />
        {config.style === "anime" && <path d="M31 52q17 24 34 0" fill={config.skin} />}
        <FrontHair c={config} />
        <Face c={config} />
        <AccessoryLayer c={config} layer="front" />
        {shaded && <ellipse cx={40} cy={36} rx={8} ry={4} fill="#fff" opacity={0.18} />}
      </g>
    </svg>
  );
}
