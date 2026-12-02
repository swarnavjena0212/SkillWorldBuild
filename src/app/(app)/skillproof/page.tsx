"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Eye, Globe2, Loader2, Lock, Save, Users } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Panel } from "@/components/shared/ui";
import { ProofView } from "@/components/eco/ProofView";
import { CardStudio } from "@/components/eco/CardStudio";
import { ServerGate } from "@/components/eco/ServerGate";
import { api, ApiError } from "@/lib/api";
import type { Passport, PublicProof } from "@/lib/eco";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

interface Settings {
  handle: string;
  headline: string;
  bio: string;
  visibility: "private" | "public" | "league";
  sections: Record<string, boolean>;
}
interface Data {
  settings: Settings;
  passport: Passport;
  preview: PublicProof;
}

const VIS = [
  { id: "private", label: "Private", icon: Lock, body: "Only you can see it." },
  { id: "league", label: "League only", icon: Users, body: "Visible to signed-in SkillSprint learners." },
  { id: "public", label: "Public", icon: Globe2, body: "Anyone with the link can see it." },
] as const;
const SECTION_LABEL: Record<string, string> = { skills: "Skill proficiency", projects: "Project portfolio", missions: "Completed missions", challenges: "Challenge performance", interviews: "Interview assessments", battles: "Competition results" };

function SkillProofInner() {
  const toast = useUi((u) => u.toast);
  const [data, setData] = useState<Data | null>(null);
  const [form, setForm] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<Data>("/api/skillproof")
      .then((d) => {
        setData(d);
        setForm(d.settings);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load SkillProof."));
  }, []);
  // After a card change, refresh only the preview so unsaved profile edits in the form are kept.
  const refreshPreview = () => {
    api<Data>("/api/skillproof")
      .then((d) => setData((cur) => (cur ? { ...cur, preview: d.preview, passport: d.passport } : d)))
      .catch(() => undefined);
  };
  if (error) return <Panel className="text-rose-700">{error}</Panel>;
  if (!data || !form)
    return (
      <p className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your SkillProof…
      </p>
    );
  const url = `${typeof window !== "undefined" ? window.location.origin : ""}/skillproof/${data.settings.handle}`;
  async function save() {
    setSaving(true);
    try {
      const r = await api<{ settings: Settings; preview: PublicProof }>("/api/skillproof", { method: "PUT", body: form });
      setData((d) => (d ? { ...d, settings: r.settings, preview: r.preview } : d));
      setForm(r.settings);
      toast({ tone: "success", title: "SkillProof saved", body: r.settings.visibility === "private" ? "Your profile is private." : "Your share link is live." });
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't save", body: e instanceof ApiError ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  }
  async function copy() {
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  const f = form;
  return (
    <div className="space-y-5">
    <CardStudio onChanged={refreshPreview} />
    <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
      <aside className="space-y-5">
        <Panel className="space-y-4">
          <p className="font-display text-lg font-semibold">Profile & privacy</p>
          <label className="block text-sm font-semibold">
            Profile link
            <div className="mt-1 flex items-center rounded-xl border border-line bg-white pl-3 focus-within:border-violet-500">
              <span className="text-sm font-normal text-muted">/skillproof/</span>
              <input value={f.handle} onChange={(e) => setForm({ ...f, handle: e.target.value.toLowerCase() })} className="h-10 min-w-0 flex-1 bg-transparent pr-3 font-normal outline-none" maxLength={32} />
            </div>
          </label>
          <label className="block text-sm font-semibold">
            Headline
            <input value={f.headline} onChange={(e) => setForm({ ...f, headline: e.target.value })} placeholder="e.g. Aspiring data analyst · SQL" className="mt-1 h-10 w-full rounded-xl border border-line px-3 font-normal outline-none focus:border-violet-500" maxLength={120} />
          </label>
          <label className="block text-sm font-semibold">
            Short introduction
            <textarea value={f.bio} onChange={(e) => setForm({ ...f, bio: e.target.value })} rows={3} className="mt-1 w-full rounded-xl border border-line p-3 font-normal outline-none focus:border-violet-500" maxLength={1000} />
          </label>
          <div>
            <p className="mb-2 text-sm font-semibold">Who can see it</p>
            <div className="space-y-1.5">
              {VIS.map((v) => (
                <button key={v.id} onClick={() => setForm({ ...f, visibility: v.id })} aria-pressed={f.visibility === v.id} className={cn("flex w-full items-center gap-3 rounded-xl border p-2.5 text-left", f.visibility === v.id ? "border-violet-500 bg-violet-50" : "border-line bg-white")}>
                  <v.icon className="h-4 w-4 text-violet-600" />
                  <span>
                    <span className="block text-sm font-semibold">{v.label}</span>
                    <span className="block text-xs text-muted">{v.body}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Sections you approve for sharing</p>
            {Object.keys(SECTION_LABEL).map((k) => (
              <label key={k} className="flex items-center justify-between py-1 text-sm">
                {SECTION_LABEL[k]}
                <input type="checkbox" className="h-4 w-4 accent-violet-600" checked={f.sections[k] ?? true} onChange={(e) => setForm({ ...f, sections: { ...f.sections, [k]: e.target.checked } })} />
              </label>
            ))}
            <p className="mt-1 text-xs text-muted">Never shared: email, password, date of birth, account ids, private learning history or contact details. Missions you haven&apos;t passed stay private.</p>
          </div>
          <Button onClick={save} disabled={saving} className="w-full" icon={saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}>
            Save
          </Button>
        </Panel>
        {data.settings.visibility !== "private" && (
          <Panel>
            <p className="text-sm font-semibold">Share link</p>
            <div className="mt-2 flex gap-2">
              <input readOnly value={url} className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-sm" aria-label="Share link" />
              <Button size="sm" variant="secondary" onClick={copy} icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}>
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </Panel>
        )}
      </aside>
      <div className="min-w-0">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted">
          <Eye className="h-4 w-4" /> Preview: exactly what {data.settings.visibility === "private" ? "others would see if you shared it" : "visitors see"}
        </p>
        <ProofView p={data.preview} />
      </div>
    </div>
    </div>
  );
}

export default function SkillProofPage() {
  return <ServerGate feature="SkillProof">{() => <SkillProofInner />}</ServerGate>;
}
