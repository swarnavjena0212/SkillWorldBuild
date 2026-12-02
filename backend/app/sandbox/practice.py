"""Practice Arena on the server: the "Bazaar" dataset the SQL challenges describe, and an answer key.

Every challenge is graded by running the learner's query on this dataset and comparing its result
with the reference query's result, exactly like missions. Only attempts graded here are marked
`verified` and count as evidence on SkillProof; the browser's pattern checks are hints only.
"""

from __future__ import annotations

import random
import sqlite3
from datetime import date, timedelta

from .dataset import DATA_DIR

PRACTICE_VERSION = "bazaar-v1"
PRACTICE_DB = DATA_DIR / f"{PRACTICE_VERSION}.db"

SCHEMA = """
CREATE TABLE customers (customer_id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL, signup_date TEXT NOT NULL);
CREATE TABLE products (product_id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, price REAL NOT NULL);
CREATE TABLE orders (order_id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(customer_id), order_date TEXT NOT NULL, status TEXT NOT NULL, total_amount REAL NOT NULL);
CREATE TABLE order_items (order_id INTEGER NOT NULL REFERENCES orders(order_id), product_id INTEGER NOT NULL REFERENCES products(product_id), quantity INTEGER NOT NULL, unit_price REAL NOT NULL);
"""

NAMES = ["Aarav Sharma", "Priya Nair", "Kabir Singh", "Meera Iyer", "Ishita Rao", "Dev Patel", "Rohan Das", "Ananya Gupta", "Vikram Mehta", "Sara Khan",
         "Neel Bose", "Tara Menon", "Yash Joshi", "Zoya Kapoor", "Kiran Reddy", "Nisha Verma", "Aditya Rao", "Riya Shah", "Arjun Pillai", "Diya Sen",
         "Kunal Jain", "Pooja Iyer", "Rahul Nair", "Sneha Kulkarni", "Varun Malhotra", "Anjali Desai", "Siddharth Roy", "Kavya Pandey", "Manav Arora", "Aisha Siddiqui",
         "Harsh Vora", "Leela Krishnan", "Omkar Patil", "Tanvi Bhatt", "Farhan Ali", "Gauri Kale", "Ishan Chopra", "Mira Thomas", "Nikhil Saxena", "Ritika Ghosh"]
CITIES = ["Mumbai", "Mumbai", "Mumbai", "Kochi", "Delhi", "Delhi", "Chennai", "Bengaluru", "Bengaluru", "Pune", "Hyderabad", "Kolkata"]

# name, category, price
PRODUCTS = [
    ("Aurora Earbuds", "Electronics", 2499), ("Terra Water Bottle", "Home", 699), ("Nimbus Backpack", "Fashion", 1899),
    ("Pulse Smartwatch", "Electronics", 7999), ("Zen Tablet", "Electronics", 18999), ("Vertex Laptop", "Electronics", 64999),
    ("Lumen Desk Lamp", "Home", 1499), ("Cascade Kettle", "Home", 2299), ("Breeze Linen Shirt", "Fashion", 1599),
    ("Stride Sneakers", "Fashion", 3999), ("Atlas Novel Set", "Books", 1199), ("Data Science Handbook", "Books", 899),
    ("Orbit Phone", "Electronics", 24999), ("Haven Cushion Set", "Home", 1299), ("Drift Sunglasses", "Fashion", 1099),
]

