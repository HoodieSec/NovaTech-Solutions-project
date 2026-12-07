import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Building2, Truck, CheckCircle2, ArrowLeft, UserPlus, Clock } from 'lucide-react';
import { useAuth } from '../context/AppContext.jsx';
import { Button, Field } from '../components/ui.jsx';
import { AuthHero } from './Login.jsx';

export default function Register() {
  const { register, settings } = useAuth();
  const nav = useNavigate();
  const [type, setType] = useState('client');
  const [f, setF] = useState({ name: '', corporation: '', email: '', phone: '', address: '', itemsSupplied: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (f.password !== f.confirm) return setError('Passwords do not match');
    setBusy(true);
    try {
      const r = await register({ ...f, type });
      if (r.pending) setPending(true);
      else nav('/portal');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const disabled = (type === 'client' && settings.allowCustomerRegistration === false) || (type === 'supplier' && settings.allowSupplierRegistration === false);

  return (
    <div className="auth">
      <div className="app-bg" />
      <AuthHero />
      <div className="auth-panel">
        <motion.div className="auth-card" style={{ maxWidth: 520 }} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Link to="/login" className="row small" style={{ gap: 6, marginBottom: 18, color: 'var(--text-2)' }}><ArrowLeft size={14} /> Back to sign in</Link>
          <AnimatePresence mode="wait">
            {pending ? (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} style={{ textAlign: 'center' }} className="card card-body">
                <div className="success-check" style={{ color: 'var(--warning)', background: 'color-mix(in srgb, var(--warning) 15%, transparent)', boxShadow: 'none' }}><Clock size={34} /></div>
                <h2 style={{ marginTop: 18 }}>Registration submitted</h2>
                <p className="text-2" style={{ lineHeight: 1.6 }}>
                  Thank you, <b>{f.corporation}</b>. Your supplier account is now <b>pending administrator approval</b>. You will be able to sign in once it has been approved.
                </p>
                <Button variant="outline" onClick={() => nav('/login')}>Return to sign in</Button>
              </motion.div>
            ) : (
              <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <div className="eyebrow">Online registration</div>
                <h2 style={{ fontSize: 26 }}>Create your account</h2>
                <p className="text-2" style={{ marginTop: 6 }}>Customers get instant access. Suppliers are reviewed by an administrator before activation.</p>
                <div className="seg" style={{ margin: '20px 0' }}>
                  <button type="button" className={type === 'client' ? 'on' : ''} onClick={() => setType('client')}><Building2 size={16} /> Customer</button>
                  <button type="button" className={type === 'supplier' ? 'on' : ''} onClick={() => setType('supplier')}><Truck size={16} /> Supplier</button>
                </div>
                <form onSubmit={submit} className="form-grid">
                  {error && <div className="error-box full">{error}</div>}
                  {disabled && <div className="error-box full">This registration type is currently disabled by the administrator.</div>}
                  <Field label="Full name"><input className="input" value={f.name} onChange={set('name')} required /></Field>
                  <Field label={type === 'client' ? 'Company / organisation' : 'Supplier company'}><input className="input" value={f.corporation} onChange={set('corporation')} required /></Field>
                  <Field label="Email"><input className="input" type="email" value={f.email} onChange={set('email')} required /></Field>
                  <Field label="Phone"><input className="input" value={f.phone} onChange={set('phone')} placeholder="+60 12-345 6789" /></Field>
                  <Field label="Business address" className="full"><input className="input" value={f.address} onChange={set('address')} /></Field>
                  {type === 'supplier' && (
                    <Field label="Items / services supplied" hint="Comma separated, e.g. Laptops, Cloud hosting" className="full">
                      <input className="input" value={f.itemsSupplied} onChange={set('itemsSupplied')} required />
                    </Field>
                  )}
                  <Field label="Password" hint="Min. 6 characters"><input className="input" type="password" value={f.password} onChange={set('password')} required /></Field>
                  <Field label="Confirm password"><input className="input" type="password" value={f.confirm} onChange={set('confirm')} required /></Field>
                  <div className="full" style={{ marginTop: 6 }}>
                    <Button type="submit" size="lg" block loading={busy} disabled={disabled} icon={type === 'client' ? UserPlus : CheckCircle2}>
                      {type === 'client' ? 'Create customer account' : 'Submit for approval'}
                    </Button>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
