"""Official External Integrations — Meta Graph API v22.0, WhatsApp Business Cloud API, Founder Telegram Control Center & Gemini Voice Abstraction (Sections 09, 12, 16, 22)."""
from __future__ import annotations

import hashlib
import json
import os
import sqlite3
import urllib.error
import urllib.parse
import urllib.request
import uuid
from typing import Any

from ..agents.orchestrator import dispatch_founder_command
from ..config import (
    META_GRAPH_API_VERSION,
    META_PAGE_ACCESS_TOKEN,
    META_PAGE_ID,
    META_VERIFY_TOKEN,
    TELEGRAM_BOT_TOKEN,
    TELEGRAM_FOUNDER_CHAT_ID,
    TELEGRAM_WEBHOOK_SECRET,
    WHATSAPP_CLOUD_ACCESS_TOKEN,
    WHATSAPP_CLOUD_PHONE_NUMBER_ID,
    now_cairo_iso,
)
from ..db import get_control, log_event, set_control
from ..security import check_or_record_idempotency, detect_prompt_injection, is_emergency_stop_active
from .audience_growth import get_audience_growth_dashboard, record_audience_snapshot
from .crm import create_lead
from .finance import get_financial_summary


def _http_json(url: str, method: str = "GET", payload: dict[str, Any] | None = None, headers: dict[str, str] | None = None) -> tuple[int, dict[str, Any]]:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"error": raw}
    except Exception as exc:
        return 599, {"error": str(exc)}


def get_integrations_status(conn: sqlite3.Connection) -> dict[str, Any]:
    meta_token = os.environ.get("META_PAGE_ACCESS_TOKEN", META_PAGE_ACCESS_TOKEN)
    wa_token = os.environ.get("WHATSAPP_CLOUD_ACCESS_TOKEN", WHATSAPP_CLOUD_ACCESS_TOKEN)
    wa_phone = os.environ.get("WHATSAPP_CLOUD_PHONE_NUMBER_ID", WHATSAPP_CLOUD_PHONE_NUMBER_ID)
    tg_token = os.environ.get("TELEGRAM_BOT_TOKEN", TELEGRAM_BOT_TOKEN)
    tg_chat = os.environ.get("TELEGRAM_FOUNDER_CHAT_ID", TELEGRAM_FOUNDER_CHAT_ID)
    gemini_key = os.environ.get("GEMINI_API_KEY", "")

    return {
        "checked_at": now_cairo_iso(),
        "meta_graph_api": {
            "api_version": META_GRAPH_API_VERSION,
            "page_id": META_PAGE_ID,
            "configured": bool(meta_token),
            "status": "authorized_ready" if meta_token else "requires_meta_page_access_token",
            "required_permissions": ["pages_manage_posts", "pages_read_engagement", "pages_show_list", "read_insights"],
            "docs_url": "https://developers.facebook.com/docs/graph-api/reference/page/feed/",
        },
        "whatsapp_cloud_api": {
            "api_version": META_GRAPH_API_VERSION,
            "phone_number_id_configured": bool(wa_phone),
            "configured": bool(wa_token and wa_phone),
            "webhook_endpoint": "/api/webhooks/whatsapp",
            "status": "authorized_ready" if (wa_token and wa_phone) else "webhook_ready_requires_outbound_token",
        },
        "telegram_founder_bot": {
            "configured": bool(tg_token and tg_chat),
            "webhook_endpoint": "/api/webhooks/telegram",
            "status": "authorized_ready" if (tg_token and tg_chat) else "webhook_ready_requires_bot_token",
        },
        "gemini_voice_and_ai": {
            "configured": bool(gemini_key),
            "live_model": "gemini-3.8-live",
            "tts_model": "gemini-3.8-flash-tts",
            "free_tier_tts_daily_limit": 10,
            "voice_fallback_chain": [
                "1. Gemini Live API (ephemeral token, when configured & within quota)",
                "2. Gemini TTS (quota-guarded server-side, 10 req/day free tier)",
                "3. Pre-rendered Studio Egyptian Arabic .m4a clips (zero API quota)",
                "4. Browser Web Speech API ar-EG + Push-to-Talk + Live Subtitles + Text Fallback",
            ],
        },
        "controls": {
            "emergency_stop": is_emergency_stop_active(conn),
            "operation_mode": get_control(conn, "operation_mode", "AUTOPILOT"),
            "publishing": get_control(conn, "control_publishing", "true") == "true",
            "sales": get_control(conn, "control_sales", "true") == "true",
            "research": get_control(conn, "control_research", "true") == "true",
            "video_production": get_control(conn, "control_video_production", "true") == "true",
            "external_communication": get_control(conn, "control_external_communication", "true") == "true",
        },
    }


