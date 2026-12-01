"use client";

import { useState } from "react";
import { Loader2, Play, Square } from "lucide-react";
import { Modal } from "@/components/shared/Modal";
import { Button } from "@/components/shared/Button";
import { saveVoicePrefs, type VoiceConfig, type VoicePrefs } from "@/lib/voice/client";
import { speechPlayer, usePlayer } from "@/lib/voice/player";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

const SAMPLE: Record<string, string> = {
  en: "Hi! I'm your SkillSprint mentor. Ask me how SQL is used at work, or what to learn next.",
  hi: "नमस्ते! मैं आपका SkillSprint मेंटर हूँ। SQL के बारे में कुछ भी पूछिए।",
  hinglish: "Hi! Main aapka SkillSprint mentor hoon. SQL ke baare mein kuch bhi poochiye.",
  bn: "নমস্কার! আমি আপনার SkillSprint মেন্টর।",
  ta: "வணக்கம்! நான் உங்கள் SkillSprint வழிகாட்டி.",
  te: "నమస్కారం! నేను మీ SkillSprint మెంటార్.",
  kn: "ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ SkillSprint ಮಾರ್ಗದರ್ಶಿ.",
  ml: "നമസ്കാരം! ഞാൻ നിങ്ങളുടെ SkillSprint മെന്റർ ആണ്.",
  mr: "नमस्कार! मी तुमचा SkillSprint मार्गदर्शक आहे.",
  gu: "નમસ્તે! હું તમારો SkillSprint મેન્ટર છું.",
  pa: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਤੁਹਾਡਾ SkillSprint ਮੈਂਟਰ ਹਾਂ।",
};

export function VoiceSettings({ open, onClose, config, prefs, onSaved }: { open: boolean; onClose: () => void; config: VoiceConfig; prefs: VoicePrefs; onSaved: (p: VoicePrefs) => void }) {
  const toast = useUi((u) => u.toast);
  const player = usePlayer();
  const [draft, setDraft] = useState<VoicePrefs>(prefs);
  const [saving, setSaving] = useState(false);
  const voices = config.voices[draft.language] ?? [];
  const voiceOk = voices.some((v) => v.id === draft.voice);

  function pickLanguage(id: string) {
    const opts = config.voices[id] ?? [];
    setDraft((d) => ({ ...d, language: id, voice: opts.some((v) => v.id === d.voice) ? d.voice : (opts[0]?.id ?? d.voice) }));
  }

  function preview(voice: string) {
    const owner = `preview-${voice}`;
    if (player.ownerId === owner) return speechPlayer.stop();
    void speechPlayer.play(owner, [SAMPLE[draft.language] ?? SAMPLE.en], { language: draft.language, voice }).then((r) => {
      if (r === "error") toast({ tone: "warning", title: "Preview unavailable", body: speechPlayer.getSnapshot().error ?? undefined });
    });
  }

  async function save() {
    setSaving(true);
    try {
      const saved = await saveVoicePrefs({ ...draft, voice: voiceOk ? draft.voice : undefined });
      onSaved(saved);
      toast({ tone: "success", title: "Voice settings saved" });
      onClose();
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't save voice settings", body: e instanceof Error ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        speechPlayer.stop();
        onClose();
      }}
      title="Mentor voice"
    >
      <div className="space-y-5">
        <label className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-3">
          <span>
            <span className="block font-semibold">Voice features</span>
            <span className="text-sm text-muted">Turn off to use text chat only. No microphone is used while off.</span>
          </span>
          <input type="checkbox" className="h-5 w-5 accent-violet-600" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} />
        </label>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Language you&apos;ll speak and hear</p>
          <div className="flex flex-wrap gap-1.5">
            {config.languages.map((l) => (
              <button key={l.id} onClick={() => pickLanguage(l.id)} className={cn("rounded-full px-3 py-1.5 text-sm font-semibold ring-1", draft.language === l.id ? "bg-violet-600 text-white ring-violet-600" : "bg-white ring-line hover:ring-violet-300")} aria-pressed={draft.language === l.id}>
                {l.label}
                {l.native !== l.label && <span className="ml-1 opacity-70">{l.native}</span>}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">Every language listed is supported for both speech recognition (Gnani Prisma) and speech (Gnani Timbre). The mentor keeps answering in this language until you change it.</p>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Mentor voice · {config.tts.model}</p>
          <div className="grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3">
            {voices.map((v) => {
              const previewing = player.ownerId === `preview-${v.id}`;
              return (
                <div key={v.id} className={cn("flex items-center gap-1 rounded-xl p-1 pl-3 ring-1", draft.voice === v.id ? "bg-violet-50 ring-2 ring-violet-500" : "bg-white ring-line")}>
                  <button onClick={() => setDraft({ ...draft, voice: v.id })} className="flex-1 text-left text-sm font-semibold" aria-pressed={draft.voice === v.id}>
                    {v.id}
                    {v.gender && <span className="block text-[11px] font-normal capitalize text-muted">{v.gender}</span>}
                  </button>
                  <button onClick={() => preview(v.id)} disabled={!config.available} className="grid h-8 w-8 place-items-center rounded-lg text-violet-700 hover:bg-violet-100 disabled:opacity-40" aria-label={`Preview ${v.id}`}>
                    {previewing && player.status === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : previewing ? <Square className="h-3.5 w-3.5" /> : <Play className="h-4 w-4" />}
                  </button>
                </div>
              );
            })}
          </div>
          {!config.available && <p className="mt-2 text-xs text-amber-700">Previews need the voice service, which isn&apos;t configured on this server.</p>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Speaking speed</p>
            <div className="flex gap-1.5">
              {config.tts.speeds.map((s) => (
                <button key={s} onClick={() => setDraft({ ...draft, speed: s })} className={cn("flex-1 rounded-xl py-2 text-sm font-semibold ring-1", Math.abs(draft.speed - s) < 0.01 ? "bg-violet-600 text-white ring-violet-600" : "bg-white ring-line")}>
                  {s < 1 ? "Slower" : s > 1 ? "Faster" : "Normal"}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-3">
            <span className="text-sm font-semibold">Read answers aloud in voice chat</span>
            <input type="checkbox" className="h-5 w-5 accent-violet-600" checked={draft.autoplay} onChange={(e) => setDraft({ ...draft, autoplay: e.target.checked })} />
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving} icon={saving ? <Loader2 className="h-4 w-4 animate-spin" /> : undefined}>
            Save
          </Button>
        </div>
      </div>
    </Modal>
  );
}
