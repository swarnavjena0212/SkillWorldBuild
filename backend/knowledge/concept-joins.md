---
title: Understanding SQL joins and common join mistakes
skill: sql
topic: joins
industry: general
difficulty: intermediate
content_type: concept
source: SkillSprint curated guide
---
# Understanding SQL joins

A join combines rows from two tables using a shared key, for example `orders.customer_id = customers.customer_id`.

## INNER JOIN vs LEFT JOIN
- **INNER JOIN** keeps only rows that match in both tables.
- **LEFT JOIN** keeps every row from the left table; unmatched right-side columns become `NULL`. Filtering `WHERE right.id IS NULL` finds rows with no match, which is useful for questions like "customers with no orders".

## Common join mistakes
1. **Joining on the wrong column**, such as `orders.order_id = customers.customer_id`. Always join a foreign key to the primary key it references.
2. **Forgetting the ON clause** or writing a condition that matches everything, which multiplies rows.
3. **Duplicate rows inflating totals:** joining orders to order_items repeats order-level values like `total_amount` once per item. Aggregate at the right level first.
4. **Turning a LEFT JOIN into an INNER JOIN by accident** by filtering right-table columns in `WHERE` instead of in `ON`.

## How to practise joins
Write the query in two steps: first select the joined columns and check a few rows by eye, then add the aggregation.
