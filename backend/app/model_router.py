"""Interchangeable AI Model Provider & Routing Engine (Section 22)."""
from __future__ import annotations

import sqlite3
import time
from collections import defaultdict, deque
from typing import Any

from .config import mask_secret, now_cairo_iso
from .db import log_event

# In-memory sliding window rate-limit tracker per provider (60s window)
_RATE_WINDOWS: dict[str, deque[float]] = defaultdict(deque)

DEFAULT_PROVIDERS = [
    {
        "provider_id": "gemini",
        "display_name": "Google Gemini (Primary)",
        "model_name": "gemini-4-hydrogen",
        "endpoint": "https://generativelanguage.googleapis.com/v1beta",
        "api_key_masked": "KEYRING_CONFIGURED",
        "priority": 1,
        "token_budget": 2000000,
        "tokens_used": 1650,
        "rate_limit_rpm": 30,
        "fallback_provider_id": "groq",
        "enabled": 1,
        "allowed_for_confidential_data": 0,
        "estimated_cost_per_1k_tokens_egp": 0.008,
    },
    {
        "provider_id": "gemini_economy",
        "display_name": "Google Gemini Economy (High Throughput)",
        "model_name": "gemini-3.5-flash-lite",
        "endpoint": "https://generativelanguage.googleapis.com/v1beta",
        "api_key_masked": "KEYRING_CONFIGURED",
        "priority": 2,
        "token_budget": 5000000,
        "tokens_used": 0,
        "rate_limit_rpm": 60,
        "fallback_provider_id": "groq",
        "enabled": 1,
        "allowed_for_confidential_data": 0,
        "estimated_cost_per_1k_tokens_egp": 0.003,
    },
    {
        "provider_id": "groq",
        "display_name": "Groq (Fast Free-Tier Fallback)",
        "model_name": "llama-3.3-70b-versatile",
        "endpoint": "https://api.groq.com/openai/v1",
        "api_key_masked": "",
        "priority": 3,
        "token_budget": 500000,
        "tokens_used": 0,
        "rate_limit_rpm": 20,
        "fallback_provider_id": "openrouter",
        "enabled": 0,
        "allowed_for_confidential_data": 0,
        "estimated_cost_per_1k_tokens_egp": 0.005,
    },
    {
        "provider_id": "openai",
        "display_name": "OpenAI (Paid Optional)",
        "model_name": "gpt-4.1-mini",
        "endpoint": "https://api.openai.com/v1",
        "api_key_masked": "",
        "priority": 4,
        "token_budget": 300000,
        "tokens_used": 0,
        "rate_limit_rpm": 30,
        "fallback_provider_id": "claude",
        "enabled": 0,
        "allowed_for_confidential_data": 1,
        "estimated_cost_per_1k_tokens_egp": 0.04,
    },
    {
        "provider_id": "claude",
        "display_name": "Anthropic Claude (Paid Optional)",
        "model_name": "claude-sonnet-4",
        "endpoint": "https://api.anthropic.com/v1",
        "api_key_masked": "",
        "priority": 5,
        "token_budget": 200000,
        "tokens_used": 0,
        "rate_limit_rpm": 20,
        "fallback_provider_id": "openrouter",
        "enabled": 0,
        "allowed_for_confidential_data": 1,
        "estimated_cost_per_1k_tokens_egp": 0.12,
    },
    {
        "provider_id": "openrouter",
        "display_name": "OpenRouter (Multi-Model Gateway)",
        "model_name": "google/gemini-2.5-flash",
        "endpoint": "https://openrouter.ai/api/v1",
        "api_key_masked": "",
        "priority": 6,
        "token_budget": 500000,
        "tokens_used": 0,
        "rate_limit_rpm": 20,
        "fallback_provider_id": "local_ollama",
        "enabled": 0,
        "allowed_for_confidential_data": 0,
        "estimated_cost_per_1k_tokens_egp": 0.01,
    },
    {
        "provider_id": "local_ollama",
        "display_name": "Approved Local Model (Ollama / vLLM)",
        "model_name": "qwen2.5:7b-instruct",
        "endpoint": "http://127.0.0.1:11434/v1",
        "api_key_masked": "LOCAL_NO_KEY",
        "priority": 7,
        "token_budget": 10000000,
        "tokens_used": 0,
        "rate_limit_rpm": 120,
        "fallback_provider_id": None,
        "enabled": 0,
        "allowed_for_confidential_data": 1,
        "estimated_cost_per_1k_tokens_egp": 0.0,
    },
]


