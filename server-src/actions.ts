import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const caseStatus = z.enum(["draft", "ready", "submitted", "parked", "accepted", "short_paid", "paid"]);
const debitReason = z.enum(["quality", "rate_difference", "quantity_shortage", "damage", "warranty", "line_stop", "gst_itc", "other"]);
const debitStatus = z.enum(["open", "contested", "accepted", "recovered", "written_off"]);
const str = (max = 300) => z.string().trim().max(max).default("");
const num = z.number().finite().min(0).max(1e12).default(0);

const caseShape = z.object({
  id: z.number(), invoiceNo: z.string(), buyer: z.string(), buyerGstin: z.string(), invoiceGstin: z.string(),
  poNo: z.string(), poQty: z.number(), invoiceQty: z.number(), grnQty: z.number().nullable(),
  poRate: z.number(), invoiceRate: z.number(), poTaxRate: z.number(), invoiceTaxRate: z.number(),
  invoiceAmount: z.number(), invoiceDate: z.string(), dueDate: z.string(), paymentRunDate: z.string(),
  status: caseStatus, docs: z.string(), parkedReason: z.string(), owner: z.string(), nextAction: z.string(), notes: z.string(),
});
const debitShape = z.object({
  id: z.number(), caseId: z.number().nullable(), buyer: z.string(), debitNo: z.string(), amount: z.number(),
  reason: debitReason, status: debitStatus, owner: z.string(), dueDate: z.string(), notes: z.string(),
});
const ruleShape = z.object({
  id: z.number(), buyer: z.string(), gstin: z.string(), paymentRun: z.string(), requiredDocs: z.string(),
  qtyTolerancePct: z.number(), rateTolerancePct: z.number(), notes: z.string(),
});
const ok = z.object({ ok: z.literal(true) });

