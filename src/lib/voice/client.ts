"use client";

/** Browser side of the voice integration. Every call goes to the SkillSprint backend; Gnani keys never reach the browser. */

import { api, ApiError } from "@/lib/api";

export interface VoiceLanguage {
  id: string;
  label: string;
  native: string;
  stt: boolean;
  tts: boolean;
}
export interface VoiceOption {
  id: string;
  gender: "female" | "male" | null;
}
export interface VoicePrefs {
  enabled: boolean;
  language: string;
  voice: string;
  speed: number;
  autoplay: boolean;
}
export interface VoiceConfig {
  available: boolean;
  reason: string | null;
  provider: string;
  stt: { model: string; max_seconds: number; max_bytes: number; upload_format: string; sample_rate: number; streaming: boolean };
  tts: { model: string; max_chars: number; speeds: number[]; format: string };
  languages: VoiceLanguage[];
  voices: Record<string, VoiceOption[]>;
  preferences: VoicePrefs;
}

export const getVoiceConfig = () => api<VoiceConfig>("/api/voice/config");
export const saveVoicePrefs = (p: Partial<VoicePrefs>) => api<VoicePrefs>("/api/voice/preferences", { method: "PUT", body: p });
export const speechPlan = (text: string) => api<{ chunks: string[] }>("/api/voice/plan", { body: { text } }).then((r) => r.chunks);

/** Synthesised audio kept for this page session only, so replaying an answer doesn't pay for it twice. */
const audioUrls = new Map<string, string>();
const MAX_CACHED = 60;

export async function synthesize(text: string, opts: { language?: string; voice?: string; signal?: AbortSignal } = {}): Promise<string> {
  const key = `${opts.language}|${opts.voice}|${text}`;
  const hit = audioUrls.get(key);
  if (hit) return hit;
  let res: Response;
  try {
    res = await fetch("/api/voice/synthesize", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language: opts.language, voice: opts.voice }),
      signal: opts.signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "Can't reach the voice service.");
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new ApiError(res.status, typeof data?.detail === "string" ? data.detail : "Couldn't generate speech.");
  }
  const url = URL.createObjectURL(await res.blob());
  audioUrls.set(key, url);
  if (audioUrls.size > MAX_CACHED) {
    const [oldKey, oldUrl] = audioUrls.entries().next().value as [string, string];
    URL.revokeObjectURL(oldUrl);
    audioUrls.delete(oldKey);
  }
  return url;
}

/** Drops all cached speech (on logout or when leaving the mentor). */
export function clearSpeechCache() {
  for (const url of audioUrls.values()) URL.revokeObjectURL(url);
  audioUrls.clear();
}

export interface VoiceTurn<M> {
  question: string;
  heard: { transcript: string; detected_language: string | null; duration_ms: number | null } | null;
  message: M;
  speech: { enabled: boolean; language: string; voice: string; chunks: string[] };
}

export function transcribe(audio: Blob, language: string, signal?: AbortSignal) {
  const form = new FormData();
  form.append("audio", audio, "question.wav");
  form.append("language", language);
  return api<{ transcript: string; detected_language: string | null; duration_ms: number | null }>("/api/voice/transcribe", { form, signal });
}

/** Sends a recognised (and possibly corrected) question through the mentor's voice channel. */
export function voiceChat<M>(transcript: string, opts: { language: string; requestId: string; signal?: AbortSignal }) {
  const form = new FormData();
  form.append("transcript", transcript);
  form.append("language", opts.language);
  form.append("request_id", opts.requestId);
  return api<VoiceTurn<M>>("/api/mentor/voice-chat", { form, signal: opts.signal });
}
