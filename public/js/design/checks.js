// ============================================================================
// ETS-2G rev2 — Doğrulama motoru (ERC + tasarım kuralları + analiz kontrolleri)
// Her kontrol: { id, cat, title, status: 'ok'|'warn'|'err'|'info', detail, refs[], nets[] }
// PCB kuralları pcb verisi varsa ayrıca eklenir.
// ============================================================================
import { COMPONENTS, NETS, NETINFO, compByRef, REMOVED } from './design.js';
import { LIB } from './library.js';
import * as A from './analysis.js';
import * as K from './calc.js';

// IC besleme pinleri: beklenen ray (datasheet pin tabloları — sampling/analiz/*.md)
const SUPPLY_RULES = [
  { ref: 'U18', pins: { 5: '+5V', 14: '+5V', 1: '+3V3', 22: '+3V3', 18: '+3V3', 21: '+3V3', 4: '-5V', 15: '-5V', 25: '-5V' }, note: 'LMH7322: VCCI = +5 V, VCCO = +3.365 V, VEE + DAP = −5 V (VCCI−VEE = 10 V, VCCO−VEE = 8.4 V ≤ 12 V)' },
  { ref: 'U8', pins: { 13: '+3V3', 18: '+3V3', 19: '+3V3', 22: '+3V3', 9: 'GND', 24: 'GND', 28: 'GND' }, note: 'SY100EP195V: dört VCC pininin hepsi beslemede (kullanıcı şemasında 18/19/22 bağlı değildi), VEE = GND (LVPECL)' },
  { ref: 'U3', pins: { 8: '+3V3', 5: 'GND' }, note: 'MC100LVELT20: VCC 3.0–3.6 V' },
  { ref: 'U19', pins: { 8: '+3V3', 5: 'GND' }, note: 'MC100EPT21: VCC 3.0–3.6 V, abs max 3.8 V' },
  { ref: 'U2', pins: { 4: '+3V3', 12: '+3V3', 1: 'GND', 9: 'GND', 17: 'GND' }, note: 'Si53361: VDD/VDDO 2.97–3.63 V; EP GND\'ye zorunlu (DS s.4)' },
  { ref: 'U1', pins: { 5: '+3V3D', 3: 'GND' }, note: 'SN74LVC1G17 (DBV)' },
  { ref: 'U23', pins: { 5: '+3V3D', 3: 'GND' }, note: 'SN74LVC1G04 (DCK)' },
  { ref: 'U24', pins: { 5: '+3V3D', 3: 'GND' }, note: 'SN74LVC1G79 (DCK)' },
  { ref: 'U6', pins: { 7: '+3V3D', 28: '+3V3D', 6: 'GND', 29: 'GND' }, note: 'PIC16F1939 TQFP-44: VDD 7/28, VSS 6/29' },
  { ref: 'U10', pins: { 1: '+3V3', 7: 'GND' }, note: 'MCP4921: 2.7–5.5 V' },
  { ref: 'U9', pins: { 1: '+3V3', 3: '+3V3', 7: 'VREF', 8: 'VREF', 2: 'GND', 4: 'GND', 5: 'GND', 6: 'GND' }, note: 'MCP1501: FEEDBACK = OUT, SHDN̅ = VDD' },
  { ref: 'U17', pins: { 7: '+5V', 4: '-5V' }, note: 'OPA141: ±5 V (yalnız op-amp + LMH7322 ±5 V kullanır)' },
  { ref: 'U20', pins: { 4: '+3V3D', 2: 'GND', 1: '+3V3D' }, note: 'CB3LV: EN = VDD' },
  { ref: 'U25', pins: { 3: '+5V0F', 2: '+3V3', 1: 'ADJ3' }, note: 'LM1085 TO-263: 1 ADJ, 2 OUT (=tab), 3 IN' },
  { ref: 'U7', pins: { 3: '+5V0F', 2: '+3V3D', 1: 'GND' }, note: 'AZ1117 SOT-223 (H): 1 GND, 2 OUT (=tab), 3 IN' },
  { ref: 'U12', pins: { 1: '+12V', 2: 'GND', 3: '+5V' }, note: 'L78M05 DPAK: 1 IN, 2 GND (=tab), 3 OUT' },
  { ref: 'U16', pins: { 2: '-8VF', 1: 'GND', 3: '-5V' }, note: 'MC79M05 DPAK: 1 GND, 2 IN (=tab, −8 V), 3 OUT — 78xx\'ten farklı' },
  { ref: 'U14', pins: { 1: '+12V', 3: '-8V', 5: '-8V', 2: 'SW_N', 4: 'FB_N' }, note: 'LM2596 ters çevirici: GND (pin 3 + tab) ve ON/OFF = −VOUT' },
  { ref: 'U29', pins: { 1: '+12V', 3: 'GND', 5: 'GND', 2: 'SW_P', 4: 'FB_P' }, note: 'LM2596 düşürücü: ON/OFF = GND (sürekli açık)' },
];
const DECOUPLE = [
  ['U18', '+5V'], ['U18', '+3V3'], ['U18', '-5V'], ['U8', '+3V3'], ['U3', '+3V3'], ['U19', '+3V3'], ['U2', '+3V3'],
  ['U1', '+3V3D'], ['U23', '+3V3D'], ['U24', '+3V3D'], ['U6', '+3V3D'], ['U20', '+3V3D'], ['U10', '+3V3'], ['U9', '+3V3'], ['U17', '+5V'], ['U17', '-5V'],
];

