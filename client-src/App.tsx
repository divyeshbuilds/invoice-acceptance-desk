import { useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiRequest } from "./api";
import {
  DOCS, STATUS_LABEL, DEBIT_REASON_LABEL, DEBIT_STATUS_LABEL, inr, fmtDate,
  parseDocs, parseList, checkCase, queryDraft, download, toCsv,
  type InvoiceCase, type Debit, type BuyerRule, type State, type CheckResult,
} from "./lib";
import {
  LayoutDashboard, FileText, ShieldCheck, ReceiptIndianRupee, Building2, FolderArchive,
  Settings as SettingsIcon, Plus, Pencil, Trash2, Search, X, CheckCircle2, AlertTriangle,
  XCircle, Copy, Download, Upload, ChevronDown, Clock, Target,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

const FIELDS = actionFields<typeof Actions>();
type Tab = "dashboard" | "cases" | "checker" | "debits" | "buyers" | "evidence" | "settings";
const TABS: { key: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { key: "dashboard", label: "Home", icon: LayoutDashboard },
  { key: "cases", label: "Cases", icon: FileText },
  { key: "checker", label: "Checker", icon: ShieldCheck },
  { key: "debits", label: "Debits", icon: ReceiptIndianRupee },
  { key: "buyers", label: "Buyers", icon: Building2 },
  { key: "evidence", label: "Evidence", icon: FolderArchive },
  { key: "settings", label: "Settings", icon: SettingsIcon },
];

const inputCls = "w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)] outline-none focus:border-[var(--accent)]";
const btnPrimary = "inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)] disabled:opacity-50";
const btnGhost = "inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-medium text-[var(--text)] disabled:opacity-50";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold tracking-wide text-[var(--dim)]">{label}</span>
      {children}
    </label>
  );
}
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet-up max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-[var(--bg)] p-4 pb-safe sm:rounded-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--text)]">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--text)]"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
function ScorePill({ check }: { check: CheckResult }) {
  const color = check.verdict === "Ready" ? "var(--green)" : check.verdict === "Blocked" ? "var(--red)" : "var(--amber)";
  const Icon = check.verdict === "Ready" ? CheckCircle2 : check.verdict === "Blocked" ? XCircle : AlertTriangle;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold" style={{ color, borderColor: color }}>
      <Icon size={14} /> {check.score}/100 · {check.verdict}
    </span>
  );
}
function StatusBadge({ status }: { status: InvoiceCase["status"] }) {
  const colors: Record<InvoiceCase["status"], string> = {
    draft: "var(--dim)", ready: "var(--green)", submitted: "var(--accent)", parked: "var(--red)",
    accepted: "var(--green)", short_paid: "var(--amber)", paid: "var(--green)",
  };
  return <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ color: colors[status], background: "color-mix(in srgb, currentColor 12%, transparent)" }}>{STATUS_LABEL[status]}</span>;
}
function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-10 text-center">
      <p className="text-base font-bold text-[var(--text)]">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-[var(--dim)]">{body}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const [tab, setTab] = useState<Tab>("dashboard");
  const [notice, setNotice] = useState("");
  const [caseForm, setCaseForm] = useState<InvoiceCase | "new" | null>(null);
  const [debitForm, setDebitForm] = useState<Debit | "new" | null>(null);
  const [ruleForm, setRuleForm] = useState<BuyerRule | "new" | null>(null);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const onError = (e: Error) => setNotice(e.message);

  const saveCase = useMutation({ mutationFn: (v: ApiRequest<typeof api, "saveCase">) => api.saveCase(v), onSuccess: () => { setCaseForm(null); setNotice("Invoice case saved."); }, onError, onSettled: invalidate });
  const deleteCase = useMutation({ mutationFn: (id: number) => api.deleteCase({ id }), onSuccess: () => setNotice("Case deleted."), onError, onSettled: invalidate });
  const saveDebit = useMutation({ mutationFn: (v: ApiRequest<typeof api, "saveDebit">) => api.saveDebit(v), onSuccess: () => { setDebitForm(null); setNotice("Debit note saved."); }, onError, onSettled: invalidate });
  const deleteDebit = useMutation({ mutationFn: (id: number) => api.deleteDebit({ id }), onSuccess: () => setNotice("Debit note deleted."), onError, onSettled: invalidate });
  const saveRule = useMutation({ mutationFn: (v: ApiRequest<typeof api, "saveRule">) => api.saveRule(v), onSuccess: () => { setRuleForm(null); setNotice("Buyer rules saved."); }, onError, onSettled: invalidate });
  const deleteRule = useMutation({ mutationFn: (id: number) => api.deleteRule({ id }), onSuccess: () => setNotice("Buyer rules deleted."), onError, onSettled: invalidate });

  const data = state.data;
  const checks = useMemo(() => {
    const map = new Map<number, CheckResult>();
    if (data) for (const c of data.cases) map.set(c.id, checkCase(c, data.cases, data.rules));
    return map;
  }, [data]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/95 pt-safe backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <p className="flex items-center gap-2 text-sm font-bold"><ShieldCheck size={20} className="text-[var(--accent)]" /> Acceptance Desk <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-bold text-[var(--on-accent)]">FREE</span></p>
          <button type="button" className={btnPrimary} onClick={() => setCaseForm("new")}><Plus size={17} /> Add invoice</button>
        </div>
        <nav aria-label="Main" className="mx-auto hidden max-w-6xl gap-1 px-4 pb-2 md:flex">
          {TABS.map((t) => (
            <button key={t.key} type="button" onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${tab === t.key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)] hover:text-[var(--text)]"}`}>
              <t.icon size={16} /> {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-4 md:pb-10">
        {notice && (
          <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-medium">
            <span>{notice}</span>
            <button type="button" aria-label="Dismiss message" onClick={() => setNotice("")}><X size={16} /></button>
          </div>
        )}
        {state.isPending && <p className="py-16 text-center text-[var(--dim)]">Loading your desk…</p>}
        {state.error && <Empty title="Could not load your data" body={state.error.message} action={<button type="button" className={btnPrimary} onClick={() => state.refetch()}>Retry</button>} />}
        {data && tab === "dashboard" && (
          <Dashboard data={data} checks={checks} go={setTab} addCase={() => setCaseForm("new")} editCase={setCaseForm} />
        )}
        {data && tab === "cases" && (
          <Cases data={data} checks={checks} addCase={() => setCaseForm("new")} editCase={setCaseForm}
            deleteCase={(id) => deleteCase.mutate(id)}
            setStatus={(c, status) => saveCase.mutate({ ...c, status })} />
        )}
        {data && tab === "checker" && (
          <Checker data={data} checks={checks} addCase={() => setCaseForm("new")} editCase={setCaseForm}
            markReady={(c) => saveCase.mutate({ ...c, status: "ready" })} />
        )}
        {data && tab === "debits" && (
          <Debits data={data} addDebit={() => setDebitForm("new")} editDebit={setDebitForm}
            deleteDebit={(id) => deleteDebit.mutate(id)}
            setStatus={(d, status) => saveDebit.mutate({ ...d, status })} />
        )}
        {data && tab === "buyers" && (
          <Buyers data={data} addRule={() => setRuleForm("new")} editRule={setRuleForm}
            deleteRule={(id) => deleteRule.mutate(id)} />
        )}
        {data && tab === "evidence" && <Evidence data={data} checks={checks} setNotice={setNotice} />}
        {data && tab === "settings" && <SettingsScreen data={data} setNotice={setNotice} invalidate={invalidate} />}
      </main>

      <nav aria-label="Main mobile" className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)] pb-safe md:hidden">
        <div className="grid grid-cols-7">
          {TABS.map((t) => (
            <button key={t.key} type="button" onClick={() => setTab(t.key)} aria-label={t.label}
              className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${tab === t.key ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}>
              <t.icon size={20} />{t.label}
            </button>
          ))}
        </div>
      </nav>

      {caseForm && data && (
        <CaseForm initial={caseForm === "new" ? null : caseForm} buyers={[...new Set([...data.cases.map((c) => c.buyer), ...data.rules.map((r) => r.buyer)])]}
          saving={saveCase.isPending} onClose={() => setCaseForm(null)} onSave={(v) => saveCase.mutate(v)} />
      )}
      {debitForm && data && (
        <DebitForm initial={debitForm === "new" ? null : debitForm} cases={data.cases}
          saving={saveDebit.isPending} onClose={() => setDebitForm(null)} onSave={(v) => saveDebit.mutate(v)} />
      )}
      {ruleForm && (
        <RuleForm initial={ruleForm === "new" ? null : ruleForm}
          saving={saveRule.isPending} onClose={() => setRuleForm(null)} onSave={(v) => saveRule.mutate(v)} />
      )}
    </div>
  );
}

