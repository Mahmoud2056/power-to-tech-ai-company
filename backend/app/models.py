"""Pydantic models & contracts for Power To Tech Autonomous AI Company 4.0."""
from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

SALES_STAGES = [
    "Discovered",
    "Qualified",
    "Demo Prepared",
    "Eligible Contact",
    "Interested",
    "Demonstration",
    "Proposal",
    "Verified Payment",
    "Onboarding",
    "Delivery",
    "Renewal",
]

ALLOWED_STAGE_TRANSITIONS = {
    "Discovered": {"Qualified"},
    "Qualified": {"Demo Prepared", "Eligible Contact"},
    "Demo Prepared": {"Eligible Contact", "Interested"},
    "Eligible Contact": {"Interested", "Demo Prepared"},
    "Interested": {"Demonstration", "Proposal"},
    "Demonstration": {"Proposal"},
    "Proposal": {"Verified Payment"},
    "Verified Payment": {"Onboarding"},
    "Onboarding": {"Delivery"},
    "Delivery": {"Renewal"},
    "Renewal": {"Renewal"},
}


class TaskContractCreate(BaseModel):
    assigned_employee_id: str
    requester_employee_id: str = "FOUNDER"
    objective: str = Field(..., min_length=3, max_length=2000)
    inputs: dict[str, Any] = Field(default_factory=dict)
    allowed_tools: list[str] = Field(default_factory=list)
    expected_output_schema: dict[str, Any] = Field(default_factory=dict)
    priority: int = Field(default=2, ge=1, le=5)
    cost_limit_egp: float = Field(default=5.0, ge=0.0, le=500.0)
    deadline: Optional[str] = None
    approval_required: bool = False
    validation_criteria: str = ""
    dependency_task_ids: list[str] = Field(default_factory=list)
    max_retries: int = Field(default=2, ge=0, le=5)


class FounderCommandRequest(BaseModel):
    command_ar: str = Field(..., min_length=2, max_length=2000)


class EmployeeStatusUpdate(BaseModel):
    status: Literal["active", "idle", "paused", "stopped"]


class LeadCreate(BaseModel):
    business_name: str = Field(..., min_length=2)
    industry: str
    city: str = "Cairo"
    source_engine: str = "Engine A — Intent Hunter"
    source_url: str
    source_date: Optional[str] = None
    source_verified: bool = True
    contact_channel: str = "official_website_form"
    contact_value: str
    consent_status: str = "public_business_inquiry_pending_approval"
    observable_issues: list[str] = Field(default_factory=list)
    assigned_hunter_id: str = "EMP-004"
    notes: str = ""


class LeadStageUpdate(BaseModel):
    target_stage: str
    payment_verified: bool = False
    payment_reference: Optional[str] = None
    note: str = ""


class LeadConsentUpdate(BaseModel):
    consent_status: Literal[
        "opted_in",
        "inbound_inquiry",
        "existing_authorized_relationship",
        "public_business_inquiry_pending_approval",
        "opted_out",
    ]
    suppressed: bool = False
    suppression_reason: Optional[str] = None


class OutreachCreate(BaseModel):
    lead_id: str
    employee_id: str = "EMP-014"
    channel: str = "official_email_or_inbox"
    message_ar: str
    personalized_reason: str
    idempotency_key: Optional[str] = None


class ProposalCreate(BaseModel):
    lead_id: str
    package_id: str
    closer_id: str = "EMP-016"
    discount_pct: float = Field(default=0.0, ge=0.0, le=40.0)


class PaymentVerifyRequest(BaseModel):
    proposal_id: str
    amount_egp: float = Field(..., gt=0)
    payment_reference: str = Field(..., min_length=3)
    method: str = "instapay_or_bank_transfer"
    is_mock_test: bool = False


class ExpenseRecordRequest(BaseModel):
    entry_type: Literal[
        "direct_delivery_cost",
        "onboarding_cost",
        "infra_cost",
        "ai_cost",
        "ad_spend",
        "referral_commission",
        "refund",
        "tax_provision",
        "founder_labor",
    ]
    amount_egp: float = Field(..., gt=0)
    employee_id: Optional[str] = None
    customer_id: Optional[str] = None
    service_code: Optional[str] = None
    note: str


class AIProviderUpdate(BaseModel):
    provider_id: str
    display_name: str
    model_name: str
    endpoint: str
    api_key: Optional[str] = None
    priority: int = Field(default=1, ge=1, le=20)
    token_budget: int = Field(default=1000000, ge=1000)
    rate_limit_rpm: int = Field(default=30, ge=1, le=1000)
    fallback_provider_id: Optional[str] = None
    enabled: bool = True
    allowed_for_confidential_data: bool = False


class BusinessAnalyzerInput(BaseModel):
    business_name: str = Field(..., min_length=2)
    industry: str
    city: str = "Cairo"
    page_or_website_url: str
    posts_per_month: int = Field(default=4, ge=0, le=200)
    has_whatsapp_automation: bool = False
    has_online_catalog_or_menu: bool = False
    monthly_inquiries_estimate: int = Field(default=150, ge=0, le=100000)
    contact_channel: str = "whatsapp_opt_in"
    contact_value: str
    consent_opt_in: bool = True


class TenantWorkspaceCreate(BaseModel):
    tenant_id: str = Field(..., min_length=3)
    business_name: str
    industry: Literal[
        "clothing",
        "supermarket",
        "restaurant",
        "beauty",
        "pharmacy",
        "agency",
        "small_business",
    ]
    subscription_package_id: str = "pkg_power_growth"
    catalog: list[dict[str, Any]] = Field(default_factory=list)
    faqs: list[dict[str, str]] = Field(default_factory=list)
    delivery_zones: list[str] = Field(default_factory=list)


class TenantMessageRequest(BaseModel):
    customer_message: str
    channel: str = "messenger"


class EmergencyStopRequest(BaseModel):
    enabled: bool
    reason: str = "Founder manual toggle"


class AdApprovalRequest(BaseModel):
    approved: bool
    current_month: int = Field(default=2, ge=1, le=24)
    budget_cap_egp: float = Field(default=5000.0, ge=0.0, le=5000.0)


class FinancialProjectionRequest(BaseModel):
    scenario: Literal["conservative", "base", "optimistic"] = "base"
    months: int = Field(default=12, ge=1, le=24)
    starting_growth_customers: int = Field(default=4, ge=0, le=100)
    starting_sales_customers: int = Field(default=2, ge=0, le=100)
    monthly_new_customers: int = Field(default=3, ge=0, le=100)
    monthly_churn_rate_pct: float = Field(default=10.0, ge=0.0, le=60.0)
    cac_egp: float = Field(default=650.0, ge=0.0, le=20000.0)
    founder_hours_per_month: float = Field(default=40.0, ge=0.0, le=300.0)
