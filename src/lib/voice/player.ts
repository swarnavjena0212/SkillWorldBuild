"use client";

import { useSyncExternalStore } from "react";
import { synthesize } from "./client";

/**
 * Plays a mentor answer as a queue of sentence chunks. Chunk N+1 is synthesised while chunk N plays,
 * so the learner hears the first sentence quickly. stop() interrupts immediately: the current audio
 * stops, in-flight synthesis is aborted and any chunks still queued are dropped.
 */

export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "error";

interface Snapshot {
  status: PlayerStatus;
  ownerId: string | null; // which message is being read
  chunk: number;
  total: number;
  error: string | null;
}

const IDLE: Snapshot = { status: "idle", ownerId: null, chunk: 0, total: 0, error: null };

class SpeechPlayer {
  private snap: Snapshot = IDLE;
  private listeners = new Set<() => void>();
  private audio: HTMLAudioElement | null = null;
  private abort: AbortController | null = null;
  private generation = 0;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = () => this.snap;

  private set(patch: Partial<Snapshot>) {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((fn) => fn());
  }

  /** Reads `chunks` aloud. Resolves when finished or interrupted (never rejects). */
  async play(ownerId: string, chunks: string[], opts: { language?: string; voice?: string } = {}): Promise<"done" | "stopped" | "error"> {
    this.stop();
    const gen = ++this.generation;
    if (!chunks.length) return "done";
    const abort = new AbortController();
    this.abort = abort;
    this.set({ status: "loading", ownerId, chunk: 0, total: chunks.length, error: null });
    const fetchChunk = (i: number) => synthesize(chunks[i], { ...opts, signal: abort.signal });
    let next: Promise<string> = fetchChunk(0);
    try {
      for (let i = 0; i < chunks.length; i++) {
        const url = await next;
        if (gen !== this.generation) return "stopped";
        if (i + 1 < chunks.length) {
          next = fetchChunk(i + 1);
          next.catch(() => undefined); // surfaced when awaited
        }
        this.set({ status: "playing", chunk: i + 1 });
        const ok = await this.playUrl(url, gen);
        if (!ok) return "stopped";
        if (i + 1 < chunks.length) this.set({ status: "loading" });
      }
      this.set(IDLE);
      return "done";
    } catch (e) {
      if (gen !== this.generation || (e as Error).name === "AbortError") return "stopped";
      this.set({ status: "error", error: e instanceof Error ? e.message : "Couldn't play the answer." });
      return "error";
    }
  }

  private playUrl(url: string, gen: number): Promise<boolean> {
    return new Promise((resolve) => {
      const a = new Audio(url);
      this.audio = a;
      a.onended = () => resolve(gen === this.generation);
      a.onerror = () => resolve(false);
      a.onpause = () => {
        if (gen !== this.generation) resolve(false);
      };
      a.play().catch(() => resolve(false));
    });
  }

  pause() {
    if (this.snap.status === "playing" && this.audio) {
      this.audio.pause();
      this.set({ status: "paused" });
    }
  }

  resume() {
    if (this.snap.status === "paused" && this.audio) {
      void this.audio.play();
      this.set({ status: "playing" });
    }
  }

  stop() {
    this.generation++;
    this.abort?.abort();
    this.abort = null;
    if (this.audio) {
      this.audio.pause();
      this.audio.src = "";
      this.audio = null;
    }
    if (this.snap.status !== "idle") this.set(IDLE);
  }
}

export const speechPlayer = new SpeechPlayer();

export function usePlayer() {
  return useSyncExternalStore(speechPlayer.subscribe, speechPlayer.getSnapshot, () => IDLE);
}
