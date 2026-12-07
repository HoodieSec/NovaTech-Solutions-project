// Tasks, issue reports, change requests, meetings and teams.
import { Router } from 'express';
import * as db from '../lib/db.js';
import { authenticate, can } from '../lib/auth.js';
import { fail } from '../lib/http.js';
import { now, money, notify, notifyRole, log, addTimeline, canAccessProject, refreshMilestone, createInvoice, contact } from '../lib/core.js';

const r = Router();
r.use(authenticate);

function project(req, id) {
  const p = db.byId('projects', id);
  if (!p) fail(404, 'Project not found');
  if (!canAccessProject(req.user, p)) fail(403, 'You do not have access to this project');
  return p;
}

// ============================================================ TASKS
r.get('/tasks/mine', can('task.update'), (req, res) => {
  const tasks = db
    .where('tasks', (t) => t.assigneeId === req.user.id)
    .map((t) => {
      const p = db.byId('projects', t.projectId);
      return { ...t, projectTitle: p?.title, milestoneName: p?.milestones?.find((m) => m.id === t.milestoneId)?.name };
    });
  res.json(tasks);
});

r.post('/tasks', can('task.manage'), (req, res) => {
  const { projectId, milestoneId, title, description, assigneeId, priority, deadline, crId } = req.body;
  const p = project(req, projectId);
  if (p.status !== 'In Development') fail(400, 'Tasks can only be created while the project is In Development');
  if (!title || !assigneeId) fail(400, 'Title and assignee are required');
  if (crId) {
    const cr = db.byId('change_requests', crId);
    if (!cr || cr.status !== 'Approved') fail(400, 'Development on a change request can only begin after it has been approved (and paid changes approved by the client)');
  }
  const t = db.insert('tasks', {
    id: db.nextId('tasks', 'TSK'),
    projectId,
    milestoneId: milestoneId || null,
    crId: crId || null,
    title,
    description: description || '',
    assigneeId,
    priority: priority || 'Medium',
    deadline: deadline || '',
    status: 'To Do',
    progress: 0,
    updates: [],
    createdBy: req.user.id,
    createdAt: now(),
  });
  if (milestoneId) refreshMilestone(projectId, milestoneId);
  notify(assigneeId, 'New task assigned', `${t.title} (${p.title})`, `/app`, 'info');
  log(req.user, 'Created task', `${t.id} on ${projectId}`);
  res.status(201).json(t);
});

r.patch('/tasks/:id/progress', can('task.update', 'task.manage'), (req, res) => {
  const t = db.byId('tasks', req.params.id);
  if (!t) fail(404, 'Task not found');
  project(req, t.projectId);
  if (!req.user.permissions.includes('task.manage') && t.assigneeId !== req.user.id) fail(403, 'You can only update tasks assigned to you');
  let { progress, status, note } = req.body;
  progress = Math.max(0, Math.min(100, Number(progress ?? t.progress)));
  status = status || t.status;
  if (status === 'Done') progress = 100;
  if (progress === 100 && status !== 'Done' && status !== 'In Review') status = 'In Review';
  if (progress > 0 && status === 'To Do') status = 'In Progress';
  const upd = { id: `U${Date.now()}`, by: req.user.id, byName: req.user.name, at: now(), note: note || '', progress, status };
  const saved = db.update('tasks', t.id, (x) => ({ ...x, progress, status, completedAt: status === 'Done' ? now() : x.completedAt, updates: [...(x.updates || []), upd] }));
  if (t.milestoneId) refreshMilestone(t.projectId, t.milestoneId);
  if (status === 'In Review' && t.status !== 'In Review') {
    const p = db.byId('projects', t.projectId);
    notify(p.pmId, 'Task ready for review', `${req.user.name}: ${t.title}`, `/app/projects/${p.id}`, 'info');
  }
  res.json(saved);
});

r.put('/tasks/:id', can('task.manage'), (req, res) => {
  const t = db.byId('tasks', req.params.id);
  if (!t) fail(404, 'Task not found');
  const { title, description, assigneeId, priority, deadline, milestoneId } = req.body;
  const saved = db.update('tasks', t.id, { title: title ?? t.title, description: description ?? t.description, assigneeId: assigneeId ?? t.assigneeId, priority: priority ?? t.priority, deadline: deadline ?? t.deadline, milestoneId: milestoneId ?? t.milestoneId });
  if (assigneeId && assigneeId !== t.assigneeId) notify(assigneeId, 'Task assigned to you', t.title, '/app', 'info');
  res.json(saved);
});

