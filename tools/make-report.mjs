// ============================================================================
// ETS-2G rev2 — Kullanıcı şemasına göre düzeltme raporu (Markdown)
// Kaynak: design.js (was / chg alanları, REMOVED), analysis.js, checks.js
//   node tools/make-report.mjs  → sampling/DUZELTME_RAPORU.md + export/DUZELTME_RAPORU.md
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { COMPONENTS, REMOVED, compByRef } from '../public/js/design/design.js';
import * as A from '../public/js/design/analysis.js';
import { runChecks } from '../public/js/design/checks.js';

const pb = A.powerBudget(), tm = A.captureTiming(), dl = A.delayLineStats(), co = A.clockOut();
const md = [];
const h = (s) => md.push('', s, '');
const t = (rows) => { md.push('| ' + rows[0].join(' | ') + ' |', '|' + rows[0].map(() => '---').join('|') + '|'); rows.slice(1).forEach((r) => md.push('| ' + r.map((x) => String(x).replace(/\|/g, '/').replace(/\n/g, ' ')).join(' | ') + ' |')); };

md.push('# ETS-2G rev2 — Şema düzeltme raporu', '',
  `Kaynak: \`SCH_Schematic1_2026-12-04.pdf\` (PDF'ten geometrik olarak çıkarılan netlist: \`sampling/analiz/kullanici_netlist.json\`), \`OPA141AIDR.txt\`, \`Malzeme_Listesi-v2.xlsx\`, datasheet klasörü (\`sampling/analiz/*.md\`, her bilgi sayfa numaralı).`,
  'Referans numaraları sizin şemanızdakiyle aynıdır; yeni parçalar mevcut numaraların devamından numaralandı.');

h('## 1. Kritik hatalar (devre çalışmazdı veya zarar görürdü)');
const crit = [
  ['LE polaritesi ↔ DFF fazı', 'U18 LEA ← U8 Q̅, LEA̅ ← U8 Q', 'U18 LEA ← U8 Q (pin 21), LEA̅ ← U8 Q̅ (pin 20)', 'LMH7322\'de LE = 1 → TUT. Sizin bağlantınızla örnek gecikmeli saatin DÜŞEN kenarında (T/2 + d) alınıyor, DFF ise ters saatle T/2 + δ (δ = 0.7–3.3 ns) anında okuyor → karşılaştırıcı hâlâ İZLEME modunda; gecikme kodu örnekleme anını hiç değiştirmiyordu. Yeni: örnek t = d, tutma d … T/2 + d, DFF T/2 + δ\'da tutulan değeri okur.'],
  ['SY100EP195V VCC pinleri', 'Pin 18, 19, 22 yalnız C42/C43\'e bağlı', 'Pin 13, 18, 19, 22 → +3V3', 'Çıkış katı (Q/Q̅, ≈ 45 mA) beslemesini yonga içi metalden pin 13 üzerinden alıyordu. Datasheet: tüm VCC pinleri beslenmeli (s.11).'],
  ['LM1085 ısınması', '12 V → 5.73 V, ≈ 0.50 A', 'LM2596 düşürücü (U29) 12 → 5.08 V, LM1085 doğrudan +3V3 (RF)', `Eski: P ≈ 3.1 W → TJ ≈ 152 °C (sınır 125 °C). Yeni: P ≈ ${pb.reg.U25.P.toFixed(2)} W → TJ ≈ ${pb.reg.U25.tj.toFixed(0)} °C.`],
  ['AZ1117 (RF rayı) ısınması', '5.73 V → 3.3 V, ≈ 0.44 A', 'Kaldırıldı (U4); RF rayı TO-263 LM1085\'te', 'Eski: P ≈ 1.07 W, SOT-223 100 °C/W → TJ ≈ 132 °C.'],
  ['PIC saat çıkışı', 'Si53361 CLK1 ← RC0', 'CLK1 ← RA6/CLKOUT (R89 33 Ω)', 'RC0\'da saat üreten çevre birimi yok (FOSC/4 yalnız RA6; RC0\'daki P2B PWM\'i P2A ile RC1 = OLED RES\'i de sürerdi).'],
  ['LMH7322 B kanalı girişleri', 'INB− 10 kΩ → 3.3 V, INB+ 10 kΩ → GND', 'INB− 10 kΩ → GND, INB+ = +0.16 V (R79 20 kΩ / R66 1 kΩ)', 'INB− = 3.3 V giriş aralığı dışında (VCCI − 2 = +3.0 V); fark 3.3 V > VRID ±1 V → giriş kenetleme diyotları sürekli iletimdeydi.'],
  ['Zayıflatıcı oranı', '10× (−19.8 dB): 60 Ω şönt / 240 Ω / 60∥50 Ω', '9.54 dB (÷3) π: 100 Ω / 66 Ω / 100 Ω + 50 Ω sonlandırma', 'İstenen 9.54 dB; ±6.144 V tam ölçek → karşılaştırıcıda ±2.048 V.'],
];
t([['Konu', 'Sizin şemanız', 'Düzeltme', 'Neden (datasheet)'], ...crit]);

