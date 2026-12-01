"use client";

import { Loader2, Pause, Play, Square, Volume2 } from "lucide-react";
import { speechPlan } from "@/lib/voice/client";
import { speechPlayer, usePlayer } from "@/lib/voice/player";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

/** Speaker control shown beside each mentor answer in text chat. */
export function SpeakButton({ messageId, text, language, voice }: { messageId: string; text: string; language: string; voice: string }) {
  const toast = useUi((u) => u.toast);
  const p = usePlayer();
  const active = p.ownerId === messageId;
  const status = active ? p.status : "idle";

  async function start() {
    speechPlayer.stop();
    try {
      const chunks = await speechPlan(text);
      const result = await speechPlayer.play(messageId, chunks, { language, voice });
      if (result === "error") toast({ tone: "warning", title: "Couldn't read this answer aloud", body: speechPlayer.getSnapshot().error ?? "The text is still here to read." });
    } catch {
      toast({ tone: "warning", title: "Couldn't read this answer aloud", body: "The text is still here to read." });
    }
  }

  const main =
    status === "playing" ? { icon: <Pause className="h-3.5 w-3.5" />, label: "Pause", run: () => speechPlayer.pause() } :
    status === "paused" ? { icon: <Play className="h-3.5 w-3.5" />, label: "Resume", run: () => speechPlayer.resume() } :
    status === "loading" ? { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, label: "Preparing audio", run: () => speechPlayer.stop() } :
    { icon: <Volume2 className="h-3.5 w-3.5" />, label: "Listen to this answer", run: () => void start() };

  return (
    <span className="flex items-center gap-1">
      <button onClick={main.run} className={cn("flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted hover:bg-white", active && "bg-violet-100 text-violet-700")} aria-label={main.label} title={main.label}>
        {main.icon}
        {active && p.total > 1 && <span className="tabular-nums">{p.chunk}/{p.total}</span>}
      </button>
      {active && status !== "idle" && (
        <button onClick={() => speechPlayer.stop()} className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-white" aria-label="Stop reading" title="Stop">
          <Square className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
