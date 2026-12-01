"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Keyboard, Loader2, Mic, MicOff, Square, Volume2, VolumeX } from "lucide-react";
import { ApiError } from "@/lib/api";
import { transcribe, voiceChat, type VoiceConfig, type VoicePrefs } from "@/lib/voice/client";
import { MicError, WavRecorder } from "@/lib/voice/recorder";
import { speechPlayer } from "@/lib/voice/player";
import { uid, cn } from "@/lib/utils";

export type VoiceState = "idle" | "listening" | "transcribing" | "thinking" | "speaking" | "error";

const LABEL: Record<VoiceState, string> = {
  idle: "Talk to your mentor",
  listening: "I'm listening…",
  transcribing: "Understanding your question…",
  thinking: "Let me think about that…",
  speaking: "Your mentor is responding…",
  error: "Something went wrong. Please try again.",
};

interface Props<M> {
  config: VoiceConfig;
  prefs: VoicePrefs;
  /** Adds the spoken question and the mentor's answer to the shared conversation. */
  onTurn: (question: string, answer: M) => void;
  onSwitchToText: (draft?: string) => void;
}

/** Push-to-talk voice conversation. Recording only starts when the learner presses the microphone. */
export function VoiceChat<M extends { id: string; content: string }>({ config, prefs, onTurn, onSwitchToText }: Props<M>) {
  const [state, setState] = useState<VoiceState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const [muted, setMuted] = useState(!prefs.autoplay);
  const [level, setLevel] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<WavRecorder | null>(null);
  const abort = useRef<AbortController | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTick = () => {
    if (tick.current) clearInterval(tick.current);
    tick.current = null;
  };

  /** Stops everything: microphone, in-flight requests and playback. Used on interrupt, leave and logout. */
  const haltAll = useCallback(async () => {
    stopTick();
    abort.current?.abort();
    abort.current = null;
    speechPlayer.stop();
    await recorder.current?.cancel();
    recorder.current = null;
    setLevel(0);
  }, []);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void haltAll().then(() => setState("idle"));
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
      void haltAll(); // leaving voice mode releases the microphone and stops audio
    };
  }, [haltAll]);

  function fail(message: string) {
    stopTick();
    setError(message);
    setState("error");
  }

  async function startListening() {
    await haltAll(); // interrupting the mentor mid-answer stops its audio first
    setError(null);
    setHeard(null);
    const rec = new WavRecorder({ maxSeconds: config.stt.max_seconds, onLevel: setLevel, onAutoStop: () => void finishListening() });
    recorder.current = rec;
    try {
      await rec.start();
    } catch (e) {
      recorder.current = null;
      fail(e instanceof MicError ? e.message : "Couldn't start the microphone.");
      return;
    }
    setSeconds(0);
    tick.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    setState("listening");
  }

  async function finishListening() {
    const rec = recorder.current;
    if (!rec) return;
    recorder.current = null;
    stopTick();
    setLevel(0);
    const clip = await rec.stop(); // microphone tracks are released here
    if (!clip || clip.seconds < 0.4) return fail("That was too short. Press the microphone, ask your question, then press it again.");
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      setState("transcribing");
      const t = await transcribe(clip.blob, prefs.language, ctrl.signal);
      if (!t.transcript.trim()) return fail("I couldn't make out a question. Try again a little closer to the microphone, or type it.");
      setHeard(t.transcript);
      setState("thinking");
      const turn = await voiceChat<M>(t.transcript, { language: prefs.language, requestId: uid(), signal: ctrl.signal });
      if (ctrl.signal.aborted) return;
      onTurn(turn.question, turn.message);
      abort.current = null;
      if (muted || !turn.speech.enabled || !turn.speech.chunks.length) return setState("idle");
      setState("speaking");
      const result = await speechPlayer.play(turn.message.id, turn.speech.chunks, { language: turn.speech.language, voice: turn.speech.voice });
      if (result === "error") fail(`${speechPlayer.getSnapshot().error ?? "Couldn't play the answer."} The answer is shown as text.`);
      // Finished or interrupted: go back to idle (never auto-start recording), unless already listening again.
      else setState((s) => (s === "speaking" ? "idle" : s));
    } catch (e) {
      if ((e as Error).name === "AbortError" || ctrl.signal.aborted) return;
      fail(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    }
  }

  function onMic() {
    if (state === "listening") void finishListening();
    else if (state === "transcribing" || state === "thinking") return;
    else void startListening();
  }

  async function onStop() {
    await haltAll();
    setState("idle");
  }

  const busy = state === "transcribing" || state === "thinking";
  const bars = [0.5, 0.8, 1, 0.7, 0.45];

  return (
    <div className="border-t border-line bg-gradient-to-b from-white to-violet-50/60 p-5">
      <div className="flex flex-col items-center text-center">
        <p className={cn("text-sm font-bold", state === "error" ? "text-rose-700" : "text-ink")} aria-live="assertive">
          {LABEL[state]}
        </p>
        {state === "error" && error && (
          <p className="mt-1 flex max-w-md items-start gap-1.5 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </p>
        )}
        {heard && state !== "listening" && <p className="mt-1 max-w-lg text-sm text-muted">You said: &ldquo;{heard}&rdquo;</p>}

        <div className="mt-4 flex items-center gap-4">
          <button
            onClick={() => setMuted((m) => !m)}
            className={cn("grid h-11 w-11 place-items-center rounded-full ring-1 ring-line", muted ? "bg-amber-50 text-amber-700" : "bg-white text-muted hover:text-ink")}
            aria-pressed={muted}
            aria-label={muted ? "Unmute mentor voice" : "Mute mentor voice"}
            title={muted ? "Mentor voice muted: answers appear as text" : "Mute mentor voice"}
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>

          <button
            onClick={onMic}
            disabled={busy}
            className={cn(
              "relative grid h-20 w-20 place-items-center rounded-full text-white shadow-lift transition focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-300 disabled:opacity-70",
              state === "listening" ? "bg-rose-500" : "bg-violet-600 hover:bg-violet-700",
            )}
            aria-label={state === "listening" ? "Stop recording and send" : state === "speaking" ? "Interrupt and ask again" : "Start recording your question"}
          >
            {state === "listening" && <span className="absolute inset-0 rounded-full bg-rose-400" style={{ transform: `scale(${1 + level * 0.35})`, opacity: 0.35, transition: "transform 80ms" }} aria-hidden />}
            {busy ? <Loader2 className="relative h-8 w-8 animate-spin" /> : state === "listening" ? <Square className="relative h-7 w-7" /> : <Mic className="relative h-8 w-8" />}
          </button>

          <button onClick={onStop} disabled={state === "idle" || state === "error"} className="grid h-11 w-11 place-items-center rounded-full bg-white text-muted ring-1 ring-line hover:text-ink disabled:opacity-40" aria-label="Stop" title="Stop">
            <MicOff className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 h-6">
          {state === "listening" && (
            <p className="flex items-center gap-2 text-xs font-semibold text-rose-600">
              <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" aria-hidden /> Recording · {seconds}s of {config.stt.max_seconds}s · press again to send
            </p>
          )}
          {state === "speaking" && (
            <span className="flex h-6 items-end gap-1" aria-hidden>
              {bars.map((h, i) => (
                <span key={i} className="w-1.5 animate-pulse rounded-full bg-violet-500" style={{ height: `${h * 100}%`, animationDelay: `${i * 120}ms` }} />
              ))}
            </span>
          )}
          {state === "idle" && <p className="text-xs text-muted">Press the microphone, ask your question, then press it again. Press it while I&apos;m speaking to interrupt.</p>}
        </div>

        <button onClick={() => onSwitchToText(state === "error" ? (heard ?? undefined) : undefined)} className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:underline">
          <Keyboard className="h-4 w-4" /> Switch to text chat
        </button>
      </div>
    </div>
  );
}
