import { Database, KeyRound, Link2 } from "lucide-react";
import { SQL_SCHEMA } from "@/modules/skills/sql/schema";
import { cn } from "@/lib/utils";

/** Table reference for SQL challenges. Sized and coloured for easy reading while coding. */
export function SchemaCard({ tables, dark }: { tables?: string[]; dark?: boolean }) {
  const list = tables ? SQL_SCHEMA.filter((t) => tables.includes(t.name)) : SQL_SCHEMA;
  return (
    <div className="space-y-3">
      {list.map((t) => (
        <div key={t.name} className={cn("rounded-2xl p-4", dark ? "bg-white/5 ring-1 ring-white/10" : "bg-white ring-1 ring-line")}>
          <p className={cn("flex items-center gap-2 font-mono text-base font-bold", dark ? "text-white" : "text-ink")}>
            <Database className={cn("h-4 w-4", dark ? "text-violet-300" : "text-violet-600")} />
            {t.name}
          </p>
          <p className={cn("mt-1 text-sm", dark ? "text-white/70" : "text-ink/70")}>{t.description}</p>
          <ul className="mt-3 divide-y divide-line/70 overflow-hidden rounded-xl ring-1 ring-line">
            {t.columns.map((c) => (
              <li key={c.name} className={cn("flex items-center justify-between gap-3 px-3 py-1.5 font-mono text-[13px]", dark ? "bg-white/5" : "bg-surface/60")}>
                <span className={cn("flex items-center gap-1.5 font-semibold", dark ? "text-white" : "text-ink")}>
                  {c.note === "PK" && <KeyRound className="h-3.5 w-3.5 text-gold-600" aria-label="Primary key" />}
                  {c.note?.startsWith("FK") && <Link2 className="h-3.5 w-3.5 text-sky-600" aria-label="Foreign key" />}
                  {c.name}
                </span>
                <span className="flex items-center gap-2">
                  {c.note?.startsWith("FK") && <span className="hidden font-sans text-xs font-semibold text-sky-700 sm:inline">{c.note.replace("FK ", "")}</span>}
                  <span className="rounded-md bg-violet-100 px-1.5 py-0.5 text-xs font-bold text-violet-700">{c.type.toLowerCase()}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
