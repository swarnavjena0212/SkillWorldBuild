"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, Plus, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Chip, Panel } from "@/components/shared/ui";
import { EmptyState, PageHeader, ServerGate } from "@/components/eco/ServerGate";
import { api, ApiError } from "@/lib/api";
import type { Rewards } from "@/lib/eco";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

interface TeamRow {
  id: string;
  name: string;
  emblem: string;
  status: string;
  challenge_title: string;
  members: number;
  roles: number;
  your_role: string | null;
  is_owner: boolean;
}
interface Challenge {
  id: string;
  title: string;
  difficulty: string;
  problem: string;
  brief: string;
  rewards: Rewards;
  roles: { id: string; title: string }[];
}

const EMBLEMS: Record<string, string> = { spark: "✦", rocket: "🚀", bolt: "⚡", leaf: "🌿", star: "★", flame: "🔥" };

function TeamsInner() {
  const router = useRouter();
  const toast = useUi((u) => u.toast);
  const [data, setData] = useState<{ teams: TeamRow[]; challenges: Challenge[] } | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [emblem, setEmblem] = useState("spark");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<{ teams: TeamRow[]; challenges: Challenge[] }>("/api/teams")
      .then(setData)
      .catch(() => setData({ teams: [], challenges: [] }));
  }, []);

  async function create() {
    if (!challenge || name.trim().length < 2) return;
    setBusy(true);
    try {
      const t = await api<{ id: string }>("/api/teams", { body: { challenge_id: challenge, name, description: desc, emblem } });
      router.push(`/teams/${t.id}`);
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't create the team", body: e instanceof ApiError ? e.message : undefined });
      setBusy(false);
    }
  }
  async function join() {
    setBusy(true);
    try {
      const t = await api<{ id: string }>("/api/teams/join", { body: { code } });
      router.push(`/teams/${t.id}`);
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't join", body: e instanceof ApiError ? e.message : undefined });
      setBusy(false);
    }
  }
  if (!data)
    return (
      <p className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading teams…
      </p>
    );
  return (
    <div className="space-y-6">
      <PageHeader icon={<Users className="h-7 w-7" />} title="Team Challenges" body="Solve a business problem together. Each member owns a role and is credited only for their own work; team rewards are separate from individual ones." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section>
          <h3 className="mb-3 font-display text-xl font-semibold">Your teams</h3>
          {data.teams.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {data.teams.map((t) => (
                <Link key={t.id} href={`/teams/${t.id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-soft hover:border-violet-300">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-100 text-2xl">{EMBLEMS[t.emblem] ?? "✦"}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{t.name}</span>
                    <span className="block truncate text-sm text-muted">{t.challenge_title}</span>
                    <span className="text-xs text-muted">
                      {t.members}/{t.roles} members{t.is_owner ? " · owner" : ""}
                    </span>
                  </span>
                  <Chip tone={t.status === "submitted" ? "emerald" : "amber"}>{t.status === "submitted" ? "Submitted" : "In progress"}</Chip>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState title="You're not in a team yet" body="Create one for a challenge below, or join with an invite code from a teammate." />
          )}
        </section>
        <Panel className="space-y-3">
          <p className="flex items-center gap-2 font-display text-lg font-semibold">
            <KeyRound className="h-5 w-5 text-violet-600" /> Join with an invite code
          </p>
          <p className="text-sm text-muted">Invites are private: teams are never listed publicly.</p>
          <div className="flex gap-2">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. 7KQ2XA9B" className="h-11 min-w-0 flex-1 rounded-xl border border-line px-3 font-mono tracking-wider outline-none focus:border-violet-500" maxLength={16} aria-label="Invite code" />
            <Button onClick={join} disabled={busy || code.trim().length < 4}>
              Join
            </Button>
          </div>
          <p className="flex items-start gap-1.5 text-xs text-muted">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> Teammates see only your display name and avatar. There&apos;s no direct messaging; you can block or report any teammate.
          </p>
        </Panel>
      </div>

      <section>
        <h3 className="mb-3 font-display text-xl font-semibold">Start a team challenge</h3>
        <div className="grid gap-4 md:grid-cols-2">
          {data.challenges.map((c) => (
            <button key={c.id} onClick={() => setChallenge(c.id)} aria-pressed={challenge === c.id} className={cn("rounded-[24px] border bg-white p-5 text-left shadow-soft transition", challenge === c.id ? "border-violet-500 ring-2 ring-violet-200" : "border-line hover:border-violet-300")}>
              <div className="flex flex-wrap gap-1.5">
                <Chip tone="amber">{c.difficulty}</Chip>
                <Chip>{c.roles.length} roles</Chip>
                <Chip tone="violet">Team reward up to +{c.rewards.xp} XP each</Chip>
              </div>
              <p className="mt-3 font-display text-xl font-semibold">{c.title}</p>
              <p className="mt-1 text-sm">{c.problem}</p>
              <p className="mt-1 text-sm text-muted">{c.brief}</p>
              <p className="mt-3 text-xs font-bold uppercase tracking-wider text-muted">Roles</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {c.roles.map((r) => (
                  <span key={r.id} className="rounded-lg bg-surface px-2 py-1 text-xs font-semibold">
                    {r.title}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
        {challenge && (
          <Panel className="mt-4 space-y-3">
            <p className="font-display text-lg font-semibold">Create your team</p>
            <div className="grid gap-3 md:grid-cols-2">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Team name" className="h-11 rounded-xl border border-line px-3 outline-none focus:border-violet-500" maxLength={60} aria-label="Team name" />
              <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Short description (optional)" className="h-11 rounded-xl border border-line px-3 outline-none focus:border-violet-500" maxLength={280} aria-label="Team description" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">Team identity</span>
              {Object.entries(EMBLEMS).map(([k, v]) => (
                <button key={k} onClick={() => setEmblem(k)} aria-pressed={emblem === k} aria-label={k} className={cn("grid h-10 w-10 place-items-center rounded-xl text-xl ring-1", emblem === k ? "bg-violet-100 ring-violet-500" : "bg-white ring-line")}>
                  {v}
                </button>
              ))}
              <Button className="ml-auto" onClick={create} disabled={busy || name.trim().length < 2} icon={busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}>
                Create team
              </Button>
            </div>
          </Panel>
        )}
      </section>
    </div>
  );
}

export default function TeamsPage() {
  return <ServerGate feature="Team Challenges">{() => <TeamsInner />}</ServerGate>;
}
