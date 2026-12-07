// Invoices, client payments (mock card gateway), supplier deliveries & monthly statements.
import { Router } from 'express';
import * as db from '../lib/db.js';
import { authenticate, can } from '../lib/auth.js';
import { fail } from '../lib/http.js';
import { now, money, notify, notifyRole, log, addTimeline, createInvoice, tryClose, luhn, cardBrand, contact } from '../lib/core.js';
import { generateSupplierStatements } from '../lib/automation.js';

const r = Router();
r.use(authenticate);

const isFinance = (u) => u.permissions.includes('payment.process') || u.permissions.includes('invoice.manage');

// ============================================================ INVOICES
r.get('/invoices', (req, res) => {
  let list = db.all('invoices');
  if (req.user.role === 'client') list = list.filter((i) => i.clientId === req.user.id);
  else if (!isFinance(req.user) && !req.user.permissions.includes('report.view')) fail(403, 'Access denied');
  res.json(list.map((i) => ({ ...i, clientName: contact(i.clientId)?.corporation || contact(i.clientId)?.name })).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)));
});

r.post('/invoices', can('invoice.manage'), (req, res) => {
  const { projectId, type, description, amount, dueDays } = req.body;
  const p = db.byId('projects', projectId);
  if (!p) fail(404, 'Project not found');
  if (!(Number(amount) > 0)) fail(400, 'Amount must be positive');
  const inv = createInvoice({ projectId, type: type || 'Milestone', description: description || 'Progress billing', amount, dueDays });
  addTimeline(projectId, `Invoice ${inv.id} (${money(inv.amount)}) issued by Finance`, req.user.name);
  log(req.user, 'Issued invoice', inv.id);
  res.status(201).json(inv);
});

r.post('/invoices/:id/remind', can('invoice.manage'), (req, res) => {
  const i = db.byId('invoices', req.params.id);
  if (!i) fail(404, 'Invoice not found');
  db.update('invoices', i.id, (x) => ({ ...x, reminders: [...(x.reminders || []), now()] }));
  notify(i.clientId, `Payment reminder: ${i.id}`, `${money(i.amount)} for ${i.projectTitle} is due ${i.dueDate}.`, '/portal/billing', 'warning');
  log(req.user, 'Sent invoice reminder', i.id);
  res.json({ ok: true });
});

// Client pays an invoice through the mock card gateway. Only brand + last 4 digits are stored.
r.post('/invoices/:id/pay', can('payment.make'), (req, res) => {
  const i = db.byId('invoices', req.params.id);
  if (!i || i.clientId !== req.user.id) fail(404, 'Invoice not found');
  if (!['Unpaid', 'Overdue'].includes(i.status)) fail(400, `Invoice is already ${i.status.toLowerCase()}`);
  const number = String(req.body.cardNumber || '').replace(/\D/g, '');
  const { cardholder, expiry, cvv } = req.body;
  if (!cardholder) fail(400, 'Cardholder name is required');
  if (number.length < 13 || number.length > 19 || !luhn(number)) fail(400, 'Card number is invalid');
  const [mm, yy] = String(expiry || '').split('/').map((s) => parseInt(s, 10));
  if (!mm || mm > 12 || !yy || new Date(2000 + yy, mm, 1) <= new Date()) fail(400, 'Card has expired or expiry is invalid');
  if (!/^\d{3,4}$/.test(String(cvv || ''))) fail(400, 'CVV is invalid');
  if (number.endsWith('0002')) fail(402, 'Card declined by issuer (test decline card)');

  const pay = db.insert('client_payments', {
    id: db.nextId('client_payments', 'PAY'),
    invoiceId: i.id,
    projectId: i.projectId,
    projectTitle: i.projectTitle,
    clientId: req.user.id,
    clientName: req.user.name,
    amount: i.amount,
    method: 'Card',
    cardBrand: cardBrand(number),
    cardLast4: number.slice(-4),
    cardholder,
    reference: `TXN-${Date.now().toString(36).toUpperCase()}`,
    status: 'Pending Verification',
    paidAt: now(),
  });
  db.update('invoices', i.id, { status: 'Processing', paymentId: pay.id });
  addTimeline(i.projectId, `Payment ${pay.id} of ${money(pay.amount)} received for ${i.id} - pending verification`, req.user.name, 'info');
  notifyRole('finance_officer', 'Payment awaiting verification', `${req.user.name} paid ${money(pay.amount)} for ${i.id}.`, '/app/payments', 'warning');
  log(req.user, 'Made payment', `${pay.id} for ${i.id}`);
  res.status(201).json(pay);
});

