// ============================================================================
// Rapor — kullanıcı şemasına göre düzeltmeler, gerekçeler, hesaplar (canlı sayılarla)
// Değişiklik tabloları design.js'deki was/chg alanlarından ve REMOVED listesinden üretilir.
// ============================================================================
import * as A from '../design/analysis.js';
import * as K from '../design/calc.js';
import { REMOVED } from '../design/design.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const view = {
  mount(el, app) {
    const pb = A.powerBudget(), tm = A.captureTiming(), lp = A.thresholdLoop(), dl = A.delayLineStats(), co = A.clockOut();
    const ch = app.checks?.summary || {};
    const C = app.design.COMPONENTS;
    const changed = C.filter((c) => (c.chg || c.was) && !/^YENİ/.test(c.chg || ''));
    const added = C.filter((c) => /^YENİ/.test(c.chg || ''));
    const sec = (id, t) => `<h3 id="r-${id}">${t}</h3>`;
    const tbl = (head, rows) => `<div class="card" style="padding:0;overflow-x:auto"><table class="data"><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((x, i) => `<td${i === 0 ? ' class="m"' : ''}>${x}</td>`).join('')}</tr>`).join('')}</table></div>`;
    const ref = (r) => `<a class="ref" data-ref="${r}">${r}</a>`;
    const sinP = A.attenuatorPower(6.144), dcP = A.attenuatorPower(6.144, true);
    el.innerHTML = `<div class="doc"><div class="doc-inner" style="max-width:1100px">
