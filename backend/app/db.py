"""Database connection & migration runner (SQLite WAL with PostgreSQL-compatible SQL)."""
from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from .config import DB_PATH, MIGRATIONS_DIR, now_cairo_iso


def get_connection(db_path: str | None = None) -> sqlite3.Connection:
    target = db_path or DB_PATH
    Path(target).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(target, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


@contextmanager
def db_session(db_path: str | None = None) -> Iterator[sqlite3.Connection]:
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: str | None = None) -> None:
    migration_file = MIGRATIONS_DIR / "001_initial_schema.sql"
    sql = migration_file.read_text(encoding="utf-8")
    with db_session(db_path) as conn:
        conn.executescript(sql)
        now = now_cairo_iso()
        defaults = {
            "emergency_stop": "false",
            "auto_pilot_enabled": "true",
            "current_month": "1",
            "month_two_ads_approved": "false",
            "month_two_ad_budget_cap_egp": "5000.0",
            "public_publishing_approved": "true",
            "first_contact_approval_required": "false",
            "daily_schedule_enabled": "true",
            "cloud_deployment_status": "local_verified_pending_cloud_signup",
        }
        for key, value in defaults.items():
            conn.execute(
                "INSERT OR IGNORE INTO system_controls (key, value, updated_at) VALUES (?, ?, ?)",
                (key, value, now),
            )


def log_event(
    conn: sqlite3.Connection,
    event_type: str,
    actor_id: str,
    department: str,
    payload: dict[str, Any],
) -> int:
    cur = conn.execute(
        """
        INSERT INTO events (event_type, actor_id, department, payload_json, created_at)
        VALUES (?, ?, ?, ?, ?)
        """,
        (event_type, actor_id, department, json.dumps(payload, ensure_ascii=False), now_cairo_iso()),
    )
    return int(cur.lastrowid)


def upsert_memory(
    conn: sqlite3.Connection,
    scope: str,
    scope_id: str,
    memory_key: str,
    value: Any,
) -> None:
    conn.execute(
        """
        INSERT INTO memories (scope, scope_id, memory_key, value_json, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(scope, scope_id, memory_key)
        DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
        """,
        (scope, scope_id, memory_key, json.dumps(value, ensure_ascii=False), now_cairo_iso()),
    )


def get_control(conn: sqlite3.Connection, key: str, default: str = "") -> str:
    row = conn.execute("SELECT value FROM system_controls WHERE key = ?", (key,)).fetchone()
    return str(row["value"]) if row else default


def set_control(conn: sqlite3.Connection, key: str, value: str) -> None:
    conn.execute(
        """
        INSERT INTO system_controls (key, value, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
        """,
        (key, value, now_cairo_iso()),
    )
