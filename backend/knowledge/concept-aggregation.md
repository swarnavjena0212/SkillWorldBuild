---
title: Aggregations with GROUP BY and HAVING
skill: sql
topic: aggregations
industry: general
difficulty: intermediate
content_type: concept
source: SkillSprint curated guide
---
# Aggregations with GROUP BY and HAVING

Aggregate functions (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`) summarise many rows into one value per group.

## Rules that cause most aggregation errors
- Every selected column that is **not** inside an aggregate must appear in `GROUP BY`. `SELECT city, COUNT(*) FROM customers` without `GROUP BY city` is invalid.
- **WHERE filters rows before grouping; HAVING filters groups after aggregation.** Conditions on `SUM(...)` or `COUNT(...)` belong in `HAVING`.
- Group by a unique key (`customer_id`), not just a name, so two people with the same name aren't merged.

## The top-N pattern
Join, aggregate per entity, sort by the aggregate descending, then `LIMIT N`. This one pattern answers "top customers", "best-selling products" and "highest-revenue cities".

## Business example
"Which product categories generated more than one lakh rupees?" Join order items to products, `GROUP BY category`, then `HAVING SUM(quantity * unit_price) > 100000`.
