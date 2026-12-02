"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Flag, History, Loader2, Mic, MicOff, Send, Sparkles, Square, Volume2, XCircle } from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { Chip, Panel } from "@/components/shared/ui";
import { PageHeader, ScoreBar, ServerGate } from "@/components/eco/ServerGate";
import { api, ApiError } from "@/lib/api";
import { announceRewards } from "@/lib/eco";
import { getVoiceConfig, speechPlan, transcribe, type VoiceConfig } from "@/lib/voice/client";
import { speechPlayer, usePlayer } from "@/lib/voice/player";
import { MicError, WavRecorder } from "@/lib/voice/recorder";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

interface Category {
  id: string;
  label: string;
  available: boolean;
}
interface Question {
  id: string;
  concept: string;
  level: number;
  kind: string;
  question: string;
  number: number;
  total: number;
  follow_up: boolean;
}
interface Evaluation {
  score: number;
  covered: string[];
  missing: string[];
  feedback: string;
  mode: "ai" | "rubric";
}
interface Report {
  overall: number;
  answered: number;
  scores: Record<string, number | null>;
  answered_well: string[];
  concepts_to_revise: string[];
  areas_of_improvement: string[];
  recommended_practice: { label: string; href: string; why: string }[];
  turns: { question: string; concept: string; answer: string; score: number; feedback: string }[];
  mode: string;
  summary: string;
  note: string;
}
interface Session {
  id: string;
  category: string;
  difficulty: string;
  duration_min: number;
  status: string;
  mode: "ai" | "rubric";
  started_at: string;
  total: number;
  transcript: { question: Question; answer: string; evaluation: Evaluation }[];
  current_question: Question | null;
  report?: Report | null;
}
interface Home {
  categories: Category[];
  history: { id: string; category: string; difficulty: string; overall: number; answered: number; at: string }[];
  active: string | null;
  ai: boolean;
}

const LEVEL = ["", "Easy", "Medium", "Hard"];
const SCORE_LABEL: Record<string, string> = { technical_knowledge: "Technical knowledge", problem_solving: "Problem-solving", communication_clarity: "Communication clarity", conceptual_understanding: "Conceptual understanding" };

function useCountdown(startedAt: string | undefined, minutes: number) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!startedAt) return;
    const end = new Date(startedAt).getTime() + minutes * 60_000;
    const tick = () => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [startedAt, minutes]);
  return left;
}