<h2>Rapor — şemanızın düzeltilmesi (ETS-2G rev2)</h2>
<div class="sub">Kaynaklar: SCH_Schematic1_2026-12-04.pdf (netlist PDF geometrisinden birebir çıkarıldı), OPA141AIDR.txt, Malzeme_Listesi-v2.xlsx, sampling_datasheets (her bilgi sayfa numaralı: sampling/analiz/*.md). Referans numaraları sizinkiyle aynı.</div>
<div class="card toc" style="columns:2">${[['ozet', '1. Özet'], ['kritik', '2. Kritik hatalar'], ['degisen', '3. Değişen parçalar'], ['yeni', '4. Yeni parçalar'], ['kalkan', '5. Kaldırılan parçalar'], ['alt', '6. Alternatif / Excel dışı parçalar'], ['att', '7. 9.54 dB π-zayıflatıcı'], ['zaman', '8. Zamanlama (sıralı ETS)'], ['guc', '9. Güç ve termal'], ['esik', '10. Eşik sürücü'], ['basl', '11. Başlıklar (Snap, CP2102, OLED)'], ['pcb', '12. PCB kuralları'], ['fw', '13. Firmware notları'], ['risk', '14. Riskler ve açık noktalar'], ['test', '15. İlk çalıştırma']].map(([a, t]) => `<a href="#r-${a}" data-a="${a}">${t}</a>`).join('')}</div>

${sec('ozet', '1. Özet')}
<p>Mimariniz korunmuştur: Si53361 saat dağıtıcı → MC100LVELT20 → <b>SY100EP195V</b> programlanabilir gecikme → <b>LMH7322</b> latch'li karşılaştırıcı örnekleyici; eşik MCP1501 + MCP4921 + OPA141 ile ±2.048 V; karar MC100EPT21 → LVC1G79 DFF → PIC16F1939. Şemanızdaki ${changed.length} parça değiştirildi, ${added.length} parça eklendi, ${REMOVED.length} parça kaldırıldı. Devreyi çalışmaz kılan 3 hata (LE fazı, EP195 VCC pinleri, RC0 saat çıkışı) ve 2 ısıl aşırı yük (LM1085 ≈ 152 °C, AZ1117 ≈ 132 °C) düzeltildi.</p>
<div class="grid g3">
<div class="card"><div class="lbl">Doğrulama</div><div class="big">${ch.ok ?? '—'} ✓ · ${ch.err ?? 0} ✗</div><div class="lbl">${ch.warn ?? 0} uyarı (bilinçli sınırlar) · KiCad ERC/DRC bağımsız</div></div>
<div class="card"><div class="lbl">Bileşen / net</div><div class="big">${C.length} / ${app.design.NETS.size}</div><div class="lbl">160 × 120 mm, 2 katman FR-4 1.6 mm</div></div>
<div class="card"><div class="lbl">12 V giriş</div><div class="big">${(pb.iIn.typ * 1000).toFixed(0)} mA</div><div class="lbl">typ (max ${(pb.iIn.max * 1000).toFixed(0)} mA, ${pb.pIn.toFixed(1)} W)</div></div></div>

${sec('kritik', '2. Kritik hatalar')}
${tbl(['Konu', 'Şemanızda', 'Düzeltme', 'Neden'], [
  ['LE polaritesi ↔ DFF fazı', 'U18 LEA ← U8 Q̅ (20), LEA̅ ← U8 Q (21)', 'LEA ← Q (21), LEA̅ ← Q̅ (20)', 'LMH7322: LE = 1 → TUT (s.14). Sizin bağlantınızla örnek gecikmeli saatin düşen kenarında (T/2 + d) alınıyordu; DFF (ters saat) T/2 + δ anında (δ = 0.7–3.3 ns < d) karşılaştırıcı hâlâ İZLEME modundayken okuyordu → gecikme kodu örnek anını değiştirmiyordu.'],
  ['SY100EP195V VCC', 'pin 18, 19, 22 yalnız C42/C43\'e bağlı', 'pin 13, 18, 19, 22 → +3V3', 'Çıkış katı beslemesi (≈ 45 mA) yonga içinden pin 13\'ten geliyordu; tüm VCC pinleri beslenmeli (s.11).'],
  ['PIC saat çıkışı', 'Si53361 CLK1 ← RC0', 'CLK1 ← RA6/CLKOUT (R89 33 Ω)', 'RC0\'da saat çevre birimi yok; FOSC/4 yalnız RA6. Q0 → RC0/T1CKI (Timer1 sayıcı) olarak kullanıldı.'],
  ['LM1085 ısısı', '12 → 5.73 V, 0.5 A (3.1 W)', 'LM2596 düşürücü (U29) + LM1085 doğrudan +3V3', `TJ ≈ 152 °C (> 125 °C) → yeni TJ ≈ ${pb.reg.U25.tj.toFixed(0)} °C`],
  ['AZ1117 (RF) ısısı', '5.73 → 3.3 V, 0.44 A (1.07 W)', 'Kaldırıldı (U4); RF rayı LM1085 TO-263', 'SOT-223 100 °C/W → TJ ≈ 132 °C'],
  ['LMH7322 B kanalı', 'INB− → 10 kΩ → 3.3 V', 'INB− → GND, INB+ = +0.16 V', 'Giriş aralığı VCCI−2 = +3.0 V; fark > ±1 V → kenetleme diyotları sürekli iletim'],
  ['Zayıflatıcı', '10× (−19.8 dB)', '9.54 dB π + 50 Ω sonlandırma', 'İsteğiniz: ±6.144 V → ±2.048 V'],
])}

${sec('degisen', '3. Değişen parçalar')}
${tbl(['Ref', 'Eski', 'Yeni', 'Gerekçe'], changed.map((c) => [ref(c.ref), esc(c.was || '—'), esc(c.value) + (c.mpn ? `<br><small>${esc(c.mpn)}</small>` : ''), esc(c.chg || '')]))}

${sec('yeni', '4. Yeni parçalar')}
${tbl(['Ref', 'Değer', 'Paket', 'Görev / neden'], added.map((c) => [ref(c.ref), esc(c.value), esc(c.fp), esc(c.desc) + '<br><small>' + esc((c.chg || '').replace(/^YENİ\s*—?\s*/, '')) + '</small>']))}

${sec('kalkan', '5. Kaldırılan parçalar')}
${tbl(['Ref', 'Şemanızda', 'Neden'], REMOVED.map((r) => [r.ref, esc(r.was), esc(r.why)]))}

