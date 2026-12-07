import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderKanban, LayoutGrid, Rows3, Search } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { useAuth } from '../../context/AppContext.jsx';
import { money, fmtDate, countdown } from '../../lib/format.js';
import { PageHeader, Card, Badge, Progress, Loader, Empty, Tabs, Avatar } from '../../components/ui.jsx';

const STAGES = ['Submitted', 'Proposal Pending', 'Confirmed', 'In Development', 'Completed', 'Closed', 'Cancelled'];

export default function ProjectsPage() {
  const nav = useNavigate();
  const { user } = useAuth();
  const { data, loading } = useApi('/projects', { poll: 15000 });
  const [view, setView] = useState('board');
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  if (loading) return <Loader />;
  const list = (data || []).filter((p) => (!q || `${p.title} ${p.clientCorporation} ${p.id}`.toLowerCase().includes(q.toLowerCase())) && (!mine || p.pmId === user.id));

  return (
    <>
      <PageHeader
        eyebrow="Portfolio"
        icon={FolderKanban}
        title={user.role === 'software_engineer' ? 'My project workspaces' : 'Projects'}
        subtitle="Follow each project through the lifecycle: Submitted → Proposal → Confirmed → In Development → Completed → Closed."
      />
      <div className="row wrap between mb">
        <Tabs id="pv" value={view} onChange={setView} tabs={[{ key: 'board', label: 'Pipeline', icon: LayoutGrid }, { key: 'table', label: 'Table', icon: Rows3 }]} />
        <div className="row">
          {user.role === 'project_manager' && <label className="check small"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Only my projects</label>}
          <div className="input-icon" style={{ width: 260 }}><Search size={15} /><input className="input" placeholder="Search by title, client, ID" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
      </div>
      {list.length === 0 ? <Card><Empty title="No projects found" /></Card> : view === 'board' ? (
        <div className="kanban" style={{ gridTemplateColumns: `repeat(${STAGES.length}, minmax(230px, 1fr))` }}>
          {STAGES.map((s) => {
            const col = list.filter((p) => p.status === s);
            return (
              <div key={s} className="kcol">
                <div className="kcol-head"><Badge status={s} /><span className="chip">{col.length}</span></div>
                {col.map((p) => (
                  <div key={p.id} className="kcard" onClick={() => nav(`/app/projects/${p.id}`)}>
                    <div className="mono muted small">{p.id}</div>
                    <div className="kt" style={{ marginTop: 4 }}>{p.title}</div>
                    <div className="small muted" style={{ marginTop: 4 }}>{p.clientCorporation}</div>
                    {p.phase && <div style={{ marginTop: 8 }}><Badge status={p.phase} /></div>}
                    {p.proposal?.status === 'Pending' && <div className="small" style={{ marginTop: 8, color: 'var(--warning)' }}>Proposal · {countdown(p.proposal.expiresAt)}</div>}
                    {['In Development', 'Completed'].includes(p.status) && <div style={{ marginTop: 10 }}><Progress value={p.progress} height={5} /></div>}
                    <div className="row between small" style={{ marginTop: 10 }}>
                      {p.pmName ? <span className="row" style={{ gap: 6 }}><Avatar name={p.pmName} size={20} /> {p.pmName.split(' ')[0]}</span> : <span className="muted">No PM yet</span>}
                      {p.financials?.total > 0 && <span className="text-2">{money(p.financials.total, { compact: true })}</span>}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <Card pad={false}>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Project</th><th>Client</th><th>Status</th><th>PM / Team</th><th>Progress</th><th>Deadline</th><th className="num">Value</th><th className="num">Paid</th></tr></thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/app/projects/${p.id}`)}>
                    <td><div style={{ fontWeight: 600 }}>{p.title}</div><div className="mono small muted">{p.id}</div></td>
                    <td>{p.clientCorporation}</td>
                    <td><Badge status={p.status} />{p.phase && <div className="small muted" style={{ marginTop: 4 }}>{p.phase}</div>}</td>
                    <td className="small">{p.pmName || '—'}<div className="muted">{p.teamName || ''}</div></td>
                    <td style={{ minWidth: 130 }}><div className="row"><div style={{ flex: 1 }}><Progress value={p.progress} height={5} /></div><span className="small">{p.progress}%</span></div></td>
                    <td className="text-2">{fmtDate(p.schedule?.endDate || p.desiredDeadline)}</td>
                    <td className="num">{money(p.financials?.total || 0)}</td>
                    <td className="num">{p.financials?.paidPercent || 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