# -------------------------------------------------------------------------
# 1. OFFICIAL META GRAPH API v22.0 PUBLISHING & INSIGHTS (Section 09)
# -------------------------------------------------------------------------
def publish_to_facebook_page(
    conn: sqlite3.Connection,
    message_ar: str,
    post_type: str = "text",
    media_url: str = "",
    content_id: str | None = None,
    idempotency_key: str | None = None,
) -> dict[str, Any]:
    if is_emergency_stop_active(conn):
        raise PermissionError("BLOCKED_BY_EMERGENCY_STOP: Publishing halted.")
    if get_control(conn, "control_publishing", "true").lower() != "true":
        raise PermissionError("BLOCKED_PUBLISHING_CONTROL: Publishing switch is paused.")
    if get_control(conn, "editorial_policy_approved", "true").lower() != "true":
        raise PermissionError("APPROVAL_REQUIRED: Initial editorial policy not approved by Founder.")

    injected, _ = detect_prompt_injection(message_ar)
    if injected:
        raise PermissionError("BLOCKED_PROMPT_INJECTION by Reem (EMP-029).")

    idem = idempotency_key or hashlib.sha256(f"{content_id}:{post_type}:{message_ar[:120]}".encode()).hexdigest()[:24]
    prior = check_or_record_idempotency(conn, f"fb_pub_{idem}", "meta_facebook_publish")
    if prior:
        return {**prior, "duplicate_prevented": True}

    token = os.environ.get("META_PAGE_ACCESS_TOKEN", META_PAGE_ACCESS_TOKEN)
    page_id = os.environ.get("META_PAGE_ID", META_PAGE_ID)
    now = now_cairo_iso()
    pub_id = f"PUB-{uuid.uuid4().hex[:8].upper()}"

    if not token:
        conn.execute(
            """
            INSERT INTO social_publications (
                id, content_id, platform, post_type, message_ar, media_url, status,
                idempotency_key, error_message, published_by_employee_id, created_at
            ) VALUES (?, ?, 'facebook', ?, ?, ?, 'requires_authorization', ?, ?, 'EMP-012', ?)
            """,
            (pub_id, content_id, post_type, message_ar, media_url, idem, "META_PAGE_ACCESS_TOKEN not configured", now),
        )
        return {
            "publication_id": pub_id,
            "status": "requires_authorization",
            "blocker": "META_PAGE_ACCESS_TOKEN is not set in environment/Cloudflare Secrets.",
            "authorization_steps_ar": [
                "افتح Meta for Developers وأنشئ App نوع Business لصفحة Power2Tech (ID: 146942974167044).",
                "أضف الصلاحيات الرسمية: pages_manage_posts و pages_read_engagement و read_insights.",
                "ولّد Long-Lived Page Access Token واضفه في Cloudflare Secrets باسم META_PAGE_ACCESS_TOKEN.",
            ],
        }

    # Real official Meta Graph API call (v22.0)
    if post_type == "image" and media_url:
        endpoint = f"https://graph.facebook.com/{META_GRAPH_API_VERSION}/{page_id}/photos"
        body = {"url": media_url, "caption": message_ar, "access_token": token}
    elif post_type in ("video", "reel") and media_url:
        endpoint = f"https://graph.facebook.com/{META_GRAPH_API_VERSION}/{page_id}/videos"
        body = {"file_url": media_url, "description": message_ar, "access_token": token}
    else:
        endpoint = f"https://graph.facebook.com/{META_GRAPH_API_VERSION}/{page_id}/feed"
        body = {"message": message_ar, "access_token": token}

    status_code, resp = _http_json(endpoint, method="POST", payload=body)
    if status_code in (200, 201) and (resp.get("id") or resp.get("post_id")):
        ext_id = str(resp.get("post_id") or resp.get("id"))
        pub_url = f"https://www.facebook.com/{ext_id}"
        conn.execute(
            """
            INSERT INTO social_publications (
                id, content_id, platform, post_type, message_ar, media_url, external_post_id,
                published_url, status, idempotency_key, published_by_employee_id, created_at, published_at
            ) VALUES (?, ?, 'facebook', ?, ?, ?, ?, ?, 'published', ?, 'EMP-012', ?, ?)
            """,
            (pub_id, content_id, post_type, message_ar, media_url, ext_id, pub_url, idem, now, now),
        )
        if content_id:
            conn.execute("UPDATE content_items SET published = 1 WHERE id = ?", (content_id,))
        res = {"publication_id": pub_id, "status": "published", "external_post_id": ext_id, "published_url": pub_url, "published_at": now}
        check_or_record_idempotency(conn, f"fb_pub_{idem}", "meta_facebook_publish", res)
        log_event(conn, "social.meta_published", "EMP-012", "C", res)
        return res

    err_msg = json.dumps(resp, ensure_ascii=False)[:400]
    conn.execute(
        """
        INSERT INTO social_publications (
            id, content_id, platform, post_type, message_ar, media_url, status,
            idempotency_key, error_message, published_by_employee_id, created_at
        ) VALUES (?, ?, 'facebook', ?, ?, ?, 'failed', ?, ?, 'EMP-012', ?)
        """,
        (pub_id, content_id, post_type, message_ar, media_url, idem, err_msg, now),
    )
    return {"publication_id": pub_id, "status": "failed", "http_status": status_code, "error": resp}


