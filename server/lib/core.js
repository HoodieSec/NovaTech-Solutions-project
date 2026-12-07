// Shared business logic used by several route files.
import * as db from './db.js';

export const now = db.now;

export function setting(key) {
  const s = db.find('settings', (r) => r.key === key);
  return s ? s.value : undefined;
}

export function money(n) {
  return `${setting('currency') || 'RM'} ${Number(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function publicUser(u) {
  if (!u) return null;
  const { password, ...rest } = u;
  return rest;
}

export function contact(id) {
  const u = db.byId('users', id);
  if (!u) return null;
  return { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, department: u.department, corporation: u.corporation };
}

export function notify(userId, title, message, link = '', type = 'info') {
  if (!userId) return;
  db.insert('notifications', { id: db.nextId('notifications', 'NTF'), userId, title, message, link, type, read: false, createdAt: now() });
}

export function notifyRole(role, title, message, link = '', type = 'info') {
  db.where('users', (u) => u.role === role && u.status === 'active').forEach((u) => notify(u.id, title, message, link, type));
}

export function log(user, action, detail = '') {
  db.insert('activity_log', {
    id: db.nextId('activity_log', 'LOG'),
    at: now(),
    userId: user?.id || 'SYSTEM',
    userName: user?.name || 'Automation Engine',
    role: user?.role || 'system',
    action,
    detail,
  });
}

export function addTimeline(projectId, text, by = 'System', type = 'info') {
  db.update('projects', projectId, (p) => ({ ...p, timeline: [...(p.timeline || []), { at: now(), text, by, type }] }));
}

// ---------------------------------------------------------------- projects
export function teamOf(p) {
  return p?.teamId ? db.byId('teams', p.teamId) : null;
}

export function canAccessProject(user, p) {
  if (!p) return false;
  if (user.role === 'client') return p.clientId === user.id;
  if (user.permissions.includes('project.view_all')) return true;
  if (user.permissions.includes('workspace.access')) {
    const team = teamOf(p);
    if (team && team.memberIds.includes(user.id)) return true;
    return db.where('tasks', (t) => t.projectId === p.id && t.assigneeId === user.id).length > 0;
  }
  return false;
}

export function computeProgress(p, tasks) {
  if (['Completed', 'Closed'].includes(p.status)) return 100;
  if (!tasks.length) return 0;
  return Math.round(tasks.reduce((s, t) => s + (Number(t.progress) || 0), 0) / tasks.length);
}

const OPEN_CR = ['Submitted', 'Awaiting Client Approval'];

// Sub-state of "In Development" from the state machine diagram.
export function computePhase(p) {
  if (p.status !== 'In Development') return null;
  if ((p.milestones || []).some((m) => m.status === 'Review')) return 'Milestone Review';
  if (db.where('change_requests', (c) => c.projectId === p.id && OPEN_CR.includes(c.status)).length) return 'Change Request Submitted';
  return 'Task Execution';
}

export function latestProposal(projectId) {
  const list = db.where('proposals', (x) => x.projectId === projectId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return list[0] || null;
}

export function projectFinancials(projectId) {
  const proposal = db.find('proposals', (x) => x.projectId === projectId && x.status === 'Approved');
  const contract = proposal ? Number(proposal.cost) : 0;
  const changes = db
    .where('change_requests', (c) => c.projectId === projectId && c.isPaid && ['Approved', 'Implemented'].includes(c.status))
    .reduce((s, c) => s + Number(c.additionalCost || 0), 0);
  const invoices = db.where('invoices', (i) => i.projectId === projectId);
  const sum = (arr) => arr.reduce((s, i) => s + Number(i.amount || 0), 0);
  const total = contract + changes;
  const paid = sum(invoices.filter((i) => i.status === 'Paid'));
  const processing = sum(invoices.filter((i) => i.status === 'Processing'));
  const invoiced = sum(invoices);
  return {
    contract,
    depositPercent: proposal?.depositPercent || 0,
    changes,
    total,
    invoiced,
    uninvoiced: Math.max(0, total - invoiced),
    paid,
    processing,
    outstanding: Math.max(0, total - paid),
    paidPercent: total ? Math.round((paid / total) * 100) : 0,
  };
}

export function projectSummary(p) {
  const tasks = db.where('tasks', (t) => t.projectId === p.id);
  const client = db.byId('users', p.clientId);
  const pm = db.byId('users', p.pmId);
  const team = teamOf(p);
  const ms = p.milestones || [];
  return {
    ...p,
    progress: computeProgress(p, tasks),
    phase: computePhase(p),
    clientName: client?.name || '—',
    clientCorporation: client?.corporation || '',
    pmName: pm?.name || null,
    teamName: team?.name || null,
    taskCount: tasks.length,
    tasksDone: tasks.filter((t) => t.status === 'Done').length,
    milestonesTotal: ms.length,
    milestonesAchieved: ms.filter((m) => m.status === 'Achieved').length,
  };
}

export function projectDetail(p, user) {
  const isClient = user.role === 'client';
  const tasks = db.where('tasks', (t) => t.projectId === p.id);
  const team = teamOf(p);
  const proposals = db.where('proposals', (x) => x.projectId === p.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const milestones = (p.milestones || []).map((m) => {
    const mt = tasks.filter((t) => t.milestoneId === m.id);
    return {
      ...m,
      taskCount: mt.length,
      tasksDone: mt.filter((t) => t.status === 'Done').length,
      progress: m.status === 'Achieved' ? 100 : mt.length ? Math.round(mt.reduce((s, t) => s + t.progress, 0) / mt.length) : 0,
    };
  });
  const finalReport = db.find('reports', (r) => r.projectId === p.id && r.type === 'Final Project Report');
  const detail = {
    project: { ...projectSummary(p), milestones },
    proposal: proposals[0] || null,
    proposals,
    pm: contact(p.pmId),
    client: contact(p.clientId),
    team: team ? { ...team, members: team.memberIds.map(contact).filter(Boolean) } : null,
    changeRequests: db.where('change_requests', (c) => c.projectId === p.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    meetings: db.where('meetings', (m) => m.projectId === p.id).sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt)),
    invoices: db.where('invoices', (i) => i.projectId === p.id).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)),
    payments: db.where('client_payments', (x) => x.projectId === p.id).sort((a, b) => b.paidAt.localeCompare(a.paidAt)),
    feedback: db.find('feedback', (f) => f.projectId === p.id),
    financials: projectFinancials(p.id),
    finalReportId: finalReport?.id || null,
    timeline: [...(p.timeline || [])].sort((a, b) => b.at.localeCompare(a.at)),
  };
  if (isClient) return detail;

  // Internal workspace data (shared page for PM / engineers / management)
  const issues = db.where('issues', (i) => i.projectId === p.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const notes = db.where('project_notes', (n) => n.projectId === p.id);
  const feed = [
    ...(p.timeline || []).map((t) => ({ at: t.at, kind: 'lifecycle', text: t.text, by: t.by, tone: t.type })),
    ...tasks.flatMap((t) => (t.updates || []).map((u) => ({ at: u.at, kind: 'task', text: `${t.title}: ${u.note || 'progress updated'} (${u.progress}% · ${u.status})`, by: u.byName, taskId: t.id }))),
    ...issues.map((i) => ({ at: i.createdAt, kind: 'issue', text: `Issue reported on ${i.taskId}: ${i.title} [${i.severity}]`, by: i.reporterName, tone: 'danger' })),
    ...notes.map((n) => ({ at: n.at, kind: 'note', text: n.text, by: n.userName, role: n.role })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return { ...detail, tasks: tasks.map((t) => ({ ...t, assigneeName: db.byId('users', t.assigneeId)?.name || 'Unassigned' })), issues, feed };
}

// Re-evaluates a milestone after one of its tasks changed.
export function refreshMilestone(projectId, milestoneId) {
  const p = db.byId('projects', projectId);
  const m = p?.milestones?.find((x) => x.id === milestoneId);
  if (!m || m.status === 'Achieved') return;
  const tasks = db.where('tasks', (t) => t.projectId === projectId && t.milestoneId === milestoneId);
  let status = 'Pending';
  if (tasks.length && tasks.every((t) => t.status === 'Done')) status = 'Review';
  else if (tasks.some((t) => t.progress > 0 || t.status !== 'To Do')) status = 'In Progress';
  if (status === m.status) return;
  db.update('projects', projectId, (pp) => ({ ...pp, milestones: pp.milestones.map((x) => (x.id === milestoneId ? { ...x, status } : x)) }));
  if (status === 'Review') {
    addTimeline(projectId, `Milestone "${m.name}" reached - awaiting PM verification`, 'System', 'warning');
    notify(p.pmId, 'Milestone ready for review', `"${m.name}" on ${p.title} has all tasks completed.`, `/app/projects/${projectId}`, 'warning');
  }
}

export function createInvoice({ projectId, type, description, amount, crId = null, dueDays }) {
  const p = db.byId('projects', projectId);
  const days = Number(dueDays ?? setting('invoiceDueDays') ?? 14);
  const inv = db.insert('invoices', {
    id: db.nextId('invoices', 'INV'),
    projectId,
    projectTitle: p.title,
    clientId: p.clientId,
    type,
    description,
    amount: Math.round(Number(amount) * 100) / 100,
    crId,
    issuedAt: now(),
    dueDate: new Date(Date.now() + days * 864e5).toISOString().slice(0, 10),
    status: 'Unpaid',
    reminders: [],
  });
  notify(p.clientId, `New invoice ${inv.id}`, `${type} invoice of ${money(inv.amount)} for ${p.title}. Due ${inv.dueDate}.`, `/portal/billing`, 'info');
  return inv;
}

// Completed -> Closed once the final payment is settled AND feedback was submitted.
export function tryClose(projectId) {
  const p = db.byId('projects', projectId);
  if (!p || p.status !== 'Completed') return false;
  const fin = projectFinancials(projectId);
  const fb = db.find('feedback', (f) => f.projectId === projectId);
  if (fin.outstanding <= 0.01 && fb) {
    db.update('projects', projectId, { status: 'Closed', closedAt: now() });
    addTimeline(projectId, 'Final payment settled and feedback submitted - project closed', 'System', 'success');
    notify(p.clientId, 'Project closed', `${p.title} is now closed. Thank you for working with NovaTech!`, `/portal/projects/${projectId}`, 'success');
    notify(p.pmId, 'Project closed', `${p.title} has been closed.`, `/app/projects/${projectId}`, 'success');
    return true;
  }
  return false;
}

export function luhn(num) {
  let sum = 0;
  let dbl = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let d = parseInt(num[i], 10);
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

export function cardBrand(num) {
  if (/^4/.test(num)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(num)) return 'Mastercard';
  if (/^3[47]/.test(num)) return 'Amex';
  return 'Card';
}
