"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { AuthShell, FieldError, inputCls } from "@/components/auth/AuthShell";
import { getAuth } from "@/lib/auth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [message, setMessage] = useState("");
  const invalid = !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (invalid) return;
    setState("sending");
    const auth = await getAuth();
    setMessage(await auth.requestPasswordReset(email.trim()).catch(() => "We couldn't process that right now. Please try again."));
    setState("sent");
  }

  return (
    <AuthShell title="Reset your password" subtitle="Enter your account email and we'll send a reset link.">
      {state === "sent" ? (
        <div className="space-y-4">
          <p className="flex gap-3 rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200" role="status">
            <CheckCircle2 className="h-5 w-5 shrink-0" /> {message}
          </p>
          <Link href="/login" className="block text-center text-sm font-bold text-violet-700 hover:underline">
            Back to log in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold text-ink">Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)} className={inputCls(touched && invalid)} placeholder="you@example.com" autoComplete="email" />
            <FieldError msg={touched && invalid ? "Enter a valid email address." : undefined} />
          </label>
          <Button type="submit" size="lg" className="w-full" disabled={state === "sending"} icon={state === "sending" ? <Loader2 className="h-5 w-5 animate-spin" /> : undefined}>
            Send reset link
          </Button>
          <Link href="/login" className="block text-center text-sm font-bold text-violet-700 hover:underline">
            Back to log in
          </Link>
        </form>
      )}
    </AuthShell>
  );
}
