import type { ApiResponse } from "./api";
import type { api } from "./api";

export type State = ApiResponse<typeof api, "getState">;
export type InvoiceCase = State["cases"][number];
export type Debit = State["debits"][number];
export type BuyerRule = State["rules"][number];

export const DOCS = [
  { key: "po", label: "Purchase order" },
  { key: "invoice", label: "Tax invoice" },
  { key: "delivery_challan", label: "Delivery challan" },
  { key: "grn", label: "GRN / goods receipt" },
  { key: "quality_cert", label: "Quality certificate" },
  { key: "eway_bill", label: "E-way bill" },
  { key: "lr", label: "Transporter LR" },
] as const;
export const DEFAULT_REQUIRED = ["po", "invoice", "delivery_challan", "grn", "quality_cert"];

export const STATUS_LABEL: Record<InvoiceCase["status"], string> = {
  draft: "Draft", ready: "Ready to submit", submitted: "Submitted", parked: "Parked",
  accepted: "Accepted", short_paid: "Short-paid", paid: "Paid",
};
export const DEBIT_REASON_LABEL: Record<Debit["reason"], string> = {
  quality: "Quality rejection", rate_difference: "Rate difference", quantity_shortage: "Quantity shortage",
  damage: "Damage", warranty: "Warranty claim", line_stop: "Line-stop charge", gst_itc: "GST / ITC hold", other: "Other",
};
export const DEBIT_STATUS_LABEL: Record<Debit["status"], string> = {
  open: "Open", contested: "Contested", accepted: "Accepted", recovered: "Recovered", written_off: "Written off",
};

export const inr = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: n % 1 === 0 ? 0 : 2 });
export const fmtDate = (d: string) => {
  if (!d) return "—";
  const dt = new Date(`${d}T00:00:00`);
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};
export const parseDocs = (s: string): Record<string, boolean> => {
  try { const v = JSON.parse(s) as unknown; return v && typeof v === "object" ? (v as Record<string, boolean>) : {}; }
  catch { return {}; }
};
export const parseList = (s: string): string[] => {
  try { const v = JSON.parse(s) as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; }
  catch { return []; }
};
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export interface Issue { severity: "high" | "medium"; title: string; detail: string; fix: string }
export interface CheckResult { score: number; verdict: "Ready" | "Fix first" | "Blocked"; issues: Issue[] }

