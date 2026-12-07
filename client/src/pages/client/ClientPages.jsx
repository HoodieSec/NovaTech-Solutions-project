import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FolderKanban, Wallet, BellRing, Trophy, PlusCircle, ArrowRight, CalendarClock, AlertTriangle, CheckCircle2, CreditCard,
  GitPullRequestArrow, MessageSquareHeart, Sparkles, FileText, Search,
} from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { useAuth } from '../../context/AppContext.jsx';
import { money, fmtDate, countdown, timeAgo } from '../../lib/format.js';
import { PageHeader, Card, Stat, Badge, Progress, Button, Empty, Loader, toneVar } from '../../components/ui.jsx';

const ACTION_ICON = { proposal: BellRing, cr: GitPullRequestArrow, invoice: CreditCard, accept: CheckCircle2, feedback: MessageSquareHeart };

export function ProjectCard({ p, to, delay = 0 }) {
  const nav = useNavigate();
  return (
    <Card pad={false} delay={delay} onClick={() => nav(to)}>
      <div className="pcard">
        <div className="row between">
          <span className="mono muted small">{p.id}</span>
          <Badge status={p.status} />
        </div>
        <div>
          <h3>{p.title}</h3>
          <div className="muted small" style={{ marginTop: 4 }}>{p.category}{p.pmName ? ` · PM ${p.pmName}` : ''}</div>
        </div>
        <div>
          <div className="row between small" style={{ marginBottom: 6 }}>
            <span className="text-2">{p.phase || 'Progress'}</span>
            <b>{p.progress}%</b>
          </div>
          <Progress value={p.progress} />
        </div>
        <div className="row between small text-2">
          <span><Trophy size={13} style={{ verticalAlign: -2 }} /> {p.milestonesAchieved}/{p.milestonesTotal} milestones</span>
          {p.financials?.total > 0 && <span>{money(p.financials.paid, { compact: true })} / {money(p.financials.total, { compact: true })} paid</span>}
        </div>
      </div>
    </Card>
  );
}

export function ClientOverview() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { data, loading } = useApi('/projects/client/overview', { poll: 15000 });
  if (loading || !data) return <Loader />;
  const active = data.projects.filter((p) => ['Confirmed', 'In Development', 'Proposal Pending', 'Submitted'].includes(p.status));
  const milestones = data.projects.reduce((s, p) => s + p.milestonesAchieved, 0);
  const hour = new Date().getHours();

  return (
    <>
      <PageHeader
        eyebrow="Client portal"
        icon={Sparkles}
        title={`Good ${hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, ${user.name.split(' ')[0]}`}
        subtitle={`${user.corporation} · here is everything happening across your NovaTech projects.`}
        actions={<Button icon={PlusCircle} onClick={() => nav('/portal/new-request')}>New project request</Button>}
      />
      <div className="grid g-4">
        <Stat label="Active projects" value={active.length} icon={FolderKanban} tone="cyan" hint={`${data.projects.length} total`} />
        <Stat label="Outstanding balance" value={data.outstanding} format={(v) => money(v)} icon={Wallet} tone="amber" hint={`${money(data.totalPaid)} paid to date`} delay={0.05} />
        <Stat label="Actions required" value={data.actions.length} icon={BellRing} tone={data.actions.length ? 'red' : 'green'} hint="Approvals, payments & reviews" delay={0.1} />
        <Stat label="Milestones achieved" value={milestones} icon={Trophy} tone="violet" hint="Verified by your PM" delay={0.15} />
      </div>

      <div className="grid g-main mt">
        <Card title="Action center" subtitle="Items waiting for you - reminders keep proposals from expiring" icon={BellRing}>
          {data.actions.length === 0 ? (
            <Empty icon={CheckCircle2} title="You're all caught up" text="No approvals or payments are pending." />
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {data.actions.map((a, i) => {
                const Icon = ACTION_ICON[a.type] || AlertTriangle;
                const tone = { warning: 'amber', danger: 'red', info: 'blue', success: 'green' }[a.tone];
                return (
                  <motion.div key={i} className="action-item" style={{ '--tone': toneVar(tone) }} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} onClick={() => nav(a.link)}>
                    <span className="ic tinted" style={{ width: 36, height: 36, borderRadius: 10, display: 'grid', placeItems: 'center', '--tone': toneVar(tone) }}><Icon size={17} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600 }}>{a.title}</div>
                      <div className="small text-2">{a.text}</div>
                    </div>
                    {a.deadline && <Badge tone={tone}>{a.type === 'proposal' ? countdown(a.deadline) : `Due ${fmtDate(a.deadline)}`}</Badge>}
                    <ArrowRight size={16} className="muted" />
                  </motion.div>
                );
              })}
            </div>
          )}
        </Card>
        <Card title="Upcoming meetings" icon={CalendarClock} delay={0.1}>
          {data.upcomingMeetings.length === 0 ? (
            <Empty icon={CalendarClock} title="No meetings scheduled" action={<Button variant="outline" size="sm" onClick={() => nav('/portal/meetings')}>Request a meeting</Button>} />
          ) : (
            data.upcomingMeetings.map((m) => (
              <div key={m.id} className="list-item">
                <div className="tinted" style={{ '--tone': 'var(--info)', width: 46, borderRadius: 10, textAlign: 'center', padding: '6px 0' }}>
                  <div style={{ fontSize: 10, textTransform: 'uppercase' }}>{new Date(m.date).toLocaleString('en', { month: 'short' })}</div>
                  <div style={{ fontFamily: 'Sora', fontWeight: 700, fontSize: 17 }}>{new Date(m.date).getDate()}</div>
                </div>
                <div>
                  <div style={{ fontWeight: 600 }}>{m.title}</div>
                  <div className="small muted">{m.startTime}-{m.endTime} · {m.venue || m.mode}</div>
                </div>
              </div>
            ))
          )}
        </Card>
      </div>

      <div className="row between mt mb">
        <h3 style={{ fontSize: 17 }}>Your projects</h3>
        <Button variant="ghost" size="sm" onClick={() => nav('/portal/projects')}>View all <ArrowRight size={14} /></Button>
      </div>
      <div className="grid g-3">
        {data.projects.slice(0, 6).map((p, i) => <ProjectCard key={p.id} p={p} to={`/portal/projects/${p.id}`} delay={i * 0.05} />)}
      </div>
    </>
  );
}

