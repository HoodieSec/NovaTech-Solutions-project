let currency = 'RM';
export const setCurrency = (c) => (currency = c || 'RM');

export function money(n, opts = {}) {
  const v = Number(n || 0);
  if (opts.compact && Math.abs(v) >= 1000) return `${currency} ${Number((v / 1000).toFixed(v >= 100000 ? 0 : 1))}k`;
  return `${currency} ${v.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtDate(d) {
  if (!d) return '—';
  const x = new Date(d.length === 10 ? d + 'T00:00:00' : d);
  return x.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fmtDateTime(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(d) {
  if (!d) return '';
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  if (days < 30) return `${days}d ago`;
  return fmtDate(d);
}

export function countdown(iso) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'expired';
  const h = Math.floor(ms / 36e5);
  const d = Math.floor(h / 24);
  if (d > 0) return `${d}d ${h % 24}h left`;
  const m = Math.floor((ms % 36e5) / 6e4);
  return `${h}h ${m}m left`;
}

export function daysUntil(date) {
  if (!date) return null;
  return Math.ceil((new Date(date.length === 10 ? date + 'T23:59:59' : date).getTime() - Date.now()) / 864e5);
}

export const ROLE_LABELS = {
  client: 'Client',
  project_manager: 'Project Manager',
  software_engineer: 'Software Engineer',
  finance_officer: 'Finance Officer',
  management: 'Management',
  administrator: 'Administrator',
  supplier: 'Supplier',
};
