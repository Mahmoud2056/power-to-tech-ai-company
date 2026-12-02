# POWER TO TECH — 30 NAMED AI EMPLOYEE REGISTRY

All 30 persistent AI employees are registered in SQLite/PostgreSQL (`employees` table, `backend/app/agents/registry.py`) and run across **7 lightweight execution workers** (`worker_executive`, `worker_growth`, `worker_creative`, `worker_sales`, `worker_partnerships`, `worker_operations`, `worker_governance`). These are disclosed AI employees, never presented deceptively as human staff.

| ID | Arabic | English | Role | Dept | Manager | Execution Worker |
|---|---|---|---|---|---|---|
| EMP-001 | عمر | Omar | Chief Executive Officer | A — Executive | FOUNDER | `worker_executive` |
| EMP-002 | زياد | Ziad | Chief Technology Officer | A — Executive | EMP-001 | `worker_executive` |
| EMP-003 | سيف | Seif | Growth Director | B — Growth | EMP-001 | `worker_growth` |
| EMP-004 | يوسف | Youssef | Intent Hunter | B — Growth | EMP-003 | `worker_growth` |
| EMP-005 | كريم | Karim | Lead Hunter | B — Growth | EMP-003 | `worker_growth` |
| EMP-006 | مريم | Mariam | Market and Pricing Analyst | B — Growth | EMP-003 | `worker_growth` |
| EMP-007 | آدم | Adam | Business Analyst | B — Growth | EMP-003 | `worker_growth` |
| EMP-008 | ليلى | Layla | Marketing Director | C — Marketing | EMP-001 | `worker_creative` |
| EMP-009 | نور | Nour | Copywriter and Scriptwriter | C — Marketing | EMP-008 | `worker_creative` |
| EMP-010 | يارا | Yara | Creative Designer | C — Marketing | EMP-008 | `worker_creative` |
| EMP-011 | فارس | Fares | AI Video Producer | C — Marketing | EMP-008 | `worker_creative` |
| EMP-012 | جنى | Jana | Social Media Manager | C — Marketing | EMP-008 | `worker_creative` |
| EMP-013 | مازن | Mazen | Sales Director | D — Sales | EMP-001 | `worker_sales` |
| EMP-014 | طارق | Tarek | Outreach Specialist | D — Sales | EMP-013 | `worker_sales` |
| EMP-015 | سلمى | Salma | Personalized Demo Specialist | D — Sales | EMP-013 | `worker_sales` |
| EMP-016 | أحمد | Ahmed | Sales Closer A (Consultative) | D — Sales | EMP-013 | `worker_sales` |
| EMP-017 | رنا | Rana | Sales Closer B (Value-Based) | D — Sales | EMP-013 | `worker_sales` |
| EMP-018 | ملك | Malak | Follow-up & Objection Specialist | D — Sales | EMP-013 | `worker_sales` |
| EMP-019 | شريف | Sherif | Partnership Director | E — Partnerships | EMP-001 | `worker_partnerships` |
| EMP-020 | هنا | Hana | Referral Manager | E — Partnerships | EMP-019 | `worker_partnerships` |
| EMP-021 | خالد | Khaled | Customer Revival Specialist | E — Partnerships | EMP-019 | `worker_partnerships` |
| EMP-022 | محمود | Mahmoud | Operations Director | F — Operations | EMP-001 | `worker_operations` |
| EMP-023 | آية | Aya | Customer Onboarding Specialist | F — Operations | EMP-022 | `worker_operations` |
| EMP-024 | ندى | Nada | Customer Success Manager | F — Operations | EMP-022 | `worker_operations` |
| EMP-025 | علي | Ali | Integration Engineer | F — Operations | EMP-002 | `worker_operations` |
| EMP-026 | حسن | Hassan | DevOps & Infrastructure Engineer | F — Operations | EMP-002 | `worker_operations` |
| EMP-027 | مصطفى | Mostafa | Chief Financial Officer | G — Finance/QC | EMP-001 | `worker_governance` |
| EMP-028 | هاجر | Hager | Quality Assurance Director | G — Finance/QC | EMP-001 | `worker_governance` |
| EMP-029 | ريم | Reem | Compliance & Security Officer | G — Finance/QC | FOUNDER | `worker_governance` |
| EMP-030 | ياسين | Yassin | Independent Performance Auditor | G — Finance/QC | FOUNDER | `worker_governance` |
