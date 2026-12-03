"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, Bell, Briefcase, CheckCircle2, Circle, Clock, Copy, Globe2, History, Loader2, Lock, ShieldCheck, Sparkles, X } from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { Chip, Panel, ProgressBar } from "@/components/shared/ui";
import { EmptyState, PageHeader, ServerGate } from "@/components/eco/ServerGate";
import { CareerCard } from "@/components/career/CareerCard";
import { UnlockReveal } from "@/components/career/UnlockReveal";
import { api, ApiError } from "@/lib/api";
import { CATEGORY_LABEL, TIER_LABEL, TIER_RANK, TYPE_LABEL, fmtDate, type ApplicationData, type CareerCardData, type CareerOverview, type Category, type OpportunityData } from "@/lib/career";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "cards", label: "My Cards", icon: BadgeCheck },
  { id: "available", label: "Available", icon: Sparkles },
  { id: "opportunities", label: "Opportunity Hub", icon: Briefcase },
  { id: "applications", label: "Applications", icon: Clock },
  { id: "history", label: "History", icon: History },
] as const;
type TabId = (typeof TABS)[number]["id"];

function CareerCardsInner() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useUi((u) => u.toast);
  const holder = useGameStore((s) => s.profile.name);
  const [data, setData] = useState<CareerOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reveal, setReveal] = useState<CareerCardData[]>([]);
  const tab = (TABS.find((t) => t.id === params.get("tab"))?.id ?? "cards") as TabId;
  const openId = params.get("card");

  const load = useCallback(() => {
    api<CareerOverview>("/api/career-cards")
      .then((d) => {
        setData(d);
        setReveal(d.owned.filter((c) => c.status === "unlocked" && !c.seen));
        if (d.granted.length) window.dispatchEvent(new Event("ss:rewards"));
        window.dispatchEvent(new Event("ss:career"));
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load Career Cards."));
  }, []);
  useEffect(load, [load]);

  const setParam = (k: string, v: string | null) => {
    const q = new URLSearchParams(params.toString());
    if (v === null) q.delete(k);
    else q.set(k, v);
    router.replace(`/career-cards${q.size ? `?${q}` : ""}`, { scroll: false });
  };
  const closeReveal = () => {
    const [first, ...rest] = reveal;
    if (first) void api("/api/career-cards/seen", { body: { card_ids: [first.id] } }).catch(() => undefined);
    setReveal(rest);
    if (first && !rest.length) setParam("card", first.id);
  };

  if (error) return <Panel className="text-rose-700">{error}</Panel>;
  if (!data)
    return (
      <p className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Checking your evidence…
      </p>
    );
  const all = [...data.owned, ...data.available];
  const open = all.find((c) => c.id === openId) ?? null;

  async function claim(c: CareerCardData) {
    try {
      await api(`/api/career-cards/${c.id}/claim`, { method: "POST" });
      toast({ tone: "reward", title: `${c.title} claimed`, body: "Your card and its evidence are saved." });
      load();
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't claim", body: e instanceof ApiError ? e.message : undefined });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<BadgeCheck className="h-7 w-7" />}
        title="Career Cards"
        body="Cards you earn from work SkillSprint has verified: graded SQL, missions and mock interviews. Each one can link you to opportunities."
        aside={
          <div className="flex gap-3 text-center">
            <Summary label="Unlocked" value={`${data.summary.unlocked}/${data.summary.total}`} />
            <Summary label="Highest tier" value={data.summary.highest_tier ? TIER_LABEL[data.summary.highest_tier] : "None yet"} />
          </div>
        }
      />
      {data.summary.claimable > 0 && (
        <button onClick={() => setParam("tab", "available")} className="flex w-full items-center gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-left text-emerald-800 ring-1 ring-emerald-200">
          <Sparkles className="h-5 w-5 shrink-0" />
          <span className="font-semibold">{data.summary.claimable === 1 ? "A card is ready to claim." : `${data.summary.claimable} cards are ready to claim.`}</span>
          <span className="ml-auto text-sm font-bold underline">View</span>
        </button>
      )}
      {(data.role === "admin" || data.role === "employer") && (
        <div className="flex flex-wrap gap-2 text-sm">
          <ButtonLink href="/employer" variant="secondary" size="sm" icon={<Briefcase className="h-4 w-4" />}>Employer console</ButtonLink>
          {data.role === "admin" && <ButtonLink href="/admin" variant="secondary" size="sm" icon={<ShieldCheck className="h-4 w-4" />}>Admin panel</ButtonLink>}
        </div>
      )}
      <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Career Cards sections">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setParam("tab", t.id === "cards" ? null : t.id)}
            className={cn("flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition", tab === t.id ? "bg-night-900 text-white" : "bg-white text-muted ring-1 ring-line hover:text-ink")}>
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </nav>

      {tab === "cards" && <MyCards cards={data.owned} holder={holder} onOpen={(id) => setParam("card", id)} />}
      {tab === "available" && <Available cards={data.available} onOpen={(id) => setParam("card", id)} onClaim={claim} />}
      {tab === "opportunities" && <Hub />}
      {tab === "applications" && <Applications />}
      {tab === "history" && <HistoryTab />}

      <p className="text-center text-xs text-muted">{data.disclaimer}</p>
      {open && <CardDetail card={open} holder={holder} onClose={() => setParam("card", null)} onClaim={claim} onChanged={load} />}
      <UnlockReveal card={reveal[0] ?? null} holder={holder} onClose={closeReveal} />
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-4 py-2">
      <p className="font-display text-xl font-bold">{value}</p>
      <p className="text-xs text-white/60">{label}</p>
    </div>
  );
}

const CATS: (Category | "all")[] = ["all", "skill", "opportunity", "excellence"];

function Filters({ cat, setCat, sort, setSort }: { cat: Category | "all"; setCat: (c: Category | "all") => void; sort: string; setSort: (s: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {CATS.map((c) => (
        <button key={c} onClick={() => setCat(c)} className={cn("rounded-full px-3 py-1.5 text-sm font-semibold", cat === c ? "bg-violet-600 text-white" : "bg-white text-muted ring-1 ring-line")}>
          {c === "all" ? "All" : CATEGORY_LABEL[c].replace(" card", "")}
        </button>
      ))}
      <label className="ml-auto flex items-center gap-2 text-sm text-muted">
        Sort
        <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-xl border border-line bg-white px-2 py-1.5 text-ink">
          <option value="tier">Highest tier</option>
          <option value="recent">Most recent</option>
          <option value="progress">Closest to unlock</option>
        </select>
      </label>
    </div>
  );
}

function sorted(cards: CareerCardData[], cat: Category | "all", sort: string) {
  const list = cards.filter((c) => cat === "all" || c.category === cat);
  return [...list].sort((a, b) =>
    sort === "recent" ? (b.unlocked_at ?? "").localeCompare(a.unlocked_at ?? "") : sort === "progress" ? b.met / Math.max(1, b.total) - a.met / Math.max(1, a.total) : TIER_RANK[b.tier] - TIER_RANK[a.tier],
  );
}

function MyCards({ cards, holder, onOpen }: { cards: CareerCardData[]; holder: string; onOpen: (id: string) => void }) {
  const [cat, setCat] = useState<Category | "all">("all");
  const [sort, setSort] = useState("tier");
  if (!cards.length)
    return <EmptyState title="No cards yet" body="Cards unlock automatically when your verified work meets their requirements. See what each card needs under Available." action={<ButtonLink href="/career-cards?tab=available" size="sm">See available cards</ButtonLink>} />;
  const list = sorted(cards, cat, sort);
  return (
    <div className="space-y-4">
      <Filters cat={cat} setCat={setCat} sort={sort} setSort={setSort} />
      <div className="grid grid-cols-2 justify-items-center gap-5 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((c) => (
          <button key={c.id} onClick={() => onOpen(c.id)} className="group text-left" aria-label={`Open ${c.title}`}>
            <CareerCard title={c.title} tier={c.tier} category={c.category} skill={c.skill_category} motif={c.design.motif} holder={holder} reference={c.reference} issued={fmtDate(c.unlocked_at)}
              state={c.status === "unlocked" ? "unlocked" : c.status === "expired" ? "expired" : "revoked"} size="sm" className="transition group-hover:-translate-y-1" />
          </button>
        ))}
      </div>
    </div>
  );
}

