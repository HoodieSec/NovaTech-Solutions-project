import { Router } from 'express';
import bcrypt from 'bcryptjs';
import * as db from '../lib/db.js';
import { authenticate, sign, sessionUser } from '../lib/auth.js';
import { fail } from '../lib/http.js';
import { now, setting, log, notifyRole } from '../lib/core.js';

const r = Router();

r.get('/public-settings', (req, res) => {
  res.json({
    companyName: setting('companyName'),
    currency: setting('currency'),
    maintenanceBanner: setting('maintenanceBanner'),
    allowCustomerRegistration: setting('allowCustomerRegistration'),
    allowSupplierRegistration: setting('allowSupplierRegistration'),
  });
});

r.post('/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const u = db.find('users', (x) => x.email.toLowerCase() === email);
  if (!u || !bcrypt.compareSync(String(req.body.password || ''), u.password)) fail(401, 'Invalid email or password');
  if (u.status === 'pending') fail(403, 'Your supplier registration is awaiting administrator approval.');
  if (u.status === 'rejected') fail(403, 'Your registration was not approved. Please contact NovaTech.');
  if (u.status !== 'active') fail(403, 'This account has been deactivated.');
  db.update('users', u.id, { lastLogin: now() });
  log(u, 'Signed in');
  res.json({ token: sign(u), user: sessionUser(u) });
});

r.post('/register', (req, res) => {
  const { type, name, email, password, phone, corporation, address, itemsSupplied } = req.body;
  if (!['client', 'supplier'].includes(type)) fail(400, 'Unknown registration type');
  if (type === 'client' && !setting('allowCustomerRegistration')) fail(403, 'Customer registration is currently disabled');
  if (type === 'supplier' && !setting('allowSupplierRegistration')) fail(403, 'Supplier registration is currently disabled');
  if (!name || !email || !password || !corporation) fail(400, 'Name, company, email and password are required');
  if (String(password).length < 6) fail(400, 'Password must be at least 6 characters');
  const mail = String(email).trim().toLowerCase();
  if (db.find('users', (x) => x.email.toLowerCase() === mail)) fail(409, 'An account with this email already exists');

  const user = db.insert('users', {
    id: db.nextId('users', type === 'client' ? 'CLI' : 'SUP'),
    role: type,
    name: String(name).trim(),
    email: mail,
    password: bcrypt.hashSync(String(password), 8),
    phone: phone || '',
    corporation: corporation || '',
    address: address || '',
    itemsSupplied: type === 'supplier' ? (Array.isArray(itemsSupplied) ? itemsSupplied : String(itemsSupplied || '').split(',').map((s) => s.trim()).filter(Boolean)) : undefined,
    status: type === 'client' ? 'active' : 'pending',
    createdAt: now(),
  });
  log(user, type === 'client' ? 'Registered as customer' : 'Submitted supplier registration', user.id);
  if (type === 'supplier') {
    notifyRole('administrator', 'New supplier registration', `${user.corporation} is awaiting approval.`, '/app/supplier-approvals', 'warning');
    return res.status(201).json({ pending: true, message: 'Registration received. An administrator will review your supplier account.' });
  }
  res.status(201).json({ token: sign(user), user: sessionUser(user) });
});

r.get('/me', authenticate, (req, res) => res.json(req.user));

r.put('/me', authenticate, (req, res) => {
  const { name, phone, address, currentPassword, newPassword } = req.body;
  const u = db.byId('users', req.user.id);
  const patch = {};
  if (name) patch.name = name;
  if (phone !== undefined) patch.phone = phone;
  if (address !== undefined) patch.address = address;
  if (newPassword) {
    if (!bcrypt.compareSync(String(currentPassword || ''), u.password)) fail(400, 'Current password is incorrect');
    patch.password = bcrypt.hashSync(String(newPassword), 8);
  }
  const updated = db.update('users', u.id, patch);
  res.json(sessionUser(updated));
});

export default r;
