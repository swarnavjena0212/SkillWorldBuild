import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden>
      <path d="M20 3l15 8.5v17L20 37 5 28.5v-17z" fill="#7c3aed" />
      <path d="M20 3l15 8.5L20 20 5 11.5z" fill="#a78bfa" />
      <path d="M20 20l15-8.5v17L20 37z" fill="#5b21b6" />
      <path d="M13 22.5l5-8 3 5 2-3 4 6.5" stroke="#fcc93f" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="27" cy="13.5" r="2.4" fill="#34d399" />
    </svg>
  );
}

export function Logo({ dark, href = "/", className }: { dark?: boolean; href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)} aria-label="SkillSprint home">
      <LogoMark />
      <span className={cn("font-display text-xl font-bold tracking-tight", dark ? "text-white" : "text-ink")}>
        Skill<span className="text-gold-400">Sprint</span>
      </span>
    </Link>
  );
}
