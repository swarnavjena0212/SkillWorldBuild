"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Gamepad2, Loader2 } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Logo } from "@/components/shared/Logo";
import { IsoWorld } from "@/components/world/IsoWorld";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

type Mode = "signup" | "login";
type Field = "name" | "email" | "password";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validate(mode: Mode, v: Record<Field, string>) {
  const e: Partial<Record<Field, string>> = {};
  if (mode === "signup" && v.name.trim().length < 2) e.name = "Tell us what to call you (2+ characters).";
  if (!EMAIL.test(v.email.trim())) e.email = "Enter a valid email address.";
  if (mode === "signup") {
    if (v.password.length < 8) e.password = "Use at least 8 characters.";
    else if (!/\d/.test(v.password)) e.password = "Add at least one number.";
  } else if (!v.password) e.password = "Enter your password.";
  return e;
}

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const { signup, login, demoLogin } = useGameStore();
  const toast = useUi((s) => s.toast);
  const [values, setValues] = useState<Record<Field, string>>({ name: "", email: "", password: "" });
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState<"form" | "demo" | null>(null);
  const errors = validate(mode, values);

  const field = (f: Field) => ({
    value: values[f],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [f]: e.target.value })),
    onBlur: () => setTouched((t) => ({ ...t, [f]: true })),
    "aria-invalid": !!(touched[f] && errors[f]),
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true });
    if (Object.keys(errors).length) return;
    setBusy("form");
    await new Promise((r) => setTimeout(r, 600));
    if (mode === "signup") {
      signup(values.name.trim(), values.email.trim());
      router.push("/onboarding");
    } else {
      login(values.email.trim());
      toast({ tone: "success", title: "Welcome back!", body: "Your world missed you." });
      router.push(useGameStore.getState().onboarded ? "/dashboard" : "/onboarding");
    }
  }

  async function onDemo() {
    setBusy("demo");
    await new Promise((r) => setTimeout(r, 500));
    demoLogin();
    toast({ tone: "reward", title: "Demo world loaded", body: "You're playing as Alex, a Gold league SQL learner." });
    router.push("/dashboard");
  }

  const input = (f: Field) =>
    cn(
      "h-12 w-full rounded-2xl border bg-white px-4 text-[15px] font-medium outline-none transition placeholder:text-muted/60 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15",
      touched[f] && errors[f] ? "border-rose-400" : "border-line",
    );

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Logo />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-4xl font-bold">{mode === "signup" ? "Create your world" : "Welcome back"}</h1>
          <p className="mt-2 text-muted">{mode === "signup" ? "Free forever for daily challenges. Takes 30 seconds." : "Log in to continue your streak."}</p>

          <Button variant="gold" size="lg" className="mt-8 w-full" onClick={onDemo} disabled={!!busy} icon={busy === "demo" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Gamepad2 className="h-5 w-5" />}>
            Play the demo instantly
          </Button>
          <div className="my-6 flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-muted">
            <span className="h-px flex-1 bg-line" /> or with email <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={onSubmit} noValidate className="space-y-4">
            {mode === "signup" && (
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold">Name</span>
                <input {...field("name")} className={input("name")} placeholder="Alex Morgan" autoComplete="name" />
                {touched.name && errors.name && <span className="mt-1 block text-sm font-medium text-rose-500">{errors.name}</span>}
              </label>
            )}
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold">Email</span>
              <input {...field("email")} type="email" className={input("email")} placeholder="you@example.com" autoComplete="email" />
              {touched.email && errors.email && <span className="mt-1 block text-sm font-medium text-rose-500">{errors.email}</span>}
            </label>
            <label className="block">
              <span className="mb-1.5 flex items-center justify-between text-sm font-bold">
                Password
                {mode === "login" && (
                  <button type="button" className="text-violet-600 hover:underline" onClick={() => toast({ tone: "info", title: "Password reset is coming soon", body: "For now, use the demo login or sign up again." })}>
                    Forgot?
                  </button>
                )}
              </span>
              <span className="relative block">
                <input {...field("password")} type={showPw ? "text" : "password"} className={cn(input("password"), "pr-12")} placeholder={mode === "signup" ? "8+ characters, one number" : "Your password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
                <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl text-muted hover:bg-surface hover:text-ink" aria-label={showPw ? "Hide password" : "Show password"}>
                  {showPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </span>
              {touched.password && errors.password && <span className="mt-1 block text-sm font-medium text-rose-500">{errors.password}</span>}
            </label>
            <Button type="submit" size="lg" className="w-full" disabled={!!busy} icon={busy === "form" ? <Loader2 className="h-5 w-5 animate-spin" /> : undefined}>
              {mode === "signup" ? "Create account" : "Log in"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            {mode === "signup" ? "Already playing? " : "New to SkillSprint? "}
            <Link href={mode === "signup" ? "/login" : "/signup"} className="font-bold text-violet-600 hover:underline">
              {mode === "signup" ? "Log in" : "Create an account"}
            </Link>
          </p>
          <p className="mt-4 text-center text-sm text-muted">
            Want to compare players?{" "}
            <Link href="/demo" className="font-bold text-violet-600 hover:underline">
              See 3 demo players
            </Link>
          </p>
          <p className="mt-3 text-center text-xs text-muted/80">Prototype: accounts are stored only in this browser.</p>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-night-900 lg:block">
        <div className="bg-grid absolute inset-0 opacity-60" />
        <div className="absolute inset-x-10 top-16 bottom-40 overflow-hidden rounded-[32px] ring-1 ring-white/10">
          <IsoWorld buildings={{ foundation: 1, walls: 1, roof: 1, windows: 1, garden: 2, fence: 1, furniture: 1, workshop: 0 }} view="hero" className="h-full" />
        </div>
        <div className="absolute inset-x-10 bottom-12 text-white">
          <p className="font-display text-2xl font-semibold leading-snug">&ldquo;I learned joins to finish my front porch. Then I used them at work the next day.&rdquo;</p>
          <p className="mt-2 text-sm text-white/60">Hana S. · Gold league, SQL Intermediate</p>
        </div>
      </div>
    </div>
  );
}
