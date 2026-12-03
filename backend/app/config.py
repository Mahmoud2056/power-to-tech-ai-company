"""Core configuration for Power To Tech Autonomous AI Company 5.0."""
from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

BASE_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BACKEND_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DEMOS_DIR = BASE_DIR / "demos"
DEMOS_DIR.mkdir(parents=True, exist_ok=True)
BRAND_DIR = BASE_DIR / "brand"
VIDEO_DIR = BASE_DIR / "video_studio"
MIGRATIONS_DIR = BACKEND_DIR / "migrations"

DB_PATH = os.environ.get("PTT_DB_PATH", str(DATA_DIR / "power_to_tech.db"))
API_SECRET_TOKEN = os.environ.get("PTT_FOUNDER_TOKEN", os.environ.get("FOUNDER_AUTH_TOKEN", ""))
WEBHOOK_APP_SECRET = os.environ.get(
    "META_APP_SECRET",
    os.environ.get("PTT_META_APP_SECRET", "ptt-dev-webhook-secret-change-in-prod"),
)
META_VERIFY_TOKEN = os.environ.get("META_VERIFY_TOKEN", "ptt_meta_verify_2026")
META_PAGE_ID = os.environ.get("META_PAGE_ID", "146942974167044")
META_PAGE_ACCESS_TOKEN = os.environ.get("META_PAGE_ACCESS_TOKEN", "")
META_GRAPH_API_VERSION = os.environ.get("META_GRAPH_API_VERSION", "v22.0")

WHATSAPP_CLOUD_PHONE_NUMBER_ID = os.environ.get("WHATSAPP_CLOUD_PHONE_NUMBER_ID", "")
WHATSAPP_CLOUD_ACCESS_TOKEN = os.environ.get("WHATSAPP_CLOUD_ACCESS_TOKEN", "")

TELEGRAM_BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_FOUNDER_CHAT_ID = os.environ.get("TELEGRAM_FOUNDER_CHAT_ID", "")
TELEGRAM_WEBHOOK_SECRET = os.environ.get("TELEGRAM_WEBHOOK_SECRET", "ptt-telegram-secret-dev")

# Real DST-aware Africa/Cairo timezone (handles Egypt summer/winter time automatically)
try:
    CAIRO_TZ = ZoneInfo("Africa/Cairo")
except Exception:
    CAIRO_TZ = timezone(timedelta(hours=2), name="Africa/Cairo")

COMPANY_PROFILE = {
    "name": "Power To Tech",
    "brand_name": "P2Tech",
    "brand_ar": "P2Tech | بي تو تيك",
    "version": "7.0.0",
    "name_ar": "باور تو تيك",
    "existing_fb_page_name": "Power2Tech",
    "existing_fb_page_url": "https://www.facebook.com/profile.php?id=100071362991372",
    "existing_fb_asset_id": "146942974167044",
    "production_website_url": "https://power-to-tech-ai-company.pages.dev/",
    "positioning_ar": "شركة تسويق ومبيعات ذكية بتساعد مشروعك يكبر بأقل تكلفة.",
    "tagline_ar": "ركز في شغلك وسيب التسويق والمبيعات علينا.",
    "tagline_en": "Your Intelligent Business Partner.",
    "initial_market": "Egypt",
    "expansion_markets": ["Saudi Arabia", "UAE", "GCC", "MENA"],
    "currency": "EGP",
    "month_one_paid_ad_budget_egp": 0.0,
    "month_one_infra_cash_budget_egp": 0.0,
    "month_one_surplus_target_egp": 10000.0,
    "month_one_revenue_target_egp": 18494.0,
    "month_one_customer_target": 6,
    "month_one_follower_growth_target_min": 100,
    "month_one_follower_growth_target_max": 300,
    "month_two_max_ad_budget_egp": 5000.0,
    "long_term_surplus_targets_egp": {"month_3": 15000, "month_6": 40000, "month_12": 100000},
    "daily_founder_standup_cairo": "13:00",
    "min_contribution_margin_pct": 65.0,
    "founder_hourly_rate_egp": 150.0,
    "egypt_vat_rate_pct": 14.0,
}


def now_cairo() -> datetime:
    return datetime.now(CAIRO_TZ)


def now_cairo_iso() -> str:
    return now_cairo().isoformat(timespec="seconds")


def now_cairo_hhmm() -> str:
    return now_cairo().strftime("%H:%M")


def mask_secret(secret: str) -> str:
    if not secret:
        return ""
    if len(secret) <= 6:
        return "******"
    return f"{secret[:3]}******{secret[-3:]}"
