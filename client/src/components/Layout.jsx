import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard, FolderKanban, GitPullRequestArrow, Users, CalendarClock, MessageSquareHeart, Wallet, Receipt, Truck,
  FileBarChart2, ShieldCheck, KeyRound, Settings2, ScrollText, Bell, Sun, Moon, LogOut, Menu, PlusCircle, CreditCard,
  ListChecks, FileText, PackageCheck, UserCheck, ChevronRight, Megaphone,
} from 'lucide-react';
import { useAuth, useTheme } from '../context/AppContext.jsx';
import { api } from '../lib/api.js';
import { timeAgo, ROLE_LABELS } from '../lib/format.js';
import { Avatar, ErrorBoundary } from './ui.jsx';

export const Logo = ({ size = 38 }) => (
  <svg className="brand-logo" width={size} height={size} viewBox="0 0 32 32">
    <defs>
      <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#22d3ee" />
        <stop offset="1" stopColor="#6366f1" />
      </linearGradient>
    </defs>
    <path d="M16 2l12 7v14l-12 7L4 23V9z" fill="url(#lg)" />
    <path d="M11 21V11l10 10V11" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// Navigation per role. `perm` hides an item when the admin revokes that permission.
const NAV = {
  client: [
    { group: 'Customer Portal' },
    { to: '/portal', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/portal/projects', label: 'My Projects', icon: FolderKanban, perm: 'project.view_own' },
    { to: '/portal/new-request', label: 'New Project Request', icon: PlusCircle, perm: 'project.request' },
    { to: '/portal/billing', label: 'Billing & Payments', icon: CreditCard, perm: 'payment.make' },
    { to: '/portal/meetings', label: 'Meetings', icon: CalendarClock, perm: 'meeting.request' },
    { to: '/portal/reports', label: 'Final Reports', icon: FileText },
  ],
  project_manager: [
    { group: 'Project Management' },
    { to: '/app', label: 'PM Dashboard', icon: LayoutDashboard, end: true },
    { to: '/app/projects', label: 'Projects', icon: FolderKanban, perm: 'project.view_all' },
    { to: '/app/change-requests', label: 'Change Requests', icon: GitPullRequestArrow, perm: 'cr.evaluate' },
    { to: '/app/meetings', label: 'Meetings', icon: CalendarClock, perm: 'meeting.manage' },
    { group: 'People' },
    { to: '/app/teams', label: 'Teams', icon: Users, perm: 'team.manage' },
    { to: '/app/feedback', label: 'Customer Feedback', icon: MessageSquareHeart, perm: 'feedback.view' },
  ],
  software_engineer: [
    { group: 'Engineering' },
    { to: '/app', label: 'My Tasks', icon: ListChecks, end: true },
    { to: '/app/projects', label: 'Project Workspaces', icon: FolderKanban, perm: 'workspace.access' },
    { to: '/app/change-requests', label: 'Change Requests', icon: GitPullRequestArrow, perm: 'cr.create' },
  ],
  finance_officer: [
    { group: 'Finance' },
    { to: '/app', label: 'Finance Overview', icon: LayoutDashboard, end: true },
    { to: '/app/payments', label: 'Payment Verification', icon: Wallet, perm: 'payment.process' },
    { to: '/app/invoices', label: 'Invoices', icon: Receipt, perm: 'invoice.manage' },
    { to: '/app/supplier-ledger', label: 'Supplier Ledger', icon: Truck, perm: 'supplier.finance' },
    { to: '/app/projects', label: 'Projects', icon: FolderKanban, perm: 'project.view_all' },
  ],
  management: [
    { group: 'Executive' },
    { to: '/app', label: 'Executive Dashboard', icon: LayoutDashboard, end: true },
    { to: '/app/reports', label: 'Reports', icon: FileBarChart2, perm: 'report.view' },
    { to: '/app/projects', label: 'Project Portfolio', icon: FolderKanban, perm: 'project.view_all' },
    { to: '/app/feedback', label: 'Customer Feedback', icon: MessageSquareHeart, perm: 'feedback.view' },
  ],
  administrator: [
    { group: 'Administration' },
    { to: '/app', label: 'Admin Console', icon: LayoutDashboard, end: true },
    { to: '/app/users', label: 'Users', icon: Users, perm: 'admin.users' },
    { to: '/app/supplier-approvals', label: 'Supplier Approvals', icon: UserCheck, perm: 'admin.suppliers' },
    { to: '/app/permissions', label: 'Roles & Permissions', icon: KeyRound, perm: 'admin.permissions' },
    { to: '/app/settings', label: 'System Settings', icon: Settings2, perm: 'admin.settings' },
    { to: '/app/activity', label: 'Activity Log', icon: ScrollText, perm: 'admin.logs' },
    { to: '/app/reports', label: 'Reports', icon: FileBarChart2, perm: 'report.view' },
  ],
  supplier: [
    { group: 'Supplier Portal' },
    { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/app/deliveries', label: 'Deliveries', icon: PackageCheck, perm: 'supplier.portal' },
    { to: '/app/statements', label: 'Payment Statements', icon: Receipt, perm: 'supplier.portal' },
  ],
};

const NOTIF_TONE = { success: 'var(--success)', warning: 'var(--warning)', danger: 'var(--danger)', info: 'var(--info)' };

function Clock() {
  const [t, setT] = useState(new Date());
  useEffect(() => {
    const i = setInterval(() => setT(new Date()), 1000);
    return () => clearInterval(i);
  }, []);
  return <span className="clock">{t.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' })} · {t.toLocaleTimeString('en-GB')}</span>;
}

function useClickOutside(ref, fn) {
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && fn();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, fn]);
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const nav = useNavigate();
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false));
  const load = () => api.get('/notifications').then(setItems).catch(() => {});
  useEffect(() => {
    load();
    const i = setInterval(load, 10000);
    return () => clearInterval(i);
  }, []);
  const unread = items.filter((n) => !n.read).length;
  const openItem = async (n) => {
    if (!n.read) await api.post(`/notifications/${n.id}/read`).catch(() => {});
    setOpen(false);
    load();
    if (n.link) nav(n.link);
  };
  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="icon-btn" onClick={() => setOpen((o) => !o)} title="Notifications">
        <Bell size={17} />
        {unread > 0 && <span className="dot">{unread > 9 ? '9+' : unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="dropdown" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            <div className="dropdown-head">
              <b>Notifications</b>
              {unread > 0 && <button className="btn btn-ghost btn-sm" onClick={() => api.post('/notifications/read-all').then(load)}>Mark all read</button>}
            </div>
            {items.length === 0 && <div className="empty small">You're all caught up.</div>}
            {items.map((n) => (
              <div key={n.id} className={`notif ${n.read ? '' : 'unread'}`} onClick={() => openItem(n)}>
                <span style={{ width: 8, height: 8, borderRadius: 9, marginTop: 6, flexShrink: 0, background: NOTIF_TONE[n.type] || 'var(--info)' }} />
                <div>
                  <div className="t">{n.title}</div>
                  <div className="m">{n.message}</div>
                  <div className="w">{timeAgo(n.createdAt)}</div>
                </div>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const nav = useNavigate();
  useClickOutside(ref, () => setOpen(false));
  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <div className="user-btn" onClick={() => setOpen((o) => !o)}>
        <Avatar name={user.name} size={34} />
        <div className="hide-sm" style={{ lineHeight: 1.2 }}>
          <div style={{ fontWeight: 600, fontSize: 13 }}>{user.name}</div>
          <div className="muted" style={{ fontSize: 11 }}>{user.corporation || ROLE_LABELS[user.role]}</div>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div className="dropdown" style={{ width: 240 }} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            <div className="dropdown-head" style={{ display: 'block' }}>
              <div style={{ fontWeight: 600 }}>{user.name}</div>
              <div className="muted small">{user.email}</div>
              <div className="mono muted small" style={{ marginTop: 4 }}>{user.id}</div>
            </div>
            <div className="menu-item" onClick={() => { logout(); nav('/login'); }}>
              <LogOut size={15} /> Sign out
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Layout() {
  const { user, can, settings } = useAuth();
  const { theme, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);

  const items = (NAV[user.role] || []).filter((i) => !i.perm || can(i.perm));
  const current = items.find((i) => i.to && (i.end ? loc.pathname === i.to : loc.pathname.startsWith(i.to)));
  const isClient = user.role === 'client';

  return (
    <div className="shell">
      <div className="app-bg" />
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <Logo />
          <div>
            <div className="brand-name">{(settings.companyName || 'NovaTech').split(' ')[0]}</div>
            <div className="brand-sub">{isClient ? 'Client Portal' : user.role === 'supplier' ? 'Partner Portal' : 'Integrated IS'}</div>
          </div>
        </div>
        <div className="role-chip">
          <ShieldCheck size={18} color="var(--accent)" />
          <div>
            <div className="lbl">Signed in as</div>
            <div className="val">{ROLE_LABELS[user.role]}</div>
          </div>
        </div>
        {items.map((i, k) =>
          i.group ? (
            <div key={k} className="nav-group">{i.group}</div>
          ) : (
            <NavLink key={i.to} to={i.to} end={i.end} className="nav-link">
              <i.icon size={17} /> {i.label}
            </NavLink>
          ),
        )}
        <div className="sidebar-foot">
          <b>Prototype</b> · data stored in plain <span className="mono">.txt</span> files on the server. Role-based access enforced by the API.
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn mobile-only" onClick={() => setOpen((o) => !o)}><Menu size={17} /></button>
          <div className="crumb">
            {isClient ? 'Client Portal' : user.role === 'supplier' ? 'Partner Portal' : 'Company'} <ChevronRight size={13} /> <b>{current?.label || 'Details'}</b>
          </div>
          <div className="spacer" />
          <Clock />
          <button className="icon-btn" onClick={toggle} title="Toggle theme">{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          <Notifications />
          <UserMenu />
        </header>
        {settings.maintenanceBanner && (
          <div className="banner"><Megaphone size={16} /> {settings.maintenanceBanner}</div>
        )}
        <main className="content">
          <AnimatePresence mode="wait">
            <motion.div key={loc.pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
              <ErrorBoundary key={loc.pathname}>
                <Outlet />
              </ErrorBoundary>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