// Issue Report  <<extends>>  Update Task Progress
r.post('/tasks/:id/issues', can('issue.report'), (req, res) => {
  const t = db.byId('tasks', req.params.id);
  if (!t) fail(404, 'Task not found');
  const p = project(req, t.projectId);
  const { title, severity, description } = req.body;
  if (!title) fail(400, 'Issue title is required');
  const issue = db.insert('issues', {
    id: db.nextId('issues', 'ISS'),
    taskId: t.id,
    taskTitle: t.title,
    projectId: p.id,
    reporterId: req.user.id,
    reporterName: req.user.name,
    title,
    severity: severity || 'Medium',
    description: description || '',
    status: 'Open',
    createdAt: now(),
  });
  notify(p.pmId, `Issue reported (${issue.severity})`, `${title} - ${t.title}`, `/app/projects/${p.id}`, issue.severity === 'Critical' || issue.severity === 'High' ? 'danger' : 'warning');
  log(req.user, 'Reported issue', `${issue.id} on ${t.id}`);
  res.status(201).json(issue);
});

r.patch('/issues/:id', can('task.manage', 'issue.report'), (req, res) => {
  const i = db.byId('issues', req.params.id);
  if (!i) fail(404, 'Issue not found');
  const saved = db.update('issues', i.id, { status: req.body.status || 'Resolved', resolution: req.body.resolution || '', resolvedBy: req.user.name, resolvedAt: now() });
  res.json(saved);
});

