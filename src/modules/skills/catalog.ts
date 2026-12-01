import type { SkillCategory, SkillMeta } from "./types";

export const SKILL_CATALOG: SkillMeta[] = [
  { id: "sql", name: "SQL", category: "Technology", status: "active", phase: 1, tagline: "Query real data like an analyst", color: "#7c3aed" },
  { id: "python", name: "Python", category: "Technology", status: "coming-soon", phase: 2, tagline: "Automate, analyse and build", color: "#2563eb" },
  { id: "dsa", name: "Data Structures & Algorithms", category: "Technology", status: "coming-soon", phase: 3, tagline: "Think in efficient solutions", color: "#0891b2" },
  { id: "ai-engineering", name: "AI Engineering", category: "Technology", status: "coming-soon", phase: 4, tagline: "Ship AI features that work", color: "#db2777" },
  { id: "llms", name: "Large Language Models", category: "Technology", status: "coming-soon", phase: 4, tagline: "Prompting, evals and tooling", color: "#9333ea" },
  { id: "rag", name: "RAG", category: "Technology", status: "coming-soon", phase: 4, tagline: "Ground models in your data", color: "#c026d3" },
  { id: "apis", name: "APIs & Backend", category: "Technology", status: "coming-soon", phase: 4, tagline: "Design services people rely on", color: "#4f46e5" },
  { id: "business-strategy", name: "Business Strategy", category: "Business", status: "coming-soon", phase: 3, tagline: "Crack cases, make the call", color: "#d97706" },
  { id: "product-management", name: "Product Management", category: "Business", status: "coming-soon", phase: 4, tagline: "Frame problems, prioritise well", color: "#ea580c" },
  { id: "marketing", name: "Marketing", category: "Business", status: "coming-soon", phase: 5, tagline: "Grow audiences with evidence", color: "#e11d48" },
  { id: "finance", name: "Finance", category: "Business", status: "coming-soon", phase: 5, tagline: "Read the numbers behind decisions", color: "#16a34a" },
  { id: "business-analytics", name: "Business Analytics", category: "Business", status: "coming-soon", phase: 5, tagline: "Turn metrics into decisions", color: "#0d9488" },
  { id: "excel", name: "Excel", category: "Data & Productivity", status: "coming-soon", phase: 2, tagline: "Formulas, models and dashboards", color: "#15803d" },
  { id: "power-bi", name: "Power BI", category: "Data & Productivity", status: "coming-soon", phase: 5, tagline: "Reports leaders actually read", color: "#ca8a04" },
  { id: "statistics", name: "Statistics", category: "Data & Productivity", status: "coming-soon", phase: 5, tagline: "Reason clearly under uncertainty", color: "#0284c7" },
  { id: "data-analytics", name: "Data Analytics", category: "Data & Productivity", status: "coming-soon", phase: 5, tagline: "From raw data to insight", color: "#7c3aed" },
  { id: "automation", name: "Automation", category: "Data & Productivity", status: "coming-soon", phase: 5, tagline: "Let workflows run themselves", color: "#475569" },
];

export const SKILL_CATEGORIES: SkillCategory[] = ["Technology", "Business", "Data & Productivity"];

export const INTERESTS = [
  { id: "programming", label: "Programming", emoji: "⌨️" },
  { id: "data-analytics", label: "Data Analytics", emoji: "📊" },
  { id: "business-strategy", label: "Business Strategy", emoji: "♟️" },
  { id: "product-management", label: "Product Management", emoji: "🧭" },
  { id: "ai", label: "Artificial Intelligence", emoji: "🤖" },
  { id: "finance", label: "Finance", emoji: "💹" },
  { id: "productivity", label: "Productivity", emoji: "⚡" },
];

export const getSkillMeta = (id: string) => SKILL_CATALOG.find((s) => s.id === id);
