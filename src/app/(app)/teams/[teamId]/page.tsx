"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Ban, Check, CheckCircle2, Copy, Flag, Loader2, LogOut, MoreHorizontal, Save, Send, UserCog } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Chip, Panel, ProgressBar } from "@/components/shared/ui";
import { Modal } from "@/components/shared/Modal";
import { SqlEditor } from "@/components/practice/SqlEditor";
import { AvatarView } from "@/components/avatar/AvatarView";
import { ScoreBar, ServerGate } from "@/components/eco/ServerGate";
import { api, ApiError } from "@/lib/api";
import { announceRewards, type Rewards } from "@/lib/eco";
import type { AvatarConfig } from "@/types/avatar";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

interface Role {
  id: string;
  title: string;
  kind: "sql" | "text";
  skills: string[];
  task: string;
}
interface Member {
  member_id: string;
  display_name: string;
  avatar: AvatarConfig | null;
  role: string | null;
  role_title: string | null;
  is_owner: boolean;
  is_you: boolean;
  submitted: boolean;
  work: { sql?: string; text?: string } | null;
}
interface TeamView {
  id: string;
  name: string;
  description: string;
  emblem: string;
  status: "forming" | "submitted";
  invite_code: string | null;
  challenge: { id: string; title: string; difficulty: string; problem: string; brief: string; rewards: Rewards; roles: Role[] };
  members: Member[];
  progress: number;
  submission: null | {
    score: number;
    summary: string;
    at: string;
    evaluation: { scores: Record<string, number>; parts: { role: string; title: string; submitted: boolean; score: number; message: string }[]; members: { display_name: string; role_title: string; contributed: boolean; score: number }[]; note: string; feedback_mode: string };
  };
}

const EMBLEMS: Record<string, string> = { spark: "✦", rocket: "🚀", bolt: "⚡", leaf: "🌿", star: "★", flame: "🔥" };
const SCORE_LABEL: Record<string, string> = { technical_quality: "Technical quality", completion: "Completion of roles", collaboration: "Collaboration", final_deliverable: "Final deliverable", business_reasoning: "Business reasoning" };

