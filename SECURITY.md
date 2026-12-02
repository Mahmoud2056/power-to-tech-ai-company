# POWER TO TECH — SECURITY, PRIVACY & COMPLIANCE (EMP-029 REEM)

All controls below are implemented in `backend/app/security.py` and verified via automated pytest checks (`tests/test_company_suite.py`).

## 1. Implemented Security Controls
- **RBAC (`check_rbac`):** Strict permission sets across `founder`, `executive`, `department_head`, `specialist`, `compliance`, `auditor`, and `customer_tenant`. Winning competitions NEVER modifies permissions or spending caps.
- **Multi-Tenant Isolation (`assert_tenant_isolation`):** Every workspace request validates `X-Tenant-Id` against the target `tenant_id`; cross-tenant access returns HTTP `403`.
- **Secrets Management:** Zero API keys stored in source code or frontend bundles. Provider keys are masked (`mask_secret`) in all API responses and logs; `.env` is excluded via `.gitignore`.
- **Meta Webhook Verification (`verify_webhook_signature`):** Constant-time HMAC-SHA256 verification against `X-Hub-Signature-256`; invalid/missing signatures return HTTP `403`.
- **Prompt Injection Defense (`detect_prompt_injection`):** Filters English & Arabic prompt-injection and privilege-escalation attempts across tasks, founder commands, outreach drafts, and customer workspace chats; logs incidents to `events`.
- **Consent, Suppression & Anti-Spam (`check_outreach_compliance`):**
  - Blocks outreach to any `suppressed` or `opted_out` lead immediately.
  - Blocks duplicate outreach to the same prospect (prevents double-contacting during competitions).
  - Enforces mandatory Founder Approval Queue before first-contact outreach.
  - Official APIs only; zero browser-automation scraping or spam evasion.
- **Idempotency (`idempotency_keys` table):** Prevents duplicate external actions on retries.
- **Pharmacy Safety Lock (`check_pharmacy_safety`):** Blocks medical diagnoses, prescriptions, dosages, and drug-interaction responses in pharmacy workspaces; immediately routes to human pharmacist handoff.
- **Global Emergency Stop (`/api/settings/emergency-stop`):** Single-click Founder kill switch that immediately blocks all new external actions and outreach.
- **Confidential Data Routing Policy:** `model_router.py` blocks confidential customer data from routing to providers whose `allowed_for_confidential_data == 0`.
