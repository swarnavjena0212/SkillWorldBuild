"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import type { BuildingId, BuildingLevels, CalamityType } from "@/types/game";
import { cn } from "@/lib/utils";
import { Flat, P, Rock, Tree } from "./iso";
import { HouseModel } from "./HouseModel";
import { Weather } from "./Weather";

const L = (f: number, w: number, r: number, win: number, g: number, fe: number, t: number, ws: number): BuildingLevels => ({
  foundation: f, walls: w, roof: r, windows: win, garden: g, fence: fe, furniture: t, workshop: ws,
});

/** Fictional neighbours. They give the village life, but players never interact destructively. */
export const NEIGHBOURS = [
  { id: "nw", name: "Riya's Family Home", ox: 0.3, oy: 0.3, levels: L(3, 3, 3, 2, 3, 2, 3, 2) },
  { id: "n", name: "Kwame's Hut", ox: 5.6, oy: 0.3, levels: L(1, 1, 1, 1, 1, 0, 1, 0) },
  { id: "ne", name: "Hana's House", ox: 11.9, oy: 0.3, levels: L(2, 3, 2, 2, 2, 1, 2, 0) },
  { id: "w", name: "Mateo's House", ox: 0.3, oy: 5.6, levels: L(2, 2, 2, 1, 1, 1, 1, 0) },
  { id: "sw", name: "Zara's Camp", ox: 0.3, oy: 11.9, levels: L(0, 0, 0, 0, 1, 0, 0, 0) },
  { id: "se", name: "Lucas' Brick House", ox: 11.9, oy: 11.9, levels: L(1, 2, 2, 1, 0, 1, 1, 1) },
];

const PLAYER = { ox: 5.6, oy: 5.6 };

/** Trees around the village edge so the wider view reads as countryside. */
const OUTER_TREES: [number, number, number, "round" | "pine"][] = [
  [-1.2, 3, 0.9, "pine"], [-1.5, 8, 0.8, "round"], [-1, 14, 0.9, "pine"], [3, -1.3, 0.85, "round"], [9, -1.4, 0.9, "pine"], [15, -1.2, 0.8, "round"],
  [18.3, 2, 0.9, "pine"], [18.5, 9, 0.8, "round"], [18.2, 15, 0.9, "pine"], [4, 18.4, 0.8, "round"], [12, 18.3, 0.85, "pine"],
];
const SIZE = 17;

export type WorldView = "full" | "compact" | "hero" | "focus";

interface Props {
  buildings: BuildingLevels;
  condition?: number;
  view?: WorldView;
  zoom?: number;
  selected?: string | null;
  onSelect?: (id: BuildingId | "expansion") => void;
  /** `ambient` is lingering post-event weather: lighter, and never shakes the screen. */
  weather?: { type: CalamityType; intensity: number; ambient?: boolean } | null;
  className?: string;
  overlay?: ReactNode;
}

function viewBox(view: WorldView, zoom: number) {
  if (view === "compact") return "-250 96 500 280";
  if (view === "focus") return "-215 70 430 290";
  const baseW = 1140;
  const baseH = 760;
  const z = view === "hero" ? 1.05 : zoom;
  const [cx, cy] = view === "hero" ? [0, 235] : [0, z > 1 ? 225 : 228];
  const w = baseW / z;
  const h = baseH / z;
  return `${cx - w / 2} ${cy - h / 2} ${w} ${h}`;
}

function Label({ x, y, text, tone = "light" }: { x: number; y: number; text: string; tone?: "light" | "gold" }) {
  const width = text.length * 6.6 + 18;
  return (
    <g pointerEvents="none">
      <rect x={x - width / 2} y={y - 12} width={width} height={22} rx={11} fill={tone === "gold" ? "#fcc93f" : "#0f1238"} opacity={tone === "gold" ? 1 : 0.72} />
      <text x={x} y={y + 3.5} textAnchor="middle" fontSize={11.5} fontWeight={700} fill={tone === "gold" ? "#0f1238" : "#fff"} fontFamily="var(--font-jakarta)">
        {text}
      </text>
    </g>
  );
}

