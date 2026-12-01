---
title: Window functions for rankings and running totals
skill: sql
topic: window-functions
industry: general
difficulty: advanced
content_type: concept
source: SkillSprint curated guide
---
# Window functions

Window functions compute values across related rows without collapsing them into one row per group.

## Key window functions
- `RANK()`, `DENSE_RANK()` and `ROW_NUMBER()` for leaderboards and top-N per group.
- `SUM(...) OVER (ORDER BY date)` for running totals and year-to-date metrics.
- `LAG()` and `LEAD()` to compare a row with the previous or next one, which is the basis of month-over-month growth.

## PARTITION BY
`PARTITION BY category` restarts the calculation for each category. Combined with `ROW_NUMBER()` and a filter on `rn = 1`, it returns the best item per group.

## Where window functions are used
Sales leaderboards, cumulative revenue charts, retention cohorts, and detecting changes between consecutive periods in finance and product analytics.