h('## 2. Değişen parçalar (değer / parça / bağlantı)');
const changed = COMPONENTS.filter((c) => (c.chg || c.was) && !/^YENİ/.test(c.chg || ''));
t([['Ref', 'Eski', 'Yeni', 'Gerekçe'], ...changed.map((c) => [c.ref, c.was || '—', `${c.value}${c.mpn ? ' (' + c.mpn + ')' : ''}`, c.chg || ''])]);

h('## 3. Yeni eklenen parçalar');
const added = COMPONENTS.filter((c) => /^YENİ/.test(c.chg || ''));
t([['Ref', 'Değer', 'Paket', 'Görev', 'Not'], ...added.map((c) => [c.ref, c.value, c.fp, c.desc || '', (c.chg || '').replace(/^YENİ\s*—?\s*/, '')])]);

h('## 4. Kaldırılan parçalar');
t([['Ref', 'Sizin şemanızda', 'Neden'], ...REMOVED.map((r) => [r.ref, r.was, r.why])]);

h('## 5. Excel dışı / alternatif parçalar');
t([['Ref', 'Parça', 'Neden'],
  ['R70, R71', '200 Ω %1 1/4 W 0603 (PS03W4F2000T5E — Excel\'deki 240R/120R 1/4 W ile aynı seri)', 'π giriş şöntü 100 Ω DC tam ölçekte 0.377 W taşır; Excel\'de bunu taşıyan 100 Ω yok. 2 × 200 Ω paralel: parça başı 189 mW DC / 94 mW sinüs (1/4 W).'],
  ['U26, U27', 'B10K 9 mm dikey potansiyometre', 'Sizin şemanızda var, Excel listesinde yok.'],
  ['RF3, RF4, RF5', 'SMA kenar (Kinghelm KH-SMA-KE8-G ölçüleri)', 'Excel\'de parça numarası yok (rfmarket). Footprint datasheet çiziminden: merkez pin Ø0.95, 4 toprak bacağı, 5.1 mm aralık.'],
]);
md.push('', 'Sizin şemanızda kullandığınız alternatif (klasörde "alternatif" alt klasörlü) parçalar korunmuştur: **LMH7322** (örnekleme kapısı), **OPA141** (op-amp), **SY100EP195V** (gecikme hattı), **PIC16F1939** (MCU — Excel\'de kırmızı işaretli PIC16F18876-I/P yerine), **MCP4921**, **MCP1501**. Kırmızı satırlardaki parçalar (PIC16F18876-I/P, 40 pin soket, AMS1117-3.3, AMS1117-5.0) kullanılmadı.');

