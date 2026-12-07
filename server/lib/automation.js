// Automation engine - runs on server start and every N seconds.
//  1. Proposal reminders for clients (pending project confirmation)
//  2. Automatic cancellation when the response window expires
//  3. Overdue invoice detection
//  4. Automatic monthly supplier payment calculation & statements
import * as db from './db.js';
import { now, setting, notify, notifyRole, log, addTimeline, money } from './core.js';

let lastRun = null;
export const lastAutomationRun = () => lastRun;

function remaining(iso) {
  const ms = new Date(iso).getTime() - Date.now();
  const h = Math.max(0, Math.floor(ms / 36e5));
  return h >= 24 ? `${Math.floor(h / 24)} day(s) ${h % 24} hour(s)` : `${h} hour(s)`;
}

export function generateSupplierStatements() {
  const current = new Date().toISOString().slice(0, 7);
  const deliveries = db.all('supplier_deliveries');
  const due = deliveries.filter((d) => d.status === 'Confirmed' && !d.statementId && d.deliveredAt.slice(0, 7) < current);
  const groups = {};
  due.forEach((d) => {
    const k = `${d.supplierId}|${d.deliveredAt.slice(0, 7)}`;
    (groups[k] ||= []).push(d);
  });
  const created = [];
  Object.entries(groups).forEach(([k, items]) => {
    const [supplierId, period] = k.split('|');
    const supplier = db.byId('users', supplierId);
    const subtotal = items.reduce((s, d) => s + d.amount, 0);
    const [y, m] = period.split('-').map(Number);
    const stmt = db.insert('supplier_statements', {
      id: db.nextId('supplier_statements', 'STM'),
      supplierId,
      supplierName: supplier?.corporation || supplier?.name,
      period,
      lines: items.map((d) => ({ deliveryId: d.id, item: d.item, quantity: d.quantity, unitPrice: d.unitPrice, amount: d.amount, date: d.deliveredAt })),
      subtotal,
      total: subtotal,
      generatedAt: now(),
      dueDate: new Date(Date.UTC(y, m, 15)).toISOString().slice(0, 10),
      status: 'Issued',
    });
    items.forEach((d) => (d.statementId = stmt.id));
    created.push(stmt);
    notify(supplierId, `Monthly statement ${stmt.id}`, `Your ${period} payment statement totalling ${money(stmt.total)} has been generated.`, '/app/statements', 'success');
  });
  if (created.length) {
    db.save('supplier_deliveries', deliveries);
    notifyRole('finance_officer', 'Supplier statements generated', `${created.length} monthly supplier statement(s) were calculated automatically.`, '/app/supplier-ledger', 'info');
  }
  return created;
}

export function runAutomation() {
  const result = { reminders: 0, cancelled: 0, overdue: 0, statements: 0 };
  const interval = Number(setting('reminderIntervalHours') || 24) * 36e5;

  // 1 + 2. Proposal reminders and timeout cancellation
  db.where('proposals', (x) => x.status === 'Pending').forEach((prop) => {
    const p = db.byId('projects', prop.projectId);
    if (!p) return;
    if (new Date(prop.expiresAt).getTime() <= Date.now()) {
      db.update('proposals', prop.id, { status: 'Expired' });
      db.update('projects', p.id, { status: 'Cancelled', cancelledAt: now(), cancelReason: 'Proposal response timeout expired' });
      addTimeline(p.id, `Proposal ${prop.id} expired without a response - project cancelled automatically`, 'Automation Engine', 'danger');
      notify(p.clientId, 'Project request cancelled', `The proposal for "${p.title}" expired without a response.`, `/portal/projects/${p.id}`, 'danger');
      notify(p.pmId, 'Proposal expired', `${p.title}: client did not respond in time. Project cancelled.`, `/app/projects/${p.id}`, 'danger');
      result.cancelled++;
      return;
    }
    const last = prop.remindersSent?.length ? prop.remindersSent[prop.remindersSent.length - 1] : prop.sentAt;
    if (Date.now() - new Date(last).getTime() >= interval) {
      db.update('proposals', prop.id, (x) => ({ ...x, remindersSent: [...(x.remindersSent || []), now()] }));
      notify(p.clientId, 'Reminder: proposal awaiting your approval', `"${p.title}" proposal expires in ${remaining(prop.expiresAt)}. Please approve to avoid automatic cancellation.`, `/portal/projects/${p.id}`, 'warning');
      result.reminders++;
    }
  });

  // 3. Overdue invoices
  const today = new Date().toISOString().slice(0, 10);
  db.where('invoices', (i) => i.status === 'Unpaid' && i.dueDate < today).forEach((i) => {
    db.update('invoices', i.id, { status: 'Overdue' });
    notify(i.clientId, `Invoice ${i.id} is overdue`, `${money(i.amount)} for ${i.projectTitle} was due on ${i.dueDate}.`, '/portal/billing', 'danger');
    notifyRole('finance_officer', `Invoice ${i.id} overdue`, `${i.projectTitle} - ${money(i.amount)}`, '/app/invoices', 'warning');
    result.overdue++;
  });

  // 4. Monthly supplier statements
  result.statements = generateSupplierStatements().length;

  lastRun = { at: now(), ...result };
  if (result.reminders || result.cancelled || result.overdue || result.statements) {
    log(null, 'Automation run', `reminders=${result.reminders}, cancelled=${result.cancelled}, overdue=${result.overdue}, statements=${result.statements}`);
  }
  return lastRun;
}
