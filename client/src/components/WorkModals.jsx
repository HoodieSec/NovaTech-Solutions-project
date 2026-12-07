// Modals used by the internal (company) pages.
import { useEffect, useState } from 'react';
import { AlertOctagon, Bug, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { money, fmtDate, timeAgo } from '../lib/format.js';
import { useAuth, useToast } from '../context/AppContext.jsx';
import { Modal, Button, Field, Badge, Progress, Avatar } from './ui.jsx';

function useSubmit(onDone, onClose) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const submit = async (fn, msg) => {
    setBusy(true);
    try {
      await fn();
      toast.success(msg);
      onDone?.();
      onClose?.();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return [submit, busy];
}

export function EvaluateCRModal({ cr, onClose, onDone }) {
  const [f, setF] = useState({ decision: 'approve', additionalCost: '', extraDays: '', note: '' });
  const [submit, busy] = useSubmit(onDone, onClose);
  useEffect(() => setF({ decision: 'approve', additionalCost: '', extraDays: '', note: '' }), [cr]);
  if (!cr) return null;
  const opts = [
    { v: 'approve', l: 'Approve (no charge)', d: 'Within scope; development can begin immediately.' },
    { v: 'quote', l: 'Requires payment', d: 'Send a quote; client must approve before development.' },
    { v: 'reject', l: 'Reject', d: 'Not feasible or out of scope.' },
  ];
  return (
    <Modal open={!!cr} onClose={onClose} title={`Evaluate ${cr.id}`} subtitle={cr.title} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={() => submit(() => api.post(`/change-requests/${cr.id}/evaluate`, f), 'Change request evaluated')}>Submit evaluation</Button></>}>
      <div className="small text-2" style={{ marginBottom: 14, lineHeight: 1.6 }}>{cr.description}</div>
      <div className="stack" style={{ gap: 8, marginBottom: 14 }}>
        {opts.map((o) => (
          <label key={o.v} className="demo-btn" style={f.decision === o.v ? { borderColor: 'var(--accent)', boxShadow: 'var(--glow)' } : undefined}>
            <input type="radio" checked={f.decision === o.v} onChange={() => setF({ ...f, decision: o.v })} />
            <div><div className="r">{o.l}</div><div className="e">{o.d}</div></div>
          </label>
        ))}
      </div>
      <div className="form-grid">
        {f.decision === 'quote' && <Field label="Additional cost"><input type="number" className="input" value={f.additionalCost} onChange={(e) => setF({ ...f, additionalCost: e.target.value })} /></Field>}
        {f.decision !== 'reject' && <Field label="Extra days"><input type="number" className="input" value={f.extraDays} onChange={(e) => setF({ ...f, extraDays: e.target.value })} /></Field>}
        <Field label="Evaluation note" className="full"><textarea className="textarea" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

export function ScheduleMeetingModal({ meeting, onClose, onDone }) {
  const [f, setF] = useState({});
  const [submit, busy] = useSubmit(onDone, onClose);
  useEffect(() => {
    if (meeting) setF({ date: meeting.preferredDate || '', startTime: meeting.preferredTime || '10:00', endTime: '11:00', mode: meeting.mode, venue: '' });
  }, [meeting]);
  if (!meeting) return null;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open={!!meeting} onClose={onClose} title={`Schedule: ${meeting.title}`} subtitle={`Requested by ${meeting.requestedBy}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={() => submit(() => api.post(`/meetings/${meeting.id}/schedule`, f), 'Meeting scheduled - client notified')}>Confirm</Button></>}>
      <div className="form-grid">
        <Field label="Date"><input type="date" className="input" value={f.date || ''} onChange={set('date')} /></Field>
        <Field label="Mode"><select className="select" value={f.mode} onChange={set('mode')}><option>Online</option><option>On-site</option></select></Field>
        <Field label="Start"><input type="time" className="input" value={f.startTime || ''} onChange={set('startTime')} /></Field>
        <Field label="End"><input type="time" className="input" value={f.endTime || ''} onChange={set('endTime')} /></Field>
        <Field label="Venue / link" className="full"><input className="input" value={f.venue || ''} onChange={set('venue')} placeholder="NovaTech HQ, Meeting Room 1 / Teams link" /></Field>
      </div>
    </Modal>
  );
}

export function MinutesModal({ meeting, onClose, onDone }) {
  const [f, setF] = useState({ minutes: '', attendees: '', actionItems: '' });
  const [submit, busy] = useSubmit(onDone, onClose);
  useEffect(() => setF({ minutes: '', attendees: '', actionItems: '' }), [meeting]);
  if (!meeting) return null;
  return (
    <Modal open={!!meeting} onClose={onClose} title={`Minutes: ${meeting.title}`} subtitle="Saved to the integrated meeting records database" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={() => submit(() => api.post(`/meetings/${meeting.id}/minutes`, f), 'Minutes recorded')}>Save minutes</Button></>}>
      <div className="stack" style={{ gap: 12 }}>
        <Field label="Minutes"><textarea className="textarea" style={{ minHeight: 120 }} value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} /></Field>
        <Field label="Attendees"><input className="input" value={f.attendees} onChange={(e) => setF({ ...f, attendees: e.target.value })} /></Field>
        <Field label="Action items" hint="One per line"><textarea className="textarea" value={f.actionItems} onChange={(e) => setF({ ...f, actionItems: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

export function IssueModal({ task, onClose, onDone }) {
  const [f, setF] = useState({ title: '', severity: 'Medium', description: '' });
  const [submit, busy] = useSubmit(onDone, onClose);
  if (!task) return null;
  return (
    <Modal open={!!task} onClose={onClose} title="Report an issue" subtitle={`Extends "Update Task Progress" · ${task.title}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="danger" icon={Bug} loading={busy} onClick={() => submit(() => api.post(`/tasks/${task.id}/issues`, f), 'Issue reported to the project manager')}>Report issue</Button></>}>
      <div className="form-grid">
        <Field label="Issue title" className="full"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Severity"><select className="select" value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })}>{['Low', 'Medium', 'High', 'Critical'].map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Description" className="full"><textarea className="textarea" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

export function TaskDetailModal({ task, onClose, onDone, milestoneName }) {
  const { user, can } = useAuth();
  const [f, setF] = useState({ progress: 0, status: 'To Do', note: '' });
  const [issueFor, setIssueFor] = useState(null);
  const [submit, busy] = useSubmit(onDone, onClose);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (task) setF({ progress: task.progress, status: task.status, note: '' }); }, [task?.id]);
  if (!task) return null;
  const canUpdate = can('task.manage') || (can('task.update') && task.assigneeId === user.id);
  const statuses = can('task.manage') ? ['To Do', 'In Progress', 'In Review', 'Done'] : ['To Do', 'In Progress', 'In Review'];
  return (
    <>
      <Modal
        open={!!task && !issueFor}
        onClose={onClose}
        width={640}
        title={task.title}
        subtitle={`${task.id} · ${task.projectTitle || ''}${milestoneName ? ` · ${milestoneName}` : ''}`}
        footer={canUpdate && (
          <>
            {can('issue.report') && <Button variant="danger" icon={AlertOctagon} onClick={() => setIssueFor(task)} style={{ marginRight: 'auto' }}>Report issue</Button>}
            <Button variant="ghost" onClick={onClose}>Close</Button>
            <Button loading={busy} onClick={() => submit(() => api.patch(`/tasks/${task.id}/progress`, f), 'Task progress updated')}>Save update</Button>
          </>
        )}
      >
        <div className="row wrap" style={{ gap: 8, marginBottom: 12 }}>
          <Badge status={task.status} />
          <Badge status={task.priority}>{task.priority} priority</Badge>
          {task.deadline && <span className="chip">Due {fmtDate(task.deadline)}</span>}
          {task.crId && <span className="chip">Change request {task.crId}</span>}
          <span className="chip"><Avatar name={task.assigneeName || user.name} size={16} /> {task.assigneeName || user.name}</span>
        </div>
        {task.description && <p className="text-2" style={{ marginTop: 0 }}>{task.description}</p>}
        <div className="row" style={{ gap: 12 }}><div style={{ flex: 1 }}><Progress value={task.progress} /></div><b>{task.progress}%</b></div>

        {canUpdate && (
          <div className="card" style={{ padding: 16, marginTop: 16, boxShadow: 'none' }}>
            <div style={{ fontWeight: 600, marginBottom: 10 }}>Update task progress</div>
            <div className="form-grid">
              <Field label={`Progress: ${f.progress}%`} className="full"><input type="range" min={0} max={100} step={5} value={f.progress} onChange={(e) => setF({ ...f, progress: Number(e.target.value) })} /></Field>
              <Field label="Status"><select className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{statuses.map((s) => <option key={s}>{s}</option>)}</select></Field>
              <Field label="Update note" className="full"><textarea className="textarea" style={{ minHeight: 70 }} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="What changed? Visible to the whole team in the shared workspace." /></Field>
            </div>
            {!can('task.manage') && <div className="muted small" style={{ marginTop: 8 }}>Setting 100% moves the task to In Review; the PM marks it Done.</div>}
          </div>
        )}

        <div style={{ fontWeight: 600, margin: '18px 0 8px' }}>Update history</div>
        {(task.updates || []).length === 0 ? <div className="muted small">No updates yet.</div> : (
          <div className="timeline">
            {[...task.updates].reverse().map((u) => (
              <div key={u.id} className="tl-item">
                <span className="dot" />
                <div className="tt">{u.note || 'Progress updated'} <span className="muted">· {u.progress}% · {u.status}</span></div>
                <div className="tm">{u.byName} · {timeAgo(u.at)}</div>
              </div>
            ))}
          </div>
        )}
      </Modal>
      <IssueModal task={issueFor} onClose={() => setIssueFor(null)} onDone={onDone} />
    </>
  );
}

export function ProposalModal({ project, open, onClose, onDone, defaultDeposit = 30 }) {
  const [f, setF] = useState({ scope: '', deliverables: '', cost: '', depositPercent: defaultDeposit, timelineWeeks: 8 });
  const [submit, busy] = useSubmit(onDone, onClose);
  if (!project) return null;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open={open} onClose={onClose} width={640} title="Create project proposal" subtitle={`${project.id} · ${project.title} · client budget ${project.budgetRange || 'n/a'}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={() => submit(() => api.post(`/projects/${project.id}/proposal`, f), 'Proposal sent to client')}>Send proposal</Button></>}>
      <div className="form-grid">
        <Field label="Scope of work" className="full"><textarea className="textarea" value={f.scope} onChange={set('scope')} /></Field>
        <Field label="Deliverables" hint="One per line" className="full"><textarea className="textarea" value={f.deliverables} onChange={set('deliverables')} /></Field>
        <Field label="Total cost"><input type="number" className="input" value={f.cost} onChange={set('cost')} /></Field>
        <Field label="Initial deposit %"><input type="number" className="input" value={f.depositPercent} onChange={set('depositPercent')} /></Field>
        <Field label="Timeline (weeks)"><input type="number" className="input" value={f.timelineWeeks} onChange={set('timelineWeeks')} /></Field>
        <Field label="Deposit amount"><div className="input" style={{ display: 'flex', alignItems: 'center' }}>{money((Number(f.cost) || 0) * (Number(f.depositPercent) || 0) / 100)}</div></Field>
      </div>
      <div className="muted small" style={{ marginTop: 12 }}>The client receives automatic reminders and the proposal is cancelled if not answered within the response window set by the administrator.</div>
    </Modal>
  );
}

export function AssignModal({ project, open, onClose, onDone, teams }) {
  const [f, setF] = useState({ teamId: '', startDate: new Date().toISOString().slice(0, 10), endDate: '', milestones: [{ name: '', dueDate: '' }, { name: '', dueDate: '' }] });
  const [submit, busy] = useSubmit(onDone, onClose);
  if (!project) return null;
  const setM = (i, k, v) => setF({ ...f, milestones: f.milestones.map((m, j) => (j === i ? { ...m, [k]: v } : m)) });
  return (
    <Modal open={open} onClose={onClose} width={680} title="Assign team & create schedule" subtitle={`${project.id} · ${project.title}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={() => submit(() => api.post(`/projects/${project.id}/assign`, f), 'Team assigned - development started')}>Start development</Button></>}>
      <div className="form-grid">
        <Field label="Team" className="full">
          <select className="select" value={f.teamId} onChange={(e) => setF({ ...f, teamId: e.target.value })}>
            <option value="">Select team…</option>
            {(teams || []).map((t) => <option key={t.id} value={t.id}>{t.name} · {t.category} · {t.members.map((m) => m.name.split(' ')[0]).join(', ')}</option>)}
          </select>
        </Field>
        <Field label="Start date"><input type="date" className="input" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></Field>
        <Field label="End date"><input type="date" className="input" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></Field>
      </div>
      <div className="row between" style={{ margin: '18px 0 8px' }}>
        <b>Milestones</b>
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => setF({ ...f, milestones: [...f.milestones, { name: '', dueDate: '' }] })}>Add</Button>
      </div>
      <div className="stack" style={{ gap: 8 }}>
        {f.milestones.map((m, i) => (
          <div key={i} className="row">
            <span className="mono muted small" style={{ width: 40 }}>MS-{i + 1}</span>
            <input className="input" placeholder="Milestone name" value={m.name} onChange={(e) => setM(i, 'name', e.target.value)} />
            <input type="date" className="input" style={{ width: 170 }} value={m.dueDate} onChange={(e) => setM(i, 'dueDate', e.target.value)} />
            <button className="icon-btn" onClick={() => setF({ ...f, milestones: f.milestones.filter((_, j) => j !== i) })}><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function NewTaskModal({ open, onClose, onDone, detail, engineers }) {
  const [f, setF] = useState({ title: '', description: '', assigneeId: '', milestoneId: '', priority: 'Medium', deadline: '', crId: '' });
  const [submit, busy] = useSubmit(onDone, onClose);
  if (!detail) return null;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const team = detail.team?.members || [];
  const others = (engineers || []).filter((e) => !team.find((m) => m.id === e.id));
  const crs = detail.changeRequests.filter((c) => c.status === 'Approved');
  return (
    <Modal open={open} onClose={onClose} width={620} title="Create & assign task" subtitle={detail.project.title} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={() => submit(() => api.post('/tasks', { ...f, projectId: detail.project.id }), 'Task created & assigned')}>Create task</Button></>}>
      <div className="form-grid">
        <Field label="Title" className="full"><input className="input" value={f.title} onChange={set('title')} /></Field>
        <Field label="Description" className="full"><textarea className="textarea" value={f.description} onChange={set('description')} /></Field>
        <Field label="Assignee">
          <select className="select" value={f.assigneeId} onChange={set('assigneeId')}>
            <option value="">Select engineer…</option>
            {team.length > 0 && <optgroup label={detail.team.name}>{team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</optgroup>}
            {others.length > 0 && <optgroup label="Other engineers">{others.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</optgroup>}
          </select>
        </Field>
        <Field label="Milestone">
          <select className="select" value={f.milestoneId} onChange={set('milestoneId')}>
            <option value="">None</option>
            {detail.project.milestones.filter((m) => m.status !== 'Achieved').map((m) => <option key={m.id} value={m.id}>{m.id} · {m.name}</option>)}
          </select>
        </Field>
        <Field label="Priority"><select className="select" value={f.priority} onChange={set('priority')}>{['Low', 'Medium', 'High', 'Critical'].map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Deadline"><input type="date" className="input" value={f.deadline} onChange={set('deadline')} /></Field>
        <Field label="Implements change request" hint="Only approved CRs can start development" className="full">
          <select className="select" value={f.crId} onChange={set('crId')}>
            <option value="">—</option>
            {crs.map((c) => <option key={c.id} value={c.id}>{c.id} · {c.title}</option>)}
          </select>
        </Field>
      </div>
    </Modal>
  );
}
