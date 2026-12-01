"use client";

/**
 * Push-to-talk recorder that produces 16 kHz mono 16-bit WAV.
 *
 * Why not MediaRecorder? Browsers disagree on its codecs (Chrome/Firefox: WebM/Opus, Safari: MP4/AAC),
 * and Gnani Prisma's REST API documents WAV, MP3, OGG, FLAC, AAC and M4A but not WebM. Capturing raw
 * PCM with the Web Audio API and writing WAV ourselves works the same in every browser and matches
 * the sample rate Prisma converts to anyway.
 *
 * The microphone is only requested from start(), which must be called from a user click. Tracks
 * are stopped as soon as recording ends, and nothing is kept after the WAV blob is handed over.
 */

export type MicErrorKind = "denied" | "no-device" | "unsupported" | "busy" | "unknown";

export class MicError extends Error {
  constructor(
    public kind: MicErrorKind,
    message: string,
  ) {
    super(message);
  }
}

const TARGET_RATE = 16000;

export class WavRecorder {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private node: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private chunks: Float32Array[] = [];
  private length = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  startedAt = 0;

  constructor(
    private opts: { maxSeconds: number; onLevel?: (level: number) => void; onAutoStop?: () => void },
  ) {}

  get recording() {
    return !!this.stream;
  }

  async start(): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof AudioContext === "undefined") {
      throw new MicError("unsupported", "This browser can't record audio. Try a recent Chrome, Edge, Firefox or Safari.");
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      const name = (e as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError") throw new MicError("denied", "Microphone access was blocked. Allow it in your browser's site settings, or type your question instead.");
      if (name === "NotFoundError" || name === "OverconstrainedError") throw new MicError("no-device", "No microphone was found. Connect one, or type your question instead.");
      if (name === "NotReadableError" || name === "AbortError") throw new MicError("busy", "Your microphone is being used by another app. Close it and try again.");
      throw new MicError("unknown", "Couldn't start the microphone.");
    }
    this.ctx = new AudioContext();
    this.source = this.ctx.createMediaStreamSource(this.stream);
    // ScriptProcessorNode is deprecated but universally supported and fine for short push-to-talk clips.
    this.node = this.ctx.createScriptProcessor(4096, 1, 1);
    this.chunks = [];
    this.length = 0;
    this.node.onaudioprocess = (ev) => {
      const input = ev.inputBuffer.getChannelData(0);
      this.chunks.push(new Float32Array(input));
      this.length += input.length;
      if (this.opts.onLevel) {
        let sum = 0;
        for (let i = 0; i < input.length; i += 16) sum += input[i] * input[i];
        this.opts.onLevel(Math.min(1, Math.sqrt(sum / (input.length / 16)) * 4));
      }
    };
    this.source.connect(this.node);
    this.node.connect(this.ctx.destination);
    this.startedAt = performance.now();
    this.timer = setTimeout(() => this.opts.onAutoStop?.(), this.opts.maxSeconds * 1000);
  }

  /** Stops recording and returns the clip as WAV (null if nothing was captured). */
  async stop(): Promise<{ blob: Blob; seconds: number } | null> {
    const rate = this.ctx?.sampleRate ?? 48000;
    const samples = this.merge();
    await this.release();
    if (!samples.length) return null;
    const pcm = downsample(samples, rate, TARGET_RATE);
    return { blob: encodeWav(pcm, TARGET_RATE), seconds: pcm.length / TARGET_RATE };
  }

  /** Stops and throws the recording away. Safe to call at any time (navigation, logout, unmount). */
  async cancel(): Promise<void> {
    this.chunks = [];
    this.length = 0;
    await this.release();
  }

  private merge(): Float32Array {
    const out = new Float32Array(this.length);
    let offset = 0;
    for (const c of this.chunks) {
      out.set(c, offset);
      offset += c.length;
    }
    this.chunks = [];
    this.length = 0;
    return out;
  }

  private async release() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.node) this.node.onaudioprocess = null;
    this.source?.disconnect();
    this.node?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.source = null;
    this.node = null;
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx && ctx.state !== "closed") await ctx.close().catch(() => undefined);
  }
}

/** Averaging downsampler (acts as a crude low-pass filter, good enough for speech). */
function downsample(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return input;
  const ratio = from / to;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    out[i] = sum / Math.max(1, end - start);
  }
  return out;
}

function encodeWav(samples: Float32Array, rate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buffer);
  const str = (o: number, s: string) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}
