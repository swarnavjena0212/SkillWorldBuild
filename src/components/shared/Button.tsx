import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "gold" | "emerald" | "secondary" | "ghost" | "dark" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-violet-600 text-white shadow-[0_4px_0_0_#4c1d95] hover:bg-violet-500 active:shadow-[0_1px_0_0_#4c1d95]",
  gold: "bg-gold-400 text-night-900 shadow-[0_4px_0_0_#b7790a] hover:bg-gold-300 active:shadow-[0_1px_0_0_#b7790a]",
  emerald: "bg-emerald-500 text-white shadow-[0_4px_0_0_#047857] hover:bg-emerald-400 active:shadow-[0_1px_0_0_#047857]",
  secondary: "bg-white text-ink border border-line shadow-[0_3px_0_0_#d4dbec] hover:bg-surface active:shadow-[0_1px_0_0_#d4dbec]",
  ghost: "text-muted hover:text-ink hover:bg-surface-2",
  dark: "bg-white/10 text-white border border-white/15 hover:bg-white/15 backdrop-blur",
  danger: "bg-rose-500 text-white shadow-[0_4px_0_0_#9f1239] hover:bg-rose-400 active:shadow-[0_1px_0_0_#9f1239]",
};

const SIZES: Record<Size, string> = {
  sm: "h-9 px-3.5 text-sm rounded-xl gap-1.5",
  md: "h-11 px-5 text-[15px] rounded-2xl gap-2",
  lg: "h-14 px-7 text-base rounded-2xl gap-2.5",
};

const base =
  "inline-flex select-none items-center justify-center font-semibold transition-all duration-150 active:translate-y-[3px] disabled:pointer-events-none disabled:opacity-45 whitespace-nowrap";

interface Common {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  className?: string;
}

export function Button({ variant = "primary", size = "md", icon, className, children, ...rest }: Common & ComponentProps<"button">) {
  return (
    <button className={cn(base, VARIANTS[variant], SIZES[size], className)} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export function ButtonLink({ variant = "primary", size = "md", icon, className, children, ...rest }: Common & ComponentProps<typeof Link>) {
  return (
    <Link className={cn(base, VARIANTS[variant], SIZES[size], className)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
