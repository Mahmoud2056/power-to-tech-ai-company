"""Sales CRM, Lead Deduplication, Qualification, Consent & Lifecycle Engine (Sections 11, 13)."""
from __future__ import annotations

import json
import re
import sqlite3
import time
import uuid
from decimal import Decimal, InvalidOperation
from typing import Any
from urllib.parse import urlparse

from ..config import now_cairo_iso
from ..db import log_event
from ..models import ALLOWED_STAGE_TRANSITIONS, SALES_STAGES
from ..security import check_contact_eligibility, check_or_record_idempotency, check_outreach_compliance
from .finance import record_ledger_entry, validate_package_profitability


def compute_dedup_key(business_name: str, source_url: str, contact_value: str) -> str:
    """Normalize domain or name+contact into a canonical deduplication key."""
    parsed = urlparse(source_url.strip().lower())
    host = parsed.netloc.replace("www.", "").strip()
    if host and host not in ("facebook.com", "instagram.com", "elmenus.com", "talabat.com", "yellow.com.eg"):
        return f"domain:{host}"
    clean_name = re.sub(r"[^a-z0-9\u0600-\u06FF]+", "", business_name.strip().lower())
    clean_contact = re.sub(r"\s+", "", contact_value.strip().lower())
    return f"biz:{clean_name}:{clean_contact}"


def qualify_lead_score(industry: str, observable_issues: list[str], source_engine: str, source_verified: bool) -> tuple[int, str]:
    """EMP-007 Adam deterministic qualification score (0-100) + best-fit package recommendation."""
    score = 35
    if source_verified:
        score += 15
    if "Intent" in source_engine or "Inbound" in source_engine or "Analyzer" in source_engine:
        score += 20
    elif "Agency" in source_engine or "Revival" in source_engine:
        score += 18
    else:
        score += 10

    score += min(25, len(observable_issues) * 7)
    ind = industry.lower()
    if any(k in ind for k in ("clothing", "fashion", "streetwear", "beauty", "skincare", "retail", "store")):
        score += 5
        rec_pkg = "pkg_power_sales" if len(observable_issues) >= 3 else "pkg_power_growth"
    elif any(k in ind for k in ("agency", "marketing")):
        rec_pkg = "pkg_white_label_agency"
    elif any(k in ind for k in ("restaurant", "cafe", "food")):
        rec_pkg = "pkg_express_digital_menu" if len(observable_issues) <= 2 else "pkg_power_growth"
    elif any(k in ind for k in ("supermarket", "grocery")):
        rec_pkg = "pkg_power_sales"
    else:
        rec_pkg = "pkg_power_start"

    return min(100, score), rec_pkg


def _pick_fair_closer(conn: sqlite3.Connection) -> tuple[str, str]:
    """Assign leads fairly 50/50 between Ahmed (Consultative) and Rana (Value-Based)."""
    ahmed_cnt = conn.execute("SELECT COUNT(*) FROM leads WHERE assigned_closer_id = 'EMP-016'").fetchone()[0]
    rana_cnt = conn.execute("SELECT COUNT(*) FROM leads WHERE assigned_closer_id = 'EMP-017'").fetchone()[0]
    if ahmed_cnt <= rana_cnt:
        return "EMP-016", "consultative"
    return "EMP-017", "value_based"


