"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Loader2, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { CareerCard } from "@/components/career/CareerCard";
import { api, ApiError } from "@/lib/api";
import { CATEGORY_LABEL, TIER_LABEL, fmtDate, type Category, type Tier } from "@/lib/career";

interface Verification {
  reference: string;
  status: "unlocked" | "expired" | "revoked";
  valid: boolean;
  card: { title: string; tier: Tier; category: Category; skill_category: string; description: string; design: { motif?: string } };
  holder: string;
  issued_by: string;
  issued_at: string | null;
  expires_at: string | null;
  evidence: { label: string; value: string; source: string }[];
  how_verified: string;
  disclaimer: string;
}

const STATE = {
  unlocked: { icon: ShieldCheck, text: "Valid card", tone: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  expired: { icon: ShieldAlert, text: "This card has expired", tone: "bg-amber-50 text-amber-900 ring-amber-200" },
  revoked: { icon: ShieldX, text: "This card was revoked by SkillSprint", tone: "bg-rose-50 text-rose-800 ring-rose-200" },
};

/** Public verification. Shows only what the holder chose to make verifiable; no sign-in needed. */
function VerifyInner() {
  const { ref } = useParams<{ ref: string }>();
  const [v, setV] = useState<Verification | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<Verification>(`/api/cards/verify/${encodeURIComponent(ref)}`)
      .then(setV)
      .catch((e) => setError(e instanceof ApiError && e.status === 404 ? "No public Career Card has this reference. It may be private, or the link may be wrong." : "Couldn't check this card right now."));
  }, [ref]);
  const st = v ? STATE[v.status] : null;
  return (
    <div className="min-h-screen bg-[#f5f4fb]">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Logo href="/" />
        <span className="text-sm font-semibold text-muted">Career Card verification</span>
      </header>
      <main className="mx-auto max-w-5xl px-5 pb-16">
        {error ? (
          <div className="mx-auto mt-16 max-w-md rounded-[28px] bg-white p-8 text-center shadow-soft">
            <ShieldAlert className="mx-auto h-10 w-10 text-muted" />
            <p className="mt-3 font-display text-xl font-semibold">{error}</p>
          </div>
        ) : !v || !st ? (
          <p className="mt-16 flex items-center justify-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Checking…</p>
        ) : (
          <div className="grid gap-8 rounded-[28px] bg-white p-6 shadow-soft sm:p-8 md:grid-cols-[auto_1fr]">
            <CareerCard title={v.card.title} tier={v.card.tier} category={v.card.category} skill={v.card.skill_category} motif={v.card.design.motif} holder={v.holder} reference={v.reference} issued={fmtDate(v.issued_at)}
              state={v.status} size="lg" className="mx-auto" />
            <div className="min-w-0">
              <p className={`flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold ring-1 ${st.tone}`}><st.icon className="h-4 w-4" /> {st.text}</p>
              <h1 className="mt-4 font-display text-3xl font-bold">{v.card.title}</h1>
              <p className="text-muted">{TIER_LABEL[v.card.tier]} {CATEGORY_LABEL[v.card.category].toLowerCase()} · held by <span className="font-semibold text-ink">{v.holder}</span></p>
              <p className="mt-3">{v.card.description}</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <div className="rounded-xl bg-surface p-3"><dt className="text-xs text-muted">Issued by</dt><dd className="font-semibold">{v.issued_by}</dd></div>
                <div className="rounded-xl bg-surface p-3"><dt className="text-xs text-muted">Issued</dt><dd className="font-semibold">{fmtDate(v.issued_at)}</dd></div>
                <div className="rounded-xl bg-surface p-3"><dt className="text-xs text-muted">Expires</dt><dd className="font-semibold">{v.expires_at ? fmtDate(v.expires_at) : "Does not expire"}</dd></div>
              </dl>
              {v.evidence.length > 0 && (
                <section className="mt-5">
                  <h2 className="font-semibold">Evidence at the time of issue</h2>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {v.evidence.map((e) => <li key={e.label} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /><span>{e.label}: <span className="font-semibold">{e.value}</span> <span className="text-muted">({e.source})</span></span></li>)}
                  </ul>
                </section>
              )}
              <p className="mt-5 rounded-xl bg-surface p-3 text-sm text-muted">{v.how_verified}</p>
              <p className="mt-3 text-xs text-muted">{v.disclaimer}</p>
              <Link href="/signup" className="mt-5 inline-block text-sm font-bold text-violet-700 hover:underline">Earn your own Career Cards on SkillSprint</Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={null}>
      <VerifyInner />
    </Suspense>
  );
}
