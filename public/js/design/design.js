// ============================================================================
// ETS-2G rev2 — TAM DEVRE TANIMI (kullanıcının şeması + düzeltmeler)
// Tek doğruluk kaynağı: şema, PCB, BOM, doğrulama, KiCad/EasyEDA çıktısı ve
// "kullanıcı şemasına göre değişiklik raporu" bu dosyadan üretilir.
// Referanslar kullanıcının şemasıyla (SCH_Schematic1_2026-12-04.pdf) aynıdır;
// yeni parçalar mevcut numaraların devamından numaralandırılmıştır.
// Alanlar: was = kullanıcının şemasındaki değer/bağlantı, chg = değişiklik gerekçesi.
// ============================================================================
import { LIB } from './library.js';

export const SHEETS = [
  { id: 'PWR', name: 'Güç Kaynağı', desc: '12 V giriş + PTC/TVS, LM2596 düşürücü (+5.08 V) → LC → LM1085 (+3.365 V RF) / AZ1117 (+3.3 V dijital), L78M05 (+5 V), LM2596 ters çevirici (−8.12 V) → LC → MC79M05 (−5 V)' },
  { id: 'FRONT', name: 'RF Giriş & Örnekleyici', desc: 'SMA RF girişi, 9.54 dB π-zayıflatıcı + 50 Ω sonlandırma, LMH7322 karşılaştırıcı (A kanalı), LE/çıkış Thevenin sonlandırmaları' },
  { id: 'THR', name: 'Eşik (DAC) Üreteci', desc: 'MCP1501 2.048 V referans, MCP4921 12-bit DAC, OPA141 ±2.048 V eşik sürücüsü (çift geri besleme)' },
  { id: 'CLK', name: 'Saat & Gecikme Hattı', desc: 'Tetik girişi (LVC1G17), Si53361 2:1 MUX + 1:8 dağıtıcı, CLK OUT, MC100LVELT20, SY100EP195V programlanabilir gecikme' },
  { id: 'LOGIC', name: 'Örnek Yakalama', desc: 'MC100EPT21 (RSPECL → LVCMOS), LVC1G04 inverter, LVC1G79 D flip-flop → PIC RB3' },
  { id: 'MCU', name: 'Mikrodenetleyici & Arayüz', desc: 'PIC16F1939, 8 MHz osilatör, MPLAB Snap başlığı, CP2102 (HW-598) başlığı, OLED (I²C), 2 potansiyometre, durum LED\'i' },
];

export const COMPONENTS = [];
export const REMOVED = [];   // kullanıcının şemasında olup bu revizyonda çıkarılan parçalar
const add = (ref, part, value, fp, sheet, pins, info = {}) => {
  if (!LIB[part]) throw new Error('Bilinmeyen parça: ' + part);
  COMPONENTS.push({ ref, part, value, fp, sheet, pins, ...info });
};
const R = (ref, val, fp, sheet, a, b, info) => add(ref, 'R', val, fp, sheet, { 1: a, 2: b }, info);
const C = (ref, val, fp, sheet, a, b, info) => add(ref, 'C', val, fp, sheet, { 1: a, 2: b }, info);
const CP = (ref, val, fp, sheet, plus, minus, info) => add(ref, 'CP', val, fp, sheet, { 1: plus, 2: minus }, info);
const TP = (ref, sheet, net, info) => add(ref, 'TP2', 'PROBE', 'TP_PAIR', sheet, { 1: net, 2: 'GND' }, { desc: `Ölçüm noktası: ${net} — sinyal pedi + 2.0 mm yanında osiloskop probu için GND pedi`, ...info });
const gone = (ref, was, why) => REMOVED.push({ ref, was, why });

// Excel (Malzeme_Listesi-v2.xlsx) MPN'leri
const MPN = {
  R0603_1k: '0603SAJ0102T5E (1 kΩ %5 1/10 W)', R0603_2k2: '0603SAJ0222T5E (2.2 kΩ %5)', R0603_5k6: 'RM06JTN562 (5.6 kΩ %5)',
  R0603_20k: '0603SAJ0203T5E (20 kΩ %5)', R0603_10k: '0603SAJ0103T5E (10 kΩ %5)', R0603_100: 'WR06X1000FGL (100 Ω %1 1/10 W)',
  R0603_130: '0603SAF1300T5E (130 Ω %1 1/10 W)', R0603_22: 'RC0603FR-22R (22 Ω %1)', R0603_4k7: '0603SAF4701T5E (4.7 kΩ %1)',
  R0603_27: '0603SAF270JT5E (27 Ω %1)', R0603_220: '0603SAF2200T5E (220 Ω %1)', R0603_33: '0603SAF330JT5E (33 Ω %1)',
  R0603_82: 'CRCW060382R0FKEA (82 Ω %1)', R0603_120Q: 'PS03W4F1200T5E (120 Ω %1 1/4 W)',
  R0805_120: '0805S8J0121T5E (120 Ω %5 1/8 W)', R0805_82: '0805S8J0820T5E (82 Ω %5 1/8 W)', R0805_10k: '0805S8F1002T5E (10 kΩ %1 1/8 W)',
  R0805_33W: 'HP05W3F330JT5E (33 Ω %1 1/3 W)',
  C0603_100n: 'MCF03KTB160104 (100 nF 16 V)', C0603_10n: '0603B103J500CT (10 nF 50 V)', C0603_1u: 'CL10A105KA8NNNC (1 µF 25 V)',
  C0603_2u2: '0603YD225KAT2A (2.2 µF 16 V)', C0603_4u7: 'MCF03KTX100475 (4.7 µF 10 V)', C0603_10u: 'CL10A106MP8NNNC (10 µF 10 V)',
  C0603_330p: 'CL10B331KB8NNNC (330 pF 50 V X7R)', C0603_100p: 'CC0603JRNPO9BN101 (100 pF 50 V C0G)',
  C0805_100n: 'CL21B104KBCNNNC (100 nF 50 V)', C0805_330n: 'CL21B334KBFNNNE (330 nF 50 V)', C0805_4u7: 'CL21A475KBQNNNE (4.7 µF 50 V X5R)',
  E220_25: 'MRW-025V221MF105-T/R (220 µF 25 V, Φ8×10.5)', E100_35: 'MRW-035V101ME077-T/R (100 µF 35 V, Φ6.3×7.7)',
  E10_50: 'JCS1H100M063054 (10 µF 50 V, Φ6.3×5.4)', E22_16: 'JCS1C220M040054 (22 µF 16 V, Φ4×5.4)',
  LEDR: 'LTST-C190KRKT (0603 kırmızı)', LEDG: 'HL-PST-1608U51GC (0603 yeşil)', B5819W: 'B5819W (SOD-123, 40 V 1 A Schottky)', SS34: 'SS34-MD (SMA, 40 V 3 A Schottky)',
};
const DEC = 'Dekuplaj: entegre besleme pinine en yakın, GND viası doğrudan ped yanında';

// ============================================================================
// SAYFA 1 — GÜÇ KAYNAĞI
// ============================================================================
add('U5', 'TERM2', '2EDGK-2P', 'TERM_5.08', 'PWR', { 2: 'VIN_RAW', 1: 'GND' },
  { desc: '12 V DC giriş (takılabilir klemens, 5.08 mm). Pin 2 = +12 V, pin 1 = GND.', mpn: '2EDGK-2P + 2EDGRC başlık' });
add('F1', 'PTC', 'FSMD150-24R', '1812', 'PWR', { 1: 'VIN_RAW', 2: '+12V' },
  { desc: 'Kendinden sıfırlanan sigorta (PTC): kısa devre ve ters polarite (TVS iletir) durumunda akımı keser.', mpn: 'Fuzetec FSMD150-24R', rating: 'Ihold 1.5 A, Itrip 3.0 A, Vmax 24 V',
    was: 'FSMD110-33R', chg: 'Açıklama dosyanızdaki seçime (FSMD150-24R) uyduruldu. 1.1 A versiyon 65 °C üstü kart sıcaklığında yük akımına yaklaşır; LM2596 açılış darbesi (≈5 A, ≥2 ms) 1.5 A versiyonu attırmaz (≈1 s).' });
add('U28', 'TVS', 'SMBJ15A', 'SMB_DIODE', 'PWR', { 1: '+12V', 2: 'GND' },
  { desc: 'Aşırı gerilim / ters polarite TVS (katot +12 V). Ters bağlantıda iletip PTC\'yi attırır.', mpn: 'SMBJ15A-HT (Hottech)', rating: 'VRWM 15 V, VBR 16.7–18.5 V, VC 24.4 V @ 24.6 A',
    was: 'SMBJ13A', chg: 'SMBJ13A\'nın VRWM\'si 13 V: 12 V ±%5 adaptörde (12.6 V) yalnız 0.4 V pay kalıyor, yüksüz adaptörde sızıntı/ısınma. SMBJ15A ile pay 2.4 V; VC 24.4 V tüm regülatörlerin mutlak sınırının altında.' });
CP('C64', '100µF/35V', 'CP_6.3x7.7', 'PWR', '+12V', 'GND', { desc: '+12 V ana giriş toplu kondansatörü (klemens yanında).', mpn: MPN.E100_35, chg: 'Görevi: LM1085 girişi yerine artık +12 V ana giriş topluyu (LM1085 artık 5 V hattan beslenir).' });
C('C62', '100nF/50V', '0805', 'PWR', '+12V', 'GND', { desc: '+12 V HF dekuplajı.', mpn: MPN.C0805_100n, chg: 'Paket 0805 / 50 V (12 V hatta 16 V\'luk 0603 yerine; TVS kenetlemesinde 24 V görür).' });

// --- LM2596 #2 — DÜŞÜRÜCÜ (YENİ): +12 V → +5.08 V
add('U29', 'LM2596ADJ', 'LM2596DSADJR4G', 'TO263_5', 'PWR', { 1: '+12V', 5: 'GND', 2: 'SW_P', 4: 'FB_P', 3: 'GND' },
  { desc: 'Anahtarlamalı düşürücü: +12 V → +5.08 V (LM1085 ve AZ1117\'yi besler).', mpn: 'onsemi LM2596DSADJR4G', rating: '3 A, 150 kHz, VFB 1.23 V',
    chg: 'YENİ — LM1085 12 V\'tan 5.73 V üretirken ≈3.1 W harcıyordu (TJ ≈ 152 °C, sınır 125 °C) ve RF hattındaki AZ1117 ≈1 W (TJ ≈ 125–140 °C). Düşürücü ile lineer kayıplar ≈0.85 W\'a iner.' });