def fetch_meta_page_insights(conn: sqlite3.Connection) -> dict[str, Any]:
    """Fetch live follower count & Insights from official Meta Graph API when authorized, else report honest blocker."""
    token = os.environ.get("META_PAGE_ACCESS_TOKEN", META_PAGE_ACCESS_TOKEN)
    page_id = os.environ.get("META_PAGE_ID", META_PAGE_ID)
    if not token:
        dash = get_audience_growth_dashboard(conn)
        return {
            "status": "requires_authorization",
            "blocker": "META_PAGE_ACCESS_TOKEN not configured; returning stored verified baseline.",
            "baseline": dash["baseline"],
            "current": dash["current"],
            "generated_strategy_ar": dash["generated_strategy_ar"],
        }

    q = urllib.parse.urlencode({"fields": "name,followers_count,fan_count", "access_token": token})
    code, page_data = _http_json(f"https://graph.facebook.com/{META_GRAPH_API_VERSION}/{page_id}?{q}")
    if code != 200 or "followers_count" not in page_data:
        return {"status": "api_error", "http_status": code, "error": page_data}

    snap = record_audience_snapshot(
        conn,
        {
            "platform": "facebook",
            "page_id": page_id,
            "followers_count": int(page_data.get("followers_count", 0)),
            "data_source": "meta_graph_api_live",
            "notes_ar": f"Live Meta Graph {META_GRAPH_API_VERSION} fetch for {page_data.get('name', 'Power2Tech')}",
        },
    )
    return {"status": "synced_live", "snapshot": snap, "page_data": page_data}


