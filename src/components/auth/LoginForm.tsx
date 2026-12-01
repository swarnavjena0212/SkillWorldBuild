"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Eye, EyeOff, Gamepad2, Loader2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { getAuth } from "@/lib/auth";
import { beginSession, nextRouteAfterAuth } from "@/lib/session";
import { AuthShell, FieldError, inputCls } from "./AuthShell";
import { cn } from "@/lib/utils";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [v, setV] = useState({ email: "", password: "", remember: false });
  const [touched, setTouched] = useState({ email: false, password: false });
  const [show, setShow] = useState(false);
  const [state, setState] = useState<"idle" | "submitting" | "success">("idle");
  const [serverError, setServerError] = useState<string | null>(null);

  const errors = {
    email: EMAIL.test(v.email.trim()) ? undefined : "Enter a valid email address.",
    password: v.password ? undefined : "Enter your password.",
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched({ email: true, password: true });
    setServerError(null);
    if (errors.email || errors.password) return;
    setState("submitting");
    try {
      const auth = await getAuth();
      const user = await auth.login({ email: v.email.trim(), password: v.password, remember: v.remember });
      await beginSession(user, auth.mode);
      setState("success");
      const next = params.get("next");
      setTimeout(() => router.push(next && next.startsWith("/") && !next.startsWith("//") && nextRouteAfterAuth() === "/dashboard" ? next : nextRouteAfterAuth()), 600);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Couldn't log you in. Please try again.");
      setState("idle");
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Log in to continue where you left off.">
      {state === "success" ? (
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-800 ring-1 ring-emerald-200" role="status">
          <CheckCircle2 className="h-6 w-6" /> Logged in. Taking you to your world…
        </motion.div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          {serverError && (
            <p className="rounded-2xl bg-rose-50 p-3 text-sm font-semibold text-rose-700 ring-1 ring-rose-200" role="alert">
              {serverError}
            </p>
          )}
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold text-ink">Email</span>
            <input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} onBlur={() => setTouched({ ...touched, email: true })} className={inputCls(touched.email && !!errors.email)} placeholder="you@example.com" autoComplete="email" />
            <FieldError msg={touched.email ? errors.email : undefined} />
          </label>
          <label className="block">
            <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
              Password
              <Link href="/forgot-password" className="font-bold text-violet-700 hover:underline">
                Forgot password?
              </Link>
            </span>
            <span className="relative block">
              <input type={show ? "text" : "password"} value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} onBlur={() => setTouched({ ...touched, password: true })} className={cn(inputCls(touched.password && !!errors.password), "pr-12")} placeholder="Your password" autoComplete="current-password" />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl text-muted hover:bg-surface hover:text-ink" aria-label={show ? "Hide password" : "Show password"}>
                {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </span>
            <FieldError msg={touched.password ? errors.password : undefined} />
          </label>
          <label className="flex items-center gap-3 text-sm font-semibold text-muted">
            <input type="checkbox" checked={v.remember} onChange={(e) => setV({ ...v, remember: e.target.checked })} className="h-5 w-5 rounded accent-violet-600" />
            Remember me on this device
          </label>
          <Button type="submit" size="lg" className="w-full" disabled={state === "submitting"} icon={state === "submitting" ? <Loader2 className="h-5 w-5 animate-spin" /> : undefined}>
            {state === "submitting" ? "Logging in…" : "Log in"}
          </Button>
        </form>
      )}
      <div className="my-6 flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-muted">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
      <ButtonLink href="/demo" variant="secondary" size="lg" className="w-full" icon={<Gamepad2 className="h-5 w-5" />}>
        Explore with a demo player
      </ButtonLink>
      <p className="mt-6 text-center text-sm text-muted">
        New to SkillSprint?{" "}
        <Link href="/signup" className="font-bold text-violet-700 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
