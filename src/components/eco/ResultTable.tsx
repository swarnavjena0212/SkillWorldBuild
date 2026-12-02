"use client";

import { AlertTriangle } from "lucide-react";
import type { QueryResult } from "@/lib/eco";

/** Scrollable query-result grid with row count, timing and query-quality notes. */
export function ResultTable({ result, max = 50 }: { result: QueryResult; max?: number }) {
  return (
    <div className="min-w-0">
      <div className="max-h-72 overflow-auto rounded-xl border border-line bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 bg-surface">
            <tr>
              {result.columns.map((c) => (
                <th key={c} className="whitespace-nowrap border-b border-line px-3 py-2 font-mono text-xs font-bold text-muted">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.slice(0, max).map((r, i) => (
              <tr key={i} className="odd:bg-white even:bg-surface/50">
                {r.map((v, j) => (
                  <td key={j} className="whitespace-nowrap border-b border-line/60 px-3 py-1.5 font-mono text-[13px] tabular-nums">
                    {v === null ? <span className="text-muted">NULL</span> : String(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1.5 text-xs text-muted">
        {result.row_count} row{result.row_count === 1 ? "" : "s"}
        {result.truncated ? " (first 500 shown)" : ""}
        {result.row_count > max ? ` · showing ${max}` : ""} · {result.elapsed_ms} ms
      </p>
      {result.warnings.map((w) => (
        <p key={w} className="mt-1 flex items-start gap-1.5 text-xs text-amber-700">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {w}
        </p>
      ))}
    </div>
  );
}