def create_lead(conn: sqlite3.Connection, payload: dict[str, Any]) -> tuple[dict[str, Any], bool]:
    """Create deduplicated lead; returns (lead_dict, created_new)."""
    dedup_key = compute_dedup_key(payload["business_name"], payload["source_url"], payload["contact_value"])
    existing = conn.execute("SELECT * FROM leads WHERE dedup_key = ?", (dedup_key,)).fetchone()
    if existing:
        return _format_lead(existing), False

    issues = payload.get("observable_issues") or []
    score, rec_pkg = qualify_lead_score(
        payload["industry"],
        issues,
        payload.get("source_engine", "Engine B — Opportunity Discovery"),
        bool(payload.get("source_verified", True)),
    )
    closer_id, closer_strategy = _pick_fair_closer(conn)
    consent = payload.get("consent_status", "public_business_inquiry_pending_approval")
    has_inquiry = consent == "inbound_inquiry" and str(payload.get("source_engine", "")).lower().startswith("inbound ") and bool(issues)
    stage = "Qualified" if has_inquiry and score >= 60 else "Discovered"
    lead_id = f"LEAD-{uuid.uuid4().hex[:8].upper()}"
    now = now_cairo_iso()

    conn.execute(
        """
        INSERT INTO leads (
            id, business_name, dedup_key, industry, city, source_engine,
            source_url, source_date, source_verified, contact_channel, contact_value,
            consent_status, contact_eligible, suppressed, observable_issues_json,
            qualification_score, recommended_package_id, stage, assigned_hunter_id,
            assigned_closer_id, closer_strategy, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            lead_id,
            payload["business_name"],
            dedup_key,
            payload["industry"],
            payload.get("city", "Cairo"),
            payload.get("source_engine", "Engine B — Opportunity Discovery"),
            payload["source_url"],
            payload.get("source_date") or now[:10],
            1 if payload.get("source_verified", True) else 0,
            payload.get("contact_channel", "official_website_form"),
            payload["contact_value"],
            "inbound_inquiry" if has_inquiry else "opted_out" if consent == "opted_out" else "public_business_inquiry_pending_approval",
            json.dumps(issues, ensure_ascii=False),
            score,
            rec_pkg,
            stage,
            payload.get("assigned_hunter_id", "EMP-004"),
            closer_id,
            closer_strategy,
            payload.get("notes", ""),
            now,
            now,
        ),
    )
    log_event(
        conn,
        "lead.discovered",
        payload.get("assigned_hunter_id", "EMP-004"),
        "B",
        {"lead_id": lead_id, "business_name": payload["business_name"], "score": score, "closer": closer_id},
    )
    row = conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone()
    return _format_lead(row), True


def _format_lead(row: sqlite3.Row) -> dict[str, Any]:
    d = dict(row)
    d["observable_issues"] = json.loads(d.pop("observable_issues_json"))
    d["source_verified"] = bool(d["source_verified"])
    d["contact_eligible"] = bool(d["contact_eligible"])
    d["suppressed"] = bool(d["suppressed"])
    return d


def list_leads(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM leads ORDER BY qualification_score DESC, created_at DESC").fetchall()
    return [_format_lead(r) for r in rows]


def update_lead_consent(
    conn: sqlite3.Connection,
    lead_id: str,
    consent_status: str,
    suppressed: bool,
    suppression_reason: str | None = None,
) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone()
    if not row:
        raise KeyError(f"Lead not found: {lead_id}")

    is_suppressed = 1 if (suppressed or consent_status == "opted_out") else 0
    contact_eligible = 0  # UI flags never create verified consent evidence.
    now = now_cairo_iso()
    conn.execute(
        """
        UPDATE leads
        SET consent_status = ?, suppressed = ?, suppression_reason = ?, contact_eligible = ?, updated_at = ?
        WHERE id = ?
        """,
        (consent_status, is_suppressed, suppression_reason, contact_eligible, now, lead_id),
    )
    if is_suppressed:
        conn.execute("UPDATE verified_contact_permissions SET withdrawn_ms = max(captured_ms, ?) WHERE lead_id = ? AND withdrawn_ms IS NULL",
                     (int(time.time() * 1000), lead_id))
        # Immediately cancel any pending outreach drafts for opted-out leads
        conn.execute(
            "UPDATE outreach_queue SET status = 'blocked_compliance', compliance_notes = 'Suppressed/Opt-out applied', updated_at = ? WHERE lead_id = ? AND status = 'pending_review'",
            (now, lead_id),
        )
    log_event(
        conn,
        "lead.consent_updated",
        "EMP-029",
        "G",
        {"lead_id": lead_id, "consent_status": consent_status, "suppressed": bool(is_suppressed)},
    )
    return _format_lead(conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone())


def transition_lead_stage(
    conn: sqlite3.Connection,
    lead_id: str,
    target_stage: str,
    payment_verified: bool = False,
    payment_reference: str | None = None,
) -> dict[str, Any]:
    if target_stage not in SALES_STAGES:
        raise ValueError(f"Invalid sales stage: {target_stage}")
    row = conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone()
    if not row:
        raise KeyError(f"Lead not found: {lead_id}")

    current = row["stage"]
    allowed = ALLOWED_STAGE_TRANSITIONS.get(current, set())
    if target_stage not in allowed:
        raise ValueError(f"Illegal sales lifecycle transition: {current} -> {target_stage}. Allowed: {sorted(allowed)}")

    if target_stage in ("Verified Payment", "Onboarding", "Delivery", "Renewal"):
        paid = conn.execute(
            """SELECT 1 FROM proposals p JOIN verified_proposal_receipts r
            ON r.proposal_id=p.id AND r.reference=p.payment_reference
            WHERE p.lead_id=? AND p.payment_verified=1 AND r.consumed_at IS NOT NULL LIMIT 1""",
            (lead_id,),
        ).fetchone()
        if not paid:
            raise PermissionError("Verified and consumed finance evidence is required; request flags do not count.")

    conn.execute(
        "UPDATE leads SET stage = ?, updated_at = ? WHERE id = ?",
        (target_stage, now_cairo_iso(), lead_id),
    )
    log_event(
        conn,
        "lead.stage_changed",
        row["assigned_closer_id"],
        "D",
        {"lead_id": lead_id, "from": current, "to": target_stage, "payment_ref": payment_reference},
    )
    return _format_lead(conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone())


def queue_outreach(
    conn: sqlite3.Connection,
    lead_id: str,
    employee_id: str,
    channel: str,
    message_ar: str,
    personalized_reason: str,
    idempotency_key: str | None = None,
) -> dict[str, Any]:
    idem = idempotency_key or f"outreach:{lead_id}:{channel}"
    prior = check_or_record_idempotency(conn, idem, "queue_outreach")
    if prior:
        return {**prior, "idempotent_replay": True}

    lead = conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone()
    if not lead:
        raise KeyError(f"Lead not found: {lead_id}")

    ok, compliance_note = check_outreach_compliance(conn, lead, message_ar, channel)
    outreach_id = f"OUT-{uuid.uuid4().hex[:8].upper()}"
    now = now_cairo_iso()
    status = "pending_review" if ok else "blocked_compliance"

    conn.execute(
        """
        INSERT INTO outreach_queue (
            id, lead_id, employee_id, channel, message_ar, personalized_reason,
            compliance_checked, compliance_notes, qa_checked, founder_approved,
            status, idempotency_key, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
        """,
        (
            outreach_id,
            lead_id,
            employee_id,
            channel,
            message_ar,
            personalized_reason,
            1 if ok else 0,
            compliance_note,
            1 if ok else 0,
            status,
            idem,
            now,
            now,
        ),
    )
    record = dict(conn.execute("SELECT * FROM outreach_queue WHERE id = ?", (outreach_id,)).fetchone())
    check_or_record_idempotency(conn, idem, "queue_outreach", record)
    log_event(
        conn,
        "outreach.queued" if ok else "outreach.blocked_by_reem",
        "EMP-029" if not ok else employee_id,
        "G" if not ok else "D",
        {"outreach_id": outreach_id, "lead_id": lead_id, "status": status, "notes": compliance_note},
    )
    if not ok:
        raise PermissionError(compliance_note)
    return record


def approve_outreach(conn: sqlite3.Connection, outreach_id: str, approve: bool) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM outreach_queue WHERE id = ?", (outreach_id,)).fetchone()
    if not row:
        raise KeyError(f"Outreach not found: {outreach_id}")
    lead = conn.execute("SELECT * FROM leads WHERE id = ?", (row["lead_id"],)).fetchone()
    if approve:
        eligible, reason = check_contact_eligibility(lead, row["channel"], conn=conn)
        if not eligible:
            raise PermissionError(reason)
        new_status = "approved"
    else:
        new_status = "rejected"

    conn.execute(
        "UPDATE outreach_queue SET founder_approved = ?, status = ?, updated_at = ? WHERE id = ?",
        (1 if approve else 0, new_status, now_cairo_iso(), outreach_id),
    )
    log_event(
        conn,
        "outreach.founder_decision",
        "FOUNDER",
        "D",
        {"outreach_id": outreach_id, "approved": approve},
    )
    return dict(conn.execute("SELECT * FROM outreach_queue WHERE id = ?", (outreach_id,)).fetchone())


def create_proposal(
    conn: sqlite3.Connection,
    lead_id: str,
    package_id: str,
    closer_id: str = "EMP-016",
    discount_pct: float = 0.0,
) -> dict[str, Any]:
    lead = conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone()
    if not lead:
        raise KeyError(f"Lead not found: {lead_id}")
    pkg = conn.execute("SELECT * FROM service_packages WHERE id = ?", (package_id,)).fetchone()
    if not pkg:
        raise KeyError(f"Service package not found: {package_id}")
    if int(pkg["delivery_ready_tested"]) != 1:
        raise PermissionError("Section 09 invariant: Activate and sell services only after delivery-readiness testing.")

    margin_check = validate_package_profitability(
        float(pkg["monthly_price_egp"]),
        float(pkg["direct_delivery_cost_egp"]),
        discount_pct=discount_pct,
    )
    if not margin_check["approved"]:
        raise PermissionError(margin_check["reason"])

    monthly = margin_check["effective_price_egp"]
    setup = float(pkg["setup_fee_egp"])
    total = round(monthly + setup, 2)
    prop_id = f"PROP-{uuid.uuid4().hex[:8].upper()}"
    now = now_cairo_iso()

    conn.execute(
        """
        INSERT INTO proposals (
            id, lead_id, package_id, monthly_amount_egp, setup_fee_egp,
            total_invoice_egp, status, payment_verified, closer_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'draft', 0, ?, ?, ?)
        """,
        (prop_id, lead_id, package_id, monthly, setup, total, closer_id, now, now),
    )
    log_event(
        conn,
        "proposal.created",
        closer_id,
        "D",
        {"proposal_id": prop_id, "lead_id": lead_id, "total_invoice_egp": total, "margin_pct": margin_check["contribution_margin_pct"]},
    )
    return {
        **dict(conn.execute("SELECT * FROM proposals WHERE id = ?", (prop_id,)).fetchone()),
        "profitability_check": margin_check,
    }


def verify_payment(
    conn: sqlite3.Connection,
    proposal_id: str,
    amount_egp: float,
    payment_reference: str,
    is_mock_test: bool = False,
) -> dict[str, Any]:
    prop = conn.execute("SELECT * FROM proposals WHERE id = ?", (proposal_id,)).fetchone()
    if not prop:
        raise KeyError(f"Proposal not found: {proposal_id}")
    def piastres(value):
        try:
            amount = Decimal(str(value)) * 100
            return int(amount) if amount.is_finite() and amount == amount.to_integral_value() and 0 < amount <= 100_000_000_000 else None
        except (InvalidOperation, ValueError, OverflowError):
            return None

    requested = piastres(amount_egp)
    expected = piastres(prop["total_invoice_egp"])
    if requested is None or requested != expected:
        raise ValueError("The receipt amount must exactly match the proposal total in piastres.")
    if not isinstance(payment_reference, str) or not re.fullmatch(r"[A-Za-z0-9_.:/-]{4,120}", payment_reference):
        raise ValueError("Invalid receipt reference.")
    try:
        proof = conn.execute(
            "SELECT * FROM verified_proposal_receipts WHERE reference=? AND proposal_id=? AND amount_piastre=?",
            (payment_reference, proposal_id, requested),
        ).fetchone()
    except sqlite3.Error as exc:
        raise PermissionError("Verified finance evidence unavailable.") from exc
    if proof is None:
        raise PermissionError("No independently verified finance receipt matches the proposal.")
    if proof["environment"] != "sandbox":
        raise PermissionError("Production settlement reconciliation is not enabled in this legacy path.")
    if int(prop["payment_verified"]) == 1:
        if proof["consumed_at"] and prop["payment_reference"] == payment_reference:
            return dict(prop)
        raise PermissionError("Historical payment has no matching consumed finance evidence.")
    # This route accepts only sandbox evidence. Caller-supplied mock/paid flags never select an environment.
    is_mock_test = True
    amount_egp = requested / 100
    now = now_cairo_iso()
    consumed = conn.execute(
        "UPDATE verified_proposal_receipts SET consumed_at=? WHERE reference=? AND consumed_at IS NULL",
        (now, payment_reference),
    )
    if consumed.rowcount != 1:
        raise PermissionError("Finance receipt is already consumed or no longer available.")
    conn.execute(
        "UPDATE proposals SET status = 'paid_sandbox', payment_verified = 1, payment_reference = ?, updated_at = ? WHERE id = ?",
        (payment_reference, now, proposal_id),
    )
    conn.execute(
        "UPDATE leads SET stage = 'Verified Payment', updated_at = ? WHERE id = ?",
        (now, prop["lead_id"]),
    )
    pkg = conn.execute("SELECT code FROM service_packages WHERE id = ?", (prop["package_id"],)).fetchone()
    record_ledger_entry(
        conn,
        entry_type="collected_cash",
        amount_egp=amount_egp,
        note=f"Verified payment {payment_reference} for proposal {proposal_id} (advance collection before delivery completion).",
        customer_id=prop["lead_id"],
        employee_id=prop["closer_id"],
        service_code=pkg["code"] if pkg else prop["package_id"],
        verified=True,
        is_mock_test=is_mock_test,
    )
    if not is_mock_test:
        conn.execute(
            "UPDATE employees SET commercial_contribution_egp = ROUND(commercial_contribution_egp + ?, 2), updated_at = ? WHERE id = ?",
            (amount_egp, now, prop["closer_id"]),
        )
    log_event(
        conn,
        "payment.verified",
        "EMP-027",
        "G",
        {"proposal_id": proposal_id, "amount_egp": amount_egp, "reference": payment_reference, "is_mock_test": is_mock_test},
    )
    return dict(conn.execute("SELECT * FROM proposals WHERE id = ?", (proposal_id,)).fetchone())