export function ClientProjects() {
  const nav = useNavigate();
  const { data, loading } = useApi('/projects');
  const [filter, setFilter] = useState('All');
  const [q, setQ] = useState('');
  if (loading) return <Loader />;
  const filters = ['All', 'Active', 'Completed', 'Cancelled'];
  const list = (data || []).filter((p) => {
    if (q && !p.title.toLowerCase().includes(q.toLowerCase())) return false;
    if (filter === 'Active') return !['Completed', 'Closed', 'Cancelled'].includes(p.status);
    if (filter === 'Completed') return ['Completed', 'Closed'].includes(p.status);
    if (filter === 'Cancelled') return p.status === 'Cancelled';
    return true;
  });
  return (
    <>
      <PageHeader eyebrow="Projects" icon={FolderKanban} title="My projects" subtitle="Track milestones, progress and budget for every engagement." actions={<Button icon={PlusCircle} onClick={() => nav('/portal/new-request')}>New request</Button>} />
      <div className="row wrap between mb">
        <div className="tabs">
          {filters.map((f) => <button key={f} className={`tab ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>{filter === f && <span className="tab-bg" />}<span>{f}</span></button>)}
        </div>
        <div className="input-icon" style={{ width: 260 }}><Search size={15} /><input className="input" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      {list.length === 0 ? <Card><Empty title="No projects found" /></Card> : (
        <div className="grid g-3">{list.map((p, i) => <ProjectCard key={p.id} p={p} to={`/portal/projects/${p.id}`} delay={i * 0.04} />)}</div>
      )}
    </>
  );
}

export function ClientReports() {
  const nav = useNavigate();
  const { data, loading } = useApi('/reports');
  if (loading) return <Loader />;
  return (
    <>
      <PageHeader eyebrow="Documents" icon={FileText} title="Final project reports" subtitle="Generated automatically when you accept a final product - includes full budget tracking." />
      <Card pad={false}>
        {!data?.length ? <Empty icon={FileText} title="No reports yet" text="A final report is generated once you accept a completed project." /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Report</th><th>Title</th><th>Period</th><th>Generated</th><th /></tr></thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{r.id}</td>
                    <td style={{ fontWeight: 600 }}>{r.title}</td>
                    <td className="text-2">{r.period}</td>
                    <td className="text-2">{timeAgo(r.createdAt)}</td>
                    <td><Button size="sm" variant="outline" onClick={() => nav(`/portal/reports/${r.id}`)}>Open</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
