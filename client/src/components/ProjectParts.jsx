// Building blocks shared by the client project page and the internal workspace.
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Wallet, GitPullRequestArrow, CalendarClock, CheckCircle2, Circle, Loader as LoaderIcon, Eye, Phone, Mail, Building2, FileText } from 'lucide-react';
import { api } from '../lib/api.js';
import { money, fmtDate, timeAgo } from '../lib/format.js';
import { useToast } from '../context/AppContext.jsx';
import { Badge, Button, Card, Empty, Field, Modal, Progress, Avatar, toneVar } from './ui.jsx';

export function Milestones({ milestones, onVerify }) {
  if (!milestones?.length) return <Empty icon={Trophy} title="No milestones yet" text="Milestones appear once the PM assigns a team and schedule." />;
  return (
    <div className="stack" style={{ gap: 10 }}>
      {milestones.map((m, i) => {
        const tone = m.status === 'Achieved' ? 'green' : m.status === 'Review' ? 'amber' : m.status === 'In Progress' ? 'cyan' : 'muted';
        const Icon = m.status === 'Achieved' ? CheckCircle2 : m.status === 'Review' ? Eye : m.status === 'In Progress' ? LoaderIcon : Circle;
        return (
          <motion.div key={m.id} className="ms" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}>
            <span className="ix tinted" style={{ '--tone': toneVar(tone) }}><Icon size={18} /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="row between wrap">
                <b>{m.name}</b>
                <Badge status={m.status === 'Review' ? 'Milestone Review' : m.status}>{m.status === 'Review' ? 'Awaiting review' : m.status}</Badge>
              </div>
              <div className="row small muted" style={{ marginTop: 4, gap: 14 }}>
                <span>Due {fmtDate(m.dueDate)}</span>
                {m.taskCount !== undefined && <span>{m.tasksDone}/{m.taskCount} tasks</span>}
                {m.achievedAt && <span>Achieved {fmtDate(m.achievedAt)}</span>}
              </div>
              {m.progress !== undefined && <div style={{ marginTop: 8 }}><Progress value={m.progress} height={5} /></div>}
            </div>
            {onVerify && m.status === 'Review' && (
              <div className="row">
                <Button size="sm" variant="success" onClick={() => onVerify(m, true)}>Verify</Button>
                <Button size="sm" variant="ghost" onClick={() => onVerify(m, false)}>Send back</Button>
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}

export function FinancialSummary({ fin }) {
  const rows = [
    ['Contract value (proposal)', fin.contract],
    ['Approved paid changes', fin.changes],
    ['Total project value', fin.total, true],
    ['Invoiced to date', fin.invoiced],
    ['Paid & verified', fin.paid],
    ['Payments processing', fin.processing],
  ];
  return (
    <Card title="Budget tracking" subtitle="Fully transparent - updated in real time" icon={Wallet}>
      <div className="row between" style={{ alignItems: 'flex-end' }}>
        <div>
          <div className="muted small">Outstanding balance</div>
          <div style={{ fontFamily: 'Sora', fontSize: 26, fontWeight: 700, color: fin.outstanding > 0 ? 'var(--warning)' : 'var(--success)' }}>{money(fin.outstanding)}</div>
        </div>
        <Badge tone={fin.paidPercent >= 100 ? 'green' : 'cyan'}>{fin.paidPercent}% paid</Badge>
      </div>
      <div style={{ margin: '12px 0 14px' }}><Progress value={fin.paidPercent} /></div>
      {rows.map(([k, v, strong]) => (
        <div key={k} className="row between" style={{ padding: '6px 0', borderTop: strong ? '1px solid var(--border)' : 0, fontWeight: strong ? 700 : 400 }}>
          <span className={strong ? '' : 'text-2'}>{k}</span>
          <span className="mono">{money(v)}</span>
        </div>
      ))}
    </Card>
  );
}

export function ContactCard({ title, person, icon = Building2 }) {
  if (!person) return null;
  return (
    <Card title={title} icon={icon}>
      <div className="row" style={{ gap: 14 }}>
        <Avatar name={person.name} size={50} />
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{person.name}</div>
          <div className="muted small">{person.department || person.corporation}</div>
        </div>
      </div>
      <div className="stack" style={{ gap: 8, marginTop: 14 }}>
        <a className="row small" href={`mailto:${person.email}`} style={{ color: 'var(--text-2)' }}><Mail size={14} /> {person.email}</a>
        <a className="row small" href={`tel:${person.phone}`} style={{ color: 'var(--text-2)' }}><Phone size={14} /> {person.phone}</a>
      </div>
    </Card>
  );
}

export function ChangeRequestList({ items, onClientDecision, onEvaluate, onImplemented, busy }) {
  if (!items?.length) return <Empty icon={GitPullRequestArrow} title="No change requests" />;
  return (
    <div className="stack" style={{ gap: 10 }}>
      {items.map((c) => (
        <div key={c.id} className="ms" style={{ alignItems: 'flex-start' }}>
          <span className="ix tinted" style={{ '--tone': toneVar(c.isPaid ? 'amber' : 'violet') }}><GitPullRequestArrow size={17} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="row between wrap">
              <b>{c.title}</b>
              <Badge status={c.status} />
            </div>
            <div className="small muted" style={{ marginTop: 3 }}>
              <span className="mono">{c.id}</span> · {c.category} · {c.urgency} urgency · by {c.requesterName} · {timeAgo(c.createdAt)}
            </div>
            <div className="small text-2" style={{ marginTop: 6 }}>{c.description}</div>
            {c.evaluation && (
              <div className="small" style={{ marginTop: 8, padding: '8px 10px', borderRadius: 8, background: 'var(--panel-solid)', border: '1px solid var(--border)' }}>
                <b>PM evaluation</b> ({c.evaluation.by}): {c.evaluation.note || '—'}
                {c.isPaid && <div style={{ marginTop: 4 }}>Additional cost <b>{money(c.additionalCost)}</b>{c.extraDays ? ` · +${c.extraDays} days` : ''}</div>}
              </div>
            )}
            <div className="row" style={{ marginTop: 10 }}>
              {onClientDecision && c.status === 'Awaiting Client Approval' && (
                <>
                  <Button size="sm" variant="success" loading={busy} onClick={() => onClientDecision(c, 'approve')}>Approve +{money(c.additionalCost)}</Button>
                  <Button size="sm" variant="danger" loading={busy} onClick={() => onClientDecision(c, 'decline')}>Decline</Button>
                </>
              )}
              {onEvaluate && c.status === 'Submitted' && <Button size="sm" onClick={() => onEvaluate(c)}>Evaluate</Button>}
              {onImplemented && c.status === 'Approved' && <Button size="sm" variant="outline" onClick={() => onImplemented(c)}>Mark implemented</Button>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function MeetingList({ items, onSchedule, onMinutes, onDecline }) {
  if (!items?.length) return <Empty icon={CalendarClock} title="No meetings yet" />;
  return (
    <div className="stack" style={{ gap: 10 }}>
      {items.map((m) => (
        <div key={m.id} className="ms" style={{ alignItems: 'flex-start' }}>
          <div className="tinted" style={{ '--tone': toneVar(m.status === 'Completed' ? 'green' : m.status === 'Requested' ? 'amber' : 'blue'), width: 50, borderRadius: 11, textAlign: 'center', padding: '6px 0', flexShrink: 0 }}>
            {m.date || m.preferredDate ? (
              <>
                <div style={{ fontSize: 10, textTransform: 'uppercase' }}>{new Date(m.date || m.preferredDate).toLocaleString('en', { month: 'short' })}</div>
                <div style={{ fontFamily: 'Sora', fontWeight: 700, fontSize: 18 }}>{new Date(m.date || m.preferredDate).getDate()}</div>
              </>
            ) : <CalendarClock size={18} />}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="row between wrap">
              <b>{m.title}</b>
              <Badge status={m.status} />
            </div>
            <div className="small muted" style={{ marginTop: 3 }}>
              <span className="mono">{m.id}</span>
              {m.projectTitle && ` · ${m.projectTitle}`}
              {m.status === 'Requested' ? ` · preferred ${fmtDate(m.preferredDate)} ${m.preferredTime || ''} · requested by ${m.requestedBy}` : ` · ${m.startTime || ''}${m.endTime ? `-${m.endTime}` : ''} · ${m.venue || m.mode}`}
            </div>
            {m.agenda && <div className="small text-2" style={{ marginTop: 6 }}><b>Agenda:</b> {m.agenda}</div>}
            {m.minutes && (
              <div className="small" style={{ marginTop: 8, padding: '10px 12px', borderRadius: 8, background: 'var(--panel-solid)', border: '1px solid var(--border)' }}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}><FileText size={13} style={{ verticalAlign: -2 }} /> Minutes {m.recordedBy && <span className="muted">· {m.recordedBy}</span>}</div>
                <div className="text-2">{m.minutes}</div>
                {m.attendees && <div className="muted" style={{ marginTop: 6 }}>Attendees: {m.attendees}</div>}
                {m.actionItems?.length > 0 && <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{m.actionItems.map((a, i) => <li key={i}>{a}</li>)}</ul>}
              </div>
            )}
            {m.declineReason && <div className="small" style={{ marginTop: 6, color: 'var(--danger)' }}>Declined: {m.declineReason}</div>}
            <div className="row" style={{ marginTop: 8 }}>
              {onSchedule && m.status === 'Requested' && <Button size="sm" onClick={() => onSchedule(m)}>Schedule</Button>}
              {onDecline && m.status === 'Requested' && <Button size="sm" variant="ghost" onClick={() => onDecline(m)}>Decline</Button>}
              {onMinutes && m.status === 'Scheduled' && <Button size="sm" variant="outline" onClick={() => onMinutes(m)}>Log minutes</Button>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- modals
export function NewChangeRequestModal({ open, onClose, projects, defaultProjectId, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ projectId: defaultProjectId || '', title: '', category: 'Feature', urgency: 'Medium', description: '' });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await api.post('/change-requests', { ...f, projectId: f.projectId || defaultProjectId });
      toast.success('Change request submitted', 'The project manager will evaluate it shortly.');
      onDone?.();
      onClose();
      setF({ ...f, title: '', description: '' });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="New change request" subtitle="Changes that require additional payment need client approval before development begins." footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}>Submit request</Button></>}>
      <div className="form-grid">
        {projects && (
          <Field label="Project" className="full">
            <select className="select" value={f.projectId} onChange={(e) => setF({ ...f, projectId: e.target.value })}>
              <option value="">Select project…</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.id} · {p.title}</option>)}
            </select>
          </Field>
        )}
        <Field label="Title" className="full"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Category">
          <select className="select" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            {['Feature', 'Design', 'Performance', 'Integration', 'Bug / Defect', 'Scope change'].map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
        <Field label="Urgency">
          <select className="select" value={f.urgency} onChange={(e) => setF({ ...f, urgency: e.target.value })}>
            {['Low', 'Medium', 'High', 'Critical'].map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
        <Field label="Description" className="full"><textarea className="textarea" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="What should change and why?" /></Field>
      </div>
    </Modal>
  );
}

export function RequestMeetingModal({ open, onClose, projects, defaultProjectId, onDone, asManager }) {
  const toast = useToast();
  const [f, setF] = useState({ projectId: defaultProjectId || '', title: '', agenda: '', mode: 'Online', preferredDate: '', preferredTime: '10:00', date: '', startTime: '10:00', endTime: '11:00', venue: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    setBusy(true);
    try {
      await api.post('/meetings', { ...f, projectId: f.projectId || defaultProjectId });
      toast.success(asManager ? 'Meeting scheduled' : 'Meeting requested', asManager ? 'The client has been notified.' : 'Your project manager will confirm a time.');
      onDone?.();
      onClose();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title={asManager ? 'Schedule meeting' : 'Request a meeting'} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}>{asManager ? 'Schedule' : 'Send request'}</Button></>}>
      <div className="form-grid">
        {projects && (
          <Field label="Project" className="full">
            <select className="select" value={f.projectId} onChange={set('projectId')}>
              <option value="">Select project…</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.id} · {p.title}</option>)}
            </select>
          </Field>
        )}
        <Field label="Title" className="full"><input className="input" value={f.title} onChange={set('title')} /></Field>
        <Field label="Agenda" className="full"><textarea className="textarea" value={f.agenda} onChange={set('agenda')} /></Field>
        <Field label="Mode">
          <select className="select" value={f.mode} onChange={set('mode')}><option>Online</option><option>On-site</option></select>
        </Field>
        {asManager ? (
          <>
            <Field label="Date"><input type="date" className="input" value={f.date} onChange={set('date')} /></Field>
            <Field label="Start"><input type="time" className="input" value={f.startTime} onChange={set('startTime')} /></Field>
            <Field label="End"><input type="time" className="input" value={f.endTime} onChange={set('endTime')} /></Field>
            <Field label="Venue / link" className="full"><input className="input" value={f.venue} onChange={set('venue')} placeholder="Meeting room or video link" /></Field>
          </>
        ) : (
          <>
            <Field label="Preferred date"><input type="date" className="input" value={f.preferredDate} onChange={set('preferredDate')} /></Field>
            <Field label="Preferred time"><input type="time" className="input" value={f.preferredTime} onChange={set('preferredTime')} /></Field>
          </>
        )}
      </div>
    </Modal>
  );
}