// ============================================================ PAYMENTS
r.get('/payments', (req, res) => {
  let list = db.all('client_payments');
  if (req.user.role === 'client') list = list.filter((p) => p.clientId === req.user.id);
  else if (!isFinance(req.user)) fail(403, 'Access denied');
  res.json(list.sort((a, b) => b.paidAt.localeCompare(a.paidAt)));
});

// Finance Officer: Process Payment (verify & send confirmation)
r.post('/payments/:id/verify', can('payment.process'), (req, res) => {
  const pay = db.byId('client_payments', req.params.id);
  if (!pay) fail(404, 'Payment not found');
  if (pay.status !== 'Pending Verification') fail(400, 'Payment already processed');
  const approve = req.body.approve !== false;
  const inv = db.byId('invoices', pay.invoiceId);
  const p = db.byId('projects', pay.projectId);
  db.update('client_payments', pay.id, { status: approve ? 'Verified' : 'Rejected', verifiedBy: req.user.name, verifiedAt: now(), note: req.body.note || '' });
  db.update('invoices', inv.id, { status: approve ? 'Paid' : inv.dueDate < now().slice(0, 10) ? 'Overdue' : 'Unpaid', paidAt: approve ? now() : undefined });

  if (approve) {
    notify(pay.clientId, 'Payment confirmed', `Receipt ${pay.reference}: ${money(pay.amount)} for ${inv.id} has been verified. Thank you!`, '/portal/billing', 'success');
    addTimeline(p.id, `Payment ${pay.id} verified by Finance (${money(pay.amount)})`, req.user.name, 'success');
    if (inv.type === 'Deposit' && p.status === 'Proposal Pending') {
      db.update('projects', p.id, { status: 'Confirmed', confirmedAt: now() });
      addTimeline(p.id, 'Initial deposit settled - project confirmed', 'System', 'success');
      notify(p.pmId, 'Project confirmed', `${p.title}: deposit received. Assign a team and schedule.`, `/app/projects/${p.id}`, 'success');
      notify(p.clientId, 'Project confirmed', `${p.title} is confirmed. Your project manager will assign the team shortly.`, `/portal/projects/${p.id}`, 'success');
    }
    tryClose(p.id);
  } else {
    notify(pay.clientId, 'Payment could not be verified', `${pay.id}: ${req.body.note || 'Please retry or contact finance.'}`, '/portal/billing', 'danger');
  }
  log(req.user, approve ? 'Verified payment' : 'Rejected payment', pay.id);
  res.json({ ok: true });
});

r.get('/summary', can('payment.process', 'invoice.manage'), (req, res) => {
  const inv = db.all('invoices');
  const pays = db.all('client_payments');
  const stm = db.all('supplier_statements');
  const month = now().slice(0, 7);
  const sum = (a) => a.reduce((s, x) => s + Number(x.amount ?? x.total ?? 0), 0);
  res.json({
    pendingVerification: pays.filter((p) => p.status === 'Pending Verification').length,
    pendingVerificationAmount: sum(pays.filter((p) => p.status === 'Pending Verification')),
    receivables: sum(inv.filter((i) => ['Unpaid', 'Overdue', 'Processing'].includes(i.status))),
    overdue: sum(inv.filter((i) => i.status === 'Overdue')),
    overdueCount: inv.filter((i) => i.status === 'Overdue').length,
    collectedThisMonth: sum(pays.filter((p) => p.status === 'Verified' && (p.verifiedAt || '').slice(0, 7) === month)),
    supplierPayable: stm.filter((s) => s.status !== 'Paid').reduce((s, x) => s + x.total, 0),
    pendingDeliveries: db.where('supplier_deliveries', (d) => d.status === 'Pending').length,
  });
});

// ============================================================ SUPPLIERS
r.get('/supplier/deliveries', can('supplier.portal', 'supplier.finance'), (req, res) => {
  let list = db.all('supplier_deliveries');
  if (req.user.role === 'supplier') list = list.filter((d) => d.supplierId === req.user.id);
  res.json(list.sort((a, b) => b.deliveredAt.localeCompare(a.deliveredAt)));
});

