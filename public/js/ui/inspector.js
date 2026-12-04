// ============================================================================
// İnceleme paneli — bileşen / net ayrıntıları + bağlamsal hesaplar
// ============================================================================
import { PIN_TYPE_TR } from '../design/library.js';
import * as A from '../design/analysis.js';
import * as K from '../design/calc.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const SHEET_NAME = {};

let PB = null;
const pb = () => (PB ||= A.powerBudget());

function compInsight(c, app) {
  const out = [];
  const R = (s) => out.push(`<div class="calc">${s}</div>`);
  // her direnç: en kötü durum gücü
  if (c.part === 'R' || c.part === 'POT') {
    const r = A.resistorPower([c]).find((x) => x.ref === c.ref);
    if (r && r.P != null) R(`Güç (en kötü statik): <span class="r">${(r.P * 1e3).toFixed(r.P < 0.01 ? 2 : 1)} mW</span> / anma ${(r.rating * 1e3).toFixed(0)} mW → <span class="r">%${(r.pct * 100).toFixed(1)}</span>
Varsayım: ${r.how}${r.pDc != null ? `\nDC/kare tam ölçek: ${(r.pDc * 1e3).toFixed(0)} mW (%${(r.pctDc * 100).toFixed(0)})` : ''}`);
  }
  // ECL Thevenin
  if (c.part === 'R' && /^(130|82)Ω/.test(c.value)) {
    const nets = Object.values(c.pins), line = nets.find((n) => n !== 'GND' && n !== '+3V3');
    if (['LE', 'LE_N', 'CMP_P', 'CMP_N', 'DLY_IN', 'DLY_INN'].includes(line)) {
      const th = K.thevenin(130, 82, A.DEFAULTS.v3v3);
      R(`Thevenin: 130 ∥ 82 = <span class="r">${th.Rth.toFixed(2)} Ω</span> @ <span class="r">${th.Vth.toFixed(3)} V</span> (hedef 50 Ω @ VCC−2 V)
Hat ${line} — ${app.design.NETINFO[line]?.term || ''}`);
    }
  }
  const reg = pb().reg[c.ref];
  if (reg) R(`${reg.name}
Vin = ${reg.vin.toFixed(2)} V · Iout typ ${(reg.iout.typ * 1e3).toFixed(0)} / max ${(reg.iout.max * 1e3).toFixed(0)} mA
Kayıp P = (Vin − Vout)·I + Vin·Iq = <span class="r">${reg.P.toFixed(2)} W</span>
θ = ${reg.theta.toFixed(1)} °C/W → Tj = <span class="r">${reg.tj.toFixed(0)} °C</span> (Ta 25 °C)
Gerilim boşluğu ${reg.headroom.toFixed(2)} V (gereken ≥ ${reg.need} V)`);
  if (c.ref === 'U29') { const b = pb().buck; R(`LM2596 düşürücü: VOUT = 1.23·(1 + 14.7k/4.7k) = <span class="r">${b.vo.toFixed(3)} V</span>
D = ${b.D.toFixed(3)} · ΔIL = ${(b.dI * 1e3).toFixed(0)} mA (L4 100 µH) · ${b.mode} · Ipk ${(b.ipk * 1e3).toFixed(0)} mA
Verim ≈ %${(b.eta * 100).toFixed(0)} · kayıp ${b.ploss.toFixed(2)} W · Tj ≈ ${b.tj.toFixed(0)} °C`); }
  if (c.ref === 'U14') { const v = pb().inv; R(`LM2596 ters çevirici: |VOUT| = 1.23·(1 + 5.6k/1k) = <span class="r">8.12 V</span>
Mod: <span class="r">${v.mode}</span> · Ipk = ${(v.ipk * 1e3).toFixed(0)} mA · VIN + |VOUT| = ${v.vStress.toFixed(1)} V ≤ 40 V
Çıkış dalgalanması ≈ ${(v.ripple * 1e3).toFixed(0)} mVpp · Tj ≈ ${v.tj.toFixed(0)} °C
IC GND pini ve tab = −8.12 V (GND dökümüne bağlanmaz)`); }
  if (['R85', 'R86', 'R87'].includes(c.ref)) R(`VOUT = 1.23 · (1 + (R86 + R87)/R85) = 1.23 · (1 + 14.7/4.7) = <span class="r">${K.lm2596Adj({ r1: 4700, r2: 14700 }).toFixed(3)} V</span>
Vref toleransı (1.193–1.267 V) → ${K.lm2596Adj({ r1: 4700, r2: 14700, vref: 1.193 }).toFixed(2)} … ${K.lm2596Adj({ r1: 4700, r2: 14700, vref: 1.267 }).toFixed(2)} V`);
  if (['R24', 'R25'].includes(c.ref)) R(`|VOUT| = 1.23 · (1 + 5.6k / 1k) = <span class="r">${K.lm2596Adj({ r1: 1000, r2: 5600 }).toFixed(3)} V</span>
Vref toleransı → ${K.lm2596Adj({ r1: 1000, r2: 5600, vref: 1.193 }).toFixed(2)} … ${K.lm2596Adj({ r1: 1000, r2: 5600, vref: 1.267 }).toFixed(2)} V (MC79M05 boşluğu ≥ 1.1 V ✓)`);
  if (['R53', 'R54', 'R88'].includes(c.ref)) R(`VOUT = 1.25 · (1 + (R54 + R88)/R53) + IADJ·R2 = 1.25 · (1 + 202/120) = <span class="r">${(1.25 * (1 + 202 / 120)).toFixed(3)} V</span>
R53 akımı 10.4 mA ≥ LM1085 minimum yük (10 mA)`);
  if (['R26', 'R27', 'R80', 'R28', 'R81', 'R29', 'C31', 'U17', 'R36', 'C37'].includes(c.ref)) { const l = A.thresholdLoop(); R(`VTH = 0.683·3 − 2·VDAC = 2.048 − 2·VDAC
Çift geri besleme: DC (R27+R80) VTH düğümünden, AC (C31) op-amp çıkışından
Döngü kesimi ${(l.fc / 1e6).toFixed(2)} MHz · faz marjı <span class="r">${l.pm.toFixed(0)}°</span> · kapalı döngü ≈ 110 kHz`); }
  if (c.ref === 'U10') R(`SPI kelime: 0x3000 | D  (bit15 = 0 → DAC A, BUF = 0, GA = 1 → 1×, SHDN̅ = 1)
VDAC = 2.048 · D / 4096 → 1 LSB = 0.500 mV → VTH adımı 1.0 mV (girişte 3.0 mV)
Örnek: D = 2048 → VDAC = 1.0240 V → VTH = 0.000 V`);
  if (['U8', 'U3', 'U19', 'U23', 'U24'].includes(c.ref)) { const t = A.captureTiming(), dl = A.delayLineStats(); R(`Örnek anı: LE↑ = d(kod) = t_LVELT20 + t_EP195(kod) → ${t.dOf(0, 1).toFixed(2)} … ${t.dOf(1023, 1).toFixed(2)} ns (tipik)
Adım ≈ ${(dl.lsb * 1e3).toFixed(2)} ps · en büyük geri adım ${(dl.worstBack.d * 1e3).toFixed(0)} ps @ kod ${dl.worstBack.at} → LUT
DFF yakalama: T_H + δ (LVC1G04 ${t.tInv[0]}–${t.tInv[2]} ns) · gereken T_H ≥ ${t.needTH.toFixed(2)} ns
Saat ≤ <span class="r">${(t.fMax / 1e6).toFixed(1)} MHz</span> (en kötü) · kod ≥ ${t.codeMin} (tutma)`); }
  if (c.ref === 'U18') R(`Besleme: VCCI = +5 V, VCCO = +3.3 V, VEE = −5 V (DAP = VEE!)
Açıklık penceresi ≈ tsLE + thLE = 95 + 29 = 124 ps · jitter 0.57 ps rms
LE = 1 → TUT: LEA ← EP195 Q (düzeltildi), LEA̅ ← Q̅
B kanalı kullanılmıyor: INB+ = +0.16 V, INB− = GND, LEB sabit şeffaf
2 GHz'de SNR(jitter) = ${K.jitterSnr(2e9, 0.57e-12).toFixed(1)} dB`);
  if (c.ref === 'U2') { const co = A.clockOut(); R(`CLK0 ← tetik (LVC1G17), CLK1 ← PIC RA6/CLKOUT, CLK_SEL ← RE2
Q0 → T1CKI · Q1 → COMP_CLK (tersleyici → DFF) · Q2 → LVELT20 · Q3–Q7 → 5 × 220 Ω → CLK OUT
CLK OUT kaynak direnci ${co.rsrc.toFixed(1)} Ω → 50 Ω yükte ${co.vpp.toFixed(2)} Vpp · Γ = ${co.gamma.toFixed(3)}`); }
  if (['R70', 'R71', 'R74', 'R78', 'R72', 'R75', 'R76'].includes(c.ref)) R(`π: Rşönt = 100 Ω (R70 ∥ R71), Rseri = 66 Ω (R74 + R78), çıkış şöntü R72 + sonlandırma R75 ∥ R76 = 50 Ω
Zin = 49.75 Ω · A = 9.51 dB (÷2.99)`);
  if (c.part === 'LED') { const rr = app.design.COMPONENTS.find((x) => x.part === 'R' && Object.values(x.pins).some((n) => Object.values(c.pins).includes(n) && n !== 'GND' && !n.startsWith('+') && !n.startsWith('-'))); if (rr) R(`Seri direnç ${rr.ref} (${rr.value})`); }
  // besleme akımları
  const loads = Object.entries(pb().loads).flatMap(([rail, arr]) => arr.filter((l) => l.ref === c.ref).map((l) => ({ rail, ...l })));
  if (loads.length) R(loads.map((l) => `${l.rail}: ${l.what} → ${(l.typ * 1e3).toFixed(1)} / ${(l.max * 1e3).toFixed(1)} mA`).join('\n'));
  return out.join('');
}

