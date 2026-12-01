"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import type { BuildingId, BuildingLevels } from "@/types/game";
import { Box, Flat, Flower, Gable, Interactive, LeftRect, P, poly, RightRect, Rock, shade, Tree } from "./iso";

const FOUND = ["", "#b9a88c", "#a9b1c1", "#8f97a8"];
const FOUND_H = [0, 0.1, 0.18, 0.28];
const ROOF = ["#8a6a4a", "#8b5a3c", "#c4553b", "#4b5568"];
const FLOWERS = ["#f472b6", "#fcd34d", "#a78bfa", "#fb7185", "#fde68a"];
const BRICK = "#b65a3c";
const RENDER = "#efe3cc";
const TIMBER = "#b9814c";

interface Props {
  ox: number;
  oy: number;
  levels: BuildingLevels;
  condition?: number;
  selected?: string | null;
  onSelect?: (id: BuildingId) => void;
  showZones?: boolean;
}

/** Footprint and height of the main house for each wall level. */
function dims(walls: number) {
  if (walls <= 1) return { x: 1.5, y: 1.4, w: 2.0, d: 1.6, h: 0.95 };
  if (walls === 2) return { x: 1.2, y: 1.2, w: 2.6, d: 2.0, h: 1.1 };
  return { x: 1.2, y: 1.2, w: 2.6, d: 2.0, h: 2.1 };
}

/** Animates a part in when its level changes, so upgrades visibly "drop" into place. */
function Part({ k, children }: { k: string; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      <motion.g key={k} initial={{ opacity: 0, y: -26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ type: "spring", stiffness: 220, damping: 16 }}>
        {children}
      </motion.g>
    </AnimatePresence>
  );
}

function Fence({ ox, oy, level, side }: { ox: number; oy: number; level: number; side: "back" | "front" }) {
  if (!level) return null;
  const segs =
    side === "back"
      ? [
          { x0: 0.1, y0: 0.1, x1: 4.9, y1: 0.1 },
          { x0: 0.1, y0: 0.1, x1: 0.1, y1: 4.9 },
        ]
      : [
          { x0: 0.1, y0: 4.9, x1: 2.05, y1: 4.9 },
          { x0: 2.85, y0: 4.9, x1: 4.9, y1: 4.9 },
          { x0: 4.9, y0: 0.1, x1: 4.9, y1: 4.9 },
        ];
  if (level >= 2) {
    return (
      <g>
        {segs.map((s, i) => {
          const alongX = s.y0 === s.y1;
          return <Box key={i} x={ox + s.x0 - (alongX ? 0 : 0.07)} y={oy + s.y0 - (alongX ? 0.07 : 0)} w={alongX ? s.x1 - s.x0 : 0.14} d={alongX ? 0.14 : s.y1 - s.y0} h={0.3} color={BRICK} top="#c98b72" />;
        })}
      </g>
    );
  }
  return (
    <g>
      {segs.map((s, i) => {
        const len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
        const n = Math.max(2, Math.round(len / 0.45));
        const posts = Array.from({ length: n + 1 }, (_, k) => [s.x0 + ((s.x1 - s.x0) * k) / n, s.y0 + ((s.y1 - s.y0) * k) / n]);
        return (
          <g key={i}>
            {[0.12, 0.26].map((z) => (
              <polyline key={z} points={poly(P(ox + s.x0, oy + s.y0, z), P(ox + s.x1, oy + s.y1, z))} stroke="#f3ead8" strokeWidth={2.4} strokeLinecap="round" />
            ))}
            {posts.map(([px, py], k) => (
              <Box key={k} x={ox + px - 0.04} y={oy + py - 0.04} w={0.08} d={0.08} h={0.34} color="#f1e6d0" />
            ))}
          </g>
        );
      })}
    </g>
  );
}