# -------------------------------------------------------------------------
# 2. OFFICIAL WHATSAPP BUSINESS CLOUD API & MESSENGER SALES AUTOPILOT (Section 12)
# -------------------------------------------------------------------------
def handle_whatsapp_incoming(
    conn: sqlite3.Connection,
    wa_id: str,
    sender_name: str,
    message_text: str,
    channel: str = "whatsapp_cloud_api",
) -> dict[str, Any]:
    """Full Section 12 official inbound sales conversation flow (zero unsolicited bulk spam)."""
    now = now_cairo_iso()
    if is_emergency_stop_active(conn) or get_control(conn, "control_external_communication", "true").lower() != "true":
        return {"status": "blocked_by_control", "reply_ar": ""}

    # Respect opt-out immediately
    if any(k in message_text.lower() for k in ("stop", "unsubscribe", "إلغاء", "الغاء", "توقف", "مش مهتم")):
        conn.execute("UPDATE leads SET consent_status = 'opted_out', suppressed = 1, suppression_reason = 'Inbound opt-out' WHERE contact_value = ?", (wa_id,))
        log_event(conn, "whatsapp.opted_out", "EMP-029", "G", {"wa_id": wa_id})
        return {"status": "opted_out", "reply_ar": "تم تسجيل طلبك بإيقاف الرسائل فوراً بكل احترام. شكراً لوقتك."}

    injected, _ = detect_prompt_injection(message_text)
    if injected:
        log_event(conn, "whatsapp.injection_blocked", "EMP-029", "G", {"wa_id": wa_id})
        return {
            "status": "escalated_security",
            "reply_ar": "أهلاً بحضرتك في Power To Tech (مساعد ذكي). تم تحويل رسالتك مباشرة لفريق الإدارة البشري للمتابعة بأمان.",
        }

    # 1. Identify intent & business type
    low = message_text.lower()
    if any(k in low for k in ("سعر", "باقة", "بكام", "تكلفة", "price", "package")):
        intent = "pricing_inquiry"
    elif any(k in low for k in ("ديمو", "نموذج", "تجربة", "demo")):
        intent = "demo_request"
    elif any(k in low for k in ("شراكة", "وكالة", "white", "agency")):
        intent = "agency_partnership"
    else:
        intent = "business_automation_inquiry"

    if any(k in low for k in ("ملابس", "براند", "fashion", "هودي")):
        biz_type, pkg_id, pkg_text = "Clothing & Streetwear", "pkg_power_growth", "POWER GROWTH (1,999 ج.م/شهر + 750 تأسيس)"
    elif any(k in low for k in ("مطعم", "كافيه", "منيو", "restaurant")):
        biz_type, pkg_id, pkg_text = "Restaurant & Cafe", "pkg_power_sales", "POWER SALES (2,999 ج.م/شهر + 750 تأسيس)"
    elif any(k in low for k in ("صيدلية", "دواء", "pharmacy")):
        biz_type, pkg_id, pkg_text = "Pharmacy (Safe Admin Only)", "pkg_power_growth", "POWER GROWTH (1,999 ج.م/شهر مع قفل الأمان الطبي)"
    else:
        biz_type, pkg_id, pkg_text = "Egyptian SMB", "pkg_power_growth", "POWER GROWTH (1,999 ج.م/شهر + 750 تأسيس)"

    # 2. Fair rotation between Ahmed (EMP-016 Consultative) & Rana (EMP-017 Value-Based)
    existing_cnt = conn.execute("SELECT COUNT(*) FROM whatsapp_conversations").fetchone()[0]
    closer_id = "EMP-016" if existing_cnt % 2 == 0 else "EMP-017"
    closer_name = "أحمد" if closer_id == "EMP-016" else "رنا"

    # 3. Record/deduplicate inbound opted-in lead in CRM
    lead, _ = create_lead(
        conn,
        {
            "business_name": sender_name or f"WhatsApp Inquiry {wa_id[-4:]}",
            "industry": biz_type,
            "city": "Egypt",
            "source_engine": f"Inbound {channel}",
            "source_url": f"https://wa.me/{wa_id}",
            "contact_channel": channel,
            "contact_value": wa_id,
            "consent_status": "inbound_inquiry",
            "observable_issues": [f"Inbound inquiry: {message_text[:120]}"],
            "assigned_hunter_id": "EMP-004",
        },
    )

    # 4. Natural Egyptian Arabic response with transparent AI assistant disclosure (Section 04 & 12)
    if closer_id == "EMP-016":
        reply_ar = (
            f"أهلاً بحضرتك يا {sender_name or 'فندم'} في Power To Tech — معاكم {closer_name} (مساعد مبيعات بالذكاء الاصطناعي). "
            f"فهمت إن نشاطك في مجال ({biz_type}). أنسب بداية منظمة لمشروعك هي باقة {pkg_text} — بتشمل محتوى مصري وتصاميم وردود ذكية منظمة. "
            "تحب سلمى تجهزلك صفحة ديمو مجانية باسم مشروعك تشوفها بعينك قبل ما تقرر؟"
        )
    else:
        reply_ar = (
            f"أهلاً بحضرتك في Power To Tech — معاك {closer_name} (مساعد مبيعات بالذكاء الاصطناعي). "
            f"عشان نوفر عليك وقت ومجهود الردود والمحتوى لمشروعك ({biz_type}) بأقل تكلفة في مصر، برشحلك باقة {pkg_text} (توفير ضخم مقارنة بتعيين فريق كامل). "
            "ابعتلي اسم صفحتك ونجهزلك نموذج عملي مجاني خلال 24 ساعة!"
        )

    # 5. Send via official WhatsApp Cloud API if token configured; else cleanly record ready state
    wa_token = os.environ.get("WHATSAPP_CLOUD_ACCESS_TOKEN", WHATSAPP_CLOUD_ACCESS_TOKEN)
    wa_phone_id = os.environ.get("WHATSAPP_CLOUD_PHONE_NUMBER_ID", WHATSAPP_CLOUD_PHONE_NUMBER_ID)
    delivery_status = "recorded_outbound_requires_wa_token"
    if wa_token and wa_phone_id:
        code, _ = _http_json(
            f"https://graph.facebook.com/{META_GRAPH_API_VERSION}/{wa_phone_id}/messages",
            method="POST",
            payload={
                "messaging_product": "whatsapp",
                "to": wa_id,
                "type": "text",
                "text": {"body": reply_ar},
            },
            headers={"Authorization": f"Bearer {wa_token}"},
        )
        delivery_status = "sent_via_whatsapp_cloud_api" if code in (200, 201) else f"send_failed_http_{code}"

    conv_id = f"WAC-{uuid.uuid4().hex[:8].upper()}"
    conn.execute(
        """
        INSERT INTO whatsapp_conversations (
            id, wa_id, sender_name, channel, direction, message_text, reply_text,
            detected_intent, business_type, assigned_closer_id, recommended_package_id,
            lead_id, consent_status, ai_disclosed, delivery_status, created_at
        ) VALUES (?, ?, ?, ?, 'inbound', ?, ?, ?, ?, ?, ?, ?, 'inbound_inquiry', 1, ?, ?)
        """,
        (conv_id, wa_id, sender_name, channel, message_text, reply_ar, intent, biz_type, closer_id, pkg_id, lead["id"], delivery_status, now),
    )
    log_event(conn, "whatsapp.sales_handled", closer_id, "D", {"conv_id": conv_id, "lead_id": lead["id"], "intent": intent, "delivery": delivery_status})
    return {
        "conversation_id": conv_id,
        "lead_id": lead["id"],
        "detected_intent": intent,
        "business_type": biz_type,
        "assigned_closer_id": closer_id,
        "recommended_package_id": pkg_id,
        "ai_disclosed": True,
        "reply_ar": reply_ar,
        "delivery_status": delivery_status,
    }