CP('C82', '100µF/35V', 'CP_6.3x7.7', 'PWR', '+12V', 'GND', { desc: 'U29 giriş kondansatörü — VIN (pin 1) ile GND (pin 3) arasına, IC\'ye en yakın.', mpn: MPN.E100_35, chg: 'YENİ' });
C('C83', '100nF/50V', '0805', 'PWR', '+12V', 'GND', { desc: 'U29 VIN HF dekuplajı.', mpn: MPN.C0805_100n, chg: 'YENİ' });
add('D16', 'DS', 'SS34', 'SMA_DIODE', 'PWR', { 1: 'SW_P', 2: 'GND' }, { desc: 'U29 serbest dönüş (catch) Schottky diyodu.', mpn: MPN.SS34, rating: '40 V / 3 A, VF 0.55 V @ 3 A', chg: 'YENİ' });
add('L4', 'L', '100µH', 'IND_12x12', 'PWR', { 1: 'SW_P', 2: '+5V0' }, { desc: 'U29 güç bobini (E·T = 19.5 V·µs, ΔI ≈ 0.20 A, CCM).', mpn: 'SRI1207-101M (100 µH, 2.9 A, 0.22 Ω)', chg: 'YENİ' });
CP('C84', '220µF/25V', 'CP_8x10.5', 'PWR', '+5V0', 'GND', { desc: 'U29 çıkış kondansatörü (düşük ESR elektrolitik).', mpn: MPN.E220_25, chg: 'YENİ' });
C('C85', '100nF', '0603', 'PWR', '+5V0', 'GND', { desc: '+5V0 HF dekuplajı.', mpn: MPN.C0603_100n, chg: 'YENİ' });
R('R85', '4.7k 1%', '0603', 'PWR', 'FB_P', 'GND', { desc: 'U29 geri besleme R1 (FB → GND), 1–5 kΩ aralığında (datasheet).', mpn: MPN.R0603_4k7, chg: 'YENİ' });
R('R86', '10k 1%', '0805', 'PWR', '+5V0', 'FB_P2', { desc: 'U29 geri besleme R2 üst parçası (R2 = R86 + R87 = 14.7 kΩ).', mpn: MPN.R0805_10k, chg: 'YENİ' });
R('R87', '4.7k 1%', '0603', 'PWR', 'FB_P2', 'FB_P', { desc: 'U29 geri besleme R2 alt parçası. VOUT = 1.23·(1+14.7/4.7) = 5.08 V.', mpn: MPN.R0603_4k7, chg: 'YENİ' });
add('L5', 'L', '22µH', 'IND_10x10', 'PWR', { 1: '+5V0', 2: '+5V0F' }, { desc: '+5V0 LC son filtre bobini (anahtarlama gürültüsünü RF/ECL rayından ayırır).', mpn: 'SRI1004-220M (22 µH, 3 A, 0.1 Ω)', chg: 'YENİ' });
CP('C86', '100µF/35V', 'CP_6.3x7.7', 'PWR', '+5V0F', 'GND', { desc: 'LC filtre kondansatörü.', mpn: MPN.E100_35, chg: 'YENİ' });
C('C87', '4.7µF/50V', '0805', 'PWR', '+5V0F', 'GND', { desc: 'LC filtre HF kondansatörü (elektrolitiğin ESR\'sini 150 kHz\'te by-pass eder).', mpn: MPN.C0805_4u7, chg: 'YENİ' });
C('C88', '100nF', '0603', 'PWR', '+5V0F', 'GND', { desc: '+5V0F HF dekuplajı.', mpn: MPN.C0603_100n, chg: 'YENİ' });

// --- LM1085 → +3.365 V RF/ECL/saat rayı
add('U25', 'LM1085ADJ', 'LM1085ISX-ADJ', 'TO263_3', 'PWR', { 3: '+5V0F', 1: 'ADJ3', 2: '+3V3' },
  { desc: 'RF/ECL/saat +3.3 V rayı (≈0.43 A): Si53361, LVELT20, SY100EP195, LMH7322 VCCO, EPT21, Thevenin\'ler, MCP1501/MCP4921.', mpn: 'TI LM1085ISX-ADJ/NOPB', rating: '3 A, dropout 0.97 V @ 0.5 A, RθJA 40.6 °C/W',
    was: '12 V → 5.73 V ön regülatör (iki AZ1117\'yi besliyordu)', chg: 'Görev değişti: +5.08 V\'tan doğrudan +3.365 V RF rayını üretir. Kayıp ≈0.9 W (maks yük) → TJ ≈ 62 °C (25 °C ortam). TO-263 tab bakırı 3.3 V netidir.' });
R('R53', '120Ω', '0805', 'PWR', '+3V3', 'ADJ3', { desc: 'LM1085 R1 (OUT → ADJ). 1.25 V / 120 Ω = 10.4 mA ≥ min. yük 10 mA.', mpn: MPN.R0805_120 });
R('R54', '82Ω 1%', '0603', 'PWR', 'ADJ3', 'ADJ_M', { desc: 'LM1085 R2 üst parçası (R2 = R54 + R88 = 202 Ω).', mpn: MPN.R0603_82, was: '430 Ω (5.73 V için)', chg: 'VOUT = 1.25·(1+202/120) + 55 µA·202 Ω = 3.365 V. (3.3 V üstü bilinçli: MC100LVELT20 VOH(min) = VCC−1.145 V, EP195 VIHCMR ≥ 2.0 V → VCC ≥ 3.145 V şartında 155 mV pay.)' });
R('R88', '120Ω 1%', '0603', 'PWR', 'ADJ_M', 'GND', { desc: 'LM1085 R2 alt parçası.', mpn: MPN.R0603_120Q, chg: 'YENİ (R2 = 202 Ω, Excel\'de tek parça yok)' });
C('C66', '10µF/10V', '0603', 'PWR', 'ADJ3', 'GND', { desc: 'ADJ by-pass (ripple rejection ↑). Kural 1/(2π·f·CADJ) ≤ R1: 120 Hz için ≥ 11 µF\'a yakın, 150 kHz\'te fazlasıyla yeterli.', mpn: MPN.C0603_10u, was: '10 µF', chg: '0603 seramik (ADJ ≈ 2.1 V).' });
CP('C68', '220µF/25V', 'CP_8x10.5', 'PWR', '+3V3', 'GND', { desc: 'LM1085 çıkış kondansatörü (CADJ kullanıldığında ≥150 µF alüminyum şartı).', mpn: MPN.E220_25 });
C('C63', '100nF', '0603', 'PWR', '+3V3', 'GND', { desc: '+3V3 HF dekuplajı.', mpn: MPN.C0603_100n });
add('D6', 'DS', 'SS34', 'SMA_DIODE', 'PWR', { 1: '+5V0F', 2: '+3V3' }, { desc: 'LM1085 koruma diyotu (anot OUT, katot IN): giriş kısa devresinde çıkış kondansatörünü boşaltır.', mpn: MPN.SS34 });

// --- AZ1117 → +3.3 V dijital
add('U7', 'AZ1117_33', 'AZ1117CH-3.3', 'SOT223', 'PWR', { 3: '+5V0F', 1: 'GND', 2: '+3V3D' },
  { desc: 'Dijital +3.3 V (PIC, osilatör, OLED, LVC lojik, potlar).', mpn: 'Diodes AZ1117CH-3.3TRG1', rating: '1 A, dropout 1.12 V @ 0.5 A', chg: 'Girişi 5.73 V yerine +5.08 V (kayıp ≈0.12 W).' });
C('C12', '100nF', '0603', 'PWR', '+5V0F', 'GND', { desc: 'U7 giriş HF dekuplajı.', mpn: MPN.C0603_100n });
CP('C65', '10µF/50V', 'CP_6.3x5.4', 'PWR', '+5V0F', 'GND', { desc: 'U7 giriş kondansatörü.', mpn: MPN.E10_50 });
C('C13', '100nF', '0603', 'PWR', '+3V3D', 'GND', { desc: 'U7 çıkış HF dekuplajı.', mpn: MPN.C0603_100n });
CP('C69', '22µF/16V', 'CP_4x5.4', 'PWR', '+3V3D', 'GND', { desc: 'U7 çıkış kondansatörü (≥10 µF, ESR < 20 Ω şartı: ≤ 12.1 Ω ✓).', mpn: MPN.E22_16 });
add('D11', 'DS', 'B5819W', 'SOD123', 'PWR', { 1: '+5V0F', 2: '+3V3D' }, { desc: 'AZ1117 ters akım koruması (anot OUT, katot IN).', mpn: MPN.B5819W });
add('LED4', 'LED', 'KIRMIZI', '0603_LED', 'PWR', { 2: '+3V3D', 1: 'LED4_K' }, { desc: '+3V3D gösterge LED\'i (≈1.5 mA).', mpn: MPN.LEDR, was: 'KT-0603W (beyaz)', chg: 'Excel\'deki kırmızı LED. Beyaz/yeşil LED\'in VF\'si (≈2.8–3.3 V) 3.3 V rayında yetersiz.' });
R('R47', '1k', '0603', 'PWR', 'LED4_K', 'GND', { desc: 'LED4 akım direnci: (3.3−1.8)/1k = 1.5 mA, 2.3 mW.', mpn: MPN.R0603_1k });
add('LED2', 'LED', 'KIRMIZI', '0603_LED', 'PWR', { 2: '+3V3', 1: 'LED2_K' }, { desc: '+3V3 (RF) gösterge LED\'i.', mpn: MPN.LEDR, was: 'KT-0603W (beyaz)', chg: 'Excel\'deki kırmızı LED.' });
R('R48', '1k', '0603', 'PWR', 'LED2_K', 'GND', { desc: 'LED2 akım direnci (≈1.6 mA).', mpn: MPN.R0603_1k });

// --- L78M05 → +5 V analog (OPA141 V+, LMH7322 VCCI)
add('U12', 'L78M05', 'L78M05ABDT', 'DPAK', 'PWR', { 1: '+12V', 2: 'GND', 3: '+5V' },
  { desc: '+5 V analog: yalnız OPA141 V+ ve LMH7322 VCCIA/VCCIB (≈16 mA).', mpn: 'ST L78M05ABDT-TR', rating: '0.5 A, kayıp ≈0.11 W' });
