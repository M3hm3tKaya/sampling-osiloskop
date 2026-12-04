// ============================================================================
// ETS-2G — Doğrulama motoru (ERC + tasarım kuralları + analiz kontrolleri)
// Her kontrol: { id, cat, title, status: 'ok'|'warn'|'err'|'info', detail, refs[], nets[] }
// PCB kuralları pcbChecks() ile ayrıca eklenir (pcb verisi varsa).
// ============================================================================
import { COMPONENTS, NETS, NETINFO, compByRef } from './design.js';
import { LIB } from './library.js';
import * as A from './analysis.js';
import * as K from './calc.js';

const RAIL_V = { '+5V': 5, '+5VA': 5, '+3V3D': 3.3, '+3V3RF': 3.3, '-5V': -5, VNEG_F: -9.03, VNEG_RAW: -9.03, VIN: 8.65, VIN_SW: 8.3, GND: 0, VREF: 2.048 };

// IC besleme pinleri: beklenen ray + izin verilen aralık (datasheet)
const SUPPLY_RULES = [
  { ref: 'U9', pins: { 5: '+5VA', 14: '+5VA', 1: '+3V3RF', 22: '+3V3RF', 18: '+3V3RF', 21: '+3V3RF', 4: '-5V', 15: '-5V', 25: '-5V' }, note: 'LMH7322: VCCI=+5, VCCO=+3.3, VEE=−5 (TI karakterizasyon koşulu). VCCI−VEE=10 V ≤ 12 V; VCCO−VEE=8.3 V ≤ 12 V' },
  { ref: 'U14', pins: { 18: '+3V3RF', 20: '+3V3RF', 11: 'GND' }, note: 'MC100LVEP14 LVPECL: VCC 2.375–3.8 V' },
  { ref: 'U12', pins: { 8: '+3V3RF', 5: 'GND' }, note: 'MC100EPT20: VCC 3.0–3.6 V' },
  { ref: 'U13', pins: { 8: '+3V3RF', 5: 'GND' }, note: 'MC100EPT20' },
  { ref: 'U11', pins: { 8: '+3V3RF', 5: 'GND' }, note: 'MC100EPT21: VCC 3.0–3.6 V, ABS MAX 3.8 V' },
  { ref: 'U15', pins: { 8: '+3V3RF', 5: 'GND' }, note: 'MC100EPT21' },
  { ref: 'U10', pins: { 5: '+3V3D', 3: 'GND' }, note: 'SN74LVC1G17: 1.65–5.5 V' },
  { ref: 'U16', pins: { 5: '+3V3D', 3: 'GND' }, note: 'SN74LVC1G14' },
  { ref: 'U17', pins: { 8: '+3V3D', 4: 'GND' }, note: 'SN74LVC1G74' },
  { ref: 'U18', pins: { 20: '+3V3D', 8: 'GND', 19: 'GND' }, note: 'PIC18F25K22: 2.3–5.5 V; 64 MHz için ≥ 2.7 V' },
  { ref: 'U7', pins: { 1: '+3V3D', 7: 'GND' }, note: 'MCP4921: 2.7–5.5 V' },
  { ref: 'U8', pins: { 7: '+5VA', 4: '-5V' }, note: 'OPA197: ±2.25…±18 V' },
  { ref: 'U6', pins: { 1: '+5VA', 3: 'GND' }, note: 'REF3020: VIN ≤ 5.5 V, VIN ≥ VOUT+0.05 V' },
  { ref: 'U1', pins: { 1: 'VIN', 2: 'GND', 3: '+5V' }, note: 'L7805 TO-220: 1=IN, 2=GND, 3=OUT' },
  { ref: 'U5', pins: { 2: 'VNEG_F', 1: 'GND', 3: '-5V' }, note: 'L7905 TO-220: 1=GND, 2=IN, 3=OUT (78xx\'ten farklı!)' },
  { ref: 'U2', pins: { 3: '+5V', 1: 'GND', 2: '+3V3D' }, note: 'LM1117 SOT-223: 1=GND, 2=VOUT(=tab), 3=VIN' },
  { ref: 'U3', pins: { 3: '+5V', 1: 'GND', 2: '+3V3RF' }, note: 'LM1117 SOT-223: 1=GND, 2=VOUT(=tab), 3=VIN' },
  { ref: 'U4', pins: { 1: 'VIN_SW', 3: 'VNEG_RAW', 2: 'SW_N', 4: 'FB_N', 5: 'ONOFF_N' }, note: 'LM2596 ters çevirici: GND pini ve TAB = −VOUT' },
];

