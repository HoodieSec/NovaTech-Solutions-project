import { Component, useEffect, useRef, useState } from 'react';

// Keeps one broken page from blanking the whole app.
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card card-body" style={{ textAlign: 'center' }}>
        <h3>This page hit an error</h3>
        <p className="text-2 small mono">{String(this.state.error.message || this.state.error)}</p>
        <button className="btn btn-outline" onClick={() => this.setState({ error: null })}>Try again</button>
      </div>
    );
  }
}
import { AnimatePresence, motion, animate } from 'framer-motion';
import { X, Loader2, Inbox, Star, Check, Ban } from 'lucide-react';

// ---------------------------------------------------------------- status colours
const STATUS_TONES = {
  // project lifecycle
  Submitted: 'blue', 'Proposal Pending': 'amber', Confirmed: 'violet', 'In Development': 'cyan', Completed: 'green', Closed: 'muted', Cancelled: 'red',
  // phases
  'Task Execution': 'cyan', 'Milestone Review': 'amber', 'Change Request Submitted': 'violet',
  // generic
  Pending: 'amber', Approved: 'green', Rejected: 'red', Declined: 'red', Expired: 'red', 'Revision Requested': 'amber', Implemented: 'green',
  'Awaiting Client Approval': 'amber', Requested: 'amber', Scheduled: 'blue', 'To Do': 'muted', 'In Progress': 'cyan', 'In Review': 'violet', Done: 'green',
  Achieved: 'green', Review: 'amber', Unpaid: 'amber', Overdue: 'red', Processing: 'violet', Paid: 'green', Verified: 'green', 'Pending Verification': 'amber',
  Issued: 'blue', Open: 'red', Resolved: 'green', active: 'green', pending: 'amber', inactive: 'muted', rejected: 'red',
  Low: 'muted', Medium: 'blue', High: 'amber', Critical: 'red',
};
const TONE_VAR = { cyan: 'var(--accent)', violet: 'var(--violet)', green: 'var(--success)', amber: 'var(--warning)', red: 'var(--danger)', blue: 'var(--info)', muted: 'var(--muted)' };
export const toneVar = (t) => TONE_VAR[t] || TONE_VAR.muted;

export function Badge({ status, tone, children, dot = true }) {
  const t = tone || STATUS_TONES[status] || 'muted';
  const label = children ?? (status === 'active' ? 'Active' : status === 'pending' ? 'Pending approval' : status === 'inactive' ? 'Inactive' : status === 'rejected' ? 'Rejected' : status);
  return (
    <span className="badge" style={{ '--tone': toneVar(t) }}>
      {dot && <span className="bdot" />}
      {label}
    </span>
  );
}

// ---------------------------------------------------------------- layout pieces
export function PageHeader({ eyebrow, icon: Icon, title, subtitle, actions }) {
  return (
    <motion.div className="page-head" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <div>
        {eyebrow && (
          <div className="eyebrow">
            {Icon && <Icon size={13} />} {eyebrow}
          </div>
        )}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </motion.div>
  );
}

export function Card({ title, subtitle, icon: Icon, actions, children, className = '', pad = true, delay = 0, onClick, style }) {
  return (
    <motion.div
      className={`card ${onClick ? 'hover' : ''} ${className}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.2, 0.8, 0.2, 1] }}
      onClick={onClick}
      style={style}
    >
      {(title || actions) && (
        <div className="card-head">
          <div className="card-title">
            {Icon && <span className="ic"><Icon size={16} /></span>}
            <div>
              {title}
              {subtitle && <div className="card-sub">{subtitle}</div>}
            </div>
          </div>
          {actions && <div className="actions">{actions}</div>}
        </div>
      )}
      {pad ? <div className="card-body">{children}</div> : children}
    </motion.div>
  );
}

function AnimatedNumber({ value, format }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const c = animate(0, value, { duration: 1.1, ease: [0.2, 0.8, 0.2, 1], onUpdate: (v) => (node.textContent = format ? format(v) : Math.round(v).toLocaleString()) });
    return () => c.stop();
  }, [value, format]);
  return <span ref={ref}>{format ? format(0) : 0}</span>;
}

export function Stat({ label, value, icon: Icon, tone = 'cyan', hint, format, delay = 0 }) {
  return (
    <motion.div className={`card stat tone-${tone}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay }} whileHover={{ y: -3 }}>
      <div className="top">
        <span className="lbl">{label}</span>
        {Icon && <span className="ic tinted"><Icon size={18} /></span>}
      </div>
      <div className="val">{typeof value === 'number' ? <AnimatedNumber value={value} format={format} /> : value}</div>
      {hint && <div className="hint">{hint}</div>}
    </motion.div>
  );
}

export function Button({ variant = 'primary', size, icon: Icon, loading, children, className = '', block, ...rest }) {
  return (
    <button className={`btn btn-${variant} ${size ? `btn-${size}` : ''} ${block ? 'btn-block' : ''} ${className}`} disabled={loading || rest.disabled} {...rest}>
      {loading ? <Loader2 size={15} className="spin" /> : Icon && <Icon size={15} />}
      {children}
    </button>
  );
}