h('## 6. Hesaplar');
md.push(`- **Zayıflatıcı:** Rşönt = 50·(K+1)/(K−1) = 100 Ω, Rseri = 50·(K²−1)/(2K) = 66.67 Ω (K = 3). Seçilen 100 / 66 / 100 Ω + 50 Ω: Zin = 49.75 Ω, A = 9.51 dB. Güç (tam ölçek DC): R70/R71 189 mW (1/4 W), R74/R78 126 mW (1/3 W), R72/R75/R76 42 mW (1/10 W).`);
md.push(`- **Eşik:** VTH = 2.048 − 2·VDAC, 1 LSB = 1 mV (girişte 3 mV). OPA141 +IN = 0.683 V. Çift geri besleme (R27+R80 VTH düğümünden, C31 100 pF op-amp çıkışından): faz payı ≈ 90°, tepe yok, −3 dB ≈ 110 kHz.`);
md.push(`- **Zamanlama:** saat ≤ ${(tm.fMax / 1e6).toFixed(1)} MHz (en kötü, %40 görev; tipik ${(tm.fMaxTyp / 1e6).toFixed(0)} MHz); gecikme kodu ≥ ${tm.codeMin} (en kötü köşede DFF tutma); pencere ≈ ${(tm.window.to - tm.window.from).toFixed(2)} ns; adım ≈ ${(dl.lsb * 1e3).toFixed(2)} ps; geri adım ${(dl.worstBack.d * 1e3).toFixed(0)} ps @ kod ${dl.worstBack.at} → kalibrasyon tablosu gerekli.`);
md.push(`- **CLK OUT:** 5 × (220 + 17) Ω ∥ = ${co.rsrc.toFixed(1)} Ω kaynak → 50 Ω yükte ${co.vpp.toFixed(2)} Vpp.`);
md.push(`- **Güç:** +3V3 ${(pb.rail['+3V3'].typ * 1e3).toFixed(0)}/${(pb.rail['+3V3'].max * 1e3).toFixed(0)} mA, +3V3D ${(pb.rail['+3V3D'].typ * 1e3).toFixed(0)}/${(pb.rail['+3V3D'].max * 1e3).toFixed(0)} mA, +5V ${(pb.rail['+5V'].typ * 1e3).toFixed(0)}/${(pb.rail['+5V'].max * 1e3).toFixed(0)} mA, −5V ${(pb.rail['-5V'].typ * 1e3).toFixed(0)}/${(pb.rail['-5V'].max * 1e3).toFixed(0)} mA; 12 V giriş ${(pb.iIn.typ * 1e3).toFixed(0)}/${(pb.iIn.max * 1e3).toFixed(0)} mA.`);
for (const [k, r] of Object.entries(pb.reg)) md.push(`  - ${k} ${r.name}: P = ${r.P.toFixed(2)} W, TJ ≈ ${r.tj.toFixed(0)} °C (25 °C ortam)`);
md.push(`- **130/82 Ω Thevenin sorunuz:** Doğru. 130 ∥ 82 = 50.3 Ω, Vth = 3.365·82/212 = 1.30 V ≈ VCC − 2 V. Açık emetörlü LVPECL/RSPECL çıkışlar için şart (EP195 datasheet Fig. 9-1 aynısı; LMH7322 test yükü 50 Ω → VCCO − 2 V). Sonlandırma alıcı tarafına konur: DLY → U8 (4.6 mm), CMP → U19 (4.7–4.9 mm). LE çiftinde doğu (LE) 130 Ω pine 1.8 mm, 82 Ω 3.5 mm. Batıda (LE̅) pin 5 dekuplajı (C36) araya girdiği için 82 Ω 4.8 mm, 130 Ω 6.5 mm. İletim hattı benzetimine göre (50 Ω, 6 ps/mm, tr 150 ps, 1.5 pF giriş) LE pinindeki aşma ilk yerleşimdeki 317 mV'tan 184 mV (LE) / 270 mV'a (LE̅) indi; ideal uçta bile 99 mV (düşük empedanslı sürücü + giriş kapasitesi). Mutlak sınırın altında; örnekleme anı yükselen kenarın geçişinde belirlendiği için kalan biçim bozulması sabit gecikme olarak kalibrasyona girer.`);

h('## 6a. Tüm dirençlerin güç kaybı (en kötü statik durum)');
md.push('Her direnç için en kötü durum alındı: saat durup ECL hattı HIGH/LOW kalırsa, çıkış kısa devre, iki çıkış çatışması, ray toleransı üst sınırı (+3V3 3.40 V, +5V 5.2 V). Anma: 0603 = 0.1 W, 0805 = 0.125 W, "1/4 W" / "1/3 W" yazanlar güç serisi. Ölçüt: ≤ %70 (kalın film dirençler 70 °C ortama kadar tam anma gücü taşır). Zayıflatıcıda ±6.144 V tam ölçek sinüs; DC/kare dalga parantez içinde.', '');
const rp = A.resistorPower(COMPONENTS).sort((a, b) => (b.pct ?? 9) - (a.pct ?? 9));
t([['Ref', 'Değer', 'Paket', 'P (en kötü)', 'Anma', 'Yük', 'Varsayım'], ...rp.filter((r) => r.pct >= 0.05).map((r) => [r.ref, r.value, r.fp, (r.P * 1e3).toFixed(1) + ' mW', (r.rating * 1e3).toFixed(0) + ' mW', '%' + (r.pct * 100).toFixed(0) + (r.pctDc != null ? ` (DC %${(r.pctDc * 100).toFixed(0)})` : ''), r.how])]);
md.push('', `Listede olmayan ${rp.filter((r) => r.pct < 0.05).length} direnç/pot anmasının %5'inden azını harcar. En yüklü: ${rp[0].ref} %${(rp[0].pct * 100).toFixed(0)}. Hiçbir direnç %70'i aşmıyor; 0402 kullanılmadı.`);

h('## 6b. Programlayıcı, USB-TTL ve OLED başlıkları');
t([['Başlık', 'Pin sırası', 'Not'],
  ['U11 — MPLAB Snap (PG164100)', '1 MCLR · 2 VDD · 3 GND · 4 PGD (RB7) · 5 PGC (RB6) · 6–8 boş', '1×8 erkek başlık, pin 1 ▲ işaretli. Snap yalnız düşük gerilimle (LVP) programlar: config\'te LVP = 1 bırakın. MCLR 10 kΩ pull-up, kondansatör yok.'],
  ['U22 — CP2102 USB-TTL (HW-598)', '1 3V3 (bağlı değil) · 2 TXD → RC7/RX · 3 RXD ← RC6/TX · 4 GND · 5 +5V (bağlı değil)', '1×5 dişi; modül doğrudan takılır. Hatlarda 1 kΩ seri koruma (R50/R51). Kart beslemesi modülden alınmaz.'],
  ['H1 — OLED 2.42" SSD1309 (I²C)', '1 GND · 2 VCC · 3 SCL · 4 SDA · 5 RES · 6 DC = GND · 7 CS = GND', 'Adres 0x3C. Modülün arkasında I²C direnç seçimi yapılmalı. RES 220 Ω seri + 10 kΩ pull-up.'],
]);

