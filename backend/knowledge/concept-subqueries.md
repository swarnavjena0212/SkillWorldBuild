---
title: Subqueries and why learners find them hard
skill: sql
topic: subqueries
industry: general
difficulty: advanced
content_type: concept
source: SkillSprint curated guide
---
# Subqueries and why learners find them hard

A subquery is a query inside another query. It lets one query adapt to the data instead of relying on hard-coded values.

## Types of subquery
- **Scalar subquery:** returns one value, for example `WHERE total_amount > (SELECT AVG(total_amount) FROM orders)`.
- **IN subquery:** returns a list, for example `WHERE customer_id IN (SELECT customer_id FROM orders WHERE ...)`.
- **Correlated subquery:** references the outer query row by row. Powerful, but slower.

## Why subqueries feel difficult
1. You must hold two result sets in your head at once.
2. It is easy to return the wrong shape: a list where a single value is expected, or the wrong column inside `IN`.
3. Joins are often a prerequisite, and gaps in join understanding tend to surface here first.

## How to get unstuck
Write and run the inner query on its own first, check its output, then wrap it. If a subquery gets long, rewrite it as a CTE (`WITH ... AS`) so each step is readable.
