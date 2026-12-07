import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ListChecks, Loader as LoaderIcon, Eye, CheckCircle2, AlertOctagon, FolderKanban, Clock, ArrowRight, GitPullRequestArrow } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { useAuth } from '../../context/AppContext.jsx';
import { fmtDate, daysUntil } from '../../lib/format.js';
import { PageHeader, Card, Stat, Badge, Button, Loader, Empty, Progress, toneVar } from '../../components/ui.jsx';
import { TaskDetailModal, IssueModal } from '../../components/WorkModals.jsx';
import { NewChangeRequestModal } from '../../components/ProjectParts.jsx';

const COLS = [
  { key: 'To Do', tone: 'muted' },
  { key: 'In Progress', tone: 'cyan' },
  { key: 'In Review', tone: 'violet' },
  { key: 'Done', tone: 'green' },
];

export function SEDashboard() {
  const nav = useNavigate();
  const { user } = useAuth();
  const { data, loading, reload } = useApi('/tasks/mine', { poll: 10000 });
  const projects = useApi('/projects');
  const [open, setOpen] = useState(null);
  const [issue, setIssue] = useState(null);
  const [cr, setCr] = useState(false);
  if (loading || projects.loading) return <Loader />;
  const tasks = data || [];
  const openTasks = tasks.filter((t) => t.status !== 'Done');
  const dueSoon = openTasks.filter((t) => t.deadline && daysUntil(t.deadline) <= 3).sort((a, b) => a.deadline.localeCompare(b.deadline));
  const active = (projects.data || []).filter((p) => p.status === 'In Development');

  return (
    <>
      <PageHeader
        eyebrow="Software engineer"
        icon={ListChecks}
        title={`Hi ${user.name.split(' ')[0]}, here are your tasks`}
        subtitle="Update progress as you work - the shared workspace and your PM see changes instantly."
        actions={<Button variant="outline" icon={GitPullRequestArrow} onClick={() => setCr(true)}>Raise change request</Button>}
      />
      <div className="grid g-4">
        <Stat label="To do" value={tasks.filter((t) => t.status === 'To Do').length} icon={ListChecks} tone="blue" />
        <Stat label="In progress" value={tasks.filter((t) => t.status === 'In Progress').length} icon={LoaderIcon} tone="cyan" delay={0.05} />
        <Stat label="In review" value={tasks.filter((t) => t.status === 'In Review').length} icon={Eye} tone="violet" delay={0.1} />
        <Stat label="Completed" value={tasks.filter((t) => t.status === 'Done').length} icon={CheckCircle2} tone="green" delay={0.15} />
      </div>

      {dueSoon.length > 0 && (
        <Card className="mt" title="Due within 3 days" icon={Clock}>
          <div className="row wrap" style={{ gap: 10 }}>
            {dueSoon.map((t) => {
              const d = daysUntil(t.deadline);
              return (
                <div key={t.id} className="action-item" style={{ '--tone': toneVar(d < 0 ? 'red' : 'amber'), flex: '1 1 280px' }} onClick={() => setOpen(t)}>
                  <div style={{ flex: 1 }}><div style={{ fontWeight: 600 }}>{t.title}</div><div className="small muted">{t.projectTitle}</div></div>
                  <Badge tone={d < 0 ? 'red' : 'amber'}>{d < 0 ? `${-d}d overdue` : d === 0 ? 'today' : `${d}d left`}</Badge>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <div className="row between mt mb"><h3 style={{ fontSize: 17 }}>My task board</h3><span className="muted small">Click a task to update progress or report an issue</span></div>
      <div className="kanban">
        {COLS.map((c) => {
          const list = tasks.filter((t) => t.status === c.key);
          return (
            <div key={c.key} className="kcol">
              <div className="kcol-head"><span className="row" style={{ gap: 8 }}><span style={{ width: 8, height: 8, borderRadius: 9, background: toneVar(c.tone) }} />{c.key}</span><span className="chip">{list.length}</span></div>
              {list.map((t, i) => (
                <motion.div key={t.id} className="kcard" layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} onClick={() => setOpen(t)}>
                  <div className="row between"><span className="mono muted small">{t.id}</span><Badge status={t.priority} dot={false}>{t.priority}</Badge></div>
                  <div className="kt" style={{ marginTop: 6 }}>{t.title}</div>
                  <div className="small muted" style={{ marginTop: 4 }}>{t.projectTitle}{t.milestoneName ? ` · ${t.milestoneName}` : ''}</div>
                  <div style={{ margin: '10px 0 6px' }}><Progress value={t.progress} height={5} /></div>
                  <div className="row between small"><span className="muted">Due {fmtDate(t.deadline)}</span><b>{t.progress}%</b></div>
                  {t.status !== 'Done' && (
                    <div className="row" style={{ marginTop: 10 }} onClick={(e) => e.stopPropagation()}>
                      <Button size="sm" variant="outline" onClick={() => setOpen(t)}>Update</Button>
                      <Button size="sm" variant="ghost" icon={AlertOctagon} onClick={() => setIssue(t)}>Issue</Button>
                    </div>
                  )}
                </motion.div>
              ))}
              {list.length === 0 && <div className="muted small" style={{ textAlign: 'center', padding: 18 }}>Empty</div>}
            </div>
          );
        })}
      </div>

      <Card className="mt" title="My project workspaces" subtitle="Shared live pages - see what teammates are doing" icon={FolderKanban}>
        {active.length === 0 ? <Empty title="No active projects" /> : active.map((p) => (
          <div key={p.id} className="list-item" style={{ cursor: 'pointer' }} onClick={() => nav(`/app/projects/${p.id}`)}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{p.title}</div>
              <div className="small muted">{p.clientCorporation} · {p.teamName} · PM {p.pmName}</div>
            </div>
            <div style={{ width: 160 }}><Progress value={p.progress} height={5} /></div>
            <Badge status={p.phase || p.status} />
            <ArrowRight size={16} className="muted" />
          </div>
        ))}
      </Card>

      <TaskDetailModal task={open && { ...open, assigneeName: user.name }} milestoneName={open?.milestoneName} onClose={() => setOpen(null)} onDone={reload} />
      <IssueModal task={issue} onClose={() => setIssue(null)} onDone={reload} />
      <NewChangeRequestModal open={cr} onClose={() => setCr(false)} projects={active} />
    </>
  );
}
