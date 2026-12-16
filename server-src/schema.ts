import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const invoiceCases = sqliteTable("invoice_cases", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  invoiceNo: text("invoice_no").notNull(),
  buyer: text("buyer").notNull(),
  buyerGstin: text("buyer_gstin").notNull().default(""),
  invoiceGstin: text("invoice_gstin").notNull().default(""),
  poNo: text("po_no").notNull().default(""),
  poQty: real("po_qty").notNull().default(0),
  invoiceQty: real("invoice_qty").notNull().default(0),
  grnQty: real("grn_qty"),
  poRate: real("po_rate").notNull().default(0),
  invoiceRate: real("invoice_rate").notNull().default(0),
  poTaxRate: real("po_tax_rate").notNull().default(18),
  invoiceTaxRate: real("invoice_tax_rate").notNull().default(18),
  invoiceAmount: real("invoice_amount").notNull().default(0),
  invoiceDate: text("invoice_date").notNull().default(""),
  dueDate: text("due_date").notNull().default(""),
  paymentRunDate: text("payment_run_date").notNull().default(""),
  status: text("status", { enum: ["draft", "ready", "submitted", "parked", "accepted", "short_paid", "paid"] }).notNull().default("draft"),
  docs: text("docs").notNull().default("{}"),
  parkedReason: text("parked_reason").notNull().default(""),
  owner: text("owner").notNull().default(""),
  nextAction: text("next_action").notNull().default(""),
  notes: text("notes").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const debitNotes = sqliteTable("debit_notes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  caseId: integer("case_id"),
  buyer: text("buyer").notNull(),
  debitNo: text("debit_no").notNull().default(""),
  amount: real("amount").notNull().default(0),
  reason: text("reason", { enum: ["quality", "rate_difference", "quantity_shortage", "damage", "warranty", "line_stop", "gst_itc", "other"] }).notNull().default("other"),
  status: text("status", { enum: ["open", "contested", "accepted", "recovered", "written_off"] }).notNull().default("open"),
  owner: text("owner").notNull().default(""),
  dueDate: text("due_date").notNull().default(""),
  notes: text("notes").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const buyerRules = sqliteTable("buyer_rules", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  buyer: text("buyer").notNull(),
  gstin: text("gstin").notNull().default(""),
  paymentRun: text("payment_run").notNull().default(""),
  requiredDocs: text("required_docs").notNull().default("[]"),
  qtyTolerancePct: real("qty_tolerance_pct").notNull().default(0),
  rateTolerancePct: real("rate_tolerance_pct").notNull().default(0),
  notes: text("notes").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  companyName: text("company_name").notNull().default(""),
  ownGstin: text("own_gstin").notNull().default(""),
});
