import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Send, PlusCircle, FileSignature, BellRing, Rocket, Globe, Smartphone, BarChart3, Cpu, Plug, Monitor } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../context/AppContext.jsx';
import { PageHeader, Card, Field, Button } from '../../components/ui.jsx';

const CATEGORIES = [
  { v: 'Web Application', icon: Globe },
  { v: 'Mobile Application', icon: Smartphone },
  { v: 'Data & Analytics', icon: BarChart3 },
  { v: 'IoT / Integration', icon: Cpu },
  { v: 'Integration', icon: Plug },
  { v: 'Kiosk / Embedded', icon: Monitor },
];

export default function NewRequest() {
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState({ title: '', category: 'Web Application', description: '', requirements: '', budgetRange: 'RM 30,000 - 50,000', desiredDeadline: '', priority: 'Medium' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const p = await api.post('/projects', f);
      toast.success('Project request submitted', `${p.id} has been sent to NovaTech project managers.`);
      nav(`/portal/projects/${p.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const steps = [
    { icon: Send, t: 'Submit request', d: 'Describe what you need' },
    { icon: FileSignature, t: 'Receive proposal', d: 'Cost, deposit & timeline' },
    { icon: BellRing, t: 'Approve in time', d: 'Reminders before expiry' },
    { icon: Rocket, t: 'Development starts', d: 'Track live progress' },
  ];

  return (
    <>
      <PageHeader eyebrow="Submit project request" icon={PlusCircle} title="Start a new project" subtitle="Tell us about your project. A project manager will prepare a proposal for your approval." />
      <div className="grid g-main">
        <Card>
          <form className="form-grid" onSubmit={submit}>
            <Field label="Project title" className="full"><input className="input" value={f.title} onChange={set('title')} placeholder="e.g. Customer self-service portal" required /></Field>
            <div className="field full">
              <label>Category</label>
              <div className="grid g-3" style={{ gap: 10 }}>
                {CATEGORIES.map((c) => (
                  <motion.button
                    type="button"
                    key={c.v}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setF({ ...f, category: c.v })}
                    className="demo-btn"
                    style={f.category === c.v ? { borderColor: 'var(--accent)', boxShadow: 'var(--glow)' } : undefined}
                  >
                    <c.icon size={17} color="var(--accent)" />
                    <span className="r">{c.v}</span>
                  </motion.button>
                ))}
              </div>
            </div>
            <Field label="Description" className="full"><textarea className="textarea" value={f.description} onChange={set('description')} placeholder="Business goals, users, current pain points…" required /></Field>
            <Field label="Key requirements" className="full"><textarea className="textarea" value={f.requirements} onChange={set('requirements')} placeholder="Must-have features, integrations, constraints…" /></Field>
            <Field label="Budget range">
              <select className="select" value={f.budgetRange} onChange={set('budgetRange')}>
                {['Below RM 30,000', 'RM 30,000 - 50,000', 'RM 50,000 - 100,000', 'RM 100,000 - 200,000', 'Above RM 200,000'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Desired deadline"><input type="date" className="input" value={f.desiredDeadline} onChange={set('desiredDeadline')} /></Field>
            <Field label="Priority">
              <select className="select" value={f.priority} onChange={set('priority')}>{['Low', 'Medium', 'High'].map((x) => <option key={x}>{x}</option>)}</select>
            </Field>
            <div className="full row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
              <Button variant="ghost" type="button" onClick={() => nav(-1)}>Cancel</Button>
              <Button type="submit" icon={Send} loading={busy}>Submit request</Button>
            </div>
          </form>
        </Card>
        <Card title="What happens next" icon={Rocket} delay={0.1}>
          <div className="timeline">
            {steps.map((s) => (
              <div key={s.t} className="tl-item">
                <span className="dot" />
                <div className="tt" style={{ fontWeight: 600 }}>{s.t}</div>
                <div className="tm">{s.d}</div>
              </div>
            ))}
          </div>
          <div className="divider" />
          <p className="text-2 small" style={{ lineHeight: 1.6, margin: 0 }}>
            Once approved and the initial deposit is paid, your project is confirmed and a dedicated team is assigned. You can follow milestones, raise change requests and meet your PM from this portal.
          </p>
        </Card>
      </div>
    </>
  );
}
