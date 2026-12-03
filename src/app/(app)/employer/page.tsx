"use client";

import { useCallback, useEffect, useState } from "react";
import { Briefcase, Loader2, Plus, Target, Users } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Chip, Panel } from "@/components/shared/ui";
import { EmptyState, PageHeader, ServerGate } from "@/components/eco/ServerGate";
import { api, ApiError } from "@/lib/api";
import { TYPE_LABEL, fmtDate, type CareerOverview, type Employer, type OpportunityData, type Snapshot } from "@/lib/career";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

type EmpOpp = Omit<OpportunityData, "eligibility" | "reasons" | "application"> & { applicants: number; by_status: Record<string, number>; cards: string[] };
interface Applicant { id: string; status: string; status_label: string; snapshot: Snapshot; submitted_at: string | null; next: string[] }
interface Challenge { id: string; title: string; brief: string; mission_id: string; status: string; is_demo: boolean; submissions: { id: string; snapshot: { display_name: string; score: number; passed: boolean; concepts: string[] }; skillsprint_score: number; employer_status: string; employer_note: string }[] }

const NEXT_LABEL: Record<string, string> = { under_review: "Start review", shortlisted: "Shortlist", interview_scheduled: "Schedule interview", selected: "Select", not_selected: "Not selected" };

function EmployerInner() {
  const toast = useUi((u) => u.toast);
  const [me, setMe] = useState<{ role: string; employers: Employer[] } | null>(null);
  const [opps, setOpps] = useState<EmpOpp[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [applicants, setApplicants] = useState<Applicant[] | null>(null);
  const [denied, setDenied] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    api<{ role: string; employers: Employer[] }>("/api/employer/me").then(setMe).catch((e) => setDenied(e instanceof ApiError ? e.message : "Couldn't load."));
    api<EmpOpp[]>("/api/employer/opportunities").then(setOpps).catch(() => undefined);
    api<Challenge[]>("/api/employer/challenges").then(setChallenges).catch(() => undefined);
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    if (!selected) return;
    api<Applicant[]>(`/api/employer/opportunities/${selected}/applicants`).then(setApplicants).catch(() => setApplicants([]));
  }, [selected]);

  if (denied) return <EmptyState title="Employer accounts only" body="This console is for organisations SkillSprint has set up. Ask an admin to add you to an employer profile." />;
  if (!me) return <p className="flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>;

  async function move(a: Applicant, status: string) {
    const note = notes[a.id] ?? "";
    try {
      const r = await api<Applicant>(`/api/employer/applications/${a.id}/status`, { body: { status, note } });
      setApplicants((list) => list?.map((x) => (x.id === a.id ? r : x)) ?? null);
      load();
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't update", body: e instanceof ApiError ? e.message : undefined });
    }
  }
  async function reviewSubmission(id: string, status: string) {
    await api(`/api/employer/challenge-submissions/${id}`, { body: { status, note: "" } }).catch(() => undefined);
    load();
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={<Briefcase className="h-7 w-7" />} title="Employer console" body="See learners who chose to apply, exactly as they agreed to share it. You decide every status yourself; nothing moves automatically."
        aside={<div className="flex flex-wrap gap-2">{me.employers.map((e) => <Chip key={e.id} tone="dark">{e.name}{e.verified ? " · verified" : ""}</Chip>)}</div>} />
      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <Panel>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Opportunities</h2>
            <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating((v) => !v)}>New</Button>
          </div>
          {creating && <NewOpportunity employers={me.employers} onDone={() => { setCreating(false); load(); }} />}
          <ul className="mt-3 space-y-2">
            {opps.map((o) => (
              <li key={o.id}>
                <button onClick={() => { setApplicants(null); setSelected(o.id); }} className={cn("w-full rounded-2xl p-3 text-left ring-1", selected === o.id ? "bg-violet-50 ring-violet-300" : "ring-line hover:bg-surface")}>
                  <p className="font-semibold">{o.title}</p>
                  <p className="text-xs text-muted">{TYPE_LABEL[o.type] ?? o.type} · {o.status} · {o.applicants} applicant{o.applicants === 1 ? "" : "s"}</p>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Users className="h-5 w-5" /> Applicants</h2>
          {!selected ? <p className="mt-2 text-sm text-muted">Choose an opportunity.</p> : !applicants ? <Loader2 className="mt-3 h-4 w-4 animate-spin" /> : !applicants.length ? (
            <p className="mt-2 text-sm text-muted">No submitted applications yet. Drafts aren&apos;t visible until a learner consents and submits.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {applicants.map((a) => (
                <li key={a.id} className="rounded-2xl border border-line p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{a.snapshot.display_name}</p>
                    <Chip tone="violet">{a.status_label}</Chip>
                    <span className="text-xs text-muted">Applied {fmtDate(a.submitted_at)}</span>
                  </div>
                  {a.snapshot.card && <p className="mt-2 text-sm">Card: <span className="font-semibold">{a.snapshot.card.title}</span> ({a.snapshot.card.tier}) · <a className="text-violet-700 underline" href={a.snapshot.card.verify_path} target="_blank" rel="noreferrer">verify</a></p>}
                  {a.snapshot.card?.evidence.map((e) => <p key={e.label} className="text-xs text-muted">✓ {e.label}: {e.value}</p>)}
                  {a.snapshot.missions && <p className="mt-1 text-sm">Missions: {a.snapshot.missions.map((m) => `${m.title} (${m.score})`).join(", ") || "none"}</p>}
                  {a.snapshot.interviews && <p className="text-sm">Interviews: {a.snapshot.interviews.map((i) => `${i.category} ${i.best_score}`).join(", ") || "none"}</p>}
                  {a.snapshot.skillproof && <p className="text-sm">SkillProof: <a className="text-violet-700 underline" href={a.snapshot.skillproof.path} target="_blank" rel="noreferrer">/skillproof/{a.snapshot.skillproof.handle}</a></p>}
                  {a.next.length > 0 && <input className="mt-3 w-full rounded-xl border border-line px-3 py-1.5 text-sm" placeholder="Optional note the learner will see" value={notes[a.id] ?? ""} onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })} />}
                  {a.next.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{a.next.map((s) => <Button key={s} size="sm" variant={s === "not_selected" ? "ghost" : "secondary"} onClick={() => move(a, s)}>{NEXT_LABEL[s] ?? s}</Button>)}</div>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <Panel>
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Target className="h-5 w-5" /> Sponsored challenges</h2>
        {!challenges.length && <p className="mt-2 text-sm text-muted">No challenges yet.</p>}
        {challenges.map((c) => (
          <div key={c.id} className="mt-3 rounded-2xl border border-line p-4">
            <p className="font-semibold">{c.title} {c.is_demo && <Chip tone="amber">DEMO</Chip>}</p>
            <p className="text-sm text-muted">{c.brief}</p>
            <p className="mt-2 text-xs text-muted">SkillSprint&apos;s score is objective SQL grading. Your review below is recorded separately.</p>
            <ul className="mt-2 space-y-2">
              {c.submissions.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-surface p-3 text-sm">
                  <span className="font-semibold">{s.snapshot.display_name}</span><span>SkillSprint score {s.skillsprint_score}/100</span><Chip>{s.employer_status.replace("_", " ")}</Chip>
                  <span className="ml-auto flex gap-1">{["reviewed", "invited", "not_progressed"].map((st) => <Button key={st} size="sm" variant="ghost" onClick={() => reviewSubmission(s.id, st)}>{st.replace("_", " ")}</Button>)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Panel>
    </div>
  );
}

function NewOpportunity({ employers, onDone }: { employers: Employer[]; onDone: () => void }) {
  const toast = useUi((u) => u.toast);
  const [cards, setCards] = useState<{ id: string; title: string }[]>([]);
  const [f, setF] = useState({ employer_id: employers[0]?.id ?? "", title: "", description: "", opportunity_type: "internship", work_mode: "remote", duration: "", deadline: "", cards: [] as string[], status: "open" });
  useEffect(() => {
    api<CareerOverview>("/api/career-cards").then((d) => setCards([...d.owned, ...d.available].map((c) => ({ id: c.id, title: c.title })))).catch(() => undefined);
  }, []);
  async function save() {
    try {
      const r = await api<{ status: string }>("/api/employer/opportunities", { body: { ...f, deadline: f.deadline ? new Date(f.deadline).toISOString() : null } });
      toast({ tone: "success", title: r.status === "draft" ? "Saved as draft" : "Opportunity published", body: r.status === "draft" ? "An admin publishes it after reviewing your organisation." : undefined });
      onDone();
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't save", body: e instanceof ApiError ? e.message : undefined });
    }
  }
  const input = "w-full rounded-xl border border-line px-3 py-2 text-sm";
  return (
    <div className="mt-3 space-y-2 rounded-2xl bg-surface p-3">
      {employers.length > 1 && <select className={input} value={f.employer_id} onChange={(e) => setF({ ...f, employer_id: e.target.value })}>{employers.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>}
      <input className={input} placeholder="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <textarea className={input} rows={3} placeholder="Description (no guarantees of hiring)" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <div className="grid grid-cols-2 gap-2">
        <select className={input} value={f.opportunity_type} onChange={(e) => setF({ ...f, opportunity_type: e.target.value })}>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select className={input} value={f.work_mode} onChange={(e) => setF({ ...f, work_mode: e.target.value })}>{["remote", "hybrid", "onsite"].map((m) => <option key={m}>{m}</option>)}</select>
        <input className={input} placeholder="Duration" value={f.duration} onChange={(e) => setF({ ...f, duration: e.target.value })} />
        <input className={input} type="date" aria-label="Deadline" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} />
      </div>
      <fieldset className="text-sm">
        <legend className="font-semibold">Cards that make a learner eligible</legend>
        {cards.map((c) => <label key={c.id} className="mr-3 inline-flex items-center gap-1"><input type="checkbox" className="accent-violet-600" checked={f.cards.includes(c.id)} onChange={(e) => setF({ ...f, cards: e.target.checked ? [...f.cards, c.id] : f.cards.filter((x) => x !== c.id) })} />{c.title}</label>)}
      </fieldset>
      <Button size="sm" onClick={save} disabled={!f.title || f.description.length < 10}>Save</Button>
    </div>
  );
}

export default function EmployerPage() {
  return <ServerGate feature="Employer console">{() => <EmployerInner />}</ServerGate>;
}
