"use client";

import { useId } from "react";
import { withFeatures, type AvatarConfig, type BrowStyle, type FaceShape } from "@/types/avatar";
import { shade } from "@/components/world/iso";
import { cn } from "@/lib/utils";

type Full = ReturnType<typeof withFeatures>;
const INK = "#1b1538";

/* ---------------- geometry (96×96 canvas, face centred on x=48) ---------------- */

const HEAD: Record<FaceShape, string> = {
  oval: "M48 27.5C58.5 27.5 66 34.5 66 46C66 58.5 58 67.5 48 67.5C38 67.5 30 58.5 30 46C30 34.5 37.5 27.5 48 27.5Z",
  round: "M48 28C59.5 28 67 35 67 47C67 59 59 66 48 66C37 66 29 59 29 47C29 35 36.5 28 48 28Z",
  square: "M48 27.5C58.5 27.5 66 33.5 66 44V53C66 61 59 66.5 48 66.5C37 66.5 30 61 30 53V44C30 33.5 37.5 27.5 48 27.5Z",
  heart: "M48 27.5C59 27.5 66.5 34 66.5 44.5C66.5 54.5 57 65 48 68C39 65 29.5 54.5 29.5 44.5C29.5 34 37 27.5 48 27.5Z",
  long: "M48 26.5C57.5 26.5 64.5 33 64.5 45.5C64.5 59.5 57 69 48 69C39 69 31.5 59.5 31.5 45.5C31.5 33 38.5 26.5 48 26.5Z",
};
const EAR_X: Record<FaceShape, number> = { oval: 30, round: 29.2, square: 30, heart: 29.8, long: 31.6 };

const BROW: Record<BrowStyle, { d: string; w: number }> = {
  soft: { d: "M-4 0.6Q0 -2 4 0", w: 1.7 },
  straight: { d: "M-4.2 0.2L4.2 -0.3", w: 2.2 },
  arched: { d: "M-4.5 1Q-1.5 -3 4.2 -0.2", w: 1.9 },
  thick: { d: "M-4.6 0.8Q0 -2.6 4.6 0", w: 3.2 },
};

/* ---------------- hair ---------------- */