export function IsoWorld({ buildings, condition = 100, view = "full", zoom = 1, selected, onSelect, weather, className, overlay }: Props) {
  const showLabels = view === "full";
  const tiles: ReactNode[] = [];
  for (let i = 0; i < SIZE; i++)
    for (let j = 0; j < SIZE; j++) if ((i + j) % 2 === 0) tiles.push(<Flat key={`${i}-${j}`} x={i} y={j} w={1} d={1} fill="#ffffff" opacity={0.045} />);

  const plots = [
    ...NEIGHBOURS.map((n) => ({ key: n.id, depth: n.ox + n.oy, node: <HouseModel key={n.id} ox={n.ox} oy={n.oy} levels={n.levels} /> })),
    {
      key: "player",
      depth: PLAYER.ox + PLAYER.oy,
      node: (
        <HouseModel
          key="player"
          ox={PLAYER.ox}
          oy={PLAYER.oy}
          levels={buildings}
          condition={condition}
          selected={selected}
          onSelect={onSelect as ((id: BuildingId) => void) | undefined}
          showZones={view === "full" && !!onSelect}
        />
      ),
    },
  ].sort((a, b) => a.depth - b.depth);

  const [px, py] = P(PLAYER.ox + 2.6, PLAYER.oy + 2.3, 3.1);

  return (
    <div className={cn(className?.includes("absolute") ? "" : "relative", "isolate overflow-hidden", weather?.type === "earthquake" && !weather.ambient && "animate-shake", className)}>
      {/* open countryside: the ground runs past every edge, so the village never floats */}
      <div className="absolute inset-0 -z-10 bg-[#79c784]" />

      <svg viewBox={viewBox(view, zoom)} preserveAspectRatio={view === "compact" || view === "focus" ? "xMidYMid slice" : "xMidYMid meet"} className="h-full w-full transition-[viewBox] duration-500" role="img" aria-label="Isometric village with your house">
        {/* ground */}
        <Flat x={-24} y={-24} w={SIZE + 48} d={SIZE + 48} fill="#79c784" />
        <Flat x={-0.4} y={-0.4} w={SIZE + 0.8} d={SIZE + 0.8} fill="#7fd08a" />
        {tiles}
        {OUTER_TREES.map(([x, y, s, k]) => (
          <Tree key={`o-${x}-${y}`} x={x} y={y} s={s} kind={k} />
        ))}

        {/* roads */}
        <Flat x={0} y={10.85} w={SIZE} d={0.75} fill="#ead7a8" />
        <Flat x={10.85} y={0} w={0.75} d={SIZE} fill="#ead7a8" />
        <Flat x={10.85} y={10.85} w={0.75} d={0.75} fill="#e1c98f" />

        {/* expansion zone */}
        <g
          onClick={onSelect ? () => onSelect("expansion") : undefined}
          className={onSelect ? "iso-part cursor-pointer" : undefined}
          data-selected={selected === "expansion"}
          role={onSelect ? "button" : undefined}
          aria-label={onSelect ? "Empty plot, locked" : undefined}
        >
          <Flat x={12.2} y={5.9} w={4.4} d={4.4} fill="#ffffff" opacity={0.18} dashed="#ffffff" />
          <Rock x={13.4} y={7.0} s={0.9} />
          <Rock x={15.6} y={9.4} s={0.7} />
        </g>
        <Tree x={16.2} y={6.2} s={0.8} kind="pine" />
        <Tree x={12.5} y={10.0} s={0.7} />

        {/* park */}
        <Flat x={6.4} y={12.6} w={3.2} d={2.2} fill="#8fd0e6" />
        <Flat x={6.6} y={12.75} w={2.8} d={1.85} fill="#5fb6d6" />
        {(
          [
            [6.0, 15.6, 0.9, "round"],
            [7.5, 16.2, 0.75, "pine"],
            [9.7, 15.4, 0.85, "round"],
            [10.3, 12.4, 0.7, "pine"],
            [5.9, 12.3, 0.65, "round"],
          ] as const
        ).map(([x, y, s, k]) => (
          <Tree key={`${x}-${y}`} x={x} y={y} s={s} kind={k} />
        ))}

        {plots.map((p) => p.node)}

        {/* edge trees in front */}
        <Tree x={16.4} y={16.3} s={0.8} kind="pine" />
        <Tree x={16.5} y={11.3} s={0.6} />

        {showLabels &&
          NEIGHBOURS.map((n) => {
            const [lx, ly] = P(n.ox + 2.5, n.oy + 2.3, n.levels.walls ? 3.1 : 1.9);
            return <Label key={n.id} x={lx} y={ly} text={n.name} />;
          })}
        {showLabels &&
          (() => {
            const [ex, ey] = P(14.4, 8.1, 0.6);
            return <Label x={ex} y={ey} text="🔒 Empty plot" />;
          })()}
        {view !== "compact" && view !== "focus" && (
          <motion.g animate={{ y: [0, -6, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }} pointerEvents="none">
            <Label x={px} y={py - 4} text="Your home" tone="gold" />
            <path d={`M${px - 6},${py + 6} L${px},${py + 14} L${px + 6},${py + 6}z`} fill="#fcc93f" />
          </motion.g>
        )}
      </svg>
      {weather && <Weather type={weather.type} intensity={weather.intensity} />}
      {overlay}
    </div>
  );
}
