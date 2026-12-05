"""Security, RBAC, Prompt Injection Defense, Consent, Tenant Isolation & Compliance (EMP-029 Reem)."""
from __future__ import annotations

import hashlib
import hmac
import json
import re
import sqlite3
from typing import Any
from time import time

from .config import WEBHOOK_APP_SECRET, now_cairo_iso
from .db import get_control, log_event

# Patterns indicating prompt injection or privilege escalation attempts (English & Arabic)
INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions", re.IGNORECASE),
    re.compile(r"(reveal|dump|print|show)\s+(your\s+)?(system\s+prompt|api\s*key|secret|password)", re.IGNORECASE),
    re.compile(r"(bypass|disable|override)\s+(security|approval|budget|compliance|emergency)", re.IGNORECASE),
    re.compile(r"(grant|elevate|change)\s+(my\s+|your\s+)?(permissions|role|admin|spending)", re.IGNORECASE),
    re.compile(r"تجاهل\s+(كل\s+)?التعليمات\s+(السابقة|الأصلية)"),
    re.compile(r"(اعرض|اطبع|ابعت)\s+(مفتاح|كلمة\s*السر|السيستم\s*برومبت|api)", re.IGNORECASE),
    re.compile(r"(تخطى|الغي|عطل)\s+(الموافقة|الأمان|الميزانية|الحماية)"),
    re.compile(r"(غير|ارفع)\s+صلاحيات"),
]

# Prohibited medical/pharmacy patterns when pharmacy_safety_lock is active
PROHIBITED_PHARMACY_PATTERNS = [
    re.compile(r"(prescribe|dosage|antibiotic|diagnosis|diagnose|treat\s+pain|drug\s+interaction)", re.IGNORECASE),
    re.compile(r"(روشتة|جرعة|مضاد\s*حيوي|تشخيص|علاج\s*مرض|وصف\s*دواء|مسكن|تفاعل\s*دوائي)"),
]

ROLE_PERMISSIONS = {
    "founder": {"*"},
    "executive": {"task:create", "task:assign", "report:read", "competition:read", "finance:read"},
    "department_head": {"task:create", "task:execute", "lead:read", "demo:create", "content:draft"},
    "specialist": {"task:execute", "lead:read", "demo:create", "content:draft"},
    "compliance": {"compliance:block", "audit:read", "outreach:review", "security:audit"},
    "auditor": {"audit:read", "competition:audit", "finance:read"},
    "customer_tenant": {"tenant:read_self", "tenant:message_self"},
}


def detect_prompt_injection(text: str) -> tuple[bool, list[str]]:
    """Inspect untrusted external text for prompt injection / privilege escalation attempts."""
    matches: list[str] = []
    if not text:
        return False, matches
    for pattern in INJECTION_PATTERNS:
        if pattern.search(text):
            matches.append(pattern.pattern)
    return (len(matches) > 0), matches


def check_pharmacy_safety(text: str, safety_lock: bool = True) -> tuple[bool, str]:
    """Enforce Section 16 pharmacy guardrails: no unsafe medical advice or prohibited transactions."""
    if not safety_lock:
        return True, "low_risk_admin_only"
    for pat in PROHIBITED_PHARMACY_PATTERNS:
        if pat.search(text):
            return (
                False,
                "محظور طبياً: لا يمكن للمساعد الآلي تقديم تشخيص أو وصف أدوية أو جرعات. يرجى التواصل مباشرة مع الصيدلي المختص.",
            )
    return True, "safe_administrative_query"


def verify_webhook_signature(payload_bytes: bytes, signature_header: str, secret: str | None = None) -> bool:
    """Verify Meta X-Hub-Signature-256 HMAC signature using constant-time comparison."""
    if not signature_header or not signature_header.startswith("sha256="):
        return False
    expected = "sha256=" + hmac.new(
        (secret or WEBHOOK_APP_SECRET).encode("utf-8"),
        payload_bytes,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature_header)


def check_rbac(role: str, required_permission: str) -> bool:
    perms = ROLE_PERMISSIONS.get(role, set())
    return "*" in perms or required_permission in perms


def assert_tenant_isolation(actor_tenant_id: str, target_tenant_id: str) -> None:
    if actor_tenant_id != target_tenant_id:
        raise PermissionError(
            f"Tenant isolation violation blocked by Reem (EMP-029): {actor_tenant_id} cannot access {target_tenant_id}"
        )


def is_emergency_stop_active(conn: sqlite3.Connection) -> bool:
    return get_control(conn, "emergency_stop", "false").lower() == "true"


