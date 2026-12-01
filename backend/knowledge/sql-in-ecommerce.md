---
title: How e-commerce companies use SQL
skill: sql
topic: industry-applications
industry: e-commerce
difficulty: beginner
content_type: industry
source: SkillSprint curated guide
---
# How e-commerce companies use SQL

Online retailers store every order, order line, customer and product in relational databases. Analysts use SQL every day to turn those tables into decisions.

## Typical questions answered with SQL
- **Revenue reporting:** total and monthly revenue with `SUM(total_amount)` grouped by month. Finance and leadership teams review this weekly.
- **Best-selling products:** join `order_items` to `products`, multiply quantity by unit price and rank with `ORDER BY revenue DESC LIMIT 10`. Merchandising teams use it to plan stock and promotions.
- **Top customers:** join `orders` to `customers` and aggregate spend per customer. Marketing uses it for loyalty programmes and VIP campaigns.
- **Repeat purchase rate:** count orders per customer and classify customers as one-time or repeat with `CASE WHEN`. A rising repeat rate usually means good retention.
- **Basket analysis:** which products appear in the same order, using self-joins on `order_items`.
- **Cancellations and returns:** filter orders by `status` to measure cancellations and returns per category.

## Concepts that matter most
Joins (orders to customers to products), GROUP BY aggregations, date bucketing, and window functions for running totals and month-over-month growth.

## Example business problem
"Which five customers spent the most last quarter, and what did they buy?" This combines a join, a date filter, `SUM` with `GROUP BY`, and `ORDER BY ... LIMIT 5`.