CP('C61', '100µF/35V', 'CP_6.3x7.7', 'PWR', '+12V', 'GND', { desc: 'U12 giriş toplu kondansatörü.', mpn: MPN.E100_35 });
C('C20', '330nF/50V', '0805', 'PWR', '+12V', 'GND', { desc: 'U12 giriş kondansatörü (ST: CI = 0.33 µF).', mpn: MPN.C0805_330n });
C('C19', '100nF', '0603', 'PWR', '+5V', 'GND', { desc: 'U12 çıkış kondansatörü (ST: CO = 0.1 µF).', mpn: MPN.C0603_100n });
CP('C60', '100µF/35V', 'CP_6.3x7.7', 'PWR', '+5V', 'GND', { desc: '+5 V toplu kondansatör.', mpn: MPN.E100_35 });
add('D12', 'DS', 'B5819W', 'SOD123', 'PWR', { 1: '+12V', 2: '+5V' }, { desc: '78M05 koruma diyotu (anot OUT, katot IN).', mpn: MPN.B5819W });
add('LED1', 'LED', 'YEŞİL', '0603_LED', 'PWR', { 2: '+5V', 1: 'LED1_K' }, { desc: '+5 V gösterge LED\'i (≈1 mA).', mpn: MPN.LEDG, was: 'KT-0603W (beyaz)', chg: 'Excel\'deki yeşil LED (VF 2.6–3.3 V → 5 V rayında yeterli).' });
R('R45', '2.2k', '0603', 'PWR', 'LED1_K', 'GND', { desc: 'LED1 akım direnci: (5−2.8)/2.2k ≈ 1 mA.', mpn: MPN.R0603_2k2 });

// --- LM2596 #1 — TERS ÇEVİRİCİ: +12 V → −8.12 V
add('U14', 'LM2596ADJ', 'LM2596DSADJR4G', 'TO263_5', 'PWR', { 1: '+12V', 5: '-8V', 2: 'SW_N', 4: 'FB_N', 3: '-8V' },
  { desc: 'Ters çeviren buck-boost: +12 V → −8.12 V. IC GND (pin 3 + TAB) ve ON/OFF = −8.12 V rayı (sistem GND DEĞİL).', mpn: 'onsemi LM2596DSADJR4G',
    rating: 'VIN+|VOUT| = 20.1 V ≤ 40 V; ≈60 mA yükte DCM, tepe akım 0.25–0.42 A' });
CP('C21', '100µF/35V', 'CP_6.3x7.7', 'PWR', '+12V', 'GND', { desc: '+12 V giriş toplu kondansatörü (U14 yanında).', mpn: MPN.E100_35 });
C('C22', '100nF/50V', '0805', 'PWR', '+12V', 'GND', { desc: 'U14 VIN HF dekuplajı.', mpn: MPN.C0805_100n, chg: 'Paket 0805 / 50 V.' });
CP('C89', '100µF/35V', 'CP_6.3x7.7', 'PWR', '+12V', '-8V', { desc: 'Ters çevirici CIN: datasheet Fig. 22\'deki gibi +VIN ile IC GND (−VOUT) arasında. Normalde 20.1 V, TVS kenetlemesinde 32.5 V görür → 35 V.', mpn: MPN.E100_35,
  chg: 'YENİ — onsemi uygulama devresinde CIN 100 µF, +VIN ile −VOUT arasındadır. Yalnız 4.7 µF ile anahtarlama akımı sistem GND üzerinden dolaşıyordu.' });
C('C24', '4.7µF/50V', '0805', 'PWR', '+12V', '-8V', { desc: 'CIN HF kondansatörü (VIN ↔ −VOUT).', mpn: MPN.C0805_4u7, was: '4.7 µF (gerilim belirtilmemiş)', chg: '50 V seçildi: bu kondansatör 20.1 V (kenetlemede 32.5 V) görür; 25 V\'luk parça yetmez.' });
add('D1', 'DS', 'SS34', 'SMA_DIODE', 'PWR', { 1: 'SW_N', 2: '-8V' }, { desc: 'Serbest dönüş diyotu: katot anahtar düğümünde, anot −VOUT\'ta.', mpn: MPN.SS34 });
add('L2', 'L', '100µH', 'IND_12x12', 'PWR', { 1: 'SW_N', 2: 'GND' }, { desc: 'Ters çevirici bobini: anahtar düğümü → sistem GND (datasheet aralığı 68–220 µH).', mpn: 'SRI1207-101M (100 µH, 2.9 A)' });
CP('C25', '220µF/25V', 'CP_8x10.5', 'PWR', 'GND', '-8V', { desc: 'Çıkış kondansatörü: + ucu GND\'de, − ucu −8.12 V\'ta.', mpn: MPN.E220_25 });
C('C23', '100nF', '0603', 'PWR', 'GND', '-8V', { desc: '−8 V HF dekuplajı.', mpn: MPN.C0603_100n });
R('R24', '1k', '0603', 'PWR', 'FB_N', '-8V', { desc: 'FB → IC GND (R1 = 1 kΩ, 1–5 kΩ aralığında).', mpn: MPN.R0603_1k });
R('R25', '5.6k', '0603', 'PWR', 'FB_N', 'GND', { desc: 'FB → sistem GND (R2). VOUT = −1.23·(1+5.6/1) = −8.12 V.', mpn: MPN.R0603_5k6 });
add('L1', 'L', '22µH', 'IND_4x4', 'PWR', { 1: '-8V', 2: '-8VF' }, { desc: 'LC son filtre bobini (fc = 3.4 kHz).', mpn: 'KCD43-220M (22 µH, 0.92 A)' });
CP('C29', '100µF/35V', 'CP_6.3x7.7', 'PWR', 'GND', '-8VF', { desc: 'LC filtre kondansatörü (+ ucu GND).', mpn: MPN.E100_35 });
C('C26', '100nF', '0603', 'PWR', 'GND', '-8VF', { desc: '−8VF HF dekuplajı.', mpn: MPN.C0603_100n });
C('C81', '4.7µF/50V', '0805', 'PWR', 'GND', '-8VF', { desc: 'LC filtre HF kondansatörü: elektrolitiğin ESR\'si (≤1.86 Ω) yüzünden 150 kHz\'te zayıflatma −21 dB\'de kalıyordu.', mpn: MPN.C0805_4u7, chg: 'YENİ — 150 kHz\'te filtre zayıflatmasını ≈ −21 dB\'den ≈ −45 dB\'ye çıkarır.' });
add('U16', 'MC79M05', 'MC79M05CDT', 'DPAK', 'PWR', { 2: '-8VF', 1: 'GND', 3: '-5V' },
  { desc: '−5 V: yalnız OPA141 V− ve LMH7322 VEE (≈45 mA). DPAK tab = IN (−8 V).', mpn: 'onsemi MC79M05CDTRKG', rating: 'kayıp ≈0.14 W' });
add('D13', 'DS', 'B5819W', 'SOD123', 'PWR', { 1: '-5V', 2: '-8VF' }, { desc: '79M05 koruma diyotu: anot IN, katot OUT (giriş GND\'ye kısa devre olursa çıkışı korur).', mpn: MPN.B5819W });
add('D14', 'DS', 'B5819W', 'SOD123', 'PWR', { 1: 'GND', 2: '-8VF' }, { desc: '79M05 giriş ters polarite kenetleme (IN, GND\'nin üstüne çıkamaz).', mpn: MPN.B5819W });
add('D15', 'DS', 'B5819W', 'SOD123', 'PWR', { 1: 'GND', 2: '-5V' }, { desc: '79M05 çıkış kenetleme: +5 V, −5 V\'tan önce gelince çıkışın GND üstüne çekilmesini önler (onsemi önerisi).', mpn: MPN.B5819W });
CP('C59', '100µF/35V', 'CP_6.3x7.7', 'PWR', 'GND', '-5V', { desc: '79M05 çıkış kondansatörü (+ ucu GND).', mpn: MPN.E100_35 });
C('C30', '100nF', '0603', 'PWR', 'GND', '-5V', { desc: '−5 V HF dekuplajı.', mpn: MPN.C0603_100n });
add('LED3', 'LED', 'YEŞİL', '0603_LED', 'PWR', { 2: 'GND', 1: 'LED3_K' }, { desc: '−5 V gösterge LED\'i (anot GND, katot → R46 → −5 V).', mpn: MPN.LEDG, was: 'KT-0603W (beyaz)', chg: 'Excel\'deki yeşil LED.' });
R('R46', '2.2k', '0603', 'PWR', 'LED3_K', '-5V', { desc: 'LED3 akım direnci (≈1 mA).', mpn: MPN.R0603_2k2 });
// kaldırılanlar (güç)
gone('U4', 'AZ1117CH-3.3 (RF 3.3 V rayı, 5.73 V girişli)', '≈1 W kayıp, TJ 125–140 °C. Görevini TO-263 kılıflı LM1085 (U25) devraldı.');
gone('C8', '100 nF (U4 girişi)', 'U4 kaldırıldı.');
gone('C67', '10 µF (U4 girişi)', 'U4 kaldırıldı.');
gone('C9', '100 nF (U4 çıkışı)', 'U4 kaldırıldı (+3V3 dekuplajı C63/C68 ve entegre yanındaki kondansatörlerle).');
gone('C70', '22 µF (U4 çıkışı)', 'U4 kaldırıldı.');
gone('D10', 'B5819W (U4 koruması)', 'U4 kaldırıldı (LM1085 koruması D6).');

// ============================================================================
// SAYFA 2 — RF GİRİŞ & ÖRNEKLEYİCİ
// ============================================================================
add('RF5', 'SMA', 'RF IN', 'SMA_EDGE', 'FRONT', { 1: 'RF_IN', 2: 'GND' },
  { desc: 'RF giriş, 50 Ω. Tam ölçek ±6.144 V (π-zayıflatıcı ÷3 → karşılaştırıcıda ±2.048 V).', mpn: 'SMA dişi kenar (end-launch) 180° (Kinghelm KH-SMA-KE8-G eşdeğeri)' });
R('R70', '200Ω 1/4W', '0603', 'FRONT', 'RF_IN', 'GND', { desc: 'π giriş şöntü (2×200 Ω ∥ = 100 Ω). Tam ölçek DC\'de 189 mW (%75), sinüste 94 mW (%38).', mpn: 'PS03W4F2000T5E (200 Ω %1 1/4 W, 0603) — Excel dışı, aynı seri',
  was: '120 Ω (R70 ∥ R71 = 60 Ω şönt, 10× zayıflatıcı)', chg: '9.54 dB (÷3) π: Rşönt = 50·(K+1)/(K−1) = 100 Ω. Excel\'de 100 Ω yükü taşıyan (0.377 W) tek parça yok → iki adet 1/4 W 200 Ω paralel.' });
R('R71', '200Ω 1/4W', '0603', 'FRONT', 'RF_IN', 'GND', { desc: 'π giriş şöntü (R70 ile paralel).', mpn: 'PS03W4F2000T5E (200 Ω %1 1/4 W)', was: '120 Ω', chg: 'R70 ile aynı.' });
R('R74', '33Ω 1/3W', '0805', 'FRONT', 'RF_IN', 'RF_MID', { desc: 'π seri kolu 1/2 (R74 + R78 = 66 Ω). Tam ölçek DC\'de 126 mW (%38).', mpn: MPN.R0805_33W,
  was: '240 Ω', chg: 'Rseri = 50·(K²−1)/(2K) = 66.67 Ω → 2 × 33 Ω 1/3 W (0805). Gerçek: Zin = 49.75 Ω, zayıflatma 9.51 dB.' });
