import type { PatternCheck, ProjectDef, EvaluationCheck } from "@/modules/skills/types";

/**
 * Prototype evaluator. It checks a submission for the structural ideas a correct
 * answer needs (a JOIN, a GROUP BY, a LIMIT…) instead of executing it.
 * A production sandbox would run the query and compare result sets; the output
 * shape below is what the UI consumes either way.
 */
export function normalizeCode(code: string) {
  return code
    .replace(/--.*$/gm, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function runPatternChecks(code: string, checks: PatternCheck[]): EvaluationCheck[] {
  const normalized = normalizeCode(code);
  return checks.map((c) => {
    const passed = c.pattern.test(normalized);
    return { id: c.id, label: c.label, passed, feedback: passed ? "Looks right." : c.feedback };
  });
}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface ProjectEvaluation {
  score: number;
  passed: boolean;
  criteria: { id: string; label: string; score: number }[];
  taskResults: Record<string, { passed: boolean; note: string }>;
}

export function evaluateProject(project: ProjectDef, answers: Record<string, string>): ProjectEvaluation {
  const taskResults: ProjectEvaluation["taskResults"] = {};
  let queryTasks = 0;
  let queryPassedRatio = 0;
  let commentedOrFormatted = 0;
  let writtenScore = 0;

  for (const task of project.tasks) {
    const answer = (answers[task.id] ?? "").trim();
    if (task.kind === "query") {
      queryTasks++;
      const results = runPatternChecks(answer, task.checks ?? []);
      const ratio = results.length ? results.filter((r) => r.passed).length / results.length : 0;
      queryPassedRatio += ratio;
      if (/\n/.test(answer) && /\bas\b/i.test(answer)) commentedOrFormatted++;
      const missing = results.filter((r) => !r.passed).map((r) => r.label.toLowerCase());
      taskResults[task.id] = {
        passed: ratio === 1,
        note: !answer ? "No query submitted." : ratio === 1 ? "All checks passed." : `Missing: ${missing.join(", ")}.`,
      };
    } else {
      const lengthOk = answer.length >= (task.minLength ?? 120);
      const hits = (task.keywords ?? []).filter((k) => answer.toLowerCase().includes(k)).length;
      const kwRatio = task.keywords?.length ? hits / task.keywords.length : 1;
      writtenScore = (lengthOk ? 0.5 : Math.min(0.5, answer.length / (task.minLength ?? 120) / 2)) + kwRatio * 0.5;
      taskResults[task.id] = {
        passed: lengthOk && kwRatio >= 0.5,
        note: !answer
          ? "No written insights submitted."
          : lengthOk
            ? `Covers ${hits} of ${task.keywords?.length ?? 0} key themes.`
            : "Expand your findings — aim for a few clear sentences.",
      };
    }
  }

  const correctness = queryTasks ? queryPassedRatio / queryTasks : 0;
  const completedTasks = Object.values(taskResults).filter((t) => t.passed).length;
  const depth = completedTasks / project.tasks.length;
  const quality = queryTasks ? 0.4 + 0.6 * (commentedOrFormatted / queryTasks) : 0;

  const raw: Record<string, number> = {
    correctness,
    depth,
    communication: writtenScore,
    quality,
  };
  const criteria = project.criteria.map((c) => ({ id: c.id, label: c.label, score: Math.round(raw[c.id] * 100) }));
  const score = Math.round(project.criteria.reduce((sum, c) => sum + raw[c.id] * c.weight, 0) * 100);
  return { score, passed: score >= project.passMark, criteria, taskResults };
}
