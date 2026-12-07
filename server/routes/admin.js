// Management reports/analytics, administration (users, suppliers, RBAC, settings, logs) and notifications.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import * as db from '../lib/db.js';
import { authenticate, can } from '../lib/auth.js';
import { fail } from '../lib/http.js';
import { now, publicUser, notify, log } from '../lib/core.js';
import { computeAnalytics } from '../lib/analytics.js';
import { generateManagementReport } from '../lib/reports.js';
import { runAutomation, lastAutomationRun } from '../lib/automation.js';
import { PERMISSIONS, ROLE_LABELS, EMPLOYEE_ROLES } from '../lib/constants.js';

const r = Router();
r.use(authenticate);

// ============================================================ NOTIFICATIONS
r.get('/notifications', (req, res) => {
  res.json(db.where('notifications', (n) => n.userId === req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 40));
});
r.post('/notifications/read-all', (req, res) => {
  const rows = db.all('notifications');
  rows.forEach((n) => n.userId === req.user.id && (n.read = true));
  db.save('notifications', rows);
  res.json({ ok: true });
});
r.post('/notifications/:id/read', (req, res) => {
  const n = db.byId('notifications', req.params.id);
  if (n && n.userId === req.user.id) db.update('notifications', n.id, { read: true });
  res.json({ ok: true });
});

// ============================================================ MANAGEMENT
r.get('/analytics', can('report.view'), (req, res) => res.json(computeAnalytics()));

