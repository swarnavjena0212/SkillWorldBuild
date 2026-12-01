"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CircleCheck, CloudRain, Eye, EyeOff, Hammer, Lock, Maximize2, Shield, Sparkles, TriangleAlert, ZoomIn, ZoomOut } from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { Chip, ProgressBar } from "@/components/shared/ui";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { IsoWorld } from "@/components/world/IsoWorld";
import { BuildingIcon } from "@/components/world/BuildingIcon";
import { CostList } from "@/components/world/CostList";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { BUILDINGS } from "@/data/buildings";
import { buildingStatus, describeRequirement } from "@/lib/game-economy";
import { defenceStrength, houseTier } from "@/lib/progression";
import { CALAMITIES } from "@/lib/calamity";
import type { BuildingId } from "@/types/game";
import { cn, fmt } from "@/lib/utils";
import { useNow } from "@/components/shared/Countdown";

const ZOOMS = [1, 1.5, 2.2];

export default function WorldPage() {
  const s = useGameStore();
  const toast = useUi((u) => u.toast);
  const now = useNow();
  const [selected, setSelected] = useState<BuildingId | "expansion" | null>("walls");
  const [zoomIdx, setZoomIdx] = useState(1);
  const [showWeather, setShowWeather] = useState(true);

  const house = houseTier(s.buildings);
  const defence = defenceStrength(s.buildings);
  const active = s.world.events.find((e) => !e.repaired);
  const recent = active && now - active.at < 3 * 86_400_000 ? active : undefined;

  function upgrade(id: BuildingId) {
    const st = buildingStatus(s, id);
    const res = s.upgradeBuilding(id);
    if (!res.ok) return;
    toast({ tone: "reward", title: `${st.def.name}: ${st.next!.perk}`, body: st.def.defencePerLevel ? `Defence +${st.def.defencePerLevel}%` : "Your world just grew." });
    res.newBadges.forEach((b) => toast({ tone: "reward", title: `Badge unlocked: ${b.name}`, body: b.description }));
  }

  const sel = selected && selected !== "expansion" ? buildingStatus(s, selected) : null;

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_390px]">
      {/* ---------- Scene ---------- */}
      <section className="relative h-[58vh] min-h-[420px] overflow-hidden rounded-[32px] border border-line shadow-lift xl:h-[calc(100vh-130px)] xl:min-h-[620px]">
        <IsoWorld
          buildings={s.buildings}
          condition={s.world.condition}
          view="full"
          zoom={ZOOMS[zoomIdx]}
          selected={selected}
          onSelect={(id) => setSelected(id)}
          weather={recent && showWeather ? { type: recent.type, intensity: 1, ambient: true } : null}
          className="h-full"
        />

        {/* HUD: house */}
        <div className="pointer-events-none absolute left-3 top-3 right-3 flex items-start justify-between gap-3 sm:left-4 sm:top-4 sm:right-4">
          <div className="pointer-events-auto w-[min(290px,60vw)] rounded-3xl bg-night-900/85 p-3 text-white shadow-lift ring-1 ring-white/10 backdrop-blur sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/55">House Lv {house.level}</p>
              <Chip tone="dark">{s.world.condition}%</Chip>
            </div>
            <h2 className="mt-0.5 text-xl font-bold sm:text-2xl">{house.name}</h2>
            <div className="mt-2 hidden sm:block">
              <div className="mb-1 flex justify-between text-[11px] font-bold text-white/55">
                <span>Building progress</span>
                <span>{house.nextName ? `${house.upgradesToNext} to ${house.nextName}` : "Max tier"}</span>
              </div>
              <ProgressBar value={house.pct} color="bg-emerald-400" track="bg-white/10" />
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Shield className="h-4 w-4 text-sky-300" />
              <span className="text-sm font-semibold">Defence {defence}%</span>
              <ProgressBar value={defence / 100} color="bg-sky-400" track="bg-white/10" height="h-1.5" className="flex-1" />
            </div>
          </div>
          <div className="pointer-events-auto flex flex-col gap-2">
            <button onClick={() => setZoomIdx((z) => Math.min(ZOOMS.length - 1, z + 1))} disabled={zoomIdx === ZOOMS.length - 1} className="grid h-10 w-10 place-items-center rounded-2xl bg-white/90 text-ink shadow-soft hover:bg-white disabled:opacity-40" aria-label="Zoom in">
              <ZoomIn className="h-5 w-5" />
            </button>
            <button onClick={() => setZoomIdx((z) => Math.max(0, z - 1))} disabled={zoomIdx === 0} className="grid h-10 w-10 place-items-center rounded-2xl bg-white/90 text-ink shadow-soft hover:bg-white disabled:opacity-40" aria-label="Zoom out">
              <ZoomOut className="h-5 w-5" />
            </button>
            <button onClick={() => setZoomIdx(0)} className="grid h-10 w-10 place-items-center rounded-2xl bg-white/90 text-ink shadow-soft hover:bg-white" aria-label="Show whole village">
              <Maximize2 className="h-5 w-5" />
            </button>
            {recent && (
              <button onClick={() => setShowWeather((w) => !w)} className="grid h-10 w-10 place-items-center rounded-2xl bg-white/90 text-ink shadow-soft hover:bg-white" aria-label={showWeather ? "Hide weather" : "Show weather"}>
                {showWeather ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            )}
          </div>
        </div>

        {/* HUD: status */}
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center gap-2 sm:bottom-4 sm:left-4">
          {active ? (
            <Link href="/calamities" className="flex items-center gap-2 rounded-2xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-night-900 shadow-lift hover:bg-amber-300">
              <TriangleAlert className="h-4 w-4" />
              {CALAMITIES[active.type].name} damage ({active.damage}%). Repair now
            </Link>
          ) : (
            <span className="flex items-center gap-2 rounded-2xl bg-white/90 px-4 py-2.5 text-sm font-bold text-emerald-700 shadow-soft">
              <CloudRain className="h-4 w-4" /> Calm skies. Your house is in perfect shape.
            </span>
          )}
          <span className="hidden rounded-2xl bg-night-900/80 px-3 py-2.5 text-xs font-semibold text-white/80 backdrop-blur sm:block">Tap any part of your house to inspect it</span>
        </div>
      </section>

      {/* ---------- Panel ---------- */}
      <aside className="flex flex-col gap-4">
        <div className="rounded-3xl border border-line bg-white p-4 shadow-soft">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-muted">Available resources</p>
            <Link href="/practice" className="text-xs font-bold text-violet-600 hover:underline">
              Earn more →
            </Link>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {(["wood", "stone", "gold", "gems"] as const).map((k) => (
              <div key={k} className="rounded-2xl bg-surface px-2 py-2 text-center">
                <ResourceIcon kind={k} size={22} className="mx-auto" />
                <motion.p key={s.resources[k]} initial={{ scale: 1.3, color: "#7c3aed" }} animate={{ scale: 1, color: "#171a3d" }} className="mt-1 font-display text-lg font-semibold tabular-nums">
                  {fmt(s.resources[k])}
                </motion.p>
                <p className="text-[10px] font-bold uppercase text-muted">{k}</p>
              </div>
            ))}
          </div>
        </div>

        {/* selected detail */}
        <AnimatePresence mode="wait">
          {selected === "expansion" ? (
            <motion.div key="exp" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-3xl border border-line bg-white p-5 shadow-soft">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-surface-2">
                  <Lock className="h-5 w-5 text-muted" />
                </span>
                <div>
                  <h3 className="text-xl font-semibold">Expansion zone</h3>
                  <p className="text-sm text-muted">A second plot for skill districts</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-muted">Reach the <b className="text-ink">Mansion</b> tier to claim this land. Future seasons turn it into a Technology, Business or Analytics district unlocked by progress in those skills.</p>
              <Chip className="mt-3">Coming in Season 2</Chip>
            </motion.div>
          ) : sel ? (
            <motion.div key={sel.def.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-3xl border-2 border-violet-500 bg-white p-5 shadow-glow">
              <div className="flex items-center gap-3">
                <BuildingIcon id={sel.def.id} />
                <div className="min-w-0 flex-1">
                  <h3 className="text-xl font-semibold">{sel.def.name}</h3>
                  <p className="text-sm text-muted">
                    {sel.def.role} · Level {sel.level}/{sel.maxLevel}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex gap-1.5">
                {Array.from({ length: sel.maxLevel }, (_, i) => (
                  <span key={i} className={cn("h-2 flex-1 rounded-full", i < sel.level ? "bg-violet-600" : "bg-surface-2")} />
                ))}
              </div>
              <p className="mt-3 text-sm text-muted">{sel.def.description}</p>
              {sel.level > 0 && <p className="mt-2 text-sm font-semibold">Current: {sel.def.levels[sel.level - 1].perk}</p>}
              {sel.maxed ? (
                <p className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700">
                  <CircleCheck className="h-5 w-5" /> Fully upgraded
                </p>
              ) : (
                <div className="mt-4 space-y-3 rounded-2xl bg-surface p-3">
                  <p className="text-sm">
                    <span className="font-bold">Next: </span>
                    {sel.next!.perk}
                    {sel.def.defencePerLevel > 0 && <span className="text-sky-600"> (+{sel.def.defencePerLevel}% defence)</span>}
                  </p>
                  <CostList cost={sel.next!.cost} have={s.resources} />
                  {sel.next!.requirement && (
                    <p className={cn("flex items-center gap-1.5 text-sm font-semibold", sel.unlocked ? "text-emerald-600" : "text-amber-700")}>
                      {sel.unlocked ? <CircleCheck className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                      {describeRequirement(sel.next!.requirement)}
                    </p>
                  )}
                  <Button className="w-full" variant={sel.canUpgrade ? "gold" : "secondary"} disabled={!sel.canUpgrade} onClick={() => upgrade(sel.def.id)} icon={<Hammer className="h-4 w-4" />}>
                    {sel.level === 0 ? "Build" : "Upgrade"} {sel.def.name}
                  </Button>
                  {!sel.affordable && sel.unlocked && (
                    <ButtonLink href="/practice" variant="ghost" size="sm" className="w-full" icon={<Sparkles className="h-4 w-4" />}>
                      Earn resources in the Practice Arena
                    </ButtonLink>
                  )}
                </div>
              )}
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* inventory */}
        <div className="rounded-3xl border border-line bg-white p-4 shadow-soft">
          <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-muted">Building inventory</p>
          <ul className="space-y-1.5">
            {BUILDINGS.map((b) => {
              const st = buildingStatus(s, b.id);
              const status = st.maxed ? { t: "Maxed", tone: "emerald" as const } : !st.unlocked ? { t: "Locked", tone: "neutral" as const } : st.affordable ? { t: "Ready", tone: "gold" as const } : { t: "Need resources", tone: "rose" as const };
              return (
                <li key={b.id}>
                  <button
                    onClick={() => setSelected(b.id)}
                    className={cn("flex w-full items-center gap-3 rounded-2xl p-2 text-left transition", selected === b.id ? "bg-violet-50 ring-2 ring-violet-400" : "hover:bg-surface")}
                    aria-pressed={selected === b.id}
                  >
                    <BuildingIcon id={b.id} className="h-10 w-10" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="font-bold">{b.name}</span>
                        <span className="text-xs font-semibold text-muted">
                          Lv {st.level}/{st.maxLevel}
                        </span>
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {st.maxed ? b.levels[st.level - 1].perk : st.unlocked ? `Next: ${st.next!.perk}` : describeRequirement(st.next!.requirement!)}
                      </span>
                    </span>
                    {!st.maxed && st.unlocked ? <CostList cost={st.next!.cost} have={s.resources} size="sm" /> : <Chip tone={status.tone}>{status.t}</Chip>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
    </div>
  );
}
