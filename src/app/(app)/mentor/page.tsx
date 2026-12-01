"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  Info,
  Keyboard,
  Lightbulb,
  Loader2,
  Mic,
  Settings2,
  Pause,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TrendingDown,
  TrendingUp,
  VolumeX,
  XCircle,
} from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { Chip, Panel, ProgressBar, SectionTitle } from "@/components/shared/ui";
import { Modal } from "@/components/shared/Modal";
import { PlayerAvatar } from "@/components/avatar/PlayerAvatar";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { api, ApiError, backendHealth, type Health } from "@/lib/api";
import { cn, timeAgo } from "@/lib/utils";
import { SpeakButton } from "@/components/mentor/SpeakButton";
import { VoiceChat } from "@/components/mentor/VoiceChat";
import { VoiceSettings } from "@/components/mentor/VoiceSettings";
import { clearSpeechCache, getVoiceConfig, type VoiceConfig, type VoicePrefs } from "@/lib/voice/client";
import { speechPlayer } from "@/lib/voice/player";

/* ---------------- API types ---------------- */

interface Source {
  ref: string;
  title: string;
  heading?: string;
  source: string;
  excerpt: string;
  content_type: string;
}
interface Rec {
  id: string;
  kind: string;
  title: string;
  reason: string;
  action_label: string;
  action_href: string;
  available: boolean;
}
interface Msg {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  question_type?: string;
  mode?: "llm" | "offline";
  notice?: string | null;
  sources?: Source[];
  recommendations?: Rec[];
  channel?: "text" | "voice";
  pending?: boolean;
}
interface Concept {
  concept: string;
  path_title: string;
  attempts: number;
  correct: number;
  fails: number;
  accuracy: number;
  common_mistakes: string[];
}
interface Progress {
  skills: { id: string; active: boolean }[];
  summary: { attempts: number; accuracy_pct: number; challenges_completed: number; unique_challenges: number; projects_completed: number; overall_progress_pct: number };
  paths: { id: string; title: string; done: number; total: number; pct: number }[];
  topics_completed: Concept[];
  strengths: Concept[];
  needs_improvement: Concept[];
  frequent_mistakes: { label: string; count: number }[];
  trend: { active_days_last7: number; last7_accuracy_pct: number; prev7_accuracy_pct: number; last7_attempts: number; prev7_attempts: number };
  recent_activity: { type: string; title: string; concept?: string; correct?: boolean; passed?: boolean; at: string }[];
  projects: { id: string; title: string; score: number; passed: boolean }[];
  observations: string[];
}

const SUGGESTED = [
  "Where is SQL used in the industry?",
  "What should I learn after SQL?",
  "Why am I struggling with this topic?",
  "What projects can I build with my skills?",
  "How can I demonstrate my skills in an interview?",
  "Give me a real-world business problem to solve.",
];

const KIND_LABEL: Record<string, string> = {
  revise: "Revise a concept",
  challenge: "Challenge to attempt",
  next_topic: "Next topic",
  project: "Project to build",
  skillproof: "Show your work",
  complementary_skill: "Complementary skill",
  habit: "Build the habit",
};

