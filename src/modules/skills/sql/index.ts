import type { RecoveryQuestion, SkillModule } from "../types";
import { getSkillMeta } from "../catalog";
import { runPatternChecks, wait } from "@/lib/mock-evaluation";
import { SQL_CHALLENGES, SQL_PATHS, type SqlChallenge } from "./challenges";

const recoveryQuestions: RecoveryQuestion[] = [
  {
    id: "r1",
    question: "Which clause filters groups after aggregation?",
    options: ["WHERE", "HAVING", "ORDER BY", "LIMIT"],
    answer: 1,
    explanation: "HAVING runs after GROUP BY, so it can filter on SUM, COUNT and other aggregates. WHERE runs before grouping.",
  },
  {
    id: "r2",
    question: "What does this query return for customers with no orders?",
    code: "SELECT c.name, o.order_id\nFROM customers c\nLEFT JOIN orders o ON c.customer_id = o.customer_id;",
    options: ["They are excluded", "A row with order_id = NULL", "An error", "A row with order_id = 0"],
    answer: 1,
    explanation: "LEFT JOIN keeps every row from the left table and fills unmatched columns with NULL.",
  },
  {
    id: "r3",
    question: "Which function numbers rows 1, 2, 3 with no ties or gaps?",
    options: ["RANK()", "DENSE_RANK()", "ROW_NUMBER()", "COUNT()"],
    answer: 2,
    explanation: "ROW_NUMBER() always gives a unique sequence. RANK() leaves gaps after ties and DENSE_RANK() repeats numbers without gaps.",
  },
  {
    id: "r4",
    question: "How do you keep only the 5 highest totals?",
    options: ["WHERE total > 5", "ORDER BY total DESC LIMIT 5", "GROUP BY 5", "HAVING COUNT(*) = 5"],
    answer: 1,
    explanation: "Sort descending so the largest values come first, then LIMIT 5 keeps the top five rows.",
  },
  {
    id: "r5",
    question: "What's wrong with this query?",
    code: "SELECT city, COUNT(*)\nFROM customers;",
    options: ["Nothing", "COUNT needs a column name", "It needs GROUP BY city", "city must be in quotes"],
    answer: 2,
    explanation: "Mixing a plain column with an aggregate requires GROUP BY on that column, otherwise the database can't tell which city each count belongs to.",
  },
];

export const sqlModule: SkillModule<SqlChallenge> = {
  meta: getSkillMeta("sql")!,
  paths: SQL_PATHS,
  listChallenges: () => SQL_CHALLENGES,
  getChallenge: (id) => SQL_CHALLENGES.find((c) => c.id === id),
  pickDailyChallenge(completed, unlockedPathIds, seed) {
    // The featured challenge for the demo: the classic "top five customers" problem.
    const featured = SQL_CHALLENGES.find((c) => c.id === "a2")!;
    if (!completed.includes(featured.id) && unlockedPathIds.includes(featured.pathId)) return featured;
    const open = SQL_CHALLENGES.filter((c) => unlockedPathIds.includes(c.pathId) && !completed.includes(c.id));
    const pool = open.length ? open : SQL_CHALLENGES.filter((c) => unlockedPathIds.includes(c.pathId));
    return pool[seed % pool.length] ?? SQL_CHALLENGES[0];
  },
  async evaluate(challenge, submission) {
    await wait(900); // simulated sandbox round-trip
    const checks = runPatternChecks(submission, challenge.checks);
    const passed = checks.filter((c) => c.passed).length;
    const correct = passed === checks.length;
    return {
      correct,
      score: passed / checks.length,
      summary: correct
        ? "Query accepted. Your result matches the expected output."
        : passed / checks.length >= 0.6
          ? "Close! A couple of pieces are missing."
          : "Not quite yet. Check the feedback below and try again.",
      checks,
      explanation: challenge.explanation,
      preview: correct ? challenge.preview : undefined,
    };
  },
  recoveryQuestions,
};
