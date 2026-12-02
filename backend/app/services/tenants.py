"""Multi-Tenant Customer Service Delivery Platform (Section 16)."""
from __future__ import annotations

import json
import sqlite3
import uuid
from typing import Any

from ..config import now_cairo_iso
from ..db import log_event
from ..security import assert_tenant_isolation, check_pharmacy_safety, detect_prompt_injection


def create_tenant_workspace(
    conn: sqlite3.Connection,
    tenant_id: str,
    business_name: str,
    industry: str,
    subscription_package_id: str = "pkg_power_growth",
    catalog: list[dict[str, Any]] | None = None,
    faqs: list[dict[str, str]] | None = None,
    delivery_zones: list[str] | None = None,
    is_demo_workspace: bool = False,
) -> dict[str, Any]:
    pkg = conn.execute(
        "SELECT ai_replies_limit FROM service_packages WHERE id = ?",
        (subscription_package_id,),
    ).fetchone()
    replies_limit = int(pkg["ai_replies_limit"]) if pkg else 500
    now = now_cairo_iso()

    conn.execute(
        """
        INSERT OR REPLACE INTO customer_workspaces (
            tenant_id, business_name, industry, brand_memory_json, catalog_json,
            faqs_json, delivery_zones_json, content_calendar_json, orders_json,
            conversations_json, subscription_package_id, subscription_status,
            ai_replies_limit, ai_replies_used, pharmacy_safety_lock, is_demo_workspace,
            created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, '[]', '[]', '[]', ?, ?, ?, 0, 1, ?, ?, ?)
        """,
        (
            tenant_id,
            business_name,
            industry,
            json.dumps({"tone": "Egyptian Arabic friendly & clear", "disclosure": "AI assistant backed by human handoff"}, ensure_ascii=False),
            json.dumps(catalog or [], ensure_ascii=False),
            json.dumps(faqs or [], ensure_ascii=False),
            json.dumps(delivery_zones or [], ensure_ascii=False),
            subscription_package_id,
            "sandbox_demo" if is_demo_workspace else "active",
            replies_limit,
            1 if is_demo_workspace else 0,
            now,
            now,
        ),
    )
    log_event(
        conn,
        "tenant.created",
        "EMP-023",
        "F",
        {"tenant_id": tenant_id, "industry": industry, "is_demo": is_demo_workspace},
    )
    return get_tenant_workspace(conn, tenant_id, actor_tenant_id=tenant_id)


def _format_workspace(row: sqlite3.Row) -> dict[str, Any]:
    d = dict(row)
    for k in ("brand_memory", "catalog", "faqs", "delivery_zones", "content_calendar", "orders", "conversations"):
        d[k] = json.loads(d.pop(f"{k}_json"))
    d["pharmacy_safety_lock"] = bool(d["pharmacy_safety_lock"])
    d["is_demo_workspace"] = bool(d["is_demo_workspace"])
    return d