/** Garden study shed: a small, real-world home office. */
function Workspace({ ox, oy, level }: { ox: number; oy: number; level: number }) {
  const x = ox + 3.95;
  const y = oy + 0.3;
  const wall = level >= 2 ? "#dfe3ea" : "#c49a6c";
  return (
    <g>
      <Box x={x} y={y} w={0.9} d={0.85} h={0.62} color={wall} />
      <LeftRect Y={y + 0.851} x0={x + 0.1} x1={x + 0.62} z0={0.22} z1={0.5} fill={level >= 2 ? "#ffd76a" : "#9fd6ef"} stroke="#fff" />
      <RightRect X={x + 0.901} y0={y + 0.25} y1={y + 0.6} z0={0} z1={0.48} fill="#5b3a22" />
      {/* desk + monitor visible through the window */}
      {(() => {
        const [mx, my] = P(x + 0.36, y + 0.852, 0.36);
        return <rect x={mx - 4} y={my - 3} width={8} height={5} rx={1} fill="#334155" opacity={0.8} />;
      })()}
      <Gable x={x - 0.05} y={y - 0.05} z={0.62} w={1.0} d={0.95} h={0.32} color={level >= 2 ? "#4b5568" : "#7a5236"} end={shade(wall, -0.2)} />
      {level >= 2 && (
        <polygon
          points={poly(P(x + 0.15, y + 0.5, 0.75), P(x + 0.8, y + 0.5, 0.75), P(x + 0.8, y + 0.85, 0.65), P(x + 0.15, y + 0.85, 0.65))}
          fill="#1e3a8a"
          stroke="#93c5fd"
          strokeWidth={0.8}
        />
      )}
    </g>
  );
}

function Garden({ ox, oy, level }: { ox: number; oy: number; level: number }) {
  if (!level) return null;
  const flowers: [number, number][] = [
    [3.0, 3.8], [3.25, 3.9], [3.5, 3.78], [3.15, 4.15], [3.45, 4.1], [1.25, 3.75], [1.5, 3.85], [1.75, 3.72], [1.4, 4.05], [1.7, 4.12],
  ];
  return (
    <g>
      {level >= 3 && (
        <g>
          <Flat x={ox + 0.3} y={oy + 3.75} w={0.75} d={1.0} fill="#8a6142" />
          {[0.42, 0.62, 0.82].map((cx) =>
            [3.9, 4.15, 4.4, 4.6].map((cy) => {
              const [px, py] = P(ox + cx, oy + cy, 0);
              return <circle key={`${cx}-${cy}`} cx={px} cy={py - 2} r={2.6} fill="#5cb85c" />;
            }),
          )}
        </g>
      )}
      {flowers.map(([fx, fy], i) => (
        <Flower key={i} x={ox + fx} y={oy + fy} color={FLOWERS[i % FLOWERS.length]} />
      ))}
      {level >= 2 && (
        <g>
          <Tree x={ox + 0.6} y={oy + 2.2} s={0.7} />
          <Tree x={ox + 4.55} y={oy + 4.4} s={0.6} />
        </g>
      )}
    </g>
  );
}

function Furniture({ ox, oy, level, d }: { ox: number; oy: number; level: number; d: ReturnType<typeof dims> }) {
  if (!level) return null;
  const front = oy + d.y + d.d;
  return (
    <g>
      {level >= 2 && <Box x={ox + d.x} y={front} w={d.w} d={0.55} h={0.07} color="#b07a4a" top="#c9935f" />}
      {/* bench (lvl1) or two chairs + table (lvl2+) on the porch */}
      {level === 1 ? (
        <g>
          <Box x={ox + d.x + 0.15} y={front + 0.2} w={0.5} d={0.14} h={0.16} color="#8b5a3c" />
          <Box x={ox + d.x + 0.15} y={front + 0.14} w={0.5} d={0.05} h={0.32} color="#7a4b2e" />
        </g>
      ) : (
        <g>
          {[0.15, 0.62].map((dx) => (
            <g key={dx}>
              <Box x={ox + d.x + dx} y={front + 0.18} z={0.07} w={0.22} d={0.22} h={0.14} color="#f1f5f9" />
              <Box x={ox + d.x + dx} y={front + 0.14} z={0.07} w={0.22} d={0.05} h={0.3} color="#e2e8f0" />
            </g>
          ))}
          <Box x={ox + d.x + 0.42} y={front + 0.22} z={0.07} w={0.16} d={0.16} h={0.18} color="#8b5a3c" />
        </g>
      )}
      {level >= 3 && (
        <g>
          <Flat x={ox + 3.9} y={oy + 2.3} w={0.9} d={0.9} fill="#d6c3a5" />
          <Box x={ox + 4.25} y={oy + 2.65} w={0.24} d={0.24} h={0.2} color="#f8fafc" />
          {(() => {
            const [px, py] = P(ox + 4.37, oy + 2.77, 0.2);
            return (
              <g>
                <line x1={px} y1={py} x2={px} y2={py - 30} stroke="#64748b" strokeWidth={1.6} />
                <path d={`M${px - 22},${py - 24} L${px},${py - 38} L${px + 22},${py - 24} Z`} fill="#0ea5a4" />
                <path d={`M${px},${py - 38} L${px + 22},${py - 24} L${px},${py - 26} Z`} fill="#0b7f7e" />
              </g>
            );
          })()}
        </g>
      )}
    </g>
  );
}