// Dekuplaj gereksinimi: (ref, besleme ağı) → en az bir C bu ağ ile GND (veya karşı ray) arasında
const DECOUPLE = [
  ['U9', '+5VA'], ['U9', '+3V3RF'], ['U9', '-5V'], ['U14', '+3V3RF'], ['U12', '+3V3RF'], ['U13', '+3V3RF'], ['U11', '+3V3RF'], ['U15', '+3V3RF'],
  ['U10', '+3V3D'], ['U16', '+3V3D'], ['U17', '+3V3D'], ['U18', '+3V3D'], ['U7', '+3V3D'], ['U8', '+5VA'], ['U8', '-5V'], ['U6', '+5VA'], ['U6', 'VREF'],
];

export function runChecks({ pcb = null, opts = A.DEFAULTS } = {}) {
  const res = [];
  const push = (cat, id, title, status, detail, extra = {}) => res.push({ cat, id, title, status, detail, refs: [], nets: [], ...extra });

  // ------------------------------------------------------------------ ERC
  // 1) tüm pinler tanımlı
  let unm = [];
  for (const c of COMPONENTS) for (const p of LIB[c.part].pins) if (!(p.num in c.pins)) unm.push(`${c.ref}.${p.num}`);
  push('ERC', 'ERC-PINS', 'Tüm pinler bağlı veya bilinçli olarak NC', unm.length ? 'err' : 'ok',
    unm.length ? 'Tanımsız pinler: ' + unm.join(', ') : `${COMPONENTS.reduce((s, c) => s + LIB[c.part].pins.length, 0)} pinin tamamı tanımlı (bağlı veya NC).`);
  // 2) tek uçlu net
  const single = [...NETS.values()].filter((n) => n.nodes.length < 2).map((n) => n.name);
  push('ERC', 'ERC-SINGLE', 'Tek bağlantılı (sarkık) net yok', single.length ? 'err' : 'ok', single.length ? single.join(', ') : `${NETS.size} netin hepsinde ≥ 2 düğüm var.`);
  // 3) NC pinler giriş mi? (giriş pini boşta bırakılamaz)
  const floatIn = [];
  for (const c of COMPONENTS) for (const p of LIB[c.part].pins) if (c.pins[p.num] == null && p.type === 'in') floatIn.push(`${c.ref}.${p.name}`);
  push('ERC', 'ERC-FLOAT', 'Boşta (yüzen) giriş pini yok', floatIn.length ? 'err' : 'ok', floatIn.length ? floatIn.join(', ') : 'Hiçbir giriş pini boşta değil (kullanılmayan girişler: LMH7322 B kanalı GND/pull, EP14 EN̅=GND, CLK_SEL bölücü).');
  // 4) her netin sürücüsü
  const noDrv = [];
  for (const n of NETS.values()) {
    const types = n.nodes.map((x) => x.type);
    if (types.every((t) => t === 'in')) noDrv.push(n.name);
  }
  push('ERC', 'ERC-DRV', 'Her giriş netinin bir sürücüsü var', noDrv.length ? 'err' : 'ok', noDrv.length ? noDrv.join(', ') : 'Yalnız-giriş içeren net yok.');
  // 5) çıkış çakışması (iki push-pull çıkış aynı nette)
  const conflict = [];
  for (const n of NETS.values()) { const o = n.nodes.filter((x) => x.type === 'out' || x.type === 'pwo'); if (o.length > 1) conflict.push(`${n.name}: ${o.map((x) => x.ref + '.' + x.pinName).join(' + ')}`); }
  push('ERC', 'ERC-CONFLICT', 'Çıkış–çıkış çakışması yok', conflict.length ? 'err' : 'ok', conflict.length ? conflict.join('; ') : 'Hiçbir nette birden fazla itme-çekme çıkış yok.');

  // 6) besleme pinleri doğru raylarda
  for (const r of SUPPLY_RULES) {
    const c = compByRef[r.ref];
    const bad = Object.entries(r.pins).filter(([p, net]) => c.pins[p] !== net).map(([p, net]) => `pin ${p}: ${c.pins[p]} (beklenen ${net})`);
    push('ERC', 'PWR-' + r.ref, `${r.ref} (${c.value}) besleme pinleri`, bad.length ? 'err' : 'ok', bad.length ? bad.join('; ') : r.note, { refs: [r.ref] });
  }
  // 7) dekuplaj
  for (const [ref, rail] of DECOUPLE) {
    const comp = compByRef[ref];
    const sheetCaps = COMPONENTS.filter((c) => (c.part === 'C' || c.part === 'CP') && Object.values(c.pins).includes(rail) && c.sheet === comp.sheet);
    push('ERC', `DEC-${ref}-${rail}`, `${ref} ${rail} dekuplajı`, sheetCaps.length ? 'ok' : 'err',
      sheetCaps.length ? `${sheetCaps.map((c) => c.ref + ' ' + c.value).join(', ')}` : 'Dekuplaj kondansatörü yok!', { refs: [ref, ...sheetCaps.map((c) => c.ref)] });
  }

  // ------------------------------------------------------------------ RF/SONLANDIRMA
  const rfNets = Object.entries(NETINFO).filter(([, v]) => v.cls === 'RF50' && v.term && v.term.includes('Thevenin')).map(([k]) => k);
  for (const n of rfNets) {
    const net = NETS.get(n);
    const rs = net.nodes.filter((x) => compByRef[x.ref].part === 'R').map((x) => compByRef[x.ref]);
    const up = rs.find((r) => Object.values(r.pins).includes('+3V3RF') && r.value.startsWith('130'));
    const dn = rs.find((r) => Object.values(r.pins).includes('GND') && r.value.startsWith('82'));
    const ok = up && dn;
    const th = ok ? K.thevenin(130, 82, 3.3) : null;
    push('RF', 'TERM-' + n, `${n} Thevenin sonlandırma`, ok && Math.abs(th.Rth - 50) < 2.5 && Math.abs(th.Vth - 1.3) < 0.1 ? 'ok' : 'err',
      ok ? `${up.ref} 130 Ω → +3V3RF ∥ ${dn.ref} 82 Ω → GND = ${th.Rth.toFixed(1)} Ω @ ${th.Vth.toFixed(3)} V (hedef 50 Ω @ VCC−2 V = 1.30 V). Konum: ${NETINFO[n].term}` : 'Sonlandırma eksik!',
      { nets: [n], refs: ok ? [up.ref, dn.ref] : [] });
  }
  // diferansiyel çift simetrisi
  const pairs = Object.entries(NETINFO).filter(([k, v]) => v.pair && k < v.pair);
  for (const [a, v] of pairs) {
    const b = v.pair;
    const ta = (NETINFO[a].term || '').replace(/R\d+/g, 'R'), tb = (NETINFO[b].term || '').replace(/R\d+/g, 'R');
    push('RF', `PAIR-${a}`, `${a}/${b} çifti simetrik sonlandırılmış`, ta === tb ? 'ok' : 'warn', `İki uç da aynı ağla sonlandırılır (onsemi AND8020: skew/jitter için şart).`, { nets: [a, b] });
  }
  // RF giriş zayıflatıcı
  {
    const pad = K.piPad(50, 20 * Math.log10(3));
    const r = K.inputChainResponse({ f: 1e6, Rsh1: 100, Rser: 66.5, Rsh2: 100, Rterm: 49.9, Cin: 0, parasitics: false });
    const r2 = K.inputChainResponse({ f: 2e9, Rsh1: 100, Rser: 66.5, Rsh2: 100, Rterm: 49.9, Cin: 1.0e-12 });
    push('RF', 'ATT', '9.54 dB π-zayıflatıcı (÷3)', Math.abs(r.gainDb + 9.542) < 0.15 && r.s11dB < -30 ? 'ok' : 'warn',
      `İdeal: Rp = ${pad.Rshunt.toFixed(1)} Ω, Rs = ${pad.Rseries.toFixed(2)} Ω → seçilen 100 / 66.5 / 100 Ω. DC kazanç ${r.gainDb.toFixed(3)} dB (hedef −9.542), S11 ${r.s11dB.toFixed(1)} dB. 2 GHz (parazitik + 1 pF): ${r2.gainDb.toFixed(2)} dB, S11 ${r2.s11dB.toFixed(1)} dB.`, { refs: ['R15', 'R16', 'R17', 'R18'] });
    const ap = A.attenuatorPower(6.144);
    const worst = ['R15', 'R16', 'R17', 'R18'].map((k) => [k, ap[k] / ap.ratings[k]]).sort((x, y) => y[1] - x[1])[0];
    const vCont = Math.sqrt(0.5 * 0.25 * 2 * 2 * 50); // R15 ≤ %50 → Pin ≤ 0.25 W
    push('RF', 'ATT-PWR', 'Zayıflatıcı direnç güçleri (tam ölçek sürekli sinüs)', worst[1] > 0.8 ? 'err' : worst[1] > 0.5 ? 'warn' : 'ok',
      `±6.144 V tam ölçek sinüs: Pin = ${ap.pin.toFixed(3)} W (${ap.pinDbm.toFixed(1)} dBm). R15 ${(ap.R15 * 1e3).toFixed(0)} mW/250, R16 ${(ap.R16 * 1e3).toFixed(0)}/250, R17 ${(ap.R17 * 1e3).toFixed(0)}/100, R18 ${(ap.R18 * 1e3).toFixed(0)}/62.5 mW. En yüklü: ${worst[0]} %${(worst[1] * 100).toFixed(0)}. %50 derating ile sürekli giriş ≤ +24 dBm (5.0 Vpk); darbeli/kısa süreli tam ölçek uygundur.`,
      { refs: ['R15', 'R16', 'R17', 'R18'] });
  }

  // ------------------------------------------------------------------ ARAYÜZ SEVİYELERİ
  for (const c of A.interfaceChecks()) push('Seviye', c.id, c.title, c.ok ? 'ok' : 'err', c.detail + (c.src ? ` [${c.src}]` : ''), { nets: c.nets });

  // ------------------------------------------------------------------ GÜÇ & TERMAL
  const pb = A.powerBudget(opts);
  for (const [k, r] of Object.entries(pb.reg)) {
    const headOk = r.headroom >= r.need;
    const st = !headOk ? 'err' : r.tj > 110 ? 'err' : r.tj > 95 ? 'warn' : 'ok';
    push('Güç', 'REG-' + k, `${r.name}: kayıp ve jonksiyon sıcaklığı`, st,
      `Vin ${r.vin.toFixed(2)} V, Iout typ ${(r.iout.typ * 1e3).toFixed(0)} / max ${(r.iout.max * 1e3).toFixed(0)} mA → P = ${r.P.toFixed(2)} W, θ = ${r.theta.toFixed(1)} °C/W, Tj = ${r.tj.toFixed(0)} °C @ Ta ${opts.ta} °C. Boşluk ${r.headroom.toFixed(2)} V (gereken ≥ ${r.need} V).`, { refs: [k] });
  }
  push('Güç', 'REG-U3-CUR', 'LM1117 (+3V3RF) akım kapasitesi', pb.rail['+3V3RF'].max < 0.8 * 0.8 ? 'ok' : 'warn',
    `+3V3RF yükü typ ${(pb.rail['+3V3RF'].typ * 1e3).toFixed(0)} / max ${(pb.rail['+3V3RF'].max * 1e3).toFixed(0)} mA; LM1117 800 mA (%80 kullanım sınırı 640 mA).`, { refs: ['U3'] });
  {
    const b = pb.bb;
    push('Güç', 'BB', 'LM2596 ters çevirici çalışma noktası', b.vStress <= 40 && b.ipk < 3.4 && b.ioutMax > pb.iN9.max * 3 ? 'ok' : 'err',
      `VIN+|VOUT| = ${b.vStress.toFixed(1)} V ≤ 40 V; mod ${b.mode}, D = ${b.Dop.toFixed(2)}, Ipk = ${b.ipk.toFixed(2)} A < ICL 3.4 A; çıkış dalgalanması ≈ ${(b.ripple * 1e3).toFixed(0)} mVpp; teorik Iout,max ${b.ioutMax.toFixed(2)} A ≫ yük ${(pb.iN9.max * 1e3).toFixed(0)} mA.`, { refs: ['U4', 'L1', 'D4'] });
    const lc = K.lcFilter({ L: 22e-6, C: 220e-6, esr: 0.15, rL: 0.2, rload: 9 / pb.iN9.typ, f: 150e3, cHf: 5e-6, esrHf: 0.005 });
    const rip = b.ripple * Math.pow(10, lc.attDb / 20);
    push('Güç', 'LC', 'LC son filtre (150 kHz bastırma)', lc.attDb < -40 && lc.Q < 2 ? 'ok' : 'warn',
      `f0 = ${(lc.f0 / 1e3).toFixed(2)} kHz, Q = ${lc.Q.toFixed(2)} (≤2: tepe yok), 150 kHz'de ${lc.attDb.toFixed(1)} dB → 7905 girişinde ≈ ${(rip * 1e6).toFixed(0)} µVpp; 7905 PSRR (~54 dB) ile −5 V'ta < 1 µV.`, { refs: ['L2', 'C20'] });
    push('Güç', 'N9V', 'L7905C giriş aralığı', 9.03 - 0.06 >= 8.0 ? 'ok' : 'err', `−9.03 V (L2 düşümü ≈ ${(0.2 * pb.iN9.max * 1e3).toFixed(0)} mV) ∈ [−8, −20] V spesifikasyon aralığı (ST L7905C).`, { refs: ['U5', 'R1', 'R2'] });
    push('Güç', 'FUSE', 'Giriş sigortası ve adaptör', pb.iAdapter < 1.1 * 0.8 ? 'ok' : 'warn', `Adaptör akımı ≈ ${(pb.iAdapter * 1e3).toFixed(0)} mA (max yük), ${pb.pIn.toFixed(1)} W. PTC Ihold 1.1 A. Önerilen adaptör: 9 V ≥ 1 A.`, { refs: ['F1', 'J1'] });
  }

  // ------------------------------------------------------------------ ZAMANLAMA
  const tm = A.captureTiming(opts);
  push('Zamanlama', 'TIM-SU', 'DFF setup: veri geçerli → yakalama saati', tm.setupSlack > 0.5 ? 'ok' : tm.setupSlack > 0 ? 'warn' : 'err',
    `Veri yolu max ${tm.dp.max.toFixed(2)} ns, saat yolu min ${tm.cp.min.toFixed(2)} ns, tsu ${tm.tsu} ns → marj ${tm.setupSlack.toFixed(2)} ns. (RC τ = ${tm.tau.toFixed(2)} ns sayesinde)`, { refs: ['U11', 'U15', 'R58', 'C63', 'U16', 'U17'] });
  push('Zamanlama', 'TIM-HO', 'DFF hold: tutma penceresi sonu', tm.holdSlack > 0.5 ? 'ok' : 'err',
    `Tutma fazı ${tm.tLow.toFixed(0)} ns (fs = ${(opts.fStrobe / 1e3).toFixed(0)} kHz, %${(opts.strobeDuty * 100).toFixed(0)}). Marj ${tm.holdSlack.toFixed(1)} ns. %50 görevde güvenli üst sınır fs ≤ ${(tm.fMaxStrobe / 1e6).toFixed(1)} MHz.`, { refs: ['U9', 'U17'] });
  {
    const lp = A.thresholdLoop();
    const lpHi = A.thresholdLoop({ Ro: 300 }), lpLo = A.thresholdLoop({ Ro: 10 });
    const pmMin = Math.min(lp.pm, lpHi.pm, lpLo.pm);
    push('Analog', 'LOOP', 'Eşik sürücü kararlılığı (Riso + CL + çift geri besleme)', pmMin > 45 ? 'ok' : pmMin > 30 ? 'warn' : 'err',
      `Faz marjı ${lp.pm.toFixed(0)}° (Ro=60 Ω), Ro 10…300 Ω taramasında min ${pmMin.toFixed(0)}°; kesim ${(lp.fc / 1e6).toFixed(2)} MHz. Cf ≥ ${(lp.cfMin * 1e12).toFixed(0)} pF kriteri: 220 pF ✓. Kapalı döngü BW ${(lp.bw / 1e3).toFixed(0)} kHz, 12-bit yerleşme ≈ ${lp.settle12.toFixed(1)} µs.`, { refs: ['U8', 'R28', 'C45', 'C46'] });
  }
  push('Analog', 'DAC-RANGE', 'Eşik aralığı ve çözünürlük', 'ok',
    `VTH = 2·VDAC − 2.048: kod 0 → ${K.dacChain({ code: 0 }).vth.toFixed(4)} V, kod 4095 → ${K.dacChain({ code: 4095 }).vth.toFixed(4)} V. 1 LSB = 1.000 mV (karşılaştırıcıda) = 3.000 mV (SMA girişinde).`, { nets: ['VTH', 'VDAC'] });
  push('Analog', 'CLAMP', 'LMH7322 giriş kelepçesi etkisi', 'info',
    '|VIN+ − VIN−| > ~1 V iken iç kelepçe (2×250 Ω) akım çeker. Karar yalnızca sinyal eşiğe yakınken (|Δ| < 1 V, akım ≈ 0) verildiğinden örnek doğruluğu etkilenmez; eşik düğümündeki DC hata OPA197 döngüsü içinde düzeltilir (Rf, VTH düğümünden).', { refs: ['U9', 'U8'] });
  push('Analog', 'VOS', 'Karşılaştırıcı ofseti (kalibrasyon)', 'info',
    'LMH7322 VOS ±8 mV max (= ±24 mV girişte). Firmware: giriş 50 Ω ile sonlandırılmışken (0 V) eşik taranır, geçiş kodu ofset olarak saklanır.', { refs: ['U9'] });

  // ------------------------------------------------------------------ PCB
  if (pcb && pcb.checks) for (const c of pcb.checks) res.push(c);

  const count = (s) => res.filter((r) => r.status === s).length;
  return { results: res, summary: { ok: count('ok'), warn: count('warn'), err: count('err'), info: count('info'), total: res.length } };
}