export function checkCase(c: InvoiceCase, all: InvoiceCase[], rules: BuyerRule[]): CheckResult {
  const issues: Issue[] = [];
  const rule = rules.find((r) => r.buyer.trim().toLowerCase() === c.buyer.trim().toLowerCase());
  const qtyTol = rule?.qtyTolerancePct ?? 0;
  const rateTol = rule?.rateTolerancePct ?? 0;
  const add = (severity: Issue["severity"], title: string, detail: string, fix: string) =>
    issues.push({ severity, title, detail, fix });

  if (!c.poNo.trim()) add("high", "Missing PO number", "Buyer AP cannot three-way match without a PO reference.", "Add the buyer's PO number exactly as printed on the purchase order.");
  const dup = all.find((o) => o.id !== c.id && o.invoiceNo.trim().toLowerCase() === c.invoiceNo.trim().toLowerCase()
    && o.buyer.trim().toLowerCase() === c.buyer.trim().toLowerCase());
  if (dup) add("high", "Possible duplicate invoice", `Invoice ${c.invoiceNo} already exists for ${c.buyer}.`, "Check if this is a re-submission; if not, correct the invoice number before sending.");

  const invG = c.invoiceGstin.trim().toUpperCase();
  const buyG = (c.buyerGstin.trim() || rule?.gstin.trim() || "").toUpperCase();
  if (!invG) add("high", "Buyer GSTIN missing on invoice", "Without the correct GSTIN the invoice may not appear in the buyer's GSTR-2B and payment gets held for ITC.", "Print the buyer's registered GSTIN on the tax invoice.");
  else if (!GSTIN_RE.test(invG)) add("high", "GSTIN format looks wrong", `"${invG}" is not a valid 15-character GSTIN format.`, "Copy the GSTIN from the buyer's registration / PO, character by character.");
  else if (buyG && invG !== buyG) add("high", "GSTIN mismatch", `Invoice shows ${invG} but buyer record is ${buyG}. Wrong plant/GSTIN is a common park reason.`, "Confirm which plant/GSTIN received the goods and reissue or amend as the buyer requires.");

  if (c.poQty > 0 && c.invoiceQty > 0) {
    const diffPct = Math.abs(c.invoiceQty - c.poQty) / c.poQty * 100;
    if (diffPct > qtyTol) add("high", "Quantity mismatch vs PO",
      `PO qty ${c.poQty}, invoice qty ${c.invoiceQty} (${diffPct.toFixed(1)}% difference, tolerance ${qtyTol}%).`,
      "Invoice only the delivered quantity, or get a PO amendment for the excess.");
  } else if (c.invoiceQty <= 0) add("medium", "Invoice quantity not recorded", "Quantity is needed to verify the three-way match.", "Enter the invoiced quantity from the tax invoice.");

  if (c.grnQty === null) {
    if (["submitted", "parked", "accepted", "short_paid"].includes(c.status))
      add("high", "No GRN quantity recorded", "The plant's goods receipt, not your invoice, decides what is paid. No GRN on record means acceptance is unproven.", "Ask buyer stores for the GRN number/qty and record it here.");
    else add("medium", "GRN not yet recorded", "Delivery evidence is incomplete until goods receipt is confirmed.", "Follow up with buyer stores after delivery and record GRN qty.");
  } else if (c.invoiceQty > 0 && c.grnQty < c.invoiceQty) {
    add("high", "GRN short vs invoice", `GRN qty ${c.grnQty} is less than invoice qty ${c.invoiceQty}. Buyer will likely short-pay the gap.`,
      "Check partial delivery / QC hold / rejection, then raise a supplementary invoice or credit note as agreed.");
  }

  if (c.poRate > 0 && c.invoiceRate > 0) {
    const diffPct = Math.abs(c.invoiceRate - c.poRate) / c.poRate * 100;
    if (diffPct > rateTol) add("high", "Rate mismatch vs PO",
      `PO rate ${inr(c.poRate)}, invoice rate ${inr(c.invoiceRate)} (${diffPct.toFixed(1)}% difference, tolerance ${rateTol}%).`,
      "Get the PO amended for the revised rate before submission, or invoice at the PO rate.");
  } else if (c.invoiceRate <= 0) add("medium", "Invoice rate not recorded", "Rate is needed to verify value against the PO.", "Enter the per-unit rate from the tax invoice.");

  if (c.poTaxRate !== c.invoiceTaxRate)
    add("medium", "Tax rate differs from PO", `PO tax ${c.poTaxRate}% vs invoice tax ${c.invoiceTaxRate}%.`, "Confirm the correct GST rate/HSN with the buyer; a mismatch can block ITC and payment.");

  if (c.invoiceQty > 0 && c.invoiceRate > 0 && c.invoiceAmount > 0) {
    const expected = c.invoiceQty * c.invoiceRate * (1 + c.invoiceTaxRate / 100);
    const diff = Math.abs(expected - c.invoiceAmount);
    if (diff > Math.max(1, expected * 0.005))
      add("medium", "Invoice amount does not add up",
        `Qty × rate + tax = ${inr(Math.round(expected))}, but invoice amount recorded is ${inr(c.invoiceAmount)} (difference ${inr(Math.round(diff))}). Freight/other charges may explain it.`,
        "Reconcile freight, packing or rounding; note the breakup so buyer AP does not park it.");
  }
  if (c.invoiceAmount <= 0) add("medium", "Invoice amount not recorded", "Amount is needed for value-at-risk tracking.", "Enter the total invoice value including tax.");

  const docs = parseDocs(c.docs);
  const required = rule && parseList(rule.requiredDocs).length ? parseList(rule.requiredDocs) : DEFAULT_REQUIRED;
  for (const key of required) {
    if (!docs[key]) {
      const label = DOCS.find((d) => d.key === key)?.label ?? key;
      add(key === "grn" || key === "po" ? "high" : "medium", `Missing document: ${label}`,
        `${c.buyer} requires ${label.toLowerCase()} for acceptance${rule ? " (per your buyer rules)" : " (default checklist)"}.`,
        `Attach ${label.toLowerCase()} to the submission pack and tick it here.`);
    }
  }

  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (!c.invoiceDate) add("medium", "Invoice date missing", "Ageing and due-date tracking need the invoice date.", "Enter the date printed on the tax invoice.");
  else if (new Date(`${c.invoiceDate}T00:00:00`) > today)
    add("medium", "Invoice date is in the future", `Invoice date ${fmtDate(c.invoiceDate)} has not arrived yet.`, "Correct the invoice date; future-dated invoices get parked.");
  if (c.invoiceDate && c.dueDate && c.dueDate < c.invoiceDate)
    add("medium", "Due date before invoice date", `Due ${fmtDate(c.dueDate)} is before invoice ${fmtDate(c.invoiceDate)}.`, "Fix the credit terms / due date.");
  if (["submitted", "accepted"].includes(c.status) && !c.paymentRunDate)
    add("medium", "Payment-run date not tracked", "Clearing match one day after the run can mean waiting a full cycle.", "Ask buyer AP for the next payment-run date and record it.");
  if (c.paymentRunDate && c.status !== "paid" && new Date(`${c.paymentRunDate}T00:00:00`) < today)
    add("high", "Payment run missed", `Payment run ${fmtDate(c.paymentRunDate)} has passed and this invoice is still ${STATUS_LABEL[c.status].toLowerCase()}.`,
      "Ask buyer AP why it missed the run and confirm the next run date in writing.");
  if (c.status === "parked") {
    if (!c.parkedReason.trim()) add("high", "Parked with no reason recorded", "A parked invoice without a reason has no owner and no closure path.", "Record the exact reason buyer AP / portal gave.");
    if (!c.owner.trim() || !c.nextAction.trim()) add("medium", "Parked case needs owner + next action", "Unowned parked invoices age silently.", "Assign one owner and one next action with a date.");
  }

  const high = issues.filter((i) => i.severity === "high").length;
  const med = issues.length - high;
  const score = Math.max(0, 100 - high * 18 - med * 8);
  const verdict = high === 0 && score >= 90 ? "Ready" : score < 60 || high >= 3 ? "Blocked" : "Fix first";
  return { score, verdict, issues };
}

