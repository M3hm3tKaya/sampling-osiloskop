// ============================================================================
// Hesaplamalar — tüm mühendislik hesapları etkileşimli
// ============================================================================
import * as K from '../design/calc.js';
import * as A from '../design/analysis.js';
import { solveLine } from '../design/fieldsolver.js';
import { lineChart, legend } from './chart.js';

const f3 = (v, d = 3) => (+v).toFixed(d);
const S = { h: 1.53, er: 4.5, t: 35, gap: 0.2, w: 0.92, mask: true, vin: 9, ta: 25, hs: 12, amp: 6.144, cin: 1.0 };

function num(id, label, val, step, unit) { return `<div class="ctrl"><label for="${id}">${label}</label><span><input type="number" id="${id}" value="${val}" step="${step}" style="width:90px"> ${unit}</span></div>`; }

const view = {
  mount(el, app) {
    this.app = app;
    el.innerHTML = `<div class="doc"><div class="doc-inner">
      <h2>Mühendislik hesapları</h2>
      <div class="sub">Tüm değerler canlı hesaplanır. Formüller: Hammerstad–Jensen (microstrip), Ghione/Qucs (GCPW), 2B sonlu-farklar alan çözücü, IPC-2221, ABCD matrisleri, TI/ST/onsemi datasheet değerleri.</div>
      <div class="toc card" style="display:flex;flex-wrap:wrap;gap:6px 18px">${[['z', '1. Empedans / iz genişliği'], ['ipc', '2. IPC-2221 akım'], ['att', '3. 9.54 dB zayıflatıcı'], ['term', '4. LVPECL sonlandırma'], ['pwr', '5. Güç bütçesi & termal'], ['bb', '6. LM2596 + LC filtre'], ['dac', '7. Eşik üreteci (DAC/op-amp)'], ['tim', '8. Sıralı ETS zamanlaması'], ['jit', '9. Jitter bütçesi'], ['ets', '10. Sıralı ETS hesaplayıcı'], ['rp', '11. Tüm dirençlerin gücü']].map(([a, t]) => `<a href="#calc-${a}" data-anchor="${a}">${t}</a>`).join('')}</div>
      <section id="calc-z"></section><section id="calc-ipc"></section><section id="calc-att"></section><section id="calc-term"></section>
      <section id="calc-pwr"></section><section id="calc-bb"></section><section id="calc-dac"></section><section id="calc-tim"></section>
      <section id="calc-jit"></section><section id="calc-ets"></section><section id="calc-rp"></section>
    </div></div>`;
    el.querySelectorAll('[data-anchor]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); el.querySelector('#calc-' + a.dataset.anchor).scrollIntoView({ behavior: 'smooth' }); }));
    this.el = el;
    this.secZ(); this.secIpc(); this.secAtt(); this.secTerm(); this.secPwr(); this.secBB(); this.secDac(); this.secTim(); this.secJit(); this.secEts(); this.secRp();
  },
  // ------------------------------------------------------------------ 1
  secZ() {
    const s = this.el.querySelector('#calc-z');
    s.innerHTML = `<h3>1. Kontrollü empedans (50 Ω) — GCPW ve microstrip</h3>
      <div class="grid g2"><div class="card">
        ${num('zh', 'Dielektrik kalınlığı h', S.h, 0.01, 'mm')}${num('zer', 'εr (FR-4, 1–2 GHz)', S.er, 0.05, '')}${num('zt', 'Bakır kalınlığı', S.t, 1, 'µm')}
        ${num('zg', 'GCPW boşluğu (iz–döküm)', S.gap, 0.01, 'mm')}${num('zw', 'İz genişliği', S.w, 0.01, 'mm')}
        <div class="ctrl"><label>Lehim maskesi hat üstünde</label><input type="checkbox" id="zmask" ${S.mask ? 'checked' : ''}></div>
        <button class="btn primary" id="zfd">▶ 2B alan çözücü ile doğrula</button>
        <div id="zout" style="margin-top:10px"></div></div>
        <div class="card"><canvas class="chart" id="zchart"></canvas>${legend([['#ff7a45', 'GCPW s = boşluk (kapalı form)'], ['#4da3ff', 'Microstrip'], ['#3ddcff', '50 Ω']])}
        <div class="note">1.6 mm iki katlı kartta 50 Ω microstrip ≈ 2.8 mm genişlik ister — ince adımlı pinlere bağlanamaz. Bu yüzden RF hatları <b>topraklı eş düzlemli dalga kılavuzu (GCPW)</b> olarak çekilir: üstte izin iki yanında döküm + via çiti, altta kesintisiz GND. Kullanıcının istediği "altta simetrik dönüş yolu" alt katmandaki kesintisiz düzlemdir.</div></div></div>`;
    const upd = () => {
      S.h = +s.querySelector('#zh').value; S.er = +s.querySelector('#zer').value; S.t = +s.querySelector('#zt').value; S.gap = +s.querySelector('#zg').value; S.w = +s.querySelector('#zw').value; S.mask = s.querySelector('#zmask').checked;
      const p = { h: S.h, t: S.t / 1000, er: S.er };
      const g = K.gcpw({ ...p, w: S.w, s: S.gap }), m = K.microstrip({ ...p, w: S.w });
      const wg = K.widthForZ0('gcpw', 50, { ...p, s: S.gap }), wm = K.widthForZ0('ms', 50, p);
      const tpd = K.tpdPsPerMm(g.eeff), lam = K.lambdaMm(2e9, g.eeff);
      const loss = K.dielectricLossDbPerMm({ f: 2e9, er: S.er, eeff: g.eeff }) + K.conductorLossDbPerMm({ f: 2e9, w: S.w, z0: g.z0 });
      s.querySelector('#zout').innerHTML = `<div class="calc">GCPW (w=${S.w}, s=${S.gap}): Z0 = <span class="r">${g.z0.toFixed(2)} Ω</span>, εeff = ${g.eeff.toFixed(3)} (kapalı form, maskesiz)
50 Ω için GCPW genişliği: ${wg.toFixed(3)} mm · microstrip: ${wm.toFixed(3)} mm
Microstrip (w=${S.w}): ${m.z0.toFixed(1)} Ω
Yayılım gecikmesi: ${tpd.toFixed(2)} ps/mm · λ(2 GHz) = ${lam.toFixed(1)} mm · λ/10 = ${(lam / 10).toFixed(1)} mm
Kayıp @2 GHz ≈ ${(loss * 20).toFixed(3)} dB / 20 mm (dielektrik tanδ 0.02 + iletken)</div><div id="zfdres"></div>`;
      const ws = Array.from({ length: 60 }, (_, i) => 0.2 + i * 0.06);
      lineChart(s.querySelector('#zchart'), {
        series: [
          { color: '#ff7a45', pts: ws.map((w) => [w, K.gcpw({ ...p, w, s: S.gap }).z0]) },
          { color: '#ffb547', width: 1.2, dash: [4, 3], pts: ws.map((w) => [w, K.gcpw({ ...p, w, s: 0.15 }).z0]) },
          { color: '#4da3ff', pts: ws.map((w) => [w, K.microstrip({ ...p, w }).z0]) },
        ], xlabel: 'İz genişliği (mm)', ylabel: 'Z0 (Ω)', ymin: 20, ymax: 140, marks: [{ y: 50, color: '#3ddcff', label: '50 Ω' }, { x: S.w, color: '#7cf0c5', label: 'seçili' }], yfmt: (v) => v.toFixed(0), xfmt: (v) => v.toFixed(1),
      });
    };
    s.querySelectorAll('input').forEach((i) => (i.oninput = upd));
    s.querySelector('#zfd').onclick = () => {
      const o = s.querySelector('#zfdres'); o.innerHTML = '<p style="color:var(--muted)">Çözülüyor (≈1 s)…</p>';
      setTimeout(() => {
        const base = { W: S.w, S: S.gap, h: S.h, t: S.t / 1000, er: S.er, fine: 0.01 };
        const bare = solveLine(base), mask = solveLine({ ...base, mask: { er: 3.8, tGap: 0.03, tTop: 0.015 } });
        o.innerHTML = `<div class="calc">2B alan çözücü (sonlu farklar, ${bare.nodes.toLocaleString('tr-TR')} düğüm):
  Maskesiz: Z0 = <span class="r">${bare.z0.toFixed(2)} Ω</span>, εeff = ${bare.eeff.toFixed(3)}
  Maskeli (εr 3.8, JLC kalınlıkları): Z0 = <span class="r">${mask.z0.toFixed(2)} Ω</span>, εeff = ${mask.eeff.toFixed(3)}
Not: kapalı form 35 µm kalınlık etkisini eksik tahmin eder; tasarım genişliği (0.92 mm) alan çözücüye göre seçilmiştir.</div>`;
      }, 30);
    };
    upd();
  },
  // ------------------------------------------------------------------ 2
  secIpc() {
    const s = this.el.querySelector('#calc-ipc');
    const pb = A.powerBudget();
    const rows = [
      ['VIN_RAW / +12V', pb.iIn.max * 2, 0.8, 'Giriş + LM2596 açılış darbesi (≈5 A, ≥2 ms — ısıl değil)'], ['SW_P (düşürücü anahtar)', pb.buck.ipk, 0.8, `Tepe ${(pb.buck.ipk * 1e3).toFixed(0)} mA (CCM)`],
      ['+5V0 / +5V0F', pb.buck.io.max, 0.8, 'LM1085 + AZ1117 girişi'], ['+3V3 (RF/ECL)', pb.rail['+3V3'].max, 0.5, 'EP195 + 3 Thevenin çifti + Si53361…'],
      ['+3V3D', pb.rail['+3V3D'].max, 0.5, 'PIC, osilatör, OLED, LVC lojik'], ['+5V', pb.rail['+5V'].max, 0.5, 'OPA141 V+, LMH7322 VCCI'], ['−8V / −5V', pb.iN8.max, 0.5, 'LMH7322 VEE, OPA141 V−'],
      ['SW_N (ters çevirici)', pb.inv.ipk, 0.8, `Tepe ${(pb.inv.ipk * 1e3).toFixed(0)} mA (${pb.inv.mode})`], ['Sinyal', 0.02, 0.25, 'Dijital/analog'],
    ];
    s.innerHTML = `<h3>2. İz genişliği — akım kapasitesi (IPC-2221, dış katman)</h3>
      <div class="grid g2"><div class="card"><div class="mathline">I = k · ΔT^0.44 · A^0.725    (k = 0.048 dış katman, A: mil², 35 µm = 1.378 mil)</div>
      <table class="data"><tr><th>Net</th><th>I max</th><th>Gerekli (ΔT 10 °C)</th><th>Kullanılan</th><th>Kapasite</th><th>Durum</th></tr>
      ${rows.map(([n, I, w, d]) => { const req = K.ipcWidth({ I }), cap = K.ipcCurrent({ w }); return `<tr><td>${n}<br><small style="color:var(--muted)">${d}</small></td><td class="m">${(I * 1000).toFixed(0)} mA</td><td class="m">${req.toFixed(3)} mm</td><td class="m">${w} mm</td><td class="m">${cap.toFixed(2)} A</td><td><span class="badge ${cap > I * 2 ? 'ok' : cap > I ? 'warn' : 'err'}">${(cap / I).toFixed(1)}×</span></td></tr>`; }).join('')}</table>
      <div class="note">Kural: sinyal izleri 0.25 mm (zorunlu yerlerde ≥ 0.15 mm), güç izleri akımın en az 2 katını taşıyacak genişlikte; ince adımlı pinlerde ≤ 1.5 mm boyun. Via (0.3 mm delik, 20 µm kaplama) ≈ ${K.viaInfo({ drill: 0.3 }).Imax.toFixed(2)} A, ${(K.viaInfo({ drill: 0.3 }).R * 1000).toFixed(2)} mΩ, ${K.viaInfo({ drill: 0.3 }).L_nH.toFixed(2)} nH.</div></div>
      <div class="card"><canvas class="chart" id="ipcchart"></canvas>${legend([['#ffb547', 'ΔT = 10 °C'], ['#ff7a45', 'ΔT = 20 °C'], ['#4da3ff', 'ΔT = 5 °C']])}</div></div>`;
    const ws = Array.from({ length: 80 }, (_, i) => 0.1 + i * 0.025);
    lineChart(s.querySelector('#ipcchart'), { series: [{ color: '#4da3ff', pts: ws.map((w) => [w, K.ipcCurrent({ w, dT: 5 })]) }, { color: '#ffb547', pts: ws.map((w) => [w, K.ipcCurrent({ w, dT: 10 })]) }, { color: '#ff7a45', pts: ws.map((w) => [w, K.ipcCurrent({ w, dT: 20 })]) }], xlabel: 'İz genişliği (mm), 1 oz', ylabel: 'Akım (A)', ymin: 0, xfmt: (v) => v.toFixed(1), yfmt: (v) => v.toFixed(1) });
  },
  // ------------------------------------------------------------------ 3
  secAtt() {
    const s = this.el.querySelector('#calc-att');
    s.innerHTML = `<h3>3. Giriş zayıflatıcısı: 9.54 dB π (÷3) + 50 Ω hat sonlandırma</h3>
      <div class="grid g2"><div class="card"><div class="mathline">K = 10^(9.542/20) = 3.000
Rşönt = Z0·(K+1)/(K−1) = 100.0 Ω  → R70 ∥ R71 = 2 × 200 Ω 1/4 W
Rseri = Z0·(K²−1)/(2K) = 66.67 Ω → R74 + R78 = 2 × 33 Ω 1/3 W (0805)
Çıkış: R72 100 Ω + sonlandırma R75 ∥ R76 = 2 × 100 Ω = 50 Ω (U18 pin 8 dibinde)</div>
      ${num('acin', 'Karşılaştırıcı giriş kapasitesi (varsayım)', S.cin, 0.1, 'pF')}${num('aamp', 'Giriş genliği (tepe)', S.amp, 0.1, 'V')}
      <div class="ctrl"><label>DC / kare dalga (en kötü)</label><input type="checkbox" id="adc"></div>
      <div id="attout"></div></div>
      <div class="card"><canvas class="chart" id="attchart"></canvas>${legend([['#ffd166', 'Kazanç (dB) — parazitikli'], ['#5d7186', 'İdeal'], ['#ff5aa0', 'S11 (dB) — sağ eksen ölçeği ×0.05']])}</div></div>`;
    const ch = (f, cin, par = true) => K.inputChainResponse({ f, Rsh1: 100, Rser: 66, Rsh2: 100, Rterm: 50, Cin: cin, parasitics: par });
    const upd = () => {
      S.cin = +s.querySelector('#acin').value; S.amp = +s.querySelector('#aamp').value;
      const dc = s.querySelector('#adc').checked;
      const fs = Array.from({ length: 120 }, (_, i) => 10 ** (6 + i * 3.6 / 119));
      const r = fs.map((f) => ch(f, S.cin * 1e-12)), ri = fs.map((f) => ch(f, 0, false));
      lineChart(s.querySelector('#attchart'), { xlog: true, series: [{ color: '#5d7186', pts: fs.map((f, i) => [f, ri[i].gainDb]) }, { color: '#ffd166', pts: fs.map((f, i) => [f, r[i].gainDb]) }, { color: '#ff5aa0', pts: fs.map((f, i) => [f, -9.5 + r[i].s11dB * 0.05]) }], xlabel: 'Frekans', ylabel: 'Kazanç (dB)', ymin: -11, ymax: -9, xfmt: (v) => K.fmt(v, 'Hz', 1), yfmt: (v) => v.toFixed(1), marks: [{ x: 2e9, color: '#3ddcff', label: '2 GHz' }] });
      const r2 = ch(2e9, S.cin * 1e-12);
      const ap = A.attenuatorPower(S.amp, dc);
      const keys = ['R70', 'R71', 'R74', 'R78', 'R72', 'R75', 'R76'];
      const worst = keys.map((k) => [k, ap[k] / ap.ratings[k]]).sort((x, y) => y[1] - x[1])[0];
      s.querySelector('#attout').innerHTML = `<div class="calc">DC kazanç: ${ri[0].gainDb.toFixed(3)} dB (÷${(10 ** (-ri[0].gainDb / 20)).toFixed(4)}), Zin = 49.75 Ω
2 GHz: kazanç ${r2.gainDb.toFixed(2)} dB, S11 ${r2.s11dB.toFixed(1)} dB (Cin = ${S.cin} pF, 0603/0805 parazitikleri)
Giriş gücü (${dc ? 'DC' : 'sinüs'}): ${(ap.pin * 1000).toFixed(0)} mW (${ap.pinDbm.toFixed(1)} dBm)
${keys.map((k) => `${k} ${(ap[k] * 1000).toFixed(0)}/${(ap.ratings[k] * 1000).toFixed(0)} mW`).join(' · ')}
Karşılaştırıcıdaki genlik: ±${(S.amp / 3).toFixed(3)} V (tam ölçek ±2.048 V)</div>
<div class="note ${worst[1] > 0.8 ? 'err' : worst[1] > 0.5 ? 'warn' : 'ok'}">En yüklü: ${worst[0]} %${(worst[1] * 100).toFixed(0)} anma.${worst[1] > 0.8 ? ' Bu genlik sürekli uygulanmamalı.' : ''}</div>`;
    };
    s.querySelectorAll('input').forEach((i) => (i.oninput = upd)); upd();
  },
  // ------------------------------------------------------------------ 4
  secTerm() {
    const s = this.el.querySelector('#calc-term');
    const v3 = A.DEFAULTS.v3v3, th = K.thevenin(130, 82, v3);
    const lines = [['EP195 Q/Q̅ → LMH7322 LE (LVPECL)', A.LEVELS.EP195_OUT, 'R30–R33'], ['LVELT20 → EP195 IN (LVPECL)', A.LEVELS.ELT20_OUT, 'R8–R11'], ['LMH7322 QA → EPT21 (RSPECL)', A.LEVELS.LMH_OUT, 'R40–R43']];
    s.innerHTML = `<h3>4. LVPECL / RSPECL hat sonlandırma (alıcıda, 130/82 Ω Thevenin) — sorunuzun yanıtı</h3>
      <div class="grid g2"><div class="card"><div class="mathline">Rth = 130 ∥ 82 = ${th.Rth.toFixed(2)} Ω     Vth = ${v3}·82/212 = ${th.Vth.toFixed(3)} V  (hedef: 50 Ω @ VCC−2 V = ${(v3 - 2).toFixed(2)} V)
Hattın VCC'den çektiği akım = V_hat / 82 Ω (130 Ω akımı + sürücünün emetör akımı)</div>
      <table class="data"><tr><th>Hat</th><th>Dirençler</th><th>VOH/VOL</th><th>82 Ω gücü (H)</th><th>Çift başına VCC akımı</th></tr>
      ${lines.map(([n, lv, rr]) => { const sft = v3 - 3.3, vh = lv.voh[1] + sft, vl = lv.vol[1] + sft; return `<tr><td>${n}</td><td class="m">${rr}</td><td class="m">${vh.toFixed(2)} / ${vl.toFixed(2)} V</td><td class="m">${(vh * vh / 82 * 1e3).toFixed(0)} mW</td><td class="m">${((vh + vl) / 82 * 1e3).toFixed(1)} mA</td></tr>`; }).join('')}</table></div>
      <div class="card"><div class="note ok"><b>130/82 Ω doğru mu?</b> Evet. EP195, LVELT20 ve LMH7322 çıkışları açık emetörlüdür: bir yük direnci olmadan LOW seviyesi oluşmaz. 130/82 Ω, 3.3 V'ta 50 Ω'u VCC−2 V'a bağlamanın Thevenin eşdeğeridir (EP195 datasheet Fig. 9-1 aynısı, LMH7322 test yükü). Seviye uyuşmazlığı yok: LE girişi PECL'e izinli (VCCO−VEE ≥ 3.3 V), EPT21 girişi 1.2–3.3 V ortak mod kabul eder.</div>
      <div class="note">Alıcıda: dirençler hattın SONUNA, alıcı pinine ≤ 3–4 mm konur (kalan saplama ≪ λ/10). 82 Ω alt dirençler 70 mW (VOH maks) taşıdığı için 0805 1/8 W.</div></div></div>`;
  },
  // ------------------------------------------------------------------ 5
  secPwr() {
    const s = this.el.querySelector('#calc-pwr');
    s.innerHTML = `<h3>5. Güç bütçesi ve regülatör termal analizi</h3>
      <div class="grid g2"><div class="card">${num('pvin', 'Giriş gerilimi', 12, 0.5, 'V')}${num('pta', 'Ortam sıcaklığı', S.ta, 5, '°C')}${num('pfc', 'Örnekleme saati', 8, 1, 'MHz')}<div id="pwrreg"></div>
      <div class="note warn"><b>Şemanızdaki yapı:</b> LM1085 12 → 5.73 V (≈ 0.50 A) → P ≈ 3.1 W, TO-263 40.6 °C/W → TJ ≈ 152 °C; RF AZ1117 5.73 → 3.3 V (0.44 A) → 1.07 W → TJ ≈ 132 °C. İkisi de 125 °C sınırının üstünde → LM2596 düşürücü (U29) eklendi, LM1085 doğrudan +3V3 üretir.</div></div>
      <div class="card" id="pwrrails"></div></div>`;
    const upd = () => {
      S.ta = +s.querySelector('#pta').value;
      const pb = A.powerBudget({ ...A.DEFAULTS, vin: +s.querySelector('#pvin').value, ta: S.ta, fClk: +s.querySelector('#pfc').value * 1e6 });
      s.querySelector('#pwrreg').innerHTML = `<table class="data"><tr><th>Regülatör</th><th>Vin</th><th>Iout max</th><th>Kayıp</th><th>Tj</th></tr>${Object.entries(pb.reg).map(([k, r]) => `<tr><td>${k} ${r.name}</td><td class="m">${r.vin.toFixed(2)} V</td><td class="m">${(r.iout.max * 1000).toFixed(0)} mA</td><td class="m">${r.P.toFixed(2)} W</td><td class="m"><span class="badge ${r.tj > 110 ? 'err' : r.tj > 95 ? 'warn' : 'ok'}">${r.tj.toFixed(0)} °C</span></td></tr>`).join('')}
        <tr><td>U29 LM2596 düşürücü</td><td class="m">${pb.buck.vo.toFixed(2)} V çıkış</td><td class="m">${(pb.buck.io.max * 1000).toFixed(0)} mA</td><td class="m">${pb.buck.ploss.toFixed(2)} W (η %${(pb.buck.eta * 100).toFixed(0)})</td><td class="m"><span class="badge ok">${pb.buck.tj.toFixed(0)} °C</span></td></tr></table>
        <div class="calc">12 V giriş: typ ${(pb.iIn.typ * 1000).toFixed(0)} / max ${(pb.iIn.max * 1000).toFixed(0)} mA → ${pb.pIn.toFixed(2)} W · PTC Ihold 1.5 A</div>`;
      s.querySelector('#pwrrails').innerHTML = Object.entries(pb.loads).map(([rail, arr]) => `<h4>${rail} — typ ${(pb.rail[rail].typ * 1000).toFixed(1)} mA / max ${(pb.rail[rail].max * 1000).toFixed(1)} mA</h4><table class="data">${arr.map((l) => `<tr><td class="m" style="width:64px">${l.ref}</td><td>${l.what}<br><small style="color:var(--muted)">${l.src}</small></td><td class="m">${(l.typ * 1000).toFixed(1)}</td><td class="m">${(l.max * 1000).toFixed(1)} mA</td></tr>`).join('')}</table>`).join('');
    };
    s.querySelectorAll('input').forEach((i) => (i.oninput = upd)); upd();
  },
  // ------------------------------------------------------------------ 6
  secBB() {
    const s = this.el.querySelector('#calc-bb');
    s.innerHTML = `<h3>6. LM2596 düşürücü (+5.08 V) ve ters çevirici (−8.12 V) + LC son filtreler</h3>
      <div class="grid g2"><div class="card" id="bbout"></div><div class="card"><canvas class="chart" id="lcchart"></canvas>${legend([['#7cf0c5', '−8 V LC: 22 µH + 100 µF ∥ 4.7 µF (C81)'], ['#ff5aa0', '−8 V LC, C81 olmadan'], ['#ffd166', '+5V0 LC: 22 µH + 100 µF ∥ 4.7 µF']])}</div></div>`;
    const pb = A.powerBudget();
    const b = pb.buck, v = pb.inv;
    s.querySelector('#bbout').innerHTML = `<div class="mathline">Düşürücü: VOUT = 1.23·(1 + (R86+R87)/R85) = 1.23·(1 + 14.7k/4.7k) = ${K.lm2596Adj({ r1: 4700, r2: 14700 }).toFixed(3)} V
D = (Vo+Vd)/(Vin−Vsat+Vd)   ΔIL = (Vin−Vsat−Vo)·D/(f·L)
Ters çevirici: |VOUT| = 1.23·(1 + R25/R24) = 1.23·(1 + 5.6/1) = ${K.lm2596Adj({ r1: 1000, r2: 5600 }).toFixed(3)} V</div>
      <div class="calc">U29: D = ${b.D.toFixed(3)} · ΔIL = ${(b.dI * 1e3).toFixed(0)} mA (L4 100 µH) · ${b.mode} · Ipk = ${(b.ipk * 1e3).toFixed(0)} mA · η ≈ %${(b.eta * 100).toFixed(0)} · Tj ≈ ${b.tj.toFixed(0)} °C
U14: yük ${(pb.iN8.max * 1e3).toFixed(0)} mA · ${v.mode} · Ipk = ${(v.ipk * 1e3).toFixed(0)} mA · dalgalanma ≈ ${(v.ripple * 1e3).toFixed(0)} mVpp · VIN+|VOUT| = ${v.vStress.toFixed(1)} V ≤ 40 V
LC (−8 V): f0 = ${(pb.lcN.f0 / 1e3).toFixed(2)} kHz, Q = ${pb.lcN.Q.toFixed(2)}, 150 kHz: ${pb.lcN.attDb.toFixed(1)} dB (C81'siz ${pb.lcN0.attDb.toFixed(1)} dB)
LC (+5V0): 150 kHz: ${pb.lcP.attDb.toFixed(1)} dB</div>
      <div class="note warn">Ters çeviren modda U14'ün GND pini ve TO-263 tabı −8.12 V'tadır: tab bakırı GND dökümüne bağlanmaz; CIN (C89 ∥ C24) VIN ile −VOUT arasına; ON/OFF −VOUT'a. C24/C89 normalde 20.1 V, TVS kenetlemesinde 32.5 V görür → ≥ 35 V.</div>`;
    const fs = Array.from({ length: 160 }, (_, i) => 10 ** (2 + i * 4 / 159));
    const rl = 8.12 / pb.iN8.typ, rp = 5.07 / pb.iBuck.typ;
    lineChart(s.querySelector('#lcchart'), { xlog: true, series: [
      { color: '#ff5aa0', pts: fs.map((f) => [f, K.lcFilter({ L: 22e-6, C: 100e-6, esr: 1.86, rL: 0.31, rload: rl, f }).attDb]) },
      { color: '#7cf0c5', pts: fs.map((f) => [f, K.lcFilter({ L: 22e-6, C: 100e-6, esr: 1.86, rL: 0.31, rload: rl, f, cHf: 2.8e-6, esrHf: 0.01 }).attDb]) },
      { color: '#ffd166', pts: fs.map((f) => [f, K.lcFilter({ L: 22e-6, C: 100e-6, esr: 1.86, rL: 0.1, rload: rp, f, cHf: 3.3e-6, esrHf: 0.01 }).attDb]) },
    ], xlabel: 'Frekans', ylabel: '|H| (dB)', ymin: -70, ymax: 15, xfmt: (v) => K.fmt(v, 'Hz', 1), yfmt: (v) => v.toFixed(0), marks: [{ x: 150e3, label: '150 kHz' }] });
  },
  // ------------------------------------------------------------------ 7
  secDac() {
    const s = this.el.querySelector('#calc-dac');
    const lp = A.thresholdLoop();
    s.innerHTML = `<h3>7. Eşik üreteci: MCP1501 → MCP4921 → OPA141 (eviren toplayıcı) → LMH7322 INA−</h3>
      <div class="grid g2"><div class="card"><div class="mathline">VDAC = 2.048·D/4096 (GA = 1)       V+ = 2.048·R29/(R28+R81+R29) = 0.6827 V
VTH = V+·(1 + Rf/Rin) − VDAC·Rf/Rin = 2.048 − 2·VDAC     (Rf = R27+R80 = 20 kΩ, Rin = R26 = 10 kΩ, %1)</div>
      <div class="ctrl"><label>DAC kodu</label><output id="dco">2048</output><input type="range" id="dcode" min="0" max="4095" value="2048"></div><div id="dacout"></div>
      <div class="note">Hata bütçesi (kalibrasyonsuz): MCP1501 ±0.08 %, MCP4921 ofset/kazanç ≤ %1 FS, R %1 → kazanç ±%2 / ofset ±14 mV, OPA141 VOS ±3.5 mV × 3, LMH7322 VOS ±8 mV → onlarca mV. Firmware kalibrasyonu (50 Ω sonlandırılmış giriş = 0 V) ile mV mertebesine iner.</div></div>
      <div class="card"><canvas class="chart" id="loopchart"></canvas>${legend([['#ffd166', '|T(f)| döngü kazancı (dB)'], ['#b48cff', 'Faz + 180° (derece ÷ 2)']])}
      <div class="calc">Çift geri besleme: DC (R27+R80) VTH düğümünden, AC (C31 100 pF) op-amp çıkışından
Kesim ${(lp.fc / 1e6).toFixed(2)} MHz · faz marjı <span class="r">${lp.pm.toFixed(1)}°</span> · kapalı döngü −3 dB ≈ 110 kHz (tepe yok) · 12-bit yerleşme ≈ 13 µs</div></div></div>`;
    const upd = () => {
      const c = +s.querySelector('#dcode').value; s.querySelector('#dco').textContent = c;
      const vdac = 2.048 * c / 4096, vth = 2.048 - 2 * vdac;
      s.querySelector('#dacout').innerHTML = `<div class="calc">Kod ${c} (0x${c.toString(16).toUpperCase().padStart(3, '0')}) → SPI kelimesi 0x${(0x3000 | c).toString(16).toUpperCase()} (bit15 = 0, BUF = 0, GA = 1, SHDN̅ = 1)
VDAC = ${vdac.toFixed(4)} V → VTH = <span class="r">${vth.toFixed(4)} V</span> → SMA girişinde eşdeğer ${(vth * 3).toFixed(3)} V</div>`;
    };
    s.querySelector('#dcode').oninput = upd; upd();
    lineChart(s.querySelector('#loopchart'), { xlog: true, series: [{ color: '#ffd166', pts: lp.pts.map((p) => [p.f, p.magDb]) }, { color: '#b48cff', pts: lp.pts.map((p) => [p.f, (p.ph + 180) / 2]) }], xlabel: 'Frekans', ylabel: 'dB / derece÷2', ymin: -40, ymax: 100, xfmt: (v) => K.fmt(v, 'Hz', 1), yfmt: (v) => v.toFixed(0), marks: [{ y: 0, color: '#5d7186' }, { x: lp.fc, color: '#3ddcff', label: 'kesim' }] });
  },
  // ------------------------------------------------------------------ 8
  secTim() {
    const s = this.el.querySelector('#calc-tim');
    s.innerHTML = `<h3>8. Sıralı ETS zamanlaması (gecikme hattı → latch → DFF)</h3>
      <div class="grid g2"><div class="card">${num('tfc', 'Saat / tetik frekansı', 8, 0.5, 'MHz')}${num('tdu', 'Görev oranı', 50, 5, '%')}<div id="timout"></div></div>
      <div class="card"><canvas class="chart" id="dlychart"></canvas>${legend([['#ffd166', 'EP195 gecikmesi (tipik bit ağırlıkları, 25 °C)'], ['#ff5aa0', 'adım (ps, ×0.01 ölçek)']])}
      <div class="note">Gecikme kodu tipik bit ağırlıklarıyla monoton değildir (ör. 511→512'de −86 ps). Kart başına kod→zaman tablosu (LUT): bilinen frekanslı bir sinyalin kenarları taranarak çıkarılır.</div></div></div>`;
    const upd = () => {
      const fClk = +s.querySelector('#tfc').value * 1e6, duty = +s.querySelector('#tdu').value / 100;
      const t = A.captureTiming({ ...A.DEFAULTS, fClk, duty });
      s.querySelector('#timout').innerHTML = `<table class="data"><tr><th>Eleman</th><th>min</th><th>typ</th><th>max (ns)</th></tr>
        <tr><td>MC100LVELT20 tPD</td><td class="m">${t.tELT[0]}</td><td class="m">${t.tELT[1]}</td><td class="m">${t.tELT[2]}</td></tr>
        <tr><td>SY100EP195V kod 0 → 1023</td><td class="m">${A.EP195.t0[0]} → ${A.EP195.t1023[0]}</td><td class="m">${A.EP195.t0[1]} → ${A.EP195.t1023[1]}</td><td class="m">${A.EP195.t0[2]} → ${A.EP195.t1023[2]}</td></tr>
        <tr><td>LMH7322 latch → Q</td><td class="m">${t.tLE[0]}</td><td class="m">${t.tLE[1]}</td><td class="m">${t.tLE[2]}</td></tr>
        <tr><td>MC100EPT21 tPD</td><td class="m">${t.tEPT[0]}</td><td class="m">${t.tEPT[1]}</td><td class="m">${t.tEPT[2]}</td></tr>
        <tr><td>SN74LVC1G04 tpd (δ)</td><td class="m">${t.tInv[0]}</td><td class="m">${t.tInv[1]}</td><td class="m">${t.tInv[2]}</td></tr>
        <tr><td>LVC1G79 tsu / th</td><td class="m" colspan="3">${t.tsu} / ${t.th} ns · Si53361 çıkış kayması ≤ ${t.skew} ns</td></tr></table>
        <div class="calc">T = ${t.T.toFixed(1)} ns, T_H = ${(duty * t.T).toFixed(1)} ns · gereken T_H ≥ ${t.needTH.toFixed(2)} ns → kurulum marjı <span class="r">${(duty * t.T - t.needTH).toFixed(1)} ns</span>
Üst sınır: ${(t.fMax / 1e6).toFixed(1)} MHz (en kötü, %40 görev) · ${(t.fMaxTyp / 1e6).toFixed(0)} MHz (tipik)
Tutma: kod ≥ ${t.codeMin} (en kötü köşe) · tipikte kod 0'da +${t.holdTyp0.toFixed(2)} ns
Görünür pencere: ${t.window.from.toFixed(2)} → ${t.window.to.toFixed(2)} ns (${(t.window.to - t.window.from).toFixed(2)} ns)</div>`;
    };
    s.querySelectorAll('input').forEach((i) => (i.oninput = upd)); upd();
    const codes = Array.from({ length: 1024 }, (_, i) => i);
    lineChart(s.querySelector('#dlychart'), { series: [{ color: '#ffd166', pts: codes.map((c) => [c, A.delayOf(c)]) }, { color: '#ff5aa0', width: 1, pts: codes.slice(1).map((c) => [c, 2 + (A.delayOf(c) - A.delayOf(c - 1)) * 1000 * 0.01]) }], xlabel: 'Gecikme kodu D[9:0]', ylabel: 'Gecikme (ns)', ymin: 0, ymax: 12, xfmt: (v) => v.toFixed(0), yfmt: (v) => v.toFixed(0) });
  },
  // ------------------------------------------------------------------ 9
  secJit() {
    const s = this.el.querySelector('#calc-jit');
    const j = { ep195: 0.2, si: 0.15, elt: 1.0, lmh: 0.57 };
    const tot = K.rss(...Object.values(j)), totMax = K.rss(1.0, 0.18, 2.0, 0.57);
    s.innerHTML = `<h3>9. Zaman tabanı jitter bütçesi ve bant genişliği</h3>
      <div class="grid g2"><div class="card"><table class="data"><tr><th>Katkı (rms)</th><th>typ</th><th>max</th></tr>
      <tr><td>SY100EP195V (IN→Q eklenen, DS s.8)</td><td class="m">0.2 ps</td><td class="m">&lt; 1 ps</td></tr>
      <tr><td>Si53361 eklenen jitter (12 kHz–20 MHz, DS s.15)</td><td class="m">0.13 ps</td><td class="m">0.18 ps</td></tr>
      <tr><td>MC100LVELT20 rastgele jitter (DS s.3)</td><td class="m">&lt; 1 ps</td><td class="m">&lt; 2 ps</td></tr>
      <tr><td>LMH7322 (DS s.5)</td><td class="m">0.57 ps</td><td class="m">—</td></tr>
      <tr><td><b>Toplam (RSS)</b></td><td class="m"><b>${tot.toFixed(2)} ps</b></td><td class="m"><b>${totMax.toFixed(2)} ps</b></td></tr></table>
      <div class="note">Tetik/saat kaynağının kendi jitter'ı (ör. CB3LV periyot jitter'ı ≤ 5 ps rms) DUT CLK OUT ile sürüldüğünde her iki yola eşit girdiğinden ortak mod olarak düşer; harici tetikte DUT ile tetik arasındaki göreli jitter eklenir.</div></div>
      <div class="card"><canvas class="chart" id="jitchart"></canvas>${legend([['#3fd68b', `typ (${tot.toFixed(2)} ps)`], ['#ff7a45', `max (${totMax.toFixed(2)} ps)`], ['#4da3ff', 'Karşılaştırıcı bant kaybı (tr 160 ps, Gauss)']])}</div></div>`;
    const fs = Array.from({ length: 100 }, (_, i) => 10 ** (7 + i * 2.5 / 99));
    const fbw = 0.35 / 160e-12;
    lineChart(s.querySelector('#jitchart'), { xlog: true, series: [{ color: '#3fd68b', pts: fs.map((f) => [f, K.jitterSnr(f, tot * 1e-12)]) }, { color: '#ff7a45', pts: fs.map((f) => [f, K.jitterSnr(f, totMax * 1e-12)]) }, { color: '#4da3ff', pts: fs.map((f) => [f, 60 + 20 * Math.log10(Math.exp(-Math.log(2) / 2 * (f / fbw) ** 2))]) }], xlabel: 'Sinyal frekansı', ylabel: 'SNR (dB)', ymin: 0, ymax: 80, xfmt: (v) => K.fmt(v, 'Hz', 1), yfmt: (v) => v.toFixed(0), marks: [{ x: 2e9, color: '#3ddcff', label: '2 GHz' }] });
  },
  // ------------------------------------------------------------------ 10
  secEts() {
    const s = this.el.querySelector('#calc-ets');
    s.innerHTML = `<h3>10. Sıralı ETS hesaplayıcı (gecikme kodu taraması)</h3>
      <div class="grid g2"><div class="card">${num('ef', 'Sinyal frekansı', 1000, 1, 'MHz')}${num('ec', 'Örnekleme saati', 8, 0.5, 'MHz')}${num('ep', 'Ekran noktası', 512, 1, '')}${num('eo', 'Nokta başına tekrar (ortalama)', 4, 1, '')}<div id="etsout"></div></div>
      <div class="card"><div class="mathline">t_k = d(kod_k) − d(kod_min)          Δt ≈ 8.5 ps (LSB) → ${(1 / 8.49e-3).toFixed(0)} GS/s eşdeğer
gösterilebilen pencere ≈ ${(A.captureTiming().window.to - A.captureTiming().window.from).toFixed(2)} ns  →  periyot ≤ pencere olan sinyallerin tam periyodu
nokta süresi = 12 SAR adımı × tekrar / f_saat (+ DAC yerleşme 13 µs)</div>
      <div class="note">Sinyal tetik/saat ile senkron olmalıdır (DUT'u CLK OUT ile sürün veya DUT saatini TRIGGER IN'e verin). Pencere dışındaki kısımlar için tetik fazı kaydırılabilir (ör. EP195 kaskad).</div></div></div>`;
    const upd = () => {
      const fsig = +s.querySelector('#ef').value * 1e6, fc = +s.querySelector('#ec').value * 1e6, n = +s.querySelector('#ep').value, rep = +s.querySelector('#eo').value;
      const t = A.captureTiming({ ...A.DEFAULTS, fClk: fc });
      const win = (t.window.to - t.window.from) * 1e-9, Tsig = 1 / fsig;
      const step = Math.max(8.49e-12, win / n);
      const tPt = 12 * rep / fc + 13e-6;
      s.querySelector('#etsout').innerHTML = `<div class="calc">Pencere ${(win * 1e9).toFixed(2)} ns = ${(win / Tsig).toFixed(2)} periyot · nokta aralığı ${(step * 1e12).toFixed(1)} ps (${(Tsig / step).toFixed(0)} nokta/periyot)
Nokta başına ≈ ${(tPt * 1e6).toFixed(1)} µs → kare süresi ≈ ${(n * tPt * 1e3).toFixed(1)} ms (${(1 / (n * tPt)).toFixed(1)} kare/s)
${fc > t.fMax ? `<span style="color:var(--err)">Saat ${(fc / 1e6).toFixed(1)} MHz > en kötü sınır ${(t.fMax / 1e6).toFixed(1)} MHz</span>` : 'Saat sınır içinde.'}</div>`;
    };
    s.querySelectorAll('input').forEach((i) => (i.oninput = upd)); upd();
  },
  // ------------------------------------------------------------------ 11
  secRp() {
    const s = this.el.querySelector('#calc-rp');
    const rows = A.resistorPower(this.app.design.COMPONENTS).sort((a, b) => (b.pct ?? 9) - (a.pct ?? 9));
    const badge = (p) => `<span class="badge ${p == null ? 'err' : p > 1 ? 'err' : p > 0.7 ? 'warn' : 'ok'}">${p == null ? '—' : '%' + (p * 100).toFixed(p < 0.1 ? 1 : 0)}</span>`;
    s.innerHTML = `<h3>11. Tüm dirençlerin güç kaybı (${rows.length} direnç + pot)</h3>
      <div class="note">Her direnç için <b>en kötü statik durum</b> hesaplanır (ör. saat durup ECL hattı HIGH'da kalırsa, çıkış kısa devre, iki çıkışın çatışması, ray toleransı üst sınırı: +3V3 3.40 V, +5V 5.2 V). Anma: 0603 = 0.1 W, 0805 = 0.125 W, "1/4 W" / "1/3 W" yazanlar güç serisi. Ölçüt: ≤ %70 (kalın film dirençler 70 °C ortama kadar tam anma gücü taşır). Zayıflatıcı için ±6.144 V tam ölçek sinüs; DC/kare dalga en kötü durumu ayrı sütunda.</div>
      <div class="card" style="padding:0;overflow-x:auto"><table class="data"><tr><th>Ref</th><th>Değer</th><th>Paket</th><th>P (en kötü)</th><th>Anma</th><th>Yük</th><th>DC tam ölçek</th><th>Varsayım</th></tr>
      ${rows.map((r) => `<tr><td class="m"><a class="ref" data-ref="${r.ref}" href="#">${r.ref}</a></td><td>${r.value}</td><td class="m">${r.fp}</td><td class="m">${r.P == null ? '—' : (r.P * 1e3).toFixed(r.P < 0.01 ? 2 : 1) + ' mW'}</td><td class="m">${r.rating ? (r.rating * 1e3).toFixed(0) + ' mW' : '—'}</td><td>${badge(r.pct)}</td><td>${r.pctDc != null ? (r.pDc * 1e3).toFixed(0) + ' mW ' + badge(r.pctDc) : ''}</td><td style="font-size:12px;color:var(--muted)">${r.how}</td></tr>`).join('')}</table></div>`;
    s.querySelectorAll('a.ref').forEach((a) => (a.onclick = (e) => { e.preventDefault(); this.app.goto('schematic', { type: 'comp', id: a.dataset.ref }); }));
  },
};
export default view;