export const Actions = {
  getState: defineAction({
    description: "Returns all invoice cases, debit notes, buyer rules and settings.",
    request: z.object({}),
    response: z.object({
      cases: z.array(caseShape), debits: z.array(debitShape), rules: z.array(ruleShape),
      settings: z.object({ companyName: z.string(), ownGstin: z.string() }),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [cases, debits, rules, s] = await Promise.all([
        db.select().from(schema.invoiceCases).orderBy(desc(schema.invoiceCases.id)),
        db.select().from(schema.debitNotes).orderBy(desc(schema.debitNotes.id)),
        db.select().from(schema.buyerRules).orderBy(asc(schema.buyerRules.buyer)),
        db.select().from(schema.settings).where(eq(schema.settings.id, 1)),
      ]);
      return {
        cases: cases.map(({ createdAt: _c, updatedAt: _u, ...rest }) => rest),
        debits: debits.map(({ createdAt: _c, ...rest }) => rest),
        rules: rules.map(({ createdAt: _c, ...rest }) => rest),
        settings: { companyName: s[0]?.companyName ?? "", ownGstin: s[0]?.ownGstin ?? "" },
      };
    },
  }),

  saveCase: defineAction({
    description: "Creates or updates one invoice case.",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      invoiceNo: z.string().trim().min(1, "Invoice number is required").max(80),
      buyer: z.string().trim().min(1, "Buyer is required").max(160),
      buyerGstin: str(20), invoiceGstin: str(20), poNo: str(80),
      poQty: num, invoiceQty: num, grnQty: z.number().finite().min(0).max(1e12).nullable().default(null),
      poRate: num, invoiceRate: num,
      poTaxRate: z.number().finite().min(0).max(100).default(18),
      invoiceTaxRate: z.number().finite().min(0).max(100).default(18),
      invoiceAmount: num, invoiceDate: str(10), dueDate: str(10), paymentRunDate: str(10),
      status: caseStatus.default("draft"), docs: z.string().max(2000).default("{}"),
      parkedReason: str(300), owner: str(120), nextAction: str(300), notes: str(2000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { id, ...rest } = args;
      const values = { ...rest, invoiceAmount: rest.invoiceAmount > 0 ? rest.invoiceAmount
        : Math.round(rest.invoiceQty * rest.invoiceRate * (1 + rest.invoiceTaxRate / 100)) };
      let savedId: number;
      if (id) {
        await db.update(schema.invoiceCases).set({ ...values, updatedAt: new Date() }).where(eq(schema.invoiceCases.id, id));
        savedId = id;
      } else {
        const [row] = await db.insert(schema.invoiceCases).values(values).returning();
        if (!row) throw new Error("Could not save the invoice case.");
        savedId = row.id;
      }
      ctx.invalidateQueries();
      return { id: savedId };
    },
  }),

  deleteCase: defineAction({
    description: "Deletes one invoice case.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.invoiceCases).where(eq(schema.invoiceCases.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveDebit: defineAction({
    description: "Creates or updates one debit note in the short-pay queue.",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      caseId: z.number().int().positive().nullable().default(null),
      buyer: z.string().trim().min(1, "Buyer is required").max(160),
      debitNo: str(80), amount: num, reason: debitReason.default("other"),
      status: debitStatus.default("open"), owner: str(120), dueDate: str(10), notes: str(2000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      let savedId: number;
      if (id) {
        await db.update(schema.debitNotes).set(values).where(eq(schema.debitNotes.id, id));
        savedId = id;
      } else {
        const [row] = await db.insert(schema.debitNotes).values(values).returning();
        if (!row) throw new Error("Could not save the debit note.");
        savedId = row.id;
      }
      ctx.invalidateQueries();
      return { id: savedId };
    },
  }),

  deleteDebit: defineAction({
    description: "Deletes one debit note.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.debitNotes).where(eq(schema.debitNotes.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveRule: defineAction({
    description: "Creates or updates one buyer's acceptance rules.",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      buyer: z.string().trim().min(1, "Buyer is required").max(160),
      gstin: str(20), paymentRun: str(120), requiredDocs: z.string().max(2000).default("[]"),
      qtyTolerancePct: z.number().finite().min(0).max(100).default(0),
      rateTolerancePct: z.number().finite().min(0).max(100).default(0),
      notes: str(2000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      let savedId: number;
      if (id) {
        await db.update(schema.buyerRules).set(values).where(eq(schema.buyerRules.id, id));
        savedId = id;
      } else {
        const [row] = await db.insert(schema.buyerRules).values(values).returning();
        if (!row) throw new Error("Could not save buyer rules.");
        savedId = row.id;
      }
      ctx.invalidateQueries();
      return { id: savedId };
    },
  }),

  deleteRule: defineAction({
    description: "Deletes one buyer's acceptance rules.",
    request: z.object({ id: z.number().int().positive() }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.buyerRules).where(eq(schema.buyerRules.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveSettings: defineAction({
    description: "Saves company name and own GSTIN used on evidence packs.",
    request: z.object({ companyName: str(160), ownGstin: str(20) }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.settings).values({ id: 1, ...args })
        .onConflictDoUpdate({ target: schema.settings.id, set: args });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  importData: defineAction({
    description: "Replaces all data with an imported backup (cases, debit notes, buyer rules, settings).",
    request: z.object({
      cases: z.array(caseShape.omit({ id: true })).max(5000),
      debits: z.array(debitShape.omit({ id: true, caseId: true })).max(5000),
      rules: z.array(ruleShape.omit({ id: true })).max(1000),
      settings: z.object({ companyName: z.string().max(160), ownGstin: z.string().max(20) }),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.debitNotes);
      await db.delete(schema.invoiceCases);
      await db.delete(schema.buyerRules);
      for (const c of args.cases) await db.insert(schema.invoiceCases).values(c);
      for (const d of args.debits) await db.insert(schema.debitNotes).values({ ...d, caseId: null });
      for (const r of args.rules) await db.insert(schema.buyerRules).values(r);
      await db.insert(schema.settings).values({ id: 1, ...args.settings })
        .onConflictDoUpdate({ target: schema.settings.id, set: args.settings });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteAll: defineAction({
    description: "Permanently deletes every case, debit note, buyer rule and setting.",
    request: z.object({}),
    response: ok,
    async handler(ctx): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.debitNotes);
      await db.delete(schema.invoiceCases);
      await db.delete(schema.buyerRules);
      await db.delete(schema.settings);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