${sec('alt', '6. Alternatif / Excel dışı parçalar')}
<p>Şemanızda "alternatif" klasöründen seçtiğiniz parçalar korundu: <b>LMH7322</b>, <b>OPA141</b>, <b>SY100EP195V</b>, <b>PIC16F1939-I/PT</b> (Excel'de kırmızı PIC16F18876-I/P yerine). Excel'de kırmızı işaretli PIC16F18876-I/P, 40 pin soket, AMS1117-3.3 ve AMS1117-5.0 kullanılmadı. Excel dışı: <b>R70/R71 200 Ω 1/4 W 0603</b> (PS03W4F2000T5E — Excel'deki 240R/120R 1/4 W ile aynı seri; 100 Ω şönt 0.377 W DC taşır), <b>U26/U27 B10K pot</b> (şemanızda var, Excel'de yok), SMA konnektörler (Excel'de MPN yok; footprint Kinghelm KH-SMA-KE8-G çiziminden).</p>
<p><b>Paketler:</b> pasifler 0603; 0805 yalnız güç/akım gerektiğinde (82 Ω Thevenin alt dirençleri 70 mW, 33 Ω 1/3 W seri kol, %1 10 kΩ kazanç dirençleri, 12 V / −8 V rayındaki 50 V kondansatörler); 0402 hiç yok.</p>

${sec('att', '7. 9.54 dB π-zayıflatıcı (÷3) + 50 Ω sonlandırma')}
<div class="mathline">K = 10^(9.54/20) = 3.000
Rşönt = Z0·(K+1)/(K−1) = 50·4/2 = 100 Ω       → R70 ∥ R71 = 2 × 200 Ω (1/4 W)
Rseri = Z0·(K²−1)/(2K) = 50·8/6 = 66.67 Ω     → R74 + R78 = 2 × 33 Ω (1/3 W, 0805)
çıkış şöntü 100 Ω (R72) + hat sonlandırma 50 Ω (R75 ∥ R76 = 2 × 100 Ω) — LMH7322 INA+ pinine en yakın
Zin = 100 ∥ (66 + 100 ∥ 50) = 49.75 Ω   ·   A = 9.51 dB   ·   ±6.144 V → ±2.048 V</div>
${tbl(['Direnç', 'Sinüs tam ölçek', 'DC/kare tam ölçek (en kötü)', 'Anma'], [
  ['R70, R71 (her biri)', `${(sinP.R70 * 1e3).toFixed(0)} mW`, `${(dcP.R70 * 1e3).toFixed(0)} mW (%${(dcP.R70 / 0.25 * 100).toFixed(0)})`, '250 mW'],
  ['R74, R78 (her biri)', `${(sinP.R74 * 1e3).toFixed(0)} mW`, `${(dcP.R74 * 1e3).toFixed(0)} mW (%${(dcP.R74 / (1 / 3) * 100).toFixed(0)})`, '333 mW'],
  ['R72 / R75 / R76', `${(sinP.R72 * 1e3).toFixed(0)} mW`, `${(dcP.R72 * 1e3).toFixed(0)} mW (%${(dcP.R72 / 0.1 * 100).toFixed(0)})`, '100 mW'],
])}
<p class="note">Mutlak giriş sınırı ≈ ±7 V DC / 10 Vp sinüs (R70/R71 güç sınırı). Pratik jeneratörler (50 Ω çıkış, ≤ 10 Vpp) için tüm dirençler %50'nin altında.</p>

${sec('zaman', '8. Zamanlama (sıralı ETS + programlanabilir gecikme)')}
<div class="mathline">d(kod) = t_LVELT20 + t_EP195(kod) = ${A.captureTiming().dOf(0, 1).toFixed(2)} … ${A.captureTiming().dOf(1023, 1).toFixed(2)} ns (tipik)    adım ≈ ${(dl.lsb * 1e3).toFixed(2)} ps
örnek anı t = d (LE↑) · karşılaştırıcı TUTAR: d … T_H + d · DFF yakalar: T_H + δ   (δ = LVC1G04 ${tm.tInv[0]}–${tm.tInv[2]} ns)
kurulum: d_maks + tLE + tEPT21 + tsu ≤ T_H + δ_min  →  f_saat ≤ ${(tm.fMax / 1e6).toFixed(1)} MHz (en kötü, %40 görev) · ${(tm.fMaxTyp / 1e6).toFixed(0)} MHz tipik
tutma: δ_maks + th ≤ d + tLE + tEPT21  →  kod ≥ ${tm.codeMin} (en kötü köşe); tipikte kod 0'da +${tm.holdTyp0.toFixed(2)} ns
pencere ≈ ${(tm.window.to - tm.window.from).toFixed(2)} ns · geri adım ${(dl.worstBack.d * 1e3).toFixed(0)} ps @ kod ${dl.worstBack.at} → kod→zaman kalibrasyon tablosu</div>
<p>Görüntülenebilen zaman penceresi EP195 aralığıyla (≈ 8.7 ns) sınırlıdır; daha uzun pencere için Excel'deki ikinci SY100EP195V ile kaskad (D10/CASCADE, datasheet §5.3) yapılabilir (+8.7 ns). Saat/tetik ≤ ${(tm.fMax / 1e6).toFixed(0)} MHz olmalı; daha hızlı sinyaller için DUT'u CLK OUT ile sürün veya tetiği bölün.</p>

${sec('guc', '9. Güç ve termal')}
${tbl(['Regülatör', 'Vin → Vout', 'Iout (typ/max)', 'P', 'TJ @25 °C'], Object.entries(pb.reg).map(([k, r]) => [ref(k) + ' ' + esc(r.name), `${r.vin.toFixed(2)} V`, `${(r.iout.typ * 1e3).toFixed(0)} / ${(r.iout.max * 1e3).toFixed(0)} mA`, `${r.P.toFixed(2)} W`, `${r.tj.toFixed(0)} °C`]).concat([
  [ref('U29') + ' LM2596 düşürücü', '12 → 5.08 V', `${(pb.buck.io.typ * 1e3).toFixed(0)} / ${(pb.buck.io.max * 1e3).toFixed(0)} mA`, `${pb.buck.ploss.toFixed(2)} W (η %${(pb.buck.eta * 100).toFixed(0)})`, `${pb.buck.tj.toFixed(0)} °C`],
  [ref('U14') + ' LM2596 ters çevirici', '12 → −8.12 V', `${(pb.iN8.typ * 1e3).toFixed(0)} / ${(pb.iN8.max * 1e3).toFixed(0)} mA`, `${pb.inv.mode}, Ipk ${(pb.inv.ipk * 1e3).toFixed(0)} mA`, `${pb.inv.tj.toFixed(0)} °C`],
]))}
<ul>
<li><b>Ters çevirici CIN:</b> onsemi uygulama devresinde CIN, +VIN ile IC GND (−VOUT) arasındadır → C89 100 µF/35 V eklendi; C24 4.7 µF 50 V (20.1 V, TVS kenetlemesinde 32.5 V görür).</li>
<li><b>−8 V LC:</b> elektrolitik ESR (≤ 1.86 Ω) 150 kHz zayıflatmayı ${pb.lcN0.attDb.toFixed(0)} dB'de sınırlıyordu; C81 (4.7 µF MLCC) ile ${pb.lcN.attDb.toFixed(0)} dB.</li>
<li><b>Koruma:</b> PTC FSMD150-24R + TVS SMBJ15A (VC 24.4 V &lt; tüm mutlak sınırlar); 79M05 için D13 (giriş kısa devre), D14 (giriş ters), D15 (çıkış açılış kenetleme — +5 V, −5 V'tan önce gelir).</li>
<li><b>130/82 Ω Thevenin sorunuz:</b> doğru — 50.3 Ω @ ${(3.365 * 82 / 212).toFixed(2)} V ≈ VCC−2 V; açık emetörlü çıkışlar için şart. Dirençler alıcıya yakın konur: DLY_IN/CMP çiftleri 4.6–4.9 mm. LE çiftinde doğu (LE) 130 Ω pine 1.8 mm, 82 Ω 3.5 mm. Batıda (LE̅) pin 5 dekuplajı (C36) araya girdiği için 82 Ω 4.8 mm, 130 Ω 6.5 mm. İletim hattı benzetimine göre LE pinindeki aşma ilk yerleşimdeki 317 mV'tan 184 mV (LE) / 270 mV'a (LE̅) indi; ideal uçta bile 99 mV (düşük empedanslı sürücü + giriş kapasitesi). Mutlak sınırın altında; örnekleme anı yükselen kenarın geçişinde belirlendiğinden etkisi sabit gecikme olarak kalibrasyona girer.</li></ul>

${sec('esik', '10. Eşik sürücü (OPA141)')}
<div class="mathline">VTH = V+·(1 + Rf/Rin) − VDAC·Rf/Rin = 0.683·3 − 2·VDAC = 2.048 − 2·VDAC   (Rf = R27+R80 = 20 kΩ, Rin = R26 = 10 kΩ, %1)
çift geri besleme: DC (Rf) R36 SONRASI VTH düğümünden, AC (C31 100 pF) op-amp çıkışından
faz payı ${lp.pm.toFixed(0)}°, kesim ${(lp.fc / 1e6).toFixed(1)} MHz · kapalı döngü −3 dB ≈ 110 kHz, tepe yok</div>
<p>LMH7322 girişleri arasındaki fark ±1 V'u (VRID) aşınca iç kenetleme mA çeker; DC geri besleme VTH düğümünden alındığı için bu akımın R36'da yarattığı IR hatası döngü içinde düzeltilir. Ayrıca 20k/10k kazanç dirençleri %5 → %1 yapıldı (ofset ±70 → ±14 mV).</p>

${sec('basl', '11. Başlıklar')}
${tbl(['Başlık', 'Pin sırası', 'Not'], [
  [ref('U11') + ' MPLAB Snap (PG164100)', '1 MCLR · 2 VDD · 3 GND · 4 PGD (RB7) · 5 PGC (RB6) · 6–8 boş', '1×8 erkek, pin 1 ▲; Snap yalnız LVP programlar (LVP = 1 bırakın); MCLR 10 kΩ, kondansatör yok'],
  [ref('U22') + ' CP2102 HW-598', '1 3V3 (bağlı değil) · 2 TXD → RC7 · 3 RXD ← RC6 · 4 GND · 5 +5V (bağlı değil)', '1×5 dişi; modül doğrudan takılır; 1 kΩ seri koruma'],
  [ref('H1') + ' OLED 2.42" SSD1309', '1 GND · 2 VCC · 3 SCL · 4 SDA · 5 RES · 6 DC=GND · 7 CS=GND', 'I²C 0x3C; modül arkasında I²C direnç seçimi; RES 220 Ω seri'],
])}

${sec('pcb', '12. PCB kuralları')}
<ul><li>RF zinciri (SMA → π → U18 pin 8) düz, 0.92 mm GCPW (≈ 50 Ω, s = 0.20 mm, iki yanda via çiti), pine 2 mm kala 0.25 mm boyun; altında B.Cu iz yasağı.</li>
<li>LE çifti (EP195 Q/Q̅ → LMH7322 LEA/LEA̅) üst katta, viasız, ≈ 10.5 mm; Thevenin dirençleri U18 tarafında (ayrıntı: bölüm 9). DLY ve CMP çiftleri Freerouting ile; CMP çiftinin uzunluk farkı kurulum yolunda ≈ %0.5 f_max kaybı demek (veri tutma fazında sabit).</li>
<li>Her test noktasının 2 mm yanında GND pedi; iz ≥ 0.15 mm (tercih 0.25), güç izleri IPC-2221'e göre; 45° köşeler; boşta kalan bakır GND dökümü + dikiş viaları (delik ≥ 0.25 mm).</li>
<li>LMH7322 DAP = −5 V (GND değil!) — altında −5 V adası + 9 termal via; Si53361 EP = GND (termal via deliği 0.2 → 0.25 mm büyütüldü).</li>
<li><b>3B modeller / EasyEDA:</b> KiCad modelleri projede değil, KiCad kurulumunda durur. EasyEDA'nın KiCad içe aktarıcısı yalnız model adını alır, geometriyi almaz. Sizin hatanız değil, atlanan klasör de yok. Çözüm: EasyEDA'da <b>Tools → 3D Model Manager</b> ile <code>export/EasyEDA_3B_model_tablosu.md</code>'deki tipleri atayın. KiCad modelleriyle hazır 3B: <code>ETS-2G_3B.step</code> / <code>.glb</code> (Dışa Aktar sayfası).</li></ul>

${sec('fw', '13. Firmware notları')}
<ul><li>Config: FOSC = ECH, PLLEN = 1 (8 → 32 MHz), CLKOUTEN = 0 (RA6 = FOSC/4 → Si53361 CLK1), LVP = 1, VCAPEN = 11.</li>
<li>Boş pinler (RA2, RA3, RA5, RB4, RB5, RC2) çıkış-LOW; ANSELA/B/D/E = 0 (dijital).</li>
<li>MCP4921: 16-bit komut 0x3000 | D (bit15 = 0!), CS̅ ↓ … ↑, sonra LDAC̅ darbesi.</li>
<li>EP195: D0–D7 = PORTD, D8–D9 = RE0–RE1 (iki yazım arası ara kod → sonraki ilk örneği at); kod ≥ ${tm.codeMin}; kart başına kod→zaman LUT (geri adım ${(dl.worstBack.d * 1e3).toFixed(0)} ps @ ${dl.worstBack.at}).</li>
<li>Örnek okuma: RB3 (DFF Q) her saat periyodunda tazelenir; Timer1 (RC0/T1CKI) saat sayar / senkron sağlar; CLK_SEL = RE2 (0 → harici tetik).</li></ul>

${sec('risk', '14. Riskler ve açık noktalar')}
<ul><li>EP195 kod→gecikme monoton değil (datasheet INL/DNL vermiyor) → kalibrasyon şart.</li>
<li>Si53361 giriş eğimi ≥ 0.75 V/ns ister (PIC CLKOUT ve CB3LV daha yavaş) → işlev etkilenmez, jitter/tPD garantisi geçersiz; harici tetikte LVC1G17 kenarı hızlıdır.</li>
<li>SMA konnektörün kart yuvası 1.7 mm (±0.2) — 1.6 mm kartla uyum, satın alınan parçanın ölçüsü doğrulanmalı.</li>
<li>OLED modülünün header konumu satıcı fotoğrafı ile PDF arasında farklı — kart üzerinde kablo ile bağlanır.</li>
<li>Pot (B10K) Excel'de yok; footprint Alps RK09K (9 mm dikey).</li></ul>

${sec('test', '15. İlk çalıştırma')}
<ol><li>Yalnız güç katı: 12 V (akım sınırlı 0.5 A) → +5V0 = 5.08 V, +3V3 = 3.36 V, +3V3D = 3.30 V, +5V, −8.12 V, −5 V ölç; LED1–LED4.</li>
<li>U18 DAP ile GND arası kısa devre olmadığını (−5 V ↔ GND) ölç.</li>
<li>PIC'i Snap ile programla; RA6'da 8 MHz, TP19'da 8 MHz.</li>
<li>CLK_SEL = 1 (PIC saati): TP4 (CLK OUT, 50 Ω yükte ≈ 1.7 Vpp), TP3 (ELT_D), TP18 (COMP_CLK).</li>
<li>DAC: kod 0 / 2048 / 4095 → TP25 (VTH) = +2.048 / 0 / −2.047 V.</li>
<li>Girişi 50 Ω ile sonlandır, eşik tara → karşılaştırıcı ofseti; ardından bilinen sinyalle kod→zaman kalibrasyonu.</li></ol>
</div></div>`;
    el.querySelectorAll('a[data-a]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); el.querySelector('#r-' + a.dataset.a)?.scrollIntoView({ behavior: 'smooth' }); }));
    el.querySelectorAll('a.ref').forEach((a) => (a.onclick = (e) => { e.preventDefault(); app.goto('schematic', { type: 'comp', id: a.dataset.ref }); }));
  },
};
export default view;