R('R78', '33Ω 1/3W', '0805', 'FRONT', 'RF_MID', 'RF_ATT', { desc: 'π seri kolu 2/2.', mpn: MPN.R0805_33W, chg: 'YENİ (R74 ile seri)' });
R('R72', '100Ω 1%', '0603', 'FRONT', 'RF_ATT', 'GND', { desc: 'π çıkış şöntü (100 Ω). Tam ölçek DC\'de 42 mW (%42).', mpn: MPN.R0603_100, was: '120 Ω (R72 ∥ R73)', chg: 'π çıkış şöntü = 100 Ω.' });
R('R75', '100Ω 1%', '0603', 'FRONT', 'RF_ATT', 'GND', { desc: '50 Ω hat sonlandırma (R75 ∥ R76) — LMH7322 INA+ pinine en yakın. 21–42 mW.', mpn: MPN.R0603_100 });
R('R76', '100Ω 1%', '0603', 'FRONT', 'RF_ATT', 'GND', { desc: '50 Ω hat sonlandırma (R75 ile paralel).', mpn: MPN.R0603_100 });
gone('R73', '120 Ω (eski çıkış şöntünün yarısı)', 'π çıkış şöntü tek 100 Ω (R72) oldu.');

add('U18', 'LMH7322', 'LMH7322SQ', 'WQFN24_4x4', 'FRONT', {
  8: 'RF_ATT', 7: 'VTH', 2: 'LE', 3: 'LE_N', 6: null, 9: null,
  11: 'INBP', 12: 'INBN', 17: 'LEBP', 16: 'LEBN', 13: null, 10: null,
  23: 'CMP_P', 24: 'CMP_N', 20: null, 19: null,
  5: '+5V', 14: '+5V', 1: '+3V3', 22: '+3V3', 18: '+3V3', 21: '+3V3', 4: '-5V', 15: '-5V', 25: '-5V',
}, { desc: 'Örnekleme kapısı: 700 ps karşılaştırıcı + kilit (latch). LE yükselen kenarında örnekler, LE yüksekken tutar. A kanalı kullanılır.', mpn: 'TI LMH7322SQ/NOPB',
  rating: 'tsLE 95 ps, thLE 29 ps, tPD_LE 893 ps, VRI −5.2…+3.0 V, VRID ±1 V',
  chg: 'LEA ↔ LEA̅ yer değiştirdi (LEA ← EP195 Q, LEA̅ ← EP195 Q̅). Ayrıntı: zamanlama analizi. INB− artık 10 kΩ ile GND\'de, INB+ ≈ +0.157 V (giriş aralığı içinde).' });
C('C34', '100nF', '0603', 'FRONT', '+3V3', 'GND', { desc: 'VCCOA (pin 1) ' + DEC, mpn: MPN.C0603_100n });
C('C79', '100nF', '0603', 'FRONT', '+3V3', 'GND', { desc: 'VCCOA (pin 22) ' + DEC, mpn: MPN.C0603_100n });
C('C35', '100nF', '0603', 'FRONT', '+3V3', 'GND', { desc: 'VCCOB (pin 21) ' + DEC, mpn: MPN.C0603_100n });
C('C80', '100nF', '0603', 'FRONT', '+3V3', 'GND', { desc: 'VCCOB (pin 18) ' + DEC, mpn: MPN.C0603_100n });
C('C36', '100nF', '0603', 'FRONT', '+5V', 'GND', { desc: 'VCCIA/VCCIB ' + DEC, mpn: MPN.C0603_100n });
C('C37', '1µF', '0603', 'FRONT', '+5V', 'GND', { desc: 'VCCI toplu dekuplaj.', mpn: MPN.C0603_1u });
C('C39', '100nF', '0603', 'FRONT', '-5V', 'GND', { desc: 'VEEA/VEEB ' + DEC, mpn: MPN.C0603_100n });
C('C38', '1µF', '0603', 'FRONT', '-5V', 'GND', { desc: 'VEE toplu dekuplaj.', mpn: MPN.C0603_1u });
gone('R37', '10 kΩ (RHYSA–RHREFA histerezis direnci)', 'Kaldırıldı: TI datasheet s.23 — histerezis istenmiyorsa RHYS açık bırakılır (RHREF içeride VEE’ye bağlı). 10 kΩ ≈ 9–12 mV histerezis örnekleyicide eşiği önceki karara bağlı olarak ±5 mV kaydırıyordu; ayrıca pin 6/9 çevresindeki yer LE/VTH/VCCI kaçışlarına gerekli.');R('R66', '1k', '0603', 'FRONT', 'INBP', 'GND', { desc: 'B kanalı INB+ bölücü alt direnci → INB+ = 3.365·1/21 = +0.16 V.', mpn: MPN.R0603_1k, was: '10 kΩ → GND', chg: 'Kullanılmayan kanalın girişleri tanımlı ve küçük bir farkla (+0.16 V, |fark| < 1 V) sabitlenir.' });
R('R79', '20k', '0603', 'FRONT', 'INBP', '+3V3', { desc: 'B kanalı INB+ bölücü üst direnci.', mpn: MPN.R0603_20k, chg: 'YENİ' });
R('R67', '10k', '0603', 'FRONT', 'INBN', 'GND', { desc: 'B kanalı INB− → GND.', mpn: MPN.R0603_10k, was: '10 kΩ → 3.3 V', chg: 'INB− = 3.3 V, giriş aralığının (VCCI−2 = +3.0 V) dışındaydı; ayrıca fark 3.3 V → giriş kenetleme diyotları iletir.' });
R('R38', '10k', '0603', 'FRONT', 'LEBP', '+3V3', { desc: 'B kanalı LEB → VCCO (tut).', mpn: MPN.R0603_10k });
R('R39', '10k', '0603', 'FRONT', 'LEBN', 'GND', { desc: 'B kanalı LEB̅ → GND.', mpn: MPN.R0603_10k });
// LE Thevenin (alıcıda: U18 pin 2/3 dibinde) — 130/82 = 50.3 Ω @ 1.276 V
R('R30', '130Ω 1%', '0603', 'FRONT', 'LE', '+3V3', { desc: 'LE (U18 pin 2) Thevenin üst: 130 ∥ 82 = 50.3 Ω @ 1.276 V (≈ VCC−2 V).', mpn: MPN.R0603_130 });
R('R31', '82Ω', '0805', 'FRONT', 'LE', 'GND', { desc: 'LE Thevenin alt (VOH 2.405 V\'ta 70 mW → 0805 1/8 W).', mpn: MPN.R0805_82, chg: 'Paket 0805 (0603 1/10 W\'ta %71 yük).' });
R('R32', '130Ω 1%', '0603', 'FRONT', 'LE_N', '+3V3', { desc: 'LE̅ (U18 pin 3) Thevenin üst.', mpn: MPN.R0603_130 });
R('R33', '82Ω', '0805', 'FRONT', 'LE_N', 'GND', { desc: 'LE̅ Thevenin alt.', mpn: MPN.R0805_82, chg: 'Paket 0805.' });
// LMH7322 çıkış Thevenin (EPT21 girişinde)
R('R42', '130Ω 1%', '0603', 'FRONT', 'CMP_P', '+3V3', { desc: 'QA → EPT21 D Thevenin üst (alıcı U19 yanında).', mpn: MPN.R0603_130 });
R('R43', '82Ω', '0805', 'FRONT', 'CMP_P', 'GND', { desc: 'QA Thevenin alt.', mpn: MPN.R0805_82, chg: 'Paket 0805.' });
R('R40', '130Ω 1%', '0603', 'FRONT', 'CMP_N', '+3V3', { desc: 'QA̅ → EPT21 D̅ Thevenin üst.', mpn: MPN.R0603_130 });
R('R41', '82Ω', '0805', 'FRONT', 'CMP_N', 'GND', { desc: 'QA̅ Thevenin alt.', mpn: MPN.R0805_82, chg: 'Paket 0805.' });

// ============================================================================
// SAYFA 3 — EŞİK (DAC) ÜRETECİ
// ============================================================================
add('U9', 'MCP1501', 'MCP1501-20E/SN', 'SOIC8', 'THR', { 1: '+3V3', 3: '+3V3', 7: 'VREF', 8: 'VREF', 2: 'GND', 4: 'GND', 5: 'GND', 6: 'GND' },
  { desc: '2.048 V hassas referans (DAC VREF + OPA141 ofset bölücüsü).', mpn: 'Microchip MCP1501-20E/SN', rating: '±%0.08, 50 ppm/°C' });
C('C71', '2.2µF', '0603', 'THR', '+3V3', 'GND', { desc: 'MCP1501 VDD dekuplajı (datasheet 2.2 µF).', mpn: MPN.C0603_2u2 });
C('C16', '100nF', '0603', 'THR', '+3V3', 'GND', { desc: 'MCP1501 VDD HF dekuplajı.', mpn: MPN.C0603_100n });
C('C14', '330pF', '0603', 'THR', 'VREF', 'GND', { desc: 'MCP1501 çıkış kondansatörü (datasheet: 0–1 nF; seri dirençsiz ≤ 10 nF).', mpn: MPN.C0603_330p });
add('U10', 'MCP4921', 'MCP4921-E/SN', 'SOIC8', 'THR', { 2: 'DAC_CS', 3: 'DAC_SCK', 4: 'DAC_SDI', 5: 'DAC_LDAC', 6: 'VREF', 8: 'VDAC', 1: '+3V3', 7: 'GND' },
  { desc: '12-bit DAC, GA=1 → 0…2.0475 V (0.5 mV/LSB). Yazılımsal SPI (RB0–RB2), LDAC̅ = RC5.', mpn: 'Microchip MCP4921-E/SN', rating: 'Komut 0x3000|D (bit15 = 0!)' });
C('C17', '10µF/10V', '0603', 'THR', '+3V3', 'GND', { desc: 'DAC VDD toplu dekuplaj.', mpn: MPN.C0603_10u });
C('C18', '100nF', '0603', 'THR', '+3V3', 'GND', { desc: 'DAC VDD ' + DEC, mpn: MPN.C0603_100n });
add('U17', 'OPA141', 'OPA141AID', 'SOIC8', 'THR', { 2: 'OPA_INN', 3: 'OPA_INP', 6: 'OPA_OUT', 7: '+5V', 4: '-5V', 1: null, 5: null, 8: null },
  { desc: 'Eşik sürücüsü: VTH = 2.048 − 2·VDAC (−2.048 … +2.048 V). Çift geri besleme: DC (R27+R80) VTH düğümünden, AC (C31) op-amp çıkışından.', mpn: 'TI OPA141AIDR',
    chg: 'DC geri besleme R36 sonrası VTH düğümünden alınır: LMH7322 giriş kenetleme akımı (|fark| > 1.3 V iken mA mertebesi) R36\'da IR hatası yaratıyordu (≈0.1–0.4 V); şimdi döngü içinde düzeltilir.' });