function ReportView({ r, onAgain }: { r: Report; onAgain: () => void }) {
  return (
    <div className="space-y-5">
      <Panel className="bg-gradient-to-br from-violet-50 to-white text-center">
        <p className="text-xs font-bold uppercase tracking-wider text-muted">Interview report</p>
        <p className="mt-2 font-display text-6xl font-bold">{r.overall}</p>
        <p className="text-muted">level-weighted score · {r.answered} questions</p>
        <Chip tone={r.mode === "ai" ? "violet" : "neutral"} className="mt-2">{r.mode === "ai" ? "Scored by AI interviewer" : "Rubric scoring (no AI model configured)"}</Chip>
        <p className="mx-auto mt-3 max-w-xl text-sm">{r.summary}</p>
        <p className="mt-1 text-xs text-muted">{r.note}</p>
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel className="space-y-3">
          {Object.entries(r.scores).map(([k, v]) => (
            <ScoreBar key={k} label={SCORE_LABEL[k] ?? k} value={v} />
          ))}
        </Panel>
        <Panel className="space-y-3">
          <div>
            <p className="font-display text-lg font-semibold text-emerald-700">Answered well</p>
            {r.answered_well.length ? r.answered_well.map((q) => <p key={q} className="mt-1 text-sm">✓ {q}</p>) : <p className="text-sm text-muted">None above 70 yet. That&apos;s what practice is for.</p>}
          </div>
          <div>
            <p className="font-display text-lg font-semibold text-amber-700">Concepts to revise</p>
            <p className="text-sm">{r.concepts_to_revise.join(", ") || "None below 60."}</p>
          </div>
          {r.areas_of_improvement.length > 0 && (
            <div>
              <p className="font-display text-lg font-semibold">Points to add next time</p>
              <ul className="mt-1 space-y-0.5 text-sm">
                {r.areas_of_improvement.map((a) => (
                  <li key={a}>• {a}</li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>
      {r.recommended_practice.length > 0 && (
        <Panel>
          <p className="font-display text-lg font-semibold">Recommended practice</p>
          <div className="mt-2 grid gap-2 md:grid-cols-2">
            {r.recommended_practice.map((p) => (
              <div key={p.label} className="flex items-center justify-between gap-3 rounded-xl bg-surface p-3">
                <span>
                  <span className="block text-sm font-semibold">{p.label}</span>
                  <span className="block text-xs text-muted">{p.why}</span>
                </span>
                <ButtonLink href={p.href} size="sm" variant="secondary">
                  Open
                </ButtonLink>
              </div>
            ))}
          </div>
        </Panel>
      )}
      <Panel>
        <p className="font-display text-lg font-semibold">Transcript</p>
        <div className="mt-2 space-y-3">
          {r.turns.map((t, i) => (
            <div key={i} className="rounded-xl border border-line p-3">
              <p className="text-sm font-semibold">
                Q{i + 1}. {t.question} <span className="text-xs font-normal text-muted">({t.concept})</span>
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-ink/80">{t.answer}</p>
              <p className="mt-1 text-xs">
                <b>{t.score}/100</b> · {t.feedback}
              </p>
            </div>
          ))}
        </div>
      </Panel>
      <Button onClick={onAgain}>Start another interview</Button>
    </div>
  );
}

function Interview({ session, voice, onReport }: { session: Session; voice: VoiceConfig | null; onReport: (r: Report) => void }) {
  const toast = useUi((u) => u.toast);
  const player = usePlayer();
  const [s, setS] = useState(session);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<Evaluation | null>(null);
  const [recording, setRecording] = useState<"off" | "on" | "transcribing">("off");
  const rec = useRef<WavRecorder | null>(null);
  const left = useCountdown(s.started_at, s.duration_min);
  const voiceOn = !!voice?.available && !!voice.preferences.enabled;
  const q = s.current_question;

  const speak = useCallback(
    async (text: string, id: string) => {
      if (!voiceOn || !voice) return;
      const chunks = await speechPlan(text).catch(() => [text]);
      void speechPlayer.play(`iq-${id}`, chunks, { language: voice.preferences.language, voice: voice.preferences.voice });
    },
    [voiceOn, voice],
  );
  useEffect(() => {
    // Mic and audio never outlive the interview screen.
    return () => {
      speechPlayer.stop();
      void rec.current?.cancel();
    };
  }, []);

  async function toggleMic() {
    // The live recorder ref (not state) decides, so the 30-second auto-stop callback stops correctly.
    if (rec.current) {
      const r = rec.current;
      rec.current = null;
      setRecording("transcribing");
      const clip = await r?.stop();
      if (!clip || clip.seconds < 0.4) {
        setRecording("off");
        return;
      }
      try {
        const t = await transcribe(clip.blob, voice!.preferences.language);
        setAnswer((a) => (a ? `${a} ${t.transcript}` : t.transcript));
      } catch (e) {
        toast({ tone: "warning", title: "Couldn't transcribe", body: e instanceof ApiError ? `${e.message} You can type your answer.` : undefined });
      }
      setRecording("off");
      return;
    }
    speechPlayer.stop();
    const r = new WavRecorder({ maxSeconds: voice?.stt.max_seconds ?? 30, onAutoStop: () => void toggleMic() });
    try {
      await r.start(); // microphone permission is requested only here, after the click
      rec.current = r;
      setRecording("on");
    } catch (e) {
      toast({ tone: "warning", title: "Microphone unavailable", body: e instanceof MicError ? e.message : "Type your answer instead." });
    }
  }

  async function send() {
    if (!answer.trim() || busy) return;
    setBusy(true);
    speechPlayer.stop();
    try {
      const r = await api<{ evaluation: Evaluation; next_question: Question | null; done: boolean; report?: Report }>(`/api/interviews/${s.id}/answer`, { body: { answer } });
      setLast(r.evaluation);
      setS((cur) => ({ ...cur, transcript: [...cur.transcript, { question: q!, answer, evaluation: r.evaluation }], current_question: r.next_question }));
      setAnswer("");
      if (r.done && r.report) {
        announceRewards();
        onReport(r.report);
      } else if (r.next_question) void speak(r.next_question.question, r.next_question.id);
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't send your answer", body: e instanceof ApiError ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }
  async function end() {
    speechPlayer.stop();
    const r = await api<{ report: Report }>(`/api/interviews/${s.id}/end`, { method: "POST" });
    announceRewards();
    onReport(r.report);
  }

  const answered = s.transcript.length;
  const speaking = q && player.ownerId === `iq-${q.id}` && player.status !== "idle";
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        <Panel className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone="violet">{s.category === "sql" ? "SQL" : "Data Analyst"} interview</Chip>
            <Chip>{s.difficulty}</Chip>
            <Chip tone={s.mode === "ai" ? "emerald" : "neutral"}>{s.mode === "ai" ? "AI interviewer" : "Rubric mode"}</Chip>
            <span className="ml-auto flex items-center gap-1 text-sm font-semibold tabular-nums text-muted">
              <Clock className="h-4 w-4" /> {left === null ? "" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
            </span>
          </div>
          <div className="flex gap-1" aria-label={`Question ${Math.min(answered + 1, s.total)} of ${s.total}`}>
            {Array.from({ length: s.total }, (_, i) => (
              <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < answered ? "bg-violet-600" : i === answered ? "bg-violet-300" : "bg-surface-2")} />
            ))}
          </div>
          {last && (
            <div className={cn("rounded-2xl p-3 text-sm", last.score >= 70 ? "bg-emerald-50 text-emerald-900" : last.score >= 45 ? "bg-amber-50 text-amber-900" : "bg-rose-50 text-rose-900")}>
              <p className="flex items-center gap-1.5 font-semibold">
                {last.score >= 70 ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />} Last answer: {last.score}/100
              </p>
              <p className="mt-0.5">{last.feedback}</p>
            </div>
          )}
          {q && (
            <div className="flex gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-600 text-white">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-surface p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-violet-700">
                  Question {q.number} of {q.total} · {q.concept} · {LEVEL[q.level]}
                  {q.follow_up && " · follow-up"}
                </p>
                <p className="mt-1 text-lg leading-relaxed">{q.question}</p>
                {voiceOn && (
                  <button onClick={() => (speaking ? speechPlayer.stop() : void speak(q.question, q.id))} className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-violet-700">
                    {speaking ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-4 w-4" />} {speaking ? "Stop audio" : "Listen"}
                  </button>
                )}
              </div>
            </div>
          )}
          <textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            rows={6}
            maxLength={4000}
            disabled={busy || !q}
            placeholder="Answer as you would in an interview: explain your reasoning and give an example."
            className="w-full rounded-2xl border border-line bg-white p-4 leading-relaxed outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15"
            aria-label="Your answer"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={send} disabled={busy || !answer.trim()} icon={busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}>
              Submit answer
            </Button>
            {voiceOn ? (
              <Button variant={recording === "on" ? "danger" : "secondary"} onClick={toggleMic} disabled={recording === "transcribing" || busy} icon={recording === "transcribing" ? <Loader2 className="h-4 w-4 animate-spin" /> : recording === "on" ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}>
                {recording === "on" ? "Stop and transcribe" : recording === "transcribing" ? "Transcribing…" : "Speak answer"}
              </Button>
            ) : (
              <span className="text-xs text-muted">{voice ? "Voice answers need Gnani configured on the server." : ""}</span>
            )}
            {recording === "on" && <span className="flex items-center gap-1.5 text-xs font-semibold text-rose-600"><span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" /> Recording</span>}
            <Button variant="ghost" className="ml-auto" onClick={end} icon={<Flag className="h-4 w-4" />}>
              End interview
            </Button>
          </div>
        </Panel>
      </div>
      <aside>
        <Panel>
          <p className="font-display text-lg font-semibold">So far</p>
          {s.transcript.length ? (
            <ul className="mt-2 space-y-2">
              {s.transcript.map((t, i) => (
                <li key={i} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">
                    Q{i + 1} · {t.question.concept}
                  </span>
                  <b className="tabular-nums">{t.evaluation.score}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">The interviewer adapts: weak answers lead to a follow-up on the same concept, strong ones to harder questions.</p>
          )}
        </Panel>
      </aside>
    </div>
  );
}

function ArenaInner() {
  const params = useSearchParams();
  const toast = useUi((u) => u.toast);
  const [home, setHome] = useState<Home | null>(null);
  const [voice, setVoice] = useState<VoiceConfig | null>(null);
  const [category, setCategory] = useState(params.get("category") ?? "sql");
  const [difficulty, setDifficulty] = useState("Medium");
  const [duration, setDuration] = useState(15);
  const [session, setSession] = useState<Session | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<Home>("/api/interviews").then(async (h) => {
      setHome(h);
      if (h.active) {
        const s = await api<Session>(`/api/interviews/${h.active}`);
        if (s.status === "active") setSession(s);
      }
    });
  }, []);
  useEffect(() => {
    load();
    getVoiceConfig().then(setVoice).catch(() => setVoice(null));
  }, [load]);

  async function start() {
    setBusy(true);
    try {
      const s = await api<Session>("/api/interviews", { body: { category, difficulty, duration } });
      setReport(null);
      setSession(s);
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't start the interview", body: e instanceof ApiError ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }
  const header = <PageHeader icon={<Mic className="h-7 w-7" />} title="Interview Arena" body="Practise technical interviews with an adaptive interviewer. Answer by typing or by voice, then get a detailed, constructive report." />;
  if (report)
    return (
      <div className="space-y-5">
        {header}
        <ReportView
          r={report}
          onAgain={() => {
            setReport(null);
            setSession(null);
            load();
          }}
        />
      </div>
    );
  if (session)
    return (
      <div className="space-y-5">
        {header}
        <Interview session={session} voice={voice} onReport={setReport} />
      </div>
    );
  return (
    <div className="space-y-5">
      {header}
      {!home ? (
        <p className="flex items-center gap-2 text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </p>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <Panel className="space-y-5">
            <div>
              <p className="mb-2 text-sm font-semibold">Interview category</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {home.categories.map((c) => (
                  <button key={c.id} disabled={!c.available} onClick={() => setCategory(c.id)} aria-pressed={category === c.id} className={cn("rounded-2xl border p-3 text-left text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50", category === c.id ? "border-violet-500 bg-violet-50" : "border-line bg-white hover:border-violet-300")}>
                    {c.label}
                    {!c.available && <span className="block text-xs font-normal text-muted">Coming soon</span>}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-sm font-semibold">Difficulty</p>
                <div className="flex gap-1.5">
                  {["Easy", "Medium", "Hard"].map((d) => (
                    <button key={d} onClick={() => setDifficulty(d)} aria-pressed={difficulty === d} className={cn("flex-1 rounded-xl py-2 text-sm font-semibold ring-1", difficulty === d ? "bg-violet-600 text-white ring-violet-600" : "bg-white ring-line")}>
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold">Duration</p>
                <div className="flex gap-1.5">
                  {[10, 15, 20, 30].map((m) => (
                    <button key={m} onClick={() => setDuration(m)} aria-pressed={duration === m} className={cn("flex-1 rounded-xl py-2 text-sm font-semibold ring-1", duration === m ? "bg-violet-600 text-white ring-violet-600" : "bg-white ring-line")}>
                      {m} min
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <p className="text-sm text-muted">
              {home.ai ? "Your interviewer is Claude: it scores each answer and writes follow-up questions." : "No AI model is configured, so answers are scored with a transparent key-point rubric and follow-ups come from the question bank."}{" "}
              {voice?.available && voice.preferences.enabled ? "Voice is on: questions can be read aloud and you can speak your answers." : "Voice answers are off on this server; you'll type your answers."}
            </p>
            <Button size="lg" onClick={start} disabled={busy} icon={busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}>
              Start interview
            </Button>
          </Panel>
          <Panel>
            <p className="flex items-center gap-2 font-display text-lg font-semibold">
              <History className="h-5 w-5 text-violet-600" /> Interview history
            </p>
            {home.history.length ? (
              <ul className="mt-2 space-y-2">
                {home.history.map((h) => (
                  <li key={h.id}>
                    <button
                      className="flex w-full items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2 text-left text-sm hover:bg-violet-50"
                      onClick={async () => {
                        const s = await api<Session>(`/api/interviews/${h.id}`);
                        if (s.report) setReport(s.report);
                      }}
                    >
                      <span>
                        {h.category === "sql" ? "SQL" : "Data Analyst"} · {h.difficulty}
                        <span className="block text-xs text-muted">{new Date(h.at).toLocaleDateString()}</span>
                      </span>
                      <b className="font-display text-lg">{h.overall}</b>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">Your past interviews and reports will appear here.</p>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}

export default function InterviewsPage() {
  return (
    <ServerGate feature="Interview Arena">
      {() => (
        <Suspense fallback={null}>
          <ArenaInner />
        </Suspense>
      )}
    </ServerGate>
  );
}
