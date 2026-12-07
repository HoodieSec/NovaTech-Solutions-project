// Live management analytics - computed on demand from the .txt data files.
import * as db from './db.js';
import { projectFinancials, projectSummary } from './core.js';

const STATUSES = ['Submitted', 'Proposal Pending', 'Confirmed', 'In Development', 'Completed', 'Closed', 'Cancelled'];

function lastMonths(n) {
  const out = [];
  const d = new Date();
  d.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    const key = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
    out.push({ key, label: x.toLocaleString('en', { month: 'short' }) + ' ' + String(x.getFullYear()).slice(2) });
  }
  return out;
}

export function computeAnalytics() {
  const projects = db.all('projects');
  const payments = db.where('client_payments', (p) => p.status === 'Verified');
  const statements = db.all('supplier_statements');
  const feedback = db.all('feedback');
  const tasks = db.all('tasks');
  const users = db.all('users');
  const proposals = db.all('proposals');
  const crs = db.all('change_requests');

  const sum = (arr, f) => arr.reduce((s, x) => s + Number(f(x) || 0), 0);

  const live = projects.filter((p) => p.status !== 'Cancelled');
  const fins = live.map((p) => ({ p, f: projectFinancials(p.id) }));

  const months = lastMonths(6).map((m) => ({
    month: m.label,
    revenue: sum(payments.filter((p) => (p.verifiedAt || p.paidAt).slice(0, 7) === m.key), (p) => p.amount),
    supplierCost: sum(statements.filter((s) => s.period === m.key), (s) => s.total),
  }));

  const engineers = users.filter((u) => u.role === 'software_engineer' && u.status === 'active');
  const teamWorkload = engineers.map((e) => {
    const mine = tasks.filter((t) => t.assigneeId === e.id);
    const open = mine.filter((t) => t.status !== 'Done');
    return {
      name: e.name.split(' ')[0],
      fullName: e.name,
      open: open.length,
      done: mine.length - open.length,
      avgProgress: open.length ? Math.round(sum(open, (t) => t.progress) / open.length) : 0,
    };
  });

  const ratings = feedback.map((f) => Number(f.rating));
  const finished = projects.filter((p) => ['Completed', 'Closed'].includes(p.status)).length;
  const decided = projects.filter((p) => p.status !== 'Submitted' && p.status !== 'Proposal Pending').length;
  const doneTasks = tasks.filter((t) => t.status === 'Done');
  const onTime = doneTasks.filter((t) => !t.completedAt || !t.deadline || t.completedAt.slice(0, 10) <= t.deadline).length;

  return {
    generatedAt: new Date().toISOString(),
    kpis: {
      revenueCollected: sum(payments, (p) => p.amount),
      outstandingReceivables: sum(fins, (x) => x.f.outstanding),
      contractValue: sum(fins, (x) => x.f.total),
      pipelineValue: sum(proposals.filter((p) => p.status === 'Pending'), (p) => p.cost),
      supplierSpend: sum(statements, (s) => s.total),
      supplierUnpaid: sum(statements.filter((s) => s.status !== 'Paid'), (s) => s.total),
      activeProjects: projects.filter((p) => ['Confirmed', 'In Development'].includes(p.status)).length,
      totalProjects: projects.length,
      completionRate: decided ? Math.round((finished / decided) * 100) : 0,
      avgRating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : 0,
      feedbackCount: ratings.length,
      onTimeRate: doneTasks.length ? Math.round((onTime / doneTasks.length) * 100) : 100,
      openChangeRequests: crs.filter((c) => ['Submitted', 'Awaiting Client Approval'].includes(c.status)).length,
      approvedChangeValue: sum(crs.filter((c) => c.isPaid && ['Approved', 'Implemented'].includes(c.status)), (c) => c.additionalCost),
      clients: users.filter((u) => u.role === 'client').length,
      suppliers: users.filter((u) => u.role === 'supplier' && u.status === 'active').length,
    },
    monthly: months,
    projectsByStatus: STATUSES.map((s) => ({ status: s, count: projects.filter((p) => p.status === s).length })),
    teamWorkload,
    projectHealth: fins
      .filter(({ p }) => !['Submitted'].includes(p.status))
      .map(({ p, f }) => {
        const s = projectSummary(p);
        return {
          id: p.id,
          title: p.title,
          client: s.clientCorporation || s.clientName,
          status: p.status,
          progress: s.progress,
          total: f.total,
          paid: f.paid,
          outstanding: f.outstanding,
          paidPercent: f.paidPercent,
          deadline: p.schedule?.endDate || p.desiredDeadline || '',
        };
      }),
    supplierBreakdown: users
      .filter((u) => u.role === 'supplier' && u.status === 'active')
      .map((u) => ({
        name: u.corporation || u.name,
        total: sum(statements.filter((s) => s.supplierId === u.id), (s) => s.total),
        unpaid: sum(statements.filter((s) => s.supplierId === u.id && s.status !== 'Paid'), (s) => s.total),
      })),
  };
}