C('C33', '100nF', '0603', 'THR', '+5V', 'GND', { desc: 'OPA141 V+ ' + DEC, mpn: MPN.C0603_100n });
C('C32', '100nF', '0603', 'THR', '-5V', 'GND', { desc: 'OPA141 V− ' + DEC, mpn: MPN.C0603_100n });
R('R26', '10k 1%', '0805', 'THR', 'VDAC', 'OPA_INN', { desc: 'Rin (VDAC → −IN).', mpn: MPN.R0805_10k, was: '10 kΩ %5', chg: '%1 (Excel 0805 10 kΩ %1): kazanç/ofset hatası ±%10 → ±%2.' });
R('R27', '10k 1%', '0805', 'THR', 'VTH', 'FB_MID', { desc: 'Rf 1/2 (VTH → FB_MID). Rf = R27 + R80 = 20 kΩ → kazanç −2.', mpn: MPN.R0805_10k,
  was: '20 kΩ %5, op-amp çıkışından', chg: '20 kΩ = 2 × 10 kΩ %1; geri besleme R36 sonrası VTH düğümünden (çift geri besleme).' });
R('R80', '10k 1%', '0805', 'THR', 'FB_MID', 'OPA_INN', { desc: 'Rf 2/2.', mpn: MPN.R0805_10k, chg: 'YENİ (R27 ile seri)' });
C('C31', '100pF C0G', '0603', 'THR', 'OPA_OUT', 'OPA_INN', { desc: 'AC geri besleme Cf (op-amp çıkışından). Benzetim (OPA141 GBW 10 MHz, Ro 40–150 Ω, Riso 100 Ω, CL 10 nF): faz payı ≈ 90°, kapalı döngüde tepe yok, −3 dB ≈ 110 kHz, 12-bit yerleşme ≈ 13 µs.', mpn: MPN.C0603_100p });
R('R28', '10k 1%', '0805', 'THR', 'VREF', 'REF_MID', { desc: '+IN bölücü üst 1/2 (R28 + R81 = 20 kΩ).', mpn: MPN.R0805_10k, was: '20 kΩ %5', chg: '2 × 10 kΩ %1.' });
R('R81', '10k 1%', '0805', 'THR', 'REF_MID', 'OPA_INP', { desc: '+IN bölücü üst 2/2.', mpn: MPN.R0805_10k, chg: 'YENİ (R28 ile seri)' });
R('R29', '10k 1%', '0805', 'THR', 'OPA_INP', 'GND', { desc: '+IN bölücü alt: V+ = 2.048·10/30 = 0.6827 V (OPA141 ortak mod −5.1…+1.5 V içinde).', mpn: MPN.R0805_10k, was: '10 kΩ %5', chg: '%1.' });
R('R36', '100Ω', '0603', 'THR', 'OPA_OUT', 'VTH', { desc: 'Riso: op-amp\'ı 10 nF yükten yalıtır.', mpn: MPN.R0603_100 });
C('C40', '10nF', '0603', 'THR', 'VTH', 'GND', { desc: 'Eşik düğümü HF kondansatörü — LMH7322 INA− (pin 7) dibinde (geri tepme/kickback emici).', mpn: MPN.C0603_10n });
TP('TP25', 'THR', 'VTH');

// ============================================================================
// SAYFA 4 — SAAT & GECİKME HATTI
// ============================================================================
add('RF3', 'SMA', 'TRIGGER IN', 'SMA_EDGE', 'CLK', { 1: 'TRIG_IN', 2: 'GND' }, { desc: 'Harici tetik/saat girişi (LVCMOS/TTL, ≤ 18 MHz en kötü durum). Yüksek empedanslı.', mpn: 'SMA dişi kenar 180°' });
R('R82', '220Ω', '0603', 'CLK', 'TRIG_IN', 'TRIG_A', { desc: 'Tetik girişi seri koruma: −5 V\'luk bir girişte kenetleme akımını 20 mA ile sınırlar (LVC1G17 IIK ≤ 50 mA). 220 Ω · 4.5 pF = 1 ns.', mpn: MPN.R0603_220,
  chg: 'YENİ — SMA doğrudan LVC1G17 girişine bağlıydı (koruma yok).' });
R('R83', '10k', '0603', 'CLK', 'TRIG_A', 'GND', { desc: 'Tetik girişi açıkken tanımlı LOW (gürültüyle yanlış tetiği önler).', mpn: MPN.R0603_10k, chg: 'YENİ' });
TP('TP5', 'CLK', 'TRIG_A');
add('U1', 'LVC1G17', 'SN74LVC1G17DBV', 'SOT23_5', 'CLK', { 2: 'TRIG_A', 4: 'TRIG_Y', 5: '+3V3D', 3: 'GND', 1: null },
  { desc: 'Schmitt tampon: tetik kenarlarını keskinleştirir (VT+ 1.48–1.92 V).', mpn: 'TI SN74LVC1G17DBVR' });
C('C46', '100nF', '0603', 'CLK', '+3V3D', 'GND', { desc: 'U1 ' + DEC, mpn: MPN.C0603_100n });
R('R77', '27Ω', '0603', 'CLK', 'TRIG_Y', 'CLK0', { desc: 'Kaynak sonlandırma (≈ 50 Ω − Zout).', mpn: MPN.R0603_27 });
TP('TP6', 'CLK', 'CLK0');
add('U2', 'SI53361', 'Si53361-B-GM', 'QFN16_3x3', 'CLK', {
  5: 'CLK0', 7: 'CLK1', 8: 'CLKSEL', 6: '+3V3',
  13: 'CKO5', 14: 'CKO4', 15: 'CKO3', 11: 'CKO6', 10: 'CKO7', 16: 'Q2_S', 2: 'Q1_S', 3: 'Q0_S',
  4: '+3V3', 12: '+3V3', 1: 'GND', 9: 'GND', 17: 'GND',
}, { desc: '2:1 MUX + 1:8 LVCMOS dağıtıcı. CLK0 = harici tetik, CLK1 = PIC CLKOUT (RA6). CLK_SEL = RE2 (L → tetik).', mpn: 'Skyworks Si53361-B-GM',
  chg: 'CLK1 artık RA6/CLKOUT\'tan (RC0\'da saat çıkışı yok). Çıkış ataması PCB geometrisine göre yeniden yapıldı (8 çıkış aynı saatin kopyası): CLK OUT ← Q3–Q7 (aynı köşe), LVELT20 ← Q2, DFF saati ← Q1, PIC RC0/T1CKI ← Q0 (RB4 yerine). Tüm sürücü çıkışlarında 33 Ω seri direnç (datasheet Rs = 33 Ω).' });
C('C49', '1µF', '0603', 'CLK', '+3V3', 'GND', { desc: 'Si53361 VDD (pin 4) — datasheet 1.0 µF, pine en yakın.', mpn: MPN.C0603_1u });
C('C50', '10nF', '0603', 'CLK', '+3V3', 'GND', { desc: 'Si53361 VDD HF.', mpn: MPN.C0603_10n });
C('C47', '1µF', '0603', 'CLK', '+3V3', 'GND', { desc: 'Si53361 VDDO (pin 12) — datasheet 1.0 µF.', mpn: MPN.C0603_1u });
C('C48', '10nF', '0603', 'CLK', '+3V3', 'GND', { desc: 'Si53361 VDDO HF.', mpn: MPN.C0603_10n });
R('R2', '220Ω', '0603', 'CLK', 'CKO5', 'CLKOUT', { desc: 'CLK OUT birleştirici (Q5). 5 × (220+≈17) Ω ∥ ≈ 47 Ω kaynak; 50 Ω yükte ≈1.7 Vpp.', mpn: MPN.R0603_220 });
R('R3', '220Ω', '0603', 'CLK', 'CKO4', 'CLKOUT', { desc: 'CLK OUT birleştirici (Q4).', mpn: MPN.R0603_220 });
R('R4', '220Ω', '0603', 'CLK', 'CKO3', 'CLKOUT', { desc: 'CLK OUT birleştirici (Q3).', mpn: MPN.R0603_220 });
R('R5', '220Ω', '0603', 'CLK', 'CKO6', 'CLKOUT', { desc: 'CLK OUT birleştirici (Q6).', mpn: MPN.R0603_220 });
R('R6', '220Ω', '0603', 'CLK', 'CKO7', 'CLKOUT', { desc: 'CLK OUT birleştirici (Q7).', mpn: MPN.R0603_220 });
TP('TP4', 'CLK', 'CLKOUT');
add('RF4', 'SMA', 'CLOCK OUT', 'SMA_EDGE', 'CLK', { 1: 'CLKOUT', 2: 'GND' }, { desc: 'Ölçülen devreyi (DUT) süren saat çıkışı (seçili saat ile aynı faz).', mpn: 'SMA dişi kenar 180°' });
R('R90', '33Ω', '0603', 'CLK', 'Q1_S', 'COMP_CLK', { desc: 'Q1 → COMP_CLK kaynak sonlandırma (datasheet Rs = 33 Ω).', mpn: MPN.R0603_33, chg: 'YENİ' });
TP('TP18', 'CLK', 'COMP_CLK');
R('R7', '33Ω', '0603', 'CLK', 'Q2_S', 'ELT_D', { desc: 'Q2 → LVELT20 kaynak sonlandırma.', was: 'Q4 → R7', chg: 'Çıkış ataması: Q2.', mpn: MPN.R0603_33 });
TP('TP3', 'CLK', 'ELT_D');
R('R91', '33Ω', '0603', 'CLK', 'Q0_S', 'T1CKI', { desc: 'Q0 → PIC RC0/T1CKI kaynak sonlandırma.', mpn: MPN.R0603_33, chg: 'YENİ' });
add('U3', 'MC100LVELT20', 'MC100LVELT20', 'SOIC8', 'CLK', { 7: 'ELT_D', 2: 'DLY_IN', 3: 'DLY_INN', 8: '+3V3', 5: 'GND', 1: null, 4: null, 6: null },
  { desc: 'LVCMOS → LVPECL çevirici (gecikme hattını diferansiyel sürer).', mpn: 'onsemi MC100LVELT20DR2G', rating: 'tPD 0.30–0.45 ns' });
