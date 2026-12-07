import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import {
  LayoutDashboard, Wallet, ShieldCheck, Receipt, AlertTriangle, Truck, Calculator, CheckCircle2, XCircle, Plus, BellRing, PackageCheck, Banknote, TrendingUp,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi, useAction } from '../../lib/hooks.js';
import { useToast } from '../../context/AppContext.jsx';
import { money, fmtDate, fmtDateTime, timeAgo } from '../../lib/format.js';
import { PageHeader, Card, Stat, Badge, Button, Loader, Empty, Tabs, Modal, Field } from '../../components/ui.jsx';
import { C, axis, grid, tooltip } from '../../components/charts.js';

function lastMonths(n) {
  const out = [];
  const d = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push({ key: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`, label: x.toLocaleString('en', { month: 'short' }) });
  }
  return out;
}

function PaymentsTable({ items, onVerify, busy }) {
  if (!items.length) return <Empty icon={ShieldCheck} title="No payments here" />;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>Payment</th><th>Client / project</th><th>Invoice</th><th>Method</th><th>Paid at</th><th>Status</th><th className="num">Amount</th>{onVerify && <th />}</tr></thead>
        <tbody>
          {items.map((x) => (
            <tr key={x.id}>
              <td><div className="mono">{x.id}</div><div className="mono small muted">{x.reference}</div></td>
              <td><div style={{ fontWeight: 600 }}>{x.clientName}</div><div className="small muted">{x.projectTitle}</div></td>
              <td className="mono">{x.invoiceId}</td>
              <td>{x.cardBrand} •••• {x.cardLast4}</td>
              <td className="text-2">{fmtDateTime(x.paidAt)}</td>
              <td><Badge status={x.status} />{x.verifiedBy && <div className="small muted" style={{ marginTop: 3 }}>by {x.verifiedBy}</div>}</td>
              <td className="num" style={{ fontWeight: 700 }}>{money(x.amount)}</td>
              {onVerify && (
                <td>
                  {x.status === 'Pending Verification' && (
                    <div className="row">
                      <Button size="sm" variant="success" icon={CheckCircle2} loading={busy} onClick={() => onVerify(x, true)}>Verify</Button>
                      <Button size="sm" variant="ghost" onClick={() => onVerify(x, false)}>Reject</Button>
                    </div>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FinanceDashboard() {
  const nav = useNavigate();
  const toast = useToast();
  const summary = useApi('/finance/summary', { poll: 15000 });
  const pays = useApi('/finance/payments', { poll: 15000 });
  const stm = useApi('/finance/supplier/statements');
  const invoices = useApi('/finance/invoices');
  const [run, busy] = useAction(toast);
  if (summary.loading || pays.loading || stm.loading || invoices.loading) return <Loader />;
  const s = summary.data;
  const pending = (pays.data || []).filter((p) => p.status === 'Pending Verification');
  const verify = (x, approve) => run(() => api.post(`/finance/payments/${x.id}/verify`, { approve }), approve ? 'Payment verified - receipt sent to client' : 'Payment rejected').then(() => { pays.reload(); summary.reload(); });
  const months = lastMonths(6).map((m) => ({
    month: m.label,
    collected: (pays.data || []).filter((p) => p.status === 'Verified' && (p.verifiedAt || '').startsWith(m.key)).reduce((a, p) => a + p.amount, 0),
    supplier: (stm.data || []).filter((x) => x.period === m.key).reduce((a, x) => a + x.total, 0),
  }));
  const overdue = (invoices.data || []).filter((i) => i.status === 'Overdue' || (i.status === 'Unpaid' && i.dueDate <= new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)));

  return (
    <>
      <PageHeader eyebrow="Finance officer" icon={LayoutDashboard} title="Finance overview" subtitle="Process client payments, issue invoices and settle automatically calculated supplier statements." />
      <div className="grid g-4">
        <Stat label="Awaiting verification" value={s.pendingVerification} icon={ShieldCheck} tone="amber" hint={money(s.pendingVerificationAmount)} />
        <Stat label="Receivables" value={s.receivables} format={(v) => money(v)} icon={Receipt} tone="cyan" hint={`${money(s.overdue)} overdue`} delay={0.05} />
        <Stat label="Collected this month" value={s.collectedThisMonth} format={(v) => money(v)} icon={TrendingUp} tone="green" delay={0.1} />
        <Stat label="Supplier payables" value={s.supplierPayable} format={(v) => money(v)} icon={Truck} tone="violet" hint={`${s.pendingDeliveries} delivery record(s) to confirm`} delay={0.15} />
      </div>

      <Card className="mt" title="Payments awaiting verification" subtitle="Verify to confirm the invoice and send the client a receipt. Deposits confirm the project automatically." icon={ShieldCheck} pad={false}
        actions={<Button size="sm" variant="ghost" onClick={() => nav('/app/payments')}>All payments</Button>}>
        <PaymentsTable items={pending} onVerify={verify} busy={busy} />
      </Card>

      <div className="grid g-main mt">
        <Card title="Cash flow" subtitle="Verified client collections vs supplier statements (6 months)" icon={Banknote}>
          <div style={{ height: 260 }}>
            <ResponsiveContainer>
              <AreaChart data={months}>
                <defs>
                  <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.cyan} stopOpacity={0.4} /><stop offset="1" stopColor={C.cyan} stopOpacity={0} /></linearGradient>
                  <linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.violet} stopOpacity={0.35} /><stop offset="1" stopColor={C.violet} stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid {...grid} />
                <XAxis dataKey="month" {...axis} />
                <YAxis {...axis} width={60} tickFormatter={(v) => money(v, { compact: true })} />
                <Tooltip {...tooltip} formatter={(v) => money(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="collected" name="Client collections" stroke={C.cyan} fill="url(#gc)" strokeWidth={2} />
                <Area type="monotone" dataKey="supplier" name="Supplier statements" stroke={C.violet} fill="url(#gs)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Due soon & overdue" icon={AlertTriangle} actions={<Button size="sm" variant="ghost" onClick={() => nav('/app/invoices')}>Invoices</Button>}>
          {overdue.length === 0 ? <div className="muted small">No invoices due within 5 days.</div> : overdue.map((i) => (
            <div key={i.id} className="list-item">
              <div style={{ flex: 1 }}><div style={{ fontWeight: 600 }}>{i.id} · {i.clientName}</div><div className="small muted">{i.projectTitle} · due {fmtDate(i.dueDate)}</div></div>
              <div style={{ textAlign: 'right' }}><b>{money(i.amount)}</b><div><Badge status={i.status} /></div></div>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}

export function PaymentsPage() {
  const toast = useToast();
  const { data, loading, reload } = useApi('/finance/payments', { poll: 15000 });
  const [run, busy] = useAction(toast);
  const [tab, setTab] = useState('Pending Verification');
  if (loading) return <Loader />;
  const all = data || [];
  const verify = (x, approve) => run(() => api.post(`/finance/payments/${x.id}/verify`, { approve, note: approve ? '' : 'Unable to match payment with bank statement.' }), approve ? 'Payment verified - confirmation sent' : 'Payment rejected').then(reload);
  return (
    <>
      <PageHeader eyebrow="Process payment" icon={Wallet} title="Payment verification" subtitle="Card payments submitted by clients through the portal gateway." />
      <div className="mb"><Tabs id="pay" value={tab} onChange={setTab} tabs={['Pending Verification', 'Verified', 'Rejected'].map((s) => ({ key: s, label: s, count: s === 'Pending Verification' ? all.filter((x) => x.status === s).length : 0 }))} /></div>
      <Card pad={false}><PaymentsTable items={all.filter((x) => x.status === tab)} onVerify={verify} busy={busy} /></Card>
    </>
  );
}

export function InvoicesPage() {
  const toast = useToast();
  const { data, loading, reload } = useApi('/finance/invoices', { poll: 15000 });
  const projects = useApi('/projects');
  const [run, busy] = useAction(toast);
  const [tab, setTab] = useState('open');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ projectId: '', type: 'Milestone', description: '', amount: '', dueDays: 14 });
  if (loading || projects.loading) return <Loader />;
  const all = data || [];
  const list = tab === 'open' ? all.filter((i) => ['Unpaid', 'Overdue', 'Processing'].includes(i.status)) : tab === 'paid' ? all.filter((i) => i.status === 'Paid') : all;
  const create = async () => {
    const ok = await run(() => api.post('/finance/invoices', f), 'Invoice issued & sent to client');
    if (ok) { setOpen(false); reload(); }
  };
  const proj = (projects.data || []).find((p) => p.id === f.projectId);
  return (
    <>
      <PageHeader eyebrow="Billing" icon={Receipt} title="Invoices" subtitle="Deposit, change request and final invoices are created automatically; issue progress invoices manually." actions={<Button icon={Plus} onClick={() => setOpen(true)}>Issue invoice</Button>} />
      <div className="mb"><Tabs id="inv" value={tab} onChange={setTab} tabs={[{ key: 'open', label: 'Open', count: all.filter((i) => ['Unpaid', 'Overdue', 'Processing'].includes(i.status)).length }, { key: 'paid', label: 'Paid' }, { key: 'all', label: 'All' }]} /></div>
      <Card pad={false}>
        {list.length === 0 ? <Empty title="No invoices" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Invoice</th><th>Client / project</th><th>Type</th><th>Issued</th><th>Due</th><th>Status</th><th className="num">Amount</th><th /></tr></thead>
              <tbody>
                {list.map((i) => (
                  <tr key={i.id}>
                    <td className="mono">{i.id}</td>
                    <td><div style={{ fontWeight: 600 }}>{i.clientName}</div><div className="small muted">{i.projectTitle} · {i.description}</div></td>
                    <td>{i.type}</td>
                    <td className="text-2">{fmtDate(i.issuedAt)}</td>
                    <td className="text-2">{fmtDate(i.dueDate)}</td>
                    <td><Badge status={i.status} />{i.reminders?.length > 0 && <div className="small muted">{i.reminders.length} reminder(s)</div>}</td>
                    <td className="num" style={{ fontWeight: 700 }}>{money(i.amount)}</td>
                    <td>{['Unpaid', 'Overdue'].includes(i.status) && <Button size="sm" variant="outline" icon={BellRing} loading={busy} onClick={() => run(() => api.post(`/finance/invoices/${i.id}/remind`), 'Payment reminder sent').then(reload)}>Remind</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Issue invoice" footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} onClick={create}>Issue invoice</Button></>}>
        <div className="form-grid">
          <Field label="Project" className="full">
            <select className="select" value={f.projectId} onChange={(e) => setF({ ...f, projectId: e.target.value })}>
              <option value="">Select project…</option>
              {(projects.data || []).filter((p) => p.financials?.total > 0).map((p) => <option key={p.id} value={p.id}>{p.id} · {p.title}</option>)}
            </select>
          </Field>
          {proj && <div className="full small text-2">Total value {money(proj.financials.total)} · invoiced {money(proj.financials.invoiced)} · <b>uninvoiced {money(proj.financials.uninvoiced)}</b></div>}
          <Field label="Type"><select className="select" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{['Milestone', 'Other'].map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Amount"><input type="number" className="input" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
          <Field label="Description" className="full"><input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Progress billing - Milestone 3" /></Field>
          <Field label="Payment terms (days)"><input type="number" className="input" value={f.dueDays} onChange={(e) => setF({ ...f, dueDays: e.target.value })} /></Field>
        </div>
      </Modal>
    </>
  );
}

export function SupplierLedgerPage() {
  const toast = useToast();
  const deliveries = useApi('/finance/supplier/deliveries', { poll: 15000 });
  const statements = useApi('/finance/supplier/statements', { poll: 15000 });
  const [run, busy] = useAction(toast);
  const [tab, setTab] = useState('statements');
  const [view, setView] = useState(null);
  if (deliveries.loading || statements.loading) return <Loader />;
  const D = deliveries.data || [];
  const S = statements.data || [];
  const reloadAll = () => { deliveries.reload(); statements.reload(); };
  const runCalc = async () => {
    const r = await run(() => api.post('/finance/supplier/statements/run'));
    if (r) toast.success('Monthly calculation complete', `${r.created} new statement(s) generated.`);
    reloadAll();
  };
  return (
    <>
      <PageHeader eyebrow="Suppliers" icon={Truck} title="Supplier ledger" subtitle="Confirmed deliveries are totalled into monthly payment statements automatically on the 1st of each month."
        actions={<Button icon={Calculator} loading={busy} onClick={runCalc}>Run monthly calculation</Button>} />
      <div className="grid g-4 mb">
        <Stat label="Deliveries to confirm" value={D.filter((d) => d.status === 'Pending').length} icon={PackageCheck} tone="amber" />
        <Stat label="Statements unpaid" value={S.filter((s) => s.status !== 'Paid').length} icon={Receipt} tone="violet" delay={0.05} />
        <Stat label="Payable" value={S.filter((s) => s.status !== 'Paid').reduce((a, s) => a + s.total, 0)} format={(v) => money(v)} icon={Wallet} tone="red" delay={0.1} />
        <Stat label="Paid (all time)" value={S.filter((s) => s.status === 'Paid').reduce((a, s) => a + s.total, 0)} format={(v) => money(v)} icon={CheckCircle2} tone="green" delay={0.15} />
      </div>
      <div className="mb"><Tabs id="sl" value={tab} onChange={setTab} tabs={[{ key: 'statements', label: 'Monthly statements', icon: Receipt }, { key: 'pending', label: 'Pending deliveries', icon: PackageCheck, count: D.filter((d) => d.status === 'Pending').length }, { key: 'all', label: 'All deliveries', icon: Truck }]} /></div>
      <Card pad={false}>
        {tab === 'statements' ? (
          S.length === 0 ? <Empty title="No statements yet" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Statement</th><th>Supplier</th><th>Period</th><th>Lines</th><th>Generated</th><th>Due</th><th>Status</th><th className="num">Total</th><th /></tr></thead>
                <tbody>
                  {S.map((s) => (
                    <tr key={s.id}>
                      <td className="mono">{s.id}</td>
                      <td style={{ fontWeight: 600 }}>{s.supplierName}</td>
                      <td className="mono">{s.period}</td>
                      <td>{s.lines.length}</td>
                      <td className="text-2">{timeAgo(s.generatedAt)}</td>
                      <td className="text-2">{fmtDate(s.dueDate)}</td>
                      <td><Badge status={s.status} />{s.reference && <div className="small muted mono">{s.reference}</div>}</td>
                      <td className="num" style={{ fontWeight: 700 }}>{money(s.total)}</td>
                      <td><div className="row">
                        <Button size="sm" variant="ghost" onClick={() => setView(s)}>View</Button>
                        {s.status !== 'Paid' && <Button size="sm" variant="success" loading={busy} onClick={() => run(() => api.post(`/finance/supplier/statements/${s.id}/pay`), 'Supplier payment released').then(reloadAll)}>Pay</Button>}
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <DeliveryTable items={tab === 'pending' ? D.filter((d) => d.status === 'Pending') : D} onReview={(d, approve) => run(() => api.post(`/finance/supplier/deliveries/${d.id}/review`, { approve }), approve ? 'Delivery confirmed' : 'Delivery rejected').then(reloadAll)} />
        )}
      </Card>
      <StatementModal statement={view} onClose={() => setView(null)} />
    </>
  );
}

export function DeliveryTable({ items, onReview, showSupplier = true }) {
  if (!items.length) return <Empty icon={PackageCheck} title="No delivery records" />;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>Record</th>{showSupplier && <th>Supplier</th>}<th>Item</th><th>Delivered</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Amount</th><th>Status</th>{onReview && <th />}</tr></thead>
        <tbody>
          {items.map((d) => (
            <tr key={d.id}>
              <td><div className="mono">{d.id}</div>{d.reference && <div className="small muted mono">{d.reference}</div>}</td>
              {showSupplier && <td style={{ fontWeight: 600 }}>{d.supplierName}</td>}
              <td>{d.item}{d.description && <div className="small muted">{d.description}</div>}</td>
              <td className="text-2">{fmtDate(d.deliveredAt)}</td>
              <td className="num">{d.quantity}</td>
              <td className="num">{money(d.unitPrice)}</td>
              <td className="num" style={{ fontWeight: 700 }}>{money(d.amount)}</td>
              <td><Badge status={d.status} />{d.statementId && <div className="small muted mono">{d.statementId}</div>}</td>
              {onReview && <td>{d.status === 'Pending' && <div className="row"><Button size="sm" variant="success" icon={CheckCircle2} onClick={() => onReview(d, true)}>Confirm</Button><Button size="sm" variant="ghost" icon={XCircle} onClick={() => onReview(d, false)}>Reject</Button></div>}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StatementModal({ statement: s, onClose }) {
  if (!s) return null;
  return (
    <Modal open={!!s} onClose={onClose} width={680} title={`Payment statement ${s.id}`} subtitle={`${s.supplierName} · period ${s.period}`} footer={<Button variant="outline" onClick={() => window.print()}>Print</Button>}>
      <div className="row between mb">
        <Badge status={s.status} />
        <span className="small muted">Generated {fmtDateTime(s.generatedAt)} · due {fmtDate(s.dueDate)}</span>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Date</th><th>Item</th><th className="num">Qty</th><th className="num">Unit</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {s.lines.map((l) => <tr key={l.deliveryId}><td>{fmtDate(l.date)}</td><td>{l.item}</td><td className="num">{l.quantity}</td><td className="num">{money(l.unitPrice)}</td><td className="num">{money(l.amount)}</td></tr>)}
            <tr><td colSpan={4} style={{ fontWeight: 700 }}>Total payable</td><td className="num" style={{ fontWeight: 700 }}>{money(s.total)}</td></tr>
          </tbody>
        </table>
      </div>
      {s.status === 'Paid' && <div className="small text-2" style={{ marginTop: 12 }}>Paid {fmtDateTime(s.paidAt)} · reference <span className="mono">{s.reference}</span></div>}
    </Modal>
  );
}
