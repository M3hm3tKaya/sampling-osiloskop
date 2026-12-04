// ============================================================================
// ETS-2G — uçtan uca üretim + bağımsız doğrulama zinciri
//   node tools/build-all.mjs [--route] [--skip-pcb]
//   --route : Freerouting'i yeniden çalıştırır (yoksa mevcut ETS-2G.ses kullanılır)
// ============================================================================
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { runChecks } from '../public/js/design/checks.js';
import { buildSchematic } from '../public/js/design/schematic.js';
import { exportKicad } from './export-kicad.mjs';
import { parseKicadNet, compare } from './compare-netlist.mjs';
import { COMPONENTS } from '../public/js/design/design.js';

const ROOT = path.resolve('.');
const EXP = path.join(ROOT, 'export');
// KiCad 10 kurulum yolu: KICAD_DIR ortam değişkeni veya varsayılan kullanıcı kurulumu (%LOCALAPPDATA%\Programs\KiCad\10.0)
const KDIR = path.join(process.env.KICAD_DIR || path.join(process.env.LOCALAPPDATA || '', 'Programs/KiCad/10.0'), 'bin');
const KCLI = path.join(KDIR, 'kicad-cli.exe'), KPY = path.join(KDIR, 'python.exe');
const args = process.argv.slice(2);
const items = [];
const step = (name, fn) => {
  process.stdout.write(`▶ ${name} … `);
  try { const r = fn(); items.push({ name, ok: r.ok, detail: r.detail }); console.log(r.ok ? '✓' : '✗', r.detail); return r; }
  catch (e) { items.push({ name, ok: false, detail: String(e.message).slice(0, 300) }); console.log('✗', e.message); return { ok: false }; }
};
const run = (exe, a, cwd = ROOT, timeout = 600000) => spawnSync(exe, a, { cwd, encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024 });

// 1) tasarım kontrolleri
step('Tasarım kontrolleri (ERC + seviye + güç + zamanlama)', () => {
  const { summary } = runChecks();
  return { ok: summary.err === 0, detail: `${summary.ok} OK, ${summary.warn} uyarı, ${summary.err} hata, ${summary.info} bilgi` };
});
// 2) şema motoru
step('Şema motoru (tel/etiket kısa devresi, sarkık uç)', () => {
  const { sheets, errors } = buildSchematic();
  return { ok: errors.length === 0, detail: `${sheets.length} sayfa, ${sheets.reduce((s, x) => s + x.parts.length, 0)} sembol, ${errors.length} hata` };
});
// 3) KiCad şeması
step('KiCad 6 şema dosyası (EasyEDA Pro uyumlu)', () => { const r = exportKicad(); return { ok: fs.existsSync(r.file), detail: path.basename(r.file) }; });
// 4) netlist karşılaştırma
step('KiCad netlisti ↔ tasarım netlisti (pin pin)', () => {
  const r = run(KCLI, ['sch', 'export', 'netlist', '--format', 'kicadsexpr', '-o', 'ETS-2G.net', 'ETS-2G.kicad_sch'], EXP);
  if (r.status) throw new Error(r.stderr || 'netlist çıkarılamadı');
  const c = compare(parseKicadNet(fs.readFileSync(path.join(EXP, 'ETS-2G.net'), 'utf8')));
  return { ok: c.errors.length === 0, detail: `KiCad ${c.kicadNets} net / tasarım ${c.myNets} net, ${c.pins} pin — ${c.errors.length ? c.errors.join('; ') : 'birebir eşleşme'}` };
});
// 5) ERC
step('KiCad ERC', () => {
  run(KCLI, ['sch', 'erc', '--format', 'report', '-o', 'erc.rpt', 'ETS-2G.kicad_sch'], EXP);
  const t = fs.readFileSync(path.join(EXP, 'erc.rpt'), 'utf8');
  const m = t.match(/ERC messages: (\d+)\s+Errors (\d+)\s+Warnings (\d+)/);
  return { ok: m && +m[2] === 0, detail: m ? `${m[1]} mesaj, ${m[2]} hata, ${m[3]} uyarı` : 'rapor okunamadı' };
});
// 6) şema PDF
step('Şema PDF', () => {
  const r = run(KCLI, ['sch', 'export', 'pdf', '-o', 'ETS-2G_sema.pdf', 'ETS-2G.kicad_sch'], EXP);
  return { ok: fs.existsSync(path.join(EXP, 'ETS-2G_sema.pdf')), detail: r.status ? r.stderr.slice(0, 200) : 'ETS-2G_sema.pdf' };
});

