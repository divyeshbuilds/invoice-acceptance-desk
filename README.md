# Invoice Acceptance Desk

**Free forever.** A supplier-side invoice acceptance and short-pay tracker for Indian
manufacturing SMEs (auto-component, engineering, fabrication) selling to OEM / Tier-1 /
corporate buyers.

Corporate buyers pay only after a three-way match (PO + GRN + invoice) joins a payment
run. Invoices get parked for quantity/rate mismatches, wrong GSTIN/plant, missing GRN or
quality documents, and debit notes quietly eat margin because nobody owns closure.
This desk fixes the process side:

- **Dashboard** — cases, value at risk (parked + short-paid), ready-to-submit count,
  open debit notes, acceptance rate, average readiness score.
- **Invoice Cases** — CRUD with PO/invoice/GRN quantities and rates, GSTINs, dates,
  payment-run date, document checklist, parked reason, owner, next action.
- **Acceptance Checker** — deterministic rules only: missing PO, duplicate invoice,
  GSTIN format/mismatch, quantity vs PO, GRN short, rate vs PO, tax mismatch, amount
  arithmetic, missing required documents, missed payment run, unowned parked cases.
  Every issue carries a fix. Score 0–100, verdict Ready / Fix first / Blocked.
- **Debit Note Queue** — quality / rate / shortage / warranty / line-stop deductions
  tracked open → contested → recovered / accepted / written off, with owner and due date.
- **Buyer Rules** — per-buyer GSTIN, required documents, qty/rate tolerances and
  payment-run cadence; the checker applies them automatically.
- **Evidence Pack** — PDF (jsPDF) and CSV exports, document checklist, copy-only buyer
  query drafts. Originals stay with you; nothing is fabricated.
- **Settings** — company name/GSTIN, JSON backup export/import, delete-all.

## Principles

- Starts empty. No demo data. Private, local-first data. No login, no bank access,
  no paywall, no auto-send — query drafts are copy-only and you send them yourself.
- No OCR/AI extraction yet and no accuracy claims. Deterministic checks on data you enter.
- Acceptance fixes process delays; it cannot force a cash-short buyer to pay early.

## Stack

React + TypeScript + Tailwind CSS, Lucide icons, Recharts, jsPDF. Typed server actions
with a per-app SQLite database (Drizzle ORM migrations in `drizzle/`).

## Repository

Intended public repo: `divyeshbuilds/invoice-acceptance-desk`.
Research and stage docs live in `invoice-acceptance-ai/docs/` (Startup Reality Audit,
Stage 1 Opportunity Intelligence, Stage 2 Discovery Plan).

## Roadmap (only after customer validation)

CSV/Tally import, OCR/AI document extraction with human review, buyer-portal status
integrations. Revenue, if users come: donations / association sponsors — never data sales,
never a paywall on the core.