def seed_default_providers(conn: sqlite3.Connection) -> None:
    now = now_cairo_iso()
    for p in DEFAULT_PROVIDERS:
        conn.execute(
            """
            INSERT OR IGNORE INTO ai_providers (
                provider_id, display_name, model_name, endpoint, api_key_masked,
                priority, token_budget, tokens_used, rate_limit_rpm, fallback_provider_id,
                enabled, allowed_for_confidential_data, estimated_cost_per_1k_tokens_egp, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                p["provider_id"],
                p["display_name"],
                p["model_name"],
                p["endpoint"],
                p["api_key_masked"],
                p["priority"],
                p["token_budget"],
                p["tokens_used"],
                p["rate_limit_rpm"],
                p["fallback_provider_id"],
                p["enabled"],
                p["allowed_for_confidential_data"],
                p["estimated_cost_per_1k_tokens_egp"],
                now,
            ),
        )


def list_providers(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM ai_providers ORDER BY priority ASC").fetchall()
    return [dict(r) for r in rows]


def upsert_provider(conn: sqlite3.Connection, payload: dict[str, Any]) -> dict[str, Any]:
    now = now_cairo_iso()
    existing = conn.execute(
        "SELECT api_key_masked, tokens_used, estimated_cost_per_1k_tokens_egp FROM ai_providers WHERE provider_id = ?",
        (payload["provider_id"],),
    ).fetchone()
    raw_key = payload.get("api_key")
    if raw_key:
        masked = mask_secret(raw_key)
    elif existing:
        masked = existing["api_key_masked"]
    else:
        masked = ""

    tokens_used = int(existing["tokens_used"]) if existing else 0
    cost_rate = float(existing["estimated_cost_per_1k_tokens_egp"]) if existing else 0.01

    conn.execute(
        """
        INSERT INTO ai_providers (
            provider_id, display_name, model_name, endpoint, api_key_masked,
            priority, token_budget, tokens_used, rate_limit_rpm, fallback_provider_id,
            enabled, allowed_for_confidential_data, estimated_cost_per_1k_tokens_egp, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(provider_id) DO UPDATE SET
            display_name = excluded.display_name,
            model_name = excluded.model_name,
            endpoint = excluded.endpoint,
            api_key_masked = excluded.api_key_masked,
            priority = excluded.priority,
            token_budget = excluded.token_budget,
            rate_limit_rpm = excluded.rate_limit_rpm,
            fallback_provider_id = excluded.fallback_provider_id,
            enabled = excluded.enabled,
            allowed_for_confidential_data = excluded.allowed_for_confidential_data,
            updated_at = excluded.updated_at
        """,
        (
            payload["provider_id"],
            payload["display_name"],
            payload["model_name"],
            payload["endpoint"],
            masked,
            int(payload["priority"]),
            int(payload["token_budget"]),
            tokens_used,
            int(payload["rate_limit_rpm"]),
            payload.get("fallback_provider_id"),
            1 if payload.get("enabled", True) else 0,
            1 if payload.get("allowed_for_confidential_data", False) else 0,
            cost_rate,
            now,
        ),
    )
    log_event(
        conn,
        "ai_provider.updated",
        "EMP-002",
        "A",
        {"provider_id": payload["provider_id"], "model_name": payload["model_name"], "key_masked": masked},
    )
    row = conn.execute("SELECT * FROM ai_providers WHERE provider_id = ?", (payload["provider_id"],)).fetchone()
    return dict(row)


def select_provider_for_task(
    conn: sqlite3.Connection,
    complexity: str = "simple",
    confidential: bool = False,
    estimated_tokens: int = 800,
) -> dict[str, Any]:
    """Route tasks to the most economical eligible provider with quota & privacy protection."""
    providers = list_providers(conn)
    candidates = [p for p in providers if int(p["enabled"]) == 1]

    if confidential:
        candidates = [p for p in candidates if int(p["allowed_for_confidential_data"]) == 1]
        if not candidates:
            raise RuntimeError(
                "CONFIDENTIAL_DATA_BLOCK: No enabled AI provider is approved for confidential customer data."
            )

    # Prefer economy model for simple tasks if available and within budget
    if complexity == "simple":
        candidates.sort(key=lambda p: (0 if "economy" in p["provider_id"] or "lite" in p["model_name"] else 1, p["priority"]))
    else:
        candidates.sort(key=lambda p: p["priority"])

    now_ts = time.time()
    for p in candidates:
        remaining = int(p["token_budget"]) - int(p["tokens_used"])
        if remaining < estimated_tokens:
            continue
        window = _RATE_WINDOWS[p["provider_id"]]
        while window and now_ts - window[0] > 60.0:
            window.popleft()
        if len(window) >= int(p["rate_limit_rpm"]):
            continue
        window.append(now_ts)
        return p

    raise RuntimeError(
        "QUOTA_OR_RATE_EXHAUSTED: All eligible AI providers exceeded approved token budgets or RPM limits. Task paused."
    )


def record_token_usage(
    conn: sqlite3.Connection,
    provider_id: str,
    employee_id: str,
    tokens: int,
) -> float:
    row = conn.execute(
        "SELECT estimated_cost_per_1k_tokens_egp, token_budget, tokens_used FROM ai_providers WHERE provider_id = ?",
        (provider_id,),
    ).fetchone()
    if not row:
        return 0.0
    cost_egp = round((tokens / 1000.0) * float(row["estimated_cost_per_1k_tokens_egp"]), 4)
    conn.execute(
        "UPDATE ai_providers SET tokens_used = tokens_used + ?, updated_at = ? WHERE provider_id = ?",
        (tokens, now_cairo_iso(), provider_id),
    )
    conn.execute(
        """
        UPDATE employees
        SET tokens_used = tokens_used + ?, ai_cost_egp = ROUND(ai_cost_egp + ?, 4), updated_at = ?
        WHERE id = ?
        """,
        (tokens, cost_egp, now_cairo_iso(), employee_id),
    )
    return cost_egp
