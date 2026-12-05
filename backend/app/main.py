"""Power To Tech Autonomous AI Company 4.0 — Main FastAPI Application."""
from __future__ import annotations

import asyncio
import json
from contextlib import asynccontextmanager, suppress
from typing import Any, Optional

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from .agents.competitions import list_competitions, refresh_competitions
from .agents.orchestrator import (
    create_task_contract,
    dispatch_founder_command,
    execute_task,
    list_tasks,
    run_lead_collaboration_pipeline,
)
from .agents.registry import LIGHTWEIGHT_WORKERS, get_employee, list_employees
from .agents.scheduler import DAILY_CAIRO_SCHEDULE, evaluate_early_warnings, run_scheduled_slot
from .config import BASE_DIR, BRAND_DIR, COMPANY_PROFILE, DEMOS_DIR, META_VERIFY_TOKEN, VIDEO_DIR, now_cairo_iso
from .db import db_session, get_control, init_db, log_event, set_control
from .model_router import list_providers, upsert_provider
from .models import (
    AIProviderUpdate,
    AdApprovalRequest,
    BusinessAnalyzerInput,
    EmergencyStopRequest,
    EmployeeStatusUpdate,
    ExpenseRecordRequest,
    FinancialProjectionRequest,
    FounderCommandRequest,
    LeadConsentUpdate,
    LeadCreate,
    LeadStageUpdate,
    OutreachCreate,
    PaymentVerifyRequest,
    ProposalCreate,
    TaskContractCreate,
    TenantMessageRequest,
    TenantWorkspaceCreate,
)
from .security import is_emergency_stop_active, verify_webhook_signature
from .services.analyzer import run_free_business_analyzer
from .services.audience_growth import (
    create_growth_experiment,
    get_audience_growth_dashboard,
    record_audience_snapshot,
    run_free_tool,
)
from .services.crm import (
    approve_outreach,
    create_lead,
    create_proposal,
    list_leads,
    queue_outreach,
    transition_lead_stage,
    update_lead_consent,
    verify_payment,
)
from .services.demo_factory import generate_personalized_demo, list_demos
from .services.finance import (
    build_cohort_projections,
    calculate_contribution_margin_pct,
    get_financial_summary,
    record_ledger_entry,
)
from .services.integrations import (
    fetch_meta_page_insights,
    get_integrations_status,
    handle_telegram_webhook,
    handle_whatsapp_incoming,
    publish_to_facebook_page,
)
from .services.meeting_engine import (
    end_meeting,
    get_meeting,
    invite_to_meeting,
    list_meetings,
    speak_in_meeting,
    start_meeting,
)
from .services.seed_real_data import seed_all_company_data
from .services.standup import build_standup_meeting
from .services.tenants import (
    create_tenant_workspace,
    get_tenant_workspace,
    handle_tenant_customer_message,
    list_tenant_workspaces,
)


