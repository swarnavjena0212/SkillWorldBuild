"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import type { BuildingId, BuildingLevels } from "@/types/game";
import { Box, Flat, Flower, Gable, Interactive, LeftRect, P, poly, Pyramid, RightRect, Rock, shade, Tree } from "./iso";

const WALL = ["", "#c98d55", "#c6ccd8", "#f2ebde"];
const ROOF = ["#8a6a4a", "#dcb45b", "#d4583f", "#4f5b7d"];
const FOUND = ["", "#b9a88c", "#a9b1c1", "#7d8699"];
const FOUND_H = [0, 0.12, 0.22, 0.32];
const WALL_H = [0, 1.0, 1.15, 1.35];
const FLOWERS = ["#f472b6", "#fcd34d", "#a78bfa", "#fb7185", "#fde68a"];

interface Props {
  ox: number;
  oy: number;
  levels: BuildingLevels;
  condition?: number;
  selected?: string | null;
  onSelect?: (id: BuildingId) => void;
  showZones?: boolean;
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
  const segs: { x0: number; y0: number; x1: number; y1: number }[] =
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
          return (
            <Box
              key={i}
              x={ox + s.x0 - (alongX ? 0 : 0.07)}
              y={oy + s.y0 - (alongX ? 0.07 : 0)}
              w={alongX ? s.x1 - s.x0 : 0.14}
              d={alongX ? 0.14 : s.y1 - s.y0}
              h={0.28}
              color="#aab2c2"
            />
          );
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
              <polyline key={z} points={poly(P(ox + s.x0, oy + s.y0, z), P(ox + s.x1, oy + s.y1, z))} stroke="#e7c28f" strokeWidth={2.4} strokeLinecap="round" />
            ))}
            {posts.map(([px, py], k) => (
              <Box key={k} x={ox + px - 0.04} y={oy + py - 0.04} w={0.08} d={0.08} h={0.34} color="#d6a66a" />
            ))}
          </g>
        );
      })}
    </g>
  );
}

function Tower({ ox, oy, level }: { ox: number; oy: number; level: number }) {
  const x = ox + 4.1;
  const y = oy + 0.35;
  if (level === 1) {
    return (
      <g>
        {[
          [0, 0],
          [0.58, 0],
          [0, 0.58],
          [0.58, 0.58],
        ].map(([dx, dy], i) => (
          <Box key={i} x={x + dx} y={y + dy} w={0.08} d={0.08} h={1.35} color="#a8713f" />
        ))}
        <Box x={x - 0.04} y={y - 0.04} w={0.74} d={0.74} h={0.1} z={1.3} color="#c98d55" />
        <Pyramid x={x - 0.04} y={y - 0.04} z={1.4} w={0.74} d={0.74} h={0.5} color="#dcb45b" />
      </g>
    );
  }
  const h = level === 2 ? 1.9 : 2.3;
  const color = level === 2 ? "#b7bfcd" : "#f2ebde";
  return (
    <g>
      <Box x={x} y={y} w={0.66} d={0.66} h={h} color={color} />
      <LeftRect Y={y + 0.661} x0={x + 0.27} x1={x + 0.39} z0={h * 0.5} z1={h * 0.7} fill="#2c2f4a" />
      <RightRect X={x + 0.661} y0={y + 0.27} y1={y + 0.39} z0={h * 0.5} z1={h * 0.7} fill="#2c2f4a" />
      {level === 3 && <LeftRect Y={y + 0.662} x0={x} x1={x + 0.66} z0={h - 0.3} z1={h - 0.18} fill="#7c3aed" />}
      {[
        [0, 0],
        [0.5, 0],
        [0, 0.5],
        [0.5, 0.5],
      ].map(([dx, dy], i) => (
        <Box key={i} x={x + dx} y={y + dy} z={h} w={0.16} d={0.16} h={0.14} color={color} />
      ))}
      <Pyramid x={x + 0.08} y={y + 0.08} z={h + 0.14} w={0.5} d={0.5} h={0.6} color={level === 3 ? "#6d28d9" : "#4f5b7d"} />
      {level === 3 && (
        <g>
          {(() => {
            const [bx, by] = P(x + 0.33, y + 0.33, h + 0.74);
            return (
              <g>
                <line x1={bx} y1={by} x2={bx} y2={by - 26} stroke="#5b4636" strokeWidth={1.6} />
                <path d={`M${bx},${by - 26} l14,4 l-14,5 z`} fill="#fcc93f" />
                <circle cx={bx} cy={by + 6} r={9} fill="#fcc93f" opacity={0.35} className="animate-twinkle" />
              </g>
            );
          })()}
        </g>
      )}
    </g>
  );
}