// ============================================================ CHANGE REQUESTS
r.get('/change-requests', (req, res) => {
  const list = db
    .all('change_requests')
    .filter((c) => canAccessProject(req.user, db.byId('projects', c.projectId)))
    .map((c) => ({ ...c, projectTitle: db.byId('projects', c.projectId)?.title }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(list);
});

r.post('/change-requests', can('cr.create'), (req, res) => {
  const { projectId, title, category, urgency, description } = req.body;
  const p = project(req, projectId);
  if (!['Confirmed', 'In Development'].includes(p.status)) fail(400, 'Change requests can only be raised on confirmed or in-development projects');
  if (!title || !description) fail(400, 'Title and description are required');
  const cr = db.insert('change_requests', {
    id: db.nextId('change_requests', 'CR'),
    projectId,
    requesterId: req.user.id,
    requesterName: req.user.name,
    requesterRole: req.user.role,
    title,
    category: category || 'Feature',
    urgency: urgency || 'Medium',
    description,
    status: 'Submitted',
    isPaid: false,
    additionalCost: 0,
    extraDays: 0,
    createdAt: now(),
  });
  addTimeline(projectId, `Change request ${cr.id} "${title}" submitted`, req.user.name, 'warning');
  notify(p.pmId, 'New change request', `${cr.id}: ${title} (${p.title})`, `/app/change-requests`, 'warning');
  log(req.user, 'Created change request', cr.id);
  res.status(201).json(cr);
});

r.post('/change-requests/:id/evaluate', can('cr.evaluate'), (req, res) => {
  const cr = db.byId('change_requests', req.params.id);
  if (!cr) fail(404, 'Change request not found');
  if (cr.status !== 'Submitted') fail(400, 'This change request was already evaluated');
  const p = project(req, cr.projectId);
  const { decision, additionalCost, extraDays, note } = req.body;
  const evaluation = { by: req.user.name, at: now(), note: note || '' };
  let patch;
  if (decision === 'reject') patch = { status: 'Rejected', evaluation };
  else if (decision === 'quote') {
    if (!(Number(additionalCost) > 0)) fail(400, 'Enter the additional cost for a paid change');
    patch = { status: 'Awaiting Client Approval', isPaid: true, additionalCost: Number(additionalCost), extraDays: Number(extraDays || 0), evaluation };
  } else patch = { status: 'Approved', isPaid: false, extraDays: Number(extraDays || 0), evaluation, approvedAt: now() };
  const saved = db.update('change_requests', cr.id, patch);
  addTimeline(p.id, `Change request ${cr.id} evaluated: ${saved.status}${saved.isPaid ? ` (+${money(saved.additionalCost)})` : ''}`, req.user.name, saved.status === 'Rejected' ? 'danger' : 'info');
  if (saved.status === 'Awaiting Client Approval')
    notify(p.clientId, 'Paid change request needs your approval', `${cr.title}: additional ${money(saved.additionalCost)}. Development will not begin until you approve.`, `/portal/projects/${p.id}`, 'warning');
  else notify(p.clientId, `Change request ${saved.status.toLowerCase()}`, cr.title, `/portal/projects/${p.id}`, 'info');
  if (cr.requesterId !== p.clientId) notify(cr.requesterId, `Change request ${saved.status}`, cr.title, '/app/change-requests', 'info');
  log(req.user, 'Evaluated change request', `${cr.id} -> ${saved.status}`);
  res.json(saved);
});

r.post('/change-requests/:id/client-decision', can('cr.approve'), (req, res) => {
  const cr = db.byId('change_requests', req.params.id);
  if (!cr) fail(404, 'Change request not found');
  const p = project(req, cr.projectId);
  if (cr.status !== 'Awaiting Client Approval') fail(400, 'This change request is not awaiting your approval');
  const approve = req.body.decision === 'approve';
  const saved = db.update('change_requests', cr.id, { status: approve ? 'Approved' : 'Declined', clientDecisionAt: now(), approvedAt: approve ? now() : undefined });
  let invoice = null;
  if (approve) invoice = createInvoice({ projectId: p.id, type: 'Change Request', description: `${cr.id} - ${cr.title}`, amount: cr.additionalCost, crId: cr.id });
  addTimeline(p.id, `Client ${approve ? 'approved' : 'declined'} paid change request ${cr.id}${approve ? ` - invoice ${invoice.id} issued` : ''}`, req.user.name, approve ? 'success' : 'warning');
  notify(p.pmId, `Paid change ${approve ? 'approved' : 'declined'} by client`, `${cr.id}: ${cr.title}`, `/app/projects/${p.id}`, approve ? 'success' : 'warning');
  log(req.user, approve ? 'Approved paid change request' : 'Declined paid change request', cr.id);
  res.json({ cr: saved, invoice });
});

r.post('/change-requests/:id/implemented', can('cr.evaluate'), (req, res) => {
  const cr = db.byId('change_requests', req.params.id);
  if (!cr || cr.status !== 'Approved') fail(400, 'Only approved change requests can be marked implemented');
  const saved = db.update('change_requests', cr.id, { status: 'Implemented', implementedAt: now() });
  addTimeline(cr.projectId, `Change request ${cr.id} implemented`, req.user.name, 'success');
  res.json(saved);
});

// ============================================================ MEETINGS
r.get('/meetings', (req, res) => {
  const list = db
    .all('meetings')
    .filter((m) => canAccessProject(req.user, db.byId('projects', m.projectId)))
    .map((m) => ({ ...m, projectTitle: db.byId('projects', m.projectId)?.title }))
    .sort((a, b) => (b.date || b.preferredDate || '').localeCompare(a.date || a.preferredDate || ''));
  res.json(list);
});

r.post('/meetings', can('meeting.request', 'meeting.manage'), (req, res) => {
  const { projectId, title, agenda, preferredDate, preferredTime, mode, date, startTime, endTime, venue } = req.body;
  const p = project(req, projectId);
  if (!title) fail(400, 'Meeting title is required');
  const isPM = req.user.permissions.includes('meeting.manage');
  const m = db.insert('meetings', {
    id: db.nextId('meetings', 'MTG'),
    projectId,
    clientId: p.clientId,
    clientName: contact(p.clientId)?.name,
    requestedBy: req.user.name,
    requestedRole: req.user.role,
    title,
    agenda: agenda || '',
    mode: mode || 'Online',
    preferredDate: preferredDate || date || '',
    preferredTime: preferredTime || startTime || '',
    date: isPM ? date : '',
    startTime: isPM ? startTime : '',
    endTime: isPM ? endTime : '',
    venue: isPM ? venue || '' : '',
    status: isPM && date ? 'Scheduled' : 'Requested',
    minutes: '',
    actionItems: [],
    createdAt: now(),
  });
  if (m.status === 'Requested') notify(p.pmId, 'Meeting requested', `${req.user.name}: ${title}`, '/app/meetings', 'info');
  else notify(p.clientId, 'Meeting scheduled', `${title} on ${m.date} ${m.startTime}`, '/portal/meetings', 'info');
  log(req.user, m.status === 'Requested' ? 'Requested meeting' : 'Scheduled meeting', m.id);
  res.status(201).json(m);
});

r.post('/meetings/:id/schedule', can('meeting.manage'), (req, res) => {
  const m = db.byId('meetings', req.params.id);
  if (!m) fail(404, 'Meeting not found');
  const { date, startTime, endTime, venue, mode } = req.body;
  if (!date || !startTime) fail(400, 'Date and start time are required');
  const saved = db.update('meetings', m.id, { date, startTime, endTime, venue: venue || '', mode: mode || m.mode, status: 'Scheduled', scheduledBy: req.user.name });
  notify(m.clientId, 'Meeting confirmed', `${m.title} on ${date} at ${startTime} (${venue || mode || m.mode})`, '/portal/meetings', 'success');
  res.json(saved);
});

r.post('/meetings/:id/decline', can('meeting.manage'), (req, res) => {
  const m = db.byId('meetings', req.params.id);
  if (!m) fail(404, 'Meeting not found');
  const saved = db.update('meetings', m.id, { status: 'Declined', declineReason: req.body.reason || '' });
  notify(m.clientId, 'Meeting request declined', `${m.title}: ${req.body.reason || ''}`, '/portal/meetings', 'warning');
  res.json(saved);
});

r.post('/meetings/:id/minutes', can('meeting.manage'), (req, res) => {
  const m = db.byId('meetings', req.params.id);
  if (!m) fail(404, 'Meeting not found');
  const { minutes, actionItems, attendees } = req.body;
  if (!minutes) fail(400, 'Minutes are required');
  const saved = db.update('meetings', m.id, {
    status: 'Completed',
    minutes,
    attendees: attendees || '',
    actionItems: (Array.isArray(actionItems) ? actionItems : String(actionItems || '').split('\n')).map((s) => s.trim()).filter(Boolean),
    recordedBy: req.user.name,
    recordedAt: now(),
  });
  addTimeline(m.projectId, `Meeting "${m.title}" logged with minutes`, req.user.name);
  notify(m.clientId, 'Meeting minutes available', m.title, '/portal/meetings', 'info');
  res.json(saved);
});

// ============================================================ TEAMS
r.get('/teams', (req, res) => {
  if (req.user.role === 'client' || req.user.role === 'supplier') fail(403, 'Not available');
  const tasks = db.all('tasks');
  const projects = db.all('projects');
  res.json(
    db.all('teams').map((t) => ({
      ...t,
      members: t.memberIds.map((id) => {
        const c = contact(id);
        const mine = tasks.filter((x) => x.assigneeId === id && x.status !== 'Done');
        return c ? { ...c, openTasks: mine.length } : null;
      }).filter(Boolean),
      projects: projects.filter((p) => p.teamId === t.id && ['In Development', 'Confirmed'].includes(p.status)).map((p) => ({ id: p.id, title: p.title })),
    })),
  );
});

r.get('/engineers', (req, res) => {
  res.json(db.where('users', (u) => u.role === 'software_engineer' && u.status === 'active').map((u) => contact(u.id)));
});

r.post('/teams', can('team.manage'), (req, res) => {
  const { name, category, memberIds, leadId } = req.body;
  if (!name || !memberIds?.length) fail(400, 'Team name and at least one member are required');
  const t = db.insert('teams', { id: db.nextId('teams', 'TEAM'), name, category: category || 'General', memberIds, leadId: leadId || memberIds[0], createdAt: now() });
  memberIds.forEach((m) => notify(m, 'Added to a team', `You joined ${name}.`, '/app', 'info'));
  log(req.user, 'Created team', t.id);
  res.status(201).json(t);
});

r.put('/teams/:id', can('team.manage'), (req, res) => {
  const t = db.byId('teams', req.params.id);
  if (!t) fail(404, 'Team not found');
  const { name, category, memberIds, leadId } = req.body;
  const saved = db.update('teams', t.id, { name: name ?? t.name, category: category ?? t.category, memberIds: memberIds ?? t.memberIds, leadId: leadId ?? t.leadId });
  log(req.user, 'Updated team', t.id);
  res.json(saved);
});

r.delete('/teams/:id', can('team.manage'), (req, res) => {
  if (db.find('projects', (p) => p.teamId === req.params.id && ['In Development', 'Confirmed'].includes(p.status))) fail(400, 'Team is assigned to an active project');
  db.remove('teams', req.params.id);
  log(req.user, 'Deleted team', req.params.id);
  res.json({ ok: true });
});

export default r;
