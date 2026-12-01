"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";

const KEYWORDS = new Set(
  "select from where and or not in is null as join left right inner outer full on group by order having limit with distinct case when then else end asc desc over partition union all between like exists fetch first rows only top".split(" "),
);
const FUNCS = new Set("count sum avg min max rank dense_rank row_number lag lead date_trunc strftime extract coalesce round cast to_char".split(" "));

function highlight(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(--[^\n]*)|('(?:[^']|'')*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|([^\sA-Za-z0-9_']+)/g;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(code))) {
    const [t, comment, str, num, word] = m;
    const k = i++;
    if (comment) out.push(<span key={k} className="text-slate-500 italic">{t}</span>);
    else if (str) out.push(<span key={k} className="text-emerald-300">{t}</span>);
    else if (num) out.push(<span key={k} className="text-gold-300">{t}</span>);
    else if (word && KEYWORDS.has(word.toLowerCase())) out.push(<span key={k} className="font-semibold text-violet-300">{t}</span>);
    else if (word && FUNCS.has(word.toLowerCase())) out.push(<span key={k} className="text-sky-300">{t}</span>);
    else out.push(<span key={k}>{t}</span>);
  }
  return out;
}

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSubmit?: () => void;
  disabled?: boolean;
  minRows?: number;
  label?: string;
}

/**
 * Lightweight SQL editor: a transparent textarea over a syntax-highlighted <pre>.
 * Good enough for the prototype; swap for CodeMirror/Monaco when a real engine lands.
 */
export function SqlEditor({ value, onChange, onSubmit, disabled, minRows = 9, label = "SQL editor" }: Props) {
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const lines = Math.max(minRows, value.split("\n").length);

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      onSubmit?.();
      return;
    }
    if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      const el = e.currentTarget;
      const { selectionStart: a, selectionEnd: b } = el;
      const next = value.slice(0, a) + "  " + value.slice(b);
      onChange(next);
      requestAnimationFrame(() => el.setSelectionRange(a + 2, a + 2));
    }
  }

  const shared = "m-0 whitespace-pre p-4 font-mono text-[14px] leading-6";
  return (
    <div className="relative flex overflow-hidden rounded-2xl bg-night-950 ring-1 ring-white/10" style={{ height: lines * 24 + 34 }}>
      <div ref={gutterRef} className="select-none overflow-hidden border-r border-white/5 py-4 pl-3 pr-2 text-right font-mono text-[13px] leading-6 text-white/25" aria-hidden>
        {Array.from({ length: lines }, (_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>
      <div className="relative flex-1 overflow-hidden">
        <pre ref={preRef} className={`${shared} pointer-events-none absolute inset-0 overflow-hidden text-white/90`} aria-hidden>
          {highlight(value)}
          {"\n"}
        </pre>
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          onScroll={(e) => {
            if (preRef.current) {
              preRef.current.scrollTop = e.currentTarget.scrollTop;
              preRef.current.scrollLeft = e.currentTarget.scrollLeft;
            }
            if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop;
          }}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          disabled={disabled}
          aria-label={label}
          className={`${shared} absolute inset-0 h-full w-full resize-none overflow-auto bg-transparent text-transparent caret-gold-300 outline-none selection:bg-violet-500/40 disabled:cursor-not-allowed`}
        />
      </div>
    </div>
  );
}