function Workshop({ ox, oy, level }: { ox: number; oy: number; level: number }) {
  const x = ox + 0.2;
  const y = oy + 3.8;
  const wall = level >= 2 ? "#b4bccb" : "#a8713f";
  const [cx, cy] = P(x + 0.7, y + 0.2, 1.25);
  return (
    <g>
      <Box x={x} y={y} w={0.95} d={0.85} h={0.6} color={wall} />
      <LeftRect Y={y + 0.851} x0={x + 0.15} x1={x + 0.45} z0={0} z1={0.42} fill="#4a3224" />
      <RightRect X={x + 0.951} y0={y + 0.25} y1={y + 0.55} z0={0.25} z1={0.45} fill={level >= 2 ? "#ffd76a" : "#8fd3f4"} />
      <Box x={x + 0.62} y={y + 0.1} z={0.6} w={0.16} d={0.16} h={0.6} color="#8a8f9e" />
      <Gable x={x - 0.06} y={y - 0.06} z={0.6} w={1.07} d={0.97} h={0.45} color="#b4523d" end={shade(wall, -0.2)} />
      <g>
        {[0, 1, 2].map((i) => (
          <circle key={i} cx={cx} cy={cy - 6} r={4 + i} fill="#e5e7eb" opacity={0.7} className="animate-smoke" style={{ animationDelay: `${i * 1}s`, transformBox: "fill-box", transformOrigin: "center" }} />
        ))}
      </g>
    </g>
  );
}

function Garden({ ox, oy, level }: { ox: number; oy: number; level: number }) {
  if (!level) return null;
  const flowers: [number, number][] = [
    [3.35, 3.75], [3.6, 3.85], [3.85, 3.72], [3.5, 4.15], [3.8, 4.05], [4.05, 4.3],
    [1.35, 3.75], [1.6, 3.85], [1.85, 3.7], [1.5, 4.05],
  ];
  return (
    <g>
      {level >= 3 && (
        <g>
          <Flat x={ox + 3.05} y={oy + 3.95} w={1.5} d={0.85} fill="#8fd0e6" />
          <Flat x={ox + 3.15} y={oy + 4.02} w={1.3} d={0.7} fill="#5fb6d6" />
          {(() => {
            const [px, py] = P(ox + 3.7, oy + 4.35, 0);
            return (
              <g>
                <ellipse cx={px - 8} cy={py} rx={4} ry={2} fill="#4caf63" />
                <ellipse cx={px + 10} cy={py - 3} rx={3.5} ry={1.8} fill="#4caf63" />
                <ellipse cx={px + 2} cy={py + 3} rx={3} ry={1.4} fill="#f59e0b" />
              </g>
            );
          })()}
        </g>
      )}
      {(level >= 3 ? flowers.slice(6) : flowers).map(([fx, fy], i) => (
        <Flower key={i} x={ox + fx} y={oy + fy} color={FLOWERS[i % FLOWERS.length]} />
      ))}
      {level >= 2 && (
        <g>
          <Box x={ox + 1.1} y={oy + 3.42} w={0.95} d={0.18} h={0.22} color="#3f9d5a" />
          <Box x={ox + 2.85} y={oy + 3.42} w={1.05} d={0.18} h={0.22} color="#3f9d5a" />
          <Tree x={ox + 4.55} y={oy + 2.3} s={0.55} />
          <Tree x={ox + 4.5} y={oy + 3.4} s={0.5} kind="pine" />
        </g>
      )}
    </g>
  );
}