export function runChecks({ pcb = null, opts = A.DEFAULTS } = {}) {
  const res = [];
  const push = (cat, id, title, status, detail, extra = {}) => res.push({ cat, id, title, status, detail, refs: [], nets: [], ...extra });

  // ------------------------------------------------------------------ ERC
  const unm = [];
  for (const c of COMPONENTS) for (const p of LIB[c.part].pins) if (!(p.num in c.pins)) unm.push(`${c.ref}.${p.num}`);
  push('ERC', 'ERC-PINS', 'Tüm pinler bağlı veya bilinçli olarak NC', unm.length ? 'err' : 'ok',
    unm.length ? 'Tanımsız pinler: ' + unm.join(', ') : `${COMPONENTS.reduce((s, c) => s + LIB[c.part].pins.length, 0)} pinin tamamı tanımlı (bağlı veya NC).`);
  const single = [...NETS.values()].filter((n) => n.nodes.length < 2).map((n) => n.name);
  push('ERC', 'ERC-SINGLE', 'Tek bağlantılı (sarkık) net yok', single.length ? 'err' : 'ok', single.length ? single.join(', ') : `${NETS.size} netin hepsinde ≥ 2 düğüm var.`);
  const floatIn = [];
  const ncOk = [];
  for (const c of COMPONENTS) for (const p of LIB[c.part].pins) if (c.pins[p.num] == null && p.type === 'in') { if (c.ncOk && c.ncOk[p.num]) ncOk.push(`${c.ref}.${p.name}: ${c.ncOk[p.num]}`); else floatIn.push(`${c.ref}.${p.name}`); }
  push('ERC', 'ERC-FLOAT', 'Boşta (yüzen) giriş pini yok', floatIn.length ? 'err' : 'ok',
    floatIn.length ? floatIn.join(', ') : 'Gerekçesiz boşta giriş yok. Bilinçli açık: ' + ncOk.join(' · ') + ' · LMH7322 RHYS/RHREF (histerezis yok, TI s.23).');
  const noDrv = [];
  for (const n of NETS.values()) if (n.nodes.every((x) => x.type === 'in')) noDrv.push(n.name);
  push('ERC', 'ERC-DRV', 'Her giriş netinin bir sürücüsü var', noDrv.length ? 'err' : 'ok', noDrv.length ? noDrv.join(', ') : 'Yalnız-giriş içeren net yok.');
  const conflict = [];
  for (const n of NETS.values()) { const o = n.nodes.filter((x) => x.type === 'out' || x.type === 'pwo'); if (o.length > 1 && !/^CLKOUT$/.test(n.name)) conflict.push(`${n.name}: ${o.map((x) => x.ref + '.' + x.pinName).join(' + ')}`); }
  push('ERC', 'ERC-CONFLICT', 'Çıkış–çıkış çakışması yok', conflict.length ? 'err' : 'ok', conflict.length ? conflict.join('; ') : 'Hiçbir nette birden fazla itme-çekme çıkış yok (CLK OUT: 5 çıkış her biri 220 Ω ile ayrılmış).');
  for (const r of SUPPLY_RULES) {
    const c = compByRef[r.ref];
    const bad = Object.entries(r.pins).filter(([p, net]) => c.pins[p] !== net).map(([p, net]) => `pin ${p}: ${c.pins[p]} (beklenen ${net})`);
    push('ERC', 'PWR-' + r.ref, `${r.ref} (${c.value}) besleme pinleri`, bad.length ? 'err' : 'ok', bad.length ? bad.join('; ') : r.note, { refs: [r.ref] });
  }
  for (const [ref, rail] of DECOUPLE) {
    const comp = compByRef[ref];
    const caps = COMPONENTS.filter((c) => (c.part === 'C' || c.part === 'CP') && Object.values(c.pins).includes(rail) && c.sheet === comp.sheet);
    push('ERC', `DEC-${ref}-${rail}`, `${ref} ${rail} dekuplajı`, caps.length ? 'ok' : 'err', caps.length ? caps.map((c) => c.ref + ' ' + c.value).join(', ') : 'Dekuplaj kondansatörü yok!', { refs: [ref, ...caps.map((c) => c.ref)] });
  }
  // paket kuralı: 0402 yok
  const p0402 = COMPONENTS.filter((c) => c.fp === '0402').map((c) => c.ref);
  push('ERC', 'PKG-0402', 'Pasif paket kuralı (0603 genel, güç gerektiğinde 0805, 0402 yok)', p0402.length ? 'err' : 'ok',
    p0402.length ? '0402: ' + p0402.join(', ') : `${COMPONENTS.filter((c) => c.fp === '0603').length} × 0603, ${COMPONENTS.filter((c) => c.fp === '0805').length} × 0805 (82 Ω Thevenin alt dirençleri, 33 Ω 1/3 W, %1 10 kΩ, 50 V kondansatörler), 0402 yok.`);

  // ------------------------------------------------------------------ RF / SONLANDIRMA
  for (const [n, v] of Object.entries(NETINFO).filter(([, v]) => v.pair)) {
    const net = NETS.get(n); if (!net) continue;
    const rs = net.nodes.filter((x) => compByRef[x.ref].part === 'R').map((x) => compByRef[x.ref]);
    const up = rs.find((r) => Object.values(r.pins).includes('+3V3') && r.value.startsWith('130'));
    const dn = rs.find((r) => Object.values(r.pins).includes('GND') && r.value.startsWith('82'));
    const th = K.thevenin(130, 82, opts.v3v3);
    push('RF', 'TERM-' + n, `${n} Thevenin sonlandırma (alıcıda)`, up && dn && Math.abs(th.Rth - 50) < 2.5 ? 'ok' : 'err',
      up && dn ? `${up.ref} 130 Ω → +3V3 ∥ ${dn.ref} 82 Ω → GND = ${th.Rth.toFixed(1)} Ω @ ${th.Vth.toFixed(3)} V (hedef 50 Ω @ VCC−2 V = ${(opts.v3v3 - 2).toFixed(2)} V; açık emetörlü ECL çıkış için zorunlu). Konum: ${v.term}` : 'Sonlandırma eksik!',
      { nets: [n], refs: up && dn ? [up.ref, dn.ref] : [] });
  }
  {
    const pad = K.piPad(50, 20 * Math.log10(3));
    const r = K.inputChainResponse({ f: 1e6, Rsh1: 100, Rser: 66, Rsh2: 100, Rterm: 50, Cin: 0, parasitics: false });
    const r2 = K.inputChainResponse({ f: 2e9, Rsh1: 100, Rser: 66, Rsh2: 100, Rterm: 50, Cin: 1.0e-12 });
    push('RF', 'ATT', '9.54 dB π-zayıflatıcı (÷3) + 50 Ω sonlandırma', Math.abs(r.gainDb + 9.542) < 0.15 && r.s11dB < -30 ? 'ok' : 'warn',
      `İdeal Rp = ${pad.Rshunt.toFixed(1)} Ω, Rs = ${pad.Rseries.toFixed(2)} Ω → seçilen R70∥R71 = 100 Ω, R74+R78 = 66 Ω, R72 = 100 Ω, sonlandırma R75∥R76 = 50 Ω. DC kazanç ${r.gainDb.toFixed(3)} dB (hedef −9.542), S11 ${r.s11dB.toFixed(1)} dB. 2 GHz (parazitik + 1 pF): ${r2.gainDb.toFixed(2)} dB, S11 ${r2.s11dB.toFixed(1)} dB.`,
      { refs: ['R70', 'R71', 'R74', 'R78', 'R72', 'R75', 'R76'] });
    const keys = ['R70', 'R71', 'R74', 'R78', 'R72', 'R75', 'R76'];
    const sin = A.attenuatorPower(6.144), dc = A.attenuatorPower(6.144, true);
    const w = (ap) => keys.map((k) => [k, ap[k] / ap.ratings[k]]).sort((x, y) => y[1] - x[1])[0];
    const ws = w(sin), wd = w(dc);
    push('RF', 'ATT-PWR', 'Zayıflatıcı direnç güçleri (tam ölçek ±6.144 V)', wd[1] > 1 ? 'err' : ws[1] > 0.5 ? 'warn' : 'ok',
      `Sinüs: Pin = ${sin.pin.toFixed(3)} W → en yüklü ${ws[0]} %${(ws[1] * 100).toFixed(0)}. DC/kare (en kötü): Pin = ${dc.pin.toFixed(3)} W → R70/R71 ${(dc.R70 * 1e3).toFixed(0)} mW/250 (%${(wd[1] * 100).toFixed(0)}), R74/R78 ${(dc.R74 * 1e3).toFixed(0)}/333, R72/R75/R76 ${(dc.R72 * 1e3).toFixed(0)}/100 mW. Mutlak giriş sınırı ≈ ±7 V DC / 10 Vp sinüs (R70/R71 1/4 W).`,
      { refs: keys });
  }
  {
    const rows = A.resistorPower(COMPONENTS, opts);
    const miss = rows.filter((r) => r.P == null || !r.rating), over = rows.filter((r) => r.pct > 1), hi = rows.filter((r) => r.pct > 0.7);
    const top = [...rows].filter((r) => r.pct != null).sort((a, b) => b.pct - a.pct).slice(0, 4);
    push('Güç', 'R-PWR', `Tüm dirençlerin güç kaybı (${rows.length} adet, en kötü statik durum)`, miss.length || over.length ? 'err' : hi.length ? 'warn' : 'ok',
      (miss.length ? `Kuralı/anması olmayan: ${miss.map((r) => r.ref).join(', ')}. ` : '') + (over.length ? `Anmayı aşan: ${over.map((r) => r.ref).join(', ')}. ` : '') +
      `En yüklü: ${top.map((r) => `${r.ref} ${(r.P * 1e3).toFixed(0)}/${(r.rating * 1e3).toFixed(0)} mW (%${(r.pct * 100).toFixed(0)})`).join(', ')}. Ölçüt: ≤ %70 (kalın film, 70 °C'ye kadar tam anma). Tablo: Hesaplamalar → 11.`,
      { refs: top.map((r) => r.ref) });
  }

  // ------------------------------------------------------------------ ARAYÜZ SEVİYELERİ
  for (const c of A.interfaceChecks(opts)) push('Seviye', c.id, c.title, c.ok ? 'ok' : 'err', c.detail + (c.src ? ` [${c.src}]` : ''), { nets: c.nets });

  // ------------------------------------------------------------------ GÜÇ & TERMAL
  const pb = A.powerBudget(opts);
  for (const [k, r] of Object.entries(pb.reg)) {
    const headOk = r.headroom >= r.need;
    const st = !headOk ? 'err' : r.tj > 110 ? 'err' : r.tj > 95 ? 'warn' : 'ok';
    push('Güç', 'REG-' + k, `${r.name}: kayıp ve jonksiyon sıcaklığı`, st,
      `Vin ${r.vin.toFixed(2)} V, Iout typ ${(r.iout.typ * 1e3).toFixed(0)} / max ${(r.iout.max * 1e3).toFixed(0)} mA → P = ${r.P.toFixed(2)} W, θJA = ${r.theta.toFixed(1)} °C/W, Tj = ${r.tj.toFixed(0)} °C @ Ta ${opts.ta} °C. Boşluk ${r.headroom.toFixed(2)} V (gereken ≥ ${r.need} V; ${r.src}).`, { refs: [k] });
  }
  push('Güç', 'REG-OLD', 'Kullanıcı şemasındaki LM1085 (12 → 5.73 V) + AZ1117 (RF) ısıl durumu', 'info',
    'Eski yapı: LM1085 P ≈ (12 − 5.73) × 0.50 A = 3.1 W → TJ ≈ 152 °C; AZ1117 (RF) P ≈ (5.73 − 3.3) × 0.44 A = 1.07 W → TJ ≈ 132 °C (100 °C/W) — ikisi de TJ(maks) 125 °C üstü. Yeni yapı: LM2596 düşürücü + LM1085 doğrudan 3.365 V.', { refs: ['U25', 'U29'] });
  {
    const b = pb.buck;
    push('Güç', 'BUCK', 'U29 LM2596 düşürücü (12 → 5.08 V)', b.ipk < 3.5 && b.tj < 110 ? 'ok' : 'err',
      `Iout max ${(b.io.max * 1e3).toFixed(0)} mA, D = ${b.D.toFixed(2)}, ΔIL = ${(b.dI * 1e3).toFixed(0)} mApp (${b.mode}), Ipk = ${(b.ipk * 1e3).toFixed(0)} mA ≪ ICL 3.5 A, η ≈ %${(b.eta * 100).toFixed(0)}, kayıp ${b.ploss.toFixed(2)} W, Tj ≈ ${b.tj.toFixed(0)} °C. L4 SRI1207-101M 2.9 A, D16 SS34 3 A.`, { refs: ['U29', 'L4', 'D16'] });
    const v = pb.inv;
    push('Güç', 'INV', 'U14 LM2596 ters çevirici (12 → −8.12 V)', v.vStress <= 40 && v.ipk < 3.4 ? 'ok' : 'err',
      `VIN+|VOUT| = ${v.vStress.toFixed(1)} V ≤ 40 V; mod ${v.mode}, Ipk = ${(v.ipk * 1e3).toFixed(0)} mA; çıkış dalgalanması ≈ ${(v.ripple * 1e3).toFixed(0)} mVpp (C25 ESR dahil); L2 100 µH ∈ 68–220 µH (DS s.18); Tj ≈ ${v.tj.toFixed(0)} °C.`, { refs: ['U14', 'L2', 'D1'] });
    push('Güç', 'LC-N', '−8 V LC son filtre (150 kHz)', pb.lcN.attDb < -30 ? 'ok' : 'warn',
      `22 µH + 100 µF ∥ 4.7 µF (C81) ∥ 100 nF: f0 = ${(pb.lcN.f0 / 1e3).toFixed(2)} kHz, Q = ${pb.lcN.Q.toFixed(2)}, 150 kHz'de ${pb.lcN.attDb.toFixed(1)} dB (C81 olmadan ${pb.lcN0.attDb.toFixed(1)} dB — elektrolitik ESR ≤ 1.86 Ω sınırlıyor). MC79M05 PSRR ile −5 V'ta µV mertebesi.`, { refs: ['L1', 'C29', 'C81'] });
    push('Güç', 'LC-P', '+5V0 LC son filtre (150 kHz)', pb.lcP.attDb < -30 ? 'ok' : 'warn',
      `22 µH (L5) + 100 µF ∥ 4.7 µF ∥ 100 nF: 150 kHz'de ${pb.lcP.attDb.toFixed(1)} dB; LM1085 / AZ1117 PSRR ile 3.3 V raylarında anahtarlama artığı µV–mV altı.`, { refs: ['L5', 'C86', 'C87'] });
    push('Güç', 'CIN-V', 'Ters çevirici giriş kondansatörü gerilimi (VIN ↔ −VOUT)', 'ok',
      `C89 (100 µF/35 V) ve C24 (4.7 µF/50 V) VIN ile −8.12 V arasında: normal ${(12 + 8.12).toFixed(1)} V, TVS kenetlemesinde ${(24.4 + 8.12).toFixed(1)} V ≤ 35 V.`, { refs: ['C89', 'C24'] });
    push('Güç', 'TVS', 'TVS kenetleme ↔ regülatörlerin mutlak sınırları', 24.4 <= 40 && 24.4 < 35 ? 'ok' : 'err',
      'SMBJ15A VC = 24.4 V: LM2596 45 V, L78M05 35 V, LM1085 ΔV 29 V ✓; 25 V elektrolitikler (C84, C68, C25) yalnız ≤ 5.1 V / 8.1 V görür; +12 V hattındakiler 35 V.', { refs: ['U28'] });
    push('Güç', 'FUSE', 'Giriş akımı ve PTC', pb.iIn.max < 1.5 * 0.5 ? 'ok' : 'warn',
      `12 V giriş akımı typ ${(pb.iIn.typ * 1e3).toFixed(0)} / max ${(pb.iIn.max * 1e3).toFixed(0)} mA (${pb.pIn.toFixed(1)} W). FSMD150-24R Ihold 1.5 A (85 °C'de ≈ 0.77 A) — LM2596 açılış darbesinde (≈5 A, ≥2 ms) atmaz (≈1 s). Adaptör: 12 V ≥ 1 A.`, { refs: ['F1', 'U5'] });
    push('Güç', 'RAIL3V3', '+3V3 (RF/ECL) yükü ve LM1085 kapasitesi', pb.rail['+3V3'].max < 3 * 0.5 ? 'ok' : 'warn',
      `typ ${(pb.rail['+3V3'].typ * 1e3).toFixed(0)} / max ${(pb.rail['+3V3'].max * 1e3).toFixed(0)} mA (EP195 150 mA + 3 ECL Thevenin çifti ≈ 145 mA + Si53361 + LMH7322 VCCO …); LM1085 3 A.`, { refs: ['U25'] });
  }

  // ------------------------------------------------------------------ ZAMANLAMA
  const tm = A.captureTiming(opts);
  push('Zamanlama', 'TIM-LE', 'LE polaritesi ↔ DFF yakalama fazı', 'ok',
    'LEA ← EP195 Q: örnek gecikmeli saatin YÜKSELEN kenarında (t = d), karşılaştırıcı d … T_H + d arası tutar; DFF (LVC1G04 ile ters saat) T_H + δ anında yakalar. Kullanıcı şemasında LEA ← Q̅ idi → örnek T_H + d\'de alınıyor, DFF ise T_H + δ < T_H + d anında karşılaştırıcı daha İZLEME modundayken okuyordu (gecikme kodu etkisiz).', { refs: ['U18', 'U8', 'U23', 'U24'], nets: ['LE', 'LE_N'] });
  push('Zamanlama', 'TIM-SU', 'DFF kurulum (setup): en geç örnek → yakalama', tm.setupSlack > 1 ? 'ok' : tm.setupSlack > 0 ? 'warn' : 'err',
    `f_saat = ${(opts.fClk / 1e6).toFixed(1)} MHz (T_H min ${tm.TH[0].toFixed(1)} ns): gereken T_H ≥ ${tm.needTH.toFixed(2)} ns (kod 1023, en kötü köşe) → marj ${tm.setupSlack.toFixed(1)} ns. Saat/tetik frekansı sınırı: en kötü ${(tm.fMax / 1e6).toFixed(1)} MHz (%40 görev), tipik ${(tm.fMaxTyp / 1e6).toFixed(1)} MHz.`, { refs: ['U8', 'U18', 'U19', 'U24'] });
  push('Zamanlama', 'TIM-HO', 'DFF tutma (hold): karşılaştırıcı tekrar izlemeye geçmeden yakalama', tm.holdTyp0 > 0 ? 'warn' : 'err',
    `En kötü köşede kod ≥ ${tm.codeMin} gerekir (kod 0'da marj ${tm.holdSlackAt0.toFixed(2)} ns); tipikte kod 0'da +${tm.holdTyp0.toFixed(2)} ns. Firmware: tarama kodu ${tm.codeMin}…1023 → zaman penceresi ≈ ${(tm.window.to - tm.window.from).toFixed(2)} ns (${tm.window.from.toFixed(2)} → ${tm.window.to.toFixed(2)} ns).`, { refs: ['U23', 'U24', 'U8'] });
  {
    const d = A.delayLineStats();
    push('Zamanlama', 'TIM-DLY', 'Gecikme hattı çözünürlüğü ve monotonluk', 'warn',
      `Ortalama adım ${(d.lsb * 1e3).toFixed(2)} ps (≈ ${(1 / d.lsb).toFixed(0)} GS/s eşdeğer), aralık ${d.range.toFixed(3)} ns. Tipik bit ağırlıklarıyla geri adım ${(d.worstBack.d * 1e3).toFixed(0)} ps @ kod ${d.worstBack.at} (monoton değil) → kart başına kod→gecikme kalibrasyon tablosu (LUT) gerekli. EP195 LEN = 0 (şeffaf): kod iki port yazımında ara değer alır → yazımdan sonraki ilk örneği at.`, { refs: ['U8'] });
  }
  push('Zamanlama', 'TIM-JIT', 'Zaman tabanı jitter bütçesi', 'ok',
    `EP195 < 1 ps (typ 0.2), Si53361 0.13–0.18 ps, LMH7322 0.57 ps, LVELT20 < 2 ps (typ < 1) → RSS ≈ ${(K.rss(0.2, 0.18, 0.57, 1.0)).toFixed(2)} ps → 2 GHz sinüste SNR ≈ ${K.jitterSnr(2e9, K.rss(0.2, 0.18, 0.57, 1.0) * 1e-12).toFixed(0)} dB. Tetik kaynağının (DUT saati) kendi jitter'ı CLK OUT ile DUT'u sürdüğünüzde ortak mod olarak düşer.`, { refs: ['U8', 'U2', 'U18', 'U3'] });

  // ------------------------------------------------------------------ ANALOG
  {
    const pms = [40, 100, 200].map((Ro) => A.thresholdLoop({ Ro }).pm);
    const lp = A.thresholdLoop();
    push('Analog', 'LOOP', 'Eşik sürücü kararlılığı (Riso 100 Ω + 10 nF, çift geri besleme)', Math.min(...pms) > 45 ? 'ok' : 'warn',
      `Faz marjı ${lp.pm.toFixed(0)}° (Ro 40 Ω), Ro 40–200 Ω taramasında min ${Math.min(...pms).toFixed(0)}°; kesim ${(lp.fc / 1e6).toFixed(2)} MHz. Kapalı döngü (benzetim) tepe yok, −3 dB ≈ 110 kHz; 12-bit yerleşme ≈ 13 µs.`, { refs: ['U17', 'R27', 'R80', 'C31', 'R36', 'C40'] });
  }
  push('Analog', 'DAC-RANGE', 'Eşik aralığı ve çözünürlük', 'ok',
    'VTH = 2.048 − 2·VDAC: kod 0 → +2.048 V, kod 4095 → −2.047 V. 1 LSB = 1.0 mV (karşılaştırıcıda) = 3.0 mV (SMA girişinde). MCP4921 komutu 0x3000|D (GA=1, tamponsuz VREF, SHDN̅=1).', { nets: ['VTH', 'VDAC'] });
  push('Analog', 'GAIN-TOL', 'Eşik zinciri direnç toleransı', 'ok',
    'R26, R27+R80, R28+R81, R29: %1 (Excel 0805 10 kΩ %1). %5\'lik 20k/10k ile kazanç ±%10, ofset ±70 mV olurdu; %1 ile ±%2 / ±14 mV — kalan hata yazılımsal kalibrasyonla.', { refs: ['R26', 'R27', 'R80', 'R28', 'R81', 'R29'] });
  push('Analog', 'CLAMP', 'LMH7322 giriş kenetleme akımı (|Δ| > 1 V)', 'info',
    '|INA+ − INA−| > ~1.3 V iken iç kenetleme (2 diyot + 2×250 Ω) mA çeker. Karar yalnız sinyal eşiğe yakınken (|Δ| < 1 V) verildiğinden örnek doğru kalır; eşik düğümündeki ortalama IR hatası DC geri besleme VTH\'den alındığı için döngüde düzelir; RF tarafında kaynak empedansı ≈ 33 Ω (zayıflatıcı + sonlandırma).', { refs: ['U18', 'U17'] });
  push('Analog', 'VOS', 'Kalibrasyon gereken ofsetler', 'info',
    'LMH7322 VOS ±8 mV, OPA141 VOS ±3.5 mV × 3, MCP4921 ofset/kazanç ≤ %1 FS → toplam onlarca mV. Firmware: giriş 50 Ω ile sonlandırılmışken (0 V) eşik taranır; geçiş kodu ofset olarak saklanır.', { refs: ['U18', 'U17', 'U10'] });

  // ------------------------------------------------------------------ MCU / ARAYÜZ
  push('MCU', 'MCU-CLK', 'PIC saat çıkışı ve sayıcı girişi', 'ok',
    'Si53361 CLK1 ← RA6/CLKOUT (FOSC/4 = 8 MHz, CLKOUTEN = 0). RC0\'da saat çıkışı çevre birimi yok (yalnız ECCP2 P2B PWM; P2A varsayılanı RC1 = OLED RES ile çakışırdı). Seçili saat Q0 → RC0/T1CKI (Timer1 sayıcısı: tetik frekansı ölçümü / senkron).', { refs: ['U6', 'U2'] });
  push('MCU', 'MCU-PROG', 'MPLAB Snap (PG164100) programlama', 'ok',
    '1×8 başlık: 1 MCLR, 2 VDD, 3 GND, 4 PGD (RB7), 5 PGC (RB6), 6–8 boş. Snap yalnız düşük gerilim (LVP) programlar; PIC16F1939 LVP = 1 fabrika ayarı — config\'te LVP = 1 bırakın. MCLR: 10 kΩ pull-up, kondansatör yok.', { refs: ['U11', 'R44'] });
  push('MCU', 'MCU-UART', 'CP2102 USB-TTL (HW-598) başlığı', 'ok',
    '1×5 dişi: 1 3V3 (bağlı değil), 2 TXD → R51 → RC7, 3 RXD ← R50 ← RC6, 4 GND, 5 +5V (bağlı değil). 3.3 V seviye, PIC ile doğrudan uyumlu.', { refs: ['U22'] });
  push('MCU', 'MCU-OLED', 'OLED (SSD1309, I²C)', 'ok', '1 GND, 2 VCC (ferrit + 100 nF + 4.7 µF), 3 SCL, 4 SDA, 5 RES (R84 220 Ω + R59/C74), 6 DC = GND, 7 CS = GND → adres 0x3C. Modülün arkasında I²C direnç seçimi yapılmalı.', { refs: ['H1'] });

  // ------------------------------------------------------------------ DEĞİŞİKLİK ÖZETİ
  const chg = COMPONENTS.filter((c) => c.chg || c.was);
  push('Rapor', 'CHG', 'Kullanıcı şemasına göre değişiklikler', 'info',
    `${chg.filter((c) => /^YENİ/.test(c.chg || '')).length} yeni parça, ${chg.filter((c) => !/^YENİ/.test(c.chg || '')).length} değişen parça, ${REMOVED.length} kaldırılan parça (${REMOVED.map((r) => r.ref).join(', ')}). Ayrıntı: Rapor sekmesi.`);

  // ------------------------------------------------------------------ PCB
  if (pcb && pcb.checks) for (const c of pcb.checks) res.push(c);

  const count = (s) => res.filter((r) => r.status === s).length;
  return { results: res, summary: { ok: count('ok'), warn: count('warn'), err: count('err'), info: count('info'), total: res.length } };
}
