"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, CheckCircle2, Circle, Download, Gift, Loader2, Lock, Sparkles } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Chip, Panel } from "@/components/shared/ui";
import { SkillProofCard, type CardFace, type CardFinish, type CardTheme } from "@/components/eco/SkillProofCard";
import { api, ApiError } from "@/lib/api";
import { announceRewards } from "@/lib/eco";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

interface Requirement {
  label: string;
  current: number;
  target: number;
  met: boolean;
}
interface Tier {
  id: CardTheme;
  name: string;
  tagline: string;
  unlocked: boolean;
  requirements: Requirement[];
  reward: { xp: number; wood?: number; stone?: number; gold?: number; league_points?: number; badge?: string } | null;
}
type Show = Record<"level" | "skill_tier" | "missions" | "verified" | "since", boolean>;
interface CardData {
  tiers: Tier[];
  unlocked: CardTheme[];
  highest: CardTheme;
  granted: { title: string; xp: number }[];
  settings: { theme: CardTheme; finish: CardFinish; show: Show };
  face: Required<CardFace>;
  disclaimer: string;
}

const FINISHES: { id: CardFinish; label: string }[] = [
  { id: "matte", label: "Matte" },
  { id: "gloss", label: "Gloss" },
  { id: "holo", label: "Holographic" },
];
const SHOW_LABEL: Record<keyof Show, string> = { level: "SQL level", skill_tier: "Evidence level", missions: "Missions passed", verified: "Verified challenges", since: "Member since" };

function rewardText(r: NonNullable<Tier["reward"]>) {
  return [`+${r.xp} XP`, r.wood && `${r.wood} wood`, r.stone && `${r.stone} stone`, r.gold && `${r.gold} gold`, r.league_points && `${r.league_points} league pts`, "badge"].filter(Boolean).join(" · ");
}

/** Visible face: hidden fields are removed, exactly as the public profile does. */
function visibleFace(face: Required<CardFace>, show: Show): CardFace {
  const f: CardFace = { display_name: face.display_name, handle: face.handle, number: face.number, tier_name: face.tier_name };
  (Object.keys(show) as (keyof Show)[]).forEach((k) => {
    if (show[k]) (f as unknown as Record<string, unknown>)[k] = face[k];
  });
  return f;
}

