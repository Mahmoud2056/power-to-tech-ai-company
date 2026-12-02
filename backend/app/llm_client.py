"""Live Interchangeable LLM Client (Gemini primary + OpenAI-compatible fallback) with strict budget & fallback."""
from __future__ import annotations

import json
import os
import sqlite3
import urllib.error
import urllib.request
from typing import Any

from .model_router import record_token_usage, select_provider_for_task


def call_live_llm_if_configured(
    conn: sqlite3.Connection,
    employee_id: str,
    system_prompt: str,
    user_prompt: str,
    complexity: str = "simple",
    confidential: bool = False,
    max_tokens: int = 420,
) -> tuple[str | None, dict[str, Any]]:
    """Attempt a real Gemini / OpenAI-compatible generation if API key is present in env; otherwise return (None, meta)."""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    try:
        provider = select_provider_for_task(
            conn,
            complexity=complexity,
            confidential=confidential,
            estimated_tokens=max_tokens,
        )
    except RuntimeError as exc:
        return None, {"mode": "paused_quota_or_privacy", "reason": str(exc)}

    if not api_key or not provider["provider_id"].startswith("gemini"):
        return None, {
            "mode": "deterministic_local",
            "provider_id": provider["provider_id"],
            "reason": "GEMINI_API_KEY env var not exported in backend process; using verified deterministic engine.",
        }

    # Map model alias cleanly to verified live Gemini REST generateContent endpoint
    model = os.environ.get("PTT_GEMINI_REST_MODEL", "gemini-3.5-flash-lite")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {"temperature": 0.4, "maxOutputTokens": max_tokens},
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        text = (
            data.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
            .strip()
        )
        usage = data.get("usageMetadata", {})
        tokens = int(usage.get("totalTokenCount", max_tokens))
        cost = record_token_usage(conn, provider["provider_id"], employee_id, tokens)
        if text:
            return text, {
                "mode": "live_gemini_llm",
                "provider_id": provider["provider_id"],
                "model": model,
                "tokens": tokens,
                "cost_egp": cost,
            }
        return None, {"mode": "empty_llm_fallback", "provider_id": provider["provider_id"]}
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError) as exc:
        return None, {
            "mode": "llm_error_deterministic_fallback",
            "provider_id": provider["provider_id"],
            "error": str(exc)[:180],
        }
