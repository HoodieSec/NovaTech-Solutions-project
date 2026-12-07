import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react';
import { api, tokenStore, setUnauthorizedHandler } from '../lib/api.js';
import { setCurrency } from '../lib/format.js';

const AuthCtx = createContext(null);
const ThemeCtx = createContext(null);
const ToastCtx = createContext(null);

export const useAuth = () => useContext(AuthCtx);
export const useTheme = () => useContext(ThemeCtx);
export const useToast = () => useContext(ToastCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState({ companyName: 'NovaTech Solutions', currency: 'RM' });

  const logout = useCallback(() => {
    tokenStore.set(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    api.get('/auth/public-settings').then((s) => { setSettings(s); setCurrency(s.currency); }).catch(() => {});
    if (!tokenStore.get()) { setReady(true); return; }
    api.get('/auth/me').then(setUser).catch(() => tokenStore.set(null)).finally(() => setReady(true));
  }, [logout]);

  const login = async (email, password) => {
    const r = await api.post('/auth/login', { email, password });
    tokenStore.set(r.token);
    setUser(r.user);
    return r.user;
  };

  const register = async (payload) => {
    const r = await api.post('/auth/register', payload);
    if (r.token) { tokenStore.set(r.token); setUser(r.user); }
    return r;
  };

  const refreshSettings = () => api.get('/auth/public-settings').then((s) => { setSettings(s); setCurrency(s.currency); });
  const can = (perm) => !!user?.permissions?.includes(perm);

  return <AuthCtx.Provider value={{ user, setUser, ready, login, logout, register, can, settings, refreshSettings }}>{children}</AuthCtx.Provider>;
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'dark');
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('nt-theme', theme); } catch { /* ignore */ }
  }, [theme]);
  const toggle = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  return <ThemeCtx.Provider value={{ theme, toggle }}>{children}</ThemeCtx.Provider>;
}

const TONES = {
  success: { icon: CheckCircle2, tone: 'var(--success)' },
  error: { icon: XCircle, tone: 'var(--danger)' },
  warning: { icon: AlertTriangle, tone: 'var(--warning)' },
  info: { icon: Info, tone: 'var(--info)' },
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((kind, title, message) => {
    const id = Math.random().toString(36).slice(2);
    setItems((x) => [...x, { id, kind, title, message }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4200);
  }, []);
  const api = useMemo(
    () => ({
      success: (t, m) => push('success', t, m),
      error: (t, m) => push('error', m ? t : 'Something went wrong', m || t),
      warning: (t, m) => push('warning', t, m),
      info: (t, m) => push('info', t, m),
    }),
    [push],
  );
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="toasts">
        <AnimatePresence>
          {items.map((t) => {
            const { icon: Icon, tone } = TONES[t.kind];
            return (
              <motion.div key={t.id} className="toast" style={{ '--tone': tone }} initial={{ opacity: 0, x: 40, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 40 }}>
                <Icon size={18} color={tone} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <div className="t">{t.title}</div>
                  {t.message && <div className="m">{t.message}</div>}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}