function Available({ cards, onOpen, onClaim }: { cards: CareerCardData[]; onOpen: (id: string) => void; onClaim: (c: CareerCardData) => void }) {
  const [cat, setCat] = useState<Category | "all">("all");
  const [sort, setSort] = useState("progress");
  if (!cards.length) return <EmptyState title="You've unlocked every card" body="New cards appear here when SkillSprint adds them." />;
  return (
    <div className="space-y-4">
      <Filters cat={cat} setCat={setCat} sort={sort} setSort={setSort} />
      <div className="grid gap-4 md:grid-cols-2">
        {sorted(cards, cat, sort).map((c) => (
          <Panel key={c.id} className="flex gap-4">
            <CareerCard title={c.title} tier={c.tier} category={c.category} skill={c.skill_category} motif={c.design.motif} state={c.status === "claimable" ? "claimable" : "locked"} progress={{ met: c.met, total: c.total }} size="sm" className="hidden sm:block" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg font-semibold">{c.title}</h3>
                <Chip tone="violet">{TIER_LABEL[c.tier]}</Chip>
              </div>
              <p className="mt-1 text-sm text-muted">{c.description}</p>
              <ProgressBar value={(100 * c.met) / Math.max(1, c.total)} className="mt-3" />
              <p className="mt-1 text-xs font-semibold text-muted">{c.met} of {c.total} requirements met</p>
              {c.blocked_by.length > 0 && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">Needs a module that isn&apos;t live yet: {c.blocked_by.join("; ")}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {c.status === "claimable" && <Button size="sm" variant="emerald" onClick={() => onClaim(c)}>Claim card</Button>}
                <Button size="sm" variant="secondary" onClick={() => onOpen(c.id)}>Requirements</Button>
              </div>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}

function CardDetail({ card, holder, onClose, onClaim, onChanged }: { card: CareerCardData; holder: string; onClose: () => void; onClaim: (c: CareerCardData) => void; onChanged: () => void }) {
  const toast = useUi((u) => u.toast);
  const [saving, setSaving] = useState(false);
  const owned = card.status === "unlocked" || card.status === "expired" || card.status === "revoked";
  const verifyUrl = card.reference ? `${typeof window !== "undefined" ? window.location.origin : ""}/cards/verify/${card.reference}` : "";
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  async function togglePublic() {
    setSaving(true);
    try {
      await api(`/api/career-cards/${card.id}/visibility`, { body: { is_public: !card.is_public } });
      toast({ tone: "success", title: card.is_public ? "Verification link turned off" : "Verification link is live" });
      onChanged();
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-night-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="card-detail-title" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-[28px] bg-white p-5 shadow-lift sm:rounded-[28px] sm:p-7" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">{CATEGORY_LABEL[card.category]} · {card.skill_category}</p>
            <h2 id="card-detail-title" className="font-display text-2xl font-bold">{card.title}</h2>
          </div>
          <button onClick={onClose} className="rounded-full p-2 text-muted hover:bg-surface-2" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="mt-5 grid gap-6 sm:grid-cols-[auto_1fr]">
          <CareerCard title={card.title} tier={card.tier} category={card.category} skill={card.skill_category} motif={card.design.motif} holder={holder} reference={card.reference} issued={fmtDate(card.unlocked_at)}
            state={owned ? (card.status as "unlocked" | "expired" | "revoked") : card.status === "claimable" ? "claimable" : "locked"} progress={{ met: card.met, total: card.total }} className="mx-auto" />
          <div className="min-w-0 space-y-4">
            <p className="text-muted">{card.description}</p>
            {owned && card.evidence?.length ? (
              <section>
                <h3 className="font-semibold">Why you have this card</h3>
                <ul className="mt-2 space-y-2">
                  {card.evidence.map((e) => (
                    <li key={e.label} className="flex gap-2 rounded-xl bg-surface p-3 text-sm">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span><span className="font-semibold">{e.label}</span>: {e.value}<span className="block text-xs text-muted">Source: {e.source}</span></span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <section>
                <h3 className="font-semibold">Requirements</h3>
                <ul className="mt-2 space-y-2">
                  {card.requirements.map((r) => (
                    <li key={r.label} className="flex gap-2 rounded-xl bg-surface p-3 text-sm">
                      {r.met ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : r.available ? <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted" /> : <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
                      <span className="flex-1">{r.label}<span className="block text-xs text-muted">{r.available ? `Now: ${r.progress} · ${r.source}` : "Coming soon: this module isn't live yet"}</span></span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <div className="flex flex-wrap gap-2 text-sm">
              <Chip tone="violet">{TIER_LABEL[card.tier]}</Chip>
              {card.validity_days && <Chip tone="amber">Valid {card.validity_days} days</Chip>}
              {card.expires_at && <Chip tone={card.status === "expired" ? "rose" : "neutral"}>{card.status === "expired" ? "Expired" : "Expires"} {fmtDate(card.expires_at)}</Chip>}
              {card.reward?.xp ? <Chip tone="gold">Reward: +{card.reward.xp} XP</Chip> : null}
              <Chip>Issued by {card.issuer}</Chip>
            </div>
            {card.status === "claimable" && <Button variant="emerald" onClick={() => onClaim(card)}>Claim this card</Button>}
            {card.status === "unlocked" && card.reference && (
              <section className="rounded-2xl border border-line p-4">
                <div className="flex items-center gap-3">
                  <Globe2 className="h-5 w-5 text-violet-600" />
                  <div className="flex-1">
                    <p className="font-semibold">Public verification</p>
                    <p className="text-xs text-muted">{card.is_public ? "Anyone with the link can check this card is genuine." : "Off. Turn it on to share a verification link."}</p>
                  </div>
                  <Button size="sm" variant={card.is_public ? "secondary" : "primary"} disabled={saving} onClick={togglePublic}>{card.is_public ? "Turn off" : "Turn on"}</Button>
                </div>
                {card.is_public && (
                  <div className="mt-3 flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-xl bg-surface px-3 py-2 text-xs">{verifyUrl}</code>
                    <Button size="sm" variant="secondary" icon={<Copy className="h-4 w-4" />} onClick={() => navigator.clipboard.writeText(verifyUrl).then(() => toast({ tone: "success", title: "Link copied" }))}>Copy</Button>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function WindowChip({ w, deadline }: { w: OpportunityData["window"]; deadline: string | null }) {
  if (w === "closed") return <Chip tone="neutral">Closed</Chip>;
  return <Chip tone={w === "closing_soon" ? "amber" : "emerald"}>{deadline ? `Apply by ${fmtDate(deadline)}` : "Open"}</Chip>;
}

function Hub() {
  const [items, setItems] = useState<OpportunityData[] | null>(null);
  const [type, setType] = useState("all");
  const [onlyEligible, setOnlyEligible] = useState(false);
  useEffect(() => {
    api<OpportunityData[]>("/api/opportunities").then((d) => {
      setItems(d);
      window.dispatchEvent(new Event("ss:career"));
    }).catch(() => setItems([]));
  }, []);
  const types = useMemo(() => ["all", ...new Set((items ?? []).map((o) => o.type))], [items]);
  if (!items) return <p className="flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading opportunities…</p>;
  const list = items.filter((o) => (type === "all" || o.type === type) && (!onlyEligible || o.eligibility.eligible));
  return (
    <div className="space-y-4">
      <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
        <span className="font-bold">These are DEMO opportunities.</span> They show how Career Cards will connect to real roles. The organisations are fictional and no application leads to a real job.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {types.map((t) => (
          <button key={t} onClick={() => setType(t)} className={cn("rounded-full px-3 py-1.5 text-sm font-semibold", type === t ? "bg-violet-600 text-white" : "bg-white text-muted ring-1 ring-line")}>
            {t === "all" ? "All types" : TYPE_LABEL[t] ?? t}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm font-semibold text-muted">
          <input type="checkbox" checked={onlyEligible} onChange={(e) => setOnlyEligible(e.target.checked)} className="h-4 w-4 accent-violet-600" /> Only ones I can apply for
        </label>
      </div>
      {!list.length && <EmptyState title="Nothing here yet" body="Earn Career Cards to become eligible for more opportunities." />}
      <div className="grid gap-4 lg:grid-cols-2">
        {list.map((o) => (
          <Link key={o.id} href={`/career-cards/opportunities/${o.id}`} className="block rounded-[24px] bg-white p-5 shadow-soft ring-1 ring-line transition hover:-translate-y-0.5 hover:ring-violet-300">
            <div className="flex flex-wrap items-center gap-2">
              {o.is_demo && <Chip tone="amber">DEMO</Chip>}
              <Chip tone="sky">{TYPE_LABEL[o.type] ?? o.type}</Chip>
              <WindowChip w={o.window} deadline={o.deadline} />
              {o.application && <Chip tone="violet">{o.application.status === "application_draft" ? "Draft saved" : "Applied"}</Chip>}
            </div>
            <h3 className="mt-3 font-display text-lg font-semibold">{o.title}</h3>
            <p className="text-sm text-muted">{o.employer?.name ?? "SkillSprint programme"} · {o.work_mode} · {o.duration}</p>
            <div className="mt-3 rounded-xl bg-surface p-3 text-sm">
              {o.eligibility.eligible ? (
                <p className="flex items-center gap-2 font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> You&apos;re eligible to apply</p>
              ) : (
                <p className="flex items-start gap-2 text-muted"><Lock className="mt-0.5 h-4 w-4 shrink-0" /> {o.eligibility.missing[0] ?? "Not open"}</p>
              )}
              {o.reasons.length > 0 && <ul className="mt-2 space-y-0.5 text-xs text-muted">{o.reasons.map((r) => <li key={r}>• {r}</li>)}</ul>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Applications() {
  const [items, setItems] = useState<ApplicationData[] | null>(null);
  useEffect(() => {
    api<ApplicationData[]>("/api/applications").then(setItems).catch(() => setItems([]));
  }, []);
  if (!items) return <p className="flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading applications…</p>;
  if (!items.length) return <EmptyState title="No applications yet" body="When you hold a card an opportunity asks for, you can apply from the Opportunity Hub." action={<ButtonLink href="/career-cards?tab=opportunities" size="sm">Open the hub</ButtonLink>} />;
  return (
    <div className="space-y-3">
      {items.map((a) => (
        <Panel key={a.id}>
          <div className="flex flex-wrap items-center gap-2">
            {a.opportunity?.is_demo && <Chip tone="amber">DEMO</Chip>}
            <Chip tone={a.status === "selected" ? "emerald" : a.status === "not_selected" || a.status === "withdrawn" ? "neutral" : "violet"}>{a.status_label}</Chip>
            <Link href={`/career-cards/opportunities/${a.opportunity?.id}`} className="font-display text-lg font-semibold hover:underline">{a.opportunity?.title}</Link>
          </div>
          <ol className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {a.history.map((h, i) => (
              <li key={i} className="flex items-center gap-1"><span className="font-semibold text-ink">{h.label}</span> {fmtDate(h.at)}{h.note && ` · “${h.note}”`}</li>
            ))}
          </ol>
        </Panel>
      ))}
    </div>
  );
}

interface HistoryRow { action: string; label: string; subject: string; by: string; at: string; detail: Record<string, unknown> }

function HistoryTab() {
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [prefs, setPrefs] = useState<{ prefs: Record<string, boolean>; labels: Record<string, string> } | null>(null);
  useEffect(() => {
    api<HistoryRow[]>("/api/career-cards/history").then(setRows).catch(() => setRows([]));
    api<typeof prefs>("/api/notifications/preferences").then(setPrefs).catch(() => undefined);
  }, []);
  async function toggle(k: string) {
    if (!prefs) return;
    const next = { ...prefs.prefs, [k]: !prefs.prefs[k] };
    setPrefs({ ...prefs, prefs: next });
    await api("/api/notifications/preferences", { method: "PUT", body: next }).catch(() => undefined);
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <Panel>
        <h3 className="font-display text-lg font-semibold">Card history</h3>
        {!rows ? <Loader2 className="mt-3 h-4 w-4 animate-spin text-muted" /> : !rows.length ? <p className="mt-2 text-sm text-muted">Nothing yet. Unlocks, claims and applications will be listed here.</p> : (
          <ol className="mt-3 space-y-2">
            {rows.map((r, i) => (
              <li key={i} className="flex items-baseline gap-3 border-b border-line pb-2 text-sm last:border-0">
                <span className="w-24 shrink-0 text-xs text-muted">{fmtDate(r.at)}</span>
                <span className="flex-1"><span className="font-semibold">{r.label}</span>: {r.subject}{typeof r.detail.status === "string" ? ` (${String(r.detail.status).replace(/_/g, " ")})` : ""}</span>
                <span className="text-xs text-muted">{r.by === "system" ? "SkillSprint" : r.by}</span>
              </li>
            ))}
          </ol>
        )}
      </Panel>
      <Panel>
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><Bell className="h-5 w-5" /> Notify me when</h3>
        {prefs && (
          <ul className="mt-3 space-y-2">
            {Object.entries(prefs.labels).map(([k, label]) => (
              <li key={k}>
                <label className="flex items-center justify-between gap-3 text-sm">
                  {label}
                  <input type="checkbox" checked={prefs.prefs[k]} onChange={() => toggle(k)} className="h-4 w-4 accent-violet-600" />
                </label>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

export default function CareerCardsPage() {
  return (
    <ServerGate feature="Career Cards">
      {() => (
        <Suspense fallback={<Loader2 className="h-4 w-4 animate-spin text-muted" />}>
          <CareerCardsInner />
        </Suspense>
      )}
    </ServerGate>
  );
}
