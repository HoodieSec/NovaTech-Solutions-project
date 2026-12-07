import * as db from './db.js';
import { now, projectFinancials, projectSummary, contact, notify, notifyRole } from './core.js';
import { computeAnalytics } from './analytics.js';

// Automatic final report with detailed budget tracking (generated when the client accepts the final product).
export function generateFinalReport(projectId, by = { id: 'SYSTEM', name: 'Automation Engine' }) {
  const p = db.byId('projects', projectId);
  const existing = db.find('reports', (r) => r.projectId === projectId && r.type === 'Final Project Report');
  if (existing) db.remove('reports', existing.id);

  const tasks = db.where('tasks', (t) => t.projectId === projectId);
  const proposal = db.find('proposals', (x) => x.projectId === projectId && x.status === 'Approved');
  const crs = db.where('change_requests', (c) => c.projectId === projectId);
  const invoices = db.where('invoices', (i) => i.projectId === projectId);
  const payments = db.where('client_payments', (x) => x.projectId === projectId);
  const s = projectSummary(p);

  const report = db.insert('reports', {
    id: db.nextId('reports', 'RPT'),
    type: 'Final Project Report',
    title: `Final Report - ${p.title}`,
    projectId,
    clientId: p.clientId,
    period: `${p.schedule?.startDate || p.createdAt.slice(0, 10)} to ${(p.completedAt || now()).slice(0, 10)}`,
    generatedBy: by.id,
    generatedByName: by.name,
    createdAt: now(),
    data: {
      project: { id: p.id, title: p.title, description: p.description, category: p.category, status: p.status, team: s.teamName, startDate: p.schedule?.startDate, endDate: p.schedule?.endDate, completedAt: p.completedAt },
      client: contact(p.clientId),
      pm: contact(p.pmId),
      proposal: proposal ? { id: proposal.id, cost: proposal.cost, depositPercent: proposal.depositPercent, timelineWeeks: proposal.timelineWeeks, scope: proposal.scope, deliverables: proposal.deliverables } : null,
      milestones: (p.milestones || []).map((m) => ({ name: m.name, dueDate: m.dueDate, status: m.status, achievedAt: m.achievedAt })),
      tasks: { total: tasks.length, done: tasks.filter((t) => t.status === 'Done').length },
      changeRequests: crs.map((c) => ({ id: c.id, title: c.title, status: c.status, isPaid: c.isPaid, additionalCost: c.additionalCost || 0 })),
      invoices: invoices.map((i) => ({ id: i.id, type: i.type, description: i.description, amount: i.amount, status: i.status, issuedAt: i.issuedAt, dueDate: i.dueDate })),
      payments: payments.map((x) => ({ id: x.id, invoiceId: x.invoiceId, amount: x.amount, method: x.method, status: x.status, paidAt: x.paidAt })),
      financials: projectFinancials(projectId),
    },
  });
  notify(p.clientId, 'Final project report available', `Your final report for ${p.title} with full budget breakdown is ready.`, `/portal/reports/${report.id}`, 'success');
  notifyRole('management', 'Final project report generated', `${p.title} final report is available.`, `/app/reports/${report.id}`, 'info');
  return report;
}

export function generateManagementReport({ type, title, notes }, user) {
  const a = computeAnalytics();
  const data = { kpis: a.kpis, notes: notes || '' };
  if (type === 'Executive Summary') Object.assign(data, { monthly: a.monthly, projectsByStatus: a.projectsByStatus, projectHealth: a.projectHealth });
  if (type === 'Financial Report') Object.assign(data, { monthly: a.monthly, projectHealth: a.projectHealth, supplierBreakdown: a.supplierBreakdown });
  if (type === 'Project Portfolio') Object.assign(data, { projectsByStatus: a.projectsByStatus, projectHealth: a.projectHealth, teamWorkload: a.teamWorkload });
  if (type === 'Supplier Spend') Object.assign(data, { monthly: a.monthly, supplierBreakdown: a.supplierBreakdown });
  if (type === 'Team Performance') Object.assign(data, { teamWorkload: a.teamWorkload });
  const d = new Date();
  return db.insert('reports', {
    id: db.nextId('reports', 'RPT'),
    type,
    title: title || `${type} - ${d.toLocaleString('en', { month: 'long', year: 'numeric' })}`,
    projectId: null,
    clientId: null,
    period: `As at ${d.toISOString().slice(0, 10)}`,
    generatedBy: user.id,
    generatedByName: user.name,
    createdAt: now(),
    data,
  });
}
