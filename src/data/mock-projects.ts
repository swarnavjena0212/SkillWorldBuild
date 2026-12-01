import type { ProjectCriterion, ProjectDef } from "@/modules/skills/types";

const STANDARD_CRITERIA: ProjectCriterion[] = [
  { id: "correctness", label: "Query correctness", weight: 0.5, description: "Each query answers its question with the right logic." },
  { id: "depth", label: "Analytical depth", weight: 0.2, description: "All parts of the brief are covered." },
  { id: "communication", label: "Insight communication", weight: 0.2, description: "Findings are explained clearly for a business reader." },
  { id: "quality", label: "Code quality", weight: 0.1, description: "Readable, formatted queries with meaningful aliases." },
];

export const PROJECTS: ProjectDef[] = [
  {
    id: "retail-performance",
    skillId: "sql",
    title: "Retail Business Performance Analysis",
    tagline: "Be Bazaar's analyst for a week",
    summary:
      "Analyse a retail dataset using SQL and identify revenue trends, customer behaviour and top-performing products. Your findings go to the leadership team.",
    difficulty: "Medium",
    skills: ["Joins", "Aggregations", "Date functions", "CASE WHEN", "Storytelling"],
    estimatedHours: 3,
    status: "available",
    criteria: STANDARD_CRITERIA,
    passMark: 70,
    rewards: { xp: 250, gold: 60, stone: 40 },
    theme: { from: "#7c3aed", to: "#10b981" },
    dataset: {
      name: "bazaar_retail_2026",
      description: "Twelve months of orders from a mid-sized Indian online retailer.",
      tables: [
        { name: "customers", rows: 1240, columns: ["customer_id", "name", "city", "signup_date"] },
        { name: "orders", rows: 8615, columns: ["order_id", "customer_id", "order_date", "status", "total_amount"] },
        { name: "order_items", rows: 21480, columns: ["order_id", "product_id", "quantity", "unit_price"] },
        { name: "products", rows: 186, columns: ["product_id", "name", "category", "price"] },
      ],
    },
    tasks: [
      {
        id: "t1",
        title: "Monthly revenue trend",
        description: "Total revenue per month across the year, in date order.",
        kind: "query",
        placeholder: "SELECT DATE_TRUNC('month', order_date) AS month, …",
        checks: [
          { id: "sum", label: "SUM of revenue", pattern: /sum ?\( ?[\w.]*total_amount ?\)/, feedback: "" },
          { id: "month", label: "Month bucketing", pattern: /(date_trunc|strftime|to_char|extract|month ?\()/, feedback: "" },
          { id: "group", label: "GROUP BY month", pattern: /group by/, feedback: "" },
          { id: "order", label: "Chronological order", pattern: /order by/, feedback: "" },
        ],
      },
      {
        id: "t2",
        title: "Top 10 products by revenue",
        description: "Which ten products bring in the most money? Revenue = quantity × unit_price.",
        kind: "query",
        placeholder: "SELECT p.name, SUM(oi.quantity * oi.unit_price) AS revenue …",
        checks: [
          { id: "join", label: "Join to products", pattern: /join (products|order_items)\b/, feedback: "" },
          { id: "rev", label: "Quantity × price", pattern: /quantity ?\* ?[\w.]*(unit_price|price)|(unit_price|price) ?\* ?[\w.]*quantity/, feedback: "" },
          { id: "sort", label: "Sorted descending", pattern: /order by [^;]*desc/, feedback: "" },
          { id: "limit", label: "Top 10 only", pattern: /limit 10\b|fetch first 10|top 10\b/, feedback: "" },
        ],
      },
      {
        id: "t3",
        title: "Repeat vs one-time customers",
        description: "Classify customers as 'repeat' (2+ orders) or 'one-time' and count each group.",
        kind: "query",
        placeholder: "WITH order_counts AS ( … ) SELECT CASE WHEN … END AS segment, COUNT(*) …",
        checks: [
          { id: "count", label: "Counts orders per customer", pattern: /count ?\(/, feedback: "" },
          { id: "case", label: "CASE WHEN segmentation", pattern: /case when/, feedback: "" },
          { id: "group", label: "GROUP BY", pattern: /group by/, feedback: "" },
        ],
      },
      {
        id: "t4",
        title: "Average order value by city",
        description: "Which cities place the most valuable orders?",
        kind: "query",
        placeholder: "SELECT c.city, AVG(o.total_amount) AS avg_order_value …",
        checks: [
          { id: "join", label: "Join customers and orders", pattern: /join (customers|orders)\b/, feedback: "" },
          { id: "avg", label: "AVG order value", pattern: /avg ?\(/, feedback: "" },
          { id: "group", label: "GROUP BY city", pattern: /group by [\w.]*city/, feedback: "" },
        ],
      },
      {
        id: "t5",
        title: "Findings for leadership",
        description: "In a few sentences: what's happening with revenue, customers and products — and what should Bazaar do next?",
        kind: "written",
        placeholder: "Revenue grew steadily from … The top products are … Repeat customers make up … I recommend …",
        minLength: 160,
        keywords: ["revenue", "customer", "product", "recommend"],
      },
    ],
  },
  {
    id: "churn-pipeline", skillId: "python", title: "Customer Churn Signals in Python", tagline: "pandas + a first model",
    summary: "Clean subscription data with pandas, engineer churn features and build a baseline classifier.",
    difficulty: "Hard", skills: ["pandas", "Feature engineering", "scikit-learn"], estimatedHours: 5, status: "coming-soon",
    criteria: STANDARD_CRITERIA, passMark: 70, rewards: { xp: 320, gold: 80 }, tasks: [], theme: { from: "#2563eb", to: "#06b6d4" },
  },
  {
    id: "sales-forecast", skillId: "excel", title: "Quarterly Sales Forecast Workbook", tagline: "Models finance teams trust",
    summary: "Build a driver-based forecast with lookups, scenarios and a summary dashboard.",
    difficulty: "Medium", skills: ["XLOOKUP", "Scenarios", "Charts"], estimatedHours: 3, status: "coming-soon",
    criteria: STANDARD_CRITERIA, passMark: 70, rewards: { xp: 240, gold: 55 }, tasks: [], theme: { from: "#15803d", to: "#84cc16" },
  },
  {
    id: "market-entry", skillId: "business-strategy", title: "Market Entry: Quick Commerce in Tier-2 Cities", tagline: "Crack a real case",
    summary: "Size the market, map competitors and recommend a go / no-go with a clear rationale.",
    difficulty: "Hard", skills: ["Market sizing", "Competitive analysis", "Recommendation"], estimatedHours: 4, status: "coming-soon",
    criteria: STANDARD_CRITERIA, passMark: 70, rewards: { xp: 300, gold: 70 }, tasks: [], theme: { from: "#d97706", to: "#f43f5e" },
  },
  {
    id: "feature-prioritisation", skillId: "product-management", title: "Prioritise a Fintech Roadmap", tagline: "Say no, with evidence",
    summary: "Frame user problems, score opportunities and defend a quarter's roadmap to stakeholders.",
    difficulty: "Medium", skills: ["Problem framing", "RICE", "Stakeholder memo"], estimatedHours: 3, status: "coming-soon",
    criteria: STANDARD_CRITERIA, passMark: 70, rewards: { xp: 260, gold: 60 }, tasks: [], theme: { from: "#ea580c", to: "#a855f7" },
  },
];

export const getProject = (id: string) => PROJECTS.find((p) => p.id === id);