r.post('/supplier/deliveries', can('supplier.portal'), (req, res) => {
  const { item, description, quantity, unitPrice, deliveredAt, reference } = req.body;
  if (!item || !(Number(quantity) > 0) || !(Number(unitPrice) > 0)) fail(400, 'Item, quantity and unit price are required');
  const d = db.insert('supplier_deliveries', {
    id: db.nextId('supplier_deliveries', 'DLV'),
    supplierId: req.user.id,
    supplierName: req.user.corporation || req.user.name,
    item,
    description: description || '',
    reference: reference || '',
    quantity: Number(quantity),
    unitPrice: Number(unitPrice),
    amount: Math.round(Number(quantity) * Number(unitPrice) * 100) / 100,
    deliveredAt: deliveredAt || now().slice(0, 10),
    status: 'Pending',
    statementId: null,
    createdAt: now(),
  });
  notifyRole('finance_officer', 'Supplier delivery submitted', `${d.supplierName}: ${d.item} (${money(d.amount)})`, '/app/supplier-ledger', 'info');
  log(req.user, 'Submitted delivery record', d.id);
  res.status(201).json(d);
});

r.post('/supplier/deliveries/:id/review', can('supplier.finance'), (req, res) => {
  const d = db.byId('supplier_deliveries', req.params.id);
  if (!d || d.status !== 'Pending') fail(400, 'Delivery not pending');
  const approve = req.body.approve !== false;
  const saved = db.update('supplier_deliveries', d.id, { status: approve ? 'Confirmed' : 'Rejected', reviewedBy: req.user.name, reviewedAt: now(), note: req.body.note || '' });
  notify(d.supplierId, `Delivery ${approve ? 'confirmed' : 'rejected'}`, `${d.item} (${money(d.amount)})`, '/app/deliveries', approve ? 'success' : 'danger');
  log(req.user, approve ? 'Confirmed supplier delivery' : 'Rejected supplier delivery', d.id);
  res.json(saved);
});

r.get('/supplier/statements', can('supplier.portal', 'supplier.finance'), (req, res) => {
  let list = db.all('supplier_statements');
  if (req.user.role === 'supplier') list = list.filter((s) => s.supplierId === req.user.id);
  res.json(list.sort((a, b) => b.period.localeCompare(a.period) || a.supplierName.localeCompare(b.supplierName)));
});

r.post('/supplier/statements/run', can('supplier.finance'), (req, res) => {
  const created = generateSupplierStatements();
  log(req.user, 'Ran monthly supplier calculation', `${created.length} statement(s)`);
  res.json({ created: created.length });
});

r.post('/supplier/statements/:id/pay', can('supplier.finance'), (req, res) => {
  const s = db.byId('supplier_statements', req.params.id);
  if (!s || s.status === 'Paid') fail(400, 'Statement not payable');
  const reference = req.body.reference || `BT-${Date.now().toString(36).toUpperCase()}`;
  db.update('supplier_statements', s.id, { status: 'Paid', paidAt: now(), reference, paidBy: req.user.name });
  db.insert('supplier_payments', { id: db.nextId('supplier_payments', 'SPAY'), statementId: s.id, supplierId: s.supplierId, period: s.period, amount: s.total, reference, paidAt: now(), paidBy: req.user.name });
  notify(s.supplierId, 'Payment released', `${money(s.total)} for statement ${s.id} (${s.period}). Ref ${reference}.`, '/app/statements', 'success');
  log(req.user, 'Paid supplier statement', s.id);
  res.json({ ok: true });
});

r.get('/supplier/summary', can('supplier.portal'), (req, res) => {
  const me = req.user.id;
  const month = now().slice(0, 7);
  const dl = db.where('supplier_deliveries', (d) => d.supplierId === me);
  const st = db.where('supplier_statements', (s) => s.supplierId === me);
  const year = now().slice(0, 4);
  res.json({
    currentMonthAccrued: dl.filter((d) => d.deliveredAt.slice(0, 7) === month && d.status === 'Confirmed').reduce((s, d) => s + d.amount, 0),
    currentMonthPending: dl.filter((d) => d.deliveredAt.slice(0, 7) === month && d.status === 'Pending').reduce((s, d) => s + d.amount, 0),
    outstanding: st.filter((s) => s.status !== 'Paid').reduce((s, x) => s + x.total, 0),
    paidYtd: st.filter((s) => s.status === 'Paid' && (s.paidAt || '').startsWith(year)).reduce((s, x) => s + x.total, 0),
    pendingDeliveries: dl.filter((d) => d.status === 'Pending').length,
    monthly: st.map((s) => ({ period: s.period, total: s.total, status: s.status })).sort((a, b) => a.period.localeCompare(b.period)),
  });
});

export default r;
