"use client";

import { Check, Shuffle } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { AvatarView } from "./AvatarView";
import { ACCESSORIES, AVATAR_STYLES, BACKGROUNDS, HAIR_COLORS, HAIR_STYLES, OUTFIT_COLORS, OUTFITS, randomAvatar, SKIN_TONES, type AvatarConfig } from "@/types/avatar";
import { cn } from "@/lib/utils";

function Swatches({ label, values, value, onChange }: { label: string; values: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">{label}</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {values.map((c) => (
          <button
            key={c}
            role="radio"
            aria-checked={value === c}
            aria-label={c}
            onClick={() => onChange(c)}
            className={cn("grid h-9 w-9 place-items-center rounded-full ring-2 ring-offset-2 transition", value === c ? "ring-violet-500" : "ring-transparent hover:ring-line")}
            style={{ background: c }}
          >
            {value === c && <Check className={cn("h-4 w-4", c === "#1e1b4b" || c === "#1f1a17" || c === "#0f172a" || c === "#7a4b32" ? "text-white" : "text-ink")} />}
          </button>
        ))}
      </div>
    </div>
  );
}

function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">{label}</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.id}
            role="radio"
            aria-checked={value === o.id}
            onClick={() => onChange(o.id)}
            className={cn("rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition", value === o.id ? "bg-violet-600 text-white ring-violet-600" : "bg-white text-ink ring-line hover:bg-surface")}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AvatarCustomizer({ value, onChange }: { value: AvatarConfig; onChange: (c: AvatarConfig) => void }) {
  const set = <K extends keyof AvatarConfig>(k: K, v: AvatarConfig[K]) => onChange({ ...value, [k]: v, image: undefined });
  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <div className="flex flex-col items-center gap-4">
        <div className="rounded-full bg-white p-2 shadow-lift">
          <AvatarView config={value} size={220} label="Avatar preview" />
        </div>
        {value.image && <p className="text-center text-xs text-muted">AI-generated illustration. Changing any option below switches to a designed avatar.</p>}
        <Button variant="secondary" size="sm" onClick={() => onChange({ ...randomAvatar(value.style), source: value.source === "photo-ai" ? "designed" : value.source })} icon={<Shuffle className="h-4 w-4" />}>
          Try another variation
        </Button>
        <div className="grid w-full grid-cols-4 gap-2">
          {AVATAR_STYLES.map((s) => (
            <button key={s.id} onClick={() => set("style", s.id)} className={cn("flex flex-col items-center gap-1 rounded-2xl p-2 ring-2 transition", value.style === s.id && !value.image ? "bg-violet-50 ring-violet-500" : "ring-transparent hover:bg-surface")} aria-pressed={value.style === s.id}>
              <AvatarView config={{ ...value, style: s.id, image: undefined }} size={52} />
              <span className="text-center text-[10px] font-bold leading-tight text-muted">{s.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-5">
        <Chips label="Hairstyle" options={HAIR_STYLES} value={value.hair} onChange={(v) => set("hair", v)} />
        <Swatches label="Hair colour" values={HAIR_COLORS} value={value.hairColor} onChange={(v) => set("hairColor", v)} />
        <Swatches label="Skin tone" values={SKIN_TONES} value={value.skin} onChange={(v) => set("skin", v)} />
        <Chips label="Outfit" options={OUTFITS} value={value.outfit} onChange={(v) => set("outfit", v)} />
        <Swatches label="Outfit colour" values={OUTFIT_COLORS} value={value.outfitColor} onChange={(v) => set("outfitColor", v)} />
        <Swatches label="Background colour" values={BACKGROUNDS} value={value.background} onChange={(v) => set("background", v)} />
        <Chips label="Accessories" options={ACCESSORIES} value={value.accessory} onChange={(v) => set("accessory", v)} />
      </div>
    </div>
  );
}
