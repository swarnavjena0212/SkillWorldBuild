import type { CalamityType } from "@/types/game";
import { seeded } from "@/lib/utils";

/** Pure-CSS weather particles layered over the world. Positions are seeded so SSR and client match. */
export function Weather({ type, intensity }: { type: CalamityType; intensity: number }) {
  const rand = seeded(type.length * 97 + intensity);
  const count = 18 + intensity * 14;
  const parts = Array.from({ length: count }, () => ({ left: rand() * 110, delay: rand() * 2.5, dur: 0.6 + rand() * 0.6, size: rand() }));

  if (type === "storm") {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute inset-0 bg-slate-800/30" />
        <div className="absolute inset-0 bg-white animate-flash" />
        {parts.map((p, i) => (
          <span
            key={i}
            className="absolute top-0 block w-px bg-sky-100/70"
            style={{ left: `${p.left}%`, height: 18 + p.size * 22, animation: `rain ${p.dur}s linear ${p.delay}s infinite` }}
          />
        ))}
      </div>
    );
  }
  if (type === "blizzard") {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute inset-0 bg-sky-100/35" />
        {parts.map((p, i) => (
          <span
            key={i}
            className="absolute top-0 block rounded-full bg-white"
            style={{ left: `${p.left}%`, width: 3 + p.size * 5, height: 3 + p.size * 5, opacity: 0.9, animation: `snow ${p.dur * 6}s linear ${p.delay}s infinite` }}
          />
        ))}
      </div>
    );
  }
  if (type === "meteor") {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute inset-0 bg-indigo-950/35" />
        {parts.slice(0, 6 + intensity * 3).map((p, i) => (
          <span
            key={i}
            className="absolute block h-[3px] w-24 rounded-full bg-gradient-to-l from-orange-200 via-orange-400 to-transparent shadow-[0_0_12px_rgba(251,146,60,0.9)]"
            style={{ left: `${30 + p.left * 0.7}%`, top: `${p.size * 30 - 10}%`, animation: `meteor ${1.4 + p.dur}s ease-in ${p.delay * 1.6}s infinite` }}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute inset-0 bg-amber-900/15" />
      {parts.slice(0, 8 + intensity * 2).map((p, i) => (
        <span
          key={i}
          className="absolute block rounded-full bg-stone-300/45 blur-[3px]"
          style={{ left: `${10 + p.left * 0.8}%`, bottom: `${8 + p.size * 30}%`, width: 8 + p.size * 12, height: 8 + p.size * 12, animation: `dust ${1.2 + p.dur}s ease-out ${p.delay}s infinite` }}
        />
      ))}
    </div>
  );
}
