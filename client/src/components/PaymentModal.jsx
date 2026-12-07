import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, CheckCircle2, ShieldCheck, Wifi } from 'lucide-react';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { Modal, Button, Field } from './ui.jsx';

const brandOf = (n) => (/^4/.test(n) ? 'VISA' : /^(5[1-5]|2[2-7])/.test(n) ? 'MASTERCARD' : /^3[47]/.test(n) ? 'AMEX' : 'CARD');

// Mock card gateway. Card data is validated server-side; only the brand and last 4 digits are stored.
export default function PaymentModal({ invoice, open, onClose, onPaid }) {
  const [f, setF] = useState({ cardholder: '', cardNumber: '', expiry: '', cvv: '' });
  const [flip, setFlip] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  useEffect(() => {
    if (open) { setF({ cardholder: '', cardNumber: '', expiry: '', cvv: '' }); setDone(null); setError(''); setFlip(false); }
  }, [open]);

  if (!invoice) return null;
  const digits = f.cardNumber.replace(/\D/g, '');
  const masked = (digits + '•'.repeat(Math.max(0, 16 - digits.length))).slice(0, 16).replace(/(.{4})/g, '$1 ').trim();

  const setNum = (v) => setF({ ...f, cardNumber: v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ') });
  const setExp = (v) => {
    const d = v.replace(/\D/g, '').slice(0, 4);
    setF({ ...f, expiry: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d });
  };

  const pay = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.post(`/finance/invoices/${invoice.id}/pay`, f);
      setDone(r);
      onPaid?.(r);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} width={780} title={done ? 'Payment submitted' : `Pay invoice ${invoice.id}`} subtitle={done ? null : `${invoice.type} · ${invoice.projectTitle}`}>
      {done ? (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} style={{ textAlign: 'center', padding: '10px 0 6px' }}>
          <motion.div className="success-check" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: 0.5 }}><CheckCircle2 size={38} /></motion.div>
          <h2 style={{ marginTop: 18 }}>{money(done.amount)} received</h2>
          <p className="text-2" style={{ lineHeight: 1.6 }}>
            Transaction <span className="mono">{done.reference}</span> · {done.cardBrand} •••• {done.cardLast4}
            <br />Your payment is now <b>pending verification</b> by NovaTech Finance. You will be notified with a receipt once confirmed.
          </p>
          <Button onClick={onClose}>Done</Button>
        </motion.div>
      ) : (
        <div className="grid g-2" style={{ alignItems: 'start' }}>
          <div>
            <div className="paycard-wrap">
              <div className={`paycard ${flip ? 'flip' : ''}`}>
                <div className="face">
                  <div className="row between">
                    <span className="chip-ic" />
                    <Wifi size={22} style={{ transform: 'rotate(90deg)', opacity: 0.85 }} />
                  </div>
                  <div className="num">{masked}</div>
                  <div className="row between">
                    <div>
                      <div className="lbl">Card holder</div>
                      <div style={{ fontWeight: 600, textTransform: 'uppercase', fontSize: 13 }}>{f.cardholder || 'YOUR NAME'}</div>
                    </div>
                    <div>
                      <div className="lbl">Expires</div>
                      <div className="mono">{f.expiry || 'MM/YY'}</div>
                    </div>
                    <div style={{ fontFamily: 'Sora', fontWeight: 700, fontStyle: 'italic' }}>{brandOf(digits)}</div>
                  </div>
                </div>
                <div className="face back">
                  <div className="stripe" />
                  <div className="cvvbox">{f.cvv ? '•'.repeat(f.cvv.length) : 'CVV'}</div>
                  <div className="small" style={{ padding: '0 22px', opacity: 0.8 }}>NovaTech secure test gateway</div>
                </div>
              </div>
            </div>
            <div className="card" style={{ marginTop: 18, padding: 14, boxShadow: 'none' }}>
              <div className="row between"><span className="text-2">Invoice</span><span className="mono">{invoice.id}</span></div>
              <div className="row between" style={{ marginTop: 6 }}><span className="text-2">Description</span><span className="small" style={{ textAlign: 'right' }}>{invoice.description}</span></div>
              <div className="divider" />
              <div className="row between"><b>Amount due</b><b style={{ fontFamily: 'Sora', fontSize: 18 }}>{money(invoice.amount)}</b></div>
            </div>
          </div>
          <form className="stack" style={{ gap: 14 }} onSubmit={pay}>
            {error && <div className="error-box">{error}</div>}
            <Field label="Cardholder name">
              <input className="input" value={f.cardholder} onChange={(e) => setF({ ...f, cardholder: e.target.value })} onFocus={() => setFlip(false)} required />
            </Field>
            <Field label="Card number" hint="Test card: 4242 4242 4242 4242 · decline test: 4000 0000 0000 0002">
              <input className="input mono" inputMode="numeric" value={f.cardNumber} onChange={(e) => setNum(e.target.value)} onFocus={() => setFlip(false)} placeholder="1234 5678 9012 3456" required />
            </Field>
            <div className="form-grid">
              <Field label="Expiry">
                <input className="input mono" value={f.expiry} onChange={(e) => setExp(e.target.value)} onFocus={() => setFlip(false)} placeholder="MM/YY" required />
              </Field>
              <Field label="CVV">
                <input className="input mono" inputMode="numeric" value={f.cvv} onChange={(e) => setF({ ...f, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })} onFocus={() => setFlip(true)} onBlur={() => setFlip(false)} placeholder="123" required />
              </Field>
            </div>
            <Button type="submit" size="lg" block loading={busy} icon={Lock}>Pay {money(invoice.amount)}</Button>
            <div className="row muted small" style={{ justifyContent: 'center' }}><ShieldCheck size={14} /> Prototype gateway · no real charge · only last 4 digits are stored</div>
          </form>
        </div>
      )}
    </Modal>
  );
}
