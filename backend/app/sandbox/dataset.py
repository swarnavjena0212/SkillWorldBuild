"""Deterministic synthetic e-commerce dataset ("ShopKart") used by missions, battles and team challenges.

The data is generated from a fixed seed, so every learner sees identical tables and answers can be
validated objectively. Business patterns are built in on purpose so missions have real findings:

* Revenue declines from October to December 2025 (fewer orders, more cancellations).
* The "Smart Kettle" has a very high return rate and the "Budget Earbuds" sell below cost.
* Wallet payments start failing in November with gateway timeouts.
* Paid-channel customers churn faster than referral customers.
"""

from __future__ import annotations

import random
import sqlite3
from datetime import date, datetime, timedelta
from pathlib import Path

DATASET_VERSION = "shopkart-v1"
DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "generated"
DB_PATH = DATA_DIR / f"{DATASET_VERSION}.db"

SCHEMA = """
CREATE TABLE customers (
  customer_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  signup_date TEXT NOT NULL,
  segment TEXT NOT NULL CHECK (segment IN ('consumer','business')),
  channel TEXT NOT NULL CHECK (channel IN ('organic','paid','referral'))
);
CREATE TABLE products (
  product_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL,
  unit_cost REAL NOT NULL
);
CREATE TABLE orders (
  order_id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
  order_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('delivered','cancelled','returned')),
  discount_pct REAL NOT NULL DEFAULT 0
);
CREATE TABLE order_items (
  order_item_id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(order_id),
  product_id INTEGER NOT NULL REFERENCES products(product_id),
  quantity INTEGER NOT NULL,
  unit_price REAL NOT NULL
);
CREATE TABLE payments (
  payment_id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(order_id),
  method TEXT NOT NULL CHECK (method IN ('card','upi','wallet','cod')),
  status TEXT NOT NULL CHECK (status IN ('success','failed')),
  amount REAL NOT NULL,
  paid_at TEXT NOT NULL,
  failure_reason TEXT
);
CREATE TABLE returns (
  return_id INTEGER PRIMARY KEY,
  order_item_id INTEGER NOT NULL REFERENCES order_items(order_item_id),
  return_date TEXT NOT NULL,
  reason TEXT NOT NULL,
  refund_amount REAL NOT NULL
);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_orders_date ON orders(order_date);
CREATE INDEX idx_items_order ON order_items(order_id);
CREATE INDEX idx_items_product ON order_items(product_id);
CREATE INDEX idx_payments_order ON payments(order_id);
CREATE INDEX idx_returns_item ON returns(order_item_id);
"""

CITIES = ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Chennai", "Pune", "Kolkata", "Ahmedabad", "Jaipur", "Lucknow"]
FIRST = ["Aarav", "Diya", "Kabir", "Ananya", "Rohan", "Meera", "Arjun", "Isha", "Vikram", "Sara", "Neel", "Priya", "Dev", "Zoya", "Kiran", "Tara", "Yash", "Nisha", "Aditya", "Riya"]
LAST = ["Sharma", "Iyer", "Khan", "Patel", "Reddy", "Das", "Mehta", "Nair", "Singh", "Gupta", "Bose", "Rao", "Joshi", "Kapoor", "Menon"]