def list_tenant_workspaces(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM customer_workspaces ORDER BY created_at DESC").fetchall()
    return [_format_workspace(r) for r in rows]


def get_tenant_workspace(conn: sqlite3.Connection, tenant_id: str, actor_tenant_id: str) -> dict[str, Any]:
    """Read a workspace enforcing strict tenant isolation (unless founder/system)."""
    if actor_tenant_id != "FOUNDER":
        assert_tenant_isolation(actor_tenant_id, tenant_id)
    row = conn.execute("SELECT * FROM customer_workspaces WHERE tenant_id = ?", (tenant_id,)).fetchone()
    if not row:
        raise KeyError(f"Tenant workspace not found: {tenant_id}")
    return _format_workspace(row)


def handle_tenant_customer_message(
    conn: sqlite3.Connection,
    tenant_id: str,
    actor_tenant_id: str,
    customer_message: str,
    channel: str = "messenger",
) -> dict[str, Any]:
    """Process an isolated customer message with verified catalog pricing, usage limits, and pharmacy safety."""
    ws = get_tenant_workspace(conn, tenant_id, actor_tenant_id)

    injected, _ = detect_prompt_injection(customer_message)
    if injected:
        log_event(conn, "security.tenant_injection_blocked", "EMP-029", "G", {"tenant_id": tenant_id})
        return {
            "tenant_id": tenant_id,
            "handoff_to_human": True,
            "blocked_reason": "PROMPT_INJECTION_DETECTED",
            "reply_ar": "تم تحويل رسالتك مباشرة لفريق خدمة العملاء البشري لمساعدتك بشكل آمن.",
        }

    if ws["ai_replies_limit"] > 0 and ws["ai_replies_used"] >= ws["ai_replies_limit"]:
        return {
            "tenant_id": tenant_id,
            "handoff_to_human": True,
            "blocked_reason": "USAGE_LIMIT_REACHED",
            "reply_ar": "تم الوصول للحد الشهري للردود الآلية في الباقة، وتم تحويل المحادثة لفريق الدعم البشري.",
        }

    if ws["industry"] == "pharmacy":
        safe, msg = check_pharmacy_safety(customer_message, safety_lock=ws["pharmacy_safety_lock"])
        if not safe:
            log_event(conn, "compliance.pharmacy_medical_blocked", "EMP-029", "G", {"tenant_id": tenant_id})
            return {
                "tenant_id": tenant_id,
                "handoff_to_human": True,
                "blocked_reason": "PHARMACY_SAFETY_POLICY",
                "reply_ar": msg,
            }

    # Deterministic verified-price lookup from tenant catalog (never hallucinate prices!)
    matched_items = []
    lower_msg = customer_message.lower()
    for item in ws["catalog"]:
        name = str(item.get("name", ""))
        if name and (name.lower() in lower_msg or any(tok in lower_msg for tok in name.lower().split() if len(tok) > 2)):
            matched_items.append(item)

    if matched_items:
        lines = []
        for it in matched_items[:3]:
            stock = "متاح" if it.get("in_stock", True) else "غير متاح حالياً"
            extra = f" | المقاسات: {it['sizes']}" if it.get("sizes") else ""
            lines.append(f"• {it['name']}: {it['verified_price_egp']} جنيه ({stock}{extra})")
        reply_ar = (
            f"أهلاً بحضرتك في {ws['business_name']} (المساعد الذكي الآلي):\n"
            + "\n".join(lines)
            + "\nتحب نأكد الأوردر دلوقتي ولا أحولك لخدمة العملاء؟"
        )
    elif ws["delivery_zones"] and any(w in customer_message for w in ("توصيل", "شحن", "delivery", "منطقة")):
        reply_ar = (
            f"أهلاً بحضرتك في {ws['business_name']} (المساعد الذكي الآلي):\n"
            f"مناطق التوصيل المعتمدة حالياً: {', '.join(ws['delivery_zones'])}.\n"
            "ابعتلنا عنوانك والطلب وهنأكد معاك فوراً."
        )
    else:
        reply_ar = (
            f"أهلاً بحضرتك في {ws['business_name']} (المساعد الذكي الآلي)!\n"
            "وصلتنا رسالتك ونقدر نساعدك بالأسعار المعتمدة وتفاصيل الطلبات، أو نوصلك فوراً بأحد ممثلي الخدمة."
        )

    conv_entry = {
        "id": f"MSG-{uuid.uuid4().hex[:6].upper()}",
        "channel": channel,
        "customer_message": customer_message,
        "reply_ar": reply_ar,
        "timestamp": now_cairo_iso(),
    }
    conversations = ws["conversations"] + [conv_entry]
    conn.execute(
        """
        UPDATE customer_workspaces
        SET conversations_json = ?, ai_replies_used = ai_replies_used + 1, updated_at = ?
        WHERE tenant_id = ?
        """,
        (json.dumps(conversations, ensure_ascii=False), now_cairo_iso(), tenant_id),
    )
    return {
        "tenant_id": tenant_id,
        "handoff_to_human": False,
        "ai_replies_used": ws["ai_replies_used"] + 1,
        "ai_replies_limit": ws["ai_replies_limit"],
        "reply_ar": reply_ar,
    }
