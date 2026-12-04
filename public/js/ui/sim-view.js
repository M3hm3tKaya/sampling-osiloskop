// ============================================================================
// Simülasyon (rev2): SIRALI ETS — tetik/saat kenarı + SY100EP195V gecikme kodu → LMH7322 latch → DFF → PIC
// OLED (SSD1309 128×64) emülasyonu + kod seçilebilir yakalama zamanlama diyagramı
// ============================================================================
import { simulateSeq, renderOled, WAVES, oledText } from '../design/ets-sim.js';
import * as A from '../design/analysis.js';
import { fmt, jitterSnr, rss } from '../design/calc.js';

const VDIV = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2];
const S = {
  wave: 'sine', fsigMHz: 500, amp: 1.5, offset: 0, trPs: 150, duty: 0.5, phase: 0,
  fClkMHz: 8, jitPs: 1.2, noiseMv: 0.5, vosMv: 0, inl: 2, bwGHz: 2.2, lut: true,
  algo: 'sar', avg: 1, levels: 128, vdiv: 0.5, pts: 400, code: 600,
};
const TM = () => A.captureTiming({ ...A.DEFAULTS, fClk: S.fClkMHz * 1e6, duty: 0.5 });

function ctrl(id, label, min, max, step, val, out) {
  return `<div class="ctrl"><label for="${id}">${label}</label><output id="${id}o">${out}</output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
}

const view = {
  mount(el, app) {
    this.app = app;
    const t = TM();
    el.innerHTML = `<div class="doc"><div class="doc-inner" style="max-width:1500px">
      <h2>Simülasyon — sıralı eşdeğer zamanlı örnekleme (gecikme hattı)</h2>
      <div class="sub">Firmware algoritmasının modeli: sinyal (tetikle faz kilitli) → ÷3 π-zayıflatıcı → LMH7322 (bant, gürültü, ofset) → LE = EP195 gecikmeli saat (kod 117…1023, jitter) → DFF → PIC (SAR / tarama) → OLED. Gecikme adımları datasheet bit ağırlıklarından (monoton değil).</div>
      <div class="grid" style="grid-template-columns: 330px minmax(0,1fr); align-items:start">
        <div class="card" id="simCtrls"></div>
        <div>
          <div class="card" style="padding:12px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b>Eşdeğer zaman ekranı — pencere ${t.window.from.toFixed(2)} … ${t.window.to.toFixed(2)} ns (LE kenarından itibaren)</b><span class="legend"><span><i style="background:#ffd166"></i>Yeniden oluşturulan (PIC)</span><span><i style="background:#4cd97b"></i>Gerçek (karşılaştırıcı BW sonrası)</span><span><i style="background:#5d7186"></i>İdeal</span></span></div>
            <canvas id="scope" style="width:100%;height:380px;display:block;background:#05090d;border-radius:8px"></canvas>
          </div>
          <div class="grid g2" style="margin-top:14px">
            <div class="card"><h3 style="margin:0 0 8px">OLED 2.42" (SSD1309 128×64, I²C 0x3C)</h3>
              <div class="oled-frame"><canvas id="oled" width="128" height="64" style="width:512px;height:256px"></canvas></div>
              <div class="lbl" style="margin-top:6px">Firmware'in I²C ile çizdiği 1-bit görüntü (8 × 6 bölme).</div></div>
            <div class="card"><h3 style="margin:0 0 8px">Edinim istatistikleri</h3><div id="simStats" class="kv"></div></div>
          </div>
          <div class="card" style="margin-top:14px"><h3 style="margin:0 0 6px">Yakalama zamanlaması (bir saat periyodu)</h3>
            ${ctrl('code', 'Gecikme kodu (diyagram)', 0, 1023, 1, S.code, S.code)}
            <div class="lbl" id="tdInfo"></div><div id="timing" class="scroll-x"></div></div>
        </div>
      </div></div></div>`;
    this.buildCtrls();
    this.scope = el.querySelector('#scope'); this.oled = el.querySelector('#oled');
    el.querySelector('#code').addEventListener('input', (e) => { S.code = +e.target.value; el.querySelector('#codeo').textContent = S.code; this.drawTiming(); });
    new ResizeObserver(() => this.drawScope()).observe(this.scope);
    this.run();
  },
  buildCtrls() {
    const c = document.querySelector('#simCtrls');
    const t = TM();
    c.innerHTML = `
      <h3 style="margin-top:0">Sinyal (RF IN, 50 Ω)</h3>
      <div class="ctrl"><label>Dalga biçimi</label><select id="wave">${Object.entries(WAVES).map(([k, w]) => `<option value="${k}" ${k === S.wave ? 'selected' : ''}>${w.name}</option>`).join('')}</select></div>
      ${ctrl('fsig', 'Frekans (tetikle kilitli)', 0, 3.301, 0.001, Math.log10(S.fsigMHz), S.fsigMHz + ' MHz')}
      ${ctrl('amp', 'Genlik (tepe)', 0.05, 6.1, 0.01, S.amp, S.amp + ' V')}
      ${ctrl('offset', 'DC ofset', -3, 3, 0.01, S.offset, S.offset + ' V')}
      ${ctrl('tr', 'Kenar süresi (kare/darbe/TDR)', 20, 2000, 5, S.trPs, S.trPs + ' ps')}
      ${ctrl('phase', 'Tetik → sinyal fazı', 0, 359, 1, S.phase, S.phase + '°')}
      <h3>Örnekleme</h3>
      ${ctrl('fclk', 'Saat / tetik frekansı', 1, 40, 0.5, S.fClkMHz, S.fClkMHz + ' MHz')}
      ${ctrl('jit', 'Zaman tabanı RMS jitter', 0, 20, 0.1, S.jitPs, S.jitPs + ' ps')}
      ${ctrl('bw', 'Karşılaştırıcı −3 dB BW', 1, 4, 0.1, S.bwGHz, S.bwGHz + ' GHz')}
      ${ctrl('noise', 'Gürültü (karşılaştırıcıda)', 0, 5, 0.1, S.noiseMv, S.noiseMv + ' mV')}
      ${ctrl('vos', 'Karşılaştırıcı ofseti VOS', -8, 8, 0.1, S.vosMv, S.vosMv + ' mV')}
      ${ctrl('inl', 'DAC INL (tepe)', 0, 12, 0.5, S.inl, S.inl + ' LSB')}
      <div class="ctrl"><label>Kod→zaman kalibrasyonu (LUT)</label><input type="checkbox" id="lut" ${S.lut ? 'checked' : ''}></div>
      <h3>Algoritma</h3>
      <div class="ctrl"><label>Edinim</label><select id="algo"><option value="sar">Ardışık yaklaşım (SAR, 12 adım/nokta)</option><option value="sweep">Eşik taraması + sayım</option></select></div>
      ${ctrl('pts', 'Nokta sayısı (kod adımı)', 64, 907, 1, S.pts, S.pts)}
      ${ctrl('avg', 'Ortalama (SAR)', 1, 16, 1, S.avg, S.avg)}
      ${ctrl('lev', 'Tarama seviyesi', 32, 512, 32, S.levels, S.levels)}
      <h3>Ekran</h3>
      ${ctrl('vdiv', 'V/div', 0, VDIV.length - 1, 1, VDIV.indexOf(S.vdiv), fmt(S.vdiv, 'V') + '/div')}
      <div style="display:flex;gap:8px;margin-top:10px"><button class="btn primary" id="runBtn">▶ Yeniden edin</button><button class="btn" id="seedBtn">⟳ Yeni gürültü</button></div>
      <div class="note" style="margin-top:10px">Sinyal tetikle <b>faz kilitli</b> olmalıdır: DUT'u CLK OUT ile sürün ya da DUT saatini TRIGGER IN'e verin. Saat ≤ ${(t.fMax / 1e6).toFixed(1)} MHz (en kötü), kod ≥ ${t.codeMin}.</div>`;
    const on = (id, fn) => c.querySelector('#' + id).addEventListener('input', (e) => { fn(e.target.value, e.target); this.schedule(); });
    const o = (id, txt) => (c.querySelector('#' + id + 'o').textContent = txt);
    on('wave', (v) => (S.wave = v));
    on('fsig', (v) => { S.fsigMHz = +Math.pow(10, +v).toPrecision(4); o('fsig', S.fsigMHz >= 1000 ? (S.fsigMHz / 1000).toFixed(3) + ' GHz' : S.fsigMHz + ' MHz'); });
    on('amp', (v) => { S.amp = +v; o('amp', (+v).toFixed(2) + ' V'); });
    on('offset', (v) => { S.offset = +v; o('offset', (+v).toFixed(2) + ' V'); });
    on('tr', (v) => { S.trPs = +v; o('tr', v + ' ps'); });
    on('phase', (v) => { S.phase = +v; o('phase', v + '°'); });
    on('fclk', (v) => { S.fClkMHz = +v; o('fclk', v + ' MHz'); this.drawTiming(); });
    on('jit', (v) => { S.jitPs = +v; o('jit', v + ' ps'); });
    on('bw', (v) => { S.bwGHz = +v; o('bw', v + ' GHz'); });
    on('noise', (v) => { S.noiseMv = +v; o('noise', v + ' mV'); });
    on('vos', (v) => { S.vosMv = +v; o('vos', v + ' mV'); });
    on('inl', (v) => { S.inl = +v; o('inl', v + ' LSB'); });
    c.querySelector('#lut').addEventListener('change', (e) => { S.lut = e.target.checked; this.schedule(); });
    on('algo', (v) => (S.algo = v));
    on('pts', (v) => { S.pts = +v; o('pts', v); });
    on('avg', (v) => { S.avg = +v; o('avg', v); });
    on('lev', (v) => { S.levels = +v; o('lev', v); });
    on('vdiv', (v) => { S.vdiv = VDIV[+v]; o('vdiv', fmt(S.vdiv, 'V') + '/div'); });
    c.querySelector('#runBtn').onclick = () => this.run();
    c.querySelector('#seedBtn').onclick = () => { this.seed = (this.seed || 7) + 1; this.run(); };
  },
  schedule() { clearTimeout(this.t); this.t = setTimeout(() => this.run(), 120); },
  run() {
    const t = TM();
    const o = {
      wave: S.wave, fsig: S.fsigMHz * 1e6, amp: S.amp, offset: S.offset, tr: S.trPs * 1e-12, duty: S.duty, phase: S.phase / 360,
      fClk: S.fClkMHz * 1e6, jitter: S.jitPs * 1e-12, noise: S.noiseMv * 1e-3, vos: S.vosMv * 1e-3, inl: S.inl,
      bw: S.bwGHz * 1e9, att: 3, algo: S.algo, avg: S.avg, sweepLevels: S.levels, bins: S.pts, codeMin: t.codeMin, lut: S.lut,
      dOf: (c) => t.dOf(c, 1), seed: this.seed || 7,
    };
    const t0 = performance.now();
    this.res = simulateSeq(o);
    this.res.ms = performance.now() - t0;
    this.o = o; this.tm = t;
    this.drawScope(); this.drawOled(); this.drawStats(); this.drawTiming();
  },
  drawScope() {
    const cv = this.scope, r = this.res; if (!r) return;
    const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05090d'; ctx.fillRect(0, 0, W, H);
    const pl = 52, pr = 12, pt = 10, pb = 26, w = W - pl - pr, h = H - pt - pb;
    const ny = 8, vdiv = S.vdiv;
    const t0 = Math.floor(r.tFrom), t1 = Math.ceil(r.tTo);
    const X = (tns) => pl + (tns - t0) / (t1 - t0) * w, Y = (v) => pt + h / 2 - v / vdiv * h / ny;
    ctx.strokeStyle = '#18242f'; ctx.lineWidth = 1;
    for (let tn = t0; tn <= t1; tn++) { const x = X(tn); ctx.beginPath(); ctx.moveTo(x, pt); ctx.lineTo(x, pt + h); ctx.stroke(); }
    for (let i = 0; i <= ny; i++) { const y = pt + i * h / ny; ctx.beginPath(); ctx.moveTo(pl, y); ctx.lineTo(pl + w, y); ctx.stroke(); }
    ctx.strokeStyle = '#2a3b4c'; ctx.beginPath(); ctx.moveTo(pl, pt + h / 2); ctx.lineTo(pl + w, pt + h / 2); ctx.stroke();
    ctx.fillStyle = '#5d7186'; ctx.font = '11px Cascadia Code, Consolas, monospace'; ctx.textAlign = 'right';
    for (let i = 0; i <= ny; i++) ctx.fillText(fmt((ny / 2 - i) * vdiv, 'V', 2), pl - 6, pt + i * h / ny + 4);
    ctx.textAlign = 'center';
    for (let tn = t0; tn <= t1; tn++) ctx.fillText(tn + ' ns', X(tn), pt + h + 16);
    ctx.save(); ctx.beginPath(); ctx.rect(pl, pt, w, h); ctx.clip();
    const tU = (u) => r.tFrom + (r.tTo - r.tFrom) * u / (r.bins - 1);
    const lineU = (arr, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); for (let u = 0; u < r.bins; u++) { const x = X(tU(u)), y = Y(arr[u]); u ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); };
    lineU(r.truthI, '#5d7186', 1);
    lineU(r.truthF, '#4cd97b', 1.6);
    ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath();
    r.pts.forEach((p, i) => (i ? ctx.lineTo(X(p.t), Y(p.v)) : ctx.moveTo(X(p.t), Y(p.v)))); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    for (const p of r.pts) { ctx.beginPath(); ctx.arc(X(p.t), Y(p.v), 1.7, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166'; ctx.font = '600 12px Cascadia Code, Consolas, monospace';
    ctx.fillText(`${fmt(S.vdiv, 'V')}/div   1 ns/div   Vpp ${r.vpp.toFixed(3)} V   ${r.tr1090 ? 'tr ' + fmt(r.tr1090, 's', 3) : ''}   ${S.lut ? 'LUT açık' : 'LUT kapalı (doğrusal kod varsayımı)'}`, pl + 8, pt + 16);
  },
  drawOled() {
    const r = this.res; const cv = this.oled, ctx = cv.getContext('2d');
    const buf = new Uint8Array(128 * 64);
    renderOled(buf, r, { vdiv: S.vdiv });
    const vd = S.vdiv >= 1 ? S.vdiv + 'V' : (S.vdiv * 1000) + 'm';
    oledText(buf, 0, 0, `${S.algo === 'sar' ? 'SAR' : 'SWP'} ${vd}/ 1n/`);
    oledText(buf, 104, 0, S.lut ? 'CAL' : 'RAW');
    const f = S.fsigMHz >= 1000 ? (S.fsigMHz / 1000).toFixed(2) + 'G' : S.fsigMHz.toFixed(0) + 'M';
    oledText(buf, 0, 57, `Vpp${r.vpp.toFixed(2)} f${f}`);
    const img = ctx.createImageData(128, 64);
    for (let i = 0; i < buf.length; i++) { const on = buf[i]; img.data[i * 4] = on ? 120 : 2; img.data[i * 4 + 1] = on ? 210 : 6; img.data[i * 4 + 2] = on ? 255 : 12; img.data[i * 4 + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  },
  drawStats() {
    const r = this.res, o = this.o, t = this.tm, el = document.querySelector('#simStats');
    const Hbw = Math.exp(-Math.log(2) / 2 * (o.fsig / o.bw) ** 2);
    const expVpp = S.wave === 'sine' ? 2 * S.amp * Hbw : null;
    const fps = 1 / Math.max(r.tAcq, 1e-9);
    const clkOk = o.fClk <= t.fMax;
    const step = (r.tTo - r.tFrom) / (r.nPts - 1);
    el.innerHTML = `
      <div>Pencere (kod ${t.codeMin}…1023)</div><div>${r.tFrom.toFixed(2)} … ${r.tTo.toFixed(2)} ns (${(r.tTo - r.tFrom).toFixed(2)} ns = ${((r.tTo - r.tFrom) * 1e-9 * o.fsig).toFixed(2)} periyot)</div>
      <div>Nokta aralığı</div><div>${(step * 1e3).toFixed(1)} ps (EP195 LSB ${(r.lsb * 1e3).toFixed(2)} ps)</div>
      <div>Eşdeğer örnekleme</div><div>${(1 / step).toFixed(0)} GS/s (en fazla ${(1 / r.lsb).toFixed(0)} GS/s)</div>
      <div>En büyük kod geri adımı</div><div>${(r.back * 1e3).toFixed(0)} ps → ${S.lut ? 'LUT ile düzeltildi' : '<span style="color:var(--warn)">LUT kapalı: görüntüde kayma</span>'}</div>
      <div>Karar (saat periyodu)</div><div>${r.decisions.toLocaleString('tr-TR')}</div>
      <div>Kare süresi (tahmini)</div><div>${r.tAcq < 1 ? (r.tAcq * 1e3).toFixed(1) + ' ms' : r.tAcq.toFixed(2) + ' s'} (${fps.toFixed(fps < 1 ? 2 : 1)} kare/s) — DAC yazımı + oturma baskın</div>
      <div>Ölçülen Vpp</div><div>${r.vpp.toFixed(3)} V${expVpp ? ` (beklenen ${expVpp.toFixed(3)})` : ''}</div>
      <div>RMS hata (gerçeğe göre)</div><div>${(r.rmsErr * 1e3).toFixed(2)} mV</div>
      <div>Etkin bit (ENOB)</div><div>${r.enob.toFixed(2)} bit</div>
      <div>Jitter sınırlı SNR @ fsig</div><div>${jitterSnr(o.fsig, Math.max(o.jitter, 1e-15)).toFixed(1)} dB</div>
      <div>Karşılaştırıcı BW kaybı</div><div>${(20 * Math.log10(Hbw)).toFixed(2)} dB @ ${fmt(o.fsig, 'Hz')}</div>
      <div>Saat sınırı</div><div style="color:${clkOk ? 'var(--ok)' : 'var(--err)'}">${(o.fClk / 1e6).toFixed(1)} MHz ${clkOk ? '≤' : '>'} ${(t.fMax / 1e6).toFixed(1)} MHz (en kötü kurulum)</div>
      <div>1 LSB (SMA girişinde)</div><div>3.000 mV</div>
      <div>Simülasyon süresi</div><div>${r.ms.toFixed(0)} ms</div>`;
  },
  drawTiming() {
    const t = TM(), code = S.code;
    const T = t.T, TH = T * 0.5;
    const d = t.dOf(code, 1), dMin = t.dOf(code, 0), dMax = t.dOf(code, 2);
    const qv = d + t.tLE[1], ev = qv + t.tEPT[1];                    // karşılaştırıcı Q, EPT21 çıkışı (tipik)
    const ck = TH + t.tInv[1];                                        // DFF saati (tipik)
    const setup = ck - (ev + 0.1) - t.tsu;
    const hold = (TH + d + t.tLE[1] + t.tEPT[1]) - (ck + t.th);
    const holdW = (TH + dMin + t.tLE[0] + t.tEPT[0]) - (TH + t.tInv[2] + t.skew + t.th);
    const setupW = (TH + t.tInv[0] - t.skew) - (dMax + t.tLE[2] + t.tEPT[2] + 0.1 + t.tsu);
    document.querySelector('#tdInfo').innerHTML = `Kod ${code}: d = ${d.toFixed(2)} ns (min ${dMin.toFixed(2)} / max ${dMax.toFixed(2)}). LE = EP195 Q: yüksekken <b>TUT</b> (örnek LE↑ anında). DFF saati = ters COMP_CLK → T/2 + δ (${t.tInv[0]}–${t.tInv[2]} ns). ` +
      `Tipik: <b style="color:${setup >= 0 ? 'var(--ok)' : 'var(--err)'}">kurulum ${setup.toFixed(2)} ns</b>, <b style="color:${hold >= 0 ? 'var(--ok)' : 'var(--err)'}">tutma ${hold.toFixed(2)} ns</b> · En kötü köşe: kurulum ${setupW.toFixed(2)} ns, tutma <span style="color:${holdW >= 0 ? 'var(--ok)' : 'var(--err)'}">${holdW.toFixed(2)} ns</span>${code < t.codeMin ? ` (kod < ${t.codeMin}: firmware kullanmaz)` : ''}. Saat ${S.fClkMHz} MHz, T = ${T.toFixed(1)} ns.`;
    const span = Math.min(T * 1.15, Math.max(T, 40)), W = 1100, rowH = 34;
    const X = (ns) => 200 + (ns / span) * (W - 220);
    const rows = [['CLK (Si53361 Q2 → LVELT20)', 'clk'], ['COMP_CLK (Q1)', 'cclk'], ['LE = EP195 Q (gecikmeli)', 'le'], ['Karşılaştırıcı durumu', 'state'], ['QA (LMH7322)', 'cmp'], ['EPT_Q → DFF D', 'd'], ['DFF CLK (LVC1G04)', 'dclk'], ['DFF Q → RB3', 'q']];
    const H = rows.length * rowH + 44;
    let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="font:11px Cascadia Code,Consolas,monospace">`;
    const gstep = span > 80 ? 10 : span > 30 ? 5 : 2;
    for (let ns = 0; ns <= span; ns += gstep) svg += `<line x1="${X(ns)}" y1="20" x2="${X(ns)}" y2="${H - 16}" stroke="#16212c"/><text x="${X(ns)}" y="14" fill="#5d7186" text-anchor="middle">${ns} ns</text>`;
    const step = (pts, hi, lo) => pts.map(([ns, v], j) => `${j ? 'L' : 'M'}${X(ns)},${v ? hi : lo}` + (j < pts.length - 1 ? ` L${X(pts[j + 1][0])},${v ? hi : lo}` : '')).join(' ');
    const pulse = (a, b) => [[0, 0], [a, 0], [a, 1], [b, 1], [b, 0], [span, 0]];
    rows.forEach(([name, k], i) => {
      const y0 = 30 + i * rowH, hi = y0 + 4, lo = y0 + 22;
      svg += `<text x="8" y="${y0 + 16}" fill="#9fb3c8">${name}</text>`;
      const col = { clk: '#b48cff', cclk: '#b48cff', le: '#ff5aa0', cmp: '#ff7a45', d: '#4da3ff', dclk: '#ffd166', q: '#4cd97b' }[k];
      let dd = '';
      if (k === 'clk' || k === 'cclk') dd = step([[0, 1], [TH, 1], [TH, 0], [T, 0], [T, 1], [span, 1]], hi, lo);
      if (k === 'le') dd = step(pulse(d, TH + d), hi, lo);
      if (k === 'state') {
        svg += `<rect x="${X(0)}" y="${hi}" width="${X(d) - X(0)}" height="${lo - hi}" fill="#ff7a4518" stroke="#ff7a45"/><text x="${X(d / 2)}" y="${y0 + 17}" fill="#ff7a45" text-anchor="middle">İZLE</text>`;
        svg += `<rect x="${X(d)}" y="${hi}" width="${X(TH + d) - X(d)}" height="${lo - hi}" fill="#4cd97b18" stroke="#4cd97b"/><text x="${X(d + TH / 2)}" y="${y0 + 17}" fill="#4cd97b" text-anchor="middle">TUT (örnek)</text>`;
        svg += `<rect x="${X(TH + d)}" y="${hi}" width="${X(Math.min(span, T + d)) - X(TH + d)}" height="${lo - hi}" fill="#ff7a4518" stroke="#ff7a45"/><text x="${X((TH + d + Math.min(span, T + d)) / 2)}" y="${y0 + 17}" fill="#ff7a45" text-anchor="middle">İZLE</text>`;
      }
      if (k === 'cmp' || k === 'd') {
        const tv = k === 'cmp' ? qv : ev, tEnd = TH + d + (k === 'cmp' ? t.tLE[1] : t.tLE[1] + t.tEPT[1]);
        svg += `<rect x="${X(0)}" y="${hi}" width="${X(tv) - X(0)}" height="${lo - hi}" fill="url(#hatch)" stroke="${col}55"/><rect x="${X(tv)}" y="${hi}" width="${X(tEnd) - X(tv)}" height="${lo - hi}" fill="${col}22" stroke="${col}"/><text x="${X((tv + tEnd) / 2)}" y="${y0 + 17}" fill="${col}" text-anchor="middle">geçerli</text>`;
        if (tEnd < span) svg += `<rect x="${X(tEnd)}" y="${hi}" width="${X(span) - X(tEnd)}" height="${lo - hi}" fill="url(#hatch)" stroke="${col}55"/>`;
      }
      if (k === 'dclk') dd = step([[0, 1], [t.tInv[1], 1], [t.tInv[1], 0], [ck, 0], [ck, 1], [span, 1]], hi, lo);
      if (k === 'q') svg += `<rect x="${X(0)}" y="${hi}" width="${X(ck + 1.6) - X(0)}" height="${lo - hi}" fill="#4cd97b0d" stroke="#4cd97b44"/><rect x="${X(ck + 1.6)}" y="${hi}" width="${X(span) - X(ck + 1.6)}" height="${lo - hi}" fill="#4cd97b22" stroke="#4cd97b"/><text x="${X(ck + 1.6) + 6}" y="${y0 + 17}" fill="#4cd97b">yeni örnek biti (PIC okur)</text>`;
      if (dd) svg += `<path d="${dd}" fill="none" stroke="${col}" stroke-width="1.5"/>`;
    });
    const yA = 30 + 5 * rowH;
    svg += `<line x1="${X(d)}" y1="20" x2="${X(d)}" y2="${H - 16}" stroke="#ff5aa0" stroke-dasharray="4 3"/><text x="${X(d) + 4}" y="${H - 4}" fill="#ff5aa0">LE↑ = örnekleme anı (t = d)</text>
      <line x1="${X(ck)}" y1="${yA}" x2="${X(ck)}" y2="${H - 16}" stroke="#ffd166" stroke-dasharray="2 3"/>
      <path d="M${X(ev)},${yA + 2} L${X(ck - t.tsu)},${yA + 2}" stroke="#3fd68b" stroke-width="2"/><text x="${(X(ev) + X(ck - t.tsu)) / 2}" y="${yA - 2}" fill="#3fd68b" text-anchor="middle">kurulum ${setup.toFixed(1)} ns</text>
      <defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#5d718655" stroke-width="2"/></pattern></defs></svg>`;
    document.querySelector('#timing').innerHTML = svg;
  },
};
export default view;
