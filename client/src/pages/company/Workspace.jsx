// Shared project page: one live workspace where PM, engineers and management see everything about a project.
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, LayoutGrid, KanbanSquare, Activity, GitPullRequestArrow, CalendarClock, Bug, FileSignature, Users, Plus, Send,
  BellRing, Flag, Trophy, CheckCircle2, MessageSquare, FileText, Clock, XCircle,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi, useAction } from '../../lib/hooks.js';
import { useAuth, useToast } from '../../context/AppContext.jsx';
import { money, fmtDate, fmtDateTime, countdown, timeAgo, ROLE_LABELS, daysUntil } from '../../lib/format.js';
import { Card, Badge, Button, Loader, Ring, LifecycleStepper, Tabs, Progress, Avatar, Empty, Alert, Kv, toneVar } from '../../components/ui.jsx';
import { Milestones, FinancialSummary, ContactCard, ChangeRequestList, MeetingList, NewChangeRequestModal, RequestMeetingModal } from '../../components/ProjectParts.jsx';
import { EvaluateCRModal, ScheduleMeetingModal, MinutesModal, TaskDetailModal, ProposalModal, AssignModal, NewTaskModal } from '../../components/WorkModals.jsx';

const COLS = [
  { key: 'To Do', tone: 'muted' },
  { key: 'In Progress', tone: 'cyan' },
  { key: 'In Review', tone: 'violet' },
  { key: 'Done', tone: 'green' },
];

