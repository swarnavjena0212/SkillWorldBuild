import type { ResourceKey } from "@/types/game";
import { cn, fmt } from "@/lib/utils";

/** Hand-drawn resource glyphs, so currencies read as game items rather than generic icons. */
export function ResourceIcon({ kind, size = 18, className }: { kind: ResourceKey | "xp"; size?: number; className?: string }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", className: cn("shrink-0", className), "aria-hidden": true };
  switch (kind) {
    case "wood":
      return (
        <svg {...common}>
          <rect x="3" y="8" width="18" height="9" rx="4.5" fill="#b7793f" />
          <ellipse cx="18" cy="12.5" rx="3" ry="4.5" fill="#e3b47c" />
          <ellipse cx="18" cy="12.5" rx="1.4" ry="2.2" fill="none" stroke="#b7793f" strokeWidth="1" />
          <path d="M6 11h6M7 14h5" stroke="#8a5629" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case "stone":
      return (
        <svg {...common}>
          <path d="M4 15l3-7 7-3 6 5-1 8-8 2z" fill="#9aa5bb" />
          <path d="M4 15l3-7 7-3-3 8z" fill="#c4ccdb" />
          <path d="M11 13l9-3-1 8-8 2z" fill="#7d879c" />
        </svg>
      );
    case "gold":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" fill="#f4ac1b" />
          <circle cx="12" cy="12" r="6.5" fill="#fcc93f" />
          <path d="M12 8.5v7M10 10h3.2a1.5 1.5 0 010 3H10.5" stroke="#c9850a" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "gems":
      return (
        <svg {...common}>
          <path d="M6 9l3-4h6l3 4-6 11z" fill="#a855f7" />
          <path d="M6 9h12l-6 11z" fill="#7e22ce" />
          <path d="M9 5l3 4 3-4" stroke="#e9d5ff" strokeWidth="1" fill="none" />
        </svg>
      );
    case "xp":
      return (
        <svg {...common}>
          <path d="M12 2l2.6 6.4L21 9.2l-5 4.4 1.5 6.9L12 17l-5.5 3.5L8 13.6 3 9.2l6.4-.8z" fill="#fcc93f" stroke="#c9850a" strokeWidth="1" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function ResourcePill({ kind, value, dark, className }: { kind: ResourceKey | "xp"; value: number; dark?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-bold tabular-nums",
        dark ? "bg-white/10 text-white" : "bg-white text-ink border border-line",
        className,
      )}
    >
      <ResourceIcon kind={kind} size={16} />
      {fmt(value)}
    </span>
  );
}
