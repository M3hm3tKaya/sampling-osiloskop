// PCB kurucu (KiCad Python) için girdi: bileşenler, footprint, pin→net, net sınıfları
import fs from 'node:fs';
import { COMPONENTS, NETINFO, NETS } from '../../public/js/design/design.js';
import { fpOf } from '../lib/fpmap.mjs';
import { LIB } from '../../public/js/design/library.js';
const RF_TP = new Set(['TP1', 'TP3', 'TP4', 'TP5']);
const comps = COMPONENTS.map((c) => ({ ref: c.ref, value: c.value, fp: RF_TP.has(c.ref) ? 'ETS2G:TP_RF_GND' : fpOf(c), pins: { ...c.pins }, dnp: !!c.dnp, part: c.part, mpn: c.mpn || '', desc: c.desc || '', ds: LIB[c.part].ds || '', bom: !/^(TP|H)\d/.test(c.ref) }));
const nets = [...NETS.keys()].map((n) => ({ name: n, cls: NETINFO[n]?.cls || 'DIG', imax: NETINFO[n]?.imax || 0 }));
// NC pinleri: KiCad şemada her NC pine tek pedli "unconnected-(REF-AD-PadN)" neti verir; PCB pedi de aynı netle
// eşleşmelidir (şema eşliği). Adlar tahmin edilmez — KiCad'in ürettiği netlistten okunur.
const NETFILE = 'export/ETS-2G.net';
let nNc = 0;
if (fs.existsSync(NETFILE)) {
  const txt = fs.readFileSync(NETFILE, 'utf8');
  const re = /\(name "(unconnected-[^"]*)"\)\s*(?:\(class "[^"]*"\)\s*)?\(node\s*\(ref "([^"]+)"\)\s*\(pin "([^"]+)"\)/g;
  for (let m; (m = re.exec(txt)); ) {
    const c = comps.find((k) => k.ref === m[2]);
    if (!c || c.pins[m[3]]) continue;
    c.pins[m[3]] = m[1]; nets.push({ name: m[1], cls: 'NC', imax: 0 }); nNc++;
  }
}
fs.mkdirSync('export/pcb', { recursive: true });
fs.writeFileSync('export/pcb/input.json', JSON.stringify({ comps, nets }, null, 1));
console.log('bileşen', comps.length, 'net', nets.length, '(NC tek-ped neti', nNc + ')');
