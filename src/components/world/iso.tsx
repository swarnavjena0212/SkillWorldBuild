/**
 * Tiny isometric toolkit. World coordinates are (x, y) on the ground grid and z for height.
 * +y faces render on the lower-left of the screen and +x faces on the lower-right.
 */
import type { ReactNode } from "react";

export const TILE_W = 64;
export const TILE_H = 32;
export const Z_UNIT = 36;

export type Pt = [number, number];

export const P = (x: number, y: number, z = 0): Pt => [((x - y) * TILE_W) / 2, ((x + y) * TILE_H) / 2 - z * Z_UNIT];

export const poly = (...pts: Pt[]) => pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");

export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  r = Math.round((t - r) * p + r);
  g = Math.round((t - g) * p + g);
  b = Math.round((t - b) * p + b);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

interface BoxProps {
  x: number;
  y: number;
  z?: number;
  w: number;
  d: number;
  h: number;
  color: string;
  top?: string;
  left?: string;
  right?: string;
  opacity?: number;
  stroke?: string;
}

export function Box({ x, y, z = 0, w, d, h, color, top, left, right, opacity, stroke }: BoxProps) {
  const s = stroke ? { stroke, strokeWidth: 0.8, strokeLinejoin: "round" as const } : {};
  return (
    <g opacity={opacity}>
      <polygon points={poly(P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h))} fill={left ?? color} {...s} />
      <polygon points={poly(P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h))} fill={right ?? shade(color, -0.2)} {...s} />
      <polygon points={poly(P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h))} fill={top ?? shade(color, 0.2)} {...s} />
    </g>
  );
}

/** Gable roof with its ridge running along the x axis. */
export function Gable({ x, y, z, w, d, h, color, end }: { x: number; y: number; z: number; w: number; d: number; h: number; color: string; end: string }) {
  const m = y + d / 2;
  return (
    <g>
      <polygon points={poly(P(x, y, z), P(x + w, y, z), P(x + w, m, z + h), P(x, m, z + h))} fill={shade(color, -0.25)} />
      <polygon points={poly(P(x + w, y, z), P(x + w, y + d, z), P(x + w, m, z + h))} fill={end} />
      <polygon points={poly(P(x, y + d, z), P(x + w, y + d, z), P(x + w, m, z + h), P(x, m, z + h))} fill={color} />
      <polyline points={poly(P(x, m, z + h), P(x + w, m, z + h))} stroke={shade(color, 0.35)} strokeWidth={2} strokeLinecap="round" />
    </g>
  );
}

export function Pyramid({ x, y, z, w, d, h, color }: { x: number; y: number; z: number; w: number; d: number; h: number; color: string }) {
  const apex = P(x + w / 2, y + d / 2, z + h);
  return (
    <g>
      <polygon points={poly(P(x, y + d, z), P(x + w, y + d, z), apex)} fill={color} />
      <polygon points={poly(P(x + w, y, z), P(x + w, y + d, z), apex)} fill={shade(color, -0.22)} />
    </g>
  );
}

/** Rectangle drawn on a +y facing wall (the plane y = Y). */
export function LeftRect({ Y, x0, x1, z0, z1, fill, stroke }: { Y: number; x0: number; x1: number; z0: number; z1: number; fill: string; stroke?: string }) {
  return <polygon points={poly(P(x0, Y, z0), P(x1, Y, z0), P(x1, Y, z1), P(x0, Y, z1))} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.4 : 0} />;
}

/** Rectangle drawn on a +x facing wall (the plane x = X). */
export function RightRect({ X, y0, y1, z0, z1, fill, stroke }: { X: number; y0: number; y1: number; z0: number; z1: number; fill: string; stroke?: string }) {
  return <polygon points={poly(P(X, y0, z0), P(X, y1, z0), P(X, y1, z1), P(X, y0, z1))} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.4 : 0} />;
}

/** Flat ground patch. */
export function Flat({ x, y, w, d, fill, z = 0, opacity, dashed }: { x: number; y: number; w: number; d: number; fill: string; z?: number; opacity?: number; dashed?: string }) {
  return (
    <polygon
      points={poly(P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z))}
      fill={fill}
      opacity={opacity}
      stroke={dashed}
      strokeWidth={dashed ? 2 : 0}
      strokeDasharray={dashed ? "6 5" : undefined}
    />
  );
}

export function Tree({ x, y, s = 1, kind = "round", tint = 0 }: { x: number; y: number; s?: number; kind?: "round" | "pine"; tint?: number }) {
  const [bx, by] = P(x, y, 0);
  const green = tint ? "#3f9d5a" : "#4caf63";
  if (kind === "pine") {
    return (
      <g>
        <ellipse cx={bx} cy={by + 2} rx={11 * s} ry={5 * s} fill="#000" opacity={0.12} />
        <rect x={bx - 2.5 * s} y={by - 10 * s} width={5 * s} height={11 * s} rx={1.5} fill="#7a4b2a" />
        <polygon points={`${bx},${by - 48 * s} ${bx - 14 * s},${by - 14 * s} ${bx + 14 * s},${by - 14 * s}`} fill="#2f7d4a" />
        <polygon points={`${bx},${by - 58 * s} ${bx - 10 * s},${by - 32 * s} ${bx + 10 * s},${by - 32 * s}`} fill="#3a9257" />
        <polygon points={`${bx},${by - 58 * s} ${bx + 10 * s},${by - 32 * s} ${bx + 14 * s},${by - 14 * s} ${bx},${by - 20 * s}`} fill="#000" opacity={0.12} />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx={bx} cy={by + 2} rx={13 * s} ry={6 * s} fill="#000" opacity={0.12} />
      <rect x={bx - 3 * s} y={by - 16 * s} width={6 * s} height={17 * s} rx={2} fill="#7a4b2a" />
      <circle cx={bx} cy={by - 28 * s} r={15 * s} fill={green} />
      <circle cx={bx - 6 * s} cy={by - 33 * s} r={9 * s} fill={shade(green, 0.18)} />
      <circle cx={bx + 7 * s} cy={by - 24 * s} r={10 * s} fill={shade(green, -0.12)} />
    </g>
  );
}

export function Flower({ x, y, color }: { x: number; y: number; color: string }) {
  const [bx, by] = P(x, y, 0);
  return (
    <g>
      <rect x={bx - 0.6} y={by - 6} width={1.2} height={6} fill="#3f8f4f" />
      <circle cx={bx} cy={by - 7} r={2.6} fill={color} />
      <circle cx={bx} cy={by - 7} r={1} fill="#fff4c2" />
    </g>
  );
}

export function Rock({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const [bx, by] = P(x, y, 0);
  return (
    <g>
      <ellipse cx={bx} cy={by} rx={7 * s} ry={3.5 * s} fill="#000" opacity={0.12} />
      <path d={`M${bx - 7 * s},${by} l${3 * s},${-7 * s} l${7 * s},${-2 * s} l${4 * s},${6 * s} l${-2 * s},${4 * s} z`} fill="#9aa3b5" />
      <path d={`M${bx - 4 * s},${by - 7 * s} l${7 * s},${-2 * s} l${-1 * s},${5 * s} z`} fill="#c2c9d6" />
    </g>
  );
}

export function Interactive({ id, selected, onSelect, label, children }: { id: string; selected?: string | null; onSelect?: (id: string) => void; label: string; children: ReactNode }) {
  if (!onSelect) return <g>{children}</g>;
  return (
    <g
      className="iso-part cursor-pointer outline-none"
      data-selected={selected === id}
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(id);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(id);
        }
      }}
    >
      {children}
    </g>
  );
}
