# Invoice Acceptance Desk

**Live app: https://divyeshbuilds.github.io/invoice-acceptance-desk/**

Free, no signup, starts empty. An acceptance-to-cash control tower with an
approval-first AI agent for Indian manufacturing suppliers selling to OEM,
Tier-1 and corporate buyers — the people whose invoices get parked for a GRN
short by 40 pieces, and who find out three weeks later.

Your data stays in your own browser (local storage). There is no server, no
account and no analytics in this build, so nothing about your buyers leaves
your device unless you explicitly ask a provider you chose.

## The Acceptance Agent

The agent reads your cases, debit notes, acceptance clocks and 13-week cash,
then does the thinking a busy owner keeps postponing:

- **Today's action plan** — urgency first, then money. Every line says why,
  what it's worth, and hands you the tool: create a task, draft the buyer
  query, open the section, edit the case.
- **Risk alerts** — receivables concentrated in one buyer, ancient invoices,
  parked cases with no owner, duplicates, deductions as a share of receivables.
- **Ask the desk** — "what should I do today?", an invoice number, a buyer
  name, cash this week, deductions, risks. English or Hinglish, with voice
  in and out where the browser supports it.
- **Buyer query drafts** in polite, firm (cites the 45-day MSMED cap and the
  interest so far) and escalation tones, written from the case's real dates,
  amounts, park reason and checker issues.
- **Debit recovery steps** — the evidence, owner, honest argument and GST
  treatment for that kind of deduction, in the order that works.
- **Evidence checklist, what-if sliders, a task list and a hash-chained
  audit log.**

Two honesty rules run through all of it. The built-in engine is authored
rules over your real numbers, not a pretend LLM — every figure can be checked
by hand. And the agent has no send button: drafts sit in an approval queue
until a human approves and copies them. If you want open-ended answers you can
bring your own OpenAI-compatible API key; it lives only in your browser, never
in a backup, a chat or this repository.

## The desk underneath

1. **Bulk import** — CSV, XLSX, Tally XML and Zoho exports with column
   mapping, duplicate and GSTIN checks, and a review table before anything
   is created.
2. **Acceptance clocks** — 15-day deemed acceptance, IRN 30-day window,
   45-day MSMED cap, agreed due date, buyer payment run, debit dispute
   window, Rule 37 180-day ITC, Section 34 credit-note deadline.
3. **Checker + GST** — PO/GRN/invoice three-way match, GSTIN check digit,
   CGST/SGST vs IGST, IRN hash, signed QR payload, all offline.
4. **Debits** — payment-advice waterfall (TDS, quality, FOMP, price-down,
   line-stop, retention…) and a recovery queue with owners.
5. **Cash** — 13-week weighted forecast, ageing, DSO by buyer, TReDS vs
   cash-credit vs early-payment discount.
6. **Inbox + docs** — paste a buyer email or WhatsApp query, PDF text intake
   and OCR with human review before anything is saved.
7. **Buyers** — playbooks (required documents, tolerances, run cadence) the
   checker applies automatically, plus a pre-dispatch gate.
8. **Samadhaan** — MSMED interest, ODR/Samadhaan evidence pack, drafted for
   you to file yourself.
9. **Free repos** — credits and the honest integration roadmap: what
   runs today (Tesseract.js), what's planned, stars and licences.
10. **Evidence + Settings** — PDF/CSV packs, encrypted backup (AES-256-GCM),
   audit log, profiles, delete-all.

## What it deliberately doesn't do

No lending, no buyer-portal scraping, no auto-send, no auto-filing, no cloud
OCR by default, no paywall on the core, and no demo data pretending to be
yours. Acceptance work fixes process delays; it can't force a cash-short
buyer to pay early, and the app says so where it matters. Clock dates use the
invoice date as the honest base — treat them as "no later than" dates, not
legal advice.

## Free open source behind this desk

The app carries a **Free repos** page with the same list, because credit
belongs where users can see it. Star counts were checked against the GitHub
API on 20 December 2026 and will have moved since. "Used" means the code
really runs here today; "Planned" means it does not yet, and this README
will not pretend otherwise.

| Repository | Stars (20 Dec 2026) | Licence | Status | Role in this desk |
| --- | ---: | --- | --- | --- |
| [Tesseract.js](https://github.com/naptha/tesseract.js) | 38,904 | Apache-2.0 | **Used** | Browser OCR in Inbox + docs; the photo never leaves the device |
| [Ollama](https://github.com/ollama/ollama) | 190,823 | MIT | Planned | Local model on the office PC, so buyer data need not reach any cloud |
| [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) | 94,725 | Apache-2.0 | Planned | Server OCR with tables and line items for scanned PO/GRN/debit PDFs |
| [Docling](https://github.com/docling-project/docling) | 72,207 | MIT | Planned | Payment-advice PDFs into proper rows for the short-pay waterfall |
| [LiteLLM](https://github.com/BerriAI/litellm) | 65,374 | MIT* | Planned | One gateway to 100+ model APIs for the optional bring-your-own key |
| [CrewAI](https://github.com/crewAIInc/crewAI) | 62,077 | MIT | Planned | Specialist agents, only if one agent turns out not to be enough |
| [LangGraph](https://github.com/langchain-ai/langgraph) | 46,544 | MIT | Planned | Server agent graph with human approval checkpoints |
| [invoice2data](https://github.com/invoice-x/invoice2data) | 2,269 | MIT | Planned | Per-buyer advice templates; low stars, high fit |

\* LiteLLM's core is MIT; its `litellm/enterprise/` folder carries a
separate licence and this project would not use it.

The sensible order: Ollama first, since it may not need a server at all.
Then Docling + PaddleOCR when a server is worth running. LangGraph and
LiteLLM only when the agent moves off the browser. Whatever lands, the
approval queue stays — no repository gets a send button, and the free
browser core keeps working without any of them.

## Repository layout

- `index.html` + `assets/` — the live static app GitHub Pages serves.
- `client-src/` — the React + TypeScript source for that build, including
  `agent.tsx` (the agent) and `engine.ts` (deterministic clocks and money
  maths). `api.ts` is the browser-local storage layer.
- `server-src/` — the typed server actions and schema used by the Muse
  version of the same desk.
- `docs/` — the reality audit and blueprint this was built from.

Built by [Divyesh Builds](https://github.com/divyeshbuilds). Feedback from
real suppliers is worth more than stars — but a star helps other suppliers
find it.
