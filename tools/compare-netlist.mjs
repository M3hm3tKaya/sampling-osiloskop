// KiCad'in çıkardığı netlist ile tasarım netlistini pin düzeyinde karşılaştırır.
// Kullanım: node tools/compare-netlist.mjs [export/ETS-2G.net]
import fs from 'node:fs';
import { NETS } from '../public/js/design/design.js';

export function parseKicadNet(txt) {
  const kicad = new Map();
  txt = txt.replace(/\s+/g, ' ');
  const blocks = txt.split(/\(net \(code /).slice(1);
  for (const b of blocks) {
    const nm = b.match(/\(name "((?:[^"\\]|\\.)*)"\)/);
    if (!nm) continue;
    const nodes = [...b.matchAll(/\(node \(ref "([^"]+)"\) \(pin "([^"]+)"\)/g)].map((x) => `${x[1]}.${x[2]}`).filter((s) => !s.startsWith('#'));
    if (nodes.length > 1 || (nodes.length === 1 && !nm[1].startsWith('unconnected-'))) kicad.set(nm[1], new Set(nodes));
  }
  return kicad;
}

export function compare(kicad) {
  const mine = new Map([...NETS].map(([k, v]) => [k, new Set(v.nodes.map((x) => `${x.ref}.${x.pin}`))]));
  const out = { errors: [], renamed: [] };
  const nodeToK = new Map();
  for (const [k, s] of kicad) for (const nd of s) nodeToK.set(nd, k);
  for (const [name, s] of mine) {
    const ks = new Set([...s].map((nd) => nodeToK.get(nd)));
    if (ks.size !== 1 || ks.has(undefined)) { out.errors.push(`${name}: KiCad'de ${ks.size} parçaya bölünmüş → ${[...ks].join(', ')}`); continue; }
    const kn = [...ks][0];
    const extra = [...kicad.get(kn)].filter((x) => !s.has(x));
    if (extra.length) out.errors.push(`${name}: KiCad netinde fazladan pin (kısa devre) → ${extra.join(', ')}`);
    const clean = kn.replace(/^\//, '');
    if (clean !== name) out.renamed.push(`${name} ↔ "${kn}"`);
  }
  const myNodes = new Set([...mine.values()].flatMap((s) => [...s]));
  const stray = [...nodeToK.keys()].filter((nd) => !myNodes.has(nd));
  if (stray.length) out.errors.push(`KiCad'de bağlı ama tasarımda NC olan pinler: ${stray.join(', ')}`);
  out.kicadNets = kicad.size; out.myNets = mine.size;
  out.pins = myNodes.size;
  return out;
}

if (process.argv[1] && process.argv[1].endsWith('compare-netlist.mjs')) {
  const r = compare(parseKicadNet(fs.readFileSync(process.argv[2] || 'export/ETS-2G.net', 'utf8')));
  for (const e of r.errors) console.log('✗', e);
  for (const e of r.renamed) console.log('i', e);
  console.log(`\nKiCad: ${r.kicadNets} net · Tasarım: ${r.myNets} net · ${r.pins} bağlı pin · ${r.errors.length ? r.errors.length + ' UYUŞMAZLIK' : 'BİREBİR EŞLEŞME ✓'}`);
  process.exit(r.errors.length ? 1 : 0);
}