function Damage({ ox, oy, condition, walls, fz, d }: { ox: number; oy: number; condition: number; walls: number; fz: number; d: ReturnType<typeof dims> }) {
  if (condition >= 95) return null;
  const wx = ox + d.x;
  const wy = oy + d.y;
  const h = Math.min(d.h, 1.05);
  return (
    <g pointerEvents="none">
      {walls > 0 && (
        <polyline
          points={poly(P(wx + 0.4, wy + d.d + 0.002, fz + h * 0.95), P(wx + 0.55, wy + d.d + 0.002, fz + h * 0.7), P(wx + 0.45, wy + d.d + 0.002, fz + h * 0.55), P(wx + 0.62, wy + d.d + 0.002, fz + h * 0.35))}
          stroke="#3a2c25"
          strokeWidth={1.6}
          fill="none"
          strokeLinejoin="round"
        />
      )}
      {condition < 85 && walls > 0 && (
        <polyline points={poly(P(wx + d.w + 0.002, wy + 0.3, fz + h * 0.9), P(wx + d.w + 0.002, wy + 0.5, fz + h * 0.65), P(wx + d.w + 0.002, wy + 0.4, fz + h * 0.45))} stroke="#3a2c25" strokeWidth={1.4} fill="none" />
      )}
      {condition < 90 && (
        <g>
          <Rock x={ox + 3.95} y={oy + 3.55} s={0.55} />
          <Rock x={ox + 1.0} y={oy + 3.45} s={0.45} />
          {(() => {
            const [bx, by] = P(ox + 4.2, oy + 2.8, 0);
            return <rect x={bx - 10} y={by - 3} width={18} height={3} rx={1} fill="#9c6b3f" transform={`rotate(-18 ${bx} ${by})`} />;
          })()}
        </g>
      )}
      {condition < 75 && <Rock x={ox + 2.0} y={oy + 4.3} s={0.6} />}
    </g>
  );
}

function Windows({ wx, wy, d, fz, level, storeys }: { wx: number; wy: number; d: ReturnType<typeof dims>; fz: number; level: number; storeys: number }) {
  const lit = level >= 2;
  const storeyH = storeys === 2 ? d.h / 2 : d.h;
  const leftXs: [number, number][] = d.w > 2.2 ? [[0.3, 0.72], [1.88, 2.3]] : [[0.25, 0.6]];
  const rightYs: [number, number][] = d.d > 1.8 ? [[0.4, 0.85], [1.15, 1.6]] : [[0.5, 1.05]];
  const floors = Array.from({ length: storeys }, (_, i) => i);
  return (
    <g>
      {floors.map((f) => {
        const z0 = fz + f * storeyH + storeyH * 0.4;
        const z1 = fz + f * storeyH + storeyH * 0.72;
        return (
          <g key={f}>
            {(f === 1 ? [...leftXs, [1.1, 1.5] as [number, number]] : leftXs).map(([a, b]) => (
              <g key={a}>
                <LeftRect Y={wy + d.d + 0.004} x0={wx + a} x1={wx + b} z0={z0} z1={z1} fill={lit ? "#ffd76a" : "#9fd6ef"} stroke="#fffaf0" />
                {lit && <Box x={wx + a} y={wy + d.d} z={z0 - 0.08} w={b - a} d={0.1} h={0.07} color="#5cb85c" />}
              </g>
            ))}
            {rightYs.map(([a, b]) => (
              <RightRect key={a} X={wx + d.w + 0.004} y0={wy + a} y1={wy + b} z0={z0} z1={z1} fill={lit ? "#f4c24f" : "#7cc0e0"} stroke="#f3e7cc" />
            ))}
          </g>
        );
      })}
    </g>
  );
}