export function Modal({ open, onClose, title, subtitle, children, footer, width = 560 }) {
  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
          <motion.div className="modal" style={{ maxWidth: width }} initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.98 }} transition={{ duration: 0.25 }}>
            <div className="modal-head">
              <div>
                <h3>{title}</h3>
                {subtitle && <div className="muted small" style={{ marginTop: 4 }}>{subtitle}</div>}
              </div>
              <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={onClose}><X size={16} /></button>
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-foot">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Confirm({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', variant = 'primary', busy }) {
  return (
    <Modal open={open} onClose={onClose} title={title} width={440} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant={variant} loading={busy} onClick={onConfirm}>{confirmLabel}</Button></>}>
      <p className="text-2" style={{ margin: 0, lineHeight: 1.6 }}>{message}</p>
    </Modal>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      {label && <label>{label}</label>}
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, id = 'tabs' }) {
  return (
    <div className="tabs">
      {tabs.map((t) => (
        <button key={t.key} className={`tab ${value === t.key ? 'active' : ''}`} onClick={() => onChange(t.key)}>
          {value === t.key && <motion.span layoutId={`${id}-bg`} className="tab-bg" transition={{ type: 'spring', bounce: 0.2, duration: 0.45 }} />}
          {t.icon && <t.icon size={14} />}
          <span>{t.label}</span>
          {t.count > 0 && <span className="cnt">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Progress({ value = 0, height }) {
  return (
    <div className="progress" style={height ? { height } : undefined}>
      <div style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Ring({ value = 0, size = 96, stroke = 9, label = 'complete' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const id = useRef(`rg${Math.random().toString(36).slice(2)}`).current;
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#22d3ee" />
            <stop offset="1" stopColor="#6366f1" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--panel-2)" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c - (c * value) / 100 }} transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }} />
      </svg>
      <div className="ring-val">
        <b>{value}%</b>
        <span className="muted" style={{ fontSize: 10.5 }}>{label}</span>
      </div>
    </div>
  );
}

const AV_GRADS = ['#22d3ee,#6366f1', '#34d399,#0ea5e9', '#f472b6,#8b5cf6', '#fbbf24,#f97316', '#60a5fa,#a78bfa', '#2dd4bf,#22c55e'];
export function Avatar({ name = '?', size = 34 }) {
  const initials = name.split(' ').map((s) => s[0]).slice(0, 2).join('').toUpperCase();
  const h = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AV_GRADS.length;
  return (
    <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.36, background: `linear-gradient(135deg, ${AV_GRADS[h]})` }} title={name}>
      {initials}
    </div>
  );
}

export function Empty({ icon: Icon = Inbox, title = 'Nothing here yet', text, action }) {
  return (
    <div className="empty">
      <div className="ic"><Icon size={22} /></div>
      <h4>{title}</h4>
      {text && <div className="small">{text}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );
}

export function Loader({ text = 'Loading…' }) {
  return (
    <div className="loader">
      <div className="ring" />
      <span className="small">{text}</span>
    </div>
  );
}

export function Stars({ value = 0, size = 15, onChange }) {
  const [hover, setHover] = useState(0);
  return (
    <span className="stars" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          fill={(hover || value) >= i ? 'currentColor' : 'none'}
          style={{ cursor: onChange ? 'pointer' : 'default', opacity: (hover || value) >= i ? 1 : 0.35 }}
          onMouseEnter={() => onChange && setHover(i)}
          onClick={() => onChange?.(i)}
        />
      ))}
    </span>
  );
}

export function Alert({ tone = 'amber', icon: Icon, title, children, action }) {
  return (
    <motion.div className="alert" style={{ '--tone': toneVar(tone) }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      {Icon && <span className="ic"><Icon size={19} /></span>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="t">{title}</div>
        {children && <div className="m">{children}</div>}
      </div>
      {action}
    </motion.div>
  );
}

const LIFECYCLE = ['Submitted', 'Proposal Pending', 'Confirmed', 'In Development', 'Completed', 'Closed'];
export function LifecycleStepper({ status }) {
  const cancelled = status === 'Cancelled';
  const idx = cancelled ? 1 : LIFECYCLE.indexOf(status);
  return (
    <div className="stepper">
      {LIFECYCLE.map((s, i) => {
        const cls = cancelled && i === 1 ? 'cancel' : i < idx || status === 'Closed' ? 'done' : i === idx ? 'current' : '';
        return (
          <div key={s} className={`step ${cls}`}>
            <div className="node">{cls === 'cancel' ? <Ban size={15} /> : cls === 'done' ? <Check size={15} /> : <span className="small" style={{ fontWeight: 700 }}>{i + 1}</span>}</div>
            <div className="sl">{cls === 'cancel' ? 'Cancelled' : s}</div>
          </div>
        );
      })}
    </div>
  );
}

export function Kv({ items }) {
  return (
    <dl className="kv" style={{ margin: 0 }}>
      {items.filter(Boolean).map(([k, v]) => (
        <FragmentKV key={k} k={k} v={v} />
      ))}
    </dl>
  );
}
function FragmentKV({ k, v }) {
  return (
    <>
      <dt>{k}</dt>
      <dd>{v ?? '—'}</dd>
    </>
  );
}
