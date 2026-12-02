# POWER TO TECH — AGENT-TO-AGENT (A2A) PROTOCOLS

## 1. Execution Model: 30 Logical Agents on 7 Lightweight Workers
Rather than spinning up 30 costly microservices, all 30 employees execute as stateless event-driven handlers grouped into 7 domain workers backed by a persistent relational queue (`tasks` table) and append-only event bus (`events` table).

## 2. Canonical Task Contract (`TaskContractCreate` / `tasks` table)
Every inter-agent delegation MUST specify:
- `id` (unique `TSK-XXXXXXXX`), `assigned_employee_id`, `requester_employee_id`, `department`, `worker_group`
- `objective`, `inputs`, `allowed_tools`, `expected_output_schema`
- `priority` (1–5), `cost_limit_egp`, `deadline`
- `approval_required` & `approval_status`
- `dependency_task_ids` (enforced before execution; blocks with `blocked_dependency` until upstream tasks finish)
- `validation_criteria`, `completion_evidence`, `retry_count`, `max_retries`

## 3. Deterministic vs AI Boundaries
- **Strictly Deterministic Python Code:** Prices, contribution margin checks (≥ 65%), financial ledger math, unpaid vs paid cash separation, lead deduplication, sales stage state machine, consent/opt-out blocking, RBAC, tenant isolation, HMAC webhook validation, ad budget caps, emergency stop.
- **AI Models (Routed via `model_router.py`):** Egyptian Arabic copywriting, market analysis, voiceover synthesis (`gemini-3.8-flash-tts`), creative visuals, business recommendations.

## 4. Memory Architecture (`memories` table)
Four isolated scopes: `company`, `department`, `employee`, and `customer` (tenant-isolated).

## 5. Founder Natural Egyptian Arabic Dispatch
Endpoint `POST /api/founder/command` parses commands directly in Egyptian Arabic (e.g., `يا عمر...`, `يا مريم...`, `يا فارس...`, `يا مصطفى...`, `يا ريم...`), creates an audited TaskContract, runs Reem's prompt-injection filter, executes on the assigned worker, records token cost, and returns structured Arabic output + completion evidence.
