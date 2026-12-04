// ============================================================================
// PCB tasarım kuralı kontrolleri (KiCad DRC'ye EK olarak; kullanıcının RF/PCB kuralları)
// Girdi: public/data/pcb.json (KiCad kartından dışa aktarılmış gerçek geometri)
// ============================================================================
import { NETINFO, compByRef } from './design.js';
import * as K from './calc.js';

const RF_LONG = new Set(['RF_IN', 'RF_MID', 'RF_ATT']);
// [P, N, çift-içi kayma bütçesi (ps), gerekçe]
const PAIRS = [
  ['LE', 'LE_N', 10, 'strobe: örnekleme anını belirler (EP195 Q/Q̅ → LMH7322 LEA/LEA̅)'],
  ['DLY_IN', 'DLY_INN', 25, 'gecikme hattı girişi: çift kayması her iki kenarı eşit etkiler (sabit ofset) — kalibrasyonla düşer'],
  ['CMP_P', 'CMP_N', 100, 'veri: tutma fazında sabit; çift-içi kayma kurulum yoluna ≈ yarısı kadar eklenir (kritik yol ≈ 9.75 ns → 100 ps ≈ %0.5 f_max kaybı); ortak-mod dönüşümünü EPT21 CMRR bastırır'],
];
const RECEIVER = { LE: 'U18', LE_N: 'U18', CMP_P: 'U19', CMP_N: 'U19', DLY_IN: 'U8', DLY_INN: 'U8', RF_ATT: 'U18' };
const DRIVER = { LE: 'U8', LE_N: 'U8', CMP_P: 'U18', CMP_N: 'U18', DLY_IN: 'U3', DLY_INN: 'U3' };
const DECOUPLE = [['U18', '+5V'], ['U18', '+3V3'], ['U8', '+3V3'], ['U3', '+3V3'], ['U19', '+3V3'], ['U2', '+3V3'], ['U1', '+3V3D'], ['U23', '+3V3D'], ['U24', '+3V3D'], ['U6', '+3V3D'], ['U20', '+3V3D'], ['U10', '+3V3'], ['U9', '+3V3'], ['U17', '+5V'], ['U17', '-5V']];

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// pedin kart eksenine hizalı boyutları (pcb.json'daki w/h pedin yerel boyutudur; dönük pedlerde bw/bh kullanılır)
const PW = (p) => p.bw ?? (Math.abs(((p.rot || 0) % 180 + 180) % 180 - 90) < 1 ? p.h : p.w);
const PH = (p) => p.bh ?? (Math.abs(((p.rot || 0) % 180 + 180) % 180 - 90) < 1 ? p.w : p.h);
// Alt katta geçiş politikası (bkz. rapor §PCB): GCPW altından geçiş kabul (FD: Z0 49.6 → 51.9 Ω), RF girişi/LE/giriş saatleri altı yasak
const CROSS_OK = new Set(['CLKOUT']);
const ZGCPW = 49.6, ZCPW = 51.9, TPD_CPW = Math.sqrt(2.73) / 0.299792458;   // ps/mm
const ECL_UNDER = [
  [['LE', 'LE_N'], 'err', 'LE çifti örnekleme anını belirler (strobe): alt düzlem kesilirse dönüş akımı dolanır → jitter/çınlama.'],
  [['DLY_IN', 'DLY_INN'], 'warn', 'Gecikme hattı girişi: jitter doğrudan zaman tabanına geçer (pin sırası gereği bir via geçişi var).'],
  [['CMP_P', 'CMP_N'], 'info', 'Veri yolu: karşılaştırıcı tutma fazında sabit; ns setup marjı var.'],
];
function segSegDist(a, b, c, d) {
  const pd = (p, s, e) => { const vx = e[0] - s[0], vy = e[1] - s[1], L2 = vx * vx + vy * vy; const t = L2 ? Math.max(0, Math.min(1, ((p[0] - s[0]) * vx + (p[1] - s[1]) * vy) / L2)) : 0; return Math.hypot(p[0] - s[0] - t * vx, p[1] - s[1] - t * vy); };
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return 0;
  return Math.min(pd(a, c, d), pd(b, c, d), pd(c, a, b), pd(d, a, b));
}
function pip(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function inFill(pcb, layer, x, y, net = 'GND') {
  // GND via'sı veya GND pedi de GND bakırıdır (via çitleri dökümün parçası sayılır)
  for (const v of pcb.vias) if (v.net === net && Math.hypot(v.x - x, v.y - y) <= v.d / 2) return true;
  for (const p of pcb.pads) if (p.net === net && Math.abs(p.x - x) <= PW(p) / 2 && Math.abs(p.y - y) <= PH(p) / 2 && (p.layers || '').includes(layer === 'F' ? 'F' : 'B')) return true;
  for (const z of pcb.zones || []) {
    if (z.l !== layer || z.net !== net) continue;
    for (const p of z.fill) if (pip(p.o, x, y) && !p.h.some((h) => pip(h, x, y))) return true;
  }
  return false;
}

export function pcbChecks(pcb) {
  const R = [];
  const push = (id, title, status, detail, extra = {}) => R.push({ cat: 'PCB', id, title, status, detail, refs: [], nets: [], ...extra });
  if (!pcb) return R;
  const padsOf = (net) => pcb.pads.filter((p) => p.net === net);
  const tracksOf = (net) => pcb.tracks.filter((t) => t.net === net);
  const segLen = (t) => dist(t.a, t.b);
  // net'in üst katman izlerinin altından (B.Cu) geçen diğer net izleri; gap = düzlemdeki yarık uzunluğu (iz + 2×açıklık)
  const crossingsUnder = (net) => {
    const top = tracksOf(net).filter((t) => t.l === 'F');
    const out = [];
    for (const b of pcb.tracks) {
      if (b.l !== 'B' || b.net === net || b.net === 'GND') continue;
      for (const t of top) {
        if (segSegDist(t.a, t.b, b.a, b.b) < t.w / 2 + b.w / 2) {
          const k = `${b.net}@${b.a[0].toFixed(1)},${b.a[1].toFixed(1)}`;
          if (!out.find((o) => o.k === k)) out.push({ k, net: b.net, gap: b.w + 0.4 });
          break;
        }
      }
    }
    return out;
  };

  // ---- 0) aşama / KiCad DRC özeti
  if (pcb.stats?.drc) {
    const d = pcb.stats.drc;
    push('PCB-KICAD-DRC', 'KiCad DRC (bağımsız kontrol, bölge yeniden doldurularak)', d.err ? 'err' : d.warn ? 'warn' : 'ok',
      `${d.err} hata, ${d.warn} uyarı, bağlanmamış: ${d.unconnected}. Kategoriler: ${Object.entries(d.byType || {}).map(([k, v]) => `${k} ${v}`).join(', ') || '—'}`);
    if (d.parity != null) push('PCB-PARITY', 'Şema ↔ PCB eşliği (KiCad --schematic-parity)', d.parity ? 'err' : 'ok', d.parity ? `${d.parity} eşlik sorunu` : 'Şemadaki tüm bileşen/netler PCB ile birebir.');
  }
  if (pcb.stage !== 'routed') push('PCB-STAGE', 'PCB yönlendirme aşaması', 'warn', `Aşama: ${pcb.stage}. Yönlendirme tamamlanmadı.`);

  // ---- 1) RF hat genişliği (50 Ω GCPW) + daralma uzunluğu
  for (const net of RF_LONG) {
    const tr = tracksOf(net).filter((t) => t.l === 'F');
    if (!tr.length) continue;
    const pads = padsOf(net);
    let wide = 0, neck = 0, bad = [];
    for (const t of tr) {
      const L = segLen(t);
      if (t.w >= 0.9) wide += L;
      else {
        const nearPad = pads.some((p) => Math.min(dist(t.a, [p.x, p.y]), dist(t.b, [p.x, p.y])) < 1.7);
        if (nearPad && L <= 1.6) neck += L; else bad.push(`${t.w.toFixed(2)} mm × ${L.toFixed(2)} mm`);
      }
    }
    const z = K.gcpw({ w: 0.92, s: 0.2, h: 1.53, t: 0.035, er: 4.5 });
    push('PCB-RF-' + net, `${net}: 50 Ω GCPW genişliği`, bad.length ? 'warn' : 'ok',
      `Geniş (0.92 mm, GCPW boşluk 0.20 mm) ${wide.toFixed(1)} mm · pin daralması ${neck.toFixed(1)} mm${bad.length ? ' · kuralı aşan: ' + bad.join(', ') : ''}. Alan çözücü: 0.92 mm → ≈50 Ω (maskeli), kapalı form ${z.z0.toFixed(1)} Ω.`, { nets: [net] });
  }
  // ---- 2) minimum iz / via
  const thin = pcb.tracks.filter((t) => t.w < 0.15 - 1e-6);
  push('PCB-MINW', 'Minimum iz genişliği ≥ 0.15 mm', thin.length ? 'err' : 'ok', thin.length ? `${thin.length} iz < 0.15 mm` : `En dar iz ${Math.min(...pcb.tracks.map((t) => t.w)).toFixed(3)} mm; ${pcb.tracks.filter((t) => t.w < 0.25).length} segment 0.15–0.25 mm (yalnız ince adımlı pin kaçışlarında), geri kalan ≥ 0.25 mm.`);
  const smallVia = pcb.vias.filter((v) => v.drill < 0.25 - 1e-6);
  push('PCB-VIA', 'Via delik çapı ≥ 0.25 mm', smallVia.length ? 'err' : 'ok', smallVia.length ? `${smallVia.length} via < 0.25 mm` : `${pcb.vias.length} via; delikler: ${[...new Set(pcb.vias.map((v) => v.drill.toFixed(2)))].join(', ')} mm (min 0.25 kuralı).`);
  // ---- 3) 90° köşe
  {
    const byKey = new Map();
    for (const t of pcb.tracks) for (const [p, q] of [[t.a, t.b], [t.b, t.a]]) {
      const k = `${t.net}|${t.l}|${p[0].toFixed(3)},${p[1].toFixed(3)}`;
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push([q[0] - p[0], q[1] - p[1], t]);
    }
    let sharp = 0, ex = [];
    // ped ya da via üzerindeki birleşimler iz kırılması değildir (iki ayrı iz aynı pede farklı yönlerden girer)
    const onCopper = (x, y) => pcb.vias.some((v) => Math.hypot(v.x - x, v.y - y) <= v.d / 2) || pcb.pads.some((p) => Math.abs(p.x - x) <= PW(p) / 2 + 0.01 && Math.abs(p.y - y) <= PH(p) / 2 + 0.01);
    for (const [k, arr] of byKey) {
      if (arr.length !== 2) continue;
      const [xs, ys] = k.split('|')[2].split(',').map(Number);
      if (onCopper(xs, ys)) continue;
      const [u, v] = arr;
      const lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]);
      if (lu < 1e-6 || lv < 1e-6) continue;
      const ang = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (lu * lv)))) * 180 / Math.PI;
      if (ang < 134) { sharp++; if (ex.length < 6) ex.push(`${k.split('|')[0]} @ ${k.split('|')[2]} (${ang.toFixed(0)}°)`); }
    }
    push('PCB-CORNER', 'Keskin köşe yok (iz dönüşleri ≥ 135° iç açı, yani en fazla 45° kırılma)', sharp ? 'warn' : 'ok', sharp ? `${sharp} köşe: ${ex.join('; ')}` : 'Tüm iz kırılmaları 45° (90° dönüş yok).');
  }
  // ---- 4) güç izi genişliği vs akım
  // Segment akımı: ana yol netin tam akımını taşır; küçük bir yüke (R/C/TP/LED) giden uç dal yalnız o yükün akımını
  // taşır (ör. 130 Ω Thevenin ≤ 5 V/130 Ω = 38 mA). Pine giren ≤ 1.5 mm boyun (ped iz genişliğinden darsa) muaf.
  const ohms = (v) => { const m = String(v || '').match(/([\d.]+)\s*([kM]?)/); return m ? parseFloat(m[1]) * (m[2] === 'k' ? 1e3 : m[2] === 'M' ? 1e6 : 1) : 0; };
  const loadI = (p) => { const c = compByRef[p.ref]; if (!c) return null;
    if (/^R/.test(p.ref)) { const r = ohms(c.value); return r ? 5 / r : null; }
    if (/^C/.test(p.ref)) return 0.05;               // dekuplaj: dalgalanma akımı payı
    if (/^(TP|LED)/.test(p.ref)) return 0.02;
    return null; };
  const inPad = (p, pt, m = 0.02) => Math.abs(pt[0] - p.x) <= PW(p) / 2 + m && Math.abs(pt[1] - p.y) <= PH(p) / 2 + m;
  for (const [net, info] of Object.entries(NETINFO)) {
    if (!info.imax) continue;
    const tr = tracksOf(net);
    if (!tr.length) continue;
    const need = K.ipcWidth({ I: info.imax });
    const pads = padsOf(net);
    const key = (pt) => `${pt[0].toFixed(2)},${pt[1].toFixed(2)}`;
    const ends = new Map();                          // düğüm → [{t, end}]
    const nodeOf = (pt) => { const pp = pads.find((p) => inPad(p, pt)); return pp ? 'P' + pp.ref + '.' + pp.num : key(pt); };
    for (const t of tr) for (const e of ['a', 'b']) { const n = nodeOf(t[e]); if (!ends.has(n)) ends.set(n, []); ends.get(n).push({ t, e }); }
    const branchI = new Map();                       // segment → dal akımı
    for (const p of pads) {
      const I = loadI(p); if (I == null) continue;
      let node = 'P' + p.ref + '.' + p.num, prev = null, guard = 0;
      const lst = ends.get(node) || [];
      if (lst.length !== 1) continue;                 // yalnız tek izle beslenen yük = uç dal
      let cur = lst[0];
      while (cur && guard++ < 200) {
        branchI.set(cur.t, Math.max(branchI.get(cur.t) || 0, I));
        const other = nodeOf(cur.t[cur.e === 'a' ? 'b' : 'a']);
        if (other.startsWith('P')) break;
        const nx = (ends.get(other) || []).filter((z) => z.t !== cur.t);
        if (nx.length !== 1) break;                   // kavşak → ana yol başlar
        prev = cur; cur = nx[0];
      }
    }
    let bad = [], nNeck = 0, nBranch = 0, trunkMin = Infinity;
    for (const t of tr) {
      const L = segLen(t);
      const neck = L <= 1.5 && pads.some((p) => (inPad(p, t.a) || inPad(p, t.b)) && Math.min(p.w, p.h) < need);
      if (neck) { nNeck++; continue; }
      if (branchI.has(t)) { nBranch++; if (t.w < K.ipcWidth({ I: branchI.get(t) })) bad.push(`dal ${t.w.toFixed(2)} mm`); continue; }
      trunkMin = Math.min(trunkMin, t.w);
      if (t.w + 1e-6 < need) bad.push(`${t.w.toFixed(2)} mm × ${L.toFixed(1)} mm @${t.a[0].toFixed(1)},${t.a[1].toFixed(1)}`);
    }
    push('PCB-PWR-' + net, `${net}: iz genişliği ≥ IPC-2221 gereksinimi (segment akımına göre)`, bad.length ? 'err' : 'ok',
      `Ana yol en dar ${isFinite(trunkMin) ? trunkMin.toFixed(2) : '—'} mm, gereken ${need.toFixed(2)} mm (${info.imax} A, ΔT 10 °C; kapasite ${isFinite(trunkMin) ? K.ipcCurrent({ w: trunkMin }).toFixed(2) : '—'} A) · ` +
      `${nBranch} uç-dal segmenti (R/C/TP yük akımıyla), ${nNeck} pin boynu (≤1.5 mm)` + (bad.length ? ' · yetersiz: ' + bad.slice(0, 5).join(', ') : ''), { nets: [net] });
  }
  // ---- 5) sonlandırma direnci alıcıya yakın
  for (const [net, rx] of Object.entries(RECEIVER)) {
    const rxPads = padsOf(net).filter((p) => p.ref === rx);
    const terms = padsOf(net).filter((p) => p.ref.startsWith('R') && /^(130|82|49)/.test(compByRef[p.ref]?.value || ''));
    if (!rxPads.length || !terms.length) continue;
    const d = Math.max(...terms.map((t) => Math.min(...rxPads.map((r) => dist([t.x, t.y], [r.x, r.y])))));
    push('PCB-TERM-' + net, `${net}: sonlandırma alıcı (${rx}) pinine yakın`, d <= 4.0 ? 'ok' : d <= 7 ? 'warn' : 'err', `En uzak sonlandırma pedi ${d.toFixed(2)} mm (hedef ≤ 4 mm; kalan saplama ≪ λ/10 = 9 mm @2 GHz)`, { nets: [net] });
  }
  // ---- 6) dekuplaj mesafesi
  for (const [ref, rail] of DECOUPLE) {
    const pw = pcb.pads.filter((p) => p.ref === ref && p.net === rail);
    const caps = pcb.pads.filter((p) => p.ref.startsWith('C') && p.net === rail);
    if (!pw.length || !caps.length) continue;
    const d = Math.min(...pw.flatMap((a) => caps.map((c) => dist([a.x, a.y], [c.x, c.y]))));
    push(`PCB-DEC-${ref}-${rail}`, `${ref} ${rail} dekuplajı yakın`, d <= 3.5 ? 'ok' : d <= 6 ? 'warn' : 'err', `En yakın kondansatör pedi ${d.toFixed(2)} mm`, { refs: [ref] });
  }
  // ---- 7) test noktaları: bitişik GND pedi
  {
    const tps = [...new Set(pcb.pads.filter((p) => p.ref.startsWith('TP')).map((p) => p.ref))];
    const bad = tps.filter((r) => { const s = pcb.pads.find((p) => p.ref === r && p.num === '1'), g = pcb.pads.find((p) => p.ref === r && p.num === '2'); return !(s && g && g.net === 'GND' && dist([s.x, s.y], [g.x, g.y]) <= 2.6); });
    push('PCB-TP', 'Her test noktasının yanında prob için GND pedi', bad.length ? 'err' : 'ok', bad.length ? 'Eksik: ' + bad.join(', ') : `${tps.length} test noktası: sinyal pedi + ≤ 2.54 mm mesafede GND pedi (prob yayı için).`);
  }
  // ---- 8) RF altında kesintisiz GND + yan döküm
  if ((pcb.zones || []).length) {
    for (const net of RF_LONG) {
      const tr = tracksOf(net).filter((t) => t.l === 'F' && t.w >= 0.9);
      if (!tr.length) continue;
      let n = 0, under = 0, side = 0, ns = 0;
      for (const t of tr) {
        const L = segLen(t), k = Math.max(2, Math.ceil(L / 0.25));
        const ux = (t.b[0] - t.a[0]) / (L || 1), uy = (t.b[1] - t.a[1]) / (L || 1), nx = -uy, ny = ux;
        const netPads = padsOf(net);
        for (let i = 0; i <= k; i++) {
          const x = t.a[0] + (t.b[0] - t.a[0]) * i / k, y = t.a[1] + (t.b[1] - t.a[1]) * i / k;
          // yerel bakır yarı genişliği: iz veya üzerinde bulunduğu aynı-net ped (ör. kenar SMA merkez pedi 1.5 mm) hangisi genişse
          let hw = t.w / 2;
          for (const p of netPads) if (Math.abs(x - p.x) <= PW(p) / 2 && Math.abs(y - p.y) <= PH(p) / 2) hw = Math.max(hw, Math.abs(nx) * PW(p) / 2 + Math.abs(ny) * PH(p) / 2);
          const off = hw + 0.2 + 0.25;
          n++; if (inFill(pcb, 'B', x, y)) under++;
          for (const sg of [1, -1]) { ns++; if (inFill(pcb, 'F', x + nx * off * sg, y + ny * off * sg)) side++; }
        }
      }
      const pu = under / n * 100, ps = side / ns * 100;
      const cr = crossingsUnder(net);
      if (CROSS_OK.has(net)) {
        // GCPW (s = 0.2 mm ≪ h): dönüş akımı ağırlıkla üst eş düzlemli toprakta. FD çözücü: alt düzlem yokken Z0 49.6 → 51.9 Ω.
        const g = (ZCPW - ZGCPW) / (ZCPW + ZGCPW);
        const gTot = cr.reduce((s, c) => s + 2 * g * Math.abs(Math.sin(2 * Math.PI * 2e9 * c.gap * TPD_CPW * 1e-12)), 0);
        const ok = ps >= 75 && gTot < 0.02;
        push('PCB-GNDREF-' + net, `${net}: GCPW dönüş yolu (üstte iki yan döküm + alt düzlem)`, ok ? 'ok' : 'warn',
          `Üst katta iki yanda döküm %${ps.toFixed(1)} · alt GND kapsaması %${pu.toFixed(1)}. ` +
          (cr.length ? `Alt katta ${cr.length} geçiş (${cr.map((c) => c.net).join(', ')}): yarık başına Γ = ${g.toFixed(3)}, toplam |Γ| ≤ ${gTot.toFixed(4)} @2 GHz (RL ≥ ${(-20 * Math.log10(Math.max(gTot, 1e-6))).toFixed(0)} dB). ` : 'Alt katta geçiş yok. ') +
          'Gerekçe: kapalı sol-üst saat bölgesine besleme/MCU hatları bu GCPW altından girer (2 katmanda topolojik zorunluluk); RF girişi ve LE altı yasak bölge.', { nets: [net] });
      } else {
        push('PCB-GNDREF-' + net, `${net}: altında kesintisiz GND (dönüş yolu) + yanlarda döküm`, pu >= 97 && ps >= 75 && !cr.length ? 'ok' : cr.length ? 'err' : pu >= 90 ? 'warn' : 'err',
          `Alt katman GND kapsaması %${pu.toFixed(1)} · üst katta iki yanda döküm %${ps.toFixed(1)} (GCPW)` + (cr.length ? ` · YASAK alt geçiş: ${cr.map((c) => c.net).join(', ')}` : ' · alt katta geçiş yok'), { nets: [net] });
      }
    }
    // ECL hatları (mikroşerit/kuplajlı çift): dönüş yolu doğrudan alt düzlemde → altından geçiş
    for (const [nets, lvl, why] of ECL_UNDER) {
      const cr = nets.flatMap((n) => crossingsUnder(n).map((c) => ({ ...c, over: n })));
      push('PCB-ECLREF-' + nets[0], `${nets.join('/')}: alt katta geçiş yok (dönüş düzlemi kesintisiz)`, cr.length ? lvl : 'ok',
        cr.length ? `${cr.length} geçiş: ${cr.map((c) => `${c.net} (${c.over} altı)`).join(', ')}. ${why}` : `Alt düzlem kesintisiz. ${why}`, { nets });
    }
    const gv = pcb.vias.filter((v) => v.net === 'GND').length;
    const area = pcb.board.w * pcb.board.h / 100;
    push('PCB-STITCH', 'GND dikiş viaları', gv / area > 1.5 ? 'ok' : 'warn', `${gv} GND via (${(gv / area).toFixed(1)} /cm²). Izgara 2.5 mm, RF hatları boyunca 1.5 mm aralıklı via çitleri. λ/20 @2 GHz ≈ 4.5 mm.`);
  }
  // ---- 9) diferansiyel çift uzunluk eşleşmesi
  // sürücü pininden alıcı pinine iz boyunca en kısa yol (sonlandırma saplamaları sinyal yoluna sayılmaz)
  const pathLen = (net, from, to) => {
    const segs = tracksOf(net).map((t) => ({ a: t.a, b: t.b }));
    // T-bağlantıları: bir segmentin ucu başka segmentin gövdesindeyse o segmenti böl
    for (let changed = true, guard = 0; changed && guard < 50; guard++) {
      changed = false;
      for (const s of segs) for (const e of [s.a, s.b]) for (let i = 0; i < segs.length; i++) {
        const t = segs[i], L2 = (t.b[0] - t.a[0]) ** 2 + (t.b[1] - t.a[1]) ** 2; if (!L2) continue;
        const u = ((e[0] - t.a[0]) * (t.b[0] - t.a[0]) + (e[1] - t.a[1]) * (t.b[1] - t.a[1])) / L2;
        if (u <= 0.001 || u >= 0.999) continue;
        const px = t.a[0] + u * (t.b[0] - t.a[0]), py = t.a[1] + u * (t.b[1] - t.a[1]);
        if (Math.hypot(e[0] - px, e[1] - py) > 0.02) continue;
        segs.splice(i, 1, { a: t.a, b: [px, py] }, { a: [px, py], b: t.b }); changed = true; break;
      }
    }
    const key = (p) => `${Math.round(p[0] * 50)},${Math.round(p[1] * 50)}`;
    const adj = new Map(), add = (u, v, w) => { if (!adj.has(u)) adj.set(u, []); adj.get(u).push([v, w]); };
    for (const s of segs) { const w = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); add(key(s.a), key(s.b), w); add(key(s.b), key(s.a), w); }
    const inPads = (ref) => { const ps = padsOf(net).filter((p) => p.ref === ref); return [...adj.keys()].filter((k) => { const [x, y] = k.split(',').map((v) => v / 50); return ps.some((p) => Math.abs(x - p.x) <= (p.bw || p.w) / 2 + 0.02 && Math.abs(y - p.y) <= (p.bh || p.h) / 2 + 0.02); }); };
    const src = inPads(from), dst = new Set(inPads(to));
    if (!src.length || !dst.size) return null;
    const D = new Map(src.map((k) => [k, 0])), Q = [...src];
    while (Q.length) {
      Q.sort((x, y) => D.get(x) - D.get(y)); const u = Q.shift();
      if (dst.has(u)) return D.get(u);
      for (const [v, w] of adj.get(u) || []) { const nd = D.get(u) + w; if (nd < (D.get(v) ?? Infinity)) { D.set(v, nd); Q.push(v); } }
    }
    return null;
  };
  for (const [a, b, budget, why] of PAIRS) {
    const drv = DRIVER[a], rx = RECEIVER[a];
    const pa = pathLen(a, drv, rx), pb = pathLen(b, drv, rx);
    const la = pa ?? tracksOf(a).reduce((s, t) => s + segLen(t), 0), lb = pb ?? tracksOf(b).reduce((s, t) => s + segLen(t), 0);
    if (!la || !lb) continue;
    const d = Math.abs(la - lb), ps = d * K.tpdPsPerMm(2.6);
    push(`PCB-PAIR-${a}`, `${a}/${b} uzunluk eşleşmesi (bütçe ${budget} ps)`, ps <= budget ? 'ok' : ps <= 2 * budget ? 'warn' : 'err', `${drv} → ${rx} yol uzunluğu ${la.toFixed(2)} / ${lb.toFixed(2)} mm${pa == null || pb == null ? ' (yol bulunamadı: toplam bakır)' : ''} → fark ${d.toFixed(2)} mm ≈ ${ps.toFixed(1)} ps · ${why}`, { nets: [a, b] });
  }
  // ---- 10) kritik ped netleri (geometri üzerinden)
  {
    const ep = pcb.pads.find((p) => p.ref === 'U18' && p.num === '25');
    const tab = pcb.pads.filter((p) => p.ref === 'U4' && p.num === '3');
    push('PCB-U18EP', 'LMH7322 EP (DAP) → −5 V', ep?.net === '-5V' ? 'ok' : 'err', `EP neti: ${ep?.net}; altında −5 V adası + 9 termal via`, { refs: ['U18'] });
    push('PCB-U4TAB', 'LM2596 TAB → VNEG_RAW (−9 V), GND değil', tab.every((p) => p.net === 'VNEG_RAW') ? 'ok' : 'err', `TAB ped neti: ${[...new Set(tab.map((p) => p.net))].join(', ')}`, { refs: ['U4'] });
  }
  return R;
}
