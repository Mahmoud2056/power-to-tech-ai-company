"""Core configuration for Power To Tech Autonomous AI Company 4.0."""
from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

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
API_SECRET_TOKEN = os.environ.get("PTT_FOUNDER_TOKEN", "ptt-founder-local-dev-token")
WEBHOOK_APP_SECRET = os.environ.get("PTT_META_APP_SECRET", "ptt-dev-webhook-secret-change-in-prod")

# Africa/Cairo standard timezone (UTC+2)
CAIRO_TZ = timezone(timedelta(hours=2), name="Africa/Cairo")

COMPANY_PROFILE = {
    "name": "Power To Tech",
    "name_ar": "باور تو تيك",
    "existing_fb_page_name": "Power2Tech",
    "existing_fb_page_url": "https://www.facebook.com/profile.php?id=100071362991372",
    "existing_fb_asset_id": "146942974167044",
    "positioning_ar": "شركة تسويق ومبيعات ذكية بتساعد مشروعك يكبر بأقل تكلفة.",
    "tagline_ar": "ركز في شغلك وسيب التسويق والمبيعات علينا.",
    "tagline_en": "Your Intelligent Business Partner.",
    "initial_market": "Egypt",
    "expansion_markets": ["Saudi Arabia", "UAE", "GCC", "MENA"],
    "currency": "EGP",
    "month_one_paid_ad_budget_egp": 0.0,
    "month_one_infra_cash_budget_egp": 0.0,
    "month_one_surplus_target_egp": 10000.0,
    "month_one_customer_target": 6,
    "month_two_max_ad_budget_egp": 5000.0,
    "min_contribution_margin_pct": 65.0,
    "founder_hourly_rate_egp": 150.0,
    "egypt_vat_rate_pct": 14.0,
}


def now_cairo_iso() -> str:
    return datetime.now(CAIRO_TZ).isoformat(timespec="seconds")


def mask_secret(secret: str) -> str:
    if not secret:
        return ""
    if len(secret) <= 6:
        return "******"
    return f"{secret[:3]}******{secret[-3:]}"
