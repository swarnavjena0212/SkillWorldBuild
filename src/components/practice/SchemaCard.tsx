import { Database, KeyRound } from "lucide-react";
import { SQL_SCHEMA } from "@/modules/skills/sql/schema";
import { cn } from "@/lib/utils";

export function SchemaCard({ tables, dark }: { tables?: string[]; dark?: boolean }) {
  const list = tables ? SQL_SCHEMA.filter((t) => tables.includes(t.name)) : SQL_SCHEMA;
  return (
    <div className="space-y-2.5">
      {list.map((t) => (
        <div key={t.name} className={cn("rounded-2xl p-3", dark ? "bg-white/5 ring-1 ring-white/10" : "bg-surface")}>
          <p className="flex items-center gap-2 font-mono text-sm font-bold">
            <Database className={cn("h-4 w-4", dark ? "text-violet-300" : "text-violet-600")} />
            {t.name}
          </p>
          <p className={cn("mt-0.5 text-xs", dark ? "text-white/50" : "text-muted")}>{t.description}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {t.columns.map((c) => (
              <span key={c.name} className={cn("inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono text-xs", dark ? "bg-white/10 text-white/85" : "bg-white text-ink ring-1 ring-line")} title={`${c.type}${c.note ? ` · ${c.note}` : ""}`}>
                {c.note === "PK" && <KeyRound className="h-3 w-3 text-gold-500" />}
                {c.name}
                <span className={dark ? "text-white/35" : "text-muted/70"}>{c.type.toLowerCase()}</span>
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