def create_app(db_path: str | None = None, seed: bool = True, enable_live_loop: bool = False, *, enable_finance_sandbox: bool = False) -> FastAPI:
    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        init_db(db_path)
        if seed:
            with db_session(db_path) as conn:
                seed_all_company_data(conn)
        bg_task = None
        if enable_live_loop:
            bg_task = asyncio.create_task(_autonomous_company_worker_loop(db_path))
        try:
            yield
        finally:
            if bg_task:
                bg_task.cancel()
                with suppress(asyncio.CancelledError):
                    await bg_task

    app = FastAPI(
        title="Power To Tech — Autonomous AI Company 5.0 OS",
        version="5.0.0",
        description="Operational Digital Company Backend (31 AI Employees on 7 Lightweight Workers)",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Mount static generated assets (Brand kit, Videos, Personalized Demo Pages, Unified Flutter Web Dashboard)
    DEMOS_DIR.mkdir(parents=True, exist_ok=True)
    BRAND_DIR.mkdir(parents=True, exist_ok=True)
    (VIDEO_DIR / "renders").mkdir(parents=True, exist_ok=True)
    WEB_DASH_DIR = BASE_DIR / "web_dashboard"
    STANDUP_M4A_DIR = BASE_DIR / "standup_audio/m4a"
    STANDUP_M4A_DIR.mkdir(parents=True, exist_ok=True)
    app.mount("/demos", StaticFiles(directory=str(DEMOS_DIR)), name="demos")
    app.mount("/static/brand", StaticFiles(directory=str(BRAND_DIR)), name="brand")
    app.mount("/static/videos", StaticFiles(directory=str(VIDEO_DIR / "renders")), name="videos")
    app.mount("/static/standup", StaticFiles(directory=str(STANDUP_M4A_DIR)), name="standup")
    if WEB_DASH_DIR.exists():
        app.mount("/app", StaticFiles(directory=str(WEB_DASH_DIR), html=True), name="dashboard")

    # Initialize immediately so TestClient works even without manual lifespan startup
    init_db(db_path)
    if seed:
        with db_session(db_path) as conn:
            seed_all_company_data(conn)

    # ------------------------------------------------------------------
    # HEALTH & OVERVIEW
    # ------------------------------------------------------------------
    @app.get("/api/auth/status")
    def api_auth_status() -> dict[str, Any]:
        return {"auth_required": False, "authenticated": True, "mode": "local_dev"}

    @app.post("/api/auth/verify")
    def api_auth_verify() -> dict[str, Any]:
        return {"authenticated": True, "auth_required": False}

    @app.get("/health")
    def health() -> dict[str, Any]:
        with db_session(db_path) as conn:
            emp_count = conn.execute("SELECT COUNT(*) FROM employees").fetchone()[0]
            stop = is_emergency_stop_active(conn)
            return {
                "status": "ok",
                "company": COMPANY_PROFILE["name"],
                "timestamp_cairo": now_cairo_iso(),
                "employees_registered": emp_count,
                "lightweight_workers": len(LIGHTWEIGHT_WORKERS),
                "emergency_stop": stop,
                "cloud_deployment_status": get_control(conn, "cloud_deployment_status", "local"),
            }

    @app.get("/api/overview")
    def executive_overview() -> dict[str, Any]:
        with db_session(db_path) as conn:
            fin = get_financial_summary(conn)
            leads = list_leads(conn)
            demos = list_demos(conn)
            outreach_pending = conn.execute(
                "SELECT COUNT(*) FROM outreach_queue WHERE status = 'pending_review'"
            ).fetchone()[0]
            content_pending = conn.execute(
                "SELECT COUNT(*) FROM content_items WHERE founder_approval_status = 'pending_approval'"
            ).fetchone()[0]
            providers = list_providers(conn)
            fb_mem = conn.execute(
                "SELECT value_json FROM memories WHERE scope='company' AND scope_id='power_to_tech' AND memory_key='facebook_page_audit'"
            ).fetchone()
            warnings = evaluate_early_warnings(conn, create_corrective_tasks=False)

            stage_counts: dict[str, int] = {}
            for l in leads:
                stage_counts[l["stage"]] = stage_counts.get(l["stage"], 0) + 1

            return {
                "company": COMPANY_PROFILE,
                "timestamp_cairo": now_cairo_iso(),
                "emergency_stop": is_emergency_stop_active(conn),
                "auto_pilot_enabled": get_control(conn, "auto_pilot_enabled", "true").lower() == "true",
                "finance": fin,
                "pipeline": {
                    "total_opportunities": len(leads),
                    "qualified_opportunities": sum(1 for l in leads if l["qualification_score"] >= 60),
                    "demos_prepared": len(demos),
                    "outreach_pending_approval": outreach_pending,
                    "content_pending_approval": content_pending,
                    "stages": stage_counts,
                },
                "ai_consumption": {
                    "total_tokens_used": sum(int(p["tokens_used"]) for p in providers),
                    "total_token_budget": sum(int(p["token_budget"]) for p in providers if int(p["enabled"]) == 1),
                    "active_providers": [p["provider_id"] for p in providers if int(p["enabled"]) == 1],
                },
                "cloud_status": {
                    "status": get_control(conn, "cloud_deployment_status", "local_verified_pending_cloud_signup"),
                    "month_one_cash_spent_egp": 0.0,
                    "preferred_provider": "AWS Free Tier ($100-$200 credits / 6 months, Free Plan hard cap)",
                    "no_card_fallbacks": ["Cloudflare Workers + D1 + Pages", "Render Free Web Service (15m sleep caveat)"],
                },
                "facebook_audit": json.loads(fb_mem["value_json"]) if fb_mem else None,
                "early_warnings": warnings,
            }

    # ------------------------------------------------------------------
    # 30 AI EMPLOYEES & 7 LIGHTWEIGHT WORKERS
    # ------------------------------------------------------------------
    @app.get("/api/employees")
    def api_list_employees() -> dict[str, Any]:
        with db_session(db_path) as conn:
            return {
                "workers": LIGHTWEIGHT_WORKERS,
                "employees": list_employees(conn),
            }

    @app.patch("/api/employees/{employee_id}/status")
    def api_update_employee_status(employee_id: str, body: EmployeeStatusUpdate) -> dict[str, Any]:
        with db_session(db_path) as conn:
            emp = get_employee(conn, employee_id)
            if not emp:
                raise HTTPException(status_code=404, detail="Employee not found")
            conn.execute(
                "UPDATE employees SET status = ?, updated_at = ? WHERE id = ?",
                (body.status, now_cairo_iso(), employee_id),
            )
            log_event(conn, "employee.status_changed", "FOUNDER", emp["department_code"], {"employee_id": employee_id, "status": body.status})
            return get_employee(conn, employee_id)  # type: ignore

    # ------------------------------------------------------------------
    # AGENT-TO-AGENT TASKS, EVENTS & FOUNDER ARABIC COMMANDS
    # ------------------------------------------------------------------
    @app.get("/api/tasks")
    def api_list_tasks(limit: int = 50) -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            return list_tasks(conn, limit=limit)

    @app.post("/api/tasks")
    def api_create_task(body: TaskContractCreate, auto_execute: bool = False) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                task = create_task_contract(
                    conn,
                    assigned_employee_id=body.assigned_employee_id,
                    requester_employee_id=body.requester_employee_id,
                    objective=body.objective,
                    inputs=body.inputs,
                    allowed_tools=body.allowed_tools,
                    expected_output_schema=body.expected_output_schema,
                    priority=body.priority,
                    cost_limit_egp=body.cost_limit_egp,
                    deadline=body.deadline,
                    approval_required=body.approval_required,
                    validation_criteria=body.validation_criteria,
                    dependency_task_ids=body.dependency_task_ids,
                    max_retries=body.max_retries,
                )
                if auto_execute:
                    task = execute_task(conn, task["id"])
                return task
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc))

    @app.post("/api/tasks/{task_id}/execute")
    def api_execute_task(task_id: str) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return execute_task(conn, task_id)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc))

    @app.post("/api/tasks/{task_id}/approve")
    def api_approve_task(task_id: str) -> dict[str, Any]:
        with db_session(db_path) as conn:
            conn.execute(
                "UPDATE tasks SET approval_status = 'approved', updated_at = ? WHERE id = ?",
                (now_cairo_iso(), task_id),
            )
            return execute_task(conn, task_id)

    @app.post("/api/founder/command")
    def api_founder_command(body: FounderCommandRequest) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return dispatch_founder_command(conn, body.command_ar)
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))

    @app.get("/api/events")
    def api_events(limit: int = 60) -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            rows = conn.execute("SELECT * FROM events ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
            out = []
            for r in rows:
                d = dict(r)
                d["payload"] = json.loads(d.pop("payload_json"))
                out.append(d)
            return out

    # ------------------------------------------------------------------
    # SALES CRM, DEMOS, OUTREACH APPROVAL QUEUE, PROPOSALS & PAYMENTS
    # ------------------------------------------------------------------
    @app.get("/api/leads")
    def api_list_leads() -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            return list_leads(conn)

    @app.post("/api/leads")
    def api_create_lead(body: LeadCreate) -> dict[str, Any]:
        with db_session(db_path) as conn:
            lead, created = create_lead(conn, body.model_dump())
            return {"lead": lead, "created_new": created}

    @app.patch("/api/leads/{lead_id}/stage")
    def api_update_stage(lead_id: str, body: LeadStageUpdate) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return transition_lead_stage(conn, lead_id, body.target_stage, body.payment_verified, body.payment_reference)
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))
            except (ValueError, KeyError) as exc:
                raise HTTPException(status_code=400, detail=str(exc))

    @app.patch("/api/leads/{lead_id}/consent")
    def api_update_consent(lead_id: str, body: LeadConsentUpdate) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return update_lead_consent(conn, lead_id, body.consent_status, body.suppressed, body.suppression_reason)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc))

    @app.get("/api/outreach")
    def api_list_outreach() -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            rows = conn.execute(
                """
                SELECT o.*, l.business_name, l.city, l.industry, l.consent_status, l.suppressed
                FROM outreach_queue o
                JOIN leads l ON l.id = o.lead_id
                ORDER BY o.created_at DESC
                """
            ).fetchall()
            return [dict(r) for r in rows]

    @app.post("/api/outreach")
    def api_queue_outreach(body: OutreachCreate) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return queue_outreach(
                    conn,
                    lead_id=body.lead_id,
                    employee_id=body.employee_id,
                    channel=body.channel,
                    message_ar=body.message_ar,
                    personalized_reason=body.personalized_reason,
                    idempotency_key=body.idempotency_key,
                )
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc))

    @app.post("/api/outreach/{outreach_id}/decision")
    def api_outreach_decision(outreach_id: str, approve: bool = True) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return approve_outreach(conn, outreach_id, approve=approve)
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc))

    @app.get("/api/demos")
    def api_list_demos() -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            return list_demos(conn)

    @app.post("/api/demos/{lead_id}")
    def api_create_demo(lead_id: str) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return generate_personalized_demo(conn, lead_id)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc))

    @app.get("/api/proposals")
    def api_list_proposals() -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            rows = conn.execute(
                """
                SELECT p.*, l.business_name, s.name_en AS package_name
                FROM proposals p
                JOIN leads l ON l.id = p.lead_id
                JOIN service_packages s ON s.id = p.package_id
                ORDER BY p.created_at DESC
                """
            ).fetchall()
            return [dict(r) for r in rows]

    @app.post("/api/proposals")
    def api_create_proposal(body: ProposalCreate) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return create_proposal(conn, body.lead_id, body.package_id, body.closer_id, body.discount_pct)
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc))

    @app.post("/api/payments/verify")
    def api_verify_payment(body: PaymentVerifyRequest) -> dict[str, Any]:
        if not enable_finance_sandbox or enable_live_loop or db_path is None:
            raise HTTPException(status_code=403, detail="Legacy finance sandbox is disabled.")
        with db_session(db_path) as conn:
            try:
                res = verify_payment(conn, body.proposal_id, body.amount_egp, body.payment_reference)
                refresh_competitions(conn)
                return res
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))
            except (ValueError, KeyError) as exc:
                raise HTTPException(status_code=400, detail=str(exc))

    # ------------------------------------------------------------------
    # MARKETING STUDIO, COMPETITORS, PACKAGES & FREE ANALYZER
    # ------------------------------------------------------------------
    @app.get("/api/competitors")
    def api_competitors() -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            return [dict(r) for r in conn.execute("SELECT * FROM competitors ORDER BY name ASC").fetchall()]

    @app.get("/api/packages")
    def api_packages() -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            rows = conn.execute("SELECT * FROM service_packages ORDER BY category ASC, monthly_price_egp ASC").fetchall()
            out = []
            for r in rows:
                d = dict(r)
                d["included_items"] = json.loads(d.pop("included_items_json"))
                d["excluded_items"] = json.loads(d.pop("excluded_items_json"))
                d["contribution_margin_pct"] = calculate_contribution_margin_pct(
                    float(d["monthly_price_egp"]), float(d["direct_delivery_cost_egp"])
                )
                out.append(d)
            return out

    @app.get("/api/marketing/calendar")
    def api_content_calendar() -> dict[str, Any]:
        with db_session(db_path) as conn:
            items = [dict(r) for r in conn.execute("SELECT * FROM content_items ORDER BY day_number ASC").fetchall()]
            return {
                "brand_assets": {
                    "logo_primary": "/static/brand/logo_primary.png",
                    "profile_picture": "/static/brand/profile_picture.png",
                    "facebook_cover": "/static/brand/facebook_cover.png",
                    "sample_fashion_demo": "/static/brand/sample_fashion_demo.png",
                    "sample_restaurant_demo": "/static/brand/sample_restaurant_demo.png",
                    "sample_agency_whitelabel": "/static/brand/sample_agency_whitelabel.png",
                },
                "promo_videos": [
                    {"id": "vid_male_sub", "label_ar": "فيديو الإطلاق — صوت مصري رجالي (مترجم)", "url": "/static/videos/power_to_tech_promo_male_subtitled.mp4"},
                    {"id": "vid_male_clean", "label_ar": "فيديو الإطلاق — صوت مصري رجالي (نظيف)", "url": "/static/videos/power_to_tech_promo_male_clean.mp4"},
                    {"id": "vid_female_sub", "label_ar": "فيديو الإطلاق — صوت مصري نسائي (مترجم)", "url": "/static/videos/power_to_tech_promo_female_subtitled.mp4"},
                    {"id": "vid_female_clean", "label_ar": "فيديو الإطلاق — صوت مصري نسائي (نظيف)", "url": "/static/videos/power_to_tech_promo_female_clean.mp4"},
                ],
                "items": items,
            }

    @app.post("/api/marketing/calendar/{content_id}/approve")
    def api_approve_content(content_id: str, approve: bool = True) -> dict[str, Any]:
        with db_session(db_path) as conn:
            status = "approved_by_founder" if approve else "revision_requested"
            conn.execute(
                "UPDATE content_items SET founder_approval_status = ? WHERE id = ?",
                (status, content_id),
            )
            row = conn.execute("SELECT * FROM content_items WHERE id = ?", (content_id,)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Content item not found")
            return dict(row)

    @app.post("/api/analyzer")
    def api_free_business_analyzer(body: BusinessAnalyzerInput) -> dict[str, Any]:
        with db_session(db_path) as conn:
            return run_free_business_analyzer(conn, body.model_dump())

    # ------------------------------------------------------------------
    # FINANCIAL CENTER (EMP-027 MOSTAFA)
    # ------------------------------------------------------------------
    @app.get("/api/finance/summary")
    def api_finance_summary() -> dict[str, Any]:
        with db_session(db_path) as conn:
            return get_financial_summary(conn)

    @app.post("/api/finance/expense")
    def api_record_expense(body: ExpenseRecordRequest) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return record_ledger_entry(
                    conn,
                    entry_type=body.entry_type,
                    amount_egp=body.amount_egp,
                    note=body.note,
                    customer_id=body.customer_id,
                    employee_id=body.employee_id,
                    service_code=body.service_code,
                    verified=True,
                )
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))

    @app.post("/api/finance/projections")
    def api_finance_projections(body: FinancialProjectionRequest) -> dict[str, Any]:
        return build_cohort_projections(**body.model_dump())

    @app.post("/api/finance/month2-ads")
    def api_month2_ads_approval(body: AdApprovalRequest) -> dict[str, Any]:
        with db_session(db_path) as conn:
            set_control(conn, "current_month", str(body.current_month))
            set_control(conn, "month_two_ads_approved", "true" if body.approved else "false")
            set_control(conn, "month_two_ad_budget_cap_egp", str(body.budget_cap_egp))
            log_event(conn, "finance.month2_ads_updated", "FOUNDER", "G", body.model_dump())
            return get_financial_summary(conn)["month_two_ad_controls"]

    # ------------------------------------------------------------------
    # COMPETITIONS, PARTNERSHIPS, CUSTOMER WORKSPACES & SETTINGS
    # ------------------------------------------------------------------
    @app.get("/api/competitions")
    def api_competitions() -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            return refresh_competitions(conn)

    @app.get("/api/partners")
    def api_partners() -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            return [dict(r) for r in conn.execute("SELECT * FROM partners ORDER BY id ASC").fetchall()]

    @app.get("/api/workspaces")
    def api_list_workspaces() -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            return list_tenant_workspaces(conn)

    @app.post("/api/workspaces")
    def api_create_workspace(body: TenantWorkspaceCreate) -> dict[str, Any]:
        with db_session(db_path) as conn:
            return create_tenant_workspace(
                conn,
                tenant_id=body.tenant_id,
                business_name=body.business_name,
                industry=body.industry,
                subscription_package_id=body.subscription_package_id,
                catalog=body.catalog,
                faqs=body.faqs,
                delivery_zones=body.delivery_zones,
                is_demo_workspace=False,
            )

    @app.get("/api/workspaces/{tenant_id}")
    def api_get_workspace(tenant_id: str, x_tenant_id: str = Header(default="FOUNDER")) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return get_tenant_workspace(conn, tenant_id, actor_tenant_id=x_tenant_id)
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc))

    @app.post("/api/workspaces/{tenant_id}/message")
    def api_workspace_message(
        tenant_id: str,
        body: TenantMessageRequest,
        x_tenant_id: str = Header(default="FOUNDER"),
    ) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return handle_tenant_customer_message(
                    conn,
                    tenant_id=tenant_id,
                    actor_tenant_id=x_tenant_id,
                    customer_message=body.customer_message,
                    channel=body.channel,
                )
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc))

    @app.get("/api/settings/ai-providers")
    def api_list_ai_providers() -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            return list_providers(conn)

    @app.put("/api/settings/ai-providers")
    def api_upsert_ai_provider(body: AIProviderUpdate) -> dict[str, Any]:
        with db_session(db_path) as conn:
            return upsert_provider(conn, body.model_dump())

    @app.post("/api/settings/emergency-stop")
    def api_emergency_stop(body: EmergencyStopRequest) -> dict[str, Any]:
        with db_session(db_path) as conn:
            set_control(conn, "emergency_stop", "true" if body.enabled else "false")
            log_event(conn, "security.emergency_stop_toggled", "FOUNDER", "G", body.model_dump())
            return {"emergency_stop": body.enabled, "reason": body.reason, "updated_at": now_cairo_iso()}

    @app.post("/api/settings/autopilot")
    def api_toggle_autopilot(body: EmergencyStopRequest) -> dict[str, Any]:
        """Enable/disable Auto-Pilot (Hager QA + Reem Compliance auto-approve non-spending drafts; spending/pricing/security stay Founder-locked)."""
        with db_session(db_path) as conn:
            set_control(conn, "auto_pilot_enabled", "true" if body.enabled else "false")
            set_control(conn, "first_contact_approval_required", "false" if body.enabled else "true")
            promoted_outreach = 0
            promoted_content = 0
            if body.enabled and not is_emergency_stop_active(conn):
                cur1 = conn.execute(
                    """
                    UPDATE outreach_queue
                    SET founder_approved = 1, status = 'approved', updated_at = ?
                    WHERE status = 'pending_review' AND compliance_checked = 1 AND qa_checked = 1
                    """,
                    (now_cairo_iso(),),
                )
                promoted_outreach = cur1.rowcount
                cur2 = conn.execute(
                    """
                    UPDATE content_items
                    SET founder_approval_status = 'auto_approved_by_hager_reem'
                    WHERE founder_approval_status = 'pending_approval' AND qa_status = 'reviewed_by_hager'
                    """
                )
                promoted_content = cur2.rowcount
            log_event(
                conn,
                "governance.autopilot_toggled",
                "FOUNDER",
                "G",
                {"enabled": body.enabled, "promoted_outreach": promoted_outreach, "promoted_content": promoted_content},
            )
            return {
                "auto_pilot_enabled": body.enabled,
                "promoted_outreach": promoted_outreach,
                "promoted_content": promoted_content,
                "spending_and_security_remain_founder_locked": True,
                "updated_at": now_cairo_iso(),
            }

    @app.get("/dashboard")
    def redirect_dashboard() -> RedirectResponse:
        return RedirectResponse(url="/app/")

    @app.get("/api/schedule")
    def api_schedule() -> dict[str, Any]:
        with db_session(db_path) as conn:
            return {
                "timezone": "Africa/Cairo",
                "enabled": get_control(conn, "daily_schedule_enabled", "true").lower() == "true",
                "slots": DAILY_CAIRO_SCHEDULE,
            }

    @app.get("/api/standup")
    def api_standup() -> dict[str, Any]:
        with db_session(db_path) as conn:
            return build_standup_meeting(conn)

    @app.post("/api/schedule/run/{time_cairo}")
    def api_run_schedule_slot(time_cairo: str) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return run_scheduled_slot(conn, time_cairo)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc))

    @app.post("/api/operations/run-cycle")
    def api_run_operations_cycle() -> dict[str, Any]:
        """Run one immediate real operational cycle across the 7 lightweight workers."""
        return _execute_one_company_cycle(db_path)

    @app.get("/api/early-warnings")
    def api_early_warnings(create_tasks: bool = False) -> dict[str, Any]:
        with db_session(db_path) as conn:
            return evaluate_early_warnings(conn, create_corrective_tasks=create_tasks)

    # ------------------------------------------------------------------
    # POWER TO TECH 5.0 — ORGANIC AUDIENCE GROWTH CENTER (EMP-031 ASSEM)
    # ------------------------------------------------------------------
    @app.get("/api/audience-growth")
    def api_audience_growth() -> dict[str, Any]:
        with db_session(db_path) as conn:
            return get_audience_growth_dashboard(conn)

    @app.post("/api/audience-growth/snapshot")
    def api_record_audience_snapshot(body: dict[str, Any]) -> dict[str, Any]:
        with db_session(db_path) as conn:
            return record_audience_snapshot(conn, body)

    @app.post("/api/audience-growth/experiments")
    def api_create_growth_experiment(body: dict[str, Any]) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return create_growth_experiment(
                    conn,
                    title_ar=str(body.get("title_ar", "")),
                    strategy_code=str(body.get("strategy_code", "C")),
                    hypothesis_ar=str(body.get("hypothesis_ar", "")),
                    content_series=str(body.get("content_series", "")),
                    collaborators=body.get("collaborators"),
                    target_metric=str(body.get("target_metric", "+50 genuine followers")),
                )
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))

    @app.post("/api/audience-growth/manual-queue/{item_id}/complete")
    def api_complete_manual_growth_item(item_id: str) -> dict[str, Any]:
        with db_session(db_path) as conn:
            conn.execute(
                "UPDATE growth_manual_queue SET status = 'completed_by_founder', updated_at = ? WHERE id = ?",
                (now_cairo_iso(), item_id),
            )
            row = conn.execute("SELECT * FROM growth_manual_queue WHERE id = ?", (item_id,)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Manual queue item not found")
            return dict(row)

    @app.post("/api/tools/{tool_name}")
    def api_run_free_tool(tool_name: str, body: dict[str, Any], request: Request) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                fp = request.client.host if request.client else "web"
                return run_free_tool(conn, tool_name, body, client_fp=fp)
            except PermissionError as exc:
                raise HTTPException(status_code=429, detail=str(exc))
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc))

    # ------------------------------------------------------------------
    # POWER TO TECH 5.0 — INTERACTIVE 13:00 MEETINGS & MEETING-TO-TASK
    # ------------------------------------------------------------------
    @app.get("/api/meetings")
    def api_list_meetings(limit: int = 20) -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            return list_meetings(conn, limit=limit)

    @app.post("/api/meetings/start")
    def api_start_meeting(body: Optional[dict[str, Any]] = None) -> dict[str, Any]:
        body = body or {}
        with db_session(db_path) as conn:
            return start_meeting(
                conn,
                title_ar=str(body.get("title_ar") or "غرفة اجتماعات Power To Tech 5.0 — 13:00 بتوقيت القاهرة"),
                meeting_type=str(body.get("meeting_type") or "daily_standup"),
                participant_ids=body.get("participant_ids"),
                founder_attended=bool(body.get("founder_attended", True)),
            )

    @app.get("/api/meetings/{meeting_id}")
    def api_get_meeting(meeting_id: str) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return get_meeting(conn, meeting_id)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc))

    @app.post("/api/meetings/{meeting_id}/speak")
    def api_speak_in_meeting(meeting_id: str, body: dict[str, Any]) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return speak_in_meeting(
                    conn,
                    meeting_id=meeting_id,
                    message_ar=str(body.get("message_ar") or ""),
                    target_employee_id=body.get("target_employee_id"),
                    enable_debate=bool(body.get("enable_debate", True)),
                )
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc))
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))

    @app.post("/api/meetings/{meeting_id}/invite")
    def api_invite_to_meeting(meeting_id: str, body: dict[str, Any]) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return invite_to_meeting(conn, meeting_id, str(body.get("employee_id") or ""))
            except (KeyError, ValueError) as exc:
                raise HTTPException(status_code=400, detail=str(exc))

    @app.post("/api/meetings/{meeting_id}/end")
    def api_end_meeting(meeting_id: str) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return end_meeting(conn, meeting_id)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc))

    # ------------------------------------------------------------------
    # POWER TO TECH 5.0 — MULTI-AGENT LEAD COLLABORATION PIPELINE (TEST G)
    # ------------------------------------------------------------------
    @app.post("/api/leads/{lead_id}/collaborate")
    def api_lead_collaborate(lead_id: str) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return run_lead_collaboration_pipeline(conn, lead_id)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=str(exc))

    # ------------------------------------------------------------------
    # POWER TO TECH 5.0 — GRANULAR CONTROLS & 3 OPERATION MODES
    # ------------------------------------------------------------------
    @app.get("/api/settings/controls")
    def api_get_controls() -> dict[str, Any]:
        with db_session(db_path) as conn:
            return get_integrations_status(conn)["controls"]

    @app.post("/api/settings/controls")
    def api_update_controls(body: dict[str, Any]) -> dict[str, Any]:
        with db_session(db_path) as conn:
            if "operation_mode" in body and body["operation_mode"] in ("MANUAL", "SEMI_AUTONOMOUS", "AUTOPILOT"):
                set_control(conn, "operation_mode", body["operation_mode"])
                set_control(conn, "auto_pilot_enabled", "true" if body["operation_mode"] == "AUTOPILOT" else "false")
            for k in ("publishing", "sales", "research", "video_production", "external_communication"):
                if k in body:
                    set_control(conn, f"control_{k}", "true" if body[k] else "false")
            if "daily_meeting_time_cairo" in body:
                set_control(conn, "daily_meeting_time_cairo", str(body["daily_meeting_time_cairo"]))
            log_event(conn, "governance.controls_updated", "FOUNDER", "G", body)
            return get_integrations_status(conn)["controls"]

    # ------------------------------------------------------------------
    # POWER TO TECH 5.0 — OFFICIAL META, WHATSAPP & TELEGRAM INTEGRATIONS
    # ------------------------------------------------------------------
    @app.get("/api/integrations/status")
    def api_integrations_status() -> dict[str, Any]:
        with db_session(db_path) as conn:
            return get_integrations_status(conn)

    @app.get("/api/integrations/social-publications")
    def api_list_social_publications() -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            return [dict(r) for r in conn.execute("SELECT * FROM social_publications ORDER BY created_at DESC LIMIT 50").fetchall()]

    @app.post("/api/integrations/meta/publish")
    def api_meta_publish(body: dict[str, Any]) -> dict[str, Any]:
        with db_session(db_path) as conn:
            try:
                return publish_to_facebook_page(
                    conn,
                    message_ar=str(body.get("message_ar") or ""),
                    post_type=str(body.get("post_type") or "text"),
                    media_url=str(body.get("media_url") or ""),
                    content_id=body.get("content_id"),
                    idempotency_key=body.get("idempotency_key"),
                )
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))

    @app.get("/api/integrations/meta/insights")
    @app.post("/api/integrations/meta/insights")
    def api_meta_insights() -> dict[str, Any]:
        with db_session(db_path) as conn:
            return fetch_meta_page_insights(conn)

    @app.get("/api/cron/executions")
    def api_list_cron_executions(limit: int = 30) -> list[dict[str, Any]]:
        with db_session(db_path) as conn:
            return [dict(r) for r in conn.execute("SELECT * FROM cron_executions ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()]

    # OFFICIAL META / WHATSAPP WEBHOOKS (GET Challenge + POST HMAC-SHA256)
    @app.get("/api/webhooks/meta")
    @app.get("/api/webhooks/whatsapp")
    def api_meta_webhook_verify(request: Request) -> Any:
        mode = request.query_params.get("hub.mode")
        token = request.query_params.get("hub.verify_token")
        challenge = request.query_params.get("hub.challenge", "")
        if mode == "subscribe" and token == META_VERIFY_TOKEN:
            return HTMLResponse(content=challenge, status_code=200)
        raise HTTPException(status_code=403, detail="Invalid Meta webhook verify_token")

    @app.post("/api/webhooks/meta")
    async def api_meta_webhook(request: Request, x_hub_signature_256: Optional[str] = Header(default=None)) -> JSONResponse:
        raw = await request.body()
        if not verify_webhook_signature(raw, x_hub_signature_256 or ""):
            raise HTTPException(status_code=403, detail="Invalid X-Hub-Signature-256 HMAC signature.")
        payload = json.loads(raw.decode("utf-8"))
        with db_session(db_path) as conn:
            log_event(conn, "webhook.meta_verified", "EMP-025", "F", {"object": payload.get("object", "unknown")})
        return JSONResponse({"status": "accepted", "verified": True})

    @app.post("/api/webhooks/whatsapp")
    async def api_whatsapp_webhook(request: Request, x_hub_signature_256: Optional[str] = Header(default=None)) -> JSONResponse:
        raw = await request.body()
        if not verify_webhook_signature(raw, x_hub_signature_256 or ""):
            raise HTTPException(status_code=403, detail="Invalid X-Hub-Signature-256 HMAC signature.")
        payload = json.loads(raw.decode("utf-8"))
        handled = []
        with db_session(db_path) as conn:
            # Support both standard Meta WhatsApp Cloud payload & clean direct test payload
            if "entry" in payload:
                for entry in payload.get("entry", []):
                    for change in entry.get("changes", []):
                        val = change.get("value") or {}
                        contacts = {c.get("wa_id"): (c.get("profile") or {}).get("name", "") for c in val.get("contacts", [])}
                        for msg in val.get("messages", []):
                            wa_id = str(msg.get("from", ""))
                            txt = str((msg.get("text") or {}).get("body", ""))
                            if wa_id and txt:
                                handled.append(handle_whatsapp_incoming(conn, wa_id, contacts.get(wa_id, ""), txt))
            elif payload.get("wa_id") and payload.get("message_text"):
                handled.append(
                    handle_whatsapp_incoming(
                        conn,
                        str(payload["wa_id"]),
                        str(payload.get("sender_name", "")),
                        str(payload["message_text"]),
                        channel=str(payload.get("channel", "whatsapp_cloud_api")),
                    )
                )
        return JSONResponse({"status": "accepted", "verified": True, "handled": handled})

    @app.post("/api/webhooks/telegram")
    async def api_telegram_webhook(
        request: Request,
        x_telegram_bot_api_secret_token: Optional[str] = Header(default=None),
    ) -> JSONResponse:
        payload = await request.json()
        with db_session(db_path) as conn:
            try:
                res = handle_telegram_webhook(conn, payload, secret_header=x_telegram_bot_api_secret_token or "")
                return JSONResponse(res)
            except PermissionError as exc:
                raise HTTPException(status_code=403, detail=str(exc))

    # ------------------------------------------------------------------
    # PUBLIC ARABIC RTL LANDING PAGE + FREE BUSINESS ANALYZER
    # ------------------------------------------------------------------
    @app.get("/", response_class=HTMLResponse)
    @app.get("/landing", response_class=HTMLResponse)
    def public_landing_page() -> str:
        return PUBLIC_LANDING_HTML

    return app


PUBLIC_LANDING_HTML = """<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Power To Tech — شركة تسويق ومبيعات ذكية لمشروعك</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Tahoma, sans-serif; background: #090D1A; color: #F8FAFC; line-height: 1.7; }
    .container { max-width: 1080px; margin: 0 auto; padding: 28px 20px; }
    .hero { background: linear-gradient(135deg, #0F172A 0%, #090D1A 60%, #0C2545 100%); border: 1px solid #1E293B; border-radius: 24px; padding: 40px 32px; margin-bottom: 28px; }
    .pill { display: inline-block; background: rgba(16,185,129,0.15); border: 1px solid #10B981; color: #6EE7B7; padding: 6px 16px; border-radius: 999px; font-size: 13px; font-weight: 600; }
    h1 { font-size: 36px; margin: 14px 0 8px; line-height: 1.3; }
    .sub { color: #CBD5E1; font-size: 18px; max-width: 720px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; margin: 24px 0; }
    .card { background: #111827; border: 1px solid #1F2937; border-radius: 18px; padding: 20px; }
    .price { font-size: 26px; font-weight: 800; color: #38BDF8; margin: 8px 0; }
    .btn { background: linear-gradient(135deg, #2563EB, #10B981); color: #fff; border: none; border-radius: 12px; padding: 14px 24px; font-size: 16px; font-weight: 700; cursor: pointer; }
    input, select { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #334155; background: #0F172A; color: #F8FAFC; margin-top: 6px; margin-bottom: 14px; font-size: 15px; }
    #result { display: none; margin-top: 18px; background: #064E3B; border: 1px solid #10B981; padding: 18px; border-radius: 14px; }
  </style>
</head>
<body>
  <div class="container">
    <section class="hero">
      <span class="pill">Power To Tech • Your Intelligent Business Partner</span>
      <h1>ركز في شغلك وسيب التسويق والمبيعات علينا.</h1>
      <p class="sub">شركة تسويق ومبيعات ذكية بتساعد مشروعك في مصر يكبر بأقل تكلفة — محتوى باللهجة المصرية، تصاميم احترافية، ريلز، وأتمتة ردود ومبيعات رسمية على مدار اليوم.</p>
    </section>

    <h2>باقات Power To Tech الشهرية (شفافة وبدون مصاريف خفية)</h2>
    <div class="grid">
      <div class="card"><h3>POWER START</h3><div class="price">999 جنيه/شهر</div><p>8 بوستات وتصاميم + كوبي مصري + خطة محتوى + جدولة معتمدة + تقرير شهري.</p></div>
      <div class="card"><h3>POWER GROWTH</h3><div class="price">1,999 جنيه/شهر</div><p>12 بوست + 2 ريلز + فيسبوك وإنستجرام + 500 رد ذكي + تحليل منافسين (تأسيس 750 ج).</p></div>
      <div class="card"><h3>POWER SALES</h3><div class="price">2,999 جنيه/شهر</div><p>20 بوست + 4 ريلز + 1,500 رد ذكي + CRM وطلبات + تقارير أسبوعية (تأسيس 750 ج).</p></div>
      <div class="card"><h3>POWER AUTOPILOT</h3><div class="price">4,499 جنيه/شهر</div><p>30 بوست + 6 فيديوهات + 3,000 رد ذكي + إدارة حملات + تحليلات متقدمة (تأسيس 750 ج).</p></div>
    </div>

    <section class="card">
      <h2>أداة التحليل المجاني لمشروعك (Free Business Analyzer)</h2>
      <p>سجل بيانات نشاطك الأساسية واحصل فوراً على تقييم مبدئي مجاني وتوصية بالباقة الأنسب لمشروعك:</p>
      <form id="analyzerForm">
        <label>اسم المشروع / البراند</label>
        <input id="bizName" required placeholder="مثال: متجر كايرو للملابس" />
        <label>المجال</label>
        <select id="industry">
          <option value="Clothing & Streetwear">ملابس وبراندات أزياء</option>
          <option value="Restaurant & Cafe">مطاعم وكافيهات</option>
          <option value="Beauty & Skincare">تجميل وعناية بالبشرة</option>
          <option value="Supermarket & Retail">سوبر ماركت وتجزئة</option>
          <option value="Marketing Agency">وكالة تسويق (White-Label)</option>
          <option value="Small Business">نشاط تجاري / خدمات</option>
        </select>
        <label>رابط صفحتك على فيسبوك أو موقعك</label>
        <input id="url" required placeholder="https://facebook.com/yourpage" />
        <label>وسيلة التواصل (واتساب أو بريد إلكتروني — بموافقتك)</label>
        <input id="contact" required placeholder="010xxxxxxxx أو email@domain.com" />
        <label>عدد البوستات الشهرية حالياً</label>
        <input id="posts" type="number" value="4" min="0" />
        <button class="btn" type="submit">احصل على التحليل المجاني الآن</button>
      </form>
      <div id="result"></div>
    </section>
  </div>
  <script>
    document.getElementById('analyzerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        business_name: document.getElementById('bizName').value,
        industry: document.getElementById('industry').value,
        page_or_website_url: document.getElementById('url').value,
        contact_value: document.getElementById('contact').value,
        posts_per_month: parseInt(document.getElementById('posts').value || '4', 10),
        has_whatsapp_automation: false,
        has_online_catalog_or_menu: false,
        consent_opt_in: true
      };
      const res = await fetch('/api/analyzer', {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)
      });
      const data = await res.json();
      const box = document.getElementById('result');
      box.style.display = 'block';
      box.innerHTML = '<h3>تقييم جاهزية مشروعك: ' + data.marketing_readiness_score + '/100</h3>'
        + '<p><strong>الباقة المقترحة:</strong> ' + data.recommended_package + '</p>'
        + '<ul>' + data.observable_gaps_ar.map(x => '<li>' + x + '</li>').join('') + '</ul>'
        + '<p>' + data.cta_ar + '</p>';
    });
  </script>
</body>
</html>
"""

_AUTONOMOUS_ROTATION = [
    # Dept A — Executive Management (worker_executive)
    ("EMP-001", "عمر (CEO): مراجعة الأولويات التجارية اليومية وتنسيق الأقسام السبعة نحو هدف 10,000 جنيه"),
    ("EMP-002", "زياد (CTO): مراقبة أداء العمال السبعة الخفاف وتوزيع حصص مزودي الذكاء الاصطناعي"),
    # Dept B — Growth & Market Intelligence (worker_growth)
    ("EMP-003", "سيف (Growth Dir): متابعة توزيع محركات الاستحواذ المجانية 40/25/20/15 بدون إعلانات"),
    ("EMP-004", "يوسف (Intent Hunter): فحص وتحديث أولويات الفرص المصرية ذات نية الشراء العالية"),
    ("EMP-005", "كريم (Lead Hunter): تدقيق قاعدة البيانات الموحدة للفرص ومنع أي تكرار في الأنشطة"),
    ("EMP-006", "مريم (Market Analyst): مراجعة مصفوفة أسعار الـ 14 منافس في السوق المصري والعربي"),
    ("EMP-007", "آدم (Business Analyst): مراجعة درجات التأهيل الموضوعية للفرص وتحديد الباقة الأنسب لكل نشاط"),
    ("EMP-031", "عاصم (Organic Audience Growth): متابعة نمو متابعي صفحة Power2Tech وتجارب السلاسل المصرية الخمسة بدون إعلانات"),
    ("EMP-033", "بسمة (Community & Business Dev): رصد فرص مجتمعات أصحاب المشاريع في مصر وتحويل مستخدمي الأدوات المجانية لمحادثات حقيقية"),
    # Dept C — Marketing & Creative Production (worker_creative)
    ("EMP-008", "ليلى (Marketing Dir): متابعة إعادة إطلاق هوية Power To Tech وخطة النمو العضوي"),
    ("EMP-009", "نور (Copywriter): مراجعة وصقل نصوص الـ 15 بوست إطلاقي وكابشنز اللهجة المصرية"),
    ("EMP-010", "يارا (Creative Designer): مراجعة قوالب الهوية البصرية وتصاميم عينات القطاعات"),
    ("EMP-011", "فارس (AI Video Producer): متابعة جاهزية فيديو الإطلاق بصوت الست 30fps وتحضير سكريبت الفيديو القادم"),
    ("EMP-012", "جنى (Social Media Mgr): تجهيز جدول الـ 30 يوم وتنظيم النشر الرسمي المعتمد على فيسبوك"),
    # Dept D — Sales (worker_sales)
    ("EMP-013", "مازن (Sales Dir): متابعة خط المبيعات وتوزيع الفرص المؤهلة بالتساوي 50/50 بين أحمد ورنا"),
    ("EMP-014", "طارق (Outreach): تجهيز وتحديث مسودات التواصل الأول المخصصة في قائمة موافقة المؤسس"),
    ("EMP-015", "سلمى (Demo Specialist): التحقق من صلاحية صفحات العروض المخصصة الـ 5 (Private HTML Demos)"),
    ("EMP-016", "أحمد (Closer A - Consultative): تحضير سيناريو البيع الاستشاري للفرص المؤهلة المسندة له"),
    ("EMP-017", "رنا (Closer B - Value-Based): تحضير مقارنة القيمة والعائد ROI للفرص المؤهلة المسندة لها"),
    ("EMP-018", "ملك (Follow-up & Objections): تجهيز ردود الاعتراضات الشائعة ومراجعة تفضيلات التواصل"),
    ("EMP-032", "عمرو (Multi-Channel Outreach): تجهيز ومراجعة قائمة التواصل متعدد القنوات الآمن (Messenger/Instagram/WhatsApp/Email) بموافقة ومعدل آمن"),
    # Dept E — Partnerships (worker_partnerships)
    ("EMP-019", "شريف (Partnerships Dir): متابعة ملفات وكالات White-Label المستهدفة (Marklinica, Dot IT, GrowAxis)"),
    ("EMP-020", "هنا (Referral Mgr): تنظيم برنامج عمولات الإحالة 15% للمصممين والمطورين في مصر"),
    ("EMP-021", "خالد (Customer Revival): مراجعة ملف إحياء استفسارات صفحة Power2Tech التاريخية (2022–2023)"),
    # Dept F — Operations & Technology (worker_operations)
    ("EMP-022", "محمود (Operations Dir): مراجعة جاهزية التسليم والالتزام بمواعيد SLA وتكلفة التنفيذ"),
    ("EMP-023", "آية (Onboarding): التحقق من جاهزية قوالب مساحات العملاء المعزولة (ملابس، مطاعم، سوبر ماركت)"),
    ("EMP-024", "ندى (Customer Success): مراجعة مؤشرات رضا العملاء وتجهيز تقارير الأداء الشهرية"),
    ("EMP-025", "علي (Integration Eng): فحص جاهزية Webhook Meta HMAC-SHA256 وواجهات الربط الرسمية"),
    ("EMP-026", "حسن (DevOps): مراقبة صحة السيرفر وملفات النسخ الاحتياطي وخطط النشر السحابي المجاني"),
    # Dept G — Finance, Quality & Control (worker_governance)
    ("EMP-027", "مصطفى (CFO): تحديث الحسابات الحتمية، فائض التشغيل النقدي، والتأكد من هامش مساهمة ≥ 65%"),
    ("EMP-028", "هاجر (QA Dir): تدقيق جودة اللغة المصرية والهوية البصرية ومطابقة معايير القبول"),
    ("EMP-029", "ريم (Compliance & Security): فحص الأمان، الامتثال، منع التكرار، وقوائم الرفض Opt-out"),
    ("EMP-030", "ياسين (Independent Auditor): تدقيق بطولات الموظفين الخمسة والتأكد من نزاهة كافة الأرقام"),
]
_CYCLE_INDEX = 0


def _execute_one_company_cycle(db_path: str | None = None) -> dict[str, Any]:
    """Execute one real, auditable task on the next employee across all 30 AI employees."""
    global _CYCLE_INDEX
    with db_session(db_path) as conn:
        if is_emergency_stop_active(conn):
            return {"status": "paused_emergency_stop", "timestamp_cairo": now_cairo_iso()}
        emp_id, objective = _AUTONOMOUS_ROTATION[_CYCLE_INDEX % len(_AUTONOMOUS_ROTATION)]
        _CYCLE_INDEX += 1
        task = create_task_contract(
            conn,
            assigned_employee_id=emp_id,
            requester_employee_id="EMP-001",
            objective=objective,
            priority=2,
            validation_criteria="Real live autonomous worker cycle verified against database state.",
        )
        done = execute_task(conn, task["id"])
        if _CYCLE_INDEX % 5 == 0:
            refresh_competitions(conn)
        return {
            "status": "executed",
            "cycle_index": _CYCLE_INDEX,
            "employee_id": emp_id,
            "task_id": done["id"],
            "evidence": done.get("completion_evidence"),
            "timestamp_cairo": now_cairo_iso(),
        }


async def _autonomous_company_worker_loop(db_path: str | None = None) -> None:
    """Continuous autonomous execution loop covering ALL 30 AI employees without waiting for manual prompts."""
    await asyncio.sleep(1.5)
    # Kickoff sweep: activate ALL 30 employees sequentially across the 7 lightweight workers
    for _ in range(len(_AUTONOMOUS_ROTATION)):
        try:
            _execute_one_company_cycle(db_path)
        except Exception:
            pass
        await asyncio.sleep(0.35)
    # Ongoing autonomous cadence: execute next employee task every 15 seconds while emergency_stop is off
    while True:
        await asyncio.sleep(15.0)
        try:
            _execute_one_company_cycle(db_path)
        except Exception:
            pass


app = create_app(enable_live_loop=True)
