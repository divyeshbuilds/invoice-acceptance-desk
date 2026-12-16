# 1. Startup Reality Audit — Invoice Acceptance AI
Date: 2026-12-16 | Founder: Devansh / Divyesh Builds | Status labels used throughout

## 1 Executive summary
[VERIFIED] India B2B late payment is massive; supplier invoices get parked by three-way match failure and short-paid by debit notes. [HYPOTHESIS] Affordable supplier-side acceptance desk for manufacturing SMEs is underserved. Recommendation: VALIDATE FURTHER + build free MVP in parallel per founder override. Score 6.85/10.

## 2 Biggest business problems discovered
1 Debit-note/short-pay closure (consultant claim 5-12% billing, needs proof)
2 Parked invoice / PO-GRN-invoice match failure
3 GST/GSTR-2B block
4 Payment-run miss
5 Evidence fragmentation across dispatch/quality/finance

## 3 Market research with sources
Rs8.1 lakh crore MSME delayed payments (Economic Survey 2025-26 via Parliament). Samadhaan 2,56,892 applications, Rs55,244cr claimed, Rs22,097cr outstanding Dec 2025. Atradius India 2026: 87% paid late, quality disputes 54%, approval 27%, complex process 24%. Ardent: 19.9% invoice exception rate, 38.3% straight-through, $9.84 vs $2.65 cost/invoice. Auto MSMEs ~80% of manufacturers, Rs2.4-2.9 lakh crore turnover (Vector/ACMA).

## 4 Target customer analysis
Auto/engineering/fabrication suppliers, 20-200 staff, 3+ OEM/Tier-1/corporate buyers, 100+ invoices/mo. Buyer: owner/finance head. User: accounts executive. Reach: associations, LinkedIn, website forms, CA/Tally partners. 60-company list built; first-15 outreach pack ready; founder sends.

## 5 Competitor comparison
Buyer-side India: Cashflo, ClearTax AP, RazorpayX Rs1,499-9,799/mo, Zoho Rs749-7,999/mo, Tally+Docs. Global: Ariba, Coupa, Basware, HighRadius, Tipalti, BILL. Supplier-side: GGA human service, TReDS accepted-only, reminder tools. Gap: affordable supplier acceptance + debit closure SaaS.

## 6 Business opportunity scorecard
Financial 9, Frequency 8, WTP/use 6, Accessibility 5, Competition gap 6, Tech 8, Integration 5, Low-risk 5. Weighted 6.85/10.

## 7 Customer interview questions
See STAGE-2-DISCOVERY-PLAN.md (11 past-event questions).

## 8 Recommended product and MVP
Invoice Acceptance Desk: cases, deterministic checker, debit queue, buyer rules, evidence pack, export/delete. Free core; Pro subscription designed, payment inactive until validation.

## 9 Complete technical architecture
V1 local-first web (private browser data). V2 Next.js TS + FastAPI + Postgres/Supabase + object storage + queue, modular monolith, LLM structured extraction with human review, deterministic matching.

## 10 Development and operating cost estimates [ASSUMPTION]
V1 hosting near Rs0-500/mo. V2: hosting/DB/storage Rs2,000-8,000/mo at pilot scale; AI/OCR Rs3-15/invoice; support biggest cost. Break-even illustration in audit.

## 11 Business and technical risk analysis
Portal access, privacy, extraction error, GST changes, sales trust, incumbent expansion, founder JEE time, free-tier AI cost. Mitigations in blueprint.

## 12 Go / No-Go recommendation
GO to validation + free MVP. NO-GO to paid scale, integrations, AI extraction claims until interview/pilot gate passes.

## 13 First 14-day execution roadmap
D1-3 list/script (done), D3-10 interviews, D10-12 ROI, D12-14 concierge pilots, D14 decision. Web MVP parallel.
