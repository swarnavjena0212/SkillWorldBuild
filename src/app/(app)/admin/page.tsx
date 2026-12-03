"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Chip, Panel } from "@/components/shared/ui";
import { EmptyState, PageHeader, ServerGate } from "@/components/eco/ServerGate";
import { api, ApiError } from "@/lib/api";
import { TIER_LABEL, fmtDate, type Employer, type Snapshot, type Tier } from "@/lib/career";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

interface AdminCard { id: string; title: string; description: string; category: string; tier: Tier; skill_category: string; design: { motif?: string }; unlock_mode: string; validity_days: number | null; reward: Record<string, number | string> | null; requirements: { metric: string; op: string; value: number | string[]; label: string }[]; is_active: boolean; sort_order: number; holders: number }
interface Metric { key: string; label: string; source: string; unit: string; available: boolean }
interface Unlock { id: string; card: string; tier: Tier; holder: string; status: string; reference: string; unlocked_at: string | null }
interface AdminApp { id: string; opportunity_id: string; status: string; status_label: string; snapshot: Snapshot; submitted_at: string | null; next: string[] }
interface Audit { action: string; entity: string; entity_id: string; actor_role: string; detail: Record<string, unknown>; at: string }

const TABS = ["cards", "unlocks", "applications", "employers", "audit"] as const;

function AdminInner() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("cards");
  const [denied, setDenied] = useState(false);
  useEffect(() => {
    api("/api/admin/metrics").catch((e) => e instanceof ApiError && e.status === 403 && setDenied(true));
  }, []);
  if (denied) return <EmptyState title="Admins only" body="This panel manages Career Cards, opportunities and employers. Your account doesn't have the admin role." />;
  return (
    <div className="space-y-6">
      <PageHeader icon={<ShieldCheck className="h-7 w-7" />} title="Career Cards admin" body="Configure cards from verified metrics, review opportunities and applications, and see every change in the audit log." />
      <nav className="flex gap-1 overflow-x-auto">
        {TABS.map((t) => <button key={t} onClick={() => setTab(t)} className={cn("rounded-2xl px-4 py-2 text-sm font-semibold capitalize", tab === t ? "bg-night-900 text-white" : "bg-white text-muted ring-1 ring-line")}>{t}</button>)}
      </nav>
      {tab === "cards" && <CardsAdmin />}
      {tab === "unlocks" && <Unlocks />}
      {tab === "applications" && <Applications />}
      {tab === "employers" && <Employers />}
      {tab === "audit" && <AuditLog />}
    </div>
  );
}

