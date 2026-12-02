"""Interview question bank. Each question has a concept, a level (1 easy to 3 hard) and key points
an interviewer listens for. The adaptive engine picks from here; Claude can generate new questions
in the same shape when configured."""

from __future__ import annotations

CATEGORIES = [
    {"id": "sql", "label": "SQL", "available": True},
    {"id": "data-analyst", "label": "Data Analyst", "available": True},
    {"id": "python", "label": "Python", "available": False},
    {"id": "ai-engineering", "label": "AI Engineering", "available": False},
    {"id": "product-management", "label": "Product Management", "available": False},
    {"id": "business-case", "label": "Business Case", "available": False},
    {"id": "hr", "label": "HR & Behavioural", "available": False},
]

K = lambda label, *words: {"label": label, "keywords": list(words)}  # noqa: E731

BANK: dict[str, list[dict]] = {
    "sql": [
        {"id": "sql-where-having", "concept": "Filtering", "level": 1, "kind": "concept", "question": "What's the difference between WHERE and HAVING? When would you use each?",
         "key_points": [K("WHERE filters rows before grouping", "before", "row"), K("HAVING filters groups after aggregation", "after", "group", "aggregat"), K("Example such as HAVING COUNT(*) > 1", "count", "sum", "example", "e.g")]},
        {"id": "sql-inner-left", "concept": "Joins", "level": 1, "kind": "concept", "question": "Explain INNER JOIN versus LEFT JOIN with a business example.",
         "key_points": [K("INNER keeps only matching rows", "only match", "both tables", "matching"), K("LEFT keeps all rows from the left table", "all rows", "every row", "left table"), K("Unmatched columns become NULL", "null"), K("A concrete business example", "customer", "order", "product", "example")]},
        {"id": "sql-left-null", "concept": "Joins", "level": 2, "kind": "practical", "question": "How would you find customers who have never placed an order? Describe the query.",
         "key_points": [K("LEFT JOIN customers to orders", "left join"), K("Filter where the order side IS NULL", "is null"), K("Alternative with NOT EXISTS or NOT IN", "not exists", "not in")]},
        {"id": "sql-join-dup", "concept": "Joins", "level": 3, "kind": "debugging", "question": "A revenue total doubled after you joined orders to a payments table. What probably happened and how do you fix it?",
         "key_points": [K("Join fan-out from one-to-many rows", "duplicate", "fan", "one-to-many", "multiple rows", "many"), K("Aggregate or deduplicate before joining", "aggregate first", "subquery", "cte", "distinct", "pre-aggregate", "before joining"), K("Check row counts / grain", "row count", "grain", "count(*)", "check")]},
        {"id": "sql-groupby-basics", "concept": "Aggregation", "level": 1, "kind": "concept", "question": "What does GROUP BY do, and why must non-aggregated columns in SELECT appear in it?",
         "key_points": [K("Groups rows sharing values", "group", "same value", "bucket"), K("Aggregates compute one value per group", "count", "sum", "avg", "aggregate"), K("Non-aggregated columns must define the group", "ambiguous", "one value", "must appear", "error")]},
        {"id": "sql-top-n", "concept": "Aggregation", "level": 2, "kind": "practical", "question": "Write, in words or SQL, how you'd get the top 3 products by revenue in December.",
         "key_points": [K("Join items to products and orders", "join"), K("Filter to December", "december", "where", "date", "month"), K("Group by product and sum revenue", "group by", "sum"), K("Order descending and limit 3", "order by", "desc", "limit")]},
        {"id": "sql-subquery-vs-cte", "concept": "Subqueries", "level": 2, "kind": "concept", "question": "When would you use a CTE instead of a subquery?",
         "key_points": [K("Readability / naming steps", "readab", "name", "step", "clear"), K("Reuse the result more than once", "reuse", "multiple times", "twice"), K("Recursion or complex multi-step logic", "recursive", "multi-step", "complex")]},
        {"id": "sql-correlated", "concept": "Subqueries", "level": 3, "kind": "concept", "question": "What is a correlated subquery, and what's the performance concern?",
         "key_points": [K("Refers to the outer query", "outer", "each row", "references"), K("Runs once per outer row", "per row", "each row", "repeated"), K("Rewrite as JOIN or window function", "join", "window", "rewrite")]},
        {"id": "sql-window-rank", "concept": "Window functions", "level": 2, "kind": "concept", "question": "Explain ROW_NUMBER, RANK and DENSE_RANK.",
         "key_points": [K("ROW_NUMBER is unique sequential", "unique", "sequential", "1, 2, 3"), K("RANK leaves gaps after ties", "gap", "skip"), K("DENSE_RANK has no gaps", "no gap", "dense", "consecutive"), K("OVER / PARTITION BY", "over", "partition")]},
        {"id": "sql-window-running", "concept": "Window functions", "level": 3, "kind": "practical", "question": "How would you compute a running total of daily revenue and the change from the previous day?",
         "key_points": [K("SUM() OVER ordered by date", "sum", "over", "order by"), K("LAG for the previous day", "lag"), K("Aggregate to one row per day first", "per day", "group by", "daily")]},
        {"id": "sql-null", "concept": "NULL handling", "level": 1, "kind": "concept", "question": "Why does `WHERE discount = NULL` return nothing, and what should you write instead?",
         "key_points": [K("NULL is unknown; comparisons aren't true", "unknown", "not equal", "three-valued", "not true"), K("Use IS NULL / IS NOT NULL", "is null"), K("COALESCE to substitute defaults", "coalesce", "ifnull")]},
        {"id": "sql-index", "concept": "Performance", "level": 3, "kind": "concept", "question": "A dashboard query on a large orders table is slow. How would you investigate and speed it up?",
         "key_points": [K("Look at the query plan", "explain", "plan"), K("Add indexes on filter/join columns", "index"), K("Filter early / select fewer columns", "select *", "filter early", "fewer columns", "where"), K("Pre-aggregate or materialise", "materiali", "summary table", "pre-aggregat", "cache")]},
    ],
    "data-analyst": [
        {"id": "da-metric", "concept": "Metrics", "level": 1, "kind": "concept", "question": "How would you define and measure customer retention for an online store?",
         "key_points": [K("Define an active / returning customer", "active", "return", "repeat", "purchase again"), K("Choose a time window or cohort", "cohort", "month", "window", "period"), K("Formula: retained ÷ starting customers", "divide", "percentage", "rate", "%")]},
        {"id": "da-revenue-drop", "concept": "Business case", "level": 2, "kind": "case", "question": "Revenue fell 20% last month. Walk me through how you'd investigate.",
         "key_points": [K("Confirm the data is right first", "data quality", "verify", "tracking", "confirm"), K("Break revenue into orders × order value", "orders", "aov", "average order", "volume", "price"), K("Segment by channel, category, region", "segment", "channel", "category", "region"), K("Check external/seasonal factors", "season", "competitor", "holiday", "external")]},
        {"id": "da-cleaning", "concept": "Data cleaning", "level": 1, "kind": "concept", "question": "You receive a customer dataset with duplicates and missing values. What do you do?",
         "key_points": [K("Identify duplicates with a key", "duplicate", "unique", "key"), K("Decide how to treat missing values", "missing", "null", "impute", "drop"), K("Document assumptions", "document", "assumption", "log")]},
        {"id": "da-ab", "concept": "Experimentation", "level": 2, "kind": "concept", "question": "How would you decide whether a new checkout design improved conversion?",
         "key_points": [K("Run an A/B test with a control", "a/b", "control", "random"), K("Define the success metric up front", "conversion", "metric", "primary"), K("Sample size and significance", "sample", "significan", "p-value", "confidence"), K("Watch guardrail metrics", "guardrail", "refund", "side effect", "other metrics")]},
        {"id": "da-dashboard", "concept": "Communication", "level": 1, "kind": "concept", "question": "What makes a dashboard useful for a busy executive?",
         "key_points": [K("Few key metrics tied to decisions", "kpi", "few", "key metric", "decision"), K("Context: targets, trends, comparisons", "trend", "target", "compar"), K("Clear and simple visuals", "simple", "clear", "chart")]},
        {"id": "da-segment", "concept": "Segmentation", "level": 2, "kind": "practical", "question": "How would you segment customers for a targeted marketing campaign?",
         "key_points": [K("Use behaviour like recency, frequency, spend", "rfm", "recency", "frequency", "spend", "monetary"), K("Make segments actionable", "action", "target", "offer"), K("Validate segment sizes", "size", "validate", "enough")]},
        {"id": "da-stakeholder", "concept": "Communication", "level": 2, "kind": "behavioural", "question": "A manager disagrees with your analysis. How do you handle it?",
         "key_points": [K("Listen and understand their view", "listen", "understand", "concern"), K("Walk through data and assumptions", "data", "assumption", "method"), K("Be open to being wrong / follow up", "open", "follow up", "revisit", "check")]},
        {"id": "da-correlation", "concept": "Statistics", "level": 3, "kind": "concept", "question": "Customers who use the mobile app spend more. Can we conclude the app makes people spend more?",
         "key_points": [K("Correlation isn't causation", "causation", "correlation"), K("Selection bias / confounders", "bias", "confound", "already", "loyal"), K("Use an experiment or causal method", "experiment", "a/b", "random", "causal")]},
        {"id": "da-sql-funnel", "concept": "Funnels", "level": 3, "kind": "practical", "question": "How would you build a checkout funnel analysis from event data?",
         "key_points": [K("Define ordered steps", "step", "stage", "order"), K("Count users reaching each step", "count", "distinct user", "users"), K("Compute step conversion and drop-off", "conversion", "drop", "rate")]},
    ],
}
