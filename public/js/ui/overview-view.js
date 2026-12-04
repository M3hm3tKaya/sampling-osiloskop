// Genel bakış: özet, etkileşimli blok diyagram, durum (rev2 — kullanıcı mimarisi: sıralı ETS + programlanabilir gecikme)
import * as A from '../design/analysis.js';
const B = [
  // id, x, y, w, h, başlık, alt yazı, ref, renk — satırlar: eşik (üst) · RF/veri · gecikme/saat · girişler · güç
  ['ref', 15, 35, 125, 50, 'MCP1501', '2.048 V referans', 'U9', '#4cd97b'],
  ['dac', 180, 35, 130, 50, 'MCP4921', '12-bit DAC (0.5 mV)', 'U10', '#4cd97b'],
  ['opa', 355, 35, 180, 50, 'OPA141', 'VTH = 2.048 − 2·VDAC', 'U17', '#4cd97b'],
  ['rfin', 15, 142, 125, 56, 'RF IN (SMA)', '50 Ω · DC–2 GHz · ±6.1 V', 'RF5', '#ff7a45'],
  ['att', 180, 142, 130, 56, 'π-zayıflatıcı', '9.54 dB (÷3) + 50 Ω', 'R74', '#ff7a45'],
  ['cmp', 355, 135, 180, 70, 'LMH7322', 'örnekleyici · latch · 700 ps', 'U18', '#ff7a45'],
  ['ept21', 585, 142, 155, 56, 'MC100EPT21', 'RSPECL → LVCMOS', 'U19', '#b48cff'],
  ['dff', 785, 142, 150, 56, 'SN74LVC1G79', 'D flip-flop (örnek biti)', 'U24', '#b48cff'],
  ['mcu', 975, 125, 155, 170, 'PIC16F1939', '32 MHz · I²C · UART · T1CKI', 'U6', '#4da3ff'],
  ['ep195', 355, 265, 180, 70, 'SY100EP195V', '10-bit gecikme · ≈8.5 ps/adım', 'U8', '#b48cff'],
  ['elt', 185, 272, 125, 56, 'MC100LVELT20', 'LVCMOS → LVPECL', 'U3', '#b48cff'],
  ['inv', 785, 272, 150, 56, 'SN74LVC1G04', 'saat tersleyici', 'U23', '#b48cff'],
  ['si', 355, 385, 180, 60, 'Si53361', '2:1 MUX · 1:8 LVCMOS dağıtıcı', 'U2', '#b48cff'],
  ['trig', 15, 392, 125, 50, 'TRIGGER IN', 'SMA → LVC1G17 Schmitt', 'RF3', '#b48cff'],
  ['clkout', 585, 392, 155, 50, 'CLK OUT (SMA)', '5 × 220 Ω ≈ 47 Ω kaynak', 'RF4', '#b48cff'],
  ['osc', 1000, 345, 130, 44, '8 MHz osilatör', 'CB3LV → CLKIN', 'U20', '#4da3ff'],
  ['ui', 1000, 399, 130, 44, 'OLED · UART · Snap', 'SSD1309 · CP2102 · ICSP', 'H1', '#4da3ff'],
  ['pot', 1000, 453, 130, 44, '2 × potansiyometre', 'V/div · T/div (AN0/AN1)', 'U26', '#4da3ff'],
  ['pwr', 15, 485, 520, 50, 'Güç', '12 V → LM2596 (5.08 V) → LM1085 / AZ1117 · 78M05 · LM2596 (−8 V) → 79M05', 'U29', '#ffb547'],
];
const E = [
  [[[140, 170], [180, 170]]], [[[310, 170], [355, 170]], 'INA+', [332, 163]],
  [[[140, 60], [180, 60]]], [[[310, 60], [355, 60]]],
  [[[445, 85], [445, 135]], 'VTH → INA−', [452, 114, 'start']],
  [[[535, 170], [585, 170]], 'QA/QA̅', [560, 163]], [[[740, 170], [785, 170]], 'D', [762, 163]], [[[935, 170], [975, 170]], 'Q → RB3', [955, 163]],
  [[[445, 265], [445, 205]], 'LE / LE̅ (Q, Q̅)', [452, 239, 'start']],
  [[[310, 300], [355, 300]], 'IN/I̅N̅', [332, 293]],
  [[[400, 385], [400, 362], [247, 362], [247, 328]], 'Q2', [320, 356]],
  [[[490, 385], [490, 362], [860, 362], [860, 328]], 'Q1 → COMP_CLK', [680, 356]],
  [[[860, 272], [860, 198]], 'CLK (T/2)', [867, 239, 'start']],
  [[[535, 417], [585, 417]], 'Q3–Q7', [560, 410]],
  [[[140, 417], [355, 417]], 'CLK0', [248, 410]],
  [[[1000, 367], [955, 367], [955, 440], [535, 440]], 'RA6 → CLK1', [748, 452]],
  [[[535, 395], [560, 395], [560, 470], [990, 470], [990, 295]], 'Q0 → RC0/T1CKI', [770, 482]],
  [[[1010, 125], [1010, 14], [245, 14], [245, 35]], 'SPI (RB0–2) + LDAC (RC5)', [1016, 70, 'start']],
  [[[975, 250], [560, 250], [560, 300], [535, 300]], 'D0–D9 (RD0–7, RE0–1)', [760, 244]],
];
const view = {
  mount(el, app) {
    const pb = A.powerBudget(), t = A.captureTiming(), dl = A.delayLineStats();
    const ch = app.checks?.summary || {};
    const edge = ([pts, label, lp]) => `<polyline points="${pts.map((q) => q.join(',')).join(' ')}" fill="none" stroke="#41546a" stroke-width="1.6" marker-end="url(#ar)"/>` +
      (label ? `<text x="${lp[0]}" y="${lp[1]}" fill="#8ea2b6" font-size="10.5" text-anchor="${lp[2] || 'middle'}" stroke="#0e151d" stroke-width="3" paint-order="stroke">${label}</text>` : '');
    const fit = (txt, w, fs, k) => Math.min(fs, (w - 12) / (txt.length * k));
    el.innerHTML = `<div class="doc"><div class="doc-inner" style="max-width:1300px">
      <h2>ETS-2G rev2 — sıralı eşdeğer zamanlı örnekleme osiloskobu (kullanıcı mimarisi + düzeltmeler)</h2>
      <div class="sub">Tek kanal · LMH7322 latch'li karşılaştırıcı örnekleyici + 12-bit eşik taraması · SY100EP195V programlanabilir gecikme (≈ 8.5 ps/adım) · Si53361 saat dağıtımı · PIC16F1939 · 2 katmanlı FR-4, 160 × 120 mm</div>
      <div class="grid g4">
        <div class="card stat"><span class="u">Analog bant (karşılaştırıcı, tr 160 ps)</span><span class="v">≈ 2.2 GHz</span><span class="u">LMH7322 toggle 3.9 Gb/s</span></div>
        <div class="card stat"><span class="u">Zaman adımı (eşdeğer örnekleme)</span><span class="v">${(dl.lsb * 1e3).toFixed(1)} ps</span><span class="u">≈ ${(1 / dl.lsb).toFixed(0)} GS/s · pencere ≈ ${(t.window.to - t.window.from).toFixed(1)} ns</span></div>
        <div class="card stat"><span class="u">Dikey çözünürlük</span><span class="v">3.0 mV</span><span class="u">12-bit eşik · ±6.144 V tam ölçek</span></div>
        <div class="card stat"><span class="u">Doğrulama</span><span class="v" style="color:${ch.err ? 'var(--err)' : 'var(--ok)'}">${ch.ok ?? '—'}✓ ${ch.err ?? 0}✗</span><span class="u">${ch.warn ?? 0} uyarı · KiCad ERC/DRC bağımsız</span></div>
      </div>
      <h3>Sistem blok diyagramı <span style="color:var(--muted);font-size:13px;font-weight:400">— bloğa tıklayın: şemada ilgili bileşen açılır</span></h3>
      <div class="card" style="padding:8px;overflow-x:auto"><svg viewBox="0 0 1140 548" style="width:100%;min-width:900px;font-family:Segoe UI,system-ui">
        <defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#5d7186"/></marker></defs>
        ${E.map(edge).join('')}
        ${B.map(([id, x, y, w, h, t1, t2, ref, col]) => `<g class="blk" data-ref="${ref}" style="cursor:pointer"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${col}14" stroke="${col}" stroke-width="1.4"/><text x="${x + w / 2}" y="${y + h / 2 - 3}" fill="#e6edf5" font-size="${fit(t1, w, 13.5, 0.6).toFixed(1)}" font-weight="700" text-anchor="middle">${t1}</text><text x="${x + w / 2}" y="${y + h / 2 + 14}" fill="#93a5b8" font-size="${fit(t2, w, 10.5, 0.55).toFixed(1)}" text-anchor="middle">${t2}</text></g>`).join('')}
      </svg></div>
      <h3>Kart (3B, KiCad modelleriyle) <span style="color:var(--muted);font-size:13px;font-weight:400">— kicad-cli ışın izleme; büyütmek için tıklayın</span></h3>
      <div class="grid g3">${[['izo', 'İzometrik'], ['ust', 'Üst yüz'], ['alt', 'Alt yüz']].map(([n, t]) => `<a class="card" href="img/pcb3d_${n}.png" target="_blank" style="padding:6px;text-decoration:none"><img src="img/pcb3d_${n}.png?v=${Date.now() >> 16}" alt="${t}" style="width:100%;border-radius:6px;display:block" onerror="this.parentElement.style.display='none'"><div class="lbl" style="margin-top:4px;text-align:center">${t}</div></a>`).join('')}</div>
      <div class="grid g3" style="margin-top:14px">
        <div class="card"><h3>Nasıl çalışır?</h3><p>Seçili saat (harici tetik veya PIC 8 MHz) Si53361 ile çoğaltılır: bir kopya CLK OUT'tan ölçülen devreyi (DUT) sürer, bir kopya LVPECL'e çevrilip SY100EP195V gecikme hattından geçer ve LMH7322'nin latch girişine (LE) gelir. LE'nin yükselen kenarında karşılaştırıcı RF sinyalini (÷3) eşikle kıyaslayıp kararı dondurur; DFF bu biti saatin düşen kenarında yakalar, PIC okur. PIC her zaman noktası (gecikme kodu) için eşiği 12-bit DAC ile ikili aramayla tarar → o anın gerilimi bulunur; kod 8.5 ps'lik adımlarla ilerletilerek dalga yeniden oluşturulur.</p></div>
        <div class="card"><h3>Kritik sayılar</h3><div class="kv">
          <div>Açıklık penceresi</div><div>≈ 124 ps (tsLE+thLE)</div><div>Zaman tabanı jitter</div><div>≈ 1.2 ps rms</div>
          <div>Saat / tetik üst sınırı</div><div>${(t.fMax / 1e6).toFixed(1)} MHz (en kötü)</div><div>Gecikme kodu tabanı</div><div>≥ ${t.codeMin} (DFF tutma)</div>
          <div>+3V3 (RF/ECL) yükü</div><div>${(pb.rail['+3V3'].typ * 1000).toFixed(0)} mA typ</div><div>12 V giriş</div><div>${(pb.iIn.typ * 1000).toFixed(0)} mA typ (${(12 * pb.iIn.typ).toFixed(1)} W)</div>
          <div>Bileşen / net</div><div>${app.design.COMPONENTS.length} / ${app.design.NETS.size}</div><div>Kullanıcı şemasına göre</div><div>Rapor → değişiklik listesi</div></div></div>
        <div class="card"><h3>Sayfalar</h3><div class="toc">
          <a data-go="schematic">Şema — 6 sayfa, tıklanabilir netler</a><a data-go="pcb">PCB Kart — KiCad'den gerçek yerleşim/iz</a><a data-go="calc">Hesaplamalar — zayıflatıcı, güç, termal, zamanlama…</a>
          <a data-go="sim">Simülasyon — sıralı ETS + OLED + zamanlama</a><a data-go="checks">Doğrulama — tüm kontroller</a><a data-go="report">Rapor — şema düzeltmeleri ve gerekçeleri</a><a data-go="export">EasyEDA Pro / KiCad / Gerber</a></div></div>
      </div></div></div>`;
    el.querySelectorAll('.blk').forEach((g) => (g.onclick = () => app.goto('schematic', { type: 'comp', id: g.dataset.ref })));
    el.querySelectorAll('[data-go]').forEach((a) => { a.href = '#' + a.dataset.go; a.onclick = (e) => { e.preventDefault(); app.goto(a.dataset.go); }; });
  },
};
export default view;
