"use client";

import Link from "next/link";
import { useEffect, useState, Suspense } from "react";
import { useParams } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { ProofView } from "@/components/eco/ProofView";
import { api, ApiError } from "@/lib/api";
import type { PublicProof } from "@/lib/eco";

/** Public SkillProof page. Shows only what the owner approved; private profiles look identical to missing ones. */
function PublicSkillProofInner() {
  const { handle } = useParams<{ handle: string }>();
  const [p, setP] = useState<PublicProof | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<PublicProof>(`/api/skillproof/public/${encodeURIComponent(handle)}`)
      .then(setP)
      .catch((e) => setError(e instanceof ApiError && e.status === 404 ? "This SkillProof profile is private or doesn't exist." : "Couldn't load this profile right now."));
  }, [handle]);
  return (
    <div className="min-h-screen bg-[#f5f4fb]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo href="/" />
        <Link href="/signup" className="rounded-full bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-500">
          Build your own SkillProof
        </Link>
      </header>
      <main className="mx-auto max-w-6xl px-5 pb-16">
        {error ? (
          <div className="mx-auto mt-16 max-w-md rounded-[28px] bg-white p-8 text-center shadow-soft">
            <Lock className="mx-auto h-10 w-10 text-muted" />
            <p className="mt-3 font-display text-xl font-semibold">{error}</p>
          </div>
        ) : p ? (
          <ProofView p={p} />
        ) : (
          <p className="mt-16 flex items-center justify-center gap-2 text-muted">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading profile…
          </p>
        )}
      </main>
    </div>
  );
}

export default function PublicSkillProof() {
  return (
    <Suspense fallback={null}>
      <PublicSkillProofInner />
    </Suspense>
  );
}