# -------------------------------------------------------------------------
# 3. PRIVATE FOUNDER TELEGRAM CONTROL CENTER (Section 22)
# -------------------------------------------------------------------------
def handle_telegram_webhook(
    conn: sqlite3.Connection,
    update: dict[str, Any],
    secret_header: str = "",
) -> dict[str, Any]:
    expected_secret = os.environ.get("TELEGRAM_WEBHOOK_SECRET", TELEGRAM_WEBHOOK_SECRET)
    if expected_secret and secret_header != expected_secret:
        raise PermissionError("INVALID_TELEGRAM_SECRET_TOKEN")

    msg = update.get("message") or update.get("edited_message") or {}
    chat = msg.get("chat") or {}
    chat_id = str(chat.get("id", ""))
    username = str((msg.get("from") or {}).get("username") or "")
    text = str(msg.get("text") or msg.get("caption") or "").strip()
    now = now_cairo_iso()

    allowed_chat = os.environ.get("TELEGRAM_FOUNDER_CHAT_ID", TELEGRAM_FOUNDER_CHAT_ID)
    if allowed_chat and chat_id != str(allowed_chat):
        conn.execute(
            "INSERT INTO telegram_audit_log (id, chat_id, username, command_text, authorized, reply_ar, delivery_status, created_at) VALUES (?, ?, ?, ?, 0, 'Unauthorized', 'blocked', ?)",
            (f"TGL-{uuid.uuid4().hex[:8].upper()}", chat_id, username, text[:200], now),
        )
        raise PermissionError("UNAUTHORIZED_TELEGRAM_CHAT_ID: Only verified Founder identity is permitted.")

    task_id = None
    low = text.lower()
    if low in ("/stop", "/emergency"):
        set_control(conn, "emergency_stop", "true")
        reply_ar = "🛑 تم تفعيل إيقاف الطوارئ فوراً! تم تعليق كل النشر والتواصل الخارجي."
    elif low in ("/resume", "/start_ops"):
        set_control(conn, "emergency_stop", "false")
        reply_ar = "✅ تم استئناف التشغيل المصرح به في Power To Tech 5.0."
    elif low == "/pause_publishing":
        set_control(conn, "control_publishing", "false")
        reply_ar = "⏸ تم إيقاف النشر الاجتماعي مؤقتاً حتى إعادة تفعيله."
    elif low in ("/sales", "/finance"):
        fin = get_financial_summary(conn)["actual"]
        reply_ar = (
            f"💰 تقرير مصطفى (CFO):\n"
            f"• النقد المحصل المؤكد: {fin['collected_cash_egp']:.2f} ج.م\n"
            f"• العملاء الدافعون: {fin['paying_customers_verified']}/6\n"
            f"• فائض التشغيل: {fin['operating_cash_surplus_egp']:.2f} ج.م\n"
            f"• المصروفات: {fin['total_cash_outflow_egp']:.2f} ج.م"
        )
    elif low == "/followers":
        g = get_audience_growth_dashboard(conn)["kpis"]
        reply_ar = (
            f"📈 تقرير عاصم (نمو المتابعين):\n"
            f"• المتابعون الحاليون: {g['current_followers']}\n"
            f"• صافي الزيادة: +{g['net_new_followers']}\n"
            f"• هدف الشهر الأول: +{g['month_one_target_min']} إلى +{g['month_one_target_max']} متابع حقيقي"
        )
    elif low in ("/standup", "/meeting"):
        reply_ar = (
            "🎙 موعد اجتماع الـ Standup اليومي: 1:00 ظهراً بتوقيت القاهرة (Africa/Cairo).\n"
            "ادخل غرفة الاجتماعات مباشرة من موبايلك:\nhttps://power-to-tech-ai-company.pages.dev/app/"
        )
    else:
        executed = dispatch_founder_command(conn, text or "يا عمر، اديني ملخص الشركة اليوم")
        task_id = executed["id"]
        reply_ar = f"✅ [{executed['assigned_employee_id']}] ({task_id}): {(executed.get('output') or {}).get('summary_ar', executed.get('completion_evidence', ''))}"

    delivery = send_telegram_founder_message(reply_ar, chat_id_override=chat_id)
    log_id = f"TGL-{uuid.uuid4().hex[:8].upper()}"
    conn.execute(
        """
        INSERT INTO telegram_audit_log (id, chat_id, username, command_text, authorized, task_id, reply_ar, delivery_status, created_at)
        VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)
        """,
        (log_id, chat_id, username, text[:500], task_id, reply_ar, delivery["status"], now),
    )
    log_event(conn, "telegram.founder_command", "FOUNDER", "A", {"log_id": log_id, "task_id": task_id, "delivery": delivery["status"]})
    return {"log_id": log_id, "authorized": True, "task_id": task_id, "reply_ar": reply_ar, "delivery": delivery}


def send_telegram_founder_message(text_ar: str, chat_id_override: str | None = None) -> dict[str, Any]:
    token = os.environ.get("TELEGRAM_BOT_TOKEN", TELEGRAM_BOT_TOKEN)
    chat_id = chat_id_override or os.environ.get("TELEGRAM_FOUNDER_CHAT_ID", TELEGRAM_FOUNDER_CHAT_ID)
    if not token or not chat_id:
        return {"status": "recorded_requires_telegram_bot_token"}
    code, resp = _http_json(
        f"https://api.telegram.org/bot{token}/sendMessage",
        method="POST",
        payload={"chat_id": chat_id, "text": text_ar},
    )
    return {"status": "sent_via_telegram" if code == 200 else f"failed_http_{code}", "response": resp}