r.get('/feedback', can('feedback.view', 'report.view'), (req, res) => {
  res.json(db.all('feedback').sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

r.get('/reports', (req, res) => {
  let list = db.all('reports');
  if (req.user.role === 'client') list = list.filter((x) => x.clientId === req.user.id);
  else if (!req.user.permissions.includes('report.view')) fail(403, 'Access denied');
  res.json(list.map(({ data, ...rest }) => rest).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

r.get('/reports/:id', (req, res) => {
  const rep = db.byId('reports', req.params.id);
  if (!rep) fail(404, 'Report not found');
  const allowed = req.user.permissions.includes('report.view') || (req.user.role === 'client' && rep.clientId === req.user.id) || (rep.projectId && req.user.permissions.includes('project.manage'));
  if (!allowed) fail(403, 'Access denied');
  res.json(rep);
});

r.post('/reports', can('report.generate'), (req, res) => {
  const types = ['Executive Summary', 'Financial Report', 'Project Portfolio', 'Supplier Spend', 'Team Performance'];
  if (!types.includes(req.body.type)) fail(400, 'Unknown report type');
  const rep = generateManagementReport(req.body, req.user);
  log(req.user, 'Generated report', rep.id);
  res.status(201).json(rep);
});

r.delete('/reports/:id', can('report.generate'), (req, res) => {
  db.remove('reports', req.params.id);
  log(req.user, 'Deleted report', req.params.id);
  res.json({ ok: true });
});

// ============================================================ ADMIN
r.get('/admin/overview', can('admin.users', 'admin.settings'), (req, res) => {
  const users = db.all('users');
  res.json({
    usersByRole: Object.keys(ROLE_LABELS).map((role) => ({ role, label: ROLE_LABELS[role], count: users.filter((u) => u.role === role && u.status === 'active').length })),
    totalUsers: users.filter((u) => u.status === 'active').length,
    pendingSuppliers: users.filter((u) => u.role === 'supplier' && u.status === 'pending').length,
    inactiveUsers: users.filter((u) => u.status === 'inactive').length,
    dataFiles: ['users', 'projects', 'proposals', 'tasks', 'issues', 'teams', 'change_requests', 'meetings', 'invoices', 'client_payments', 'supplier_deliveries', 'supplier_statements', 'supplier_payments', 'feedback', 'reports', 'notifications', 'settings', 'permissions', 'activity_log', 'project_notes'].map((t) => ({ table: `${t}.txt`, records: db.all(t).length })),
    lastAutomation: lastAutomationRun(),
    recentActivity: db.all('activity_log').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8),
  });
});

r.get('/admin/users', can('admin.users'), (req, res) => {
  res.json(db.all('users').map(publicUser).sort((a, b) => a.id.localeCompare(b.id)));
});

r.post('/admin/users', can('admin.users'), (req, res) => {
  const { name, email, role, department, phone, password, age } = req.body;
  if (!name || !email || !role) fail(400, 'Name, email and role are required');
  if (!EMPLOYEE_ROLES.includes(role)) fail(400, 'Admins can create employee accounts only');
  const mail = String(email).trim().toLowerCase();
  if (db.find('users', (u) => u.email.toLowerCase() === mail)) fail(409, 'Email already in use');
  const u = db.insert('users', {
    id: db.nextId('users', 'EMP'),
    role,
    name,
    email: mail,
    password: bcrypt.hashSync(String(password || 'Demo@123'), 8),
    department: department || '',
    phone: phone || '',
    age: age ? Number(age) : undefined,
    status: 'active',
    createdAt: now(),
  });
  log(req.user, 'Created user', `${u.id} (${ROLE_LABELS[role]})`);
  res.status(201).json(publicUser(u));
});

r.put('/admin/users/:id', can('admin.users'), (req, res) => {
  const u = db.byId('users', req.params.id);
  if (!u) fail(404, 'User not found');
  const { name, role, department, phone, status } = req.body;
  if (u.id === req.user.id && (status && status !== 'active')) fail(400, 'You cannot deactivate your own account');
  const saved = db.update('users', u.id, { name: name ?? u.name, role: role ?? u.role, department: department ?? u.department, phone: phone ?? u.phone, status: status ?? u.status });
  log(req.user, 'Updated user', `${u.id}${role && role !== u.role ? ` role ${u.role} -> ${role}` : ''}${status && status !== u.status ? ` status -> ${status}` : ''}`);
  res.json(publicUser(saved));
});

r.post('/admin/users/:id/reset-password', can('admin.users'), (req, res) => {
  const u = db.byId('users', req.params.id);
  if (!u) fail(404, 'User not found');
  const pw = req.body.password || 'Demo@123';
  db.update('users', u.id, { password: bcrypt.hashSync(String(pw), 8) });
  log(req.user, 'Reset password', u.id);
  res.json({ ok: true });
});

r.get('/admin/suppliers', can('admin.suppliers'), (req, res) => {
  res.json(db.where('users', (u) => u.role === 'supplier').map(publicUser).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
});

r.post('/admin/suppliers/:id/decision', can('admin.suppliers'), (req, res) => {
  const u = db.byId('users', req.params.id);
  if (!u || u.role !== 'supplier') fail(404, 'Supplier not found');
  const approve = req.body.approve !== false;
  db.update('users', u.id, { status: approve ? 'active' : 'rejected', approvedBy: req.user.name, approvedAt: now(), decisionNote: req.body.note || '' });
  notify(u.id, approve ? 'Supplier account approved' : 'Supplier registration rejected', approve ? 'You can now sign in to the NovaTech supplier portal.' : req.body.note || '', '/app', approve ? 'success' : 'danger');
  log(req.user, approve ? 'Approved supplier' : 'Rejected supplier', u.id);
  res.json({ ok: true });
});

r.get('/admin/permissions', can('admin.permissions'), (req, res) => {
  res.json({ permissions: PERMISSIONS, roles: ROLE_LABELS, matrix: db.all('permissions') });
});

r.put('/admin/permissions', can('admin.permissions'), (req, res) => {
  const matrix = req.body.matrix;
  if (!Array.isArray(matrix)) fail(400, 'Invalid matrix');
  const valid = new Set(PERMISSIONS.map((p) => p.key));
  const rows = Object.keys(ROLE_LABELS).map((role) => {
    const row = matrix.find((m) => m.role === role);
    let perms = (row?.permissions || []).filter((p) => valid.has(p));
    if (role === 'administrator' && !perms.includes('admin.permissions')) perms.push('admin.permissions'); // lock-out protection
    return { id: role, role, permissions: perms };
  });
  db.save('permissions', rows);
  log(req.user, 'Updated role permissions');
  res.json(rows);
});

r.get('/admin/settings', can('admin.settings'), (req, res) => res.json(db.all('settings')));

r.put('/admin/settings', can('admin.settings'), (req, res) => {
  const rows = db.all('settings').map((s) => {
    if (!(s.key in req.body)) return s;
    let v = req.body[s.key];
    if (s.type === 'number') v = Number(v);
    if (s.type === 'boolean') v = v === true || v === 'true';
    return { ...s, value: v };
  });
  db.save('settings', rows);
  log(req.user, 'Updated system settings');
  res.json(rows);
});

r.post('/admin/automation/run', can('admin.settings'), (req, res) => {
  const result = runAutomation();
  log(req.user, 'Ran automation manually');
  res.json(result);
});

r.get('/admin/logs', can('admin.logs'), (req, res) => {
  res.json(db.all('activity_log').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 500));
});

export default r;