function MyPart({ team, me, role, onSaved }: { team: TeamView; me: Member; role: Role; onSaved: (t: TeamView) => void }) {
  const toast = useUi((u) => u.toast);
  const [sql, setSql] = useState(me.work?.sql ?? "");
  const [text, setText] = useState(me.work?.text ?? "");
  const [check, setCheck] = useState<{ score: number; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = team.status !== "forming";
  async function save(submit: boolean) {
    setBusy(true);
    try {
      const r = await api<{ check: { score: number; message: string }; team: TeamView }>(`/api/teams/${team.id}/work`, { method: "PUT", body: role.kind === "sql" ? { sql, submit } : { text, submit } });
      setCheck(r.check);
      onSaved(r.team);
      if (submit) toast({ tone: "success", title: "Your part is submitted", body: "Teammates can now see it. The owner submits the final deliverable." });
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't save", body: e instanceof ApiError ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel className="space-y-3 border-2 border-violet-200">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-display text-lg font-semibold">Your role: {role.title}</p>
        {me.submitted && <Chip tone="emerald">Submitted</Chip>}
      </div>
      <p className="leading-relaxed">{role.task}</p>
      {role.kind === "sql" ? (
        <SqlEditor value={sql} onChange={setSql} onSubmit={() => save(false)} minRows={6} label="Your SQL" disabled={locked} />
      ) : (
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} maxLength={5000} disabled={locked} className="w-full rounded-2xl border border-line bg-white p-4 leading-relaxed outline-none focus:border-violet-500" aria-label="Your deliverable" />
      )}
      {check && <p className={cn("rounded-xl p-3 text-sm", check.score >= 75 ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900")}>Check: {check.score}/100. {check.message}</p>}
      {!locked && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => save(false)} disabled={busy} icon={<Save className="h-4 w-4" />}>
            Save & check
          </Button>
          <Button size="sm" onClick={() => save(true)} disabled={busy || !(role.kind === "sql" ? sql.trim() : text.trim())} icon={busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}>
            {me.submitted ? "Update submission" : "Submit my part"}
          </Button>
        </div>
      )}
    </Panel>
  );
}

function Workspace({ id }: { id: string }) {
  const router = useRouter();
  const toast = useUi((u) => u.toast);
  const [team, setTeam] = useState<TeamView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [reporting, setReporting] = useState<Member | null>(null);
  const [reason, setReason] = useState("");
  const load = useCallback(() => {
    api<TeamView>(`/api/teams/${id}`)
      .then(setTeam)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load this team."));
  }, [id]);
  useEffect(() => {
    load();
    const t = setInterval(load, 20_000); // see teammates' submissions without refreshing
    return () => clearInterval(t);
  }, [load]);

  if (error) return <Panel className="text-rose-700">{error}</Panel>;
  if (!team)
    return (
      <p className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading team…
      </p>
    );
  const me = team.members.find((m) => m.is_you)!;
  const myRole = team.challenge.roles.find((r) => r.id === me.role);
  const isOwner = me.is_owner;
  const freeRoles = team.challenge.roles.filter((r) => !team.members.some((m) => m.role === r.id));

  async function setRole(memberId: string, role: string) {
    try {
      setTeam(await api<TeamView>(`/api/teams/${id}/roles`, { method: "PUT", body: { member_id: memberId, role } }));
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't change the role", body: e instanceof ApiError ? e.message : undefined });
    }
  }
  async function finalSubmit() {
    setBusy(true);
    try {
      setTeam(await api<TeamView>(`/api/teams/${id}/submit`, { body: { summary } }));
      announceRewards();
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't submit", body: e instanceof ApiError ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }
  async function leave() {
    await api(`/api/teams/${id}/leave`, { method: "POST" });
    router.push("/teams");
  }
  async function safety(kind: "block" | "report", m: Member, why = "") {
    const r = await api<{ note: string }>(`/api/teams/${id}/${kind}`, { body: { member_id: m.member_id, reason: why } });
    toast({ tone: "info", title: kind === "block" ? "Member blocked" : "Report sent", body: r.note });
    setMenu(null);
    setReporting(null);
    setReason("");
    load();
  }

  return (
    <div className="space-y-5">
      <Link href="/teams" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All teams
      </Link>
      <section className="flex flex-col gap-4 rounded-[28px] bg-night-900 p-6 text-white shadow-lift sm:flex-row sm:items-center">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/10 text-3xl">{EMBLEMS[team.emblem] ?? "✦"}</span>
        <div className="flex-1">
          <h2 className="text-3xl font-bold">{team.name}</h2>
          <p className="text-white/70">{team.description || team.challenge.title}</p>
          <div className="mt-3 max-w-sm">
            <ProgressBar value={team.progress / 100} track="bg-white/15" color="bg-gold-400" />
            <p className="mt-1 text-xs text-white/60">{team.progress}% of roles submitted</p>
          </div>
        </div>
        {team.invite_code && team.status === "forming" && (
          <div className="rounded-2xl bg-white/10 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-white/60">Private invite code</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-mono text-2xl font-bold tracking-widest">{team.invite_code}</span>
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(team.invite_code!).catch(() => undefined);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10"
                aria-label="Copy invite code"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-white/60">Share it only with people you want on the team.</p>
          </div>
        )}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <Panel>
            <p className="font-display text-lg font-semibold">{team.challenge.title}</p>
            <p className="mt-1">{team.challenge.problem}</p>
            <p className="mt-1 text-sm text-muted">{team.challenge.brief}</p>
          </Panel>

          {team.submission ? (
            <Panel className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <p className="font-display text-5xl font-bold">{team.submission.score}</p>
                <div>
                  <p className="font-display text-lg font-semibold">Team report</p>
                  <p className="text-xs text-muted">Submitted {new Date(team.submission.at).toLocaleString()} · rubric scoring</p>
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {Object.entries(team.submission.evaluation.scores).map(([k, v]) => (
                  <ScoreBar key={k} label={SCORE_LABEL[k] ?? k} value={v} />
                ))}
              </div>
              <div>
                <p className="font-semibold">Credit by member</p>
                {team.submission.evaluation.members.map((m) => (
                  <p key={m.display_name + m.role_title} className="mt-1 flex items-center gap-2 text-sm">
                    {m.contributed ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <span className="h-4 w-4 rounded-full border border-line" />}
                    <b>{m.display_name}</b> · {m.role_title} · {m.contributed ? `${m.score}/100` : "no work submitted, no team reward"}
                  </p>
                ))}
              </div>
              <div className="space-y-1">
                {team.submission.evaluation.parts.map((p) => (
                  <p key={p.role} className="text-sm">
                    <b>{p.title}:</b> {p.message}
                  </p>
                ))}
              </div>
              <p className="text-xs text-muted">{team.submission.evaluation.note}</p>
            </Panel>
          ) : (
            <>
              {myRole ? (
                <MyPart team={team} me={me} role={myRole} onSaved={setTeam} />
              ) : (
                <Panel>
                  <p className="font-semibold">Pick a role to start</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {freeRoles.map((r) => (
                      <Button key={r.id} size="sm" variant="secondary" onClick={() => setRole(me.member_id, r.id)}>
                        {r.title}
                      </Button>
                    ))}
                  </div>
                </Panel>
              )}
              {team.members
                .filter((m) => !m.is_you && m.submitted && m.work)
                .map((m) => (
                  <Panel key={m.member_id}>
                    <p className="text-sm font-semibold">
                      {m.display_name} · {m.role_title}
                    </p>
                    <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded-xl bg-surface p-3 font-mono text-[13px]">{m.work?.sql || m.work?.text}</pre>
                  </Panel>
                ))}
              {isOwner && (
                <Panel className="space-y-3">
                  <p className="font-display text-lg font-semibold">Final deliverable</p>
                  <p className="text-sm text-muted">Combine the team&apos;s work into the final recommendation. At least two roles must be submitted; members without submitted work won&apos;t receive credit.</p>
                  <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={5} maxLength={4000} className="w-full rounded-2xl border border-line p-4 outline-none focus:border-violet-500" placeholder="Our analysis shows… We recommend…" aria-label="Final team summary" />
                  <Button onClick={finalSubmit} disabled={busy || !summary.trim()} icon={busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}>
                    Submit team solution
                  </Button>
                </Panel>
              )}
            </>
          )}
        </div>

        <aside className="space-y-5">
          <Panel>
            <p className="font-display text-lg font-semibold">Members & roles</p>
            <ul className="mt-3 space-y-2">
              {team.members.map((m) => (
                <li key={m.member_id} className="relative flex items-center gap-3 rounded-xl bg-surface p-2.5">
                  {m.avatar ? <AvatarView config={m.avatar} size={36} /> : <span className="h-9 w-9 rounded-full bg-surface-2" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {m.display_name}
                      {m.is_you && " (you)"}
                      {m.is_owner && <span className="ml-1 text-xs text-violet-700">owner</span>}
                    </span>
                    {isOwner && team.status === "forming" && !m.submitted ? (
                      <select value={m.role ?? ""} onChange={(e) => setRole(m.member_id, e.target.value)} className="mt-0.5 w-full rounded-lg border border-line bg-white text-xs" aria-label={`Role for ${m.display_name}`}>
                        <option value="" disabled>
                          No role
                        </option>
                        {team.challenge.roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.title}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="block text-xs text-muted">{m.role_title ?? "No role"}</span>
                    )}
                  </span>
                  {m.submitted ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Submitted" /> : <UserCog className="h-4 w-4 shrink-0 text-muted" aria-label="Working" />}
                  {!m.is_you && (
                    <>
                      <button onClick={() => setMenu(menu === m.member_id ? null : m.member_id)} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-white" aria-label={`Safety options for ${m.display_name}`}>
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {menu === m.member_id && (
                        <div className="absolute right-2 top-11 z-10 w-44 rounded-xl border border-line bg-white p-1 shadow-lift">
                          <button onClick={() => setReporting(m)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface">
                            <Flag className="h-4 w-4" /> Report
                          </button>
                          <button onClick={() => safety("block", m)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-rose-700 hover:bg-rose-50">
                            <Ban className="h-4 w-4" /> Block
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
            {team.members.length < team.challenge.roles.length && team.status === "forming" && <p className="mt-2 text-xs text-muted">{team.challenge.roles.length - team.members.length} role(s) still open. Share the invite code to fill them.</p>}
          </Panel>
          {team.status === "forming" && (
            <Button variant="ghost" onClick={leave} icon={<LogOut className="h-4 w-4" />}>
              Leave team
            </Button>
          )}
        </aside>
      </div>
      <Modal open={!!reporting} onClose={() => setReporting(null)} title={`Report ${reporting?.display_name ?? ""}`}>
        <p className="text-sm text-muted">Tell us what happened. Reports are reviewed by our team and the member isn&apos;t told who reported them.</p>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={4} maxLength={500} className="mt-3 w-full rounded-xl border border-line p-3 outline-none focus:border-violet-500" aria-label="Reason" />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setReporting(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => reporting && safety("report", reporting, reason)}>
            Send report
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function TeamPageInner() {
  const { teamId } = useParams<{ teamId: string }>();
  return <ServerGate feature="This team">{() => <Workspace id={teamId} />}</ServerGate>;
}

export default function TeamPage() {
  return (
    <Suspense fallback={null}>
      <TeamPageInner />
    </Suspense>
  );
}
