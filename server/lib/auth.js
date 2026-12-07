import jwt from 'jsonwebtoken';
import * as db from './db.js';
import { publicUser } from './core.js';

export const SECRET = process.env.JWT_SECRET || 'novatech-prototype-secret-change-me';

export function sign(user) {
  return jwt.sign({ id: user.id, role: user.role }, SECRET, { expiresIn: '12h' });
}

export function permissionsFor(role) {
  const row = db.find('permissions', (r) => r.role === role);
  return row ? row.permissions : [];
}

export function sessionUser(u) {
  return { ...publicUser(u), permissions: permissionsFor(u.role) };
}

export function authenticate(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    const payload = jwt.verify(token, SECRET);
    const u = db.byId('users', payload.id);
    if (!u || u.status !== 'active') return res.status(401).json({ error: 'Account is not active' });
    req.user = sessionUser(u);
    next();
  } catch {
    res.status(401).json({ error: 'Session expired, please sign in again' });
  }
}

// RBAC guard: passes when the user holds ANY of the given permission keys.
export const can =
  (...perms) =>
  (req, res, next) =>
    perms.some((p) => req.user.permissions.includes(p))
      ? next()
      : res.status(403).json({ error: `Access denied - requires permission: ${perms.join(' or ')}` });