export function CardStudio({ onChanged }: { onChanged?: () => void }) {
  const toast = useUi((u) => u.toast);
  const avatar = useGameStore((s) => s.profile.avatarConfig);
  const [data, setData] = useState<CardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    api<CardData>("/api/skillproof/card")
      .then((d) => {
        setData(d);
        if (d.granted.length) {
          // A new tier was reached: the reward is already in the ledger; pull it into the world.
          announceRewards();
          toast({ tone: "reward", title: d.granted.length === 1 ? d.granted[0].title : `${d.granted.length} card tiers unlocked`, body: `+${d.granted.reduce((a, g) => a + g.xp, 0)} XP and resources added to your world.` });
        }
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load your card."));
  }, [toast]);
  useEffect(() => {
    load();
  }, [load]);

  async function save(patch: Partial<CardData["settings"]>) {
    if (!data) return;
    const optimistic = { ...data, settings: { ...data.settings, ...patch } };
    setData(optimistic);
    setSaving(true);
    try {
      const d = await api<CardData>("/api/skillproof/card", { method: "PUT", body: patch });
      setData(d);
      onChanged?.();
    } catch (e) {
      setData(data);
      toast({ tone: "warning", title: "Couldn't update your card", body: e instanceof ApiError ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  async function download() {
    if (!cardRef.current || !data) return;
    setExporting(true);
    try {
      const { toPng } = await import("html-to-image");
      const url = await toPng(cardRef.current, { pixelRatio: 3, cacheBust: true });
      const a = document.createElement("a");
      a.href = url;
      a.download = `skillproof-card-${data.face.handle}.png`;
      a.click();
    } catch {
      toast({ tone: "warning", title: "Couldn't create the image", body: "Try again, or take a screenshot instead." });
    } finally {
      setExporting(false);
    }
  }

  if (error) return <Panel className="text-rose-700">{error}</Panel>;
  if (!data)
    return (
      <Panel className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your SkillProof Card…
      </Panel>
    );

  const st = data.settings;
  const next = data.tiers.find((t) => !t.unlocked);
  return (
    <Panel className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 font-display text-xl font-semibold">
            <Sparkles className="h-5 w-5 text-violet-600" /> Your SkillProof Card
          </p>
          <p className="text-sm text-muted">Upgrade it by earning verified evidence. Each new tier gives a one-time reward.</p>
        </div>
        {saving && <Loader2 className="h-4 w-4 animate-spin text-muted" aria-label="Saving" />}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <div className="mx-auto max-w-[460px]" style={{ perspective: 900 }}>
            <SkillProofCard ref={cardRef} face={visibleFace(data.face, st.show)} theme={st.theme} finish={st.finish} avatar={avatar} />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button size="sm" variant="secondary" onClick={download} disabled={exporting} icon={exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}>
              Download image
            </Button>
          </div>
          <p className="text-center text-xs text-muted">{data.disclaimer}</p>
        </div>

        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-semibold">Theme</p>
            <div className="grid grid-cols-5 gap-2">
              {data.tiers.map((t) => (
                <button
                  key={t.id}
                  onClick={() => t.unlocked && save({ theme: t.id })}
                  aria-pressed={st.theme === t.id}
                  aria-disabled={!t.unlocked}
                  title={t.unlocked ? t.name : `Earn ${t.name} to use this theme`}
                  className={cn("flex flex-col items-center gap-1 rounded-xl p-1.5 text-[11px] font-semibold ring-1 transition", st.theme === t.id ? "ring-2 ring-violet-500" : "ring-line hover:ring-violet-300", !t.unlocked && "cursor-not-allowed opacity-60")}
                >
                  <span className={cn("relative block h-7 w-full rounded-md", `sp-${t.id}`)} style={{ position: "relative", overflow: "hidden" }}>
                    {!t.unlocked && (
                      <span className="absolute inset-0 grid place-items-center bg-black/30">
                        <Lock className="h-3.5 w-3.5 text-white" />
                      </span>
                    )}
                  </span>
                  {t.name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Finish</p>
            <div className="flex gap-1.5">
              {FINISHES.map((f) => (
                <button key={f.id} onClick={() => save({ finish: f.id })} aria-pressed={st.finish === f.id} className={cn("flex-1 rounded-xl py-2 text-sm font-semibold ring-1", st.finish === f.id ? "bg-violet-600 text-white ring-violet-600" : "bg-white ring-line")}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1 text-sm font-semibold">Show on card</p>
            {(Object.keys(SHOW_LABEL) as (keyof Show)[]).map((k) => (
              <label key={k} className="flex items-center justify-between py-1 text-sm">
                {SHOW_LABEL[k]}
                <input type="checkbox" className="h-4 w-4 accent-violet-600" checked={st.show[k]} onChange={(e) => save({ show: { ...st.show, [k]: e.target.checked } })} />
              </label>
            ))}
            <p className="mt-1 text-xs text-muted">Name, profile link, tier and SkillProof ID are always shown. Your public profile shows the same card.</p>
          </div>
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold">Tiers and rewards</p>
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-5">
          {data.tiers.map((t) => (
            <div key={t.id} className={cn("rounded-2xl border p-3", t.unlocked ? "border-emerald-200 bg-emerald-50/50" : next?.id === t.id ? "border-violet-300 bg-violet-50/50" : "border-line bg-white")}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-semibold">{t.name}</span>
                {t.unlocked ? <Chip tone="emerald"><Check className="h-3 w-3" /> Earned</Chip> : next?.id === t.id ? <Chip tone="violet">Next</Chip> : <Chip><Lock className="h-3 w-3" /> Locked</Chip>}
              </div>
              <p className="mt-0.5 text-xs text-muted">{t.tagline}</p>
              <ul className="mt-2 space-y-1">
                {t.requirements.length ? (
                  t.requirements.map((r) => (
                    <li key={r.label} className="flex items-start gap-1.5 text-xs">
                      {r.met ? <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-600" /> : <Circle className="mt-px h-3.5 w-3.5 shrink-0 text-muted" />}
                      <span className="flex-1">{r.label}</span>
                      <b className="tabular-nums text-muted">
                        {Math.floor(r.current)}/{r.target}
                      </b>
                    </li>
                  ))
                ) : (
                  <li className="text-xs text-muted">Everyone starts here.</li>
                )}
              </ul>
              {t.reward && (
                <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-white/80 p-1.5 text-[11px] font-semibold text-violet-800">
                  <Gift className="mt-px h-3.5 w-3.5 shrink-0" /> {rewardText(t.reward)}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}
