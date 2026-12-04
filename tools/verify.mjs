// ETS-2G — komut satırı doğrulama: npm run verify
import { runChecks } from '../public/js/design/checks.js';
import fs from 'node:fs';
let pcb = null;
try { const m = await import('../public/js/design/pcb-check.js'); const data = JSON.parse(fs.readFileSync(new URL('../public/data/pcb.json', import.meta.url))); pcb = { checks: m.pcbChecks(data) }; } catch (e) { if (process.argv.includes('--pcb')) console.error('PCB yüklenemedi:', e.message); }
const { results, summary } = runChecks({ pcb });
const icon = { ok: '\x1b[32m✓\x1b[0m', warn: '\x1b[33m!\x1b[0m', err: '\x1b[31m✗\x1b[0m', info: '\x1b[36mi\x1b[0m' };
let cat = '';
for (const r of results) {
  if (r.cat !== cat) { cat = r.cat; console.log(`\n== ${cat} ==`); }
  if (r.status !== 'ok' || process.argv.includes('-v')) console.log(`${icon[r.status]} [${r.id}] ${r.title}\n    ${r.detail}`);
  else console.log(`${icon[r.status]} [${r.id}] ${r.title}`);
}
console.log(`\nÖZET: ${summary.ok} OK, ${summary.warn} uyarı, ${summary.err} hata, ${summary.info} bilgi (toplam ${summary.total})`);
process.exit(summary.err ? 1 : 0);