export function HouseModel({ ox, oy, levels, condition = 100, selected, onSelect, showZones }: Props) {
  const fz = FOUND_H[levels.foundation];
  const d = dims(levels.walls);
  const wx = ox + d.x;
  const wy = oy + d.y;
  const storeys = levels.walls >= 3 ? 2 : 1;
  const pick = onSelect ? (id: string) => onSelect(id as BuildingId) : undefined;

  const ghost = (id: BuildingId, x: number, y: number, w: number, dd: number, label: string) =>
    showZones && levels[id] === 0 ? (
      <Interactive id={id} selected={selected} onSelect={pick} label={label}>
        <Flat x={x} y={y} w={w} d={dd} fill="#ffffff" opacity={0.28} dashed="#ffffff" />
        {(() => {
          const [cx, cy] = P(x + w / 2, y + dd / 2, 0);
          return (
            <g>
              <circle cx={cx} cy={cy} r={9} fill="#7c3aed" />
              <path d={`M${cx - 4},${cy}h8M${cx},${cy - 4}v8`} stroke="#fff" strokeWidth={2} strokeLinecap="round" />
            </g>
          );
        })()}
      </Interactive>
    ) : null;

  const wallColor = levels.walls === 1 ? TIMBER : BRICK;

  return (
    <g>
      {/* plot and path */}
      <Flat x={ox + 0.05} y={oy + 0.05} w={4.9} d={4.9} fill="#8fd99b" />
      <Flat x={ox + 2.2} y={oy + 3.3} w={0.55} d={1.7} fill="#e6d3a8" />
      <Tree x={ox + 0.55} y={oy + 0.6} s={0.75} />

      <Interactive id="fence" selected={selected} onSelect={pick} label="Fence">
        <Part k={`fb-${levels.fence}`}>
          <Fence ox={ox} oy={oy} level={levels.fence} side="back" />
        </Part>
      </Interactive>

      {ghost("workshop", ox + 3.95, oy + 0.3, 0.9, 0.85, "Build a workspace")}
      {levels.workshop > 0 && (
        <Interactive id="workshop" selected={selected} onSelect={pick} label="Workspace">
          <Part k={`ws-${levels.workshop}`}>
            <Workspace ox={ox} oy={oy} level={levels.workshop} />
          </Part>
        </Interactive>
      )}

      {/* foundation */}
      <Interactive id="foundation" selected={selected} onSelect={pick} label="Foundation">
        <Part k={`f-${levels.foundation}`}>
          {levels.foundation === 0 ? (
            <Flat x={ox + 1} y={oy + 1} w={3} d={2.4} fill="#c7a77a" />
          ) : (
            <Box x={ox + 1} y={oy + 1} w={3} d={2.4} h={fz} color={FOUND[levels.foundation]} />
          )}
        </Part>
      </Interactive>

      {levels.walls === 0 ? (
        <Interactive id="walls" selected={selected} onSelect={pick} label="Shelter">
          <Gable x={ox + 1.6} y={oy + 1.6} z={fz} w={1.8} d={1.4} h={0.9} color="#5f8f5a" end="#4d7749" />
          <polygon points={poly(P(ox + 3.4, oy + 2.0, fz), P(ox + 3.4, oy + 2.6, fz), P(ox + 3.4, oy + 2.3, fz + 0.55))} fill="#2f3b2c" />
          {(() => {
            const [bx, by] = P(ox + 4.0, oy + 3.7, 0);
            return (
              <g>
                {[-6, 0, 6].map((dx) => (
                  <ellipse key={dx} cx={bx + dx} cy={by + (dx === 0 ? 2 : 0)} rx={3} ry={2} fill="#9aa3b5" />
                ))}
                <path d={`M${bx - 3},${by - 1} q3,-11 6,0z`} fill="#fb923c" />
              </g>
            );
          })()}
        </Interactive>
      ) : (
        <>
          <Interactive id="walls" selected={selected} onSelect={pick} label="Walls">
            <Part k={`w-${levels.walls}`}>
              {storeys === 2 ? (
                <g>
                  <Box x={wx} y={wy} z={fz} w={d.w} d={d.d} h={d.h / 2} color={BRICK} />
                  <Box x={wx} y={wy} z={fz + d.h / 2} w={d.w} d={d.d} h={d.h / 2} color={RENDER} />
                  <LeftRect Y={wy + d.d + 0.003} x0={wx} x1={wx + d.w} z0={fz + d.h / 2 - 0.03} z1={fz + d.h / 2 + 0.03} fill="#f8fafc" />
                </g>
              ) : (
                <Box x={wx} y={wy} z={fz} w={d.w} d={d.d} h={d.h} color={wallColor} />
              )}
              {/* timber planks or brick courses */}
              {(levels.walls === 1 ? [0.25, 0.5, 0.75] : [0.2, 0.4, 0.6, 0.8]).map((t) => {
                const hh = storeys === 2 ? d.h / 2 : d.h;
                const z = fz + hh * t;
                return (
                  <g key={t} opacity={0.35}>
                    <polyline points={poly(P(wx, wy + d.d, z), P(wx + d.w, wy + d.d, z))} stroke={levels.walls === 1 ? "#7a4b2e" : "#f3d6c8"} strokeWidth={1} />
                    <polyline points={poly(P(wx + d.w, wy, z), P(wx + d.w, wy + d.d, z))} stroke={levels.walls === 1 ? "#6b3f24" : "#e8c4b2"} strokeWidth={1} />
                  </g>
                );
              })}
              {/* front door */}
              <LeftRect Y={wy + d.d + 0.003} x0={wx + d.w / 2 - 0.22} x1={wx + d.w / 2 + 0.22} z0={fz} z1={fz + 0.64} fill={levels.walls >= 2 ? "#1f4e5f" : "#5b3a22"} />
              {(() => {
                const [kx, ky] = P(wx + d.w / 2 + 0.14, wy + d.d + 0.003, fz + 0.32);
                return <circle cx={kx} cy={ky} r={1.6} fill="#fcc93f" />;
              })()}
            </Part>
          </Interactive>

          {levels.windows > 0 && (
            <Interactive id="windows" selected={selected} onSelect={pick} label="Windows">
              <Part k={`win-${levels.windows}-${levels.walls}`}>
                <Windows wx={wx} wy={wy} d={d} fz={fz} level={levels.windows} storeys={storeys} />
              </Part>
            </Interactive>
          )}

          <Interactive id="roof" selected={selected} onSelect={pick} label="Roof">
            <Part k={`r-${levels.roof}-${levels.walls}`}>
              {levels.roof === 0 ? (
                <Box x={wx - 0.05} y={wy - 0.05} z={fz + d.h} w={d.w + 0.1} d={d.d + 0.1} h={0.06} color={ROOF[0]} />
              ) : (
                <g>
                  {levels.roof === 3 && <Box x={wx + d.w * 0.72} y={wy + 0.3} z={fz + d.h + 0.2} w={0.26} d={0.26} h={0.85} color="#9a5a44" />}
                  <Gable x={wx - 0.14} y={wy - 0.14} z={fz + d.h} w={d.w + 0.28} d={d.d + 0.28} h={0.8} color={ROOF[levels.roof]} end={shade(storeys === 2 ? RENDER : wallColor, -0.22)} />
                  {levels.roof === 3 &&
                    [0, 1, 2].map((i) => {
                      const [cx, cy] = P(wx + d.w * 0.72 + 0.13, wy + 0.43, fz + d.h + 1.1);
                      return <circle key={i} cx={cx} cy={cy - 4} r={5 + i} fill="#e5e7eb" opacity={0.7} className="animate-smoke" style={{ animationDelay: `${i}s`, transformBox: "fill-box", transformOrigin: "center" }} />;
                    })}
                </g>
              )}
            </Part>
          </Interactive>
        </>
      )}

      <Interactive id="furniture" selected={selected} onSelect={pick} label="Furniture">
        <Part k={`fu-${levels.furniture}-${levels.walls}`}>
          <Furniture ox={ox} oy={oy} level={levels.walls ? levels.furniture : 0} d={d} />
        </Part>
      </Interactive>

      {ghost("garden", ox + 2.95, oy + 3.65, 0.9, 0.7, "Plant a garden")}
      <Interactive id="garden" selected={selected} onSelect={pick} label="Garden">
        <Part k={`g-${levels.garden}`}>
          <Garden ox={ox} oy={oy} level={levels.garden} />
        </Part>
      </Interactive>

      {ghost("fence", ox + 4.45, oy + 4.45, 0.4, 0.4, "Build a fence")}
      <Interactive id="fence" selected={selected} onSelect={pick} label="Fence">
        <Part k={`ff-${levels.fence}`}>
          <Fence ox={ox} oy={oy} level={levels.fence} side="front" />
        </Part>
      </Interactive>

      <Damage ox={ox} oy={oy} condition={condition} walls={levels.walls} fz={fz} d={d} />
    </g>
  );
}