export function queryDraft(c: InvoiceCase, check: CheckResult, company: string): string {
  const lines = [
    `Subject: Invoice ${c.invoiceNo}${c.poNo ? ` against PO ${c.poNo}` : ""} — acceptance status`,
    "",
    `Dear ${c.buyer} Accounts Payable team,`,
    "",
    `We submitted invoice ${c.invoiceNo}${c.invoiceDate ? ` dated ${fmtDate(c.invoiceDate)}` : ""} for ${inr(c.invoiceAmount)}${c.poNo ? ` against PO ${c.poNo}` : ""}.`,
    c.status === "parked" && c.parkedReason
      ? `We understand it is currently parked for: ${c.parkedReason}. Please confirm what is needed from our side to clear it.`
      : "Please confirm whether the invoice is accepted and matched with the GRN, and the payment-run date it is scheduled in.",
  ];
  if (check.issues.length) {
    lines.push("", "From our side we are checking the following before resubmission:");
    for (const i of check.issues.slice(0, 5)) lines.push(`- ${i.title}: ${i.fix}`);
  }
  lines.push("", "Thank you,", company || "[Your company name]");
  return lines.join("\n");
}

export function download(name: string, content: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
export function toCsv(headers: string[], rows: (string | number)[][]): string {
  return [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
}