C('C51', '100nF', '0603', 'CLK', '+3V3', 'GND', { desc: 'U3 ' + DEC, mpn: MPN.C0603_100n });
R('R9', '130Ω 1%', '0603', 'CLK', 'DLY_IN', '+3V3', { desc: 'EP195 IN Thevenin üst (alıcı U8 yanında). Datasheet Fig. 9-1 ile aynı.', mpn: MPN.R0603_130 });
R('R8', '82Ω', '0805', 'CLK', 'DLY_IN', 'GND', { desc: 'EP195 IN Thevenin alt.', mpn: MPN.R0805_82, chg: 'Paket 0805 (70 mW).' });
R('R10', '130Ω 1%', '0603', 'CLK', 'DLY_INN', '+3V3', { desc: 'EP195 I̅N̅ Thevenin üst.', mpn: MPN.R0603_130 });
R('R11', '82Ω', '0805', 'CLK', 'DLY_INN', 'GND', { desc: 'EP195 I̅N̅ Thevenin alt.', mpn: MPN.R0805_82, chg: 'Paket 0805.' });
add('U8', 'SY100EP195', 'SY100EP195VTG', 'TQFP32_7x7', 'CLK', {
  4: 'DLY_IN', 5: 'DLY_INN',
  23: 'DLY_D0', 25: 'DLY_D1', 26: 'DLY_D2', 27: 'DLY_D3', 29: 'DLY_D4', 30: 'DLY_D5', 31: 'DLY_D6', 32: 'DLY_D7', 1: 'DLY_D8', 2: 'DLY_D9', 3: null,
  10: 'DLY_LEN', 11: 'DLY_SMIN', 12: 'DLY_SMAX', 16: 'DLY_EN',
  21: 'LE', 20: 'LE_N', 15: null, 14: null, 6: null, 7: null, 8: null, 17: null,
  13: '+3V3', 18: '+3V3', 19: '+3V3', 22: '+3V3', 9: 'GND', 24: 'GND', 28: 'GND',
}, { desc: '10-bit programlanabilir gecikme (2.07 + 0…8.69 ns, ≈8.5 ps/adım). Q/Q̅ → LMH7322 LE/LE̅ (örnekleme anı).', mpn: 'Microchip SY100EP195VTG',
  ncOk: { 3: 'D10 → iç 75 kΩ pull-down (yalnız CASCADE’i sürer, DS s.11)', 8: 'VCF açık → D girişleri CMOS eşiği (DS s.12 Tablo 4-3)', 7: 'VEF açık (CMOS modu)', 6: 'VBB kullanılmıyor (DS s.14: açık bırakılır)' },
  rating: 'IEE 150/175 mA, θJA 50 °C/W', chg: 'VCC pinleri 18, 19, 22 yalnız C42/C43\'e bağlıydı (3.3 V\'a değil) → +3V3\'e bağlandı. Q → LEA, Q̅ → LEA̅ (yer değişimi).' });
C('C44', '10nF', '0603', 'CLK', '+3V3', 'GND', { desc: 'EP195 VCC (pin 13) — datasheet 0.1 µF + 0.01 µF.', mpn: MPN.C0603_10n });
C('C45', '100nF', '0603', 'CLK', '+3V3', 'GND', { desc: 'EP195 VCC (pin 13).', mpn: MPN.C0603_100n });
C('C42', '100nF', '0603', 'CLK', '+3V3', 'GND', { desc: 'EP195 VCC (pin 18/19/22, çıkış katı).', mpn: MPN.C0603_100n, chg: 'Bağlı olduğu VCC pinleri artık +3V3\'te.' });
C('C43', '10nF', '0603', 'CLK', '+3V3', 'GND', { desc: 'EP195 VCC (pin 18/19/22) HF.', mpn: MPN.C0603_10n, chg: 'Bağlı olduğu VCC pinleri artık +3V3\'te.' });
gone('R17', '4.7 kΩ (D10 → GND)', 'Kaldırıldı: D10 yalnız CASCADE/C̅A̅S̅C̅A̅D̅E̅ çıkışlarını sürer (datasheet s.11); kaskad kullanılmadığından D10 önemsizdir ve iç 75 kΩ pull-down zaten LOW yapar. Pin kaçışı DLY_IN Thevenin bölgesini tıkıyordu.');
R('R18', '4.7k', '0603', 'CLK', 'DLY_LEN', 'GND', { desc: 'LEN = 0 → D latch şeffaf (kod anında geçerli).', mpn: MPN.R0603_4k7 });
R('R19', '4.7k', '0603', 'CLK', 'DLY_SMIN', 'GND', { desc: 'SETMIN = 0.', mpn: MPN.R0603_4k7 });
R('R20', '4.7k', '0603', 'CLK', 'DLY_SMAX', 'GND', { desc: 'SETMAX = 0.', mpn: MPN.R0603_4k7 });
R('R21', '4.7k', '0603', 'CLK', 'DLY_EN', 'GND', { desc: 'E̅N̅ = 0 → çıkış etkin.', mpn: MPN.R0603_4k7 });

// ============================================================================
// SAYFA 5 — ÖRNEK YAKALAMA
// ============================================================================
add('U19', 'MC100EPT21', 'MC100EPT21', 'SOIC8', 'LOGIC', { 2: 'CMP_P', 3: 'CMP_N', 4: null, 7: 'EPT_Q', 8: '+3V3', 5: 'GND', 1: null, 6: null },
  { desc: 'RSPECL (LMH7322 QA/QA̅) → LVCMOS çevirici.', mpn: 'onsemi MC100EPT21DR2G', rating: 'tPD 0.8–2.95 ns' });
C('C41', '100nF', '0603', 'LOGIC', '+3V3', 'GND', { desc: 'U19 ' + DEC, mpn: MPN.C0603_100n });
R('R52', '22Ω', '0603', 'LOGIC', 'EPT_Q', 'DFF_D', { desc: 'Kaynak sonlandırma (EPT21 → DFF D).', mpn: MPN.R0603_22 });
add('U23', 'LVC1G04', 'SN74LVC1G04DCK', 'SC70_5', 'LOGIC', { 2: 'COMP_CLK', 4: 'DFF_CLK', 5: '+3V3D', 3: 'GND', 1: null },
  { desc: 'Saat tersleyici: DFF, saatin DÜŞEN kenarında (T/2) yakalar — karşılaştırıcı o anda örneği tutmaktadır.', mpn: 'TI SN74LVC1G04DCKR' });
C('C55', '100nF', '0603', 'LOGIC', '+3V3D', 'GND', { desc: 'U23 ' + DEC, mpn: MPN.C0603_100n });
C('C56', '1µF', '0603', 'LOGIC', '+3V3D', 'GND', { desc: 'U23 toplu dekuplaj.', mpn: MPN.C0603_1u });
add('U24', 'LVC1G79', 'SN74LVC1G79DCK', 'SC70_5', 'LOGIC', { 1: 'DFF_D', 2: 'DFF_CLK', 4: 'SAMPLE', 5: '+3V3D', 3: 'GND' },
  { desc: 'Örnek bitini yakalar (yükselen kenar) ve bir saat periyodu boyunca PIC RB3 için tutar.', mpn: 'TI SN74LVC1G79DCKR', rating: 'tsu 1.3 ns, th 1.0 ns' });
C('C57', '100nF', '0603', 'LOGIC', '+3V3D', 'GND', { desc: 'U24 ' + DEC, mpn: MPN.C0603_100n });
C('C58', '1µF', '0603', 'LOGIC', '+3V3D', 'GND', { desc: 'U24 toplu dekuplaj.', mpn: MPN.C0603_1u });

// ============================================================================
// SAYFA 6 — MİKRODENETLEYİCİ & ARAYÜZ
// ============================================================================
add('U6', 'PIC16F1939', 'PIC16F1939-I/PT', 'TQFP44', 'MCU', {
  18: 'MCLR', 30: 'OSC_IN', 31: 'CLKOUT_MCU',
  19: 'POT1', 20: 'POT2', 21: null, 22: null, 23: 'LED5_A', 24: null,
  25: 'DLY_D8', 26: 'DLY_D9', 27: 'CLKSEL',
  32: 'T1CKI', 35: 'OLED_RES_MCU', 36: null, 37: 'SCL', 42: 'SDA', 43: 'DAC_LDAC', 44: 'PIC_TX', 1: 'PIC_RX',
  8: 'DAC_CS', 9: 'DAC_SCK', 10: 'DAC_SDI', 11: 'SAMPLE', 14: null, 15: null, 16: 'PGC', 17: 'PGD',
  38: 'DLY_D0', 39: 'DLY_D1', 40: 'DLY_D2', 41: 'DLY_D3', 2: 'DLY_D4', 3: 'DLY_D5', 4: 'DLY_D6', 5: 'DLY_D7',
  7: '+3V3D', 28: '+3V3D', 6: 'GND', 29: 'GND', 12: null, 13: null, 33: null, 34: null,
}, { desc: 'Kontrol: gecikme kodu (RD0–7, RE0–1), DAC (RB0–2 + RC5), örnek okuma (RB3), saat sayma (RC0/T1CKI), OLED (MSSP I²C), UART, potlar (AN0/AN1).', mpn: 'Microchip PIC16F1939-I/PT',
  rating: 'ECH + 4×PLL: 32 MHz @ 3.3 V', chg: 'RA6/CLKOUT → Si53361 CLK1 (RC0 yerine). RC0/T1CKI ← Si53361 Q5 (RB4 yerine; RB4\'te sayıcı yok). Kullanılmayan pinler (RA2, RA3, RA5, RB4, RB5, RC2) firmware\'de çıkış-LOW yapılmalı.' });
C('C53', '100nF', '0603', 'MCU', '+3V3D', 'GND', { desc: 'PIC VDD (pin 7) ' + DEC, mpn: MPN.C0603_100n });
C('C54', '100nF', '0603', 'MCU', '+3V3D', 'GND', { desc: 'PIC VDD (pin 28) ' + DEC, mpn: MPN.C0603_100n });
add('U20', 'CB3LV', 'CB3LV-3I-8M0000', 'OSC_7x5', 'MCU', { 1: '+3V3D', 3: 'OSC_IN', 4: '+3V3D', 2: 'GND' },
  { desc: '8 MHz HCMOS osilatör → PIC CLKIN (ECH + PLL = 32 MHz).', mpn: 'CTS CB3LV-3I-8M0000', rating: '±50 ppm, 7 mA',
    was: 'EN (pin 1) bağlantısız', chg: 'EN → VDD: datasheet "açık = çıkış" diyor ama iç pull-up değeri belirtilmemiş; gürültülü kartta yanlışlıkla Hi-Z olmasın.' });
