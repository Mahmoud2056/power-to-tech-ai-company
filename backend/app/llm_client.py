"""Live Interchangeable LLM Client (Gemini 4 Hydrogen primary -> Gemini 3 Flash -> 3.5 Flash Lite) with budget guard."""
from __future__ import annotations

import json
import os
import sqlite3
import urllib.error
import urllib.request
from typing import Any

from .model_router import record_token_usage, select_provider_for_task

SMART_GEMINI_CASCADE = ["gemini-4-hydrogen", "gemini-3-flash-preview", "gemini-3.5-flash-lite"]


def call_live_llm_if_configured(
    conn: sqlite3.Connection,
    employee_id: str,
    system_prompt: str,
    user_prompt: str,
    complexity: str = "simple",
    confidential: bool = False,
    max_tokens: int = 900,
) -> tuple[str | None, dict[str, Any]]:
    """Attempt real Gemini generation across newest models if GEMINI_API_KEY is present; otherwise deterministic fallback."""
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

    override = os.environ.get("PTT_GEMINI_REST_MODEL", "").strip()
    cascade = [override] + [m for m in SMART_GEMINI_CASCADE if m != override] if override else SMART_GEMINI_CASCADE
    last_err = ""

    for model in cascade:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        gen_cfg: dict[str, Any] = {"temperature": 0.45, "maxOutputTokens": max(max_tokens, 1600)}
        if "lite" not in model:
            gen_cfg["thinkingConfig"] = {"thinkingBudget": 128}
        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": gen_cfg,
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
            cand = data.get("candidates", [{}])[0]
            finish_reason = cand.get("finishReason", "")
            parts = cand.get("content", {}).get("parts", [])
            text = "\n".join(str(p.get("text", "")).strip() for p in parts if not p.get("thought") and p.get("text")).strip()
            if text and not (finish_reason == "MAX_TOKENS" and len(text) < 280):
                usage = data.get("usageMetadata", {})
                tokens = int(usage.get("totalTokenCount", max_tokens))
                cost = record_token_usage(conn, provider["provider_id"], employee_id, tokens)
                return text, {
                    "mode": "live_gemini_llm",
                    "provider_id": provider["provider_id"],
                    "model": model,
                    "tokens": tokens,
                    "cost_egp": cost,
                }
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError) as exc:
            last_err = str(exc)[:180]
            continue

    return None, {
        "mode": "llm_error_deterministic_fallback",
        "provider_id": provider["provider_id"],
        "error": last_err,
    }
