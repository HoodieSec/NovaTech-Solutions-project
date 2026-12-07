import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { money, fmtDate } from '../../lib/format.js';
import { Badge, Button, Loader, Card, Empty } from '../../components/ui.jsx';
import { Logo } from '../../components/Layout.jsx';
import { useAuth } from '../../context/AppContext.jsx';

const KPI_LABELS = {
  revenueCollected: ['Revenue collected', 'money'], outstandingReceivables: ['Outstanding receivables', 'money'], contractValue: ['Total contract value', 'money'],
  pipelineValue: ['Pipeline (pending proposals)', 'money'], supplierSpend: ['Supplier spend', 'money'], supplierUnpaid: ['Supplier payables', 'money'],
  activeProjects: ['Active projects'], totalProjects: ['Total projects'], completionRate: ['Completion rate', '%'], avgRating: ['Avg. satisfaction', '/5'],
  onTimeRate: ['On-time task delivery', '%'], openChangeRequests: ['Open change requests'], approvedChangeValue: ['Approved change value', 'money'], clients: ['Clients'], suppliers: ['Active suppliers'],
};
const fmtKpi = (k, v) => (KPI_LABELS[k]?.[1] === 'money' ? money(v) : KPI_LABELS[k]?.[1] === '%' ? `${v}%` : KPI_LABELS[k]?.[1] === '/5' ? `${v} / 5` : v);

function T({ head, rows }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr>{head.map((h, i) => <th key={i} className={h.num ? 'num' : ''}>{h.l || h}</th>)}</tr></thead>
        <tbody>{rows}</tbody>
      </table>
    </div>
  );
}

function FinalReport({ d }) {
  const f = d.financials;
  return (
    <>
      <h3>1. Project overview</h3>
      <div className="grid g-2" style={{ gap: 10 }}>
        <div><span className="muted">Project:</span> <b>{d.project.title}</b> <span className="mono muted">({d.project.id})</span></div>
        <div><span className="muted">Client:</span> <b>{d.client?.corporation}</b> - {d.client?.name}</div>
        <div><span className="muted">Project manager:</span> {d.pm?.name} ({d.pm?.email})</div>
        <div><span className="muted">Delivery team:</span> {d.project.team || '—'}</div>
        <div><span className="muted">Schedule:</span> {fmtDate(d.project.startDate)} → {fmtDate(d.project.endDate)}</div>
        <div><span className="muted">Completed:</span> {fmtDate(d.project.completedAt)}</div>
      </div>
      <p className="text-2">{d.project.description}</p>

      <h3>2. Budget tracking summary</h3>
      <T head={['Item', { l: 'Amount', num: true }]} rows={[
        ['Original contract value (proposal ' + (d.proposal?.id || '') + ')', f.contract],
        ['Approved paid change requests', f.changes],
        ['Total project value', f.total, true],
        ['Total invoiced', f.invoiced],
        ['Total paid & verified', f.paid],
        ['Payments processing', f.processing],
        ['Outstanding balance', f.outstanding, true],
      ].map(([k, v, b]) => <tr key={k} style={{ fontWeight: b ? 700 : 400 }}><td>{k}</td><td className="num mono">{money(v)}</td></tr>)} />

      <h3>3. Change requests</h3>
      {d.changeRequests.length ? (
        <T head={['ID', 'Title', 'Status', 'Paid?', { l: 'Additional cost', num: true }]} rows={d.changeRequests.map((c) => (
          <tr key={c.id}><td className="mono">{c.id}</td><td>{c.title}</td><td><Badge status={c.status} /></td><td>{c.isPaid ? 'Yes' : 'No'}</td><td className="num mono">{money(c.additionalCost)}</td></tr>
        ))} />
      ) : <p className="muted">No change requests were raised.</p>}

      <h3>4. Invoices</h3>
      <T head={['Invoice', 'Type', 'Description', 'Issued', 'Status', { l: 'Amount', num: true }]} rows={d.invoices.map((i) => (
        <tr key={i.id}><td className="mono">{i.id}</td><td>{i.type}</td><td>{i.description}</td><td>{fmtDate(i.issuedAt)}</td><td><Badge status={i.status} /></td><td className="num mono">{money(i.amount)}</td></tr>
      ))} />

      <h3>5. Payments received</h3>
      {d.payments.length ? (
        <T head={['Payment', 'Invoice', 'Method', 'Date', 'Status', { l: 'Amount', num: true }]} rows={d.payments.map((x) => (
          <tr key={x.id}><td className="mono">{x.id}</td><td className="mono">{x.invoiceId}</td><td>{x.method}</td><td>{fmtDate(x.paidAt)}</td><td><Badge status={x.status} /></td><td className="num mono">{money(x.amount)}</td></tr>
        ))} />
      ) : <p className="muted">No payments recorded.</p>}

      <h3>6. Milestones & delivery</h3>
      <T head={['Milestone', 'Due', 'Achieved', 'Status']} rows={d.milestones.map((m) => (
        <tr key={m.name}><td>{m.name}</td><td>{fmtDate(m.dueDate)}</td><td>{fmtDate(m.achievedAt)}</td><td><Badge status={m.status} /></td></tr>
      ))} />
      <p className="text-2">Tasks completed: <b>{d.tasks.done}</b> of <b>{d.tasks.total}</b>.</p>
    </>
  );
}