# name, category, price, unit_cost
PRODUCTS = [
    ("Wireless Mouse", "Electronics", 799, 420), ("Mechanical Keyboard", "Electronics", 3499, 2100), ("Budget Earbuds", "Electronics", 499, 560),
    ("Noise-Cancelling Headphones", "Electronics", 7999, 5200), ("USB-C Hub", "Electronics", 1899, 950), ("Smart Watch", "Electronics", 5999, 3900),
    ("Smart Kettle", "Home & Kitchen", 2499, 1500), ("Air Fryer", "Home & Kitchen", 6499, 4100), ("Steel Water Bottle", "Home & Kitchen", 599, 240),
    ("Non-stick Pan", "Home & Kitchen", 1299, 700), ("Coffee Grinder", "Home & Kitchen", 2199, 1300), ("Desk Lamp", "Home & Kitchen", 1499, 760),
    ("Running Shoes", "Fashion", 3999, 2200), ("Cotton T-shirt", "Fashion", 699, 280), ("Denim Jacket", "Fashion", 2999, 1600),
    ("Backpack", "Fashion", 1899, 900), ("Sunglasses", "Fashion", 1299, 520), ("Yoga Mat", "Sports", 999, 430),
    ("Dumbbell Set", "Sports", 2999, 1900), ("Cricket Bat", "Sports", 2499, 1350), ("Football", "Sports", 899, 400),
    ("Notebook Pack", "Stationery", 349, 140), ("Gel Pens", "Stationery", 199, 70), ("Planner 2026", "Stationery", 599, 230),
    ("Face Wash", "Beauty", 349, 130), ("Sunscreen SPF50", "Beauty", 549, 220), ("Hair Dryer", "Beauty", 1999, 1150),
    ("Protein Bar Box", "Grocery", 899, 560), ("Green Tea", "Grocery", 399, 170), ("Dry Fruits Mix", "Grocery", 1199, 760),
]

RETURN_REASONS = ["damaged", "not as described", "changed mind", "late delivery", "defective"]
FAIL_REASONS = ["insufficient_funds", "card_declined", "gateway_timeout", "otp_failed"]


def _month_weight(month: int) -> float:
    # Growth through September, then a decline over the last three months.
    return {1: 0.8, 2: 0.82, 3: 0.88, 4: 0.92, 5: 0.96, 6: 1.0, 7: 1.04, 8: 1.08, 9: 1.1, 10: 0.92, 11: 0.78, 12: 0.66}[month]