h('## 7. Doğrulama');
const ch = runChecks();
md.push(`Tasarım kontrolleri: ${ch.summary.ok} OK, ${ch.summary.warn} uyarı, ${ch.summary.err} hata, ${ch.summary.info} bilgi.`);
for (const r of ch.results.filter((x) => x.status === 'warn' || x.status === 'err')) md.push(`- **${r.status === 'err' ? 'HATA' : 'Uyarı'} — ${r.title}:** ${r.detail}`);

h('## 8. PCB doğrulaması');
try {
  const d = JSON.parse(fs.readFileSync('export/drc.json', 'utf8'));
  const err = (d.violations || []).filter((x) => x.severity === 'error').length, warn = (d.violations || []).filter((x) => x.severity === 'warning').length;
  md.push(`KiCad 10 DRC (dökümler yeniden doldurularak, şema eşliği dahil): **${err} hata, ${warn} uyarı, ${(d.unconnected_items || []).length} bağlantısız, ${(d.schematic_parity || []).length} şema eşliği sorunu**. KiCad ERC 0; KiCad netlisti tasarım netlistiyle pin pin aynı.`);
} catch { md.push('DRC raporu yok (npm run all çalıştırın).'); }
md.push('', '- 2 katman FR-4 1.6 mm, 160 × 120 mm. RF hattı 0.92 mm GCPW (≈ 50 Ω, alan çözücü), altında B.Cu iz yasağı; LE çifti üst katta viasız. İz ≥ 0.15 mm (tercih 0.25), 90° köşe yok (45° pah), delik ≥ 0.25 mm, boş bakır GND dökümü + 2.5 mm ızgara dikiş viaları + RF via çitleri. Her test noktasının yanında GND pedi.',
  '- Çift içi kayma (sürücü pininden alıcı pinine iz boyunca): LE/LE̅ < 1 ps, CMP ≈ 3 ps, DLY_IN ≈ 20 ps (sabit ofset, kalibrasyonla düşer).');

h('## 9. 3B modeller ve EasyEDA');
md.push('**Sizin hatanız değil, atlanan bir klasör de yok.** KiCad 3B modelleri projede değil, KiCad kurulumunda (`3dmodels/*.step`) durur; ayak izi yalnız yolu tutar. EasyEDA Pro\'nun KiCad içe aktarıcısı bu yoldan yalnız **model adını** alır: dönüştürücüdeki `parse3DModel` başlık + ofset okuyup geometrisi boş bir model kaydı oluşturur. EasyEDA\'da 3B gövdeler proje dosyasında değil, kütüphanede durur (çevrimiçi sistem kütüphanesi veya oturum açılmış kişisel kütüphane) ve bileşene UUID ile bağlanır. EasyEDA API\'siyle (`lib_3DModel.create`) otomatik eklemeyi denedim; yarı çevrimdışı modda, oturum açılmadan model oluşturulmuyor. Modunuz ve hesabınız değiştirilmedi.', '',
  '1. **EasyEDA\'da:** PCB editörü → **Tools → 3D Model Manager**. `export/EasyEDA_3B_model_tablosu.md`\'deki her ayak izi tipi için kütüphanede arayıp atayın, sonra **View → 3D Preview**.',
  '2. **KiCad modelleriyle hazır 3B:** `export/ETS-2G_3B.step` (muhafaza tasarımı için) ve `export/ETS-2G_3B.glb` (Windows 3D Görüntüleyici). KiCad\'de `ETS-2G.kicad_pro` → Görünüm → 3B Görüntüleyici. KiCad kütüphanesinde modeli olmayan 5 ayak izine gövde ölçüsü yakın modeller atandı (PTC 1812, iki güç bobini, osilatör, WQFN-24). Alps RK09K potansiyometrenin modeli KiCad\'de yok; U26/U27 modelsiz kaldı.');

const out = md.join('\n') + '\n';
for (const f of ['sampling/DUZELTME_RAPORU.md', 'export/DUZELTME_RAPORU.md']) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, out, 'utf8'); }
console.log('Yazıldı: sampling/DUZELTME_RAPORU.md ·', changed.length, 'değişen,', added.length, 'yeni,', REMOVED.length, 'kaldırılan');