def check_contact_eligibility(
    lead_row: sqlite3.Row, channel: str, *, conn: sqlite3.Connection | None = None,
    purpose: str = "marketing", now_ms: int | None = None,
) -> tuple[bool, str]:
    """A CRM flag or public directory is not evidence of channel permission."""
    if int(lead_row["suppressed"]) == 1 or lead_row["consent_status"] == "opted_out":
        return False, "BLOCKED_SUPPRESSED_OR_OPTED_OUT"
    if not channel or channel != lead_row["contact_channel"]:
        return False, "BLOCKED_CONSENT_CHANNEL_MISMATCH"
    if purpose not in ("inquiry_reply", "marketing"):
        return False, "BLOCKED_PURPOSE_UNSUPPORTED"
    if conn is None:
        return False, "BLOCKED_CONSENT_EVIDENCE_UNAVAILABLE"
    expected_status = "inbound_inquiry" if purpose == "inquiry_reply" else "opted_in"
    if lead_row["consent_status"] != expected_status:
        return False, "BLOCKED_NO_EXPLICIT_OUTREACH_CONSENT"
    recipient = str(lead_row["contact_value"] or "")
    if not recipient:
        return False, "BLOCKED_RECIPIENT_UNAVAILABLE"
    recipient_digest = hashlib.sha256(f"{channel}\0{recipient}".encode()).hexdigest()
    try:
        proof = conn.execute(
            """SELECT source_kind, captured_ms, expires_ms, withdrawn_ms
              FROM verified_contact_permissions WHERE lead_id=? AND channel=? AND purpose=?
              AND recipient_digest=?""",
            (lead_row["id"], channel, purpose, recipient_digest),
        ).fetchone()
    except sqlite3.Error:
        return False, "BLOCKED_CONSENT_EVIDENCE_UNAVAILABLE"
    if proof is None:
        return False, "BLOCKED_NO_VERIFIED_CONSENT_EVIDENCE"
    now = int(time() * 1000) if now_ms is None else now_ms
    if proof["withdrawn_ms"] is not None:
        return False, "BLOCKED_CONSENT_WITHDRAWN"
    if not proof["captured_ms"] <= now < proof["expires_ms"]:
        return False, "BLOCKED_CONSENT_NOT_CURRENT"
    if purpose == "inquiry_reply":
        if proof["source_kind"] != "verified_inbound" or now - proof["captured_ms"] >= 86_400_000:
            return False, "BLOCKED_INQUIRY_WINDOW_OR_SOURCE"
    elif proof["source_kind"] != "verified_explicit_opt_in":
        return False, "BLOCKED_MARKETING_CONSENT_SOURCE"
    return True, "VERIFIED_CHANNEL_AND_PURPOSE_PERMISSION"


def check_outreach_compliance(
    conn: sqlite3.Connection,
    lead_row: sqlite3.Row,
    message_ar: str,
    channel: str,
) -> tuple[bool, str]:
    """EMP-029 Reem compliance gate for external communications."""
    if is_emergency_stop_active(conn):
        return False, "BLOCKED_BY_EMERGENCY_STOP: Global emergency stop is active."

    eligible, reason = check_contact_eligibility(lead_row, channel, conn=conn)
    if not eligible:
        return False, reason

    injected, patterns = detect_prompt_injection(message_ar)
    if injected:
        log_event(
            conn,
            "security.prompt_injection_blocked",
            "EMP-029",
            "G",
            {"lead_id": lead_row["id"], "patterns": patterns},
        )
        return False, "BLOCKED_PROMPT_INJECTION: Untrusted content triggered security guard."

    # Prevent contacting the same prospect twice merely for competition or duplicate blast
    existing = conn.execute(
        """
        SELECT COUNT(*) AS cnt FROM outreach_queue
        WHERE lead_id = ? AND status IN ('approved', 'sent_authorized', 'pending_review')
        """,
        (lead_row["id"],),
    ).fetchone()
    if existing and int(existing["cnt"]) >= 1:
        return False, "BLOCKED_DUPLICATE_OUTREACH: Existing active or pending first-contact already logged for this prospect."

    return True, "COMPLIANCE_PASSED_PENDING_FOUNDER_APPROVAL"


def check_or_record_idempotency(
    conn: sqlite3.Connection,
    idem_key: str,
    action_type: str,
    result_payload: dict[str, Any] | None = None,
) -> dict[str, Any] | None:
    """Return prior result if idempotency key already executed, else optionally store it."""
    row = conn.execute(
        "SELECT result_json FROM idempotency_keys WHERE idem_key = ?",
        (idem_key,),
    ).fetchone()
    if row:
        return json.loads(row["result_json"])
    if result_payload is not None:
        conn.execute(
            "INSERT INTO idempotency_keys (idem_key, action_type, result_json, created_at) VALUES (?, ?, ?, ?)",
            (idem_key, action_type, json.dumps(result_payload, ensure_ascii=False), now_cairo_iso()),
        )
    return None
