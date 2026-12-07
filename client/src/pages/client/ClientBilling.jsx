import { useState } from 'react';
import { CreditCard, Receipt, Wallet, CheckCircle2, Clock, CalendarClock, Plus, AlertTriangle } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { money, fmtDate, fmtDateTime } from '../../lib/format.js';
import { PageHeader, Card, Stat, Badge, Button, Loader, Empty, Tabs } from '../../components/ui.jsx';
import PaymentModal from '../../components/PaymentModal.jsx';
import { MeetingList, RequestMeetingModal } from '../../components/ProjectParts.jsx';

export function ClientBilling() {
  const inv = useApi('/finance/invoices');
  const pays = useApi('/finance/payments');
  const [payInv, setPayInv] = useState(null);
  const [tab, setTab] = useState('invoices');
  if (inv.loading || pays.loading) return <Loader />;
  const invoices = inv.data || [];
  const payments = pays.data || [];
  const due = invoices.filter((i) => ['Unpaid', 'Overdue'].includes(i.status));
  const sum = (a) => a.reduce((s, x) => s + x.amount, 0);

  return (
    <>
      <PageHeader eyebrow="Billing" icon={CreditCard} title="Billing & payments" subtitle="Every invoice, payment and receipt across your projects." />
      <div className="grid g-4 mb">
        <Stat label="Amount due" value={sum(due)} format={(v) => money(v)} icon={Wallet} tone="amber" hint={`${due.length} open invoice(s)`} />
        <Stat label="Overdue" value={sum(invoices.filter((i) => i.status === 'Overdue'))} format={(v) => money(v)} icon={AlertTriangle} tone="red" delay={0.05} />
        <Stat label="Processing" value={sum(invoices.filter((i) => i.status === 'Processing'))} format={(v) => money(v)} icon={Clock} tone="violet" hint="Awaiting finance verification" delay={0.1} />
        <Stat label="Paid to date" value={sum(invoices.filter((i) => i.status === 'Paid'))} format={(v) => money(v)} icon={CheckCircle2} tone="green" delay={0.15} />
      </div>
      <div className="mb"><Tabs id="bill" value={tab} onChange={setTab} tabs={[{ key: 'invoices', label: 'Invoices', icon: Receipt, count: due.length }, { key: 'payments', label: 'Payment history', icon: CreditCard }]} /></div>
      <Card pad={false}>
        {tab === 'invoices' ? (
          invoices.length === 0 ? <Empty title="No invoices" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Invoice</th><th>Project</th><th>Type</th><th>Issued</th><th>Due</th><th>Status</th><th className="num">Amount</th><th /></tr></thead>
                <tbody>
                  {invoices.map((i) => (
                    <tr key={i.id}>
                      <td className="mono">{i.id}</td>
                      <td><div style={{ fontWeight: 600 }}>{i.projectTitle}</div><div className="small muted">{i.description}</div></td>
                      <td>{i.type}</td>
                      <td className="text-2">{fmtDate(i.issuedAt)}</td>
                      <td className="text-2">{fmtDate(i.dueDate)}</td>
                      <td><Badge status={i.status} /></td>
                      <td className="num" style={{ fontWeight: 700 }}>{money(i.amount)}</td>
                      <td>{['Unpaid', 'Overdue'].includes(i.status) && <Button size="sm" icon={CreditCard} onClick={() => setPayInv(i)}>Pay</Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : payments.length === 0 ? <Empty title="No payments yet" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Payment</th><th>Invoice</th><th>Project</th><th>Method</th><th>Paid at</th><th>Status</th><th className="num">Amount</th></tr></thead>
              <tbody>
                {payments.map((x) => (
                  <tr key={x.id}>
                    <td><div className="mono">{x.id}</div><div className="small muted mono">{x.reference}</div></td>
                    <td className="mono">{x.invoiceId}</td>
                    <td>{x.projectTitle}</td>
                    <td>{x.cardBrand} •••• {x.cardLast4}</td>
                    <td className="text-2">{fmtDateTime(x.paidAt)}</td>
                    <td><Badge status={x.status} /></td>
                    <td className="num" style={{ fontWeight: 700 }}>{money(x.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <PaymentModal invoice={payInv} open={!!payInv} onClose={() => setPayInv(null)} onPaid={() => { inv.reload(); pays.reload(); }} />
    </>
  );
}

export function ClientMeetings() {
  const { data, loading, reload } = useApi('/meetings');
  const projects = useApi('/projects');
  const [open, setOpen] = useState(false);
  if (loading || projects.loading) return <Loader />;
  const active = (projects.data || []).filter((p) => !['Cancelled', 'Closed'].includes(p.status));
  return (
    <>
      <PageHeader eyebrow="Communication" icon={CalendarClock} title="Meetings" subtitle="Request meetings with your project manager and read minutes of past sessions." actions={<Button icon={Plus} onClick={() => setOpen(true)}>Request meeting</Button>} />
      <Card>{data?.length ? <MeetingList items={data} /> : <Empty icon={CalendarClock} title="No meetings yet" />}</Card>
      <RequestMeetingModal open={open} onClose={() => setOpen(false)} projects={active} onDone={reload} />
    </>
  );
}