function ManagementReport({ d }) {
  return (
    <>
      <h3>Key performance indicators</h3>
      <div className="grid g-4" style={{ gap: 10 }}>
        {Object.entries(d.kpis).filter(([k]) => KPI_LABELS[k]).map(([k, v]) => (
          <div key={k} className="card" style={{ padding: 12, boxShadow: 'none' }}>
            <div className="muted small">{KPI_LABELS[k][0]}</div>
            <div style={{ fontFamily: 'Sora', fontWeight: 700, fontSize: 17, marginTop: 4 }}>{fmtKpi(k, v)}</div>
          </div>
        ))}
      </div>
      {d.monthly && (
        <>
          <h3>Monthly revenue vs supplier cost</h3>
          <T head={['Month', { l: 'Revenue collected', num: true }, { l: 'Supplier cost', num: true }, { l: 'Net', num: true }]} rows={d.monthly.map((m) => (
            <tr key={m.month}><td>{m.month}</td><td className="num mono">{money(m.revenue)}</td><td className="num mono">{money(m.supplierCost)}</td><td className="num mono">{money(m.revenue - m.supplierCost)}</td></tr>
          ))} />
        </>
      )}
      {d.projectsByStatus && (
        <>
          <h3>Projects by status</h3>
          <div className="row wrap" style={{ gap: 8 }}>{d.projectsByStatus.map((s) => <span key={s.status} className="chip"><Badge status={s.status} /> {s.count}</span>)}</div>
        </>
      )}
      {d.projectHealth && (
        <>
          <h3>Project health</h3>
          <T head={['Project', 'Client', 'Status', 'Progress', { l: 'Value', num: true }, { l: 'Paid', num: true }, { l: 'Outstanding', num: true }]} rows={d.projectHealth.map((p) => (
            <tr key={p.id}><td><b>{p.title}</b> <span className="mono muted small">{p.id}</span></td><td>{p.client}</td><td><Badge status={p.status} /></td><td>{p.progress}%</td><td className="num mono">{money(p.total)}</td><td className="num mono">{money(p.paid)}</td><td className="num mono">{money(p.outstanding)}</td></tr>
          ))} />
        </>
      )}
      {d.teamWorkload && (
        <>
          <h3>Team workload</h3>
          <T head={['Engineer', { l: 'Open tasks', num: true }, { l: 'Completed', num: true }, { l: 'Avg progress (open)', num: true }]} rows={d.teamWorkload.map((t) => (
            <tr key={t.fullName}><td>{t.fullName}</td><td className="num">{t.open}</td><td className="num">{t.done}</td><td className="num">{t.avgProgress}%</td></tr>
          ))} />
        </>
      )}
      {d.supplierBreakdown && (
        <>
          <h3>Supplier spend</h3>
          <T head={['Supplier', { l: 'Total billed', num: true }, { l: 'Unpaid', num: true }]} rows={d.supplierBreakdown.map((s) => (
            <tr key={s.name}><td>{s.name}</td><td className="num mono">{money(s.total)}</td><td className="num mono">{money(s.unpaid)}</td></tr>
          ))} />
        </>
      )}
      {d.notes && (<><h3>Notes</h3><p className="text-2">{d.notes}</p></>)}
    </>
  );
}

export default function ReportView() {
  const { id } = useParams();
  const nav = useNavigate();
  const { settings } = useAuth();
  const { data: r, loading, error } = useApi(`/reports/${id}`);
  if (loading) return <Loader />;
  if (error) return <Card><Empty title="Report unavailable" text={error} /></Card>;
  return (
    <>
      <div className="row between no-print mb">
        <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => nav(-1)}>Back</Button>
        <Button variant="outline" icon={Printer} onClick={() => window.print()}>Print / Save as PDF</Button>
      </div>
      <div className="report">
        <div className="report-head">
          <div className="row" style={{ gap: 14 }}>
            <Logo size={46} />
            <div>
              <div style={{ fontFamily: 'Sora', fontWeight: 700, fontSize: 18 }}>{settings.companyName}</div>
              <div className="muted small">{r.type}</div>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="mono">{r.id}</div>
            <div className="muted small">Generated {fmtDate(r.createdAt)} by {r.generatedByName}</div>
            <div className="muted small">{r.period}</div>
          </div>
        </div>
        <h2 style={{ marginTop: 22 }}>{r.title}</h2>
        {r.type === 'Final Project Report' ? <FinalReport d={r.data} /> : <ManagementReport d={r.data} />}
        <div className="divider" style={{ marginTop: 30 }} />
        <div className="muted small">This report was generated automatically by the NovaTech Integrated Information System from live project and finance records.</div>
      </div>
    </>
  );
}