function Board({ tasks, milestones, onOpen, me }) {
  return (
    <div className="kanban">
      {COLS.map((c) => {
        const list = tasks.filter((t) => t.status === c.key);
        return (
          <div key={c.key} className="kcol">
            <div className="kcol-head">
              <span className="row" style={{ gap: 8 }}><span style={{ width: 8, height: 8, borderRadius: 9, background: toneVar(c.tone) }} />{c.key}</span>
              <span className="chip">{list.length}</span>
            </div>
            {list.map((t) => {
              const due = daysUntil(t.deadline);
              return (
                <motion.div layout key={t.id} className="kcard" onClick={() => onOpen(t)} style={t.assigneeId === me ? { borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)' } : undefined}>
                  <div className="row between" style={{ marginBottom: 6 }}>
                    <span className="mono muted small">{t.id}</span>
                    <Badge status={t.priority} dot={false}>{t.priority}</Badge>
                  </div>
                  <div className="kt">{t.title}</div>
                  {t.milestoneId && <div className="small muted" style={{ marginTop: 4 }}>{t.milestoneId} · {milestones.find((m) => m.id === t.milestoneId)?.name}</div>}
                  <div style={{ margin: '10px 0 8px' }}><Progress value={t.progress} height={5} /></div>
                  <div className="row between small">
                    <span className="row" style={{ gap: 6 }}><Avatar name={t.assigneeName} size={22} /> {t.assigneeName.split(' ')[0]}</span>
                    {t.status !== 'Done' && t.deadline && <span style={{ color: due < 0 ? 'var(--danger)' : due <= 3 ? 'var(--warning)' : 'var(--muted)' }}><Clock size={12} style={{ verticalAlign: -2 }} /> {due < 0 ? `${-due}d late` : `${due}d`}</span>}
                    {t.status === 'Done' && <CheckCircle2 size={15} color="var(--success)" />}
                  </div>
                </motion.div>
              );
            })}
            {list.length === 0 && <div className="muted small" style={{ textAlign: 'center', padding: 18 }}>No tasks</div>}
          </div>
        );
      })}
    </div>
  );
}

export default function Workspace() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user, can, settings } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(`/projects/${id}`, { poll: 5000 });
  const teams = useApi('/teams', { skip: !can('project.manage') });
  const engineers = useApi('/engineers', { skip: !can('task.manage') });
  const [run, busy] = useAction(toast);
  const [tab, setTab] = useState('overview');
  const [taskOpen, setTaskOpen] = useState(null);
  const [modal, setModal] = useState(null); // 'proposal' | 'assign' | 'task' | 'cr' | 'meeting'
  const [evalCr, setEvalCr] = useState(null);
  const [schedM, setSchedM] = useState(null);
  const [minM, setMinM] = useState(null);
  const [note, setNote] = useState('');

  if (loading) return <Loader text="Loading workspace…" />;
  if (error) return <Card><Empty icon={XCircle} title="Unable to open workspace" text={error} /></Card>;
  const { project: p, proposal, pm, client, team, tasks, issues, feed, changeRequests, meetings, financials, finalReportId } = data;
  const isPM = can('project.manage');
  const openIssues = issues.filter((i) => i.status === 'Open');
  const myTasks = tasks.filter((t) => t.assigneeId === user.id);

  const verify = (m, approve) => run(() => api.post(`/projects/${p.id}/milestones/${m.id}/verify`, { approve }), approve ? 'Milestone verified - client notified' : 'Milestone sent back').then(reload);
  const postNote = async () => {
    if (!note.trim()) return;
    await run(() => api.post(`/projects/${p.id}/notes`, { text: note }));
    setNote('');
    reload();
  };

  const tabs = [
    { key: 'overview', label: 'Overview', icon: LayoutGrid },
    { key: 'board', label: 'Task board', icon: KanbanSquare, count: tasks.filter((t) => t.status !== 'Done').length },
    { key: 'activity', label: 'Activity', icon: Activity },
    { key: 'changes', label: 'Change requests', icon: GitPullRequestArrow, count: changeRequests.filter((c) => ['Submitted', 'Awaiting Client Approval'].includes(c.status)).length },
    { key: 'meetings', label: 'Meetings', icon: CalendarClock, count: meetings.filter((m) => m.status === 'Requested').length },
    { key: 'issues', label: 'Issues', icon: Bug, count: openIssues.length },
  ];

  return (
    <>
      <div className="row between mb">
        <button className="btn btn-ghost btn-sm" onClick={() => nav('/app/projects')}><ArrowLeft size={14} /> Projects</button>
        <span className="live"><i /> Live workspace · auto-sync 5s</span>
      </div>

      <Card pad={false}>
        <div className="card-body" style={{ padding: 24 }}>
          <div className="row between wrap" style={{ gap: 20, alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 280 }}>
              <div className="row wrap" style={{ gap: 8 }}>
                <span className="mono muted">{p.id}</span>
                <Badge status={p.status} />
                {p.phase && <Badge status={p.phase} />}
                <Badge status={p.priority}>{p.priority} priority</Badge>
              </div>
              <h1 style={{ fontSize: 26, marginTop: 10 }}>{p.title}</h1>
              <div className="row wrap small text-2" style={{ gap: 18, marginTop: 8 }}>
                <span>Client <b>{client?.corporation}</b></span>
                <span>PM <b>{pm?.name || 'Unassigned'}</b></span>
                <span>Team <b>{team?.name || '—'}</b></span>
                {p.schedule && <span>{fmtDate(p.schedule.startDate)} → {fmtDate(p.schedule.endDate)}</span>}
              </div>
              <div className="row wrap" style={{ marginTop: 16 }}>
                {isPM && p.status === 'Submitted' && <Button icon={FileSignature} onClick={() => setModal('proposal')}>Create proposal</Button>}
                {isPM && proposal?.status === 'Pending' && <Button variant="outline" icon={BellRing} loading={busy} onClick={() => run(() => api.post(`/projects/${p.id}/proposal/remind`), 'Reminder sent to client').then(reload)}>Send reminder</Button>}
                {isPM && p.status === 'Confirmed' && <Button icon={Users} onClick={() => setModal('assign')}>Assign team & schedule</Button>}
                {can('task.manage') && p.status === 'In Development' && <Button icon={Plus} onClick={() => setModal('task')}>New task</Button>}
                {can('cr.create') && ['Confirmed', 'In Development'].includes(p.status) && <Button variant="outline" icon={GitPullRequestArrow} onClick={() => setModal('cr')}>Change request</Button>}
                {can('meeting.manage') && !['Cancelled', 'Closed'].includes(p.status) && <Button variant="outline" icon={CalendarClock} onClick={() => setModal('meeting')}>Schedule meeting</Button>}
                {finalReportId && <Button variant="ghost" icon={FileText} onClick={() => nav(`/app/reports/${finalReportId}`)}>Final report</Button>}
              </div>
            </div>
            <div className="row" style={{ gap: 24 }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontFamily: 'Sora', fontSize: 24, fontWeight: 700 }}>{p.tasksDone}/{p.taskCount}</div>
                <div className="muted small">tasks done</div>
                <div style={{ fontFamily: 'Sora', fontSize: 24, fontWeight: 700, marginTop: 8 }}>{p.milestonesAchieved}/{p.milestonesTotal}</div>
                <div className="muted small">milestones</div>
              </div>
              <Ring value={p.progress} size={116} />
            </div>
          </div>
          <div className="divider" style={{ margin: '20px 0 14px' }} />
          <LifecycleStepper status={p.status} />
        </div>
      </Card>

      <div className="stack mt" style={{ gap: 12 }}>
        {proposal?.status === 'Pending' && <Alert tone="amber" icon={BellRing} title={`Proposal ${proposal.id} awaiting client · ${countdown(proposal.expiresAt)}`}>{proposal.remindersSent?.length || 0} automatic reminder(s) sent · expires {fmtDateTime(proposal.expiresAt)}</Alert>}
        {proposal?.status === 'Revision Requested' && <Alert tone="amber" icon={FileSignature} title="Client requested a proposal revision">{proposal.clientComment}</Alert>}
        {proposal?.status === 'Approved' && p.status === 'Proposal Pending' && <Alert tone="violet" icon={Clock} title="Proposal approved - waiting for deposit verification by Finance" />}
        {isPM && p.milestones.filter((m) => m.status === 'Review').map((m) => (
          <Alert key={m.id} tone="amber" icon={Flag} title={`Milestone reached: ${m.name}`} action={<div className="row"><Button size="sm" variant="success" onClick={() => verify(m, true)}>Verify</Button><Button size="sm" variant="ghost" onClick={() => verify(m, false)}>Send back</Button></div>}>All tasks complete. Verify to mark it achieved and notify the client.</Alert>
        ))}
        {user.role === 'software_engineer' && myTasks.length > 0 && <Alert tone="cyan" icon={KanbanSquare} title={`You have ${myTasks.filter((t) => t.status !== 'Done').length} open task(s) on this project`} action={<Button size="sm" variant="outline" onClick={() => setTab('board')}>Open board</Button>} />}
      </div>

      <div className="mt mb"><Tabs id="ws" tabs={tabs} value={tab} onChange={setTab} /></div>

      {tab === 'overview' && (
        <div className="grid g-main">
          <div className="stack">
            <Card title="Milestones" icon={Trophy} subtitle="Tasks roll up into milestones; PM verification notifies the client">
              <Milestones milestones={p.milestones} onVerify={isPM ? verify : null} />
            </Card>
            <Card title="Latest activity" icon={Activity} actions={<Button size="sm" variant="ghost" onClick={() => setTab('activity')}>View all</Button>}>
              <Feed items={feed.slice(0, 6)} />
            </Card>
          </div>
          <div className="stack">
            {(can('project.view_all')) && financials.total > 0 && <FinancialSummary fin={financials} />}
            {team && (
              <Card title={team.name} subtitle={team.category} icon={Users}>
                {team.members.map((m) => (
                  <div key={m.id} className="list-item">
                    <Avatar name={m.name} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>{m.name} {m.id === team.leadId && <span className="chip" style={{ marginLeft: 6 }}>Lead</span>}</div>
                      <div className="small muted">{tasks.filter((t) => t.assigneeId === m.id && t.status !== 'Done').length} open tasks here</div>
                    </div>
                  </div>
                ))}
              </Card>
            )}
            <ContactCard title="Client contact" person={client} />
            <Card title="Project brief" icon={FileText}>
              <p className="text-2" style={{ marginTop: 0, lineHeight: 1.6 }}>{p.description}</p>
              <Kv items={[['Category', p.category], ['Budget range', p.budgetRange], ['Desired deadline', fmtDate(p.desiredDeadline)], ['Requirements', p.requirements]]} />
            </Card>
          </div>
        </div>
      )}

      {tab === 'board' && (tasks.length ? <Board tasks={tasks} milestones={p.milestones} onOpen={setTaskOpen} me={user.id} /> : <Card><Empty icon={KanbanSquare} title="No tasks yet" text={p.status === 'In Development' ? 'Create tasks and assign them to engineers.' : 'Tasks are created once development starts.'} /></Card>)}

      {tab === 'activity' && (
        <div className="grid g-main">
          <Card title="Project activity" subtitle="Lifecycle events, task updates, issues & team messages" icon={Activity}><Feed items={feed} /></Card>
          {can('workspace.access') && (
            <Card title="Post to the team" icon={MessageSquare}>
              <textarea className="textarea" placeholder="Share an update with everyone on this project…" value={note} onChange={(e) => setNote(e.target.value)} />
              <div className="row" style={{ justifyContent: 'flex-end', marginTop: 10 }}><Button icon={Send} loading={busy} onClick={postNote}>Post</Button></div>
            </Card>
          )}
        </div>
      )}

      {tab === 'changes' && (
        <Card title="Change requests" icon={GitPullRequestArrow} subtitle="Paid changes require client approval before development begins">
          <ChangeRequestList items={changeRequests} onEvaluate={can('cr.evaluate') ? setEvalCr : null} onImplemented={can('cr.evaluate') ? (c) => run(() => api.post(`/change-requests/${c.id}/implemented`), 'Marked implemented').then(reload) : null} />
        </Card>
      )}

      {tab === 'meetings' && (
        <Card title="Meeting records" icon={CalendarClock}>
          <MeetingList items={meetings} onSchedule={can('meeting.manage') ? setSchedM : null} onMinutes={can('meeting.manage') ? setMinM : null} onDecline={can('meeting.manage') ? (m) => run(() => api.post(`/meetings/${m.id}/decline`, { reason: 'Please propose another time.' }), 'Meeting declined').then(reload) : null} />
        </Card>
      )}

      {tab === 'issues' && (
        <Card title="Issue reports" icon={Bug} pad={false}>
          {issues.length === 0 ? <Empty icon={Bug} title="No issues reported" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Issue</th><th>Task</th><th>Severity</th><th>Reporter</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {issues.map((i) => (
                    <tr key={i.id}>
                      <td><div style={{ fontWeight: 600 }}>{i.title}</div><div className="small muted">{i.description}</div>{i.resolution && <div className="small" style={{ color: 'var(--success)' }}>Resolved: {i.resolution}</div>}</td>
                      <td className="mono small">{i.taskId}</td>
                      <td><Badge status={i.severity} /></td>
                      <td className="small">{i.reporterName}<div className="muted">{timeAgo(i.createdAt)}</div></td>
                      <td><Badge status={i.status} /></td>
                      <td>{i.status === 'Open' && <Button size="sm" variant="success" onClick={() => run(() => api.patch(`/issues/${i.id}`, { status: 'Resolved', resolution: 'Fixed' }), 'Issue resolved').then(reload)}>Resolve</Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <TaskDetailModal task={taskOpen && { ...taskOpen, projectTitle: p.title }} milestoneName={p.milestones.find((m) => m.id === taskOpen?.milestoneId)?.name} onClose={() => setTaskOpen(null)} onDone={reload} />
      <ProposalModal project={p} open={modal === 'proposal'} onClose={() => setModal(null)} onDone={reload} />
      <AssignModal project={p} teams={teams.data} open={modal === 'assign'} onClose={() => setModal(null)} onDone={reload} />
      <NewTaskModal detail={data} engineers={engineers.data} open={modal === 'task'} onClose={() => setModal(null)} onDone={reload} />
      <NewChangeRequestModal open={modal === 'cr'} onClose={() => setModal(null)} defaultProjectId={p.id} onDone={reload} />
      <RequestMeetingModal asManager open={modal === 'meeting'} onClose={() => setModal(null)} defaultProjectId={p.id} onDone={reload} />
      <EvaluateCRModal cr={evalCr} onClose={() => setEvalCr(null)} onDone={reload} />
      <ScheduleMeetingModal meeting={schedM} onClose={() => setSchedM(null)} onDone={reload} />
      <MinutesModal meeting={minM} onClose={() => setMinM(null)} onDone={reload} />
    </>
  );
}

const FEED_ICON = { lifecycle: Flag, task: KanbanSquare, issue: Bug, note: MessageSquare };
function Feed({ items }) {
  if (!items.length) return <Empty icon={Activity} title="No activity yet" />;
  return (
    <div className="timeline">
      {items.map((f, i) => {
        const tone = f.kind === 'issue' ? 'red' : f.kind === 'note' ? 'violet' : f.kind === 'task' ? 'cyan' : { success: 'green', warning: 'amber', danger: 'red' }[f.tone] || 'blue';
        const Icon = FEED_ICON[f.kind] || Flag;
        return (
          <div key={i} className="tl-item" style={{ '--tone': toneVar(tone) }}>
            <span className="dot" />
            <div className="tt">
              <Icon size={13} style={{ verticalAlign: -2, color: toneVar(tone), marginRight: 6 }} />
              {f.kind === 'note' ? <><b>{f.by}</b>: {f.text}</> : f.text}
            </div>
            <div className="tm">{f.by}{f.role ? ` · ${ROLE_LABELS[f.role]}` : ''} · {timeAgo(f.at)}</div>
          </div>
        );
      })}
    </div>
  );
}
