// ============================================================================
// Claude Code sohbet geçmişini ve proje belleğini bilgisayarlar arasında taşır.
//
//   node claude-oturum/oturum.mjs disa   → bu PC'deki oturum(lar) + bellek → claude-oturum/ (git'e girer)
//   node claude-oturum/oturum.mjs ice    → claude-oturum/ → bu PC'nin ~/.claude/projects/<proje-kimliği>/
//
// Claude Code oturumları ~/.claude/projects/<kimlik>/<oturum-id>.jsonl dosyalarında tutar; <kimlik>, proje
// klasörünün tam yolundaki harf/rakam dışı her karakterin '-' yapılmasıyla oluşur
// (D:\CODE-PROJECTS\sampling_osiloskop → D--CODE-PROJECTS-sampling-osiloskop). Repo başka bir yola
// klonlansa da 'ice' komutu kimliği yeni yoldan hesaplar.
// Dışa aktarırken e-posta adresleri (git user.email + OTURUM_GIZLE ortam değişkeni, virgülle ayrılmış)
// "<e-posta gizlendi>" ile değiştirilir; dosyalar gzip ile sıkıştırılır.
// ============================================================================
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const BASE = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
const slug = (p) => p.replace(/[^A-Za-z0-9]/g, '-');
const SRC = path.join(BASE, slug(ROOT));
const OUT_S = path.join(HERE, 'oturumlar'), OUT_M = path.join(HERE, 'bellek');
const cmd = process.argv[2];
const force = process.argv.includes('--uzerine-yaz');

function hidden() {
  const list = (process.env.OTURUM_GIZLE || '').split(',').map((s) => s.trim()).filter(Boolean);
  try { const e = execFileSync('git', ['config', 'user.email'], { encoding: 'utf8' }).trim(); if (e) list.push(e); } catch { /* git yoksa */ }
  return [...new Set(list)];
}

if (cmd === 'disa') {
  if (!fs.existsSync(SRC)) { console.error('Oturum klasörü yok:', SRC); process.exit(1); }
  fs.mkdirSync(OUT_S, { recursive: true }); fs.mkdirSync(OUT_M, { recursive: true });
  const gizle = hidden();
  for (const f of fs.readdirSync(SRC).filter((f) => f.endsWith('.jsonl'))) {
    let txt = fs.readFileSync(path.join(SRC, f), 'utf8');
    let n = 0;
    for (const e of gizle) { const parts = txt.split(e); n += parts.length - 1; txt = parts.join('<e-posta gizlendi>'); }
    const gz = zlib.gzipSync(Buffer.from(txt, 'utf8'), { level: 9 });
    fs.writeFileSync(path.join(OUT_S, f + '.gz'), gz);
    console.log(`oturum ${f}: ${(txt.length / 1e6).toFixed(1)} MB → ${(gz.length / 1e6).toFixed(1)} MB (gizlenen e-posta: ${n})`);
  }
  const mem = path.join(SRC, 'memory');
  if (fs.existsSync(mem)) for (const f of fs.readdirSync(mem).filter((f) => f.endsWith('.md'))) { fs.copyFileSync(path.join(mem, f), path.join(OUT_M, f)); console.log('bellek', f); }
  fs.writeFileSync(path.join(OUT_S, 'kaynak.json'), JSON.stringify({ kok: ROOT }, null, 1) + '\n');   // içe aktarmada eski kök → yeni kök
  console.log('Tamam → claude-oturum/ (git add + commit + push ile gönderin)');
} else if (cmd === 'ice') {
  const DST = SRC; fs.mkdirSync(path.join(DST, 'memory'), { recursive: true });
  console.log('Hedef:', DST);
  for (const f of fs.existsSync(OUT_S) ? fs.readdirSync(OUT_S).filter((f) => f.endsWith('.jsonl.gz')) : []) {
    const dst = path.join(DST, f.replace(/\.gz$/, ''));
    if (fs.existsSync(dst) && !force) { console.log('atlandı (zaten var, --uzerine-yaz ile değiştirin):', path.basename(dst)); continue; }
    let txt = zlib.gunzipSync(fs.readFileSync(path.join(OUT_S, f))).toString('utf8');
    // her mesajdaki çalışma klasörü ("cwd"): eski proje kökü → bu bilgisayardaki kök (alt klasörler korunur)
    const cwdRe = /"cwd":"((?:[^"\\]|\\.)*)"/g;
    let oldRoot = null;
    try { oldRoot = JSON.parse(fs.readFileSync(path.join(OUT_S, 'kaynak.json'), 'utf8')).kok; } catch { /* eski dışa aktarım */ }
    if (!oldRoot) {   // kaynak.json yoksa: en sık geçen cwd = kök
      const cnt = new Map(); for (const m of txt.matchAll(cwdRe)) cnt.set(m[1], (cnt.get(m[1]) || 0) + 1);
      oldRoot = cnt.size ? JSON.parse('"' + [...cnt.entries()].sort((a, b) => b[1] - a[1])[0][0] + '"') : null;
    }
    let nCwd = 0;
    const norm = (p) => p.replace(/[\\/]+$/, '').toLowerCase();
    if (oldRoot && norm(oldRoot) !== norm(ROOT)) {
      txt = txt.replace(cwdRe, (all, v) => {
        const p = JSON.parse('"' + v + '"');
        if (!(p.toLowerCase() === oldRoot.toLowerCase() || p.toLowerCase().startsWith(oldRoot.toLowerCase() + path.sep))) return all;
        nCwd++; return '"cwd":' + JSON.stringify(ROOT + p.slice(oldRoot.length));
      });
    }
    fs.writeFileSync(dst, txt);
    console.log('oturum →', path.basename(dst), oldRoot && nCwd ? `(çalışma klasörü ${nCwd} mesajda: ${oldRoot} → ${ROOT})` : '');
  }
  for (const f of fs.existsSync(OUT_M) ? fs.readdirSync(OUT_M).filter((f) => f.endsWith('.md')) : []) {
    const dst = path.join(DST, 'memory', f);
    if (fs.existsSync(dst) && !force) { console.log('bellek atlandı (zaten var):', f); continue; }
    fs.copyFileSync(path.join(OUT_M, f), dst); console.log('bellek →', f);
  }
  const ids = (fs.existsSync(OUT_S) ? fs.readdirSync(OUT_S) : []).filter((f) => f.endsWith('.jsonl.gz')).map((f) => f.replace('.jsonl.gz', ''));
  console.log('\nDevam etmek için bu klasörde:  claude --resume' + (ids.length ? `   (veya: claude --resume ${ids[ids.length - 1]})` : ''));
} else {
  console.log('Kullanım: node claude-oturum/oturum.mjs disa | ice [--uzerine-yaz]');
}
