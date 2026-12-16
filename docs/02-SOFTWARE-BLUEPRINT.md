# 2. Software Blueprint — Invoice Acceptance AI
## PRD
Users: supplier owner, finance head, accounts exec. Jobs: submit clean invoice, unpark invoice, close debit note, hit payment run.
P0: auth/org (V2), invoice cases, checker, debit queue, buyer rules, evidence pack, audit, export/delete.
P1: CSV/Tally import, query drafts, reminders. P2: OCR/AI extraction, portal/GST integrations.
Pricing: Free core forever (founder decision). Pro subscription designed Rs2,999/mo pilot test, payment inactive until validation; no paywall on core safety features.

## UI/UX
Premium fintech, mobile-first, dashboard hero (parked + short-paid value), action queue, severity pills, bottom-sheet forms, floating nav, empty state 3 steps, English INR, accessible contrast/touch targets.

## Database schema (V2 Postgres)
organizations, users, memberships(role), buyers, buyer_rules, invoice_cases, invoice_lines, documents, checks/issues, debit_notes, evidence_packs, audit_logs, subscriptions. Tenant_id on every business table, RLS, soft delete + hard delete export flow.

## API architecture
REST /api/v1: cases CRUD, cases/:id/check, debit-notes CRUD, buyers/rules, evidence-pack generate, import/export, subscription webhook. Idempotency keys, pagination, validation, rate limits.

## GitHub structure
README, docs/, client/src, server/ (V2), standalone/, tests/, .github/workflows/ci.yml, .gitignore, LICENSE decision pending. No secrets, synthetic fixtures only.

## AI processing pipeline (V2, not claimed in V1)
Upload -> virus/type check -> OCR/LLM structured extraction with field evidence/confidence -> deterministic validation/matching -> human review low confidence -> issue report -> query draft approval. Never fabricate signatures/certificates/approvals; never auto-send.

## Security architecture
Auth, org isolation/RLS, RBAC, encryption transit/at rest, signed file URLs, audit log, secrets manager, input validation, prompt-injection treatment of documents, backup/restore, retention/delete, dependency scanning.

## Development tasks
V1 web MVP, checker rules + tests, debit queue, evidence export, GitHub publish. V2 auth/DB/storage, extraction eval set, billing, integrations.

## Testing strategy
Unit checker math/rules, API/tenant isolation, extraction precision/recall on labelled synthetic set, duplicate/missing/malicious docs, mobile audit, export/delete, backup restore drill.

## Deployment/launch
V1 GitHub + static hosting. V2 staging/prod, CI, monitoring, status, pilot onboarding checklist, support SLA, launch only after pilot gate.
Note: centime.com mentioned by founder 2026-12-16; ownership/role unknown, not used until confirmed.