C('C52', '10nF', '0603', 'MCU', '+3V3D', 'GND', { desc: 'Osilatör dekuplajı (datasheet CBYPASS ≥ 0.01 µF).', mpn: MPN.C0603_10n });
R('R89', '33Ω', '0603', 'MCU', 'CLKOUT_MCU', 'CLK1', { desc: 'PIC CLKOUT (FOSC/4 = 8 MHz) → Si53361 CLK1 seri sonlandırma.', mpn: MPN.R0603_33, chg: 'YENİ' });
TP('TP19', 'MCU', 'OSC_IN');
TP('TP20', 'MCU', 'T1CKI');
// MPLAB Snap (PG164100) — 1×8, 2.54 mm
add('U11', 'HDR8', 'MPLAB SNAP', 'HDR_1x8', 'MCU', { 1: 'MCLR', 2: '+3V3D', 3: 'GND', 4: 'PGD', 5: 'PGC', 6: null, 7: null, 8: null },
  { desc: 'MPLAB Snap (PG164100) ICSP başlığı: 1 MCLR/VPP, 2 VDD (hedef gerilim algılama), 3 GND, 4 PGD, 5 PGC, 6–8 boş. Snap yalnız LVP programlar (PIC16F1939 LVP=1 fabrika ayarı).', mpn: '1×8 erkek pin başlık 2.54 mm',
    was: '1×5 başlık', chg: 'Snap\'in konnektörü 8 pinli: 1×8 başlık ile pin 1 hizası yanlış takılamaz (pin 1 ▲ işaretli). 1–5 sırası sizinkiyle aynı.' });
R('R44', '10k', '0603', 'MCU', 'MCLR', '+3V3D', { desc: 'MCLR pull-up (Snap kılavuzu: 10 kΩ, kondansatör YOK).', mpn: MPN.R0603_10k });
TP('TP13', 'MCU', 'MCLR');
TP('TP14', 'MCU', 'PGC');
TP('TP15', 'MCU', 'PGD');
// CP2102 HW-598 — 1×5 (modül sırası: 3V3, TXD, RXD, GND, +5V)
add('U22', 'HDR5', 'CP2102 HW-598', 'HDR_1x5', 'MCU', { 1: null, 2: 'UART_TXD', 3: 'UART_RXD', 4: 'GND', 5: null },
  { desc: 'CP2102 USB-TTL (HW-598) başlığı — modülün fiziksel sırası: 1 3V3, 2 TXD, 3 RXD, 4 GND, 5 +5V. Modülün 3V3/+5V çıkışları karta BAĞLANMAZ.', mpn: '1×5 dişi soket 2.54 mm',
    was: '1×3 başlık (1 RX, 2 GND, 3 TX)', chg: 'Modül doğrudan takılabilsin diye pin sırası modülle aynı yapıldı; TXD → RC7 (RX), RXD ← RC6 (TX).' });
R('R51', '1k', '0603', 'MCU', 'UART_TXD', 'PIC_RX', { desc: 'Modül TXD → PIC RX (RC7) seri koruma.', mpn: MPN.R0603_1k });
R('R50', '1k', '0603', 'MCU', 'PIC_TX', 'UART_RXD', { desc: 'PIC TX (RC6) → modül RXD seri koruma.', mpn: MPN.R0603_1k });
TP('TP16', 'MCU', 'UART_RXD');
TP('TP17', 'MCU', 'UART_TXD');
// OLED 2.42" SSD1309 — 1×7 (1 GND, 2 VCC, 3 SCL, 4 SDA, 5 RES, 6 DC, 7 CS)
add('H1', 'HDR7', 'OLED 2.42"', 'HDR_1x7', 'MCU', { 1: 'GND', 2: 'OLED_VCC', 3: 'OLED_SCL', 4: 'OLED_SDA', 5: 'OLED_RES', 6: 'GND', 7: 'GND' },
  { desc: '2.42" 128×64 SSD1309 OLED (I²C modu, adres 0x3C): 1 GND, 2 VCC, 3 SCK/SCL, 4 SDA, 5 RES, 6 DC = GND, 7 CS = GND.', mpn: '1×7 dişi soket 2.54 mm' });
add('L3', 'FB', 'BLM18AG102', '0603', 'MCU', { 1: '+3V3D', 2: 'OLED_VCC' }, { desc: 'OLED besleme ferriti (dijital gürültü ayrımı).', mpn: 'Murata BLM18AG102SN1D' });
C('C72', '100nF', '0603', 'MCU', 'OLED_VCC', 'GND', { desc: 'OLED VCC dekuplajı.', mpn: MPN.C0603_100n });
C('C73', '4.7µF', '0603', 'MCU', 'OLED_VCC', 'GND', { desc: 'OLED VCC toplu dekuplaj.', mpn: MPN.C0603_4u7 });
R('R55', '4.7k', '0603', 'MCU', 'SCL', '+3V3D', { desc: 'I²C SCL pull-up.', mpn: MPN.R0603_4k7 });
R('R56', '4.7k', '0603', 'MCU', 'SDA', '+3V3D', { desc: 'I²C SDA pull-up.', mpn: MPN.R0603_4k7 });
R('R58', '100Ω', '0603', 'MCU', 'SCL', 'OLED_SCL', { desc: 'SCL seri koruma.', mpn: MPN.R0603_100 });
R('R57', '100Ω', '0603', 'MCU', 'SDA', 'OLED_SDA', { desc: 'SDA seri koruma.', mpn: MPN.R0603_100 });
R('R84', '220Ω', '0603', 'MCU', 'OLED_RES_MCU', 'OLED_RES', { desc: 'RES seri direnç: RC1, 200 nF\'ı (C74 + modüldeki 100 nF) doğrudan boşaltmasın.', mpn: MPN.R0603_220, chg: 'YENİ' });
R('R59', '10k', '0603', 'MCU', 'OLED_RES', '+3V3D', { desc: 'RES pull-up.', mpn: MPN.R0603_10k });
C('C74', '100nF', '0603', 'MCU', 'OLED_RES', 'GND', { desc: 'RES açılış gecikmesi (≥3 µs LOW).', mpn: MPN.C0603_100n });
// potansiyometreler
add('U26', 'POT', 'B10K SEC/DIV', 'POT_RK09', 'MCU', { 1: '+3V3D', 2: 'POT1_W', 3: 'GND' }, { desc: 'SEC/DIV ayarı (AN0).', mpn: 'B10K 9 mm dikey pot (Excel\'de yok)' });
R('R68', '1k', '0603', 'MCU', 'POT1_W', 'POT1', { desc: 'Pot 1 RC filtre direnci.', mpn: MPN.R0603_1k });
C('C78', '100nF', '0603', 'MCU', 'POT1', 'GND', { desc: 'Pot 1 RC filtre (τ = 0.1 ms) + ADC örnekleme kapasitesi.', mpn: MPN.C0603_100n });
add('U27', 'POT', 'B10K VOLTS/DIV', 'POT_RK09', 'MCU', { 1: '+3V3D', 2: 'POT2_W', 3: 'GND' }, { desc: 'VOLTS/DIV ayarı (AN1).', mpn: 'B10K 9 mm dikey pot (Excel\'de yok)' });
R('R69', '1k', '0603', 'MCU', 'POT2_W', 'POT2', { desc: 'Pot 2 RC filtre direnci.', mpn: MPN.R0603_1k });
C('C77', '100nF', '0603', 'MCU', 'POT2', 'GND', { desc: 'Pot 2 RC filtre.', mpn: MPN.C0603_100n });
add('LED5', 'LED', 'KIRMIZI', '0603_LED', 'MCU', { 2: 'LED5_A', 1: 'LED5_K' }, { desc: 'Durum LED\'i (RA4, aktif yüksek, ≈1.2 mA).', mpn: MPN.LEDR, was: 'KT-0603W (beyaz)', chg: 'Excel\'deki kırmızı LED (beyaz LED 3.3 V GPIO\'dan ≈0.3 mA ile çok sönük).' });
R('R49', '1k', '0603', 'MCU', 'LED5_K', 'GND', { desc: 'LED5 akım direnci.', mpn: MPN.R0603_1k });
// montaj delikleri (kaplamalı, GND)
for (const h of ['SCREW1', 'SCREW2', 'SCREW3', 'SCREW4', 'SCREW5']) add(h, 'MH', 'M3', 'MH_M3', 'MCU', { 1: 'GND' }, { desc: 'M3 montaj deliği — kaplamalı, GND\'ye bağlı (şasi/ekran sürekliliği).', mpn: 'M3 vida + aralayıcı', bom: false, was: 'Bağlantısız', chg: 'GND\'ye bağlandı (RF kartında kasa/ekran sürekliliği ve ESD yolu).' });