function Damage({ ox, oy, condition, walls, fz, wallH }: { ox: number; oy: number; condition: number; walls: number; fz: number; wallH: number }) {
  if (condition >= 95) return null;
  const wx = ox + 1.2;
  const wy = oy + 1.2;
  return (
    <g pointerEvents="none">
      {walls > 0 && (
        <polyline
          points={poly(P(wx + 0.4, wy + 2.002, fz + wallH * 0.95), P(wx + 0.55, wy + 2.002, fz + wallH * 0.7), P(wx + 0.45, wy + 2.002, fz + wallH * 0.55), P(wx + 0.62, wy + 2.002, fz + wallH * 0.35))}
          stroke="#3a2c25"
          strokeWidth={1.6}
          fill="none"
          strokeLinejoin="round"
        />
      )}
      {condition < 85 && walls > 0 && (
        <polyline
          points={poly(P(wx + 2.602, wy + 0.3, fz + wallH * 0.9), P(wx + 2.602, wy + 0.5, fz + wallH * 0.65), P(wx + 2.602, wy + 0.4, fz + wallH * 0.45))}
          stroke="#3a2c25"
          strokeWidth={1.4}
          fill="none"
        />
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

export function HouseModel({ ox, oy, levels, condition = 100, selected, onSelect, showZones }: Props) {
  const fz = FOUND_H[levels.foundation];
  const wallH = WALL_H[levels.walls];
  const wx = ox + 1.2;
  const wy = oy + 1.2;
  const ww = 2.6;
  const wd = 2.0;
  const pick = onSelect ? (id: string) => onSelect(id as BuildingId) : undefined;

  const ghost = (id: BuildingId, x: number, y: number, w: number, d: number, label: string) =>
    showZones && levels[id] === 0 ? (
      <Interactive id={id} selected={selected} onSelect={pick} label={label}>
        <Flat x={x} y={y} w={w} d={d} fill="#ffffff" opacity={0.28} dashed="#ffffff" />
        {(() => {
          const [cx, cy] = P(x + w / 2, y + d / 2, 0);
          return (
            <g>
              <circle cx={cx} cy={cy} r={9} fill="#7c3aed" />
              <path d={`M${cx - 4},${cy}h8M${cx},${cy - 4}v8`} stroke="#fff" strokeWidth={2} strokeLinecap="round" />
            </g>
          );
        })()}
      </Interactive>
    ) : null;

  return (
    <g>
      {/* plot */}
      <Flat x={ox + 0.05} y={oy + 0.05} w={4.9} d={4.9} fill="#8fd99b" />
      <Flat x={ox + 2.2} y={oy + 3.3} w={0.55} d={1.7} fill="#ecd9a8" />
      <Tree x={ox + 0.55} y={oy + 0.6} s={0.75} kind="pine" />

      <Interactive id="fence" selected={selected} onSelect={pick} label="Fence">
        <Part k={`fb-${levels.fence}`}>
          <Fence ox={ox} oy={oy} level={levels.fence} side="back" />
        </Part>
      </Interactive>

      {ghost("tower", ox + 4.05, oy + 0.3, 0.75, 0.75, "Build a watchtower")}
      {levels.tower > 0 && (
        <Interactive id="tower" selected={selected} onSelect={pick} label="Watchtower">
          <Part k={`tower-${levels.tower}`}>
            <Tower ox={ox} oy={oy} level={levels.tower} />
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

      {/* walls or tent */}
      {levels.walls === 0 ? (
        <Interactive id="walls" selected={selected} onSelect={pick} label="Shelter">
          <Gable x={ox + 1.5} y={oy + 1.5} z={fz} w={2} d={1.6} h={1.0} color="#ead8ad" end="#d7bd88" />
          <polygon points={poly(P(ox + 3.5, oy + 1.95, fz), P(ox + 3.5, oy + 2.65, fz), P(ox + 3.5, oy + 2.3, fz + 0.62))} fill="#5a4630" />
          {(() => {
            const [bx, by] = P(ox + 4.1, oy + 3.9, 0);
            return (
              <g>
                <ellipse cx={bx} cy={by} rx={9} ry={4} fill="#6b5a4a" />
                <path d={`M${bx - 4},${by - 1} q4,-14 8,0z`} fill="#fb923c" className="animate-twinkle" />
              </g>
            );
          })()}
        </Interactive>
      ) : (
        <>
          <Interactive id="walls" selected={selected} onSelect={pick} label="Walls">
            <Part k={`w-${levels.walls}`}>
              <Box x={wx} y={wy} z={fz} w={ww} d={wd} h={wallH} color={WALL[levels.walls]} />
              {[1, 2, 3].map((k) => (
                <g key={k} opacity={levels.walls === 3 ? 0 : 0.35}>
                  <polyline points={poly(P(wx, wy + wd, fz + (k * wallH) / 4), P(wx + ww, wy + wd, fz + (k * wallH) / 4))} stroke={shade(WALL[levels.walls], -0.4)} strokeWidth={1} />
                  <polyline points={poly(P(wx + ww, wy, fz + (k * wallH) / 4), P(wx + ww, wy + wd, fz + (k * wallH) / 4))} stroke={shade(WALL[levels.walls], -0.5)} strokeWidth={1} />
                </g>
              ))}
              {levels.walls === 3 && (
                <g>
                  <LeftRect Y={wy + wd + 0.002} x0={wx} x1={wx + ww} z0={fz + wallH - 0.16} z1={fz + wallH - 0.06} fill="#7c3aed" />
                  <RightRect X={wx + ww + 0.002} y0={wy} y1={wy + wd} z0={fz + wallH - 0.16} z1={fz + wallH - 0.06} fill="#5b21b6" />
                </g>
              )}
              <LeftRect Y={wy + wd + 0.003} x0={wx + 1.08} x1={wx + 1.52} z0={fz} z1={fz + 0.64} fill={levels.walls === 3 ? "#6d28d9" : "#5b3a22"} />
              {(() => {
                const [kx, ky] = P(wx + 1.44, wy + wd + 0.003, fz + 0.32);
                return <circle cx={kx} cy={ky} r={1.6} fill="#fcc93f" />;
              })()}
            </Part>
          </Interactive>

          {levels.windows > 0 && (
            <Interactive id="windows" selected={selected} onSelect={pick} label="Windows">
              <Part k={`win-${levels.windows}`}>
                {(() => {
                  const fill = levels.windows >= 2 ? "#ffd76a" : "#8fd3f4";
                  const z0 = fz + wallH * 0.42;
                  const z1 = fz + wallH * 0.72;
                  return (
                    <g>
                      {[
                        [0.3, 0.72],
                        [1.88, 2.3],
                      ].map(([a, b]) => (
                        <LeftRect key={a} Y={wy + wd + 0.004} x0={wx + a} x1={wx + b} z0={z0} z1={z1} fill={fill} stroke="#fff8e6" />
                      ))}
                      {[
                        [0.4, 0.85],
                        [1.15, 1.6],
                      ].map(([a, b]) => (
                        <RightRect key={a} X={wx + ww + 0.004} y0={wy + a} y1={wy + b} z0={z0} z1={z1} fill={levels.windows >= 2 ? "#f4c24f" : "#6cb8dc"} stroke="#f3e7cc" />
                      ))}
                      {levels.windows >= 2 &&
                        [
                          [wx + 0.51, wy + wd],
                          [wx + 2.09, wy + wd],
                        ].map(([gx, gy], i) => {
                          const [cx, cy] = P(gx, gy, (z0 + z1) / 2);
                          return <circle key={i} cx={cx} cy={cy} r={14} fill="#ffd76a" opacity={0.25} />;
                        })}
                    </g>
                  );
                })()}
              </Part>
            </Interactive>
          )}

          <Interactive id="roof" selected={selected} onSelect={pick} label="Roof">
            <Part k={`r-${levels.roof}`}>
              {levels.roof === 0 ? (
                <Box x={wx - 0.05} y={wy - 0.05} z={fz + wallH} w={ww + 0.1} d={wd + 0.1} h={0.06} color={ROOF[0]} />
              ) : (
                <g>
                  {levels.roof === 3 && <Box x={wx + 1.9} y={wy + 0.3} z={fz + wallH + 0.2} w={0.26} d={0.26} h={0.85} color="#8a8f9e" />}
                  <Gable
                    x={wx - 0.14}
                    y={wy - 0.14}
                    z={fz + wallH}
                    w={ww + 0.28}
                    d={wd + 0.28}
                    h={levels.roof === 3 ? 0.98 : 0.86}
                    color={ROOF[levels.roof]}
                    end={shade(WALL[levels.walls], -0.22)}
                  />
                  {levels.roof === 3 &&
                    [0, 1, 2].map((i) => {
                      const [cx, cy] = P(wx + 2.03, wy + 0.43, fz + wallH + 1.1);
                      return <circle key={i} cx={cx} cy={cy - 4} r={5 + i} fill="#e5e7eb" opacity={0.7} className="animate-smoke" style={{ animationDelay: `${i}s`, transformBox: "fill-box", transformOrigin: "center" }} />;
                    })}
                  {levels.roof === 1 &&
                    [0.25, 0.5, 0.75].map((t) => (
                      <polyline
                        key={t}
                        points={poly(P(wx - 0.14, wy - 0.14 + (wd + 0.28) * (0.5 + t / 2), fz + wallH + 0.86 * (1 - t)), P(wx + ww + 0.14, wy - 0.14 + (wd + 0.28) * (0.5 + t / 2), fz + wallH + 0.86 * (1 - t)))}
                        stroke="#b98f3c"
                        strokeWidth={1}
                        opacity={0.6}
                      />
                    ))}
                </g>
              )}
            </Part>
          </Interactive>
        </>
      )}

      {ghost("garden", ox + 3.1, oy + 3.65, 1.2, 0.8, "Plant a garden")}
      <Interactive id="garden" selected={selected} onSelect={pick} label="Garden">
        <Part k={`g-${levels.garden}`}>
          <Garden ox={ox} oy={oy} level={levels.garden} />
        </Part>
      </Interactive>

      {ghost("workshop", ox + 0.2, oy + 3.8, 0.95, 0.85, "Build a workshop")}
      {levels.workshop > 0 && (
        <Interactive id="workshop" selected={selected} onSelect={pick} label="Workshop">
          <Part k={`ws-${levels.workshop}`}>
            <Workshop ox={ox} oy={oy} level={levels.workshop} />
          </Part>
        </Interactive>
      )}

      {ghost("fence", ox + 4.45, oy + 4.45, 0.4, 0.4, "Build a fence")}
      <Interactive id="fence" selected={selected} onSelect={pick} label="Fence">
        <Part k={`ff-${levels.fence}`}>
          <Fence ox={ox} oy={oy} level={levels.fence} side="front" />
        </Part>
      </Interactive>

      <Damage ox={ox} oy={oy} condition={condition} walls={levels.walls} fz={fz} wallH={wallH} />
    </g>
  );
}
