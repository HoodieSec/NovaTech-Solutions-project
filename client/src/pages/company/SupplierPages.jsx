import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from 'recharts';
import { LayoutDashboard, Wallet, Receipt, CheckCircle2, PackageCheck, Plus, Calculator, Building2, Eye } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi, useAction } from '../../lib/hooks.js';
import { useAuth, useToast } from '../../context/AppContext.jsx';
import { money, fmtDate } from '../../lib/format.js';
import { PageHeader, Card, Stat, Badge, Button, Loader, Empty, Modal, Field, Kv } from '../../components/ui.jsx';
import { DeliveryTable, StatementModal } from './FinancePages.jsx';
import { C, axis, grid, tooltip } from '../../components/charts.js';

export function SupplierDashboard() {
  const nav = useNavigate();
  const { user } = useAuth();
  const summary = useApi('/finance/supplier/summary', { poll: 20000 });
  const statements = useApi('/finance/supplier/statements');
  const [view, setView] = useState(null);
  if (summary.loading || statements.loading) return <Loader />;
  const s = summary.data;
  const month = new Date().toLocaleString('en', { month: 'long', year: 'numeric' });
  return (
    <>
      <PageHeader eyebrow="Supplier portal" icon={LayoutDashboard} title={user.corporation} subtitle="Your monthly payment statements are calculated automatically from confirmed deliveries." actions={<Button icon={Plus} onClick={() => nav('/app/deliveries')}>Submit delivery</Button>} />
      <div className="grid g-4">
        <Stat label={`Accrued in ${month}`} value={s.currentMonthAccrued} format={(v) => money(v)} icon={Calculator} tone="cyan" hint={`${money(s.currentMonthPending)} awaiting confirmation`} />
        <Stat label="Outstanding statements" value={s.outstanding} format={(v) => money(v)} icon={Receipt} tone="amber" delay={0.05} />
        <Stat label="Paid this year" value={s.paidYtd} format={(v) => money(v)} icon={CheckCircle2} tone="green" delay={0.1} />
        <Stat label="Deliveries pending review" value={s.pendingDeliveries} icon={PackageCheck} tone="violet" delay={0.15} />
      </div>
      <div className="grid g-main mt">
        <Card title="Monthly statement totals" icon={Wallet}>
          <div style={{ height: 250 }}>
            <ResponsiveContainer>
              <BarChart data={s.monthly}>
                <CartesianGrid {...grid} />
                <XAxis dataKey="period" {...axis} />
                <YAxis {...axis} width={60} tickFormatter={(v) => money(v, { compact: true })} />
                <Tooltip {...tooltip} formatter={(v) => money(v)} />
                <Bar dataKey="total" name="Statement total" radius={[6, 6, 0, 0]} barSize={38}>
                  {s.monthly.map((m) => <Cell key={m.period} fill={m.status === 'Paid' ? C.green : C.amber} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="row small muted" style={{ gap: 16 }}><span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: C.green }} /> Paid</span><span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: C.amber }} /> Awaiting payment</span></div>
        </Card>
        <Card title="Account details" icon={Building2}>
          <Kv items={[['Supplier ID', <span className="mono">{user.id}</span>], ['Company', user.corporation], ['Contact', user.name], ['Email', user.email], ['Phone', user.phone], ['Supplies', (user.itemsSupplied || []).join(', ')], ['Approved by', user.approvedBy], ['Status', <Badge status={user.status} />]]} />
        </Card>
      </div>
      <Card className="mt" title="Recent statements" icon={Receipt} pad={false}>
        <StatementsTable items={(statements.data || []).slice(0, 5)} onView={setView} />
      </Card>
      <StatementModal statement={view} onClose={() => setView(null)} />
    </>
  );
}

function StatementsTable({ items, onView }) {
  if (!items.length) return <Empty icon={Receipt} title="No statements yet" text="Statements are generated at the start of each month." />;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>Statement</th><th>Period</th><th>Items</th><th>Due</th><th>Status</th><th className="num">Total</th><th /></tr></thead>
        <tbody>
          {items.map((s) => (
            <tr key={s.id}>
              <td className="mono">{s.id}</td>
              <td className="mono">{s.period}</td>
              <td>{s.lines.length}</td>
              <td className="text-2">{fmtDate(s.dueDate)}</td>
              <td><Badge status={s.status} />{s.paidAt && <div className="small muted">paid {fmtDate(s.paidAt)}</div>}</td>
              <td className="num" style={{ fontWeight: 700 }}>{money(s.total)}</td>
              <td><Button size="sm" variant="ghost" icon={Eye} onClick={() => onView(s)}>View</Button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DeliveriesPage() {
  const toast = useToast();
  const { data, loading, reload } = useApi('/finance/supplier/deliveries');
  const [run, busy] = useAction(toast);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ item: '', description: '', quantity: 1, unitPrice: '', deliveredAt: new Date().toISOString().slice(0, 10), reference: '' });
  if (loading) return <Loader />;
  const submit = async () => {
    const ok = await run(() => api.post('/finance/supplier/deliveries', f), 'Delivery submitted for confirmation');
    if (ok) { setOpen(false); reload(); }
  };
  return (
    <>
      <PageHeader eyebrow="Supplier portal" icon={PackageCheck} title="Deliveries" subtitle="Record goods or services delivered to NovaTech. Finance confirms them before they are billed." actions={<Button icon={Plus} onClick={() => setOpen(true)}>Submit delivery</Button>} />
      <Card pad={false}><DeliveryTable items={data || []} showSupplier={false} /></Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Submit delivery record" footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} onClick={submit}>Submit</Button></>}>
        <div className="form-grid">
          <Field label="Item / service" className="full"><input className="input" value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })} /></Field>
          <Field label="Quantity"><input type="number" className="input" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} /></Field>
          <Field label="Unit price"><input type="number" className="input" value={f.unitPrice} onChange={(e) => setF({ ...f, unitPrice: e.target.value })} /></Field>
          <Field label="Delivery date"><input type="date" className="input" value={f.deliveredAt} onChange={(e) => setF({ ...f, deliveredAt: e.target.value })} /></Field>
          <Field label="Delivery order ref."><input className="input" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>
          <Field label="Notes" className="full"><textarea className="textarea" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <div className="full small text-2">Line total: <b>{money((Number(f.quantity) || 0) * (Number(f.unitPrice) || 0))}</b></div>
        </div>
      </Modal>
    </>
  );
}

export function StatementsPage() {
  const { data, loading } = useApi('/finance/supplier/statements');
  const [view, setView] = useState(null);
  if (loading) return <Loader />;
  return (
    <>
      <PageHeader eyebrow="Supplier portal" icon={Receipt} title="Payment statements" subtitle="Automatic monthly calculations of all confirmed deliveries." />
      <Card pad={false}><StatementsTable items={data || []} onView={setView} /></Card>
      <StatementModal statement={view} onClose={() => setView(null)} />
    </>
  );
}