// ============================================================================
// NET SINIFLARI ve AÇIKLAMALARI
// ============================================================================
export const NETCLASS = {
  RF50: { name: '50 Ω kontrollü empedans', color: '#ff7a45' },
  FAST: { name: 'Hızlı CMOS (LVCMOS)', color: '#b48cff' },
  ANA: { name: 'Hassas analog', color: '#4cd97b' },
  DIG: { name: 'Dijital (yavaş)', color: '#4da3ff' },
  PWR: { name: 'Güç', color: '#ffb547' },
  PWRHI: { name: 'Güç (yüksek akım/anahtarlama)', color: '#ff9f1c' },
  NEG: { name: 'Negatif güç', color: '#ff5f8a' },
  GND: { name: 'Toprak', color: '#8b96a5' },
};
const N = (cls, std, desc, extra = {}) => ({ cls, std, desc, ...extra });
export const NETINFO = {
  GND: N('GND', '0 V', 'Sistem toprağı: iki katta dökülmüş bakır + dikiş viaları. Alt kat kesintisiz referans düzlem.'),
  VIN_RAW: N('PWRHI', '12 V', 'Klemens girişi (PTC öncesi).', { imax: 1.0 }),
  '+12V': N('PWRHI', '12 V', 'PTC + TVS sonrası korumalı giriş: U29, U14, U12.', { imax: 1.0 }),
  SW_P: N('PWRHI', '150 kHz anahtarlama', 'U29 anahtar düğümü (0 ↔ 12 V) — bakır alanı küçük (EMI).', { imax: 1.5 }),
  '+5V0': N('PWRHI', '+5.08 V (dalgalı)', 'U29 çıkışı.', { imax: 1.0 }),
  '+5V0F': N('PWR', '+5.08 V (filtreli)', 'LC sonrası: LM1085 (+3V3) ve AZ1117 (+3V3D) girişi.', { imax: 0.8 }),
  FB_P: N('ANA', '1.23 V', 'U29 geri besleme düğümü (kısa tut).'), FB_P2: N('ANA', 'DC', 'U29 geri besleme ara düğüm.'),
  ADJ3: N('ANA', '≈2.1 V', 'LM1085 ADJ düğümü.'), ADJ_M: N('ANA', 'DC', 'LM1085 R2 ara düğüm.'),
  '+3V3': N('PWR', '+3.365 V RF/ECL', 'LM1085 çıkışı: Si53361, LVELT20, EP195, LMH7322 VCCO, EPT21, Thevenin\'ler, MCP1501, MCP4921.', { imax: 0.6 }),
  '+3V3D': N('PWR', '+3.3 V dijital', 'AZ1117 çıkışı: PIC, osilatör, OLED, LVC1G17/04/79, potlar.', { imax: 0.2 }),
  '+5V': N('PWR', '+5.0 V analog', 'L78M05: OPA141 V+, LMH7322 VCCI.', { imax: 0.1 }),
  SW_N: N('PWRHI', '150 kHz anahtarlama', 'U14 anahtar düğümü (+12 V ↔ −8.6 V).', { imax: 1.0 }),
  FB_N: N('ANA', '1.23 V (IC GND\'ye göre)', 'U14 geri besleme.'),
  '-8V': N('NEG', '−8.12 V (dalgalı)', 'U14 çıkışı = IC GND (pin 3 + TAB).', { imax: 0.5 }),
  '-8VF': N('NEG', '−8.12 V (filtreli)', 'LC sonrası, MC79M05 girişi.', { imax: 0.2 }),
  '-5V': N('NEG', '−5.0 V', 'LMH7322 VEE + DAP, OPA141 V−.', { imax: 0.2 }),
  RF_IN: N('RF50', 'Analog RF DC–2 GHz, ±6.144 V', 'SMA → π-zayıflatıcı girişi.', { z0: 50 }),
  RF_MID: N('RF50', 'Analog RF', 'π seri kolu ortası (R74–R78).', { z0: 50 }),
  RF_ATT: N('RF50', 'Analog RF ±2.048 V', 'Zayıflatıcı çıkışı → LMH7322 INA+ (pin 8); R75 ∥ R76 = 50 Ω sonlandırma pine en yakın.', { z0: 50, term: 'R75 ∥ R76 @ U18' }),
  VTH: N('ANA', 'DC −2.048…+2.048 V', 'Eşik → LMH7322 INA− (pin 7). 1 LSB = 1 mV (girişte 3 mV).'),
  VDAC: N('ANA', 'DC 0…2.0475 V', 'MCP4921 çıkışı.'), VREF: N('ANA', '2.048 V', 'MCP1501 çıkışı.'),
  OPA_INN: N('ANA', 'DC', 'OPA141 toplama düğümü.'), OPA_INP: N('ANA', '0.683 V', 'OPA141 +IN.'), OPA_OUT: N('ANA', 'DC', 'OPA141 çıkışı (Riso öncesi).'),
  FB_MID: N('ANA', 'DC', 'Rf ara düğümü.'), REF_MID: N('ANA', 'DC', '+IN bölücü ara düğümü.'),
  LE: N('RF50', 'LVPECL (2.28 / 1.48 V)', 'EP195 Q → LMH7322 LEA (pin 2). Örnekleme strobe\'u.', { z0: 50, pair: 'LE_N', term: 'R30/R31 @ U18' }),
  LE_N: N('RF50', 'LVPECL', 'EP195 Q̅ → LMH7322 LEA̅ (pin 3).', { z0: 50, pair: 'LE', term: 'R32/R33 @ U18' }),
  CMP_P: N('RF50', 'RSPECL (2.2 / 1.8 V)', 'LMH7322 QA → EPT21 D.', { z0: 50, pair: 'CMP_N', term: 'R42/R43 @ U19' }),
  CMP_N: N('RF50', 'RSPECL', 'LMH7322 QA̅ → EPT21 D̅.', { z0: 50, pair: 'CMP_P', term: 'R40/R41 @ U19' }),
  DLY_IN: N('RF50', 'LVPECL', 'LVELT20 Q → EP195 IN.', { z0: 50, pair: 'DLY_INN', term: 'R8/R9 @ U8' }),
  DLY_INN: N('RF50', 'LVPECL', 'LVELT20 Q̅ → EP195 I̅N̅.', { z0: 50, pair: 'DLY_IN', term: 'R10/R11 @ U8' }),
  CLKOUT: N('RF50', 'LVCMOS ≈1.7 Vpp (50 Ω yükte)', '5 × 220 Ω birleşimi → CLK OUT SMA.', { z0: 50 }),
  TRIG_IN: N('FAST', 'LVCMOS/TTL', 'Tetik SMA → R82.', { z0: 50 }), TRIG_A: N('FAST', 'LVCMOS', 'LVC1G17 girişi.'), TRIG_Y: N('FAST', 'LVCMOS', 'LVC1G17 çıkışı.'),
  CLK0: N('FAST', 'LVCMOS', 'Tetik → Si53361 CLK0.', { z0: 50 }), CLK1: N('FAST', 'LVCMOS 8 MHz', 'PIC CLKOUT → Si53361 CLK1.', { z0: 50 }),
  CLKOUT_MCU: N('FAST', 'LVCMOS 8 MHz', 'PIC RA6 (FOSC/4).'),
  CKO5: N('FAST', 'LVCMOS', 'Si53361 Q5 → R2.'), CKO4: N('FAST', 'LVCMOS', 'Q4 → R3.'), CKO3: N('FAST', 'LVCMOS', 'Q3 → R4.'), CKO6: N('FAST', 'LVCMOS', 'Q6 → R5.'), CKO7: N('FAST', 'LVCMOS', 'Q7 → R6.'),
  Q2_S: N('FAST', 'LVCMOS', 'Q2 → R7.'), Q1_S: N('FAST', 'LVCMOS', 'Q1 → R90.'), Q0_S: N('FAST', 'LVCMOS', 'Q0 → R91.'),
  COMP_CLK: N('FAST', 'LVCMOS', 'Si53361 Q1 → inverter → DFF saati.', { z0: 50 }),
  ELT_D: N('FAST', 'LVCMOS', 'Si53361 Q2 → LVELT20 D.', { z0: 50 }),
  T1CKI: N('FAST', 'LVCMOS', 'Si53361 Q0 → PIC RC0/T1CKI (saat sayma / senkron).', { z0: 50 }),
  EPT_Q: N('FAST', 'LVCMOS', 'EPT21 Q.'), DFF_D: N('FAST', 'LVCMOS', 'Örnek biti → DFF D.'), DFF_CLK: N('FAST', 'LVCMOS', 'Ters saat → DFF CLK.'),
  SAMPLE: N('DIG', 'LVCMOS', 'DFF Q → PIC RB3.'), CLKSEL: N('DIG', 'LVCMOS', 'PIC RE2 → Si53361 CLK_SEL (L = tetik).'),
  OSC_IN: N('FAST', '8 MHz HCMOS', 'Osilatör → PIC CLKIN (RA7).'),
  DLY_LEN: N('DIG', 'ECL LOW', 'EP195 LEN.'), DLY_SMIN: N('DIG', 'ECL LOW', 'EP195 SETMIN.'), DLY_SMAX: N('DIG', 'ECL LOW', 'EP195 SETMAX.'), DLY_EN: N('DIG', 'ECL LOW', 'EP195 E̅N̅.'),
  INBP: N('ANA', '+0.16 V', 'B kanalı INB+.'), INBN: N('ANA', '0 V', 'B kanalı INB−.'), LEBP: N('DIG', '3.3 V', 'B kanalı LEB.'), LEBN: N('DIG', '0 V', 'B kanalı LEB̅.'),
  DAC_CS: N('DIG', 'SPI', 'DAC CS̅ (RB0).'), DAC_SCK: N('DIG', 'SPI', 'DAC SCK (RB1).'), DAC_SDI: N('DIG', 'SPI', 'DAC SDI (RB2).'), DAC_LDAC: N('DIG', 'LVCMOS', 'DAC LDAC̅ (RC5).'),
  SCL: N('DIG', 'I²C 400 kHz', 'PIC SCL (RC3).'), SDA: N('DIG', 'I²C', 'PIC SDA (RC4).'), OLED_SCL: N('DIG', 'I²C', 'OLED SCL.'), OLED_SDA: N('DIG', 'I²C', 'OLED SDA.'),
  OLED_RES: N('DIG', 'LVCMOS', 'OLED RES̅.'), OLED_RES_MCU: N('DIG', 'LVCMOS', 'PIC RC1 → R84.'), OLED_VCC: N('PWR', '3.3 V', 'Ferrit sonrası OLED beslemesi.'),
  PIC_TX: N('DIG', 'UART 3.3 V', 'PIC TX (RC6).'), PIC_RX: N('DIG', 'UART', 'PIC RX (RC7).'), UART_TXD: N('DIG', 'UART', 'Modül TXD.'), UART_RXD: N('DIG', 'UART', 'Modül RXD.'),
  MCLR: N('DIG', '3.3 V', 'Reset / LVP giriş.'), PGC: N('DIG', 'ICSP', 'RB6.'), PGD: N('DIG', 'ICSP', 'RB7.'),
  POT1: N('ANA', '0–3.3 V', 'AN0.'), POT2: N('ANA', '0–3.3 V', 'AN1.'), POT1_W: N('ANA', '0–3.3 V', 'Pot 1 sürgü.'), POT2_W: N('ANA', '0–3.3 V', 'Pot 2 sürgü.'),
  LED1_K: N('DIG', 'DC', 'LED.'), LED2_K: N('DIG', 'DC', 'LED.'), LED3_K: N('NEG', 'DC', 'LED (−5 V).'), LED4_K: N('DIG', 'DC', 'LED.'), LED5_A: N('DIG', 'DC', 'RA4.'), LED5_K: N('DIG', 'DC', 'LED.'),
};
for (let i = 0; i <= 9; i++) NETINFO['DLY_D' + i] = N('DIG', 'LVCMOS 3.3 V', `Gecikme kodu biti D${i} (PIC ${i < 8 ? 'RD' + i : 'RE' + (i - 8)}).`);

// ============================================================================
// NETLER — bileşenlerden otomatik türetilir
// ============================================================================
export function buildNets(components = COMPONENTS) {
  const nets = new Map();
  for (const c of components) {
    const def = LIB[c.part];
    for (const p of def.pins) {
      const net = c.pins[p.num];
      if (net == null) continue;
      if (!nets.has(net)) nets.set(net, { name: net, nodes: [] });
      nets.get(net).nodes.push({ ref: c.ref, pin: p.num, pinName: p.name, type: p.type });
    }
  }
  return nets;
}
export const NETS = buildNets();
export const compByRef = Object.fromEntries(COMPONENTS.map((c) => [c.ref, c]));
export const netClassOf = (n) => (NETINFO[n]?.cls) || 'DIG';
