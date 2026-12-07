import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from 'recharts';
import {
  LayoutDashboard, FolderKanban, FileSignature, GitPullRequestArrow, Flag, CalendarClock, Users, MessageSquareHeart, ArrowRight, Plus,
  CheckCircle2, Bug, Pencil, Trash2, Star,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi, useAction } from '../../lib/hooks.js';
import { useAuth, useToast } from '../../context/AppContext.jsx';
import { money, fmtDate, countdown, timeAgo } from '../../lib/format.js';
import { PageHeader, Card, Stat, Badge, Button, Loader, Empty, Tabs, Avatar, Modal, Field, Stars, Progress, toneVar } from '../../components/ui.jsx';
import { ChangeRequestList, MeetingList, NewChangeRequestModal, RequestMeetingModal } from '../../components/ProjectParts.jsx';
import { EvaluateCRModal, ScheduleMeetingModal, MinutesModal } from '../../components/WorkModals.jsx';
import { C, STATUS_COLORS, axis, grid, tooltip } from '../../components/charts.js';

export function PMDashboard() {
  const nav = useNavigate();
  const { user } = useAuth();
  const projects = useApi('/projects', { poll: 15000 });
  const crs = useApi('/change-requests', { poll: 15000 });
  const meetings = useApi('/meetings', { poll: 15000 });
  const teams = useApi('/teams');
  if (projects.loading || crs.loading || meetings.loading || teams.loading) return <Loader />;
  const P = projects.data || [];
  const mine = P.filter((p) => p.pmId === user.id);
  const awaitingProposal = P.filter((p) => p.status === 'Submitted');
  const pendingCR = (crs.data || []).filter((c) => c.status === 'Submitted');
  const msReview = P.flatMap((p) => (p.milestones || []).filter((m) => m.status === 'Review').map((m) => ({ ...m, project: p })));
  const meetReq = (meetings.data || []).filter((m) => m.status === 'Requested');
  const upcoming = (meetings.data || []).filter((m) => m.status === 'Scheduled').sort((a, b) => a.date.localeCompare(b.date));
  const confirmed = P.filter((p) => p.status === 'Confirmed');
  const pendingProps = P.filter((p) => p.proposal?.status === 'Pending');

  const actions = [
    ...awaitingProposal.map((p) => ({ tone: 'blue', icon: FileSignature, t: `Prepare proposal: ${p.title}`, d: `${p.clientCorporation} · ${p.budgetRange}`, to: `/app/projects/${p.id}` })),
    ...confirmed.map((p) => ({ tone: 'violet', icon: Users, t: `Assign team & schedule: ${p.title}`, d: 'Deposit verified - ready to start', to: `/app/projects/${p.id}` })),
    ...msReview.map((m) => ({ tone: 'amber', icon: Flag, t: `Verify milestone: ${m.name}`, d: m.project.title, to: `/app/projects/${m.project.id}` })),
    ...pendingCR.map((c) => ({ tone: 'violet', icon: GitPullRequestArrow, t: `Evaluate ${c.id}: ${c.title}`, d: `${c.projectTitle} · ${c.urgency} urgency`, to: '/app/change-requests' })),
    ...meetReq.map((m) => ({ tone: 'cyan', icon: CalendarClock, t: `Meeting request: ${m.title}`, d: `${m.requestedBy} · preferred ${fmtDate(m.preferredDate)}`, to: '/app/meetings' })),
  ];
  const stageData = ['Submitted', 'Proposal Pending', 'Confirmed', 'In Development', 'Completed'].map((s) => ({ stage: s.replace('Proposal ', 'Prop. '), full: s, count: P.filter((p) => p.status === s).length }));
  const workload = (teams.data || []).flatMap((t) => t.members).reduce((acc, m) => (acc.find((x) => x.id === m.id) ? acc : [...acc, m]), []).map((m) => ({ name: m.name.split(' ')[0], open: m.openTasks }));

  return (
    <>
      <PageHeader eyebrow="Project manager dashboard" icon={LayoutDashboard} title={`Welcome, ${user.name.split(' ')[0]}`} subtitle="Your proposals, teams, schedules, change requests and meetings in one place." actions={<Button icon={FolderKanban} onClick={() => nav('/app/projects')}>Open pipeline</Button>} />
      <div className="grid g-4">
        <Stat label="My active projects" value={mine.filter((p) => ['Confirmed', 'In Development'].includes(p.status)).length} icon={FolderKanban} tone="cyan" hint={`${mine.length} assigned in total`} />
        <Stat label="Requests awaiting proposal" value={awaitingProposal.length} icon={FileSignature} tone="blue" hint={`${pendingProps.length} proposal(s) awaiting client`} delay={0.05} />
        <Stat label="CRs to evaluate" value={pendingCR.length} icon={GitPullRequestArrow} tone="violet" delay={0.1} />
        <Stat label="Milestones to verify" value={msReview.length} icon={Flag} tone="amber" delay={0.15} />
      </div>

      <div className="grid g-main mt">
        <Card title="Action center" subtitle="Everything that needs your decision" icon={CheckCircle2}>
          {actions.length === 0 ? <Empty icon={CheckCircle2} title="Nothing pending" /> : (
            <div className="stack" style={{ gap: 10 }}>
              {actions.map((a, i) => (
                <motion.div key={i} className="action-item" style={{ '--tone': toneVar(a.tone) }} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} onClick={() => nav(a.to)}>
                  <span className="tinted" style={{ '--tone': toneVar(a.tone), width: 34, height: 34, borderRadius: 10, display: 'grid', placeItems: 'center' }}><a.icon size={16} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{a.t}</div>
                    <div className="small text-2">{a.d}</div>
                  </div>
                  <ArrowRight size={16} className="muted" />
                </motion.div>
              ))}
            </div>
          )}
        </Card>
        <div className="stack">
          <Card title="Pipeline" icon={FolderKanban} delay={0.05}>
            <div style={{ height: 210 }}>
              <ResponsiveContainer>
                <BarChart data={stageData} layout="vertical" margin={{ left: 10, right: 10 }}>
                  <CartesianGrid {...grid} horizontal={false} vertical />
                  <XAxis type="number" allowDecimals={false} {...axis} />
                  <YAxis type="category" dataKey="stage" width={92} {...axis} />
                  <Tooltip {...tooltip} />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={16}>
                    {stageData.map((d) => <Cell key={d.full} fill={STATUS_COLORS[d.full]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card title="Proposals awaiting client" icon={FileSignature} delay={0.1}>
            {pendingProps.length === 0 ? <div className="muted small">None pending.</div> : pendingProps.map((p) => (
              <div key={p.id} className="list-item" style={{ cursor: 'pointer' }} onClick={() => nav(`/app/projects/${p.id}`)}>
                <div style={{ flex: 1 }}><div style={{ fontWeight: 600 }}>{p.title}</div><div className="small muted">{money(p.proposal.cost)} · {p.proposal.remindersSent.length} reminder(s)</div></div>
                <Badge tone="amber">{countdown(p.proposal.expiresAt)}</Badge>
              </div>
            ))}
          </Card>
        </div>
      </div>

      <div className="grid g-2 mt">
        <Card title="Upcoming meetings" icon={CalendarClock} actions={<Button size="sm" variant="ghost" onClick={() => nav('/app/meetings')}>All meetings</Button>}>
          {upcoming.length === 0 ? <div className="muted small">No upcoming meetings.</div> : upcoming.slice(0, 4).map((m) => (
            <div key={m.id} className="list-item">
              <Avatar name={m.clientName || 'Client'} />
              <div style={{ flex: 1 }}><div style={{ fontWeight: 600 }}>{m.title}</div><div className="small muted">{m.projectTitle}</div></div>
              <div className="small" style={{ textAlign: 'right' }}>{fmtDate(m.date)}<div className="muted">{m.startTime} · {m.mode}</div></div>
            </div>
          ))}
        </Card>
        <Card title="Engineer workload" subtitle="Open tasks per engineer" icon={Users}>
          <div style={{ height: 200 }}>
            <ResponsiveContainer>
              <BarChart data={workload}>
                <CartesianGrid {...grid} />
                <XAxis dataKey="name" {...axis} />
                <YAxis allowDecimals={false} {...axis} width={30} />
                <Tooltip {...tooltip} />
                <Bar dataKey="open" name="Open tasks" fill={C.indigo} radius={[6, 6, 0, 0]} barSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Change requests (PM evaluates, SE creates)
export function ChangeRequestsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const { data, loading, reload } = useApi('/change-requests', { poll: 15000 });
  const projects = useApi('/projects');
  const [run] = useAction(toast);
  const [tab, setTab] = useState('open');
  const [evalCr, setEvalCr] = useState(null);
  const [open, setOpen] = useState(false);
  if (loading || projects.loading) return <Loader />;
  const all = data || [];
  const groups = {
    open: all.filter((c) => c.status === 'Submitted'),
    client: all.filter((c) => c.status === 'Awaiting Client Approval'),
    approved: all.filter((c) => c.status === 'Approved'),
    closed: all.filter((c) => ['Rejected', 'Declined', 'Implemented'].includes(c.status)),
  };
  return (
    <>
      <PageHeader eyebrow="Change control" icon={GitPullRequestArrow} title="Change requests" subtitle="Paid changes are traced and require client approval before any development begins." actions={can('cr.create') && <Button icon={Plus} onClick={() => setOpen(true)}>New change request</Button>} />
      <div className="mb">
        <Tabs id="cr" value={tab} onChange={setTab} tabs={[
          { key: 'open', label: 'Awaiting evaluation', count: groups.open.length },
          { key: 'client', label: 'Awaiting client', count: groups.client.length },
          { key: 'approved', label: 'Approved', count: groups.approved.length },
          { key: 'closed', label: 'Closed' },
        ]} />
      </div>
      <Card>
        <ChangeRequestList
          items={groups[tab].map((c) => ({ ...c, title: `${c.title}`, category: `${c.projectTitle} · ${c.category}` }))}
          onEvaluate={can('cr.evaluate') ? setEvalCr : null}
          onImplemented={can('cr.evaluate') ? (c) => run(() => api.post(`/change-requests/${c.id}/implemented`), 'Marked implemented').then(reload) : null}
        />
      </Card>
      <EvaluateCRModal cr={evalCr} onClose={() => setEvalCr(null)} onDone={reload} />
      <NewChangeRequestModal open={open} onClose={() => setOpen(false)} projects={(projects.data || []).filter((p) => ['Confirmed', 'In Development'].includes(p.status))} onDone={reload} />
    </>
  );
}

// ---------------------------------------------------------------- Meetings
export function MeetingsPage() {
  const toast = useToast();
  const { data, loading, reload } = useApi('/meetings', { poll: 15000 });
  const projects = useApi('/projects');
  const [run] = useAction(toast);
  const [tab, setTab] = useState('Requested');
  const [sched, setSched] = useState(null);
  const [mins, setMins] = useState(null);
  const [open, setOpen] = useState(false);
  if (loading || projects.loading) return <Loader />;
  const all = data || [];
  const by = (s) => all.filter((m) => (s === 'Other' ? ['Declined', 'Cancelled'].includes(m.status) : m.status === s));
  return (
    <>
      <PageHeader eyebrow="Communication" icon={CalendarClock} title="Meeting records" subtitle="Integrated storage for every client meeting: requests, schedules, minutes and action items." actions={<Button icon={Plus} onClick={() => setOpen(true)}>Schedule meeting</Button>} />
      <div className="mb">
        <Tabs id="mt" value={tab} onChange={setTab} tabs={[
          { key: 'Requested', label: 'Requests', count: by('Requested').length },
          { key: 'Scheduled', label: 'Upcoming', count: by('Scheduled').length },
          { key: 'Completed', label: 'Completed' },
          { key: 'Other', label: 'Declined' },
        ]} />
      </div>
      <Card>
        <MeetingList items={by(tab)} onSchedule={setSched} onMinutes={setMins} onDecline={(m) => run(() => api.post(`/meetings/${m.id}/decline`, { reason: 'Please propose another time.' }), 'Meeting declined').then(reload)} />
      </Card>
      <ScheduleMeetingModal meeting={sched} onClose={() => setSched(null)} onDone={reload} />
      <MinutesModal meeting={mins} onClose={() => setMins(null)} onDone={reload} />
      <RequestMeetingModal asManager open={open} onClose={() => setOpen(false)} projects={(projects.data || []).filter((p) => !['Cancelled', 'Closed'].includes(p.status))} onDone={reload} />
    </>
  );
}

// ---------------------------------------------------------------- Teams
export function TeamsPage() {
  const toast = useToast();
  const { data, loading, reload } = useApi('/teams');
  const engineers = useApi('/engineers');
  const [run, busy] = useAction(toast);
  const [edit, setEdit] = useState(null);
  if (loading || engineers.loading) return <Loader />;
  const save = async () => {
    const body = { name: edit.name, category: edit.category, memberIds: edit.memberIds, leadId: edit.leadId };
    const ok = await run(() => (edit.id ? api.put(`/teams/${edit.id}`, body) : api.post('/teams', body)), edit.id ? 'Team updated' : 'Team created');
    if (ok) { setEdit(null); reload(); }
  };
  return (
    <>
      <PageHeader eyebrow="People" icon={Users} title="Teams" subtitle="Build delivery teams and assign them to confirmed projects." actions={<Button icon={Plus} onClick={() => setEdit({ name: '', category: '', memberIds: [], leadId: '' })}>New team</Button>} />
      <div className="grid g-3">
        {(data || []).map((t, i) => (
          <Card key={t.id} delay={i * 0.05} title={t.name} subtitle={`${t.category} · ${t.id}`} icon={Users} actions={<>
            <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => setEdit({ ...t })}><Pencil size={14} /></button>
            <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => run(() => api.del(`/teams/${t.id}`), 'Team deleted').then(reload)}><Trash2 size={14} /></button>
          </>}>
            {t.members.map((m) => (
              <div key={m.id} className="list-item">
                <Avatar name={m.name} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{m.name} {m.id === t.leadId && <span className="chip">Lead</span>}</div>
                  <div className="small muted">{m.email}</div>
                </div>
                <Badge tone={m.openTasks > 3 ? 'amber' : 'cyan'}>{m.openTasks} open</Badge>
              </div>
            ))}
            <div className="small muted" style={{ marginTop: 10 }}>Active projects: {t.projects.length ? t.projects.map((p) => p.title).join(', ') : 'none'}</div>
          </Card>
        ))}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit team' : 'Create team'} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} onClick={save}>Save team</Button></>}>
        {edit && (
          <div className="form-grid">
            <Field label="Team name"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Category"><input className="input" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })} placeholder="Web Development" /></Field>
            <div className="field full">
              <label>Members</label>
              <div className="grid g-2" style={{ gap: 8 }}>
                {(engineers.data || []).map((e) => (
                  <label key={e.id} className="demo-btn">
                    <input type="checkbox" checked={edit.memberIds.includes(e.id)} onChange={(ev) => setEdit({ ...edit, memberIds: ev.target.checked ? [...edit.memberIds, e.id] : edit.memberIds.filter((x) => x !== e.id) })} />
                    <Avatar name={e.name} size={24} /> <span className="r">{e.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <Field label="Team lead" className="full">
              <select className="select" value={edit.leadId} onChange={(e) => setEdit({ ...edit, leadId: e.target.value })}>
                <option value="">First member</option>
                {(engineers.data || []).filter((e) => edit.memberIds.includes(e.id)).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
}

// ---------------------------------------------------------------- Feedback
export function FeedbackPage() {
  const { data, loading } = useApi('/feedback');
  if (loading) return <Loader />;
  const list = data || [];
  const avg = (k) => (list.length ? (list.reduce((s, f) => s + Number(f[k] || 0), 0) / list.length).toFixed(1) : '—');
  return (
    <>
      <PageHeader eyebrow="Voice of the customer" icon={MessageSquareHeart} title="Customer feedback" subtitle="Submitted by clients at project completion." />
      <div className="grid g-4 mb">
        <Stat label="Overall satisfaction" value={`${avg('rating')} / 5`} icon={Star} tone="amber" hint={`${list.length} response(s)`} />
        <Stat label="Communication" value={`${avg('communication')} / 5`} icon={MessageSquareHeart} tone="cyan" delay={0.05} />
        <Stat label="Quality" value={`${avg('quality')} / 5`} icon={CheckCircle2} tone="green" delay={0.1} />
        <Stat label="Timeliness" value={`${avg('timeliness')} / 5`} icon={CalendarClock} tone="violet" delay={0.15} />
      </div>
      {list.length === 0 ? <Card><Empty icon={MessageSquareHeart} title="No feedback yet" /></Card> : (
        <div className="grid g-2">
          {list.map((f, i) => (
            <Card key={f.id} delay={i * 0.05}>
              <div className="row between">
                <div className="row"><Avatar name={f.clientName} /><div><div style={{ fontWeight: 600 }}>{f.clientName}</div><div className="small muted">{f.projectTitle}</div></div></div>
                <Stars value={f.rating} size={17} />
              </div>
              <p className="text-2" style={{ lineHeight: 1.6 }}>“{f.comment}”</p>
              <div className="row wrap small muted" style={{ gap: 14 }}>
                <span>Communication {f.communication}/5</span><span>Quality {f.quality}/5</span><span>Timeliness {f.timeliness}/5</span><span>{timeAgo(f.createdAt)}</span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