function Dashboard({ data, checks, go, addCase, editCase }: {
  data: State; checks: Map<number, CheckResult>; go: (t: Tab) => void; addCase: () => void; editCase: (c: InvoiceCase) => void;
}) {
  const cases = data.cases;
  const atRisk = cases.filter((c) => ["parked", "short_paid"].includes(c.status)).reduce((s, c) => s + c.invoiceAmount, 0);
  const ready = cases.filter((c) => checks.get(c.id)?.verdict === "Ready" && !["paid", "accepted"].includes(c.status)).length;
  const openDebits = data.debits.filter((d) => ["open", "contested"].includes(d.status));
  const openDebitAmt = openDebits.reduce((s, d) => s + d.amount, 0);
  const decided = cases.filter((c) => ["accepted", "paid", "parked", "short_paid"].includes(c.status)).length;
  const accepted = cases.filter((c) => ["accepted", "paid"].includes(c.status)).length;
  const avgScore = cases.length ? Math.round(cases.reduce((s, c) => s + (checks.get(c.id)?.score ?? 0), 0) / cases.length) : 0;
  const chart = (Object.keys(STATUS_LABEL) as InvoiceCase["status"][])
    .map((s) => ({ name: STATUS_LABEL[s], count: cases.filter((c) => c.status === s).length }))
    .filter((d) => d.count > 0);
  const attention = cases
    .filter((c) => c.status === "parked" || checks.get(c.id)?.verdict === "Blocked")
    .sort((a, b) => (checks.get(a.id)?.score ?? 0) - (checks.get(b.id)?.score ?? 0)).slice(0, 6);
  const stats = [
    { label: "Invoice cases", value: String(cases.length), sub: `${inr(cases.reduce((s, c) => s + c.invoiceAmount, 0))} total value`, icon: FileText },
    { label: "Value at risk", value: inr(atRisk), sub: "Parked + short-paid invoices", icon: AlertTriangle },
    { label: "Ready to submit", value: String(ready), sub: "Passed every acceptance check", icon: CheckCircle2 },
    { label: "Open debit notes", value: inr(openDebitAmt), sub: `${openDebits.length} deduction${openDebits.length === 1 ? "" : "s"} to close`, icon: ReceiptIndianRupee },
    { label: "Acceptance rate", value: decided ? `${Math.round(accepted / decided * 100)}%` : "—", sub: decided ? `${accepted} of ${decided} decided cases` : "No decided cases yet", icon: Target },
    { label: "Avg readiness score", value: cases.length ? `${avgScore}/100` : "—", sub: "Deterministic PO/GRN/GST checks", icon: ShieldCheck },
  ];
  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-[#0d1f2d] px-5 py-7 text-white sm:px-8">
        <p className="text-xs font-bold uppercase tracking-widest text-teal-300">For manufacturing suppliers · 100% free</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-extrabold leading-tight sm:text-4xl">Get invoices accepted. Close every short-pay.</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
          Check PO, quantity, rate, GSTIN, GRN and documents before you submit — so buyer AP has no reason to park your invoice.
          Track parked cases and debit notes until every rupee is closed. No login, no bank access, nothing is sent anywhere for you.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-teal-400 px-4 py-2.5 font-bold text-[#042f2e]" onClick={addCase}><Plus size={17} /> {cases.length ? "Add invoice" : "Add your first invoice"}</button>
          <button type="button" className="inline-flex items-center gap-2 rounded-lg border border-slate-500 px-4 py-2.5 font-semibold text-white" onClick={() => go("checker")}><ShieldCheck size={17} /> Open acceptance checker</button>
        </div>
      </section>

      <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <s.icon size={20} className="text-[var(--accent)]" />
            <p className="mt-2 text-2xl font-extrabold">{s.value}</p>
            <p className="text-sm font-semibold">{s.label}</p>
            <p className="text-xs text-[var(--dim)]">{s.sub}</p>
          </div>
        ))}
      </section>

      {cases.length === 0 ? (
        <Empty title="Your desk is empty — by design"
          body="Add one real invoice with its PO quantity, rate and GRN quantity. The checker will flag every mismatch that could park it, with the exact fix for each one."
          action={<button type="button" className={btnPrimary} onClick={addCase}><Plus size={17} /> Add invoice case</button>} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="mb-3 font-bold">Cases by status</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ left: -18, right: 8 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-18} textAnchor="end" height={52} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {chart.map((d, i) => <Cell key={d.name} fill={["#0b5d56", "#b45309", "#b42318", "#2563eb", "#067647", "#7c3aed", "#64748b"][i % 7]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="mb-3 font-bold">Needs attention first</h2>
            {attention.length === 0
              ? <p className="flex items-center gap-2 text-sm text-[var(--dim)]"><CheckCircle2 size={17} className="text-[var(--green)]" /> Nothing blocked or parked. Keep submitting clean packs.</p>
              : <ul className="space-y-2">{attention.map((c) => {
                  const chk = checks.get(c.id);
                  return (
                    <li key={c.id}>
                      <button type="button" onClick={() => editCase(c)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-3 py-2.5 text-left">
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{c.invoiceNo} · {c.buyer}</span>
                          <span className="block truncate text-xs text-[var(--dim)]">{chk?.issues[0]?.title ?? STATUS_LABEL[c.status]} · {inr(c.invoiceAmount)}</span>
                        </span>
                        {chk && <ScorePill check={chk} />}
                      </button>
                    </li>
                  );
                })}</ul>}
          </section>
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { n: "1", t: "Check before you submit", b: "PO vs invoice vs GRN, GSTIN, tax, duplicates and required documents — scored with a fix for every issue." },
          { n: "2", t: "Own the parked queue", b: "Every parked invoice gets a reason, one owner and one next action, so nothing ages silently." },
          { n: "3", t: "Close debit notes", b: "Quality, rate, shortage and warranty deductions tracked to recovered, accepted or written off." },
        ].map((s) => (
          <div key={s.n} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] font-extrabold text-[var(--on-accent)]">{s.n}</p>
            <p className="mt-3 font-bold">{s.t}</p>
            <p className="mt-1 text-sm text-[var(--dim)]">{s.b}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

function SectionHead({ title, sub, action }: { title: string; sub: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-extrabold">{title}</h1><p className="mt-1 text-sm text-[var(--dim)]">{sub}</p></div>
      {action}
    </div>
  );
}

function Cases({ data, checks, addCase, editCase, deleteCase, setStatus }: {
  data: State; checks: Map<number, CheckResult>; addCase: () => void; editCase: (c: InvoiceCase) => void;
  deleteCase: (id: number) => void; setStatus: (c: InvoiceCase, s: InvoiceCase["status"]) => void;
}) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | InvoiceCase["status"]>("all");
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const rows = data.cases.filter((c) =>
    (filter === "all" || c.status === filter) &&
    `${c.invoiceNo} ${c.buyer} ${c.poNo}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <SectionHead title="Invoice cases" sub="One case per invoice: PO, GRN, documents, owner and next action in one place."
        action={<button type="button" className={btnPrimary} onClick={addCase}><Plus size={17} /> Add case</button>} />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
          <input aria-label="Search cases" placeholder="Search invoice, buyer or PO…" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputCls} pl-9`} />
        </label>
        <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className={`${inputCls} sm:w-52`}>
          <option value="all">All statuses</option>
          {(Object.keys(STATUS_LABEL) as InvoiceCase["status"][]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
      </div>
      {rows.length === 0
        ? <Empty title={data.cases.length ? "No cases match" : "No invoice cases yet"}
            body={data.cases.length ? "Try a different search or status filter." : "Add your first invoice case and the checker will score its acceptance readiness instantly."}
            action={<button type="button" className={btnPrimary} onClick={addCase}><Plus size={17} /> Add invoice case</button>} />
        : <ul className="space-y-3">{rows.map((c) => {
            const chk = checks.get(c.id);
            return (
              <li key={c.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-bold">{c.invoiceNo} <StatusBadge status={c.status} /></p>
                    <p className="mt-0.5 truncate text-sm text-[var(--dim)]">{c.buyer}{c.poNo ? ` · PO ${c.poNo}` : " · No PO recorded"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-extrabold">{inr(c.invoiceAmount)}</p>
                    {chk && <ScorePill check={chk} />}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-[var(--dim)] sm:grid-cols-4">
                  <span>Invoice qty <b className="text-[var(--text)]">{c.invoiceQty || "—"}</b></span>
                  <span>GRN qty <b className="text-[var(--text)]">{c.grnQty ?? "not recorded"}</b></span>
                  <span>Due <b className="text-[var(--text)]">{fmtDate(c.dueDate)}</b></span>
                  <span>Payment run <b className="text-[var(--text)]">{fmtDate(c.paymentRunDate)}</b></span>
                </div>
                {c.status === "parked" && (c.parkedReason || c.nextAction) && (
                  <p className="mt-3 rounded-lg bg-[color-mix(in_srgb,var(--red)_8%,transparent)] px-3 py-2 text-sm">
                    <b>Parked:</b> {c.parkedReason || "reason not recorded"}{c.nextAction ? <> · <b>Next:</b> {c.nextAction}</> : null}{c.owner ? <> · <b>Owner:</b> {c.owner}</> : null}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select aria-label={`Status for ${c.invoiceNo}`} value={c.status}
                    onChange={(e) => setStatus(c, e.target.value as InvoiceCase["status"])} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-sm font-medium">
                    {(Object.keys(STATUS_LABEL) as InvoiceCase["status"][]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                  </select>
                  <button type="button" className={btnGhost} onClick={() => editCase(c)}><Pencil size={15} /> Edit</button>
                  {confirmId === c.id
                    ? <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-[var(--red)] px-3 py-2 font-semibold text-white" onClick={() => deleteCase(c.id)}><Trash2 size={15} /> Confirm delete</button>
                    : <button type="button" className={btnGhost} aria-label={`Delete ${c.invoiceNo}`} onClick={() => setConfirmId(c.id)}><Trash2 size={15} /> Delete</button>}
                </div>
              </li>
            );
          })}</ul>}
    </div>
  );
}

function Checker({ data, checks, addCase, editCase, markReady }: {
  data: State; checks: Map<number, CheckResult>; addCase: () => void; editCase: (c: InvoiceCase) => void; markReady: (c: InvoiceCase) => void;
}) {
  const [openId, setOpenId] = useState<number | null>(null);
  const sorted = [...data.cases].sort((a, b) => (checks.get(a.id)?.score ?? 0) - (checks.get(b.id)?.score ?? 0));
  return (
    <div>
      <SectionHead title="Acceptance checker" sub="Deterministic checks only — PO, quantity, rate, GSTIN, tax, duplicates, GRN and documents. No AI guessing, no accuracy claims." />
      {sorted.length === 0
        ? <Empty title="Nothing to check yet" body="Add an invoice case with PO and GRN details. Mismatches appear here with the exact fix for each one."
            action={<button type="button" className={btnPrimary} onClick={addCase}><Plus size={17} /> Add invoice case</button>} />
        : <ul className="space-y-3">{sorted.map((c) => {
            const chk = checks.get(c.id);
            if (!chk) return null;
            const open = openId === c.id;
            return (
              <li key={c.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-bold">{c.invoiceNo} <StatusBadge status={c.status} /></p>
                    <p className="truncate text-sm text-[var(--dim)]">{c.buyer} · {inr(c.invoiceAmount)} · {chk.issues.length} issue{chk.issues.length === 1 ? "" : "s"}</p>
                  </div>
                  <ScorePill check={chk} />
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--border)]" role="progressbar" aria-valuenow={chk.score} aria-valuemin={0} aria-valuemax={100} aria-label={`Readiness score for ${c.invoiceNo}`}>
                  <div className="h-full rounded-full" style={{ width: `${chk.score}%`, background: chk.verdict === "Ready" ? "var(--green)" : chk.verdict === "Blocked" ? "var(--red)" : "var(--amber)" }} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={btnGhost} aria-expanded={open} onClick={() => setOpenId(open ? null : c.id)}>
                    {open ? "Hide issues" : chk.issues.length ? `Show ${chk.issues.length} issue${chk.issues.length === 1 ? "" : "s"} & fixes` : "Show result"} <ChevronDown size={15} className={open ? "rotate-180" : ""} />
                  </button>
                  <button type="button" className={btnGhost} onClick={() => editCase(c)}><Pencil size={15} /> Fix in case</button>
                  {chk.verdict === "Ready" && c.status !== "ready" && !["paid", "accepted"].includes(c.status) && (
                    <button type="button" className={btnPrimary} onClick={() => markReady(c)}><CheckCircle2 size={15} /> Mark ready to submit</button>
                  )}
                </div>
                {open && (chk.issues.length === 0
                  ? <p className="mt-3 flex items-center gap-2 rounded-lg bg-[color-mix(in_srgb,var(--green)_10%,transparent)] px-3 py-2.5 text-sm font-medium"><CheckCircle2 size={17} className="text-[var(--green)]" /> Every check passed. This pack is ready to submit to {c.buyer}.</p>
                  : <ul className="mt-3 space-y-2">{chk.issues.map((i, idx) => (
                      <li key={idx} className="rounded-xl border border-[var(--border)] px-3 py-2.5">
                        <p className="flex items-center gap-2 text-sm font-bold">
                          {i.severity === "high" ? <XCircle size={16} className="shrink-0 text-[var(--red)]" /> : <AlertTriangle size={16} className="shrink-0 text-[var(--amber)]" />}
                          {i.title} <span className="text-xs font-semibold uppercase text-[var(--dim)]">{i.severity}</span>
                        </p>
                        <p className="mt-1 text-sm text-[var(--dim)]">{i.detail}</p>
                        <p className="mt-1 text-sm"><b>Fix:</b> {i.fix}</p>
                      </li>
                    ))}</ul>)}
              </li>
            );
          })}</ul>}
    </div>
  );
}

function Debits({ data, addDebit, editDebit, deleteDebit, setStatus }: {
  data: State; addDebit: () => void; editDebit: (d: Debit) => void; deleteDebit: (id: number) => void;
  setStatus: (d: Debit, s: Debit["status"]) => void;
}) {
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const sum = (ss: Debit["status"][]) => data.debits.filter((d) => ss.includes(d.status)).reduce((s, d) => s + d.amount, 0);
  const today = new Date().toISOString().slice(0, 10);
  const cards = [
    { label: "Open + contested", value: inr(sum(["open", "contested"])), sub: "Still to close" },
    { label: "Recovered", value: inr(sum(["recovered"])), sub: "Won back from buyers" },
    { label: "Accepted + written off", value: inr(sum(["accepted", "written_off"])), sub: "Closed as loss" },
  ];
  return (
    <div>
      <SectionHead title="Debit note queue" sub="Every deduction gets an owner and a closure path — quality, rate, shortage, warranty, line-stop."
        action={<button type="button" className={btnPrimary} onClick={addDebit}><Plus size={17} /> Add debit note</button>} />
      <section className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-2xl font-extrabold">{c.value}</p><p className="text-sm font-semibold">{c.label}</p><p className="text-xs text-[var(--dim)]">{c.sub}</p>
          </div>
        ))}
      </section>
      {data.debits.length === 0
        ? <Empty title="No debit notes tracked" body="When a buyer short-pays or raises a debit note, log it here with amount, reason and owner so it cannot age silently."
            action={<button type="button" className={btnPrimary} onClick={addDebit}><Plus size={17} /> Add debit note</button>} />
        : <ul className="space-y-3">{data.debits.map((d) => {
            const linked = data.cases.find((c) => c.id === d.caseId);
            const overdue = d.dueDate && d.dueDate < today && ["open", "contested"].includes(d.status);
            return (
              <li key={d.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold">{d.debitNo || "Debit note"} · {d.buyer}</p>
                    <p className="text-sm text-[var(--dim)]">{DEBIT_REASON_LABEL[d.reason]}{linked ? ` · Invoice ${linked.invoiceNo}` : ""}{d.owner ? ` · Owner ${d.owner}` : " · No owner"}</p>
                  </div>
                  <p className="text-lg font-extrabold">{inr(d.amount)}</p>
                </div>
                {d.notes && <p className="mt-2 text-sm text-[var(--dim)]">{d.notes}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select aria-label={`Status for debit ${d.debitNo || d.id}`} value={d.status}
                    onChange={(e) => setStatus(d, e.target.value as Debit["status"])} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-sm font-medium">
                    {(Object.keys(DEBIT_STATUS_LABEL) as Debit["status"][]).map((s) => <option key={s} value={s}>{DEBIT_STATUS_LABEL[s]}</option>)}
                  </select>
                  {d.dueDate && <span className={`inline-flex items-center gap-1 text-xs font-semibold ${overdue ? "text-[var(--red)]" : "text-[var(--dim)]"}`}><Clock size={13} /> {overdue ? "Overdue" : "Close by"} {fmtDate(d.dueDate)}</span>}
                  <button type="button" className={btnGhost} onClick={() => editDebit(d)}><Pencil size={15} /> Edit</button>
                  {confirmId === d.id
                    ? <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-[var(--red)] px-3 py-2 font-semibold text-white" onClick={() => deleteDebit(d.id)}><Trash2 size={15} /> Confirm delete</button>
                    : <button type="button" className={btnGhost} aria-label={`Delete debit ${d.debitNo || d.id}`} onClick={() => setConfirmId(d.id)}><Trash2 size={15} /> Delete</button>}
                </div>
              </li>
            );
          })}</ul>}
    </div>
  );
}

function Buyers({ data, addRule, editRule, deleteRule }: {
  data: State; addRule: () => void; editRule: (r: BuyerRule) => void; deleteRule: (id: number) => void;
}) {
  const [confirmId, setConfirmId] = useState<number | null>(null);
  return (
    <div>
      <SectionHead title="Buyer rules" sub="Each buyer parks invoices for different reasons. Record their GSTIN, required documents, tolerances and payment run once — the checker uses them automatically."
        action={<button type="button" className={btnPrimary} onClick={addRule}><Plus size={17} /> Add buyer</button>} />
      {data.rules.length === 0
        ? <Empty title="No buyer rules yet" body="Until you add a buyer, the checker uses the default document checklist (PO, tax invoice, delivery challan, GRN, quality certificate) with zero tolerance."
            action={<button type="button" className={btnPrimary} onClick={addRule}><Plus size={17} /> Add buyer rules</button>} />
        : <ul className="grid gap-3 sm:grid-cols-2">{data.rules.map((r) => (
            <li key={r.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="flex items-center gap-2 font-bold"><Building2 size={17} className="text-[var(--accent)]" /> {r.buyer}</p>
              <div className="mt-2 space-y-1 text-sm text-[var(--dim)]">
                <p>GSTIN: <b className="text-[var(--text)]">{r.gstin || "—"}</b></p>
                <p>Payment run: <b className="text-[var(--text)]">{r.paymentRun || "—"}</b></p>
                <p>Tolerance: qty {r.qtyTolerancePct}% · rate {r.rateTolerancePct}%</p>
                <p>Required: {parseList(r.requiredDocs).map((k) => DOCS.find((d) => d.key === k)?.label ?? k).join(", ") || "default checklist"}</p>
                {r.notes && <p>{r.notes}</p>}
              </div>
              <div className="mt-3 flex gap-2">
                <button type="button" className={btnGhost} onClick={() => editRule(r)}><Pencil size={15} /> Edit</button>
                {confirmId === r.id
                  ? <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-[var(--red)] px-3 py-2 font-semibold text-white" onClick={() => deleteRule(r.id)}><Trash2 size={15} /> Confirm delete</button>
                  : <button type="button" className={btnGhost} aria-label={`Delete rules for ${r.buyer}`} onClick={() => setConfirmId(r.id)}><Trash2 size={15} /> Delete</button>}
              </div>
            </li>
          ))}</ul>}
    </div>
  );
}

function Evidence({ data, checks, setNotice }: { data: State; checks: Map<number, CheckResult>; setNotice: (s: string) => void }) {
  const [selectedId, setSelectedId] = useState<number | "all">("all");
  const selected = selectedId === "all" ? null : data.cases.find((c) => c.id === selectedId) ?? null;
  const packCases = selected ? [selected] : data.cases;

  const exportCsv = () => {
    download("invoice-cases.csv", toCsv(
      ["Invoice", "Buyer", "PO", "Status", "Amount (INR)", "Score", "Verdict", "Issues", "Invoice date", "Due date", "Payment run", "Owner", "Next action"],
      data.cases.map((c) => {
        const chk = checks.get(c.id);
        return [c.invoiceNo, c.buyer, c.poNo, STATUS_LABEL[c.status], c.invoiceAmount, chk?.score ?? "", chk?.verdict ?? "",
          chk?.issues.map((i) => i.title).join("; ") ?? "", c.invoiceDate, c.dueDate, c.paymentRunDate, c.owner, c.nextAction];
      })), "text/csv");
    setNotice("Cases CSV downloaded.");
  };
  const exportDebitsCsv = () => {
    download("debit-notes.csv", toCsv(
      ["Debit note", "Buyer", "Amount (INR)", "Reason", "Status", "Owner", "Close by", "Notes"],
      data.debits.map((d) => [d.debitNo, d.buyer, d.amount, DEBIT_REASON_LABEL[d.reason], DEBIT_STATUS_LABEL[d.status], d.owner, d.dueDate, d.notes])), "text/csv");
    setNotice("Debit notes CSV downloaded.");
  };
  const exportPdf = async () => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF();
    let y = 16;
    const line = (text: string, size = 10, bold = false) => {
      doc.setFontSize(size); doc.setFont("helvetica", bold ? "bold" : "normal");
      for (const part of doc.splitTextToSize(text, 182) as string[]) {
        if (y > 282) { doc.addPage(); y = 16; }
        doc.text(part, 14, y); y += size * 0.52;
      }
    };
    line("Invoice Acceptance — Evidence Pack", 16, true);
    line(`${data.settings.companyName || "Supplier"}${data.settings.ownGstin ? ` · GSTIN ${data.settings.ownGstin}` : ""} · Generated ${new Date().toLocaleDateString("en-IN")}`);
    line("Deterministic acceptance checks (PO / GRN / GSTIN / documents). Attach original documents separately; this pack never fabricates evidence.");
    y += 4;
    for (const c of packCases) {
      const chk = checks.get(c.id);
      const docs = parseDocs(c.docs);
      line(`${c.invoiceNo} — ${c.buyer} — ${inr(c.invoiceAmount)} — ${STATUS_LABEL[c.status]}`, 12, true);
      line(`PO ${c.poNo || "—"} · Invoice date ${fmtDate(c.invoiceDate)} · Due ${fmtDate(c.dueDate)} · Payment run ${fmtDate(c.paymentRunDate)}`);
      line(`Qty: PO ${c.poQty || "—"} / Invoice ${c.invoiceQty || "—"} / GRN ${c.grnQty ?? "not recorded"} · Rate: PO ${inr(c.poRate)} / Invoice ${inr(c.invoiceRate)} · Tax ${c.invoiceTaxRate}%`);
      line(`Buyer GSTIN ${c.buyerGstin || "—"} · GSTIN on invoice ${c.invoiceGstin || "—"}`);
      line(`Documents: ${DOCS.map((d) => `${docs[d.key] ? "[x]" : "[ ]"} ${d.label}`).join("  ")}`);
      if (chk) {
        line(`Readiness ${chk.score}/100 — ${chk.verdict}`, 10, true);
        if (!chk.issues.length) line("All checks passed.");
        for (const i of chk.issues) line(`- [${i.severity}] ${i.title}: ${i.detail} Fix: ${i.fix}`);
      }
      if (c.parkedReason) line(`Parked reason: ${c.parkedReason}`);
      if (c.nextAction) line(`Next action: ${c.nextAction}${c.owner ? ` (owner: ${c.owner})` : ""}`);
      y += 5;
    }
    if (data.debits.length) {
      line("Debit notes", 13, true);
      for (const d of data.debits)
        line(`- ${d.debitNo || "Debit"} · ${d.buyer} · ${inr(d.amount)} · ${DEBIT_REASON_LABEL[d.reason]} · ${DEBIT_STATUS_LABEL[d.status]}${d.owner ? ` · owner ${d.owner}` : ""}`);
    }
    doc.save(selected ? `evidence-${selected.invoiceNo}.pdf` : "evidence-pack.pdf");
    setNotice("Evidence pack PDF downloaded.");
  };
  const copyDraft = async () => {
    if (!selected) { setNotice("Select one invoice case first to copy its query draft."); return; }
    const chk = checks.get(selected.id);
    if (!chk) return;
    const text = queryDraft(selected, chk, data.settings.companyName);
    try { await navigator.clipboard.writeText(text); setNotice("Query draft copied. Review it, then send it yourself — nothing is auto-sent."); }
    catch { download(`query-${selected.invoiceNo}.txt`, text); setNotice("Clipboard unavailable, so the draft was downloaded as a text file."); }
  };

  return (
    <div>
      <SectionHead title="Evidence pack" sub="One pack per invoice or for everything: checks, documents checklist, parked reason and debit notes. Originals stay with you — attach them separately." />
      {data.cases.length === 0
        ? <Empty title="No cases to pack yet" body="Add an invoice case first. Its evidence pack, CSV export and buyer query draft will be generated from what you recorded." />
        : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <Field label="Pack contents">
                <select aria-label="Select case for evidence pack" value={String(selectedId)}
                  onChange={(e) => setSelectedId(e.target.value === "all" ? "all" : Number(e.target.value))} className={inputCls}>
                  <option value="all">All cases ({data.cases.length}) + debit notes</option>
                  {data.cases.map((c) => <option key={c.id} value={c.id}>{c.invoiceNo} · {c.buyer} · {inr(c.invoiceAmount)}</option>)}
                </select>
              </Field>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className={btnPrimary} onClick={exportPdf}><Download size={16} /> Download evidence PDF</button>
                <button type="button" className={btnGhost} onClick={exportCsv}><Download size={16} /> Cases CSV</button>
                <button type="button" className={btnGhost} onClick={exportDebitsCsv}><Download size={16} /> Debit notes CSV</button>
                <button type="button" className={btnGhost} onClick={copyDraft}><Copy size={16} /> Copy buyer query draft</button>
              </div>
              <p className="mt-3 text-xs text-[var(--dim)]">Query drafts are copy-only. Review every word and send from your own email — this app never sends anything for you.</p>
            </div>
            <ul className="space-y-3">{packCases.map((c) => {
              const chk = checks.get(c.id);
              const docs = parseDocs(c.docs);
              return (
                <li key={c.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold">{c.invoiceNo} · {c.buyer}</p>
                    {chk && <ScorePill check={chk} />}
                  </div>
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    {inr(c.invoiceAmount)} · PO {c.poNo || "—"} · GRN qty {c.grnQty ?? "not recorded"} · Payment run {fmtDate(c.paymentRunDate)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {DOCS.map((d) => (
                      <span key={d.key} className={`rounded-full px-2 py-1 text-xs font-semibold ${docs[d.key] ? "bg-[color-mix(in_srgb,var(--green)_14%,transparent)] text-[var(--green)]" : "bg-[color-mix(in_srgb,var(--red)_10%,transparent)] text-[var(--red)]"}`}>
                        {docs[d.key] ? "✓" : "✗"} {d.label}
                      </span>
                    ))}
                  </div>
                </li>
              );
            })}</ul>
          </div>
        )}
    </div>
  );
}

function SettingsScreen({ data, setNotice, invalidate }: { data: State; setNotice: (s: string) => void; invalidate: () => void }) {
  const [companyName, setCompanyName] = useState(data.settings.companyName);
  const [ownGstin, setOwnGstin] = useState(data.settings.ownGstin);
  const [confirmText, setConfirmText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const save = useMutation({ mutationFn: () => api.saveSettings({ companyName, ownGstin }), onSuccess: () => setNotice("Settings saved."), onError: (e: Error) => setNotice(e.message), onSettled: invalidate });
  const wipe = useMutation({ mutationFn: () => api.deleteAll({}), onSuccess: () => { setConfirmText(""); setNotice("All data deleted. Your desk is empty again."); }, onError: (e: Error) => setNotice(e.message), onSettled: invalidate });
  const importMut = useMutation({
    mutationFn: (v: ApiRequest<typeof api, "importData">) => api.importData(v),
    onSuccess: () => setNotice("Backup imported. Previous data was replaced."),
    onError: (e: Error) => setNotice(`Import failed: ${e.message}`), onSettled: invalidate,
  });
  const exportBackup = () => {
    download("invoice-acceptance-desk-backup.json", JSON.stringify({
      app: "invoice-acceptance-desk", version: 1, exportedAt: new Date().toISOString(),
      cases: data.cases.map(({ id: _id, ...rest }) => rest),
      debits: data.debits.map(({ id: _id, caseId: _c, ...rest }) => rest),
      rules: data.rules.map(({ id: _id, ...rest }) => rest),
      settings: data.settings,
    }, null, 2), "application/json");
    setNotice("Backup downloaded. Keep it somewhere safe.");
  };
  const onImportFile = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as ApiRequest<typeof api, "importData">;
      if (!Array.isArray(parsed.cases) || !Array.isArray(parsed.debits) || !Array.isArray(parsed.rules))
        throw new Error("This file is not an Invoice Acceptance Desk backup.");
      importMut.mutate({ cases: parsed.cases, debits: parsed.debits, rules: parsed.rules, settings: parsed.settings ?? { companyName: "", ownGstin: "" } });
    } catch (e) { setNotice(`Import failed: ${e instanceof Error ? e.message : "unreadable file"}`); }
  };
  return (
    <div className="space-y-4">
      <SectionHead title="Settings" sub="Free forever core. Your data stays in this app's private storage — export a backup anytime, delete everything anytime." />
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="mb-3 font-bold">Your company</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Company name (on evidence packs & drafts)">
            <input {...FIELDS.saveSettings.companyName} aria-label="Company name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={inputCls} placeholder="e.g. Sharma Engineering Works" />
          </Field>
          <Field label="Your GSTIN">
            <input {...FIELDS.saveSettings.ownGstin} aria-label="Your GSTIN" value={ownGstin} onChange={(e) => setOwnGstin(e.target.value.toUpperCase())} className={inputCls} placeholder="27ABCDE1234F1Z5" />
          </Field>
        </div>
        <button type="button" className={`${btnPrimary} mt-4`} disabled={save.isPending} onClick={() => save.mutate()}>Save settings</button>
      </section>
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="mb-1 font-bold">Backup & restore</h2>
        <p className="mb-3 text-sm text-[var(--dim)]">Export everything as one JSON file. Importing a backup replaces current data.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnGhost} onClick={exportBackup}><Download size={16} /> Export backup JSON</button>
          <button type="button" className={btnGhost} onClick={() => fileRef.current?.click()}><Upload size={16} /> Import backup</button>
          <input ref={fileRef} type="file" accept="application/json" aria-label="Import backup file" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void onImportFile(f); e.target.value = ""; }} />
        </div>
      </section>
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="mb-2 font-bold">Honest limits</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--dim)]">
          <li>Checks are deterministic rules on data you enter — there is no OCR or AI extraction yet, and no accuracy claim.</li>
          <li>Acceptance fixes process delays. It cannot force a buyer who is short of cash to pay early.</li>
          <li>No login, no bank access, no auto-send, no paywall. Query drafts are copy-only.</li>
          <li>Always verify GST rates and buyer requirements yourself before submission.</li>
        </ul>
      </section>
      <section className="rounded-2xl border border-[color-mix(in_srgb,var(--red)_40%,transparent)] bg-[var(--surface)] p-4">
        <h2 className="mb-1 font-bold text-[var(--red)]">Delete all data</h2>
        <p className="mb-3 text-sm text-[var(--dim)]">Permanently deletes every case, debit note, buyer rule and setting. Export a backup first if you may need it.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input aria-label="Type DELETE to confirm" placeholder="Type DELETE to confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className={inputCls} />
          <button type="button" disabled={confirmText !== "DELETE" || wipe.isPending}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--red)] px-4 py-2.5 font-bold text-white disabled:opacity-40"
            onClick={() => wipe.mutate()}><Trash2 size={16} /> Delete everything</button>
        </div>
      </section>
    </div>
  );
}

const numOr0 = (s: string) => { const n = Number(s); return Number.isFinite(n) && n > 0 ? n : 0; };

function CaseForm({ initial, buyers, saving, onClose, onSave }: {
  initial: InvoiceCase | null; buyers: string[]; saving: boolean; onClose: () => void;
  onSave: (v: ApiRequest<typeof api, "saveCase">) => void;
}) {
  const [f, setF] = useState({
    invoiceNo: initial?.invoiceNo ?? "", buyer: initial?.buyer ?? "",
    buyerGstin: initial?.buyerGstin ?? "", invoiceGstin: initial?.invoiceGstin ?? "",
    poNo: initial?.poNo ?? "",
    poQty: initial?.poQty ? String(initial.poQty) : "", invoiceQty: initial?.invoiceQty ? String(initial.invoiceQty) : "",
    grnQty: initial?.grnQty != null ? String(initial.grnQty) : "",
    poRate: initial?.poRate ? String(initial.poRate) : "", invoiceRate: initial?.invoiceRate ? String(initial.invoiceRate) : "",
    poTaxRate: String(initial?.poTaxRate ?? 18), invoiceTaxRate: String(initial?.invoiceTaxRate ?? 18),
    invoiceAmount: initial?.invoiceAmount ? String(initial.invoiceAmount) : "",
    invoiceDate: initial?.invoiceDate ?? "", dueDate: initial?.dueDate ?? "", paymentRunDate: initial?.paymentRunDate ?? "",
    status: initial?.status ?? "draft" as InvoiceCase["status"],
    parkedReason: initial?.parkedReason ?? "", owner: initial?.owner ?? "",
    nextAction: initial?.nextAction ?? "", notes: initial?.notes ?? "",
  });
  const [docs, setDocs] = useState<Record<string, boolean>>(() => parseDocs(initial?.docs ?? "{}"));
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const computed = numOr0(f.invoiceQty) * numOr0(f.invoiceRate) * (1 + numOr0(f.invoiceTaxRate) / 100);
  const submit = () => {
    if (!f.invoiceNo.trim()) { setError("Invoice number is required."); return; }
    if (!f.buyer.trim()) { setError("Buyer is required."); return; }
    onSave({
      id: initial?.id ?? null, invoiceNo: f.invoiceNo.trim(), buyer: f.buyer.trim(),
      buyerGstin: f.buyerGstin.trim().toUpperCase(), invoiceGstin: f.invoiceGstin.trim().toUpperCase(),
      poNo: f.poNo.trim(), poQty: numOr0(f.poQty), invoiceQty: numOr0(f.invoiceQty),
      grnQty: f.grnQty.trim() === "" ? null : numOr0(f.grnQty),
      poRate: numOr0(f.poRate), invoiceRate: numOr0(f.invoiceRate),
      poTaxRate: numOr0(f.poTaxRate), invoiceTaxRate: numOr0(f.invoiceTaxRate),
      invoiceAmount: numOr0(f.invoiceAmount) || Math.round(computed),
      invoiceDate: f.invoiceDate, dueDate: f.dueDate, paymentRunDate: f.paymentRunDate,
      status: f.status, docs: JSON.stringify(docs),
      parkedReason: f.parkedReason.trim(), owner: f.owner.trim(), nextAction: f.nextAction.trim(), notes: f.notes.trim(),
    });
  };
  return (
    <Modal title={initial ? `Edit case ${initial.invoiceNo}` : "Add invoice case"} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Invoice number *"><input {...FIELDS.saveCase.invoiceNo} aria-label="Invoice number" value={f.invoiceNo} onChange={set("invoiceNo")} className={inputCls} placeholder="INV/2026/1042" /></Field>
          <Field label="Buyer *">
            <input {...FIELDS.saveCase.buyer} aria-label="Buyer" value={f.buyer} onChange={set("buyer")} className={inputCls} placeholder="Buyer company name" list="buyer-list" />
            <datalist id="buyer-list">{buyers.map((b) => <option key={b} value={b} />)}</datalist>
          </Field>
          <Field label="PO number"><input {...FIELDS.saveCase.poNo} aria-label="PO number" value={f.poNo} onChange={set("poNo")} className={inputCls} placeholder="PO-8841" /></Field>
          <Field label="Status">
            <select aria-label="Case status" value={f.status} onChange={(e) => setF((p) => ({ ...p, status: e.target.value as InvoiceCase["status"] }))} className={inputCls}>
              {(Object.keys(STATUS_LABEL) as InvoiceCase["status"][]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </select>
          </Field>
          <Field label="Buyer GSTIN (correct record)"><input {...FIELDS.saveCase.buyerGstin} aria-label="Buyer GSTIN" value={f.buyerGstin} onChange={set("buyerGstin")} className={inputCls} placeholder="27ABCDE1234F1Z5" /></Field>
          <Field label="GSTIN printed on invoice"><input {...FIELDS.saveCase.invoiceGstin} aria-label="GSTIN printed on invoice" value={f.invoiceGstin} onChange={set("invoiceGstin")} className={inputCls} placeholder="As printed on tax invoice" /></Field>
        </div>
        <fieldset className="rounded-xl border border-[var(--border)] p-3">
          <legend className="px-1 text-xs font-bold text-[var(--dim)]">THREE-WAY MATCH — PO vs INVOICE vs GRN</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Field label="PO quantity"><input aria-label="PO quantity" type="number" min="0" step="any" value={f.poQty} onChange={set("poQty")} className={inputCls} /></Field>
            <Field label="Invoice quantity"><input aria-label="Invoice quantity" type="number" min="0" step="any" value={f.invoiceQty} onChange={set("invoiceQty")} className={inputCls} /></Field>
            <Field label="GRN quantity (blank = not received)"><input aria-label="GRN quantity" type="number" min="0" step="any" value={f.grnQty} onChange={set("grnQty")} className={inputCls} /></Field>
            <Field label="PO rate ₹/unit"><input aria-label="PO rate" type="number" min="0" step="any" value={f.poRate} onChange={set("poRate")} className={inputCls} /></Field>
            <Field label="Invoice rate ₹/unit"><input aria-label="Invoice rate" type="number" min="0" step="any" value={f.invoiceRate} onChange={set("invoiceRate")} className={inputCls} /></Field>
            <Field label="Invoice amount ₹ (blank = auto)"><input aria-label="Invoice amount" type="number" min="0" step="any" value={f.invoiceAmount} onChange={set("invoiceAmount")} className={inputCls} placeholder={computed ? String(Math.round(computed)) : ""} /></Field>
            <Field label="PO tax %"><input aria-label="PO tax rate" type="number" min="0" max="100" step="any" value={f.poTaxRate} onChange={set("poTaxRate")} className={inputCls} /></Field>
            <Field label="Invoice tax %"><input aria-label="Invoice tax rate" type="number" min="0" max="100" step="any" value={f.invoiceTaxRate} onChange={set("invoiceTaxRate")} className={inputCls} /></Field>
          </div>
          {computed > 0 && <p className="mt-2 text-xs text-[var(--dim)]">Qty × rate + tax = <b className="text-[var(--text)]">{inr(Math.round(computed))}</b></p>}
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Invoice date"><input aria-label="Invoice date" type="date" value={f.invoiceDate} onChange={set("invoiceDate")} className={inputCls} /></Field>
          <Field label="Due date"><input aria-label="Due date" type="date" value={f.dueDate} onChange={set("dueDate")} className={inputCls} /></Field>
          <Field label="Payment-run date"><input aria-label="Payment run date" type="date" value={f.paymentRunDate} onChange={set("paymentRunDate")} className={inputCls} /></Field>
        </div>
        <fieldset className="rounded-xl border border-[var(--border)] p-3">
          <legend className="px-1 text-xs font-bold text-[var(--dim)]">DOCUMENTS IN THE PACK</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {DOCS.map((d) => (
              <label key={d.key} className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm font-medium">
                <input type="checkbox" aria-label={d.label} checked={!!docs[d.key]}
                  onChange={(e) => setDocs((p) => ({ ...p, [d.key]: e.target.checked }))} className="h-5 w-5 accent-[#0b5d56]" />
                {d.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Parked reason (if parked)"><input {...FIELDS.saveCase.parkedReason} aria-label="Parked reason" value={f.parkedReason} onChange={set("parkedReason")} className={inputCls} placeholder="Exact reason buyer AP gave" /></Field>
          <Field label="Owner"><input {...FIELDS.saveCase.owner} aria-label="Owner" value={f.owner} onChange={set("owner")} className={inputCls} placeholder="One person owns closure" /></Field>
          <Field label="Next action"><input {...FIELDS.saveCase.nextAction} aria-label="Next action" value={f.nextAction} onChange={set("nextAction")} className={inputCls} placeholder="e.g. Send GRN copy to AP by Friday" /></Field>
          <Field label="Notes"><input {...FIELDS.saveCase.notes} aria-label="Notes" value={f.notes} onChange={set("notes")} className={inputCls} /></Field>
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-[var(--red)]">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" className={`${btnPrimary} flex-1`} disabled={saving}>{saving ? "Saving…" : initial ? "Save changes" : "Add case & run checks"}</button>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

function DebitForm({ initial, cases, saving, onClose, onSave }: {
  initial: Debit | null; cases: InvoiceCase[]; saving: boolean; onClose: () => void;
  onSave: (v: ApiRequest<typeof api, "saveDebit">) => void;
}) {
  const [f, setF] = useState({
    buyer: initial?.buyer ?? "", debitNo: initial?.debitNo ?? "",
    amount: initial?.amount ? String(initial.amount) : "",
    reason: initial?.reason ?? "other" as Debit["reason"],
    status: initial?.status ?? "open" as Debit["status"],
    owner: initial?.owner ?? "", dueDate: initial?.dueDate ?? "", notes: initial?.notes ?? "",
    caseId: initial?.caseId ? String(initial.caseId) : "",
  });
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const submit = () => {
    if (!f.buyer.trim()) { setError("Buyer is required."); return; }
    if (numOr0(f.amount) <= 0) { setError("Enter the debit amount in rupees."); return; }
    onSave({
      id: initial?.id ?? null, caseId: f.caseId ? Number(f.caseId) : null,
      buyer: f.buyer.trim(), debitNo: f.debitNo.trim(), amount: numOr0(f.amount),
      reason: f.reason, status: f.status, owner: f.owner.trim(), dueDate: f.dueDate, notes: f.notes.trim(),
    });
  };
  return (
    <Modal title={initial ? "Edit debit note" : "Add debit note"} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Buyer *"><input {...FIELDS.saveDebit.buyer} aria-label="Debit buyer" value={f.buyer} onChange={set("buyer")} className={inputCls} /></Field>
          <Field label="Debit note number"><input {...FIELDS.saveDebit.debitNo} aria-label="Debit note number" value={f.debitNo} onChange={set("debitNo")} className={inputCls} placeholder="DN-221" /></Field>
          <Field label="Amount ₹ *"><input aria-label="Debit amount" type="number" min="0" step="any" value={f.amount} onChange={set("amount")} className={inputCls} /></Field>
          <Field label="Linked invoice case">
            <select aria-label="Linked invoice case" value={f.caseId} onChange={set("caseId")} className={inputCls}>
              <option value="">Not linked</option>
              {cases.map((c) => <option key={c.id} value={c.id}>{c.invoiceNo} · {c.buyer}</option>)}
            </select>
          </Field>
          <Field label="Reason">
            <select aria-label="Debit reason" value={f.reason} onChange={(e) => setF((p) => ({ ...p, reason: e.target.value as Debit["reason"] }))} className={inputCls}>
              {(Object.keys(DEBIT_REASON_LABEL) as Debit["reason"][]).map((r) => <option key={r} value={r}>{DEBIT_REASON_LABEL[r]}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select aria-label="Debit status" value={f.status} onChange={(e) => setF((p) => ({ ...p, status: e.target.value as Debit["status"] }))} className={inputCls}>
              {(Object.keys(DEBIT_STATUS_LABEL) as Debit["status"][]).map((s) => <option key={s} value={s}>{DEBIT_STATUS_LABEL[s]}</option>)}
            </select>
          </Field>
          <Field label="Owner"><input {...FIELDS.saveDebit.owner} aria-label="Debit owner" value={f.owner} onChange={set("owner")} className={inputCls} /></Field>
          <Field label="Close by"><input aria-label="Debit close by date" type="date" value={f.dueDate} onChange={set("dueDate")} className={inputCls} /></Field>
        </div>
        <Field label="Notes"><textarea {...FIELDS.saveDebit.notes} aria-label="Debit notes" value={f.notes} onChange={set("notes")} className={inputCls} rows={3} placeholder="What evidence will close this? Who at the buyer owns it?" /></Field>
        {error && <p role="alert" className="text-sm font-semibold text-[var(--red)]">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" className={`${btnPrimary} flex-1`} disabled={saving}>{saving ? "Saving…" : initial ? "Save changes" : "Add debit note"}</button>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

function RuleForm({ initial, saving, onClose, onSave }: {
  initial: BuyerRule | null; saving: boolean; onClose: () => void;
  onSave: (v: ApiRequest<typeof api, "saveRule">) => void;
}) {
  const [f, setF] = useState({
    buyer: initial?.buyer ?? "", gstin: initial?.gstin ?? "", paymentRun: initial?.paymentRun ?? "",
    qtyTolerancePct: String(initial?.qtyTolerancePct ?? 0), rateTolerancePct: String(initial?.rateTolerancePct ?? 0),
    notes: initial?.notes ?? "",
  });
  const [required, setRequired] = useState<string[]>(() => {
    const list = parseList(initial?.requiredDocs ?? "[]");
    return list.length ? list : ["po", "invoice", "delivery_challan", "grn", "quality_cert"];
  });
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const submit = () => {
    if (!f.buyer.trim()) { setError("Buyer is required."); return; }
    onSave({
      id: initial?.id ?? null, buyer: f.buyer.trim(), gstin: f.gstin.trim().toUpperCase(),
      paymentRun: f.paymentRun.trim(), requiredDocs: JSON.stringify(required),
      qtyTolerancePct: numOr0(f.qtyTolerancePct), rateTolerancePct: numOr0(f.rateTolerancePct),
      notes: f.notes.trim(),
    });
  };
  return (
    <Modal title={initial ? `Edit rules — ${initial.buyer}` : "Add buyer rules"} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Buyer *"><input {...FIELDS.saveRule.buyer} aria-label="Rule buyer" value={f.buyer} onChange={set("buyer")} className={inputCls} placeholder="Exact name used on cases" /></Field>
          <Field label="Buyer GSTIN"><input {...FIELDS.saveRule.gstin} aria-label="Rule GSTIN" value={f.gstin} onChange={set("gstin")} className={inputCls} placeholder="27ABCDE1234F1Z5" /></Field>
          <Field label="Payment run"><input {...FIELDS.saveRule.paymentRun} aria-label="Payment run" value={f.paymentRun} onChange={set("paymentRun")} className={inputCls} placeholder="e.g. Every Friday, cut-off Wednesday" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Qty tolerance %"><input aria-label="Quantity tolerance percent" type="number" min="0" max="100" step="any" value={f.qtyTolerancePct} onChange={set("qtyTolerancePct")} className={inputCls} /></Field>
            <Field label="Rate tolerance %"><input aria-label="Rate tolerance percent" type="number" min="0" max="100" step="any" value={f.rateTolerancePct} onChange={set("rateTolerancePct")} className={inputCls} /></Field>
          </div>
        </div>
        <fieldset className="rounded-xl border border-[var(--border)] p-3">
          <legend className="px-1 text-xs font-bold text-[var(--dim)]">DOCUMENTS THIS BUYER REQUIRES</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {DOCS.map((d) => (
              <label key={d.key} className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm font-medium">
                <input type="checkbox" aria-label={`Requires ${d.label}`} checked={required.includes(d.key)}
                  onChange={(e) => setRequired((p) => e.target.checked ? [...p, d.key] : p.filter((k) => k !== d.key))}
                  className="h-5 w-5 accent-[#0b5d56]" />
                {d.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Notes"><textarea {...FIELDS.saveRule.notes} aria-label="Rule notes" value={f.notes} onChange={set("notes")} className={inputCls} rows={3} placeholder="Portal name, AP contact role, cut-off rules, common park reasons…" /></Field>
        {error && <p role="alert" className="text-sm font-semibold text-[var(--red)]">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" className={`${btnPrimary} flex-1`} disabled={saving}>{saving ? "Saving…" : initial ? "Save changes" : "Add buyer rules"}</button>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}