export function renderInspector(el, sel, app) {
  if (!el) return;
  const { compByRef, NETS, NETINFO, LIB, SHEETS, NETCLASS } = app.design;
  if (!sel) { el.innerHTML = `<div class="empty">Bir bileşene veya nete tıklayın.<br><br><span class="kbd">Tekerlek</span> yakınlaştır · <span class="kbd">Sürükle</span> kaydır · <span class="kbd">/</span> ara · <span class="kbd">Esc</span> seçimi kaldır<br><br>Seçilen netin tüm bağlantıları şema ve PCB üzerinde vurgulanır.</div>`; return; }
  if (sel.type === 'comp') {
    const c = compByRef[sel.id];
    if (!c) { el.innerHTML = ''; return; }
    const def = LIB[c.part];
    const sheet = SHEETS.find((s) => s.id === c.sheet);
    const pins = def.pins.map((p) => {
      const n = c.pins[p.num];
      return `<tr><td class="num">${esc(p.num)}</td><td class="nm">${esc(p.name)}</td><td style="color:var(--muted);font-size:11px">${PIN_TYPE_TR[p.type] || p.type}</td><td>${n ? `<span class="netchip" data-net="${esc(n)}" style="border-color:${app.netColor(n)}55;color:${app.netColor(n)}">${esc(n)}</span>` : '<span style="color:var(--dim)">NC ×</span>'}</td></tr>`;
    }).join('');
    const pcbC = app.pcb?.comps?.find((x) => x.ref === c.ref);
    el.innerHTML = `
      <div class="insp-head"><div><div class="kind">${def.kind === 'ic' ? 'Entegre' : def.kind === 'passive' ? 'Pasif' : def.kind === 'conn' ? 'Konnektör / test' : 'Mekanik'} · ${esc(sheet?.name)}</div>
      <div class="ref">${esc(c.ref)}</div><div class="title">${esc(c.value)}</div></div></div>
      ${c.dnp ? '<div class="note warn">DNP — varsayılan olarak takılmaz.</div>' : ''}
      <div class="insp-sec"><p>${esc(c.desc)}</p></div>
      ${c.chg || c.was ? `<div class="note ${/^YENİ/.test(c.chg || '') ? 'ok' : 'warn'}"><b>${/^YENİ/.test(c.chg || '') ? 'Yeni parça' : 'Şemanıza göre değişti'}:</b> ${c.was ? 'önce <b>' + esc(c.was) + '</b> → ' : ''}${esc(c.chg || '')}</div>` : ''}
      ${c.why ? `<div class="note">${esc(c.why)}</div>` : ''}
      ${c.warn ? `<div class="note warn">⚠ ${esc(c.warn)}</div>` : ''}
      ${def.note ? `<div class="note ok">${esc(def.note)}</div>` : ''}
      <div class="insp-sec"><h4>Parça bilgisi</h4><div class="kv">
        <div>Değer</div><div>${esc(c.value)}</div>
        ${c.mpn ? `<div>Önerilen parça</div><div>${esc(c.mpn)}</div>` : ''}
        ${c.rating ? `<div>Anma değerleri</div><div>${esc(c.rating)}</div>` : ''}
        <div>Kılıf</div><div>${esc(c.fp)}</div>
        ${pcbC ? `<div>PCB konumu</div><div>X ${pcbC.x.toFixed(2)} · Y ${pcbC.y.toFixed(2)} mm · ${pcbC.rot}°</div>` : ''}
        ${def.ds ? `<div>Datasheet</div><div><a href="${def.ds}" target="_blank" rel="noopener">aç ↗</a></div>` : ''}
      </div></div>
      <div class="insp-sec"><h4>Hesaplar</h4>${compInsight(c, app) || '<p style="color:var(--dim)">—</p>'}</div>
      <div class="insp-sec"><h4>Pinler ve bağlantılar (${def.pins.length})</h4><table class="pins"><tr><th>#</th><th>Ad</th><th>Tip</th><th>Net</th></tr>${pins}</table></div>
      <div class="insp-sec" style="display:flex;gap:8px"><button class="btn" data-goto="schematic">Şemada göster</button><button class="btn" data-goto="pcb">PCB'de göster</button></div>`;
  } else {
    const n = sel.id, net = NETS.get(n);
    if (!net) { el.innerHTML = ''; return; }
    const info = NETINFO[n] || {};
    const cls = NETCLASS[info.cls] || {};
    const rows = net.nodes.map((x) => `<tr><td class="nm"><span class="netchip" data-comp="${x.ref}">${x.ref}</span></td><td class="num">${esc(x.pin)}</td><td class="nm">${esc(x.pinName)}</td><td style="color:var(--muted);font-size:11.5px">${esc(compByRef[x.ref].value)}</td></tr>`).join('');
    const tr = app.pcb?.netStats?.[n];
    el.innerHTML = `
      <div class="insp-head"><div><div class="kind">Net · <span style="color:${cls.color}">${esc(cls.name)}</span></div>
      <div class="ref" style="color:${cls.color}">${esc(n)}</div><div class="title">${esc(info.std)}</div></div></div>
      <div class="insp-sec"><p>${esc(info.desc)}</p></div>
      <div class="insp-sec"><div class="kv">
        ${info.z0 ? `<div>Empedans</div><div>${info.z0} Ω kontrollü (GCPW)</div>` : ''}
        ${info.term ? `<div>Sonlandırma</div><div>${esc(info.term)}</div>` : ''}
        ${info.pair ? `<div>Diferansiyel eşi</div><div><span class="netchip" data-net="${info.pair}">${info.pair}</span></div>` : ''}
        ${info.imax ? `<div>Maks. akım</div><div>${info.imax} A</div>` : ''}
        <div>Bağlantı sayısı</div><div>${net.nodes.length}</div>
        ${tr ? `<div>PCB iz genişliği</div><div>${tr.widths.join(', ')} mm</div><div>PCB toplam uzunluk</div><div>${tr.len.toFixed(2)} mm (${tr.lenTop.toFixed(1)} üst / ${tr.lenBot.toFixed(1)} alt)</div><div>Via</div><div>${tr.vias}</div>${tr.delayPs ? `<div>Yayılım gecikmesi</div><div>${tr.delayPs.toFixed(1)} ps</div>` : ''}${tr.z0 ? `<div>Hesaplanan Z0</div><div>${tr.z0.toFixed(1)} Ω</div>` : ''}${tr.iCap ? `<div>IPC-2221 kapasite</div><div>${tr.iCap.toFixed(2)} A (ΔT 10 °C)</div>` : ''}` : ''}
      </div></div>
      <div class="insp-sec"><h4>Bağlı pinler</h4><table class="pins"><tr><th>Ref</th><th>#</th><th>Pin</th><th>Değer</th></tr>${rows}</table></div>
      <div class="insp-sec" style="display:flex;gap:8px"><button class="btn" data-goto="schematic">Şemada göster</button><button class="btn" data-goto="pcb">PCB'de göster</button></div>`;
  }
  el.querySelectorAll('[data-net]').forEach((x) => (x.onclick = () => app.select({ type: 'net', id: x.dataset.net }, 'insp')));
  el.querySelectorAll('[data-comp]').forEach((x) => (x.onclick = () => app.select({ type: 'comp', id: x.dataset.comp }, 'insp')));
  el.querySelectorAll('[data-goto]').forEach((x) => (x.onclick = () => app.goto(x.dataset.goto, sel)));
}
