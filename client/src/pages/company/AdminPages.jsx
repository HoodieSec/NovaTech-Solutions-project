import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from 'recharts';
import {
  LayoutDashboard, Users, UserCheck, KeyRound, Settings2, ScrollText, Plus, Pencil, RotateCcw, CheckCircle2, XCircle, Search, Save, Zap, Database, Building2, ShieldAlert,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi, useAction } from '../../lib/hooks.js';
import { useAuth, useToast } from '../../context/AppContext.jsx';
import { fmtDate, fmtDateTime, timeAgo, ROLE_LABELS } from '../../lib/format.js';
import { PageHeader, Card, Stat, Badge, Button, Loader, Empty, Modal, Field, Avatar, Tabs } from '../../components/ui.jsx';
import { C, axis, grid, tooltip } from '../../components/charts.js';

const ROLE_COLORS = [C.blue, C.cyan, C.indigo, C.green, C.violet, C.amber, C.red];

export function AdminDashboard() {
  const nav = useNavigate();
  const toast = useToast();
  const { data, loading, reload } = useApi('/admin/overview', { poll: 20000 });
  const [run, busy] = useAction(toast);
  if (loading || !data) return <Loader />;
  const runAuto = async () => {
    const r = await run(() => api.post('/admin/automation/run'));
    if (r) toast.success('Automation executed', `Reminders ${r.reminders} · cancelled ${r.cancelled} · overdue ${r.overdue} · statements ${r.statements}`);
    reload();
  };
  return (
    <>
      <PageHeader eyebrow="Administrator" icon={LayoutDashboard} title="Admin console" subtitle="Users, supplier approvals, role-based access and system configuration." actions={<Button icon={Zap} loading={busy} onClick={runAuto}>Run automation now</Button>} />
      <div className="grid g-4">
        <Stat label="Active users" value={data.totalUsers} icon={Users} tone="cyan" hint={`${data.inactiveUsers} inactive`} />
        <Stat label="Pending supplier approvals" value={data.pendingSuppliers} icon={UserCheck} tone={data.pendingSuppliers ? 'amber' : 'green'} hint="Online registrations" delay={0.05} />
        <Stat label="Data files" value={data.dataFiles.length} icon={Database} tone="violet" hint={`${data.dataFiles.reduce((s, f) => s + f.records, 0)} records in .txt storage`} delay={0.1} />
        <Stat label="Automation engine" value={data.lastAutomation ? timeAgo(data.lastAutomation.at) : '—'} icon={Zap} tone="green" hint="Reminders, expiry, statements" delay={0.15} />
      </div>
      {data.pendingSuppliers > 0 && (
        <motion.div className="alert mt" style={{ '--tone': 'var(--warning)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <span className="ic"><UserCheck size={19} /></span>
          <div style={{ flex: 1 }}><div className="t">{data.pendingSuppliers} supplier registration(s) awaiting approval</div><div className="m">Suppliers cannot sign in until approved.</div></div>
          <Button size="sm" onClick={() => nav('/app/supplier-approvals')}>Review</Button>
        </motion.div>
      )}
      <div className="grid g-main mt">
        <Card title="Users by role" icon={Users}>
          <div style={{ height: 250 }}>
            <ResponsiveContainer>
              <BarChart data={data.usersByRole}>
                <CartesianGrid {...grid} />
                <XAxis dataKey="label" {...axis} interval={0} tick={{ fontSize: 10.5, fill: '#8592a6' }} />
                <YAxis allowDecimals={false} {...axis} width={28} />
                <Tooltip {...tooltip} />
                <Bar dataKey="count" name="Users" radius={[6, 6, 0, 0]} barSize={34}>{data.usersByRole.map((r, i) => <Cell key={r.role} fill={ROLE_COLORS[i % ROLE_COLORS.length]} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Recent activity" icon={ScrollText} actions={<Button size="sm" variant="ghost" onClick={() => nav('/app/activity')}>Full log</Button>}>
          {data.recentActivity.map((l) => (
            <div key={l.id} className="list-item">
              <Avatar name={l.userName} size={30} />
              <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 600, fontSize: 13 }}>{l.action}</div><div className="small muted">{l.userName} · {l.detail}</div></div>
              <span className="small muted">{timeAgo(l.at)}</span>
            </div>
          ))}
        </Card>
      </div>
      <Card className="mt" title="Flat-file data store" subtitle="server/data/*.txt · one JSON record per line" icon={Database}>
        <div className="grid g-4" style={{ gap: 10 }}>
          {data.dataFiles.map((f) => (
            <div key={f.table} className="row between" style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--panel-2)' }}>
              <span className="mono small">{f.table}</span><b>{f.records}</b>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}

const EMP_ROLES = ['project_manager', 'software_engineer', 'finance_officer', 'management', 'administrator'];

export function UsersPage() {
  const toast = useToast();
  const { user: me } = useAuth();
  const { data, loading, reload } = useApi('/admin/users');
  const [run, busy] = useAction(toast);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [edit, setEdit] = useState(null);
  if (loading) return <Loader />;
  const list = (data || []).filter((u) => (!role || u.role === role) && (!q || `${u.name} ${u.email} ${u.id} ${u.corporation || ''}`.toLowerCase().includes(q.toLowerCase())));
  const save = async () => {
    const body = { name: edit.name, email: edit.email, role: edit.role, department: edit.department, phone: edit.phone, status: edit.status, password: edit.password, age: edit.age };
    const ok = await run(() => (edit.id ? api.put(`/admin/users/${edit.id}`, body) : api.post('/admin/users', body)), edit.id ? 'User updated' : 'Employee account created');
    if (ok) { setEdit(null); reload(); }
  };
  return (
    <>
      <PageHeader eyebrow="Manage users & permissions" icon={Users} title="Users" subtitle="Create employee accounts, change roles and deactivate access." actions={<Button icon={Plus} onClick={() => setEdit({ name: '', email: '', role: 'software_engineer', department: '', phone: '', password: 'Demo@123', status: 'active' })}>Add employee</Button>} />
      <div className="row wrap between mb">
        <select className="select" style={{ width: 220 }} value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">All roles</option>
          {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <div className="input-icon" style={{ width: 280 }}><Search size={15} /><input className="input" placeholder="Search name, email, ID" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      <Card pad={false}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>User</th><th>ID</th><th>Role</th><th>Department / company</th><th>Phone</th><th>Status</th><th>Last login</th><th /></tr></thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id}>
                  <td><div className="row"><Avatar name={u.name} size={32} /><div><div style={{ fontWeight: 600 }}>{u.name}</div><div className="small muted">{u.email}</div></div></div></td>
                  <td className="mono small">{u.id}</td>
                  <td><Badge tone={u.role === 'client' ? 'blue' : u.role === 'supplier' ? 'amber' : 'cyan'} dot={false}>{ROLE_LABELS[u.role]}</Badge></td>
                  <td className="text-2">{u.department || u.corporation || '—'}</td>
                  <td className="text-2 small">{u.phone}</td>
                  <td><Badge status={u.status} /></td>
                  <td className="text-2 small">{u.lastLogin ? timeAgo(u.lastLogin) : 'never'}</td>
                  <td>
                    <div className="row">
                      <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit({ ...u })} />
                      <Button size="sm" variant="ghost" icon={RotateCcw} title="Reset password to Demo@123" onClick={() => run(() => api.post(`/admin/users/${u.id}/reset-password`), 'Password reset to Demo@123')} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Edit ${edit.id}` : 'Add employee'} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></>}>
        {edit && (
          <div className="form-grid">
            <Field label="Full name"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Email"><input className="input" value={edit.email} disabled={!!edit.id} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
            <Field label="Role">
              <select className="select" value={edit.role} disabled={edit.id && ['client', 'supplier'].includes(edit.role)} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>
                {(edit.id && ['client', 'supplier'].includes(edit.role) ? [edit.role] : EMP_ROLES).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </Field>
            <Field label="Department"><input className="input" value={edit.department || ''} onChange={(e) => setEdit({ ...edit, department: e.target.value })} /></Field>
            <Field label="Phone"><input className="input" value={edit.phone || ''} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            {edit.id ? (
              <Field label="Status">
                <select className="select" value={edit.status} disabled={edit.id === me.id} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                  {['active', 'inactive', 'pending', 'rejected'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
            ) : (
              <Field label="Initial password"><input className="input" value={edit.password} onChange={(e) => setEdit({ ...edit, password: e.target.value })} /></Field>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

export function SupplierApprovalsPage() {
  const toast = useToast();
  const { data, loading, reload } = useApi('/admin/suppliers');
  const [run, busy] = useAction(toast);
  const [tab, setTab] = useState('pending');
  if (loading) return <Loader />;
  const list = (data || []).filter((s) => s.status === tab);
  const decide = (s, approve) => run(() => api.post(`/admin/suppliers/${s.id}/decision`, { approve }), approve ? `${s.corporation} approved` : `${s.corporation} rejected`).then(reload);
  return (
    <>
      <PageHeader eyebrow="Online supplier registration" icon={UserCheck} title="Supplier approvals" subtitle="Suppliers register online; access is granted only after administrator approval." />
      <div className="mb"><Tabs id="sa" value={tab} onChange={setTab} tabs={[{ key: 'pending', label: 'Pending', count: (data || []).filter((s) => s.status === 'pending').length }, { key: 'active', label: 'Approved' }, { key: 'rejected', label: 'Rejected' }]} /></div>
      {list.length === 0 ? <Card><Empty icon={UserCheck} title="No suppliers in this list" /></Card> : (
        <div className="grid g-2">
          {list.map((s, i) => (
            <Card key={s.id} delay={i * 0.05} title={s.corporation} subtitle={`${s.id} · registered ${fmtDate(s.createdAt)}`} icon={Building2} actions={<Badge status={s.status} />}>
              <dl className="kv" style={{ margin: 0 }}>
                <dt>Contact</dt><dd>{s.name}</dd>
                <dt>Email</dt><dd>{s.email}</dd>
                <dt>Phone</dt><dd>{s.phone || '—'}</dd>
                <dt>Address</dt><dd>{s.address || '—'}</dd>
                <dt>Supplies</dt><dd><div className="row wrap" style={{ gap: 6 }}>{(s.itemsSupplied || []).map((x) => <span key={x} className="chip">{x}</span>)}</div></dd>
                {s.approvedBy && <><dt>Decision by</dt><dd>{s.approvedBy} · {fmtDate(s.approvedAt)}</dd></>}
              </dl>
              {s.status === 'pending' && (
                <div className="row" style={{ marginTop: 16 }}>
                  <Button variant="success" icon={CheckCircle2} loading={busy} onClick={() => decide(s, true)}>Approve</Button>
                  <Button variant="danger" icon={XCircle} loading={busy} onClick={() => decide(s, false)}>Reject</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

export function PermissionsPage() {
  const toast = useToast();
  const { data, loading } = useApi('/admin/permissions');
  const [matrix, setMatrix] = useState(null);
  const [run, busy] = useAction(toast);
  useEffect(() => { if (data) setMatrix(data.matrix); }, [data]);
  if (loading || !matrix) return <Loader />;
  const roles = Object.keys(data.roles);
  const has = (role, key) => matrix.find((m) => m.role === role)?.permissions.includes(key);
  const toggle = (role, key) => setMatrix(matrix.map((m) => (m.role === role ? { ...m, permissions: m.permissions.includes(key) ? m.permissions.filter((p) => p !== key) : [...m.permissions, key] } : m)));
  const groups = [...new Set(data.permissions.map((p) => p.group))];
  return (
    <>
      <PageHeader eyebrow="Role-based access system" icon={KeyRound} title="Roles & permissions" subtitle="Every API endpoint checks these permissions. Changes apply on the user's next request." actions={<Button icon={Save} loading={busy} onClick={() => run(() => api.put('/admin/permissions', { matrix }), 'Permissions saved to permissions.txt')}>Save changes</Button>} />
      <div className="alert mb" style={{ '--tone': 'var(--info)' }}><span className="ic"><ShieldAlert size={19} /></span><div className="m">Administrators always keep <span className="mono">admin.permissions</span> to prevent lock-out. Try removing <span className="mono">payment.make</span> from Client and the Billing menu disappears from the client portal.</div></div>
      <Card pad={false}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th style={{ minWidth: 260 }}>Permission</th>{roles.map((r) => <th key={r} style={{ textAlign: 'center' }}>{data.roles[r]}</th>)}</tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <FragmentRows key={g} group={g} perms={data.permissions.filter((p) => p.group === g)} roles={roles} has={has} toggle={toggle} />
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
function FragmentRows({ group, perms, roles, has, toggle }) {
  return (
    <>
      <tr><td colSpan={roles.length + 1} style={{ background: 'var(--panel-2)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--accent)', fontWeight: 700 }}>{group}</td></tr>
      {perms.map((p) => (
        <tr key={p.key}>
          <td><div style={{ fontWeight: 500 }}>{p.label}</div><div className="mono small muted">{p.key}</div></td>
          {roles.map((r) => (
            <td key={r} style={{ textAlign: 'center' }}>
              <input type="checkbox" style={{ width: 17, height: 17, accentColor: 'var(--accent-2)', cursor: 'pointer' }} checked={!!has(r, p.key)} onChange={() => toggle(r, p.key)} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function SettingsPage() {
  const toast = useToast();
  const { refreshSettings } = useAuth();
  const { data, loading } = useApi('/admin/settings');
  const [vals, setVals] = useState(null);
  const [run, busy] = useAction(toast);
  useEffect(() => { if (data) setVals(Object.fromEntries(data.map((s) => [s.key, s.value]))); }, [data]);
  if (loading || !vals) return <Loader />;
  const groups = [...new Set(data.map((s) => s.group))];
  const save = async () => {
    const ok = await run(() => api.put('/admin/settings', vals), 'Settings saved to settings.txt');
    if (ok) refreshSettings();
  };
  return (
    <>
      <PageHeader eyebrow="Manage system settings" icon={Settings2} title="System settings" subtitle="Business rules used by the automation engine and portals." actions={<Button icon={Save} loading={busy} onClick={save}>Save settings</Button>} />
      <div className="grid g-2">
        {groups.map((g, i) => (
          <Card key={g} title={g} icon={Settings2} delay={i * 0.05}>
            <div className="stack" style={{ gap: 14 }}>
              {data.filter((s) => s.group === g).map((s) => (
                <Field key={s.key} label={s.label} hint={<span className="mono">{s.key}</span>}>
                  {s.type === 'boolean' ? (
                    <label className="check"><input type="checkbox" checked={!!vals[s.key]} onChange={(e) => setVals({ ...vals, [s.key]: e.target.checked })} /> Enabled</label>
                  ) : (
                    <input className="input" type={s.type === 'number' ? 'number' : 'text'} value={vals[s.key] ?? ''} onChange={(e) => setVals({ ...vals, [s.key]: e.target.value })} />
                  )}
                </Field>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

export function ActivityPage() {
  const { data, loading } = useApi('/admin/logs', { poll: 20000 });
  const [q, setQ] = useState('');
  if (loading) return <Loader />;
  const list = (data || []).filter((l) => !q || `${l.userName} ${l.action} ${l.detail}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader eyebrow="Audit" icon={ScrollText} title="Activity log" subtitle="Every significant action is written to activity_log.txt." actions={<div className="input-icon" style={{ width: 260 }}><Search size={15} /><input className="input" placeholder="Filter" value={q} onChange={(e) => setQ(e.target.value)} /></div>} />
      <Card pad={false}>
        {list.length === 0 ? <Empty title="No activity" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>When</th><th>User</th><th>Role</th><th>Action</th><th>Detail</th></tr></thead>
              <tbody>
                {list.map((l) => (
                  <tr key={l.id}>
                    <td className="text-2 small" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(l.at)}</td>
                    <td><div className="row"><Avatar name={l.userName} size={26} /> {l.userName}</div></td>
                    <td className="small">{ROLE_LABELS[l.role] || 'System'}</td>
                    <td style={{ fontWeight: 600 }}>{l.action}</td>
                    <td className="text-2 small">{l.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
