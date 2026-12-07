import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Lock, ArrowRight, Sun, Moon, BellRing, Calculator, LayoutDashboard, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { useAuth, useTheme } from '../context/AppContext.jsx';
import { Button, Field } from '../components/ui.jsx';
import { Logo } from '../components/Layout.jsx';

const DEMO = [
  { role: 'Client', email: 'client@acme.com' },
  { role: 'Client (2)', email: 'client@brightpath.com' },
  { role: 'Project Manager', email: 'pm@novatech.com' },
  { role: 'Software Engineer', email: 'engineer@novatech.com' },
  { role: 'Finance Officer', email: 'finance@novatech.com' },
  { role: 'Management', email: 'management@novatech.com' },
  { role: 'Administrator', email: 'admin@novatech.com' },
  { role: 'Supplier', email: 'supplier@cloudnest.com' },
];

export function AuthHero() {
  const feats = [
    { icon: BellRing, t: 'Automated proposal reminders', d: 'No more silent cancellations' },
    { icon: Calculator, t: 'Monthly supplier statements', d: 'Calculated automatically' },
    { icon: LayoutDashboard, t: 'Live shared project workspace', d: 'One page for the whole team' },
    { icon: ShieldCheck, t: 'Role-based access control', d: 'Seven tailored dashboards' },
  ];
  return (
    <div className="auth-hero">
      <div className="orb" style={{ width: 380, height: 380, background: '#6366f1', top: -120, right: -80 }} />
      <div className="orb" style={{ width: 300, height: 300, background: '#22d3ee', bottom: -100, left: -60, opacity: 0.35 }} />
      <div className="brand" style={{ padding: 0, position: 'relative' }}>
        <Logo size={44} />
        <div>
          <div className="brand-name" style={{ fontSize: 20 }}>NovaTech</div>
          <div className="brand-sub">Integrated Information System</div>
        </div>
      </div>
      <div style={{ position: 'relative' }}>
        <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          From project request to <span className="grad-text">final handover</span>, in one connected system.
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}>
          Proposals, change requests, payments, supplier billing and management reporting, all tracked in real time for clients and every NovaTech role.
        </motion.p>
        <div className="grid g-2" style={{ marginTop: 28, maxWidth: 620 }}>
          {feats.map((f, i) => (
            <motion.div key={f.t} className="feature-pill" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.08 }}>
              <span className="ic"><f.icon size={18} /></span>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{f.t}</div>
                <div className="muted small">{f.d}</div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
      <div className="muted small" style={{ position: 'relative' }}>© {new Date().getFullYear()} NovaTech Solutions · System Development Methods prototype</div>
    </div>
  );
}

export default function Login() {
  const { user, login } = useAuth();
  const { theme, toggle } = useTheme();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={user.role === 'client' ? '/portal' : '/app'} replace />;

  const submit = async (e) => {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      const u = await login(email, password);
      nav(u.role === 'client' ? '/portal' : '/app');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <div className="app-bg" />
      <AuthHero />
      <div className="auth-panel">
        <button className="icon-btn" style={{ position: 'absolute', top: 20, right: 20 }} onClick={toggle}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
        <motion.div className="auth-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <div className="eyebrow">Secure sign in</div>
          <h2 style={{ fontSize: 28 }}>Welcome back</h2>
          <p className="text-2" style={{ marginTop: 6 }}>Sign in to the client portal or your company workspace.</p>

          <form onSubmit={submit} className="stack" style={{ gap: 14, marginTop: 24 }}>
            {error && <div className="error-box">{error}</div>}
            <Field label="Email address">
              <div className="input-icon">
                <Mail size={16} />
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required autoFocus />
              </div>
            </Field>
            <Field label="Password">
              <div className="input-icon">
                <Lock size={16} />
                <input className="input" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
                <button type="button" onClick={() => setShow((s) => !s)} style={{ position: 'absolute', right: 8, top: 8, background: 'none', border: 0, color: 'var(--muted)', cursor: 'pointer' }}>
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>
            <Button type="submit" size="lg" block loading={busy} icon={ArrowRight}>Sign in</Button>
          </form>

          <p className="text-2 small" style={{ textAlign: 'center', marginTop: 16 }}>
            New customer or supplier? <Link to="/register" style={{ fontWeight: 600 }}>Create an account</Link>
          </p>

          <div className="divider" style={{ margin: '22px 0 14px' }} />
          <div className="row between" style={{ marginBottom: 10 }}>
            <span className="small" style={{ fontWeight: 600 }}>Demo accounts</span>
            <span className="muted small">password <span className="mono">Demo@123</span></span>
          </div>
          <div className="demo-grid">
            {DEMO.map((d) => (
              <button key={d.email} type="button" className="demo-btn" onClick={() => { setEmail(d.email); setPassword('Demo@123'); setError(''); }}>
                <div>
                  <div className="r">{d.role}</div>
                  <div className="e">{d.email}</div>
                </div>
              </button>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