# Reference answers (SQLite). `ordered`: the prompt asks for a specific order. `month_keys`: month
# labels are compared as YYYY-MM so DATE_TRUNC and strftime styles both pass.
ANSWERS: dict[str, dict] = {
    "f1": {"sql": "SELECT name, city FROM customers"},
    "f2": {"sql": "SELECT * FROM products"},
    "f3": {"sql": "SELECT name AS customer_name, city AS location FROM customers"},
    "w1": {"sql": "SELECT name FROM customers WHERE city = 'Mumbai'"},
    "w2": {"sql": "SELECT order_id, total_amount FROM orders WHERE total_amount > 5000 ORDER BY total_amount DESC", "ordered": True},
    "w3": {"sql": "SELECT name, price FROM products WHERE category = 'Electronics' AND price < 20000 ORDER BY price", "ordered": True},
    "j1": {"sql": "SELECT o.order_id, c.name FROM orders o JOIN customers c ON o.customer_id = c.customer_id"},
    "j2": {"sql": "SELECT oi.order_id, p.name, oi.quantity FROM order_items oi JOIN products p ON oi.product_id = p.product_id"},
    "j3": {"sql": "SELECT c.name FROM customers c LEFT JOIN orders o ON c.customer_id = o.customer_id WHERE o.order_id IS NULL"},
    "a1": {"sql": "SELECT city, COUNT(*) AS customers FROM customers GROUP BY city"},
    "a2": {"sql": "SELECT c.name, SUM(o.total_amount) AS total_spent FROM customers c JOIN orders o ON c.customer_id = o.customer_id GROUP BY c.customer_id, c.name ORDER BY total_spent DESC LIMIT 5", "ordered": True},
    "a3": {"sql": "SELECT p.category, SUM(oi.quantity * oi.unit_price) AS revenue FROM order_items oi JOIN products p ON oi.product_id = p.product_id GROUP BY p.category HAVING SUM(oi.quantity * oi.unit_price) > 100000"},
    "s1": {"sql": "SELECT order_id, total_amount FROM orders WHERE total_amount > (SELECT AVG(total_amount) FROM orders)"},
    "s2": {"sql": "SELECT name FROM customers WHERE customer_id IN (SELECT o.customer_id FROM orders o JOIN order_items oi ON o.order_id = oi.order_id JOIN products p ON oi.product_id = p.product_id WHERE p.category = 'Electronics')"},
    "wf1": {"sql": "SELECT c.name, SUM(o.total_amount) AS total_spent, RANK() OVER (ORDER BY SUM(o.total_amount) DESC) AS spend_rank FROM customers c JOIN orders o ON c.customer_id = o.customer_id GROUP BY c.customer_id, c.name"},
    "wf2": {"sql": "SELECT order_date, total_amount, SUM(total_amount) OVER (ORDER BY order_date) AS running_revenue FROM orders"},
    "x1": {"sql": "WITH monthly AS (SELECT strftime('%Y-%m-01', order_date) AS month, SUM(total_amount) AS revenue FROM orders GROUP BY 1) SELECT month, revenue, LAG(revenue) OVER (ORDER BY month) AS prev_revenue FROM monthly", "month_keys": True},
    "x2": {"sql": "WITH ranked AS (SELECT p.category, p.name, SUM(oi.quantity) AS units, ROW_NUMBER() OVER (PARTITION BY p.category ORDER BY SUM(oi.quantity) DESC) AS rn FROM order_items oi JOIN products p ON oi.product_id = p.product_id GROUP BY p.category, p.name) SELECT category, name, units FROM ranked WHERE rn = 1"},
}


def generate(conn: sqlite3.Connection) -> None:
    rng = random.Random(2026)
    conn.executescript(SCHEMA)
    customers = [(i + 1, n, CITIES[i % len(CITIES)], (date(2024, 1, 1) + timedelta(days=rng.randint(0, 600))).isoformat()) for i, n in enumerate(NAMES)]
    conn.executemany("INSERT INTO customers VALUES (?,?,?,?)", customers)
    conn.executemany("INSERT INTO products VALUES (?,?,?,?)", [(i + 1, *p) for i, p in enumerate(PRODUCTS)])
    # Customers 37-40 never order (for the LEFT JOIN … IS NULL challenge).
    buyers = [c[0] for c in customers[:36]]
    weights = [1 + (i % 7) for i in range(len(buyers))]
    d = date(2025, 1, 2)
    orders, items = [], []
    for oid in range(1, 141):
        d += timedelta(days=rng.choice([1, 2, 3]))  # one order per day keeps running totals unambiguous
        cid = rng.choices(buyers, weights=weights)[0]
        total = 0.0
        for pid in rng.sample(range(1, len(PRODUCTS) + 1), k=rng.choice([1, 1, 2, 3])):
            qty = rng.choice([1, 1, 1, 2, 3])
            # Small per-order price variation keeps every total distinct (no ties in top-N answers).
            price = round(PRODUCTS[pid - 1][2] * rng.uniform(0.9, 1.0), 2)
            items.append((oid, pid, qty, price))
            total += qty * price
        orders.append((oid, cid, d.isoformat(), rng.choice(["delivered", "delivered", "delivered", "shipped", "cancelled"]), round(total, 2)))
    conn.executemany("INSERT INTO orders VALUES (?,?,?,?,?)", orders)
    conn.executemany("INSERT INTO order_items VALUES (?,?,?,?)", items)
    conn.commit()


def ensure_practice_dataset():
    if PRACTICE_DB.exists():
        return PRACTICE_DB
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    tmp = PRACTICE_DB.with_suffix(".tmp")
    if tmp.exists():
        tmp.unlink()
    conn = sqlite3.connect(tmp)
    try:
        generate(conn)
    finally:
        conn.close()
    tmp.replace(PRACTICE_DB)
    return PRACTICE_DB
