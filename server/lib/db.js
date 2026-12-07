// ---------------------------------------------------------------------------
// Flat-file "database".
// Every table is a plain .txt file inside server/data/ holding ONE JSON record
// per line. Lines starting with "#" are comments and are ignored.
// All operations are synchronous, so a single Node process never interleaves
// two writes to the same file.
// ---------------------------------------------------------------------------
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BUNDLED_DATA_DIR = path.join(__dirname, '..', 'data');

// On Vercel the deployed code is read-only; only /tmp is writable. There the
// data lives in /tmp, starting from a copy of the bundled server/data files.
// /tmp is per-instance and temporary, so changes reset when Vercel recycles
// the instance - fine for a demo. DATA_DIR can also be set explicitly.
export const DATA_DIR =
  process.env.DATA_DIR || (process.env.VERCEL ? path.join('/tmp', 'novatech-data') : BUNDLED_DATA_DIR);

if (DATA_DIR !== BUNDLED_DATA_DIR && !fs.existsSync(path.join(DATA_DIR, 'users.txt'))) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(BUNDLED_DATA_DIR)) {
    for (const f of fs.readdirSync(BUNDLED_DATA_DIR).filter((f) => f.endsWith('.txt'))) {
      fs.copyFileSync(path.join(BUNDLED_DATA_DIR, f), path.join(DATA_DIR, f));
    }
  }
  // If the bundled files were not shipped, ensureSeed() in index.js regenerates the demo data.
}

const filePath = (table) => path.join(DATA_DIR, `${table}.txt`);
export const now = () => new Date().toISOString();

export function exists(table) {
  return fs.existsSync(filePath(table));
}

export function all(table) {
  const fp = filePath(table);
  if (!fs.existsSync(fp)) return [];
  return fs
    .readFileSync(fp, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trimStart().startsWith('#'))
    .map((line, i) => {
      try {
        return JSON.parse(line);
      } catch {
        console.warn(`[db] skipped malformed line ${i + 1} in ${table}.txt`);
        return null;
      }
    })
    .filter(Boolean);
}

export function save(table, rows) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const header = `# NovaTech IIS data file: ${table}.txt | one JSON record per line | ${rows.length} record(s)\n`;
  fs.writeFileSync(filePath(table), header + rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''), 'utf8');
}

export const find = (table, pred) => all(table).find(pred) || null;
export const where = (table, pred) => all(table).filter(pred);
export const byId = (table, id) => (id ? find(table, (r) => r.id === id) : null);

export function insert(table, row) {
  const rows = all(table);
  rows.push(row);
  save(table, rows);
  return row;
}

export function update(table, id, patch) {
  const rows = all(table);
  const i = rows.findIndex((r) => r.id === id);
  if (i < 0) return null;
  const next = typeof patch === 'function' ? patch(rows[i]) : { ...rows[i], ...patch };
  rows[i] = { ...next, updatedAt: now() };
  save(table, rows);
  return rows[i];
}

export function remove(table, id) {
  const rows = all(table);
  const kept = rows.filter((r) => r.id !== id);
  save(table, kept);
  return kept.length !== rows.length;
}

export function nextId(table, prefix, start = 1001) {
  const nums = all(table)
    .map((r) => parseInt(String(r.id).split('-').pop(), 10))
    .filter((n) => !Number.isNaN(n));
  const n = nums.length ? Math.max(...nums) + 1 : start;
  return `${prefix}-${n}`;
}
