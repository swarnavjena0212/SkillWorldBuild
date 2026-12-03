"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Building2, CheckCircle2, Eye, Loader2, Lock, Send, Target, Undo2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { Chip, Panel } from "@/components/shared/ui";
import { ServerGate } from "@/components/eco/ServerGate";
import { CareerCard } from "@/components/career/CareerCard";
import { api, ApiError } from "@/lib/api";
import { SHARE_LABEL, TIER_LABEL, TYPE_LABEL, fmtDate, type ApplicationData, type OpportunityDetail, type Snapshot } from "@/lib/career";
import { useUi } from "@/store/ui-store";

function OpportunityInner() {
  const { id } = useParams<{ id: string }>();
  const toast = useUi((u) => u.toast);
  const [o, setO] = useState<OpportunityDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [share, setShare] = useState<Record<string, boolean>>({ card: true });
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [challengeConsent, setChallengeConsent] = useState(false);

  const load = useCallback(() => {
    api<OpportunityDetail>(`/api/opportunities/${encodeURIComponent(id)}`)
      .then((d) => {
        setO(d);
        if (d.application?.share) setShare(d.application.share);
      })
      .catch((e) => setError(e instanceof ApiError && e.status === 404 ? "This opportunity doesn't exist or isn't published." : "Couldn't load this opportunity."));
  }, [id]);
  useEffect(load, [load]);

  if (error) return <Panel className="text-rose-700">{error}</Panel>;
  if (!o) return <p className="flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>;
  const app = o.application;
  const draft = app?.status === "application_draft";

  async function run<T>(fn: () => Promise<T>, ok?: string) {
    setBusy(true);
    try {
      await fn();
      if (ok) toast({ tone: "success", title: ok });
      load();
    } catch (e) {
      toast({ tone: "warning", title: "Something went wrong", body: e instanceof ApiError ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }
  const preview = () => run(() => api<ApplicationData>(`/api/opportunities/${o.id}/application`, { body: { share } }));
  const submit = () => run(() => api(`/api/applications/${app!.id}/submit`, { body: { consent } }), "Application sent");
  const withdraw = () => run(() => api(`/api/applications/${app!.id}/withdraw`, { method: "POST" }), "Application withdrawn");

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link href="/career-cards?tab=opportunities" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Opportunity Hub</Link>
      <Panel>
        <div className="flex flex-wrap items-center gap-2">
          {o.is_demo && <Chip tone="amber">DEMO, not a real opening</Chip>}
          <Chip tone="sky">{TYPE_LABEL[o.type] ?? o.type}</Chip>
          {o.window === "closed" ? <Chip>Closed</Chip> : o.deadline && <Chip tone={o.window === "closing_soon" ? "amber" : "emerald"}>Apply by {fmtDate(o.deadline)}</Chip>}
        </div>
        <h1 className="mt-3 font-display text-3xl font-bold">{o.title}</h1>
        <p className="mt-1 flex items-center gap-2 text-muted"><Building2 className="h-4 w-4" /> {o.employer?.name ?? "SkillSprint programme"}{o.employer && !o.employer.verified && " · organisation not verified"}</p>
        <p className="mt-4 max-w-3xl">{o.description}</p>
        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {[["Role", o.role], ["Work mode", o.work_mode], ["Duration", o.duration], ["Level", o.experience_level], ["Location", o.location], ["Compensation", o.compensation ?? "Not stated"], ["Positions", o.positions ?? "Not stated"]].map(([k, v]) => (
            <div key={k as string} className="rounded-xl bg-surface p-3"><dt className="text-xs text-muted">{k}</dt><dd className="font-semibold capitalize">{v}</dd></div>
          ))}
        </dl>
        {o.required_skills.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{o.required_skills.map((s) => <Chip key={s}>{s}</Chip>)}</div>}
      </Panel>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
        <Panel>
          <h2 className="font-display text-xl font-semibold">Eligibility</h2>
          <p className="mt-1 text-sm text-muted">Hold any one of these cards{o.eligibility.rules.length ? " and meet the extra requirements" : ""}.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {o.eligibility.cards.map((c) => (
              <Link key={c.id} href={`/career-cards?card=${c.id}`} className="flex items-center gap-2 rounded-2xl bg-surface px-3 py-2 text-sm font-semibold">
                {c.held ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Lock className="h-4 w-4 text-muted" />}{c.title} <span className="text-xs font-normal text-muted">{TIER_LABEL[c.tier]}</span>
              </Link>
            ))}
          </div>
          {o.eligibility.rules.map((r) => <p key={r.label} className="mt-2 text-sm">{r.met ? "✓" : "○"} {r.label}</p>)}
          {o.reasons.length > 0 && (
            <div className="mt-4 rounded-xl bg-violet-50 p-3 text-sm text-violet-900">
              <p className="font-semibold">Why this is suggested for you</p>
              <ul className="mt-1 list-disc pl-5">{o.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
          )}
          {o.challenge && <ChallengeBox o={o} consent={challengeConsent} setConsent={setChallengeConsent} busy={busy} onSubmit={() => run(() => api(`/api/challenges/${o.challenge!.id}/submit`, { body: { consent: challengeConsent } }), "Result shared")} />}
        </Panel>

        <Panel>
          <h2 className="font-display text-xl font-semibold">Your application</h2>
          {!o.eligibility.eligible && !app ? (
            <div className="mt-3 rounded-xl bg-surface p-4 text-sm text-muted">
              <p>You can apply once you&apos;re eligible.</p>
              <ul className="mt-2 list-disc pl-5">{o.eligibility.missing.map((m) => <li key={m}>{m}</li>)}</ul>
              <ButtonLink href="/career-cards?tab=available" size="sm" variant="secondary" className="mt-3">See card requirements</ButtonLink>
            </div>
          ) : app && !draft ? (
            <div className="mt-3 space-y-3">
              <p className="flex items-center gap-2 font-semibold"><Chip tone="violet">{app.status_label}</Chip> Sent {fmtDate(app.submitted_at)}</p>
              <ol className="space-y-1 border-l-2 border-violet-200 pl-4 text-sm">
                {app.history.map((h, i) => <li key={i}><span className="font-semibold">{h.label}</span> <span className="text-muted">{fmtDate(h.at)} · {h.by === "learner" ? "you" : h.by}</span>{h.note && <span className="block text-muted">“{h.note}”</span>}</li>)}
              </ol>
              <SnapshotView s={app.snapshot} />
              {app.can_withdraw && <Button variant="secondary" size="sm" icon={<Undo2 className="h-4 w-4" />} disabled={busy} onClick={withdraw}>Withdraw application</Button>}
            </div>
          ) : (
            <div className="mt-3 space-y-4">
              <fieldset>
                <legend className="text-sm font-semibold">Choose what to share. Your name is always included; your email never is.</legend>
                <div className="mt-2 space-y-2">
                  {o.share_options.map((k) => (
                    <label key={k} className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm">
                      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-violet-600" checked={!!share[k]} onChange={(e) => { setShare({ ...share, [k]: e.target.checked }); setConsent(false); }} />
                      <span><span className="font-semibold">{SHARE_LABEL[k]?.label ?? k}</span><span className="block text-muted">{SHARE_LABEL[k]?.body}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <Button variant="secondary" icon={<Eye className="h-4 w-4" />} disabled={busy || o.window === "closed"} onClick={preview}>{draft ? "Update preview" : "Preview what the employer sees"}</Button>
              {draft && app && (
                <>
                  <SnapshotView s={app.snapshot} />
                  <label className="flex items-start gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-violet-600" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    I agree to share exactly the information in this preview with {o.employer?.name ?? "this programme"}. I understand a Career Card doesn&apos;t guarantee an interview or a job.
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button icon={<Send className="h-4 w-4" />} disabled={!consent || busy} onClick={submit}>Submit application</Button>
                    <Button variant="ghost" disabled={busy} onClick={withdraw}>Discard draft</Button>
                  </div>
                </>
              )}
            </div>
          )}
        </Panel>
      </div>
      <p className="text-center text-xs text-muted">{o.disclaimer}</p>
    </div>
  );
}

function SnapshotView({ s }: { s: Snapshot }) {
  return (
    <div className="rounded-2xl border border-dashed border-violet-300 bg-violet-50/50 p-4 text-sm">
      <p className="text-xs font-bold uppercase tracking-wider text-violet-700">What the employer will see</p>
      <p className="mt-2 font-semibold">{s.display_name}</p>
      {s.card && (
        <div className="mt-3 flex gap-3">
          <CareerCard title={s.card.title} tier={s.card.tier} category={s.card.category ?? "skill"} skill={s.card.skill_category ?? ""} motif={s.card.motif} holder={s.display_name} reference={s.card.reference} issued={fmtDate(s.card.issued)} size="sm" className="!w-[110px]" />
          <ul className="min-w-0 flex-1 space-y-1 text-xs">
            {s.card.evidence.map((e) => <li key={e.label}>✓ {e.label}: <span className="font-semibold">{e.value}</span></li>)}
            <li className="text-muted">Verification link: {s.card.verify_path}</li>
          </ul>
        </div>
      )}
      {s.skillproof && <p className="mt-2">SkillProof: /skillproof/{s.skillproof.handle}</p>}
      {s.missions && <p className="mt-2">Missions passed: {s.missions.length ? s.missions.map((m) => `${m.title} (${m.score})`).join(", ") : "none yet"}</p>}
      {s.interviews && <p className="mt-2">Interview bests: {s.interviews.length ? s.interviews.map((i) => `${i.category} ${i.best_score}`).join(", ") : "none yet"}</p>}
      {s.battles && <p className="mt-2">Live Battles: {s.battles.solved} solved, {s.battles.wins} won</p>}
    </div>
  );
}

function ChallengeBox({ o, consent, setConsent, busy, onSubmit }: { o: OpportunityDetail; consent: boolean; setConsent: (v: boolean) => void; busy: boolean; onSubmit: () => void }) {
  const ch = o.challenge!;
  return (
    <div className="mt-5 rounded-2xl border border-line p-4">
      <p className="flex items-center gap-2 font-semibold"><Target className="h-4 w-4 text-violet-600" /> {ch.title}</p>
      <p className="mt-1 text-sm text-muted">{ch.brief}</p>
      <p className="mt-2 text-xs text-muted">SkillSprint grades your SQL objectively. The (demo) employer then reviews shared results separately.</p>
      {ch.submission ? (
        <p className="mt-3 text-sm font-semibold text-emerald-700">Shared with score {ch.submission.score}/100 · employer status: {ch.submission.employer_status.replace("_", " ")}</p>
      ) : ch.best_score == null ? (
        <ButtonLink href={`/missions/${ch.mission_id}`} size="sm" className="mt-3">Start the challenge mission</ButtonLink>
      ) : (
        <div className="mt-3 space-y-2">
          <p className="text-sm">Your best SkillSprint score: <span className="font-semibold">{ch.best_score}/100</span></p>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-violet-600" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> Share my name and this score with the organiser.</label>
          <Button size="sm" disabled={!consent || busy} onClick={onSubmit}>Share result</Button>
        </div>
      )}
    </div>
  );
}

export default function OpportunityPage() {
  return (
    <ServerGate feature="Opportunities">
      {() => (
        <Suspense fallback={<Loader2 className="h-4 w-4 animate-spin text-muted" />}>
          <OpportunityInner />
        </Suspense>
      )}
    </ServerGate>
  );
}
