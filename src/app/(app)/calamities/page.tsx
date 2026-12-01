"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Hammer, HeartHandshake, Play, Shield, ShieldCheck, Wrench, XCircle } from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { Chip, Panel, ProgressBar, Ring, SectionTitle } from "@/components/shared/ui";
import { Modal } from "@/components/shared/Modal";
import { Countdown, useNow } from "@/components/shared/Countdown";
import { IsoWorld } from "@/components/world/IsoWorld";
import { BuildingIcon } from "@/components/world/BuildingIcon";
import { CalamityIcon } from "@/components/world/CalamityIcon";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { CALAMITIES, CALAMITY_ORDER, CONDITION_FLOOR, weeklyEventType } from "@/lib/calamity";
import { buildingStatus } from "@/lib/game-economy";
import { defenceStrength } from "@/lib/progression";
import { WEEK_MS, weekBounds } from "@/lib/league";
import { sqlModule } from "@/modules/skills/sql";
import { REPAIR_XP } from "@/lib/rewards";
import type { BuildingId, CalamityEvent, CalamityType } from "@/types/game";
import { cn, dateKey, last7Days, recentWards, timeAgo } from "@/lib/utils";

function RecoveryModal({ event, onClose }: { event: CalamityEvent | null; onClose: () => void }) {
  const repair = useGameStore((s) => s.repairEvent);
  const toast = useUi((u) => u.toast);
  const questions = sqlModule.recoveryQuestions;
  const startIdx = useMemo(() => (event ? [...event.id].reduce((a, c) => a + c.charCodeAt(0), 0) % questions.length : 0), [event, questions.length]);
  const [offset, setOffset] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const q = questions[(startIdx + offset) % questions.length];
  const correct = picked === q.answer;

  function close() {
    setOffset(0);
    setPicked(null);
    onClose();
  }

  return (
    <Modal open={!!event} onClose={close} title="Recovery challenge">
      {event && (
        <div>
          <p className="flex items-center gap-2 text-sm text-muted">
            <Wrench className="h-4 w-4" /> Answer correctly to repair {event.damage}% {CALAMITIES[event.type].name.toLowerCase()} damage and earn {REPAIR_XP} XP.
          </p>
          <h3 className="mt-4 text-xl font-semibold">{q.question}</h3>
          {q.code && <pre className="mt-3 overflow-x-auto rounded-2xl bg-night-950 p-4 font-mono text-sm text-white/90">{q.code}</pre>}
          <div className="mt-4 grid gap-2">
            {q.options.map((o, i) => (
              <button
                key={o}
                disabled={picked !== null}
                onClick={() => {
                  setPicked(i);
                  if (i === q.answer) {
                    repair(event.id);
                    toast({ tone: "success", title: "House repaired!", body: `Condition +${event.damage}% · +${REPAIR_XP} XP` });
                  }
                }}
                className={cn(
                  "flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-left font-semibold transition",
                  picked === null ? "border-line hover:border-violet-400 hover:bg-violet-50" : i === q.answer ? "border-emerald-400 bg-emerald-50" : i === picked ? "border-rose-300 bg-rose-50" : "border-line opacity-60",
                )}
              >
                {o}
                {picked !== null && i === q.answer && <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
                {picked === i && i !== q.answer && <XCircle className="h-5 w-5 text-rose-500" />}
              </button>
            ))}
          </div>
          {picked !== null && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cn("mt-4 rounded-2xl p-4 text-sm", correct ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900")}>
              <p className="font-bold">{correct ? "Correct! Your builders are on it." : "Not quite. No harm done."}</p>
              <p className="mt-1">{q.explanation}</p>
            </motion.div>
          )}
          <div className="mt-5 flex justify-end gap-2">
            {picked !== null && !correct && (
              <Button
                onClick={() => {
                  setOffset((o) => o + 1);
                  setPicked(null);
                }}
              >
                Try another question
              </Button>
            )}
            {(picked === null || correct) && (
              <Button variant={correct ? "emerald" : "secondary"} onClick={close}>
                {correct ? "Back to my house" : "Later"}
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

const COUNTER_INFO: { id: BuildingId; against: CalamityType[] }[] = [
  { id: "foundation", against: ["earthquake"] },
  { id: "walls", against: ["earthquake", "blizzard"] },
  { id: "roof", against: ["storm", "blizzard", "meteor"] },
  { id: "fence", against: ["storm", "meteor"] },
  { id: "furniture", against: [] },
  { id: "windows", against: ["storm"] },
];

export default function CalamitiesPage() {
  const s = useGameStore();
  const now = useNow();
  const weekIdx = Math.floor(weekBounds(now).start / WEEK_MS);
  const [type, setType] = useState<CalamityType>(weeklyEventType(weekIdx));
  const [playing, setPlaying] = useState<CalamityEvent | null>(null);
  const [result, setResult] = useState<CalamityEvent | null>(null);
  const [repairing, setRepairing] = useState<CalamityEvent | null>(null);

  const defence = defenceStrength(s.buildings);
  const forecast = s.getForecast(type);
  const meta = CALAMITIES[type];
  const open = s.world.events.filter((e) => !e.repaired);

  const week = last7Days(now);
  const wards = recentWards(s.wardDays, now);

  function simulate() {
    document.getElementById("event-scene")?.scrollIntoView({ behavior: "smooth", block: "center" });
    const ev = s.simulateCalamity(type);
    setPlaying(ev);
    setTimeout(() => {
      setPlaying(null);
      setResult(ev);
    }, 3200);
  }

  return (
    <div className="space-y-5">
      {/* status */}
      <div className="grid gap-4 md:grid-cols-3">
        <Panel className="flex items-center gap-4">
          <Ring value={defence / 100} size={78} stroke={8} color="#0ea5e9">
            <Shield className="h-6 w-6 text-sky-500" />
          </Ring>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">Defence strength</p>
            <p className="font-display text-3xl font-bold">{defence}%</p>
            <Link href="/world" className="text-sm font-bold text-violet-600 hover:underline">
              Strengthen in My World
            </Link>
          </div>
        </Panel>
        <Panel className="flex items-center gap-4">
          <Ring value={s.world.condition / 100} size={78} stroke={8} color={s.world.condition < 100 ? "#f59e0b" : "#10b981"}>
            <HeartHandshake className={cn("h-6 w-6", s.world.condition < 100 ? "text-amber-500" : "text-emerald-500")} />
          </Ring>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">House condition</p>
            <p className="font-display text-3xl font-bold">{s.world.condition}%</p>
            <p className="text-sm text-muted">{open.length ? `${open.length} repair${open.length > 1 ? "s" : ""} waiting` : "Fully repaired"}</p>
          </div>
        </Panel>
        <Panel>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Protective wards (last 7 days)</p>
          <p className="mt-1 font-display text-3xl font-bold">{wards.length} / 7</p>
          <div className="mt-2 flex gap-1.5">
            {week.map((d) => {
              const done = wards.includes(d);
              const future = d > dateKey(new Date(now));
              return (
                <span key={d} className={cn("grid h-8 flex-1 place-items-center rounded-lg text-[11px] font-bold", done ? "bg-sky-500 text-white" : future ? "bg-surface text-muted/60" : "bg-rose-50 text-rose-400")} title={done ? "Daily challenge done" : future ? "Upcoming" : "Missed. Less protection"}>
                  {new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { weekday: "narrow" })}
                </span>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted">Each daily challenge adds a ward that softens the weekly event.</p>
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        {/* scene + forecast */}
        <section className="overflow-hidden rounded-[28px] border border-line bg-white shadow-soft">
          <div id="event-scene" className="relative aspect-[16/9]">
            <IsoWorld buildings={s.buildings} condition={s.world.condition} view="compact" weather={playing ? { type: playing.type, intensity: playing.intensity } : null} className="absolute inset-0" />
            <AnimatePresence>
              {playing && (
                <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="absolute inset-x-0 top-6 mx-auto w-fit rounded-2xl px-5 py-3 text-center font-display text-xl font-bold shadow-lift" style={{ background: CALAMITIES[playing.type].theme.sky, color: CALAMITIES[playing.type].theme.text }}>
                  {CALAMITIES[playing.type].verb}…
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-violet-600">Weekly event forecast</p>
                <h2 className="text-2xl font-semibold">
                  {type === weeklyEventType(weekIdx) ? "This week: " : "Scenario: "}
                  {meta.name}
                </h2>
                <p className="text-sm text-muted">
                  Arrives when the league week ends · <Countdown className="font-bold text-ink" />
                </p>
              </div>
              <div className="flex gap-1.5">
                {CALAMITY_ORDER.map((t) => (
                  <button
                    key={t}
                    onClick={() => setType(t)}
                    className={cn("grid h-11 w-11 place-items-center rounded-2xl ring-1 transition", type === t ? "text-white ring-transparent" : "bg-surface text-muted ring-line hover:text-ink")}
                    style={type === t ? { background: CALAMITIES[t].theme.sky } : undefined}
                    aria-pressed={type === t}
                    aria-label={CALAMITIES[t].name}
                    title={CALAMITIES[t].name}
                  >
                    <CalamityIcon type={t} />
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-2 text-muted">{meta.description}</p>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-surface p-3">
                <p className="text-xs font-bold text-muted">Intensity</p>
                <div className="mt-1.5 flex gap-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <span key={i} className={cn("h-3 flex-1 rounded-full", i <= forecast.intensity ? (forecast.intensity >= 4 ? "bg-rose-500" : forecast.intensity >= 3 ? "bg-amber-500" : "bg-emerald-500") : "bg-surface-2")} />
                  ))}
                </div>
                <p className="mt-1 font-display text-lg font-semibold">{forecast.intensity} / 5</p>
              </div>
              <div className="rounded-2xl bg-surface p-3">
                <p className="text-xs font-bold text-muted">Defences absorb</p>
                <p className="font-display text-2xl font-semibold text-sky-600">{Math.round(forecast.mitigation * 100)}%</p>
                <p className="text-xs text-muted">of {forecast.rawDamage}% raw damage</p>
              </div>
              <div className="rounded-2xl bg-surface p-3">
                <p className="text-xs font-bold text-muted">Expected damage</p>
                <p className="font-display text-2xl font-semibold text-amber-600">−{forecast.damage}%</p>
                <p className="text-xs text-muted">cosmetic, never below {CONDITION_FLOOR}%</p>
              </div>
            </div>

            <ul className="mt-4 space-y-1.5">
              {forecast.factors.map((f) => (
                <li key={f.label} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-muted">{f.label}</span>
                  <span className={cn("font-bold", f.tone === "good" ? "text-emerald-600" : f.tone === "bad" ? "text-rose-500" : "text-ink")}>{f.effect}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex flex-wrap gap-2">
              <Button onClick={simulate} disabled={!!playing} icon={<Play className="h-4 w-4" />}>
                Simulate this event now
              </Button>
              <ButtonLink href="/practice" variant="secondary">
                Earn a ward
              </ButtonLink>
            </div>
            <p className="mt-2 text-xs text-muted">Prototype control: in the live game, events run automatically at the end of each league week.</p>
          </div>
        </section>

        <div className="space-y-5">
          {/* history */}
          <Panel>
            <SectionTitle kicker="Event history" title="Recent events" />
            {s.world.events.length === 0 ? (
              <p className="rounded-2xl bg-surface p-6 text-center text-sm text-muted">Clear skies so far. Run a simulation to see how your defences hold.</p>
            ) : (
              <ul className="space-y-2.5">
                {s.world.events.slice(0, 6).map((e) => {
                  const m = CALAMITIES[e.type];
                  return (
                    <li key={e.id} className="overflow-hidden rounded-2xl ring-1 ring-line">
                      <div className="flex items-center gap-3 p-3" style={{ background: `linear-gradient(90deg, ${m.theme.sky}18, transparent)` }}>
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white" style={{ background: m.theme.sky }}>
                          <CalamityIcon type={e.type} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold">
                            {m.name} <span className="text-xs font-semibold text-muted">· intensity {e.intensity}</span>
                          </p>
                          <p className="text-xs text-muted">
                            {timeAgo(e.at, now)} · {Math.round(e.mitigation * 100)}% absorbed · {e.damage}% damage
                          </p>
                        </div>
                        {e.repaired ? (
                          <Chip tone="emerald">
                            <CheckCircle2 className="h-3 w-3" /> {e.damage ? "Repaired" : "No damage"}
                          </Chip>
                        ) : (
                          <Button size="sm" variant="gold" onClick={() => setRepairing(e)} icon={<Wrench className="h-4 w-4" />}>
                            Repair
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          {/* protective upgrades */}
          <Panel>
            <SectionTitle kicker="Protective upgrades" title="What blocks what" />
            <ul className="space-y-2">
              {COUNTER_INFO.map(({ id, against }) => {
                const st = buildingStatus(s, id);
                return (
                  <li key={id} className="flex items-center gap-3 rounded-2xl bg-surface p-2.5">
                    <BuildingIcon id={id} className="h-10 w-10" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">
                        {st.def.name} <span className="font-semibold text-muted">Lv {st.level}/{st.maxLevel}</span>
                      </p>
                      <p className="flex flex-wrap gap-1 text-xs text-muted">
                        {against.map((a) => (
                          <span key={a} className="inline-flex items-center gap-0.5">
                            <CalamityIcon type={a} className="h-3 w-3" /> {CALAMITIES[a].name}
                          </span>
                        ))}
                      </p>
                    </div>
                    {st.maxed ? (
                      <Chip tone="emerald">Max</Chip>
                    ) : (
                      <ButtonLink href="/world" size="sm" variant={st.canUpgrade ? "gold" : "secondary"} icon={<Hammer className="h-3.5 w-3.5" />}>
                        {st.canUpgrade ? "Upgrade" : "View"}
                      </ButtonLink>
                    )}
                  </li>
                );
              })}
            </ul>
          </Panel>

          <div className="flex gap-3 rounded-3xl bg-night-900 p-5 text-white">
            <ShieldCheck className="h-6 w-6 shrink-0 text-emerald-300" />
            <div className="text-sm">
              <p className="font-display text-lg font-semibold">Fair-play promise</p>
              <p className="mt-1 text-white/70">
                Events are simulated world weather. Other players can never attack your house. Damage is cosmetic, stops at {CONDITION_FLOOR}% condition, and your XP, levels and buildings are never removed.
              </p>
            </div>
          </div>
        </div>
      </div>

      <Modal open={!!result} onClose={() => setResult(null)} title={result ? `${CALAMITIES[result.type].name} report` : ""}>
        {result && (
          <div>
            <div className="flex items-center gap-4 rounded-2xl p-4 text-white" style={{ background: CALAMITIES[result.type].theme.sky }}>
              <CalamityIcon type={result.type} className="h-10 w-10" />
              <div>
                <p className="font-display text-xl font-semibold">Intensity {result.intensity}</p>
                <p className="text-sm opacity-80">Defences absorbed {Math.round(result.mitigation * 100)}% of the impact</p>
              </div>
            </div>
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-sm font-bold">
                <span>House condition</span>
                <span>{s.world.condition}%</span>
              </div>
              <ProgressBar value={s.world.condition / 100} color="bg-amber-500" />
            </div>
            <p className="mt-4 text-muted">
              {result.damage
                ? `Your house took ${result.damage}% cosmetic damage. One quick recovery challenge will fix it.`
                : "Your defences absorbed everything. Not a scratch!"}
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setResult(null)}>
                Close
              </Button>
              {result.damage > 0 && (
                <Button
                  variant="gold"
                  icon={<Wrench className="h-4 w-4" />}
                  onClick={() => {
                    const ev = result;
                    setResult(null);
                    setRepairing(ev);
                  }}
                >
                  Repair now
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
      <RecoveryModal event={repairing} onClose={() => setRepairing(null)} />
    </div>
  );
}