if (!args.includes('--skip-pcb')) {
  // 7) PCB
  step('PCB yerleşim (KiCad pcbnew, resmi footprint\'ler)', () => {
    execFileSync('node', ['tools/pcb/make-input.mjs'], { cwd: ROOT });
    const r = run(KPY, ['build_pcb.py', 'place'], path.join(ROOT, 'tools/pcb'));
    const ov = (r.stdout.match(/courtyard çakışma sayısı: (\d+)/) || [])[1];
    return { ok: r.status === 0 && ov === '0', detail: `courtyard çakışması: ${ov}` };
  });
  step('Ön-yönlendirme (RF zinciri, VTH, LE çifti + Thevenin, LMH7322 EP, GND fanout, B.Cu koridoru) + DSN', () => {
    const r = run(KPY, ['route_pcb.py', 'prep'], path.join(ROOT, 'tools/pcb'));
    const f = (r.stdout.match(/GND fanout: (\d+) başarısız: (.*)/) || []);
    return { ok: r.status === 0 && f[2] === '[]', detail: `GND fanout ${f[1]}, başarısız ${f[2]}` };
  });
  // Üç geçişli yönlendirme: (P) güç katı daraltmasız → kilit · (A) zamanlama-kritik çiftler yalnız F.Cu → kilit + altlarına
  // B.Cu yasak koridoru · (B) kalan netler (boyun ≥ 0.25 mm). Her geçişin sonucu sonrakine sabit iz olarak aktarılır.
  const ALL = ['kicad_default', 'GND', 'PWR', 'PWRHI', 'PWRSTG', 'ECL', 'ECLTOP', 'ANA', 'RF50'];
  const only = (...keep) => ALL.filter((c) => !keep.includes(c)).join(',');
  const fr = (inp, out, ignore, log, mp, extra = '') => {
    const a2 = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'tools/pcb/run_freerouting.ps1'), '-MaxPasses', String(mp), '-TimeoutSec', '2400', '-In', inp, '-Out', out, '-Ignore', ignore, '-Log', log];
    if (extra) a2.push('-Extra', extra);
    const r = run('powershell.exe', a2, ROOT, 2500000);
    const lf = path.join(EXP, 'pcb', log + '_out.log');
    const txt = fs.existsSync(lf) ? fs.readFileSync(lf, 'utf8') : '';
    const last = (txt.match(/\((\d+ unrouted[^)]*)\)/g) || []).pop();
    return { ok: fs.existsSync(path.join(EXP, 'pcb', out)), detail: `${(r.stdout || '').trim()} · son: ${last || '?'}` };
  };
  const lockStep = (st, tag) => {
    const r = run(KPY, ['route_pcb.py', st], path.join(ROOT, 'tools/pcb'));
    const m = r.stdout.match(new RegExp(tag + String.raw`: kilitlenen iz (\d+)\D+?(\d+)\D+?(\d+)\D+?(\d+)`));   // kodlamadan bağımsız
    return { ok: r.status === 0 && m && m[2] === '0' && m[4] === '0', detail: m ? `${m[1]} iz kilitlendi, ECLTOP alt kat/via ${m[2]}, ${m[3]} B.Cu koridoru, daralmış güç izi ${m[4]}` : (r.stderr || r.stdout || '').slice(-300) };
  };
  if (args.includes('--route')) step('Freerouting P: güç katı (LM2596 döngüsü) daraltmasız', () => fr('ETS-2G.dsn', 'ETS-2G_p.ses', only('PWRSTG'), 'frp', 40, '--router.automatic_neckdown=false'));
  step('Güç katı izlerini kilitle (DSN-A)', () => lockStep('lockP', 'P'));
  if (args.includes('--route')) step('Freerouting A: kısa ECL çiftleri (DLY_IN/INN, CMP_P/N) öncelikli', () => fr('ETS-2G_a.dsn', 'ETS-2G_a.ses', only('ECL'), 'fra', 40));
  step('ECL çift izlerini kilitle (DSN-B)', () => lockStep('prep2', 'A'));
  if (args.includes('--route')) step('Freerouting B: kalan netler (GND dökümlere; boyun ≥ 0.25 mm)', () => {
    const r = fr('ETS-2G_b.dsn', 'ETS-2G.ses', 'GND', 'frb', 60, '--router.neck_width_um=250');
    if (r.ok) fs.copyFileSync(path.join(EXP, 'pcb', 'prep_hash.txt'), path.join(EXP, 'pcb', 'routed_hash.txt'));
    return r;
  });
  step('Yönlendirme ↔ hazırlık kartı tutarlılığı (parmak izi)', () => {
    const rd = (f) => (fs.existsSync(path.join(EXP, 'pcb', f)) ? fs.readFileSync(path.join(EXP, 'pcb', f), 'utf8').trim() : '');
    const a = rd('prep_hash.txt'), b2 = rd('routed_hash.txt');
    return { ok: a && a === b2, detail: a === b2 ? `eşleşiyor (${a})` : `UYUMSUZ: hazırlık ${a} ≠ yönlendirme ${b2 || 'yok'} → "npm run all:route" ile yeniden yönlendirin` };
  });
  step('SES içe aktarma + GND dökümü + via çiti + dikiş viaları', () => {
    const r = run(KPY, ['route_pcb.py', 'finish'], path.join(ROOT, 'tools/pcb'));
    const m = r.stdout.match(/via çiti: (\d+) dikiş viası: (\d+)/);
    return { ok: r.status === 0, detail: m ? `via çiti ${m[1]}, dikiş ${m[2]}` : (r.stderr || r.stdout).slice(-300) };
  });
  // 8) DRC
  step('KiCad DRC (döküm yeniden doldurularak + şema eşliği)', () => {
    run(KCLI, ['pcb', 'drc', '--format', 'json', '--schematic-parity', '--refill-zones', '--severity-error', '--severity-warning', '-o', 'drc.json', 'ETS-2G.kicad_pcb'], EXP);
    const d = JSON.parse(fs.readFileSync(path.join(EXP, 'drc.json'), 'utf8'));
    const v = d.violations || [], u = d.unconnected_items || [], p = d.schematic_parity || [];
    const byType = {};
    for (const x of v) byType[x.type] = (byType[x.type] || 0) + 1;
    const err = v.filter((x) => x.severity === 'error').length + u.length, warn = v.filter((x) => x.severity === 'warning').length;
    const pj = path.join(ROOT, 'public/data/pcb.json');
    const pcb = JSON.parse(fs.readFileSync(pj, 'utf8'));
    pcb.stats = { ...(pcb.stats || {}), drc: { err, warn, unconnected: u.length, parity: p.length, byType } };
    fs.writeFileSync(pj, JSON.stringify(pcb));
    return { ok: err === 0, detail: `${err} hata (bağlanmamış ${u.length}), ${warn} uyarı, şema eşliği sorunları ${p.length} · ${Object.entries(byType).map(([k, n]) => k + ' ' + n).join(', ')}` };
  });
  // 9) üretim çıktıları
  step('Gerber + delik dosyaları', () => {
    const g = path.join(EXP, 'gerber'); fs.rmSync(g, { recursive: true, force: true }); fs.mkdirSync(g);
    run(KCLI, ['pcb', 'export', 'gerbers', '-o', g + '/', '-l', 'F.Cu,B.Cu,F.SilkS,B.SilkS,F.Mask,B.Mask,F.Paste,Edge.Cuts', 'ETS-2G.kicad_pcb'], EXP);
    run(KCLI, ['pcb', 'export', 'drill', '-o', g + '/', 'ETS-2G.kicad_pcb'], EXP);
    const n = fs.readdirSync(g).length;
    zip(path.join(EXP, 'ETS-2G_gerber.zip'), g);
    return { ok: n >= 8, detail: `${n} dosya → ETS-2G_gerber.zip` };
  });
  step('Dizgi (pick-and-place) dosyası', () => {
    run(KCLI, ['pcb', 'export', 'pos', '--format', 'csv', '--units', 'mm', '--side', 'front', '-o', 'ETS-2G_pos.csv', 'ETS-2G.kicad_pcb'], EXP);
    return { ok: fs.existsSync(path.join(EXP, 'ETS-2G_pos.csv')), detail: 'ETS-2G_pos.csv' };
  });
  // 3B: KiCad STEP modelleriyle tam kart (STEP + GLB) + ışın izlemeli görüntüler + EasyEDA eşleştirme tablosu.
  // EasyEDA'nın KiCad içe aktarıcısı yalnız model adını taşır (geometri yok) → bu dosyalar 3B'nin bağımsız kaynağıdır.
  step('3B: kart STEP + GLB + görüntüler (KiCad modelleri) + EasyEDA model tablosu', () => {
    const r1 = run(KCLI, ['pcb', 'export', 'step', '-f', '--subst-models', '--include-silkscreen', '--include-soldermask', '-o', 'ETS-2G_3B.step', 'ETS-2G.kicad_pcb'], EXP, 1800000);
    const lg = (r1.stdout || '') + (r1.stderr || '');
    const miss = [...new Set(lg.split(/\r?\n/).filter((l) => /cannot|could not|not found|failed|bulunamad/i.test(l)).map((l) => l.trim()))];
    run(KCLI, ['pcb', 'export', 'glb', '-f', '--subst-models', '--include-silkscreen', '--include-soldermask', '-o', 'ETS-2G_3B.glb', 'ETS-2G.kicad_pcb'], EXP, 1800000);
    const img = path.join(ROOT, 'public', 'img'); fs.mkdirSync(img, { recursive: true });
    const views = [['ust', ['--side', 'top']], ['alt', ['--side', 'bottom']], ['izo', ['--side', 'top', '--rotate', '-45,0,30', '--perspective', '--zoom', '0.85']]];
    for (const [n, a] of views) run(KCLI, ['pcb', 'render', '-o', path.join(img, `pcb3d_${n}.png`), '-w', '1800', '-h', '1350', '--quality', 'high', '--background', 'opaque', ...a, 'ETS-2G.kicad_pcb'], EXP, 1800000);
    // EasyEDA "Araçlar → 3D Model Yöneticisi" için: ayak izi → adet/ref → KiCad modeli → arama önerisi
    const pcbTxt = fs.readFileSync(path.join(EXP, 'ETS-2G.kicad_pcb'), 'utf8');
    const rows = new Map();
    // ayak izi blokları: her blok bir sonraki üst düzey öğeye kadar (modelsiz ayak izi komşusunun modelini almasın)
    const blocks = pcbTxt.split(/\n\t\(footprint /).slice(1).map((bk) => '(footprint ' + bk.split(/\n\t\((?:gr_|segment|via|zone|arc|net |group|dimension|image|target)/)[0]);
    for (const bk of blocks) {
      const m = [null, (bk.match(/^\(footprint "([^"]+)"/) || [])[1], (bk.match(/\(property "Reference" "([^"]+)"/) || [])[1], (bk.match(/\(model "([^"]+)"/) || [])[1]];
      if (!m[1] || !m[2]) continue;
      const fp = m[1], ref = m[2], model = m[3] ? m[3].split('/').pop() : '— (modeli yok)';
      if (!rows.has(fp)) rows.set(fp, { refs: [], model }); rows.get(fp).refs.push(ref);
    }
    const hint = (fp) => {
      const n = fp.split(':').pop();
      const r = [[/^R_(\d{4})/, (x) => `R${x[1]}`], [/^C_(\d{4})/, (x) => `C${x[1]}`], [/^LED_(\d{4})/, (x) => `LED${x[1]}`], [/^CP_Elec_(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)/, (x) => `CAP-SMD_BD${x[1]}`],
        [/^(SOT-\d+(?:-\d+)?)/, (x) => x[1]], [/^(TO-\d+-\d+)/, (x) => x[1]], [/^(TQFP-\d+)_(\d+)x/, (x) => `${x[1]}_L${x[2]}.0`], [/^(W?QFN-\d+)[^_]*_(\d+)x(\d+)/, (x) => `${x[1]}_L${x[2]}.0-W${x[3]}.0`],
        [/^(SOIC-\d+)/, (x) => x[1]], [/^(MSOP-\d+)/, (x) => x[1]], [/^(TSSOP-\d+)/, (x) => x[1]], [/^D_(SM[ABC])/, (x) => x[1]], [/^PinHeader_1x(\d+)_P2\.54/, (x) => `HDR-TH_${x[1]}P-P2.54-V`],
        [/^PinSocket_1x(\d+)_P2\.54/, (x) => `HDR-TH_${x[1]}P-P2.54-V-F`], [/MSTBA_2,5_(\d+)-G-5,08/, (x) => `CONN-TH_${x[1]}P-P5.08`], [/^L_(\d+(?:\.\d+)?)x/, (x) => `IND-SMD_L${x[1]}`], [/SMA_EDGE/, () => 'SMA-SMD_KE'], [/RK09/, () => 'RES-ADJ-TH_RK09']];
      for (const [re, f] of r) { const x = n.match(re); if (x) return f(x); }
      return n;
    };
    const lines = ['# EasyEDA Pro — 3B model eşleştirme tablosu', '', 'EasyEDA\'nın KiCad içe aktarıcısı yalnız model **adını** taşır; STEP geometrisini almaz. Bu yüzden içe aktarılan kartta 3B gövdeler görünmez.',
      'Çözüm: PCB editöründe **Tools → 3D Model Manager** (Araçlar → 3D Model Yöneticisi) penceresinde aşağıdaki her ayak izi için kütüphaneden model arayıp atayın. Ardından **View → 3D Preview** ile kontrol edin. KiCad modelleriyle tam 3B kart: `ETS-2G_3B.step` / `ETS-2G_3B.glb`.', '',
      '| # | Ayak izi (KiCad) | Adet | Referanslar | KiCad 3B modeli | EasyEDA\'da arama önerisi |', '|---|---|---|---|---|---|'];
    [...rows.entries()].sort((a, b) => b[1].refs.length - a[1].refs.length).forEach(([fp, r], i) => lines.push(`| ${i + 1} | ${fp} | ${r.refs.length} | ${r.refs.slice(0, 12).join(' ')}${r.refs.length > 12 ? ' …' : ''} | ${r.model} | ${hint(fp)} |`));
    fs.writeFileSync(path.join(EXP, 'EasyEDA_3B_model_tablosu.md'), lines.join('\n') + '\n', 'utf8');
    const ok = ['ETS-2G_3B.step', 'ETS-2G_3B.glb'].every((f) => fs.existsSync(path.join(EXP, f)) && fs.statSync(path.join(EXP, f)).size > 100000) && views.every(([n]) => fs.existsSync(path.join(img, `pcb3d_${n}.png`)));
    const sz = (f) => (fs.statSync(path.join(EXP, f)).size / 1e6).toFixed(1);
    // bilinen eksik: Alps RK09K (KiCad 10 kütüphanesinde yok, benzeri de yok) → U26/U27 modelsiz; başka eksik çıkarsa adım başarısız
    const known = (l) => /RK09K|for U2[67]\./.test(l);
    const unk = miss.filter((l) => !known(l) && !/self-interference/i.test(l));
    return { ok: ok && unk.length === 0, detail: `STEP ${sz('ETS-2G_3B.step')} MB, GLB ${sz('ETS-2G_3B.glb')} MB, 3 görüntü · ${rows.size} farklı ayak izi tablosu · modelsiz: ${miss.some(known) ? 'U26/U27 (Alps RK09K, KiCad kütüphanesinde yok)' : 'yok'}${unk.length ? ' · BEKLENMEYEN: ' + unk.slice(0, 3).join(' | ') : ''}` };
  });
}
// 10) BOM + proje paketi
step('BOM CSV', () => {
  const g = new Map();
  for (const c of COMPONENTS) { const k = [c.part, c.value, c.fp, c.mpn || ''].join('|'); if (!g.has(k)) g.set(k, { ...c, refs: [] }); g.get(k).refs.push(c.ref); }
  const csv = ['Miktar;Referanslar;Değer;Kılıf;Önerilen parça;Anma', ...[...g.values()].map((r) => [r.refs.length, r.refs.join(' '), r.value, r.fp, r.mpn || '', r.rating || ''].join(';'))].join('\n');
  fs.writeFileSync(path.join(EXP, 'ETS-2G_BOM.csv'), '\ufeff' + csv, 'utf8');
  return { ok: true, detail: `${g.size} kalem` };
});
step('EasyEDA Pro / KiCad proje paketi (zip)', () => {
  const pk = path.join(EXP, '_paket'); fs.rmSync(pk, { recursive: true, force: true }); fs.mkdirSync(pk);
  for (const f of ['ETS-2G.kicad_sch', 'ETS-2G.kicad_pcb', 'ETS-2G.kicad_pro', 'ETS2G.kicad_sym', 'sym-lib-table', 'fp-lib-table', 'ETS-2G_sema.pdf', 'ETS-2G_BOM.csv'])
    if (fs.existsSync(path.join(EXP, f))) fs.copyFileSync(path.join(EXP, f), path.join(pk, f));
  fs.cpSync(path.join(EXP, 'ETS2G.pretty'), path.join(pk, 'ETS2G.pretty'), { recursive: true });
  zip(path.join(EXP, 'ETS-2G_EasyEDA_KiCad_proje.zip'), pk);
  return { ok: true, detail: fs.readdirSync(pk).join(', ') };
});

// EasyEDA Pro'nun kendi içe aktarma motoru (chameleon) ile paketi dönüştür → hata yok + nesne sayıları kartla aynı mı?
step('EasyEDA Pro içe aktarma testi (EasyEDA dönüştürücüsü) + .epro', () => {
  const base = path.join(process.env.LOCALAPPDATA || '', 'Programs/easyeda-pro/resources/app/assets/chameleon');
  if (!fs.existsSync(base)) return { ok: true, detail: 'EasyEDA Pro kurulu değil — atlandı' };
  const ver = fs.readdirSync(base).filter((d) => fs.existsSync(path.join(base, d, 'js/convert-node-server.js'))).sort().pop();
  const cdir = path.join(base, ver, 'js');
  const out = path.join(EXP, 'easyeda'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const params = { decodingOptions: { decodingType: 'kicad', decodingFilePath: path.join(EXP, 'ETS-2G_EasyEDA_KiCad_proje.zip').split(path.sep).join('/') },
    encodingOptions: { encodingType: 'easyeda-pro', savingDirPath: out.split(path.sep).join('/'), savingFileName: 'ETS-2G' } };
  fs.writeFileSync(path.join(out, 'params.json'), JSON.stringify(params));
  const r = spawnSync('node', ['convert-node-server.js', '--cmd', 'conversion', '--params-path', path.join(out, 'params.json')], { cwd: cdir, encoding: 'utf8', timeout: 600000, maxBuffer: 64 * 1024 * 1024 });
  const log = (r.stdout || '') + (r.stderr || '');
  fs.writeFileSync(path.join(out, 'donusum.log'), log);
  const errs = (log.match(/(TypeError|ReferenceError|RangeError|\[ZIP Parsing Error\]|Error:)/g) || []).length;
  const epro = path.join(out, 'ETS-2G.epro');
  if (!fs.existsSync(epro)) return { ok: false, detail: 'dönüştürme çıktısı yok · hata ' + errs };
  const x = path.join(out, 'x'); fs.mkdirSync(x, { recursive: true });
  spawnSync('C:/Windows/System32/tar.exe', ['-x', '-f', epro, '-C', x]);
  const find = (dir, ext) => fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith(ext)).map((f) => path.join(dir, f));
  const cnt = (txt, tag) => txt.split('\n').filter((l) => l.startsWith('["' + tag + '"')).length;
  const pcbTxt = find(x, '.epcb').map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const schTxt = find(x, '.esch').map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const pj = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/pcb.json'), 'utf8'));
  const got = { parça: cnt(pcbTxt, 'COMPONENT'), via: cnt(pcbTxt, 'VIA'), iz: cnt(pcbTxt, 'LINE'), döküm: cnt(pcbTxt, 'POUR'), şemaTel: cnt(schTxt, 'WIRE') };
  const want = { parça: pj.comps.length, via: pj.vias.length, iz: pj.tracks.length };
  fs.copyFileSync(epro, path.join(EXP, 'ETS-2G.epro'));
  const unenc = (log.match(/Symbol shape ID not encoded/g) || []).length;
  const ok = errs === 0 && got.parça === want.parça && got.via === want.via && Math.abs(got.iz - want.iz) <= 2;
  return { ok, detail: `hata ${errs} · PCB: ${got.parça}/${want.parça} parça, ${got.via}/${want.via} via, ${got.iz}/${want.iz} iz, ${got.döküm} döküm · şema ${got.şemaTel} tel · kodlanamayan sembol şekli ${unenc} (PWR_FLAG, yalnız KiCad ERC) → ETS-2G.epro` };
});

function zip(out, dir) {
  // Windows bsdtar (System32/tar.exe): standart "/" yol ayırıcılı zip (PowerShell Compress-Archive "\\" yazıyordu)
  fs.rmSync(out, { force: true });
  const r = spawnSync('C:/Windows/System32/tar.exe', ['-a', '-c', '-f', out, '-C', dir, ...fs.readdirSync(dir)], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('zip: ' + (r.stderr || r.stdout));
}
const files = fs.readdirSync(EXP).filter((f) => fs.statSync(path.join(EXP, f)).isFile());
fs.writeFileSync(path.join(EXP, 'verification.json'), JSON.stringify({ time: new Date().toLocaleString('tr-TR'), items, files }, null, 2));
const bad = items.filter((i) => !i.ok);
console.log(`\n${items.length - bad.length}/${items.length} adım başarılı${bad.length ? ' — sorunlu: ' + bad.map((b) => b.name).join(', ') : ''}`);