/** Renders the mentor's lightweight Markdown: paragraphs, bullets, **bold**, `code`, and [S#] citations. */
function RichText({ text, onCite }: { text: string; onCite?: (ref: string) => void }) {
  const inline = (s: string, key: string) =>
    s.split(/(\*\*[^*]+\*\*|`[^`]+`|\[S\d+\])/g).map((part, i) => {
      if (/^\*\*.+\*\*$/.test(part)) return <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong>;
      if (/^`.+`$/.test(part)) return <code key={`${key}-${i}`} className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.85em]">{part.slice(1, -1)}</code>;
      if (/^\[S\d+\]$/.test(part))
        return (
          <button key={`${key}-${i}`} onClick={() => onCite?.(part.slice(1, -1))} className="ml-1 inline-flex -translate-y-px items-center rounded-md bg-violet-100 px-1.5 py-px align-middle text-[11px] font-bold leading-4 text-violet-700 hover:bg-violet-200" aria-label={`Source ${part.slice(1, -1)}`}>
            {part.slice(1, -1)}
          </button>
        );
      return part;
    });
  // Group line by line: consecutive "- " lines form one list; any other line starts a new paragraph,
  // so a heading right after a list ("**From the knowledge base:**") never merges into the last bullet.
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) {
      blocks.push({ list: false, lines: [] });
      continue;
    }
    const isItem = /^[-•]\s+/.test(line);
    const last = blocks[blocks.length - 1];
    if (isItem && last?.list) last.lines.push(line.replace(/^[-•]\s+/, ""));
    else if (isItem) blocks.push({ list: true, lines: [line.replace(/^[-•]\s+/, "")] });
    else if (last && !last.list && last.lines.length && !/^\*\*.+\*\*:?$/.test(line) && !/^\*\*.+\*\*:?$/.test(last.lines[last.lines.length - 1])) last.lines.push(line);
    else blocks.push({ list: false, lines: [line] });
  }
  return (
    <div className="max-w-[68ch] space-y-3 text-[15px] leading-7 text-ink/90">
      {blocks
        .filter((b) => b.lines.length)
        .map((b, i) => {
          const heading = !b.list && b.lines.length === 1 ? b.lines[0].match(/^\*\*(.+?):?\*\*:?$/) : null;
          if (heading)
            return (
              <h4 key={i} className="pt-1 font-display text-base font-semibold text-ink first:pt-0">
                {heading[1]}
              </h4>
            );
          return b.list ? (
            <ul key={i} className="space-y-2.5">
              {b.lines.map((l, j) => (
                <li key={j} className="relative pl-5 before:absolute before:left-1 before:top-[0.7em] before:h-1.5 before:w-1.5 before:rounded-full before:bg-violet-400">
                  {inline(l, `${i}-${j}`)}
                </li>
              ))}
            </ul>
          ) : (
            <p key={i}>{inline(b.lines.join(" "), String(i))}</p>
          );
        })}
    </div>
  );
}

function RecCard({ rec, onFeedback }: { rec: Rec; onFeedback?: (id: string, rating: 1 | -1) => void }) {
  const [rated, setRated] = useState<1 | -1 | null>(null);
  return (
    <div className="flex flex-col rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <Chip tone={rec.kind === "revise" ? "amber" : rec.kind === "project" || rec.kind === "skillproof" ? "emerald" : "violet"}>{KIND_LABEL[rec.kind] ?? rec.kind}</Chip>
        {!rec.available && <Chip>Coming soon</Chip>}
      </div>
      <p className="mt-2 font-display text-lg font-semibold leading-snug">{rec.title}</p>
      <p className="mt-1 flex-1 text-sm text-muted">
        <span className="font-semibold text-ink">Why: </span>
        {rec.reason}
      </p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <ButtonLink href={rec.action_href} size="sm" variant={rec.available ? "primary" : "secondary"} icon={<ArrowRight className="h-4 w-4" />}>
          {rec.action_label}
        </ButtonLink>
        {onFeedback && (
          <span className="flex gap-1">
            {([1, -1] as const).map((r) => (
              <button
                key={r}
                onClick={() => {
                  setRated(r);
                  onFeedback(rec.id, r);
                }}
                className={cn("grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface", rated === r && "bg-violet-100 text-violet-700")}
                aria-label={r === 1 ? "Helpful" : "Not helpful"}
              >
                {r === 1 ? <ThumbsUp className="h-4 w-4" /> : <ThumbsDown className="h-4 w-4" />}
              </button>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}

/* ---------------- tabs ---------------- */

function AskTab({ health }: { health: Health }) {
  const toast = useUi((u) => u.toast);
  const [messages, setMessages] = useState<Msg[] | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [openSources, setOpenSources] = useState<Record<string, string | null>>({});
  const [rated, setRated] = useState<Record<string, 1 | -1>>({});
  // "/mentor#voice" (used by the demo portal) opens straight into voice mode. This tab only renders client-side.
  const [chatMode, setChatMode] = useState<"text" | "voice">(() => (typeof window !== "undefined" && window.location.hash === "#voice" ? "voice" : "text"));
  const [voiceCfg, setVoiceCfg] = useState<VoiceConfig | null>(null);
  const [prefs, setPrefs] = useState<VoicePrefs | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const voiceOn = !!voiceCfg?.available && !!prefs?.enabled;

  useEffect(() => {
    api<Msg[]>("/api/mentor/history")
      .then(setMessages)
      .catch(() => setMessages([]));
    getVoiceConfig()
      .then((c) => {
        setVoiceCfg(c);
        setPrefs(c.preferences);
      })
      .catch(() => setVoiceCfg(null));
    return () => speechPlayer.stop();
  }, []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function ask(text: string) {
    const q = text.trim();
    if (!q || sending) return;
    setInput("");
    setSending(true);
    const temp: Msg = { id: `tmp-${Date.now()}`, role: "user", content: q, created_at: new Date().toISOString() };
    setMessages((m) => [...(m ?? []), temp, { id: "pending", role: "assistant", content: "", created_at: "", pending: true }]);
    try {
      const reply = await api<Msg>("/api/mentor/chat", { body: { message: q, language: prefs?.enabled ? prefs.language : undefined } });
      setMessages((m) => [...(m ?? []).filter((x) => x.id !== "pending"), reply]);
    } catch (e) {
      setMessages((m) => (m ?? []).filter((x) => x.id !== "pending"));
      toast({ tone: "warning", title: "The mentor couldn't answer", body: e instanceof ApiError ? e.message : "Please try again." });
    } finally {
      setSending(false);
    }
  }

  async function rate(messageId: string, rating: 1 | -1) {
    setRated((r) => ({ ...r, [messageId]: rating }));
    await api("/api/mentor/feedback", { body: { message_id: messageId, rating } }).catch(() => undefined);
  }

  function addVoiceTurn(question: string, answer: Msg) {
    const temp: Msg = { id: `v-${answer.id}`, role: "user", content: question, created_at: new Date().toISOString(), channel: "voice" };
    setMessages((m) => [...(m ?? []), temp, answer]);
  }

  function switchToText(draft?: string) {
    setChatMode("text");
    if (draft) setInput(draft);
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(input);
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
      <Panel className="flex min-h-[560px] flex-col p-0 sm:p-0">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <div className="flex gap-1 rounded-xl bg-surface p-1" role="tablist" aria-label="Chat mode">
            {(
              [
                ["text", "Text Chat", Keyboard],
                ["voice", "Voice Chat", Mic],
              ] as const
            ).map(([k, l, Icon]) => (
              <button key={k} role="tab" aria-selected={chatMode === k} onClick={() => (k === "text" ? switchToText() : setChatMode("voice"))} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold transition", chatMode === k ? "bg-white text-violet-700 shadow-soft" : "text-muted hover:text-ink")}>
                <Icon className="h-4 w-4" /> {l}
              </button>
            ))}
          </div>
          <span className="flex-1" />
          {voiceCfg && prefs && (
            <button onClick={() => setSettingsOpen(true)} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-muted hover:bg-surface hover:text-ink" aria-label="Voice settings">
              <Settings2 className="h-4 w-4" />
              <span className="hidden sm:inline">{voiceCfg.available ? `${voiceCfg.languages.find((l) => l.id === prefs.language)?.label} · ${prefs.voice}` : "Voice not set up"}</span>
            </button>
          )}
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6" aria-live="polite">
          {messages === null && (
            <p className="flex items-center gap-2 text-muted">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading your conversation…
            </p>
          )}
          {messages?.length === 0 && (
            <div className="mx-auto max-w-lg py-10 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-violet-100 text-violet-700">
                <Sparkles className="h-7 w-7" />
              </span>
              <h3 className="mt-4 text-2xl font-semibold">Ask your mentor anything</h3>
              <p className="mt-2 text-muted">I know which paths you&apos;ve finished, where you make mistakes and what you&apos;re aiming for. Ask how your skills are used at work, what to learn next or why something isn&apos;t clicking.</p>
            </div>
          )}
          {messages?.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="flex justify-end gap-3">
                <p className="max-w-[80%] rounded-2xl rounded-tr-md bg-night-900 px-4 py-3 text-white">
                  {m.channel === "voice" && <Mic className="mr-1.5 inline h-3.5 w-3.5 opacity-70" aria-label="Asked by voice" />}
                  {m.content}
                </p>
                <PlayerAvatar size={32} />
              </div>
            ) : (
              <div key={m.id} className="flex gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-600 text-white">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0 max-w-[88%] flex-1">
                  {m.pending ? (
                    <p className="flex items-center gap-2 rounded-2xl rounded-tl-md bg-surface px-4 py-3 text-muted">
                      <Loader2 className="h-4 w-4 animate-spin" /> Looking at your progress and the knowledge base…
                    </p>
                  ) : (
                    <div className="rounded-2xl rounded-tl-md bg-surface px-4 py-3 text-ink">
                      <div className="mb-2 flex flex-wrap items-center gap-1.5">
                        {m.question_type && <Chip tone="violet">{m.question_type} question</Chip>}
                        {m.mode === "offline" ? <Chip tone="amber">Offline mode: not AI-generated</Chip> : m.mode === "llm" ? <Chip tone="emerald">AI answer</Chip> : null}
                      </div>
                      <RichText text={m.content} onCite={(ref) => setOpenSources((s) => ({ ...s, [m.id]: s[m.id] === ref ? null : ref }))} />
                      {m.notice && m.mode === "offline" && <p className="mt-3 text-xs text-muted">{m.notice}</p>}
                      {!!m.sources?.length && (
                        <div className="mt-3 border-t border-line pt-3">
                          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
                            <BookOpen className="h-3.5 w-3.5" /> Sources: facts cited with [S#] come from these
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {m.sources.map((s) => (
                              <button
                                key={s.ref}
                                onClick={() => setOpenSources((o) => ({ ...o, [m.id]: o[m.id] === s.ref ? null : s.ref }))}
                                className={cn("rounded-lg px-2 py-1 text-xs font-semibold ring-1", openSources[m.id] === s.ref ? "bg-violet-600 text-white ring-violet-600" : "bg-white text-ink ring-line hover:bg-violet-50")}
                              >
                                {s.ref} · {s.title}
                              </button>
                            ))}
                          </div>
                          <AnimatePresence>
                            {openSources[m.id] &&
                              (() => {
                                const s = m.sources!.find((x) => x.ref === openSources[m.id]);
                                return s ? (
                                  <motion.div key={s.ref} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                                    <p className="mt-2 rounded-xl bg-white p-3 text-sm text-muted ring-1 ring-line">
                                      <span className="block text-xs font-bold text-ink">
                                        {s.title}
                                        {s.heading ? ` › ${s.heading}` : ""} · {s.source}
                                      </span>
                                      {s.excerpt}…
                                    </p>
                                  </motion.div>
                                ) : null;
                              })()}
                          </AnimatePresence>
                          <p className="mt-2 text-xs text-muted">Sentences marked &ldquo;General suggestion&rdquo; are the mentor&apos;s own advice, not from a source.</p>
                        </div>
                      )}
                      <div className="mt-2 flex items-center justify-end gap-1">
                        {voiceOn && prefs ? (
                          <SpeakButton messageId={m.id} text={m.content} language={prefs.language} voice={prefs.voice} />
                        ) : voiceCfg ? (
                          <span className="flex h-7 cursor-help items-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted/70" title={voiceCfg.available ? "Voice is switched off in your voice settings." : (voiceCfg.reason ?? "Voice isn't available.")}>
                            <VolumeX className="h-3.5 w-3.5" /> {voiceCfg.available ? "Voice off" : "Voice not set up"}
                          </span>
                        ) : null}
                        <span className="flex-1" />
                        {([1, -1] as const).map((r) => (
                          <button key={r} onClick={() => rate(m.id, r)} className={cn("grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-white", rated[m.id] === r && "bg-violet-100 text-violet-700")} aria-label={r === 1 ? "Helpful answer" : "Not helpful"}>
                            {r === 1 ? <ThumbsUp className="h-3.5 w-3.5" /> : <ThumbsDown className="h-3.5 w-3.5" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {!!m.recommendations?.length && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {m.recommendations.slice(0, 2).map((r) => (
                        <RecCard key={r.id} rec={r} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ),
          )}
          <div ref={endRef} />
        </div>
        {chatMode === "voice" && voiceCfg && prefs && voiceOn ? (
          <VoiceChat<Msg> config={voiceCfg} prefs={prefs} onTurn={addVoiceTurn} onSwitchToText={switchToText} />
        ) : chatMode === "voice" ? (
          <div className="border-t border-line bg-amber-50/60 p-5 text-center">
            <p className="font-semibold">Voice chat isn&apos;t available right now</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">
              {!voiceCfg ? "Couldn't load voice settings from the server." : !voiceCfg.available ? voiceCfg.reason : "You've switched voice off in your voice settings."}
            </p>
            <div className="mt-3 flex justify-center gap-2">
              <Button size="sm" onClick={() => switchToText()} icon={<Keyboard className="h-4 w-4" />}>
                Use text chat
              </Button>
              {voiceCfg?.available && (
                <Button size="sm" variant="secondary" onClick={() => setSettingsOpen(true)}>
                  Voice settings
                </Button>
              )}
            </div>
          </div>
        ) : (
        <form onSubmit={submit} className="border-t border-line p-4">
          <div className="flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about careers, concepts, projects or your progress…"
              className="h-12 flex-1 rounded-2xl border border-line bg-white px-4 outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15"
              maxLength={2000}
              aria-label="Message your mentor"
              disabled={sending}
            />
            <Button type="submit" disabled={sending || !input.trim()} icon={sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}>
              Ask
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted">
            {health.llm.startsWith("claude") ? `Answers by ${health.llm}, grounded in your learning data and the SkillSprint knowledge base.` : "Offline mode: no AI model is configured, so answers are assembled from the knowledge base and your data, and labelled as such."}
          </p>
        </form>
        )}
        {voiceCfg && prefs && settingsOpen && <VoiceSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} config={voiceCfg} prefs={prefs} onSaved={setPrefs} />}
      </Panel>
      <aside className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-wider text-muted">Try asking</p>
        {SUGGESTED.map((q) => (
          <button key={q} onClick={() => ask(q)} disabled={sending} className="flex w-full items-center gap-2 rounded-2xl border border-line bg-white p-3 text-left text-sm font-semibold transition hover:border-violet-300 hover:bg-violet-50 disabled:opacity-50">
            <Lightbulb className="h-4 w-4 shrink-0 text-gold-500" /> {q}
          </button>
        ))}
      </aside>
    </div>
  );
}

function ProgressTab() {
  const [data, setData] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<Progress>("/api/mentor/progress").then(setData).catch((e) => setError(e instanceof Error ? e.message : "Couldn't load progress"));
  }, []);
  if (error) return <Panel className="text-rose-700">{error}</Panel>;
  if (!data)
    return (
      <Panel className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Analysing your learning…
      </Panel>
    );
  const t = data.trend;
  return (
    <div className="space-y-5">
      <Panel className="bg-gradient-to-br from-violet-50 to-white">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-600 text-white">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-violet-700">What your mentor sees</p>
            <ul className="mt-2 space-y-1.5">
              {data.observations.map((o) => (
                <li key={o} className="text-ink">
                  {o}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Overall SQL progress", `${data.summary.overall_progress_pct}%`],
          ["Challenges solved", data.summary.challenges_completed],
          ["Accuracy", `${data.summary.accuracy_pct}%`],
          ["Active days (7d)", `${t.active_days_last7} / 7`],
        ].map(([l, v]) => (
          <div key={String(l)} className="rounded-3xl border border-line bg-white p-4 shadow-soft">
            <p className="text-xs font-bold text-muted">{l}</p>
            <p className="mt-1 font-display text-2xl font-semibold">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <SectionTitle kicker="Skills" title="What you're learning" />
          <div className="mb-4 flex flex-wrap gap-2">
            {data.skills.map((s) => (
              <Chip key={s.id} tone={s.active ? "emerald" : "neutral"}>
                {s.id.toUpperCase().replace("-", " ")} {s.active ? "· active" : "· coming soon"}
              </Chip>
            ))}
          </div>
          <div className="space-y-2.5">
            {data.paths.map((p) => (
              <div key={p.id} className="flex items-center gap-3 text-sm">
                <span className="w-40 shrink-0 truncate font-semibold">{p.title}</span>
                <ProgressBar value={p.pct} height="h-2" color={p.pct === 1 ? "bg-emerald-500" : "bg-violet-600"} />
                <span className="w-10 text-right text-xs font-bold text-muted">
                  {p.done}/{p.total}
                </span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel>
          <SectionTitle kicker="Topics" title={`${data.topics_completed.length} topics completed`} />
          <div className="flex flex-wrap gap-1.5">
            {data.topics_completed.length ? (
              data.topics_completed.map((c) => (
                <Chip key={c.concept} tone="violet">
                  <CheckCircle2 className="h-3 w-3" /> {c.concept}
                </Chip>
              ))
            ) : (
              <p className="text-sm text-muted">Solve your first challenge and topics will appear here.</p>
            )}
          </div>
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-surface p-3 text-sm">
            {t.last7_accuracy_pct >= t.prev7_accuracy_pct ? <TrendingUp className="h-5 w-5 text-emerald-600" /> : <TrendingDown className="h-5 w-5 text-rose-500" />}
            <span>
              Accuracy this week <b>{t.last7_accuracy_pct}%</b> vs <b>{t.prev7_accuracy_pct}%</b> the week before ({t.last7_attempts} vs {t.prev7_attempts} attempts).
            </span>
          </div>
        </Panel>
        <Panel>
          <SectionTitle kicker="Strengths" title="What you do well" />
          {data.strengths.length ? (
            <ul className="space-y-2">
              {data.strengths.slice(0, 6).map((c) => (
                <li key={c.concept} className="flex items-center justify-between rounded-2xl bg-emerald-50 px-3 py-2 text-sm">
                  <span className="font-semibold">{c.concept}</span>
                  <span className="text-emerald-700">
                    {c.correct}/{c.attempts} correct
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Strengths appear once you&apos;ve answered a concept correctly a few times.</p>
          )}
        </Panel>
        <Panel>
          <SectionTitle kicker="Needs improvement" title="Where to focus" />
          {data.needs_improvement.length ? (
            <ul className="space-y-2">
              {data.needs_improvement.map((c) => (
                <li key={c.concept} className="rounded-2xl bg-amber-50 px-3 py-2 text-sm">
                  <span className="flex justify-between">
                    <span className="font-semibold">
                      {c.concept} <span className="font-normal text-muted">· {c.path_title}</span>
                    </span>
                    <span className="text-amber-800">{c.fails} misses</span>
                  </span>
                  {c.common_mistakes[0] && <span className="mt-0.5 block text-xs text-amber-900">Most often missed: {c.common_mistakes.join(", ")}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No repeated mistakes. Nice work.</p>
          )}
        </Panel>
      </div>

      <Panel>
        <SectionTitle kicker="Recent learning activity" title="Your last attempts" />
        {data.recent_activity.length ? (
          <ul className="space-y-1.5">
            {data.recent_activity.map((a, i) => (
              <li key={i} className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-surface">
                {a.correct || a.passed ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <XCircle className="h-4 w-4 text-rose-400" />}
                <span className="flex-1 truncate font-semibold">
                  {a.title}
                  {a.concept && <span className="font-normal text-muted"> · {a.concept}</span>}
                </span>
                <span className="text-xs text-muted">{timeAgo(new Date(a.at).getTime())}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No learning activity recorded yet.</p>
        )}
      </Panel>
    </div>
  );
}

function RecommendationsTab() {
  const [recs, setRecs] = useState<Rec[] | null>(null);
  useEffect(() => {
    api<Rec[]>("/api/mentor/recommendations").then(setRecs).catch(() => setRecs([]));
  }, []);
  const feedback = (id: string, rating: 1 | -1) => api("/api/mentor/feedback", { body: { recommendation_id: id, rating } }).catch(() => undefined);
  if (!recs)
    return (
      <Panel className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Building recommendations…
      </Panel>
    );
  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 text-sm text-muted">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        Every suggestion comes from your actual challenge results and projects. They&apos;re suggestions only: nothing here changes your XP, rank or rewards.
      </p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {recs.map((r) => (
          <RecCard key={r.id} rec={r} onFeedback={feedback} />
        ))}
      </div>
    </div>
  );
}

function PrivacyPanel({ onCleared }: { onCleared: () => void }) {
  const toast = useUi((u) => u.toast);
  const [ctx, setCtx] = useState<{ stored: { learning_events: Record<string, number>; chat_messages: number }; collected: string; not_collected: string; tracking_paused: boolean; context: unknown } | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const load = useCallback(() => api<NonNullable<typeof ctx>>("/api/mentor/context").then(setCtx).catch(() => undefined), []);
  useEffect(() => {
    void load();
  }, [load]);
  if (!ctx) return null;
  const events = Object.values(ctx.stored.learning_events).reduce((a, n) => a + n, 0);

  async function toggle() {
    await api("/api/mentor/tracking", { method: "PUT", body: { paused: !ctx!.tracking_paused } });
    toast({ tone: "info", title: ctx!.tracking_paused ? "Learning tracking resumed" : "Learning tracking paused", body: ctx!.tracking_paused ? undefined : "New activity won't be added to your mentor's context." });
    void load();
  }
  async function clear() {
    const res = await api<{ deleted: Record<string, number> }>("/api/mentor/context", { method: "DELETE" });
    setConfirm(false);
    toast({ tone: "success", title: "Learning context cleared", body: `${res.deleted.learning_events} events and ${res.deleted.chat_messages} messages deleted.` });
    void load();
    onCleared();
  }

  return (
    <Panel>
      <SectionTitle kicker="Privacy" title="What your mentor knows" />
      <p className="text-sm text-muted">{ctx.collected}</p>
      <p className="mt-2 text-sm text-muted">{ctx.not_collected}</p>
      <p className="mt-3 text-sm">
        Stored: <b>{events}</b> learning events, <b>{ctx.stored.chat_messages}</b> mentor messages.{" "}
        {ctx.tracking_paused && <Chip tone="amber">Tracking paused</Chip>}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => setShowJson((s) => !s)} icon={<Eye className="h-4 w-4" />}>
          {showJson ? "Hide" : "Inspect"} my context
        </Button>
        <Button variant="secondary" size="sm" onClick={toggle} icon={ctx.tracking_paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}>
          {ctx.tracking_paused ? "Resume tracking" : "Pause tracking"}
        </Button>
        <Button variant="danger" size="sm" onClick={() => setConfirm(true)} icon={<Trash2 className="h-4 w-4" />}>
          Clear context
        </Button>
      </div>
      {showJson && <pre className="mt-4 max-h-80 overflow-auto rounded-2xl bg-night-950 p-4 font-mono text-xs text-white/85">{JSON.stringify(ctx.context, null, 2)}</pre>}
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Clear your learning context?">
        <p className="text-muted">This permanently deletes your recorded learning events, mentor conversations and feedback from the server. Your account, avatar, world and XP are not affected. This can&apos;t be undone.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={clear}>
            Delete permanently
          </Button>
        </div>
      </Modal>
    </Panel>
  );
}

type Tab = "ask" | "progress" | "recs";

export default function MentorPage() {
  const mode = useGameStore((s) => s.auth.mode);
  const [health, setHealth] = useState<Health | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>("ask");
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    backendHealth(true).then(setHealth);
    return () => clearSpeechCache(); // synthesised audio never outlives the mentor page
  }, []);

  if (health === undefined)
    return (
      <p className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Connecting to your mentor…
      </p>
    );

  if (!health || mode !== "server") {
    return (
      <Panel className="mx-auto max-w-2xl text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-100 text-amber-700">
          <Info className="h-7 w-7" />
        </span>
        <h2 className="mt-4 text-2xl font-semibold">{!health ? "The mentor service isn't running" : "Sign in with the server to use your mentor"}</h2>
        <p className="mt-2 text-muted">
          {!health
            ? "Your AI Career Mentor runs on the SkillSprint backend, which keeps your learning data private and your API keys off this device. Start it with:"
            : "You signed in while the server was offline, so your learning history isn't on the server yet. Log out and log back in (or pick a demo player) now that it's running."}
        </p>
        {!health && <pre className="mx-auto mt-4 w-fit rounded-xl bg-night-950 px-4 py-3 text-left font-mono text-sm text-white/90">cd backend{"\n"}.venv\Scripts\python -m uvicorn app.main:app --port 8000</pre>}
        <Link href="/dashboard" className="mt-5 inline-block text-sm font-bold text-violet-700 hover:underline">
          Back to dashboard
        </Link>
      </Panel>
    );
  }

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-4 rounded-[28px] bg-night-900 p-6 text-white shadow-lift sm:flex-row sm:items-center sm:p-7">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-500/25 text-violet-200">
          <Sparkles className="h-7 w-7" />
        </span>
        <div className="flex-1">
          <h2 className="text-3xl font-bold">My Mentor</h2>
          <p className="text-white/70">Guidance based on what you&apos;ve actually practised, where you get stuck, and how your skills are used in real companies.</p>
        </div>
        <span className="flex items-center gap-1.5 self-start rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/80 sm:self-center">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" /> {health.llm.startsWith("claude") ? "AI mentor active" : "Offline mode"}
        </span>
      </section>

      <div className="flex gap-1 rounded-2xl bg-white p-1 shadow-soft" role="tablist">
        {(
          [
            ["ask", "Ask Mentor"],
            ["progress", "My Progress"],
            ["recs", "Recommendations"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition", tab === k ? "bg-violet-600 text-white shadow-soft" : "text-muted hover:text-ink")}>
            {l}
          </button>
        ))}
      </div>

      <div key={`${tab}-${nonce}`}>
        {tab === "ask" && <AskTab health={health} />}
        {tab === "progress" && <ProgressTab />}
        {tab === "recs" && <RecommendationsTab />}
      </div>

      <PrivacyPanel onCleared={() => setNonce((n) => n + 1)} />
    </div>
  );
}
