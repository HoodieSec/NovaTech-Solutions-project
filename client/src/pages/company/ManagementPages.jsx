import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import {
  LayoutDashboard, TrendingUp, Wallet, FolderKanban, Star, PieChart as PieIcon, Users, Activity, FileBarChart2, Plus, Trash2, Eye, Gauge, Truck, Timer,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi, useAction } from '../../lib/hooks.js';
import { useAuth, useToast } from '../../context/AppContext.jsx';
import { money, fmtDate, timeAgo } from '../../lib/format.js';
import { PageHeader, Card, Stat, Badge, Button, Loader, Empty, Progress, Modal, Field } from '../../components/ui.jsx';
import { C, STATUS_COLORS, axis, grid, tooltip } from '../../components/charts.js';

export function ManagementDashboard() {
  const nav = useNavigate();
  const { data: a, loading } = useApi('/analytics', { poll: 30000 });
  if (loading || !a) return <Loader text="Crunching live analytics…" />;
  const k = a.kpis;
  const statusData = a.projectsByStatus.filter((s) => s.count > 0);
  return (
    <>
      <PageHeader eyebrow="Executive dashboard" icon={LayoutDashboard} title="Business performance" subtitle={`Reports are displayed automatically from live system data · refreshed ${timeAgo(a.generatedAt)}`} actions={<Button icon={FileBarChart2} onClick={() => nav('/app/reports')}>Generate report</Button>} />
      <div className="grid g-4">
        <Stat label="Revenue collected" value={k.revenueCollected} format={(v) => money(v)} icon={TrendingUp} tone="green" hint="Verified client payments" />
        <Stat label="Outstanding receivables" value={k.outstandingReceivables} format={(v) => money(v)} icon={Wallet} tone="amber" hint={`of ${money(k.contractValue)} contract value`} delay={0.05} />
        <Stat label="Active projects" value={k.activeProjects} icon={FolderKanban} tone="cyan" hint={`${k.totalProjects} total · ${money(k.pipelineValue)} in pipeline`} delay={0.1} />
        <Stat label="Client satisfaction" value={k.avgRating ? `${k.avgRating} / 5` : '—'} icon={Star} tone="violet" hint={`${k.feedbackCount} feedback response(s)`} delay={0.15} />
      </div>
      <div className="grid g-4 mt">
        <Stat label="Completion rate" value={k.completionRate} format={(v) => `${Math.round(v)}%`} icon={Gauge} tone="blue" />
        <Stat label="On-time task delivery" value={k.onTimeRate} format={(v) => `${Math.round(v)}%`} icon={Timer} tone="green" delay={0.05} />
        <Stat label="Supplier spend" value={k.supplierSpend} format={(v) => money(v)} icon={Truck} tone="red" hint={`${money(k.supplierUnpaid)} unpaid`} delay={0.1} />
        <Stat label="Approved change value" value={k.approvedChangeValue} format={(v) => money(v)} icon={Activity} tone="violet" hint={`${k.openChangeRequests} open change request(s)`} delay={0.15} />
      </div>

      <div className="grid g-main mt">
        <Card title="Revenue vs supplier cost" subtitle="Last 6 months" icon={TrendingUp}>
          <div style={{ height: 280 }}>
            <ResponsiveContainer>
              <AreaChart data={a.monthly}>
                <defs>
                  <linearGradient id="mr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.cyan} stopOpacity={0.45} /><stop offset="1" stopColor={C.cyan} stopOpacity={0} /></linearGradient>
                  <linearGradient id="mc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.red} stopOpacity={0.3} /><stop offset="1" stopColor={C.red} stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid {...grid} />
                <XAxis dataKey="month" {...axis} />
                <YAxis {...axis} width={62} tickFormatter={(v) => money(v, { compact: true })} />
                <Tooltip {...tooltip} formatter={(v) => money(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke={C.cyan} strokeWidth={2.5} fill="url(#mr)" />
                <Area type="monotone" dataKey="supplierCost" name="Supplier cost" stroke={C.red} strokeWidth={2} fill="url(#mc)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Projects by status" icon={PieIcon}>
          <div style={{ height: 210 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={statusData} dataKey="count" nameKey="status" innerRadius={58} outerRadius={88} paddingAngle={3} stroke="none">
                  {statusData.map((s) => <Cell key={s.status} fill={STATUS_COLORS[s.status]} />)}
                </Pie>
                <Tooltip {...tooltip} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="row wrap" style={{ gap: 6, justifyContent: 'center' }}>
            {statusData.map((s) => <span key={s.status} className="chip"><span style={{ width: 8, height: 8, borderRadius: 9, background: STATUS_COLORS[s.status] }} /> {s.status} · {s.count}</span>)}
          </div>
        </Card>
      </div>

      <div className="grid g-main mt">
        <Card title="Project health" subtitle="Progress vs payment collection" icon={Activity} pad={false}>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Project</th><th>Status</th><th>Progress</th><th className="num">Value</th><th>Collected</th><th className="num">Outstanding</th></tr></thead>
              <tbody>
                {a.projectHealth.map((p) => (
                  <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/app/projects/${p.id}`)}>
                    <td><div style={{ fontWeight: 600 }}>{p.title}</div><div className="small muted">{p.client}</div></td>
                    <td><Badge status={p.status} /></td>
                    <td style={{ minWidth: 110 }}><Progress value={p.progress} height={5} /><span className="small muted">{p.progress}%</span></td>
                    <td className="num">{money(p.total, { compact: true })}</td>
                    <td style={{ minWidth: 110 }}><Progress value={p.paidPercent} height={5} /><span className="small muted">{p.paidPercent}%</span></td>
                    <td className="num">{money(p.outstanding)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Team workload" subtitle="Open vs completed tasks" icon={Users}>
          <div style={{ height: 270 }}>
            <ResponsiveContainer>
              <BarChart data={a.teamWorkload}>
                <CartesianGrid {...grid} />
                <XAxis dataKey="name" {...axis} />
                <YAxis allowDecimals={false} {...axis} width={28} />
                <Tooltip {...tooltip} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="open" name="Open" stackId="a" fill={C.indigo} />
                <Bar dataKey="done" name="Done" stackId="a" fill={C.green} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </>
  );
}

const TYPES = [
  { v: 'Executive Summary', d: 'KPIs, revenue trend, portfolio and project health' },
  { v: 'Financial Report', d: 'Revenue, receivables, supplier spend by month' },
  { v: 'Project Portfolio', d: 'Status breakdown, project health, workload' },
  { v: 'Supplier Spend', d: 'Supplier statements and unpaid balances' },
  { v: 'Team Performance', d: 'Engineer workload and delivery' },
];

export function ReportsPage() {
  const nav = useNavigate();
  const { can } = useAuth();
  const toast = useToast();
  const { data, loading, reload } = useApi('/reports');
  const [run, busy] = useAction(toast);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ type: 'Executive Summary', title: '', notes: '' });
  if (loading) return <Loader />;
  const generate = async () => {
    const r = await run(() => api.post('/reports', f), 'Report generated from live data');
    if (r) { setOpen(false); nav(`/app/reports/${r.id}`); }
  };
  return (
    <>
      <PageHeader eyebrow="Reporting" icon={FileBarChart2} title="Reports" subtitle="Generate snapshot reports from live data, and access automatically generated final project reports." actions={can('report.generate') && <Button icon={Plus} onClick={() => setOpen(true)}>Generate report</Button>} />
      <Card pad={false}>
        {!data?.length ? <Empty icon={FileBarChart2} title="No reports yet" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Report</th><th>Title</th><th>Type</th><th>Period</th><th>Generated by</th><th>When</th><th /></tr></thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{r.id}</td>
                    <td style={{ fontWeight: 600 }}>{r.title}</td>
                    <td><Badge tone={r.type === 'Final Project Report' ? 'green' : 'cyan'}>{r.type}</Badge></td>
                    <td className="text-2 small">{r.period}</td>
                    <td>{r.generatedByName}</td>
                    <td className="text-2">{fmtDate(r.createdAt)}</td>
                    <td>
                      <div className="row">
                        <Button size="sm" variant="outline" icon={Eye} onClick={() => nav(`/app/reports/${r.id}`)}>Open</Button>
                        {can('report.generate') && r.type !== 'Final Project Report' && <Button size="sm" variant="ghost" icon={Trash2} onClick={() => run(() => api.del(`/reports/${r.id}`), 'Report deleted').then(reload)} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Generate report" subtitle="A snapshot of current system data is saved to reports.txt" footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} onClick={generate}>Generate</Button></>}>
        <div className="stack" style={{ gap: 8, marginBottom: 14 }}>
          {TYPES.map((t) => (
            <label key={t.v} className="demo-btn" style={f.type === t.v ? { borderColor: 'var(--accent)', boxShadow: 'var(--glow)' } : undefined}>
              <input type="radio" checked={f.type === t.v} onChange={() => setF({ ...f, type: t.v })} />
              <div><div className="r">{t.v}</div><div className="e">{t.d}</div></div>
            </label>
          ))}
        </div>
        <div className="stack" style={{ gap: 12 }}>
          <Field label="Title (optional)"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Notes / commentary"><textarea className="textarea" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        </div>
      </Modal>
    </>
  );
}
