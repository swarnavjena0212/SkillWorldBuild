"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { getAuth, passwordStrength } from "@/lib/auth";
import { beginSession, nextRouteAfterAuth } from "@/lib/session";
import { AuthShell, FieldError, inputCls } from "./AuthShell";
import { cn } from "@/lib/utils";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
type F = "name" | "email" | "password" | "confirm" | "terms";

const METER = ["bg-rose-400", "bg-rose-400", "bg-amber-400", "bg-emerald-400", "bg-emerald-500"];

export function SignupForm() {
  const router = useRouter();
  const [v, setV] = useState({ name: "", email: "", password: "", confirm: "", terms: false });
  const [touched, setTouched] = useState<Partial<Record<F, boolean>>>({});
  const [show, setShow] = useState(false);
  const [state, setState] = useState<"idle" | "submitting" | "success">("idle");
  const [serverError, setServerError] = useState<string | null>(null);
  const strength = passwordStrength(v.password);

  const errors: Partial<Record<F, string>> = {};
  if (v.name.trim().length < 2) errors.name = "Choose a display name of at least 2 characters.";
  if (!EMAIL.test(v.email.trim())) errors.email = "Enter a valid email address.";
  if (v.password.length < 8) errors.password = "Use at least 8 characters.";
  else if (!/[a-z]/i.test(v.password) || !/\d/.test(v.password)) errors.password = "Include at least one letter and one number.";
  if (v.confirm !== v.password || !v.confirm) errors.confirm = "Passwords don't match.";
  if (!v.terms) errors.terms = "Please accept the Terms and Privacy Policy to continue.";
  const show_ = (f: F) => (touched[f] ? errors[f] : undefined);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true, confirm: true, terms: true });
    setServerError(null);
    if (Object.keys(errors).length) return;
    setState("submitting");
    try {
      const auth = await getAuth();
      const user = await auth.register({ displayName: v.name.trim(), email: v.email.trim(), password: v.password, acceptedTerms: v.terms });
      await beginSession(user, auth.mode);
      setState("success");
      setTimeout(() => router.push(nextRouteAfterAuth()), 900);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Couldn't create your account. Please try again.");
      setState("idle");
    }
  }

  if (state === "success") {
    return (
      <AuthShell title="You're in!" subtitle="Your account is ready.">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-800 ring-1 ring-emerald-200" role="status">
          <CheckCircle2 className="h-6 w-6" /> Account created. Next, let&apos;s create your avatar…
        </motion.div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" subtitle="Free to start. We only ask for what we need.">
      <form onSubmit={submit} noValidate className="space-y-4">
        {serverError && (
          <p className="rounded-2xl bg-rose-50 p-3 text-sm font-semibold text-rose-700 ring-1 ring-rose-200" role="alert">
            {serverError}
          </p>
        )}
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-ink">Display name</span>
          <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} onBlur={() => setTouched({ ...touched, name: true })} className={inputCls(!!show_("name"))} placeholder="How others will see you" autoComplete="nickname" aria-invalid={!!show_("name")} />
          <FieldError msg={show_("name")} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-ink">Email</span>
          <input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} onBlur={() => setTouched({ ...touched, email: true })} className={inputCls(!!show_("email"))} placeholder="you@example.com" autoComplete="email" aria-invalid={!!show_("email")} />
          <FieldError msg={show_("email")} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-ink">Password</span>
          <span className="relative block">
            <input type={show ? "text" : "password"} value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} onBlur={() => setTouched({ ...touched, password: true })} className={cn(inputCls(!!show_("password")), "pr-12")} placeholder="At least 8 characters" autoComplete="new-password" aria-invalid={!!show_("password")} aria-describedby="pw-strength" />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl text-muted hover:bg-surface hover:text-ink" aria-label={show ? "Hide password" : "Show password"}>
              {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </span>
          {v.password && (
            <span id="pw-strength" className="mt-2 block" aria-live="polite">
              <span className="flex gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className={cn("h-1.5 flex-1 rounded-full transition-colors", i < Math.max(1, strength.score) ? METER[strength.score] : "bg-surface-2")} />
                ))}
              </span>
              <span className="mt-1 flex justify-between text-xs font-semibold">
                <span className={strength.score >= 3 ? "text-emerald-700" : strength.score >= 2 ? "text-amber-700" : "text-rose-600"}>Strength: {strength.label}</span>
                {strength.hints[0] && <span className="text-muted">{strength.hints[0]}</span>}
              </span>
            </span>
          )}
          <FieldError msg={show_("password")} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-ink">Confirm password</span>
          <input type={show ? "text" : "password"} value={v.confirm} onChange={(e) => setV({ ...v, confirm: e.target.value })} onBlur={() => setTouched({ ...touched, confirm: true })} className={inputCls(!!show_("confirm"))} placeholder="Type it again" autoComplete="new-password" aria-invalid={!!show_("confirm")} />
          <FieldError msg={show_("confirm")} />
        </label>
        <label className="flex items-start gap-3 text-sm text-muted">
          <input type="checkbox" checked={v.terms} onChange={(e) => setV({ ...v, terms: e.target.checked })} className="mt-0.5 h-5 w-5 rounded accent-violet-600" aria-invalid={!!show_("terms")} />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="font-bold text-violet-700 hover:underline" target="_blank">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-bold text-violet-700 hover:underline" target="_blank">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        <FieldError msg={show_("terms")} />
        <Button type="submit" size="lg" className="w-full" disabled={state === "submitting"} icon={state === "submitting" ? <Loader2 className="h-5 w-5 animate-spin" /> : undefined}>
          {state === "submitting" ? "Creating your account…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-violet-700 hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
