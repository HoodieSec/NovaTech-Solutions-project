// Shared chart styling (Recharts). Hex colours read well in both light and dark themes.
export const C = {
  cyan: '#22d3ee',
  indigo: '#6366f1',
  violet: '#a78bfa',
  green: '#34d399',
  amber: '#fbbf24',
  red: '#f87171',
  blue: '#60a5fa',
  slate: '#94a3b8',
};
export const STATUS_COLORS = {
  Submitted: C.blue, 'Proposal Pending': C.amber, Confirmed: C.violet, 'In Development': C.cyan, Completed: C.green, Closed: C.slate, Cancelled: C.red,
};
export const axis = { stroke: '#8592a6', fontSize: 11, tickLine: false, axisLine: false };
export const grid = { stroke: 'rgba(148,163,184,0.14)', vertical: false };
export const tooltip = {
  contentStyle: { background: 'var(--panel-solid)', border: '1px solid var(--border-strong)', borderRadius: 10, boxShadow: 'var(--shadow)', fontSize: 12, color: 'var(--text)' },
  labelStyle: { color: 'var(--text)', fontWeight: 600, marginBottom: 4 },
  itemStyle: { color: 'var(--text-2)' },
  cursor: { fill: 'rgba(148,163,184,0.08)' },
};