function CardsAdmin() {
  const toast = useUi((u) => u.toast);
  const [cards, setCards] = useState<AdminCard[] | null>(null);
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [edit, setEdit] = useState<string>("");
  const load = useCallback(() => {
    api<AdminCard[]>("/api/admin/cards").then(setCards).catch(() => setCards([]));
    api<Metric[]>("/api/admin/metrics").then(setMetrics).catch(() => undefined);
  }, []);
  useEffect(load, [load]);
  const blank = { id: "new-card", title: "New card", description: "Describe what this card proves.", category: "skill", tier: "silver", skill_category: "SQL", card_design: { motif: "database" }, unlock_mode: "auto", validity_days: null, reward: { xp: 100 }, requirements: [{ metric: "verified_challenges", op: ">=", value: 5 }], is_active: false, sort_order: 100 };
  async function save() {
    try {
      await api("/api/admin/cards", { method: "PUT", body: JSON.parse(edit) });
      toast({ tone: "success", title: "Card saved" });
      setEdit("");
      load();
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't save", body: e instanceof SyntaxError ? "That isn't valid JSON." : e instanceof ApiError ? e.message : undefined });
    }
  }
  if (!cards) return <Loader2 className="h-4 w-4 animate-spin" />;
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
      <Panel>
        <div className="flex items-center justify-between"><h2 className="font-display text-lg font-semibold">Cards</h2><Button size="sm" variant="secondary" onClick={() => setEdit(JSON.stringify(blank, null, 2))}>New card</Button></div>
        <ul className="mt-3 space-y-2">
          {cards.map((c) => (
            <li key={c.id} className="rounded-2xl border border-line p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{c.title}</span><Chip tone="violet">{TIER_LABEL[c.tier]}</Chip><Chip>{c.category}</Chip>{!c.is_active && <Chip tone="rose">inactive</Chip>}
                <span className="text-xs text-muted">{c.holders} holder{c.holders === 1 ? "" : "s"}</span>
                <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setEdit(JSON.stringify({ id: c.id, title: c.title, description: c.description, category: c.category, tier: c.tier, skill_category: c.skill_category, card_design: c.design, unlock_mode: c.unlock_mode, validity_days: c.validity_days, reward: c.reward, requirements: c.requirements, is_active: c.is_active, sort_order: c.sort_order }, null, 2))}>Edit</Button>
              </div>
              <ul className="mt-1 text-xs text-muted">{c.requirements.map((r) => <li key={r.label}>• {r.label}</li>)}</ul>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel>
        <h2 className="font-display text-lg font-semibold">{edit ? "Edit card (JSON)" : "Metrics you can use"}</h2>
        {edit ? (
          <>
            <textarea className="mt-3 h-96 w-full rounded-xl border border-line p-3 font-mono text-xs" value={edit} onChange={(e) => setEdit(e.target.value)} spellCheck={false} />
            <p className="mt-1 text-xs text-muted">Rules are checked against the metric list on save. Operators: &gt;=, ==, includes_all.</p>
            <div className="mt-2 flex gap-2"><Button size="sm" onClick={save}>Save</Button><Button size="sm" variant="ghost" onClick={() => setEdit("")}>Cancel</Button></div>
          </>
        ) : (
          <ul className="mt-3 space-y-1.5 text-sm">{metrics.map((m) => <li key={m.key}><code className="text-xs">{m.key}</code> <span className="text-muted">· {m.label}</span>{!m.available && <Chip tone="amber" className="ml-1">not live</Chip>}</li>)}</ul>
        )}
      </Panel>
    </div>
  );
}

function Unlocks() {
  const [rows, setRows] = useState<Unlock[] | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const load = () => api<Unlock[]>("/api/admin/unlocks").then(setRows).catch(() => setRows([]));
  useEffect(() => void load(), []);
  async function revoke(u: Unlock) {
    await api(`/api/admin/user-cards/${u.id}/revoke`, { body: { reason } }).catch(() => undefined);
    setRevoking(null);
    setReason("");
    void load();
  }
  if (!rows) return <Loader2 className="h-4 w-4 animate-spin" />;
  return (
    <Panel>
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-muted"><tr><th className="py-2">Holder</th><th>Card</th><th>Status</th><th className="hidden sm:table-cell">Reference</th><th className="hidden sm:table-cell">Unlocked</th><th /></tr></thead>
        <tbody>{rows.map((u) => (
          <tr key={u.id} className="border-t border-line"><td className="py-2 font-semibold">{u.holder}</td><td>{u.card} <span className="text-xs text-muted">{TIER_LABEL[u.tier]}</span></td><td>{u.status}</td><td className="hidden font-mono text-xs sm:table-cell">{u.reference}</td><td className="hidden sm:table-cell">{fmtDate(u.unlocked_at)}</td>
            <td className="text-right">
              {u.status === "unlocked" && revoking !== u.id && <Button size="sm" variant="ghost" onClick={() => setRevoking(u.id)}>Revoke</Button>}
              {revoking === u.id && (
                <span className="flex items-center justify-end gap-1">
                  <input autoFocus className="w-40 rounded-lg border border-line px-2 py-1 text-xs" placeholder="Reason (audit log)" value={reason} onChange={(e) => setReason(e.target.value)} />
                  <Button size="sm" variant="danger" disabled={reason.trim().length < 3} onClick={() => revoke(u)}>Confirm</Button>
                  <Button size="sm" variant="ghost" onClick={() => setRevoking(null)}>Cancel</Button>
                </span>
              )}
            </td></tr>
        ))}</tbody>
      </table>
    </Panel>
  );
}

function Applications() {
  const [rows, setRows] = useState<AdminApp[] | null>(null);
  const load = () => api<AdminApp[]>("/api/admin/applications").then(setRows).catch(() => setRows([]));
  useEffect(() => void load(), []);
  if (!rows) return <Loader2 className="h-4 w-4 animate-spin" />;
  if (!rows.length) return <EmptyState title="No submitted applications" body="Applications appear here once a learner consents and submits." />;
  return (
    <Panel>
      <ul className="space-y-2">{rows.map((a) => (
        <li key={a.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-surface p-3 text-sm">
          <span className="font-semibold">{a.snapshot.display_name}</span><span className="text-muted">{a.opportunity_id}</span><Chip tone="violet">{a.status_label}</Chip>
          <span className="ml-auto flex gap-1">{a.next.map((s) => <Button key={s} size="sm" variant="ghost" onClick={() => api(`/api/admin/applications/${a.id}/status`, { body: { status: s } }).then(load).catch(() => undefined)}>{s.replace(/_/g, " ")}</Button>)}</span>
        </li>
      ))}</ul>
    </Panel>
  );
}

function Employers() {
  const toast = useUi((u) => u.toast);
  const [rows, setRows] = useState<(Employer & { members: string[] })[] | null>(null);
  const [name, setName] = useState("");
  const [member, setMember] = useState<Record<string, string>>({});
  const load = () => api<(Employer & { members: string[] })[]>("/api/admin/employers").then(setRows).catch(() => setRows([]));
  useEffect(() => void load(), []);
  async function create() {
    await api("/api/admin/employers", { body: { name, is_demo: true } }).catch(() => undefined);
    setName("");
    void load();
  }
  async function addMember(id: string) {
    try {
      await api(`/api/admin/employers/${id}/members`, { body: { email: member[id] } });
      toast({ tone: "success", title: "Member added" });
      void load();
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't add", body: e instanceof ApiError ? e.message : undefined });
    }
  }
  if (!rows) return <Loader2 className="h-4 w-4 animate-spin" />;
  return (
    <Panel>
      <div className="flex gap-2"><input className="flex-1 rounded-xl border border-line px-3 py-2 text-sm" placeholder="New employer name (add “(DEMO)” for sample data)" value={name} onChange={(e) => setName(e.target.value)} /><Button size="sm" disabled={name.length < 2} onClick={create}>Create</Button></div>
      <ul className="mt-4 space-y-3">{rows.map((e) => (
        <li key={e.id} className="rounded-2xl border border-line p-3 text-sm">
          <p className="font-semibold">{e.name} {e.is_demo && <Chip tone="amber">DEMO</Chip>} {e.verified && <Chip tone="emerald">verified</Chip>}</p>
          <p className="text-xs text-muted">Members: {e.members.join(", ") || "none"}</p>
          <div className="mt-2 flex gap-2"><input className="flex-1 rounded-xl border border-line px-3 py-1.5 text-xs" placeholder="Member's account email" value={member[e.id] ?? ""} onChange={(ev) => setMember({ ...member, [e.id]: ev.target.value })} /><Button size="sm" variant="secondary" onClick={() => addMember(e.id)}>Add member</Button></div>
        </li>
      ))}</ul>
    </Panel>
  );
}

function AuditLog() {
  const [rows, setRows] = useState<Audit[] | null>(null);
  useEffect(() => void api<Audit[]>("/api/admin/audit").then(setRows).catch(() => setRows([])), []);
  if (!rows) return <Loader2 className="h-4 w-4 animate-spin" />;
  return (
    <Panel>
      <ol className="space-y-1.5 text-sm">{rows.map((a, i) => (
        <li key={i} className="flex flex-wrap gap-x-3 border-b border-line pb-1.5"><span className="w-28 text-xs text-muted">{fmtDate(a.at)}</span><span className="font-semibold">{a.action.replace(/_/g, " ")}</span><span className="text-muted">{a.entity} {a.entity_id}</span><span className="ml-auto text-xs">{a.actor_role}</span></li>
      ))}</ol>
    </Panel>
  );
}

export default function AdminPage() {
  return <ServerGate feature="Admin panel">{() => <AdminInner />}</ServerGate>;
}
