"use client";

import { useState } from "react";
import { Check, EyeOff, Shuffle } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { AvatarView } from "./AvatarView";
import {
  ACCESSORIES,
  AVATAR_STYLES,
  BACKGROUNDS,
  BROW_STYLES,
  EYE_COLORS,
  EYE_SHAPES,
  FACE_SHAPES,
  FACIAL_HAIR,
  HAIR_COLORS,
  HAIR_STYLES,
  MOUTH_STYLES,
  NOSE_STYLES,
  OUTFIT_COLORS,
  OUTFITS,
  randomAvatar,
  SKIN_TONES,
  withFeatures,
  type AvatarConfig,
} from "@/types/avatar";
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
            {value === c && <Check className={cn("h-4 w-4", isDark(c) ? "text-white" : "text-ink")} />}
          </button>
        ))}
      </div>
    </div>
  );
}

function isDark(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 110;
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

type Group = "face" | "hair" | "style";

/**
 * Avatar designer. When the learner started from a photo, `reference` shows that photo beside the
 * preview so they can match their own features by eye. It is an in-memory object URL that the page
 * revokes when done; it is never uploaded again, saved or analysed.
 */
export function AvatarCustomizer({ value, onChange, reference, onHideReference }: { value: AvatarConfig; onChange: (c: AvatarConfig) => void; reference?: string | null; onHideReference?: () => void }) {
  const [group, setGroup] = useState<Group>("face");
  const full = withFeatures(value);
  const set = <K extends keyof AvatarConfig>(k: K, v: AvatarConfig[K]) => onChange({ ...full, [k]: v, image: undefined });
  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <div className="flex flex-col items-center gap-4">
        <div className="flex items-end justify-center gap-3">
          {reference && (
            <figure className="flex flex-col items-center gap-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={reference} alt="Your photo, for reference" className="h-32 w-32 rounded-full object-cover shadow-soft ring-4 ring-white" />
              <figcaption className="text-[11px] font-semibold text-muted">Your photo</figcaption>
            </figure>
          )}
          <div className="rounded-full bg-white p-2 shadow-lift">
            <AvatarView config={value} size={reference ? 150 : 220} label="Avatar preview" />
          </div>
        </div>
        {reference && (
          <div className="w-full rounded-2xl bg-surface p-3 text-xs text-muted">
            Match the options to your photo: start with <b>skin tone</b>, <b>face shape</b> and <b>hair</b>, then eyes, brows and facial hair. The photo stays on this screen only and is discarded when you leave.
            {onHideReference && (
              <button onClick={onHideReference} className="mt-1.5 flex items-center gap-1 font-semibold text-violet-700 hover:underline">
                <EyeOff className="h-3.5 w-3.5" /> Hide and discard photo
              </button>
            )}
          </div>
        )}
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
      <div>
        <div className="mb-5 flex gap-1 rounded-2xl bg-surface p-1" role="tablist" aria-label="Avatar options">
          {(
            [
              ["face", "Face"],
              ["hair", "Hair"],
              ["style", "Clothes & extras"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={group === k} onClick={() => setGroup(k)} className={cn("flex-1 rounded-xl px-3 py-2 text-sm font-bold transition", group === k ? "bg-white text-violet-700 shadow-soft" : "text-muted hover:text-ink")}>
              {l}
            </button>
          ))}
        </div>
        <div className="space-y-5">
          {group === "face" && (
            <>
              <Swatches label="Skin tone" values={SKIN_TONES} value={full.skin} onChange={(v) => set("skin", v)} />
              <Chips label="Face shape" options={FACE_SHAPES} value={full.face} onChange={(v) => set("face", v)} />
              <Chips label="Eyes" options={EYE_SHAPES} value={full.eyes} onChange={(v) => set("eyes", v)} />
              <Swatches label="Eye colour" values={EYE_COLORS} value={full.eyeColor} onChange={(v) => set("eyeColor", v)} />
              <Chips label="Eyebrows" options={BROW_STYLES} value={full.brows} onChange={(v) => set("brows", v)} />
              <Chips label="Nose" options={NOSE_STYLES} value={full.nose} onChange={(v) => set("nose", v)} />
              <Chips label="Mouth" options={MOUTH_STYLES} value={full.mouth} onChange={(v) => set("mouth", v)} />
            </>
          )}
          {group === "hair" && (
            <>
              <Chips label="Hairstyle" options={HAIR_STYLES} value={full.hair} onChange={(v) => set("hair", v)} />
              <Swatches label="Hair colour" values={HAIR_COLORS} value={full.hairColor} onChange={(v) => set("hairColor", v)} />
              <Chips label="Facial hair" options={FACIAL_HAIR} value={full.facialHair} onChange={(v) => set("facialHair", v)} />
            </>
          )}
          {group === "style" && (
            <>
              <Chips label="Outfit" options={OUTFITS} value={full.outfit} onChange={(v) => set("outfit", v)} />
              <Swatches label="Outfit colour" values={OUTFIT_COLORS} value={full.outfitColor} onChange={(v) => set("outfitColor", v)} />
              <Swatches label="Background colour" values={BACKGROUNDS} value={full.background} onChange={(v) => set("background", v)} />
              <Chips label="Accessories" options={ACCESSORIES} value={full.accessory} onChange={(v) => set("accessory", v)} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