function BackHair({ c }: { c: Full }) {
  const fill = c.hairColor;
  switch (c.hair) {
    case "long":
      return <path d="M24 46c0-18 10-28 24-28s24 10 24 28v30H62V50H34v26H24z" fill={fill} />;
    case "bob":
      return <path d="M25 46c0-17 10-27 23-27s23 10 23 27v14h-9V48H34v12h-9z" fill={fill} />;
    case "wavy":
      return <path d="M24 46c0-18 10-28 24-28s24 10 24 28c0 8 4 12 2 20-3 6-7 4-8 0V50H34v16c-1 4-5 6-8 0-2-8 2-12-2-20z" fill={fill} />;
    case "ponytail":
      return <path d="M60 28C73 29 77 44 73 61C71 68 65.5 67 66 60C68.5 48 66.5 38 59 33Z" fill={fill} />;
    case "afro":
      return (
        <g fill={fill}>
          <circle cx={48} cy={38} r={24} />
          {Array.from({ length: 14 }, (_, i) => {
            const a = (i / 14) * Math.PI * 2;
            return <circle key={i} cx={48 + Math.cos(a) * 23} cy={38 + Math.sin(a) * 21} r={6.5} />;
          })}
        </g>
      );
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

function FrontHair({ c }: { c: Full }) {
  const fill = c.hairColor;
  switch (c.hair) {
    case "bald":
      return null;
    case "buzz":
      return <path d="M31 40c1-11 8-17 17-17s16 6 17 17c-5-4-11-6-17-6s-12 2-17 6z" fill={fill} opacity={0.85} />;
    case "short":
      return <path d="M30 42c0-13 8-20 18-20s18 7 18 20c-3-2-5-6-6-10-6 5-16 7-24 5-2 2-4 4-6 5z" fill={fill} />;
    case "sidepart":
      return <path d="M30.5 44C29 31 37 22.5 48.5 22.5C59.5 22.5 67.5 30 66 42.5C64.5 37.5 62 34.5 58.5 33C52 37.5 41 38 30.5 44Z" fill={fill} />;
    case "spiky":
      return <path d="M30.5 41L31 30L36 33L37.5 24L42.5 29L46 21.5L50 28L54.5 22.5L57 29.5L62 25L62.5 32.5L66 31L65.5 41C60 36 54 34.5 48 34.5C42 34.5 36 36 30.5 41Z" fill={fill} />;
    case "ponytail":
      return <path d="M30 42C30 30 38 23.5 48 23.5S66 30 66 42C61 35.5 55 33 48 33S35 35.5 30 42Z" fill={fill} />;
    case "afro":
      return <path d="M29.5 44C28 31 37 22 48 22S68 31 66.5 44C61.5 37.5 55 34.5 48 34.5S34.5 37.5 29.5 44Z" fill={fill} />;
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

/* ---------------- clothes ---------------- */

function Outfit({ c, grad }: { c: Full; grad?: string }) {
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

/* ---------------- face ---------------- */

function Eyes({ c }: { c: Full }) {
  const y = c.face === "long" ? 48.5 : 49.5;
  const minimal = c.style === "minimal";
  const anime = c.style === "anime";
  return (
    <g>
      {[40, 56].map((x) => {
        if (c.eyes === "smiling") return <path key={x} d={`M${x - 4} ${y + 1}Q${x} ${y - 3.5} ${x + 4} ${y + 1}`} stroke={INK} strokeWidth={anime ? 2.2 : 1.9} fill="none" strokeLinecap="round" />;
        if (minimal) return c.eyes === "narrow" ? <ellipse key={x} cx={x} cy={y} rx={2.4} ry={1.3} fill={INK} /> : <circle key={x} cx={x} cy={y} r={c.eyes === "almond" ? 1.8 : 2.1} fill={INK} />;
        if (anime)
          return (
            <g key={x}>
              <ellipse cx={x} cy={y} rx={4.6} ry={c.eyes === "narrow" ? 4 : 6} fill="#fff" />
              <ellipse cx={x} cy={y + 1} rx={3.6} ry={c.eyes === "narrow" ? 3.2 : 5} fill={c.eyeColor} />
              <circle cx={x} cy={y + 1.5} r={2} fill={INK} />
              <circle cx={x - 1.4} cy={y - 1.5} r={1.3} fill="#fff" />
              <path d={`M${x - 5} ${y - (c.eyes === "narrow" ? 3.5 : 5.5)}q5 -2 10 0`} stroke={INK} strokeWidth={1.6} fill="none" strokeLinecap="round" />
            </g>
          );
        const lid = shade(c.skin, -0.35);
        if (c.eyes === "almond")
          return (
            <g key={x}>
              <path d={`M${x - 4.6} ${y}Q${x} ${y - 4.4} ${x + 4.6} ${y}Q${x} ${y + 3.4} ${x - 4.6} ${y}Z`} fill="#fff" />
              <circle cx={x + 0.2} cy={y - 0.2} r={2.2} fill={c.eyeColor} />
              <circle cx={x + 0.2} cy={y - 0.2} r={1.1} fill={INK} />
              <circle cx={x - 0.6} cy={y - 1.1} r={0.7} fill="#fff" />
              <path d={`M${x - 4.8} ${y}Q${x} ${y - 4.6} ${x + 4.8} ${y}`} stroke={INK} strokeWidth={1.3} fill="none" strokeLinecap="round" />
            </g>
          );
        if (c.eyes === "narrow")
          return (
            <g key={x}>
              <ellipse cx={x} cy={y} rx={4} ry={2.3} fill="#fff" />
              <circle cx={x + 0.2} cy={y} r={1.9} fill={c.eyeColor} />
              <circle cx={x + 0.2} cy={y} r={0.95} fill={INK} />
              <path d={`M${x - 4.4} ${y - 0.6}Q${x} ${y - 3.2} ${x + 4.4} ${y - 0.6}`} stroke={lid} strokeWidth={1.4} fill="none" strokeLinecap="round" />
            </g>
          );
        return (
          <g key={x}>
            <ellipse cx={x} cy={y} rx={3.6} ry={4.2} fill="#fff" />
            <circle cx={x + 0.3} cy={y + 0.4} r={2.5} fill={c.eyeColor} />
            <circle cx={x + 0.3} cy={y + 0.4} r={1.2} fill={INK} />
            <circle cx={x - 0.6} cy={y - 0.8} r={0.85} fill="#fff" />
          </g>
        );
      })}
    </g>
  );
}

function Brows({ c }: { c: Full }) {
  const y = c.face === "long" ? 42.5 : 43.5;
  const b = BROW[c.brows];
  const color = c.hair === "bald" ? shade(c.skin, -0.55) : shade(c.hairColor, -0.1);
  return (
    <g stroke={color} strokeWidth={c.style === "minimal" ? b.w * 0.8 : b.w} fill="none" strokeLinecap="round">
      <path d={b.d} transform={`translate(40 ${y})`} />
      <path d={b.d} transform={`translate(56 ${y}) scale(-1 1)`} />
    </g>
  );
}

function Nose({ c }: { c: Full }) {
  const stroke = shade(c.skin, -0.3);
  if (c.style === "minimal" && c.nose !== "button") return <path d="M47 55.5Q48 56.5 49 55.5" stroke={stroke} strokeWidth={1.2} fill="none" strokeLinecap="round" />;
  switch (c.nose) {
    case "button":
      return (
        <g>
          <ellipse cx={48} cy={55} rx={2.3} ry={1.7} fill={shade(c.skin, -0.12)} />
          <circle cx={47.4} cy={54.4} r={0.6} fill="#fff" opacity={0.5} />
        </g>
      );
    case "wide":
      return <path d="M44.8 55.2Q46 57.3 48 56.4Q50 57.3 51.2 55.2" stroke={stroke} strokeWidth={1.4} fill="none" strokeLinecap="round" />;
    case "long":
      return <path d="M48.6 48.8L47.1 55.2Q48.2 56.5 50 55.4" stroke={stroke} strokeWidth={1.3} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
    default:
      return <path d="M46.5 55Q48 57 49.5 55" stroke={stroke} strokeWidth={1.4} fill="none" strokeLinecap="round" />;
  }
}

function Mouth({ c }: { c: Full }) {
  const y = c.face === "long" ? 61 : 60;
  const lip = shade(c.skin, -0.28);
  switch (c.mouth) {
    case "grin":
      return (
        <g>
          <path d={`M42 ${y - 0.5}Q48 ${y + 7} 54 ${y - 0.5}Z`} fill="#7a2e3b" />
          <path d={`M43.4 ${y}Q48 ${y + 1.6} 52.6 ${y}L52 ${y + 1.4}Q48 ${y + 2.6} 44 ${y + 1.4}Z`} fill="#fff" />
        </g>
      );
    case "soft":
      return (
        <g>
          <path d={`M44.2 ${y + 0.2}Q48 ${y + 3.6} 51.8 ${y + 0.2}Q48 ${y + 1.4} 44.2 ${y + 0.2}Z`} fill={lip} />
          <path d={`M44 ${y + 0.2}Q48 ${y + 2} 52 ${y + 0.2}`} stroke={shade(c.skin, -0.45)} strokeWidth={1.2} fill="none" strokeLinecap="round" />
        </g>
      );
    case "neutral":
      return <path d={`M44 ${y + 1}H52`} stroke={INK} strokeWidth={1.8} strokeLinecap="round" />;
    default:
      return <path d={`M42.5 ${y}Q48 ${y + 4.5} 53.5 ${y}`} stroke={INK} strokeWidth={1.9} fill="none" strokeLinecap="round" />;
  }
}

function FacialHairLayer({ c, clip }: { c: Full; clip: string }) {
  if (c.facialHair === "none") return null;
  const fill = c.hairColor;
  const y = c.face === "long" ? 1 : 0;
  const moustache = <path d={`M41.5 ${58.2 + y}C43.5 ${56 + y} 46.5 ${56 + y} 48 ${57.4 + y}C49.5 ${56 + y} 52.5 ${56 + y} 54.5 ${58.2 + y}C52 ${59.2 + y} 49.5 ${58.8 + y} 48 ${58.2 + y}C46.5 ${58.8 + y} 44 ${59.2 + y} 41.5 ${58.2 + y}Z`} fill={fill} />;
  const jaw = `M29 49C30 61 38 71.5 48 72C58 71.5 66 61 67 49C63 56 58.5 58.8 54.5 58.8C51 57.4 45 57.4 41.5 58.8C37.5 58.8 33 56 29 49Z`;
  if (c.facialHair === "stubble") return <path d={jaw} fill={fill} opacity={0.22} clipPath={`url(#${clip})`} />;
  if (c.facialHair === "moustache") return moustache;
  if (c.facialHair === "goatee")
    return (
      <g>
        {moustache}
        <path d={`M43.5 ${63.5 + y}C44.5 ${68.5 + y} 51.5 ${68.5 + y} 52.5 ${63.5 + y}C50.5 ${64.8 + y} 45.5 ${64.8 + y} 43.5 ${63.5 + y}Z`} fill={fill} />
      </g>
    );
  return (
    <g>
      <path d={jaw} fill={fill} />
      {moustache}
    </g>
  );
}

function AccessoryLayer({ c, layer }: { c: Full; layer: "back" | "front" }) {
  const dark = "#1f2937";
  const y = c.face === "long" ? 48.5 : 49.5;
  if (c.accessory === "glasses" && layer === "front") {
    return (
      <g stroke={dark} strokeWidth={1.8} fill="none">
        <circle cx={40} cy={y} r={6} fill="#fff" fillOpacity={0.15} />
        <circle cx={56} cy={y} r={6} fill="#fff" fillOpacity={0.15} />
        <path d={`M46 ${y}h4M34 ${y - 1}l-4-1M62 ${y - 1}l4-1`} />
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
        <circle cx={EAR_X[c.face] - 0.5} cy={60} r={2} />
        <circle cx={96 - EAR_X[c.face] + 0.5} cy={60} r={2} />
      </g>
    );
  }
  return null;
}

/* ---------------- pixel style: computed on a 16×16 grid ---------------- */

function pixelGrid(c: Full): string[][] {
  const N = 16;
  const grid: string[][] = Array.from({ length: N }, () => Array(N).fill(c.background));
  const wide = c.face === "round" || c.face === "square" ? 0.3 : c.face === "long" ? -0.3 : 0;
  const inHead = (x: number, y: number) => (x - 8) ** 2 / (3.7 + wide) ** 2 + (y - 7.6) ** 2 / 4.3 ** 2 <= 1;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const cx = x + 0.5;
      const cy = y + 0.5;
      if (y >= 13 && Math.abs(cx - 8) <= 4.5 + (y - 13)) grid[y][x] = c.outfitColor;
      if (y === 12 && x >= 7 && x <= 8) grid[y][x] = c.skin;
      if (c.hair === "afro" && (cx - 8) ** 2 / 6.2 ** 2 + (cy - 6.2) ** 2 / 5.6 ** 2 <= 1) grid[y][x] = c.hairColor;
      const backLong = (c.hair === "long" || c.hair === "wavy") && cy > 5 && cy < 13 && (cx < 4.6 || cx > 11.4) && cx > 3 && cx < 13;
      const backBob = c.hair === "bob" && cy > 5 && cy < 10.5 && (cx < 4.6 || cx > 11.4) && cx > 3 && cx < 13;
      const tail = c.hair === "ponytail" && cx > 11.4 && cx < 13.5 && cy > 4 && cy < 11;
      if (backLong || backBob || tail) grid[y][x] = c.hairColor;
      if (inHead(cx, cy)) grid[y][x] = c.skin;
      const top = (x - 8) ** 2 / 4.3 ** 2 + (y - 6.8) ** 2 / 4.6 ** 2 <= 1;
      const limit = c.hair === "bald" ? 0 : c.hair === "buzz" ? 4 : c.hair === "short" || c.hair === "spiky" || c.hair === "ponytail" ? 5 : 5.6;
      if (top && cy < limit) grid[y][x] = c.hairColor;
      if (c.hair === "spiky" && y === 2 && x % 2 === 1 && x > 4 && x < 12) grid[y][x] = c.hairColor;
      if (c.hair === "curly" && (x - 8) ** 2 / 5.3 ** 2 + (y - 5.8) ** 2 / 4.2 ** 2 <= 1 && cy < 6.5) grid[y][x] = c.hairColor;
      if (c.hair === "bun" && (cx - 8) ** 2 + (cy - 1.6) ** 2 <= 2.2) grid[y][x] = c.hairColor;
    }
  grid[8][6] = c.eyes === "smiling" ? shade(c.skin, -0.5) : INK;
  grid[8][9] = grid[8][6];
  grid[10][7] = c.mouth === "neutral" ? INK : "#b4536b";
  grid[10][8] = grid[10][7];
  if (c.facialHair === "moustache" || c.facialHair === "goatee" || c.facialHair === "beard") for (const x of [6, 7, 8, 9]) grid[9][x] = c.hairColor;
  if (c.facialHair === "goatee") for (const x of [7, 8]) grid[11][x] = c.hairColor;
  if (c.facialHair === "beard") {
    for (const x of [4, 5, 10, 11]) grid[10][x] = c.hairColor;
    for (const x of [5, 6, 9, 10]) grid[10][x] = c.hairColor;
    for (let x = 5; x <= 10; x++) grid[11][x] = c.hairColor;
  }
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
  const c = withFeatures(config);
  if (c.style === "pixel") {
    const grid = pixelGrid(c);
    return (
      <svg viewBox="0 0 16 16" width={size} height={size} className={cn("shrink-0 rounded-full", className)} shapeRendering="crispEdges" role="img" aria-label={label}>
        {grid.map((row, y) => row.map((fill, x) => <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={fill} />))}
      </svg>
    );
  }
  const shaded = c.style === "cartoon3d";
  const skinFill = shaded ? `url(#skin-${uid})` : c.skin;
  const earX = EAR_X[c.face];
  const blush = c.style !== "minimal";
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} className={cn("shrink-0 rounded-full", className)} role="img" aria-label={label}>
      <defs>
        <radialGradient id={`bg-${uid}`} cx="35%" cy="25%" r="80%">
          <stop offset="0%" stopColor={shade(c.background, 0.35)} />
          <stop offset="100%" stopColor={c.background} />
        </radialGradient>
        <radialGradient id={`skin-${uid}`} cx="42%" cy="35%" r="70%">
          <stop offset="0%" stopColor={shade(c.skin, 0.16)} />
          <stop offset="100%" stopColor={shade(c.skin, -0.08)} />
        </radialGradient>
        <linearGradient id={`cloth-${uid}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={shade(c.outfitColor, 0.15)} />
          <stop offset="100%" stopColor={shade(c.outfitColor, -0.2)} />
        </linearGradient>
        <clipPath id={`clip-${uid}`}>
          <circle cx={48} cy={48} r={48} />
        </clipPath>
        <clipPath id={`head-${uid}`}>
          <path d={HEAD[c.face]} />
        </clipPath>
      </defs>
      <g clipPath={`url(#clip-${uid})`}>
        <rect width={96} height={96} fill={shaded ? `url(#bg-${uid})` : c.background} />
        <AccessoryLayer c={c} layer="back" />
        <BackHair c={c} />
        <Outfit c={c} grad={shaded ? `cloth-${uid}` : undefined} />
        <rect x={42} y={58} width={12} height={15} rx={4} fill={shade(c.skin, -0.12)} />
        <ellipse cx={48} cy={66} rx={7} ry={3} fill={shade(c.skin, -0.25)} opacity={0.5} />
        {[earX, 96 - earX].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={51} rx={4} ry={5} fill={c.skin} />
            <ellipse cx={x} cy={51} rx={1.8} ry={2.8} fill={shade(c.skin, -0.15)} />
          </g>
        ))}
        <path d={HEAD[c.face]} fill={skinFill} />
        {blush && (
          <g fill="#ff8fa3" opacity={c.style === "anime" ? 0.45 : 0.3}>
            <ellipse cx={34.5} cy={57} rx={3.2} ry={2} />
            <ellipse cx={61.5} cy={57} rx={3.2} ry={2} />
          </g>
        )}
        <FacialHairLayer c={c} clip={`head-${uid}`} />
        <FrontHair c={c} />
        {shaded && c.hair !== "bald" && c.hair !== "buzz" && <path d="M38 29Q45 25.5 53 27" stroke="#fff" strokeOpacity={0.22} strokeWidth={2.2} fill="none" strokeLinecap="round" />}
        <Brows c={c} />
        <Eyes c={c} />
        <Nose c={c} />
        <Mouth c={c} />
        <AccessoryLayer c={c} layer="front" />
        {shaded && <ellipse cx={41} cy={35} rx={7} ry={3.2} fill="#fff" opacity={0.14} />}
      </g>
    </svg>
  );
}
