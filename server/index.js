import express from 'express';
import cors from 'cors';
import { ensureSeed } from './seed.js';
import { runAutomation } from './lib/automation.js';
import { setting } from './lib/core.js';
import authRoutes from './routes/auth.js';
import projectRoutes from './routes/projects.js';
import workRoutes from './routes/work.js';
import financeRoutes from './routes/finance.js';
import adminRoutes from './routes/admin.js';

const PORT = process.env.API_PORT || 5000; // not PORT: dev tools often set PORT for the web server
const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, at: new Date().toISOString() }));
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api', workRoutes);
app.use('/api', adminRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: `No route ${req.method} ${req.originalUrl}` }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

ensureSeed();
runAutomation();
let timer;
function schedule() {
  clearTimeout(timer);
  const secs = Math.max(10, Number(setting('automationIntervalSeconds') || 60));
  timer = setTimeout(() => {
    try {
      runAutomation();
    } catch (e) {
      console.error('[automation]', e);
    }
    schedule();
  }, secs * 1000);
}
schedule();

app.listen(PORT, () => console.log(`NovaTech IIS API running on http://localhost:${PORT}`));

// Vercel's Express runtime serves the exported app.
export default app;
