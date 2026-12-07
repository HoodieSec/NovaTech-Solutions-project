import { Router } from 'express';
import * as db from '../lib/db.js';
import { authenticate, can } from '../lib/auth.js';
import { fail } from '../lib/http.js';
import {
  now, setting, money, notify, notifyRole, log, addTimeline, projectSummary, projectDetail, canAccessProject,
  createInvoice, projectFinancials, tryClose, latestProposal,
} from '../lib/core.js';
import { generateFinalReport } from '../lib/reports.js';

const r = Router();
r.use(authenticate);

function load(req) {
  const p = db.byId('projects', req.params.id);
  if (!p) fail(404, 'Project not found');
  if (!canAccessProject(req.user, p)) fail(403, 'You do not have access to this project');
  return p;
}

r.get('/', (req, res) => {
  const list = db
    .all('projects')
    .filter((p) => canAccessProject(req.user, p))
    .map((p) => ({ ...projectSummary(p), proposal: latestProposal(p.id), financials: projectFinancials(p.id) }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(list);
});

// Client: overview of everything that needs the client's attention
r.get('/client/overview', can('project.view_own'), (req, res) => {
  const projects = db.where('projects', (p) => p.clientId === req.user.id).map((p) => ({ ...projectSummary(p), financials: projectFinancials(p.id) }));
  const ids = new Set(projects.map((p) => p.id));
  const actions = [];
  db.where('proposals', (x) => ids.has(x.projectId) && x.status === 'Pending').forEach((x) => {
    const p = projects.find((pp) => pp.id === x.projectId);
    actions.push({ type: 'proposal', tone: 'warning', title: 'Proposal awaiting your approval', text: `${p.title} · ${money(x.cost)}`, deadline: x.expiresAt, link: `/portal/projects/${p.id}` });
  });
  db.where('change_requests', (c) => ids.has(c.projectId) && c.status === 'Awaiting Client Approval').forEach((c) => {
    actions.push({ type: 'cr', tone: 'warning', title: 'Paid change request needs approval', text: `${c.title} · +${money(c.additionalCost)}`, link: `/portal/projects/${c.projectId}` });
  });
  db.where('invoices', (i) => i.clientId === req.user.id && ['Unpaid', 'Overdue'].includes(i.status)).forEach((i) => {
    actions.push({ type: 'invoice', tone: i.status === 'Overdue' ? 'danger' : 'info', title: `Invoice ${i.id} ${i.status === 'Overdue' ? 'overdue' : 'due'}`, text: `${i.projectTitle} · ${money(i.amount)}`, deadline: i.dueDate, link: '/portal/billing' });
  });
  projects.forEach((p) => {
    if (p.status === 'In Development' && p.milestonesTotal && p.milestonesAchieved === p.milestonesTotal)
      actions.push({ type: 'accept', tone: 'success', title: 'Ready for final acceptance', text: p.title, link: `/portal/projects/${p.id}` });
    if (p.status === 'Completed' && !db.find('feedback', (f) => f.projectId === p.id))
      actions.push({ type: 'feedback', tone: 'info', title: 'Share your feedback', text: p.title, link: `/portal/projects/${p.id}` });
  });
  const upcomingMeetings = db.where('meetings', (m) => ids.has(m.projectId) && m.status === 'Scheduled').sort((a, b) => a.date.localeCompare(b.date));
  res.json({
    projects,
    actions,
    upcomingMeetings,
    outstanding: projects.reduce((s, p) => s + p.financials.outstanding, 0),
    totalPaid: projects.reduce((s, p) => s + p.financials.paid, 0),
  });
});

r.post('/', can('project.request'), (req, res) => {
  const { title, description, category, budgetRange, desiredDeadline, priority, requirements } = req.body;
  if (!title || !description) fail(400, 'Title and description are required');
  const p = db.insert('projects', {
    id: db.nextId('projects', 'PRJ'),
    title,
    description,
    category: category || 'Web Application',
    budgetRange: budgetRange || '',
    desiredDeadline: desiredDeadline || '',
    priority: priority || 'Medium',
    requirements: requirements || '',
    clientId: req.user.id,
    pmId: null,
    teamId: null,
    status: 'Submitted',
    milestones: [],
    schedule: null,
    createdAt: now(),
    timeline: [{ at: now(), text: 'Project request submitted by client', by: req.user.name, type: 'info' }],
  });
  notifyRole('project_manager', 'New project request', `${req.user.name} submitted "${title}"`, `/app/projects/${p.id}`, 'info');
  log(req.user, 'Submitted project request', `${p.id} ${title}`);
  res.status(201).json(p);
});

r.get('/:id', (req, res) => res.json(projectDetail(load(req), req.user)));

// --- Proposal -------------------------------------------------------------
r.post('/:id/proposal', can('project.manage'), (req, res) => {
  const p = load(req);
  if (p.status !== 'Submitted') fail(400, 'A proposal can only be prepared for a submitted request');
  const { scope, deliverables, cost, depositPercent, timelineWeeks } = req.body;
  if (!scope || !(Number(cost) > 0)) fail(400, 'Scope and a positive cost are required');
  const days = Number(setting('proposalResponseDays') || 7);
  const sent = new Date();
  const prop = db.insert('proposals', {
    id: db.nextId('proposals', 'PROP'),
    projectId: p.id,
    pmId: req.user.id,
    pmName: req.user.name,
    scope,
    deliverables: (Array.isArray(deliverables) ? deliverables : String(deliverables || '').split('\n')).map((s) => s.trim()).filter(Boolean),
    cost: Number(cost),
    depositPercent: Number(depositPercent || setting('depositPercent') || 30),
    timelineWeeks: Number(timelineWeeks || 8),
    sentAt: sent.toISOString(),
    expiresAt: new Date(sent.getTime() + days * 864e5).toISOString(),
    status: 'Pending',
    remindersSent: [],
    createdAt: now(),
  });
  db.update('projects', p.id, { status: 'Proposal Pending', pmId: p.pmId || req.user.id });
  addTimeline(p.id, `Proposal ${prop.id} (${money(prop.cost)}) sent to client - response required within ${days} days`, req.user.name, 'info');
  notify(p.clientId, 'Proposal ready for your review', `NovaTech prepared a proposal for "${p.title}". Please respond within ${days} days or it will be cancelled automatically.`, `/portal/projects/${p.id}`, 'warning');
  log(req.user, 'Created project proposal', `${prop.id} for ${p.id}`);
  res.status(201).json(prop);
});

r.post('/:id/proposal/remind', can('project.manage'), (req, res) => {
  const p = load(req);
  const prop = db.find('proposals', (x) => x.projectId === p.id && x.status === 'Pending');
  if (!prop) fail(400, 'No pending proposal');
  db.update('proposals', prop.id, (x) => ({ ...x, remindersSent: [...(x.remindersSent || []), now()] }));
  notify(p.clientId, 'Reminder: proposal awaiting your approval', `Please review the proposal for "${p.title}" before ${prop.expiresAt.slice(0, 10)}.`, `/portal/projects/${p.id}`, 'warning');
  log(req.user, 'Sent proposal reminder', prop.id);
  res.json({ ok: true });
});

r.post('/:id/proposal/respond', can('proposal.respond'), (req, res) => {
  const p = load(req);
  const prop = db.find('proposals', (x) => x.projectId === p.id && x.status === 'Pending');
  if (!prop) fail(400, 'There is no pending proposal for this project');
  const { decision, comment } = req.body;
  if (decision === 'approve') {
    db.update('proposals', prop.id, { status: 'Approved', respondedAt: now(), clientComment: comment || '' });
    db.update('projects', p.id, { budget: prop.cost });
    const inv = createInvoice({ projectId: p.id, type: 'Deposit', description: `Initial deposit (${prop.depositPercent}%) - ${prop.id}`, amount: (prop.cost * prop.depositPercent) / 100, dueDays: 7 });
    addTimeline(p.id, `Client approved proposal ${prop.id}. Deposit invoice ${inv.id} issued`, req.user.name, 'success');
    notify(prop.pmId, 'Proposal approved', `${p.title} was approved by the client. Awaiting initial deposit.`, `/app/projects/${p.id}`, 'success');
    log(req.user, 'Approved proposal', prop.id);
    return res.json({ ok: true, invoice: inv });
  }
  db.update('proposals', prop.id, { status: 'Revision Requested', respondedAt: now(), clientComment: comment || '' });
  db.update('projects', p.id, { status: 'Submitted' });
  addTimeline(p.id, `Client requested a revision of proposal ${prop.id}: ${comment || 'no comment'}`, req.user.name, 'warning');
  notify(prop.pmId, 'Proposal revision requested', `${p.title}: ${comment || 'Client requested changes.'}`, `/app/projects/${p.id}`, 'warning');
  log(req.user, 'Requested proposal revision', prop.id);
  res.json({ ok: true });
});

// --- Team, schedule & milestones -----------------------------------------
r.post('/:id/assign', can('project.manage'), (req, res) => {
  const p = load(req);
  if (p.status !== 'Confirmed') fail(400, 'Team and schedule can only be assigned to a confirmed project (deposit verified)');
  const { teamId, startDate, endDate, milestones } = req.body;
  const team = db.byId('teams', teamId);
  if (!team) fail(400, 'Please select a team');
  if (!startDate || !endDate) fail(400, 'Start and end dates are required');
  const ms = (milestones || []).filter((m) => m.name).map((m, i) => ({ id: `MS-${i + 1}`, name: m.name, dueDate: m.dueDate || endDate, status: 'Pending' }));
  if (!ms.length) fail(400, 'Add at least one milestone');
  db.update('projects', p.id, { teamId, pmId: p.pmId || req.user.id, schedule: { startDate, endDate }, milestones: ms, status: 'In Development', startedAt: now() });
  addTimeline(p.id, `${team.name} assigned. Schedule ${startDate} to ${endDate} with ${ms.length} milestones. Development started`, req.user.name, 'success');
  team.memberIds.forEach((m) => notify(m, 'Assigned to a new project', `${team.name} is now working on ${p.title}.`, `/app/projects/${p.id}`, 'info'));
  notify(p.clientId, 'Development has started', `Your project ${p.title} is now In Development.`, `/portal/projects/${p.id}`, 'success');
  log(req.user, 'Assigned team & schedule', `${p.id} -> ${team.id}`);
  res.json({ ok: true });
});

r.post('/:id/milestones', can('project.manage'), (req, res) => {
  const p = load(req);
  const { name, dueDate } = req.body;
  if (!name) fail(400, 'Milestone name required');
  const id = `MS-${(p.milestones || []).length + 1}`;
  db.update('projects', p.id, (x) => ({ ...x, milestones: [...(x.milestones || []), { id, name, dueDate, status: 'Pending' }] }));
  addTimeline(p.id, `Milestone "${name}" added to the schedule`, req.user.name);
  res.json({ ok: true });
});

r.post('/:id/milestones/:mid/verify', can('task.manage'), (req, res) => {
  const p = load(req);
  const m = (p.milestones || []).find((x) => x.id === req.params.mid);
  if (!m) fail(404, 'Milestone not found');
  if (m.status !== 'Review') fail(400, 'Only milestones awaiting review can be verified');
  const approve = req.body.approve !== false;
  db.update('projects', p.id, (x) => ({
    ...x,
    milestones: x.milestones.map((mm) => (mm.id === m.id ? { ...mm, status: approve ? 'Achieved' : 'In Progress', achievedAt: approve ? now() : undefined, reviewNote: req.body.note || '' } : mm)),
  }));
  if (approve) {
    addTimeline(p.id, `Milestone "${m.name}" verified and achieved`, req.user.name, 'success');
    notify(p.clientId, 'Milestone achieved', `"${m.name}" on ${p.title} has been completed and verified.`, `/portal/projects/${p.id}`, 'success');
  } else {
    addTimeline(p.id, `Milestone "${m.name}" sent back: ${req.body.note || 'needs rework'}`, req.user.name, 'warning');
  }
  log(req.user, approve ? 'Verified milestone' : 'Rejected milestone', `${p.id} ${m.id}`);
  res.json({ ok: true });
});

// Workspace notes (shared page)
r.post('/:id/notes', can('workspace.access'), (req, res) => {
  const p = load(req);
  if (!req.body.text) fail(400, 'Message is empty');
  db.insert('project_notes', { id: db.nextId('project_notes', 'NOTE'), projectId: p.id, userId: req.user.id, userName: req.user.name, role: req.user.role, text: String(req.body.text).slice(0, 1000), at: now() });
  res.status(201).json({ ok: true });
});

// --- Acceptance, completion & feedback -----------------------------------
r.post('/:id/accept', can('proposal.respond'), (req, res) => {
  const p = load(req);
  if (p.status !== 'In Development') fail(400, 'Project is not in development');
  if (!p.milestones?.length || p.milestones.some((m) => m.status !== 'Achieved')) fail(400, 'All milestones must be achieved before final acceptance');
  db.update('projects', p.id, { status: 'Completed', completedAt: now() });
  const fin = projectFinancials(p.id);
  let invoice = null;
  if (fin.uninvoiced > 0) invoice = createInvoice({ projectId: p.id, type: 'Final', description: 'Final balance on project completion', amount: fin.uninvoiced });
  addTimeline(p.id, `Client accepted the final product. Project completed${invoice ? `; final invoice ${invoice.id} issued` : ''}`, req.user.name, 'success');
  const report = generateFinalReport(p.id, req.user);
  notify(p.pmId, 'Final product accepted', `${p.title} has been accepted by the client.`, `/app/projects/${p.id}`, 'success');
  notifyRole('finance_officer', 'Project completed', `${p.title} completed - final balance ${money(fin.uninvoiced)}.`, '/app/invoices', 'info');
  log(req.user, 'Accepted final product', p.id);
  res.json({ ok: true, reportId: report.id, invoice });
});

r.post('/:id/feedback', can('feedback.submit'), (req, res) => {
  const p = load(req);
  if (!['Completed', 'Closed'].includes(p.status)) fail(400, 'Feedback can be submitted once the project is completed');
  if (db.find('feedback', (f) => f.projectId === p.id)) fail(400, 'Feedback already submitted');
  const rating = Math.max(1, Math.min(5, Number(req.body.rating || 0)));
  const fb = db.insert('feedback', {
    id: db.nextId('feedback', 'FB'),
    projectId: p.id,
    projectTitle: p.title,
    clientId: req.user.id,
    clientName: req.user.name,
    rating,
    communication: Number(req.body.communication || rating),
    quality: Number(req.body.quality || rating),
    timeliness: Number(req.body.timeliness || rating),
    comment: req.body.comment || '',
    createdAt: now(),
  });
  addTimeline(p.id, `Client submitted feedback (${rating}/5)`, req.user.name, 'info');
  notify(p.pmId, 'New customer feedback', `${p.title}: ${rating}/5`, '/app/feedback', 'info');
  tryClose(p.id);
  log(req.user, 'Submitted feedback', p.id);
  res.status(201).json(fb);
});

export default r;