def generate(conn: sqlite3.Connection) -> None:
    rng = random.Random(20251231)
    conn.executescript(SCHEMA)

    customers = []
    for cid in range(1, 481):
        channel = rng.choices(["organic", "paid", "referral"], weights=[0.45, 0.35, 0.2])[0]
        signup = date(2024, 6, 1) + timedelta(days=rng.randint(0, 520))
        customers.append((cid, f"{rng.choice(FIRST)} {rng.choice(LAST)}", rng.choice(CITIES), signup.isoformat(), "business" if rng.random() < 0.18 else "consumer", channel))
    conn.executemany("INSERT INTO customers VALUES (?,?,?,?,?,?)", customers)
    conn.executemany("INSERT INTO products VALUES (?,?,?,?,?)", [(i + 1, *p) for i, p in enumerate(PRODUCTS)])

    # Customers churn at different rates by channel: paid customers stop buying earliest.
    churn_month = {}
    for cid, _, _, signup, _, channel in customers:
        base = {"paid": 8.5, "organic": 11.0, "referral": 13.5}[channel]
        churn_month[cid] = base + rng.uniform(-3, 3)

    oid = item_id = pay_id = ret_id = 0
    orders, items, payments, returns = [], [], [], []
    start = date(2025, 1, 1)
    for day in range(365):
        d = start + timedelta(days=day)
        n = max(0, int(rng.gauss(9 * _month_weight(d.month), 2)))
        for _ in range(n):
            cust = rng.choice(customers)
            cid, signup = cust[0], date.fromisoformat(cust[3])
            if signup > d or d.month > churn_month[cid] + (1 if cust[4] == "business" else 0):
                continue
            oid += 1
            cancel_p = 0.05 + (0.06 if d.month >= 10 else 0) + (0.04 if d.month == 12 else 0)
            status = "cancelled" if rng.random() < cancel_p else "delivered"
            discount = rng.choice([0, 0, 0, 5, 10, 15]) if d.month < 11 else rng.choice([0, 10, 15, 20])
            orders.append((oid, cid, d.isoformat(), status, discount))
            total = 0.0
            for pid in rng.sample(range(1, len(PRODUCTS) + 1), k=rng.choice([1, 1, 1, 2, 2, 3])):
                item_id += 1
                qty = rng.choice([1, 1, 1, 2, 3])
                price = round(PRODUCTS[pid - 1][2] * (1 - discount / 100), 2)
                items.append((item_id, oid, pid, qty, price))
                total += qty * price
                ret_p = 0.32 if PRODUCTS[pid - 1][0] == "Smart Kettle" else 0.04
                if status == "delivered" and rng.random() < ret_p:
                    ret_id += 1
                    reason = "defective" if PRODUCTS[pid - 1][0] == "Smart Kettle" and rng.random() < 0.7 else rng.choice(RETURN_REASONS)
                    returns.append((ret_id, item_id, (d + timedelta(days=rng.randint(3, 20))).isoformat(), reason, round(qty * price, 2)))
            method = rng.choices(["card", "upi", "wallet", "cod"], weights=[0.35, 0.35, 0.18, 0.12])[0]
            fail_p = 0.03
            if method == "wallet" and d.month >= 11:
                fail_p = 0.38
            failed = rng.random() < fail_p
            paid_at = datetime(d.year, d.month, d.day, rng.randint(8, 22), rng.randint(0, 59)).isoformat(sep=" ")
            if failed:
                pay_id += 1
                reason = "gateway_timeout" if method == "wallet" and d.month >= 11 and rng.random() < 0.8 else rng.choice(FAIL_REASONS)
                payments.append((pay_id, oid, method, "failed", round(total, 2), paid_at, reason))
                if method == "wallet" and d.month >= 11 and rng.random() < 0.55:
                    # Many customers abandon after a failed wallet payment.
                    orders[-1] = (oid, cid, d.isoformat(), "cancelled", discount)
                    continue
                method = rng.choice(["card", "upi"])
            if orders[-1][3] != "cancelled":
                pay_id += 1
                payments.append((pay_id, oid, method, "success", round(total, 2), paid_at, None))
    conn.executemany("INSERT INTO orders VALUES (?,?,?,?,?)", orders)
    conn.executemany("INSERT INTO order_items VALUES (?,?,?,?,?)", items)
    conn.executemany("INSERT INTO payments VALUES (?,?,?,?,?,?,?)", payments)
    conn.executemany("INSERT INTO returns VALUES (?,?,?,?,?)", returns)
    # Orders with a return are marked "returned" so status is consistent with the returns table.
    conn.execute("UPDATE orders SET status='returned' WHERE order_id IN (SELECT DISTINCT oi.order_id FROM returns r JOIN order_items oi ON oi.order_item_id = r.order_item_id) AND status='delivered'")
    conn.commit()


def ensure_dataset() -> Path:
    """Builds the dataset file once; later starts reuse it. Safe to call repeatedly."""
    if DB_PATH.exists():
        return DB_PATH
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    tmp = DB_PATH.with_suffix(".tmp")
    if tmp.exists():
        tmp.unlink()
    conn = sqlite3.connect(tmp)
    try:
        generate(conn)
    finally:
        conn.close()
    tmp.replace(DB_PATH)
    return DB_PATH


def describe() -> list[dict]:
    """Table and column descriptions for the dataset browser."""
    path = ensure_dataset()
    conn = sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True)
    try:
        out = []
        for (name,) in conn.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY rowid"):
            cols = [{"name": c[1], "type": c[2], "pk": bool(c[5])} for c in conn.execute(f"PRAGMA table_info({name})")]
            fks = {f[3]: f"{f[2]}.{f[4]}" for f in conn.execute(f"PRAGMA foreign_key_list({name})")}
            for c in cols:
                if c["name"] in fks:
                    c["references"] = fks[c["name"]]
            count = conn.execute(f"SELECT COUNT(*) FROM {name}").fetchone()[0]
            out.append({"name": name, "rows": count, "columns": cols})
        return out
    finally:
        conn.close()
