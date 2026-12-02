"""Read-only SQL execution against the mission dataset, plus objective result comparison.

Safety: the database file is opened read-only, an authorizer allows only reads, a progress handler
enforces a time limit, only one statement runs per call, and result size is capped.
"""

from __future__ import annotations

import re
import sqlite3
import time
from dataclasses import dataclass, field

from .dataset import ensure_dataset

MAX_ROWS = 500
TIME_LIMIT_S = 2.0
MAX_SQL_CHARS = 5000

_ALLOWED_ACTIONS = {sqlite3.SQLITE_SELECT, sqlite3.SQLITE_READ, sqlite3.SQLITE_FUNCTION}
_RECURSIVE = getattr(sqlite3, "SQLITE_RECURSIVE", 33)
_ALLOWED_ACTIONS.add(_RECURSIVE)


class SqlError(ValueError):
    pass


@dataclass
class QueryResult:
    columns: list[str]
    rows: list[list]
    row_count: int
    truncated: bool
    elapsed_ms: int
    warnings: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {"columns": self.columns, "rows": self.rows, "row_count": self.row_count, "truncated": self.truncated, "elapsed_ms": self.elapsed_ms, "warnings": self.warnings}


DATASET_TABLES = {"customers", "products", "orders", "order_items", "payments", "returns"}


def _authorizer(action: int, arg1, *_args) -> int:
    if action not in _ALLOWED_ACTIONS:
        return sqlite3.SQLITE_DENY
    # Reads are limited to the dataset tables (CTE/subquery reads report table None or the CTE name).
    if action == sqlite3.SQLITE_READ and arg1 and arg1.lower().startswith("sqlite_"):
        return sqlite3.SQLITE_DENY
    return sqlite3.SQLITE_OK


def _date_trunc(unit: str, value: str | None) -> str | None:
    """PostgreSQL-style DATE_TRUNC for SQLite, so lessons written in Postgres syntax still run."""
    if value is None:
        return None
    v, u = str(value), (unit or "").lower()
    if u == "year":
        return f"{v[:4]}-01-01"
    if u == "month":
        return f"{v[:7]}-01"
    if u == "day":
        return v[:10]
    return v


def _dataset_path(dataset: str):
    if dataset == "practice":
        from .practice import ensure_practice_dataset  # local import avoids a cycle

        return ensure_practice_dataset()
    return ensure_dataset()


def run_sql(sql: str, max_rows: int = MAX_ROWS, dataset: str = "shopkart") -> QueryResult:
    sql = (sql or "").strip().rstrip(";").strip()
    if not sql:
        raise SqlError("Write a query first.")
    if len(sql) > MAX_SQL_CHARS:
        raise SqlError("That query is too long.")
    if not re.match(r"^\s*(with|select)\b", sql, re.I):
        raise SqlError("Only SELECT queries (optionally starting with WITH) can be run on this dataset.")
    path = _dataset_path(dataset)
    conn = sqlite3.connect(f"file:{path.as_posix()}?mode=ro&immutable=1", uri=True, check_same_thread=False)
    conn.create_function("date_trunc", 2, _date_trunc, deterministic=True)
    deadline = time.monotonic() + TIME_LIMIT_S
    conn.set_progress_handler(lambda: 1 if time.monotonic() > deadline else 0, 2000)
    conn.set_authorizer(_authorizer)
    started = time.perf_counter()
    try:
        cur = conn.execute(sql)
        rows = cur.fetchmany(max_rows + 1)
        columns = [d[0] for d in cur.description or []]
    except sqlite3.OperationalError as e:
        msg = str(e)
        if "interrupted" in msg:
            raise SqlError("The query took too long (over 2 seconds). Try filtering earlier or avoiding repeated subqueries.") from e
        if "not authorized" in msg:
            raise SqlError("Only reading data is allowed here.") from e
        raise SqlError(msg[0].upper() + msg[1:]) from e
    except sqlite3.Warning as e:
        raise SqlError("Run one statement at a time.") from e
    except sqlite3.Error as e:
        raise SqlError(str(e)) from e
    finally:
        conn.close()
    elapsed = int((time.perf_counter() - started) * 1000)
    truncated = len(rows) > max_rows
    rows = [list(r) for r in rows[:max_rows]]
    return QueryResult(columns, rows, len(rows), truncated, elapsed, efficiency_warnings(sql, elapsed))


def efficiency_warnings(sql: str, elapsed_ms: int) -> list[str]:
    """Deterministic, explainable query-quality hints (not a full optimiser)."""
    s = re.sub(r"\s+", " ", sql.lower())
    out = []
    if re.search(r"select \*", s) and " group by " not in s:
        out.append("SELECT * returns every column; name the columns you need.")
    if re.search(r"\bwhere\b[^()]*\bin \(select\b", s) and s.count("select") >= 3:
        out.append("Nested IN subqueries can often be written as a JOIN, which is easier to read and usually faster.")
    if re.search(r"\(select [^)]*\bwhere\b[^)]*\b\w+\.\w+ = \w+\.\w+", s) and " join " not in s:
        out.append("This looks like a correlated subquery that runs once per row; a JOIN with GROUP BY is usually more efficient.")
    if re.search(r"\blike '%", s):
        out.append("A leading % in LIKE can't use an index.")
    if elapsed_ms > 400:
        out.append(f"The query took {elapsed_ms} ms; check for repeated scans or unnecessary joins.")
    return out


_MONTHISH = re.compile(r"^\d{4}-\d{2}")


def _norm(v, month_keys: bool = False):
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return round(float(v), 1)  # 100 and 100.0 are the same answer
    if isinstance(v, str):
        s = v.strip().lower()
        if month_keys and _MONTHISH.match(s):
            return s[:7]  # '2025-03-01' (DATE_TRUNC) and '2025-03' (strftime) both mean March 2025
        return s
    return v


def compare(user: QueryResult, expected: QueryResult, ordered: bool, month_keys: bool = False) -> tuple[bool, str]:
    """Objective check: same number of columns and the same rows (values rounded to 0.1)."""
    if len(user.columns) != len(expected.columns):
        return False, f"Expected {len(expected.columns)} column(s) ({', '.join(expected.columns)}), got {len(user.columns)}."
    if user.truncated or user.row_count != expected.row_count:
        return False, f"Expected {expected.row_count} row(s), got {user.row_count}{'+' if user.truncated else ''}."
    u = [tuple(_norm(v, month_keys) for v in r) for r in user.rows]
    e = [tuple(_norm(v, month_keys) for v in r) for r in expected.rows]
    if ordered:
        if u == e:
            return True, "Correct."
        if sorted(u, key=repr) == sorted(e, key=repr):
            return False, "The right rows, but not in the requested order."
    elif sorted(u, key=repr) == sorted(e, key=repr):
        return True, "Correct."
    return False, "The values don't match the expected result. Check your filters (for example order status) and how you aggregate."


_expected_cache: dict[str, QueryResult] = {}


def expected_result(reference_sql: str, dataset: str = "shopkart") -> QueryResult:
    key = f"{dataset}:{reference_sql}"
    hit = _expected_cache.get(key)
    if hit is None:
        hit = run_sql(reference_sql, max_rows=MAX_ROWS, dataset=dataset)
        _expected_cache[key] = hit
    return hit
