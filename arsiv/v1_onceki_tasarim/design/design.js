// ============================================================================
// ETS-2G — TAM DEVRE TANIMI (bileşenler + bağlantılar)
// Tek doğruluk kaynağı: şema, PCB, BOM, doğrulama ve KiCad/EasyEDA çıktısı
// bu dosyadan üretilir.
// ============================================================================
import { LIB } from './library.js';

export const SHEETS = [
  { id: 'PWR', name: 'Güç Kaynağı', desc: 'DC giriş, koruma, +5 V, 2×3.3 V LDO, LM2596 ters çevirici (−9 V), LC filtre, −5 V' },
  { id: 'FRONT', name: 'RF Giriş & Örnekleyici', desc: 'SMA giriş, 9.54 dB π-zayıflatıcı, LMH7322 karşılaştırıcı (örnekleyici)' },
  { id: 'THR', name: 'Eşik (DAC) Üreteci', desc: 'REF3020 2.048 V, MCP4921 12-bit DAC, OPA197 ×2 / −2.048 V kaydırma, kapasitif yük sürücü' },
  { id: 'CLK', name: 'Saat Dağıtımı', desc: 'Harici saat girişi + Schmitt, MC100EPT20 ×2, MC100LVEP14 1:5 fan-out, CLK OUT' },
  { id: 'LOGIC', name: 'Çeviriciler & Yakalama', desc: 'MC100EPT21 ×2, RC gecikme + 74LVC1G14 inverter, 74LVC1G74 D flip-flop' },
  { id: 'MCU', name: 'Mikrodenetleyici & Arayüz', desc: 'PIC18F25K22, 16 MHz kristal, ICSP, USB-TTL, OLED (I²C), enkoder, gerilim izleme' },
];

export const COMPONENTS = [];
const add = (ref, part, value, fp, sheet, pins, info = {}) => {
  if (!LIB[part]) throw new Error('Bilinmeyen parça: ' + part);
  COMPONENTS.push({ ref, part, value, fp, sheet, pins, ...info });
};
// kısa yardımcılar
const R = (ref, val, fp, sheet, a, b, info) => add(ref, 'R', val, fp, sheet, { 1: a, 2: b }, info);
const C = (ref, val, fp, sheet, a, b, info) => add(ref, 'C', val, fp, sheet, { 1: a, 2: b }, info);
const CP = (ref, val, fp, sheet, plus, minus, info) => add(ref, 'CP', val, fp, sheet, { 1: plus, 2: minus }, info);
const TP = (ref, sheet, net, info) => add(ref, 'TP2', 'PROBE', 'TP_PAIR', sheet, { 1: net, 2: 'GND' }, { desc: `Ölçüm noktası: ${net} — hemen yanında osiloskop probu için GND pedi`, ...info });
const DEC = 'Dekuplaj: entegrenin besleme pinine en yakın yere, GND via ile alt düzleme';

// ============================================================================
// SAYFA 1 — GÜÇ KAYNAĞI
// ============================================================================
add('J1', 'DCJACK', 'DC 9–12 V', 'DCJACK_2.1', 'PWR', { 1: 'VIN_RAW', 2: 'GND', 3: 'GND' },
  { desc: 'DC adaptör girişi, 2.1 mm merkez (+). Nominal 9 V (8.5–12 V).', mpn: 'CUI PJ-102AH', why: '9 V adaptörde 7805 kaybı en düşük; 12 V ile de çalışır (ısı hesabı Hesaplamalar sekmesinde).' });
add('F1', 'PTC', '1.1 A hold', '1812', 'PWR', { 1: 'VIN_RAW', 2: 'VIN_F' },
  { desc: 'Kendinden sıfırlanan sigorta (PTC). Kısa devre/aşırı akımda kartı korur.', mpn: 'Bourns MF-MSMF110-2', rating: 'Ihold 1.1 A, Itrip 2.2 A, 16 V' });
add('D1', 'DS', 'SS34', 'SMA_DIODE', 'PWR', { 1: 'VIN', 2: 'VIN_F' },
  { desc: 'Ters polarite koruması (seri Schottky).', mpn: 'SS34 (DO-214AC)', rating: '40 V / 3 A, VF≈0.34 V @0.5 A', why: 'Adaptör ters takılırsa akım akmaz; Schottky düşük düşümlü.' });
add('D2', 'TVS', 'SMBJ15A', 'SMB_DIODE', 'PWR', { 1: 'VIN', 2: 'GND' },
  { desc: 'Giriş aşırı gerilim/ESD bastırma diyodu.', mpn: 'Vishay SMBJ15A', rating: 'VRWM 15 V, VBR 16.7 V, VC 24.4 V @24.6 A' });
CP('C1', '220µF/25V', 'CP_8x10', 'PWR', 'VIN', 'GND', { desc: 'Giriş toplu (bulk) kondansatörü.', mpn: 'Alüminyum elektrolitik, düşük ESR' });
C('C2', '100nF/50V', '0603', 'PWR', 'VIN', 'GND', { desc: 'Giriş HF dekuplajı.' });

add('U1', 'L7805', 'L7805CV', 'TO220_V', 'PWR', { 1: 'VIN', 2: 'GND', 3: '+5V' },
  { desc: '+5 V lineer regülatör. 3.3 V LDO\'ları ve analog +5 V\'u besler.', mpn: 'ST L7805CV + soğutucu (θsa ≤ 15 °C/W)', rating: '1.5 A, dropout 2 V @1 A, RθJC 5 °C/W', why: 'İstenen lineer +5 V regülatörü. TO-220 + soğutucu: ~1.9 W kayıp (9 V girişte).' });
C('C3', '330nF/25V', '0805', 'PWR', 'VIN', 'GND', { desc: 'L7805 giriş kondansatörü (ST: CI = 0.33 µF).' });
C('C4', '10µF/16V', '0805', 'PWR', '+5V', 'GND', { desc: 'L7805 çıkış kondansatörü (geçici yanıt).' });
C('C5', '100nF', '0603', 'PWR', '+5V', 'GND', { desc: 'L7805 çıkış HF dekuplajı.' });
add('FB1', 'FB', '600Ω@100MHz', '0805', 'PWR', { 1: '+5V', 2: '+5VA' },
  { desc: 'Ferrit boncuk: dijital/LDO gürültüsünü analog +5 V\'tan (+5VA) ayırır.', mpn: 'Murata BLM21PG601SN1', rating: '1 A, RDC 0.21 Ω' });
C('C6', '10µF/16V', '0805', 'PWR', '+5VA', 'GND', { desc: '+5VA toplu kondansatör.' });
C('C7', '100nF', '0603', 'PWR', '+5VA', 'GND', { desc: '+5VA HF dekuplaj.' });

add('U2', 'LM1117', 'LM1117-3.3', 'SOT223', 'PWR', { 3: '+5V', 1: 'GND', 2: '+3V3D' },
  { desc: '+3.3 V DİJİTAL hat (PIC, DAC, OLED, LVC lojik).', mpn: 'TI LM1117MPX-3.3', rating: '800 mA, dropout 1.2 V @0.5 A', why: 'Dijital anahtarlama gürültüsünü ECL/RF beslemesinden ayırmak için ayrı LDO.' });
CP('C8', '10µF/16V tant', 'CP_3216', 'PWR', '+5V', 'GND', { desc: 'LM1117 giriş kondansatörü (TI: 10 µF tantal).' });
CP('C9', '10µF/10V tant', 'CP_3216', 'PWR', '+3V3D', 'GND', { desc: 'LM1117 çıkış kondansatörü — KARARLILIK İÇİN ZORUNLU: ≥10 µF, ESR 0.3–22 Ω (tantal).', why: 'Saf seramik (ESR çok düşük) LM1117\'yi osilasyona sokabilir.' });
C('C10', '100nF', '0603', 'PWR', '+3V3D', 'GND', { desc: '+3V3D HF dekuplaj.' });

add('U3', 'LM1117', 'LM1117-3.3', 'SOT223', 'PWR', { 3: '+5V', 1: 'GND', 2: '+3V3RF' },
  { desc: '+3.3 V RF/ECL hat (MC100LVEP14, EPT20/21, LMH7322 VCCO, sonlandırmalar).', mpn: 'TI LM1117MPX-3.3', rating: '800 mA', why: 'ECL Thevenin sonlandırmaları ~0.45 A çeker; dijital hattan bağımsız tutulur.' });
CP('C11', '10µF/16V tant', 'CP_3216', 'PWR', '+5V', 'GND', { desc: 'LM1117 (RF) giriş kondansatörü.' });
CP('C12', '22µF/10V tant', 'CP_3528', 'PWR', '+3V3RF', 'GND', { desc: 'LM1117 (RF) çıkış kondansatörü, ESR 0.3–22 Ω (tantal) — kararlılık için zorunlu.' });
C('C13', '100nF', '0603', 'PWR', '+3V3RF', 'GND', { desc: '+3V3RF HF dekuplaj.' });

// --- LM2596 ters çeviren buck-boost: +VIN → −9 V
add('D3', 'DS', 'SS34', 'SMA_DIODE', 'PWR', { 1: 'VIN_SW', 2: 'VIN' },
  { desc: 'LM2596 giriş izolasyon diyodu (TI Şekil 8-5: D1). Hafif yükte giriş gürültüsünün çıkışa sızmasını önler, kararlılığı artırır.', mpn: 'SS34' });
CP('C14', '220µF/35V', 'CP_8x10', 'PWR', 'VIN_SW', 'VNEG_RAW',
  { desc: 'LM2596 giriş kondansatörü — DİKKAT: VIN ile −VOUT (VNEG_RAW) arasına bağlanır (TI LM2596 Şekil 8-5).', rating: 'Üzerindeki gerilim VIN+|VOUT| ≈ 17.5 V → 35 V', why: 'Ters çeviren modda regülatörün GND pini −9 V\'tadır; giriş akım döngüsü VIN↔−VOUT arasında kapanır.' });
C('C15', '1µF/50V', '1206', 'PWR', 'VIN_SW', 'VNEG_RAW', { desc: 'LM2596 VIN–GND(IC) HF baypas, pinlere en yakın.' });
add('U4', 'LM2596ADJ', 'LM2596S-ADJ', 'TO263_5', 'PWR', { 1: 'VIN_SW', 2: 'SW_N', 3: 'VNEG_RAW', 4: 'FB_N', 5: 'ONOFF_N' },
  { desc: 'Ters çeviren (pozitif→negatif) buck-boost: −9.0 V üretir. 150 kHz.', mpn: 'TI LM2596S-ADJ/NOPB', rating: 'VIN+|VOUT| ≤ 40 V, ICL ≥ 3.4 A, Vref 1.23 V',
    why: 'İstenen negatif gerilim üreteci. −9 V seçildi: L7905C girişi −8…−20 V aralığında spesifiye; −8 V tam sınırda kalırdı.',
    warn: 'TAB = pin3 = VNEG_RAW (−9 V). Tab altındaki bakır GND\'ye DEĞİL −9 V adasına bağlanmalı!' });
add('L1', 'L', '33µH', 'IND_12x12', 'PWR', { 1: 'SW_N', 2: 'GND' },
  { desc: 'Buck-boost enerji depolama bobini (SW → sistem GND).', mpn: 'Bourns SRR1260-330M', rating: '33 µH, Isat ≥ 3 A, ekranlı', why: 'TI: ters çeviren tasarımlar için 33 µH en iyi seçim.' });
add('D4', 'DS', 'SS34', 'SMA_DIODE', 'PWR', { 1: 'SW_N', 2: 'VNEG_RAW' },
  { desc: 'Serbest geçiş (catch) Schottky diyodu: katot SW düğümüne, anot −VOUT\'a.', mpn: 'SS34', rating: 'VR ≥ VIN+|VOUT| = 21 V → 40 V' });
CP('C16', '470µF/25V lowESR', 'CP_8x10', 'PWR', 'GND', 'VNEG_RAW', { desc: 'Çıkış kondansatörü: (+) GND\'ye, (−) −9 V\'a.', rating: 'ESR ≤ 60 mΩ' });
C('C17', '1µF/25V', '0805', 'PWR', 'GND', 'VNEG_RAW', { desc: 'Çıkış HF baypas.' });
add('D5', 'DS', 'SS34', 'SMA_DIODE', 'PWR', { 1: 'GND', 2: 'VNEG_RAW' },
  { desc: 'Açılış koruma diyodu (TI D3): çıkışın açılışta pozitife çekilmesini engeller.', mpn: 'SS34' });
R('R1', '1.00k 1%', '0603', 'PWR', 'FB_N', 'VNEG_RAW', { desc: 'Geri besleme alt direnci: FB → IC GND (−VOUT).' });
R('R2', '6.34k 1%', '0603', 'PWR', 'FB_N', 'GND', { desc: 'Geri besleme üst direnci: FB → sistem GND. |VOUT| = 1.23·(1+6.34/1.00) = 9.03 V.' });
C('C18', '1nF (DNP)', '0603', 'PWR', 'FB_N', 'GND', { desc: 'Opsiyonel ileri besleme (feed-forward) kondansatörü — varsayılan takılmaz.', dnp: true });
C('C19', '100nF/50V', '0603', 'PWR', 'VIN_SW', 'DLY_N', { desc: 'Gecikmeli başlatma ağı (TI Şekil 8-5: C1).' });
R('R3', '47k', '0603', 'PWR', 'DLY_N', 'ONOFF_N', { desc: 'Gecikmeli başlatma (TI: R1).' });
R('R4', '47k', '0603', 'PWR', 'ONOFF_N', 'VNEG_RAW', { desc: 'ON/OFF → IC GND (−VOUT). ON/OFF ASLA sistem GND\'ye bağlanmaz (IC kapanır).' });
// LC son filtre
add('L2', 'L', '22µH', 'IND_4x4', 'PWR', { 1: 'VNEG_RAW', 2: 'VNEG_F' },
  { desc: 'LC son-filtre bobini: 150 kHz anahtarlama dalgalanmasını 7905\'ten uzak tutar.', mpn: 'Bourns SRN4018-220M', rating: '22 µH, 0.8 A, RDC ~0.2 Ω' });
CP('C20', '220µF/25V', 'CP_8x10', 'PWR', 'GND', 'VNEG_F', { desc: 'LC filtre kondansatörü (ESR sönümleme sağlar).' });
C('C21', '10µF/25V X7R', '1206', 'PWR', 'GND', 'VNEG_F', { desc: 'LC filtre seramik kondansatörü: 150 kHz frekansında elektrolitiğin ESR değerini by-pass eder (DC-bias sonrası ~5 µF, ESR ~5 mΩ).' });
add('U5', 'L7905', 'L7905CV', 'TO220_V', 'PWR', { 2: 'VNEG_F', 1: 'GND', 3: '-5V' },
  { desc: '−5 V lineer regülatör (karşılaştırıcı VEE + op-amp V−).', mpn: 'ST L7905CV + yalıtımlı soğutucu', rating: '1.5 A, dropout 1.4 V @1 A',
    warn: 'PİN SIRASI 7805\'TEN FARKLI: 1=GND, 2=IN, 3=OUT. TAB = IN (−9 V) — soğutucu yalıtılmalı!' });
CP('C22', '2.2µF/25V tant', 'CP_3216', 'PWR', 'GND', 'VNEG_F', { desc: 'L7905 giriş kondansatörü — ST: kararlılık için ZORUNLU (2.2 µF tantal).' });
CP('C23', '10µF/16V tant', 'CP_3216', 'PWR', 'GND', '-5V', { desc: 'L7905 çıkış kondansatörü — TI LM79xx: kararlılık için ≥1 µF ZORUNLU.' });
C('C24', '100nF', '0603', 'PWR', '-5V', 'GND', { desc: '−5 V HF dekuplaj.' });
// Güç LED'leri
R('R5', '1k', '0603', 'PWR', '+5V', 'LED1_A', { desc: 'LED1 akım sınırlama: (5−2.0)/1k = 3 mA.' });
add('LED1', 'LED', 'Yeşil +5V', '0603_LED', 'PWR', { 2: 'LED1_A', 1: 'GND' }, { desc: '+5 V var göstergesi.' });
R('R6', '680', '0603', 'PWR', '+3V3D', 'LED2_A', { desc: 'LED2 akım sınırlama: ≈1.9 mA.' });
add('LED2', 'LED', 'Yeşil 3V3D', '0603_LED', 'PWR', { 2: 'LED2_A', 1: 'GND' }, { desc: '+3V3D var göstergesi.' });
R('R7', '680', '0603', 'PWR', '+3V3RF', 'LED3_A', { desc: 'LED3 akım sınırlama: ≈1.9 mA.' });
add('LED3', 'LED', 'Yeşil 3V3RF', '0603_LED', 'PWR', { 2: 'LED3_A', 1: 'GND' }, { desc: '+3V3RF var göstergesi.' });
add('LED4', 'LED', 'Kırmızı −5V', '0603_LED', 'PWR', { 2: 'GND', 1: 'LED4_K' }, { desc: '−5 V var göstergesi (anot GND\'de, katot dirençle −5 V\'a).' });
R('R8', '1k', '0603', 'PWR', 'LED4_K', '-5V', { desc: 'LED4 akım sınırlama: 3 mA.' });
TP('TP13', 'PWR', '+5V'); TP('TP14', 'PWR', '+3V3D'); TP('TP15', 'PWR', '+3V3RF'); TP('TP16', 'PWR', '-5V'); TP('TP17', 'PWR', 'VNEG_F'); TP('TP18', 'PWR', 'VIN');

// ============================================================================
// SAYFA 2 — RF GİRİŞ & ÖRNEKLEYİCİ
// ============================================================================
add('J2', 'SMA', 'RF IN', 'SMA_EDGE', 'FRONT', { 1: 'RF_IN', 2: 'GND' },
  { desc: 'RF giriş, 50 Ω, DC-kuplajlı. Tam ölçek ±6.144 V (zayıflatıcı sonrası ±2.048 V).', mpn: 'Kenar montaj SMA dişi (ör. Amphenol 132134 / Molex 73251)', rating: 'DC–6 GHz' });
R('R15', '100Ω 1% 0.25W', '0603', 'FRONT', 'RF_IN', 'GND', { desc: 'π-zayıflatıcı şönt-1 (konnektör tarafı). Gücün %50\'sini harcar → 0.25 W (ERJ-PA3).', mpn: 'Panasonic ERJ-PA3F1000V' });
R('R16', '66.5Ω 1% 0.25W', '0603', 'FRONT', 'RF_IN', 'RF_ATT', { desc: 'π-zayıflatıcı seri direnci. K=3 → Rs = 50·(9−1)/6 = 66.67 Ω → E96: 66.5 Ω.', mpn: 'Panasonic ERJ-PA3F66R5V' });
R('R17', '100Ω 1%', '0603', 'FRONT', 'RF_ATT', 'GND', { desc: 'π-zayıflatıcı şönt-2. Rp = 50·(3+1)/(3−1) = 100 Ω.' });
R('R18', '49.9Ω 1%', '0402', 'FRONT', 'RF_ATT', 'GND', { desc: '50 Ω hat sonlandırması — LMH7322 INA− (pin 7) pinine en yakın (alıcı tarafı).', why: 'Karşılaştırıcı girişi yüksek empedanslı; hattı 50 Ω\'da sonlandırmak yansımayı önler.' });
TP('TP1', 'FRONT', 'RF_ATT', { desc: 'RF ölçüm noktası (hat üstünde maske açıklığı) + bitişik GND pedi. Karşılaştırıcıya giden zayıflatılmış sinyal.' });
add('U9', 'LMH7322', 'LMH7322SQ', 'WQFN24_4x4', 'FRONT', {
  7: 'RF_ATT', 8: 'VTH', 2: 'LE', 3: 'LE_N', 6: null, 9: null,
  11: '-5V', 12: '-5V', 17: 'LEB_PD', 16: 'LEB_PU', 13: '-5V', 10: '-5V',
  23: 'CMP_N', 24: 'CMP_P', 20: null, 19: null,
  5: '+5VA', 14: '+5VA', 1: '+3V3RF', 22: '+3V3RF', 18: '+3V3RF', 21: '+3V3RF',
  4: '-5V', 15: '-5V', 25: '-5V',
}, {
  desc: 'Örnekleyici: 700 ps RSPECL karşılaştırıcı, mandallı (latch). LE yükselen kenarında giriş "dondurulur" → 1-bit örnek. RF → INA− (pin 7), eşik → INA+ (pin 8); çıkış QA̅ → CMP_P (bit = 1 ⇔ sinyal > eşik).',
  mpn: 'TI LMH7322SQ/NOPB', rating: 'tsLE 95 ps, thLE 29 ps, tPD 708 ps, tr 160 ps, jitter 0.57 ps rms, 3.9 Gb/s',
  why: 'Kısa açıklık penceresi (~124 ps) ve düşük jitter ile GHz sinyalleri eşdeğer zamanda örnekler. VCCI=+5 V, VEE=−5 V, VCCO=+3.3 V (TI karakterizasyon koşulu).',
  warn: 'DAP (pin 25) ve VEE pinleri −5 V\'a bağlanmalı (GND değil). Alt katta çip altında −5 V adası + termal vialar.',
});
R('R20', '10k', '0402', 'FRONT', 'LEB_PD', '-5V', { desc: 'Kullanılmayan B kanalı: LEB → VEE (TI önerisi; kanal şeffaf/kararlı).' });
R('R21', '10k', '0402', 'FRONT', 'LEB_PU', '+3V3RF', { desc: 'Kullanılmayan B kanalı: LEB̅ → VCCO (TI önerisi).' });
R('R22', '130Ω', '0402', 'FRONT', 'LE', '+3V3RF', { desc: 'LE hattı Thevenin sonlandırma (üst). 130∥82 = 50.3 Ω @ 1.276 V (≈VCC−2 V).' });
R('R23', '82Ω', '0402', 'FRONT', 'LE', 'GND', { desc: 'LE hattı Thevenin sonlandırma (alt).' });
R('R24', '130Ω', '0402', 'FRONT', 'LE_N', '+3V3RF', { desc: 'LE̅ hattı Thevenin sonlandırma (üst).' });
R('R25', '82Ω', '0402', 'FRONT', 'LE_N', 'GND', { desc: 'LE̅ hattı Thevenin sonlandırma (alt).' });
C('C28', '100nF', '0402', 'FRONT', '+5VA', 'GND', { desc: DEC + ' (VCCIA pin 5).' });
C('C29', '100nF', '0402', 'FRONT', '+5VA', 'GND', { desc: DEC + ' (VCCIB pin 14).' });
C('C30', '100nF', '0402', 'FRONT', '+3V3RF', 'GND', { desc: DEC + ' (VCCOA pin 1).' });
C('C31', '100nF', '0402', 'FRONT', '+3V3RF', 'GND', { desc: DEC + ' (VCCOA pin 22).' });
C('C32', '100nF', '0402', 'FRONT', '+3V3RF', 'GND', { desc: DEC + ' (VCCOB pin 18/21).' });
C('C33', '100nF', '0402', 'FRONT', '-5V', 'GND', { desc: DEC + ' (VEEA pin 4).' });
C('C34', '100nF', '0402', 'FRONT', '-5V', 'GND', { desc: DEC + ' (VEEB pin 15).' });
C('C35', '10µF', '0805', 'FRONT', '+5VA', 'GND', { desc: 'LMH7322 yerel toplu (+5VA).' });
C('C36', '10µF', '0805', 'FRONT', '-5V', 'GND', { desc: 'LMH7322 yerel toplu (−5 V).' });
C('C37', '10µF', '0805', 'FRONT', '+3V3RF', 'GND', { desc: 'LMH7322 yerel toplu (VCCO).' });
C('C38', '10nF', '0402', 'FRONT', '+5VA', '-5V', { desc: 'VCCI–VEE baypas (TI EVM: 10 nF VCCI-VEE arası).' });
C('C39', '1nF C0G', '0402', 'FRONT', 'VTH', 'GND', { desc: 'Eşik düğümü — INA+ (pin 8) pinine en yakın HF kondansatör (geri tepme/kickback akımını yutar).' });
C('C40', '100pF C0G', '0402', 'FRONT', 'VTH', 'GND', { desc: 'Eşik düğümü — GHz bandında en düşük empedans (küçük ESL).' });
TP('TP2', 'FRONT', 'VTH', { desc: 'Eşik gerilimi ölçüm noktası (−2.048…+2.047 V).' });
TP('TP3', 'FRONT', 'LE', { desc: 'Örnekleme strobe (LE) ölçüm noktası — LVPECL, RF prob + GND pedi.' });

// ============================================================================
// SAYFA 3 — EŞİK (DAC) ÜRETECİ
// ============================================================================
add('U6', 'REF3020', 'REF3020', 'SOT23_3', 'THR', { 1: '+5VA', 2: 'VREF', 3: 'GND' },
  { desc: '2.048 V hassas referans: DAC referansı + op-amp ofseti + ADC VREF+.', mpn: 'TI REF3020AIDBZR', rating: '±0.2 %, 50 ppm/°C, 25 mA kaynak',
    why: 'İstenen 2.048 V referans. Tüm yükler (DAC, Rg, izleme bölücüleri) referanstan yalnızca akım ÇEKER (sink gerekmez) — doğrulandı.' });
C('C41', '1µF', '0603', 'THR', '+5VA', 'GND', { desc: 'REF3020 giriş kondansatörü (≥0.47 µF).' });
C('C42', '100nF', '0603', 'THR', 'VREF', 'GND', { desc: 'VREF çıkış dekuplajı.' });
add('U7', 'MCP4921', 'MCP4921-E/SN', 'SOIC8', 'THR', { 1: '+3V3D', 2: 'DAC_CS', 3: 'DAC_SCK', 4: 'DAC_SDI', 5: 'DAC_LDAC', 6: 'VREF', 7: 'GND', 8: 'VDAC' },
  { desc: '12-bit SPI DAC. 4 dijital giriş (CS̅, SCK, SDI, LDAC̅) — 8-bit MCU\'dan 12-bit çıkış.', mpn: 'Microchip MCP4921-E/SN', rating: '4.5 µs yerleşme, 20 MHz SPI, DNL ±0.75 LSB',
    why: 'Komut: 0x3000|D (A=0, BUF=0, GA=1 (1×), SHDN=1). GA=1 ZORUNLU: 2× kazançta 4.096 V gerekir > VDD.' });
C('C43', '100nF', '0603', 'THR', '+3V3D', 'GND', { desc: DEC + ' (MCP4921 VDD).' });
C('C44', '1µF', '0603', 'THR', '+3V3D', 'GND', { desc: 'MCP4921 yerel toplu.' });
add('U8', 'OPA197', 'OPA197IDR', 'SOIC8', 'THR', { 3: 'VDAC', 2: 'OPA_INN', 6: 'OPA_OUT', 7: '+5VA', 4: '-5V', 1: null, 5: null, 8: null },
  { desc: 'Bipolar eşik sürücü: VTH = 2·VDAC − VREF → −2.048…+2.047 V. ±5 V besleme.', mpn: 'TI OPA197IDR', rating: 'RRIO, 10 MHz GBW, 20 V/µs, Vos ±100 µV',
    why: 'Kazanç 2 + simetrik kaydırma. Çift geri beslemeli kapasitif-yük topolojisi: DC geri besleme doğrudan karşılaştırıcı pininden alınır → karşılaştırıcı giriş kelepçe akımının oluşturacağı IR hatası döngü içinde düzeltilir.' });
R('R26', '10.0k 0.1%', '0603', 'THR', 'VREF', 'OPA_INN', { desc: 'Rg: VREF → −IN. Rf/Rg = 1 → kazanç (1+Rf/Rg) = 2, ofset −VREF.', mpn: 'Susumu RR0816P-103-B (25 ppm)' });
R('R27', '10.0k 0.1%', '0603', 'THR', 'VTH', 'OPA_INN', { desc: 'Rf: geri besleme DOĞRUDAN VTH düğümünden (Riso sonrası) alınır.', mpn: 'Susumu RR0816P-103-B' });
C('C45', '220pF C0G', '0603', 'THR', 'OPA_OUT', 'OPA_INN', { desc: 'Cf: yüksek frekans geri beslemesi (op-amp çıkışından). Faz marjını sağlar. Kriter: Cf ≥ 2·Riso·CL·(1+Rf/Rg)/Rf = 89 pF.' });
R('R28', '20Ω 1%', '0603', 'THR', 'OPA_OUT', 'VTH', { desc: 'Riso: op-amp\'ı 11 nF kapasitif yükten yalıtır.' });
C('C46', '10nF C0G', '0805', 'THR', 'VTH', 'GND', { desc: 'CL: eşik düğümü depolama kondansatörü (op-amp tarafı).' });
C('C47', '100nF', '0603', 'THR', '+5VA', 'GND', { desc: DEC + ' (OPA197 V+).' });
C('C48', '100nF', '0603', 'THR', '-5V', 'GND', { desc: DEC + ' (OPA197 V−).' });
R('R13', '10k 1%', '0603', 'THR', 'VTH', 'MON_VTH', { desc: 'Eşik geri okuma bölücüsü: MON_VTH = (VTH + VREF)/2 = VDAC (ADC ile kendi kendini test).' });
R('R14', '10k 1%', '0603', 'THR', 'MON_VTH', 'VREF', { desc: 'Eşik geri okuma bölücüsü (VREF tarafı). VTH ≤ VREF → referans hep kaynak olur.' });
TP('TP11', 'THR', 'VDAC', { desc: 'DAC çıkışı ölçüm noktası (0…2.0475 V).' });
TP('TP12', 'THR', 'VREF', { desc: '2.048 V referans ölçüm noktası.' });

// ============================================================================
// SAYFA 4 — SAAT DAĞITIMI
// ============================================================================
add('J3', 'SMA', 'CLK IN', 'SMA_EDGE', 'CLK', { 1: 'EXTCLK_IN', 2: 'GND' },
  { desc: 'Harici örnekleme saati girişi (50 Ω). Kare/sinüs, ≥ 0.8 Vpp, ≤ 100 MHz (pratikte ≤ 1 MHz strobe).', mpn: 'Kenar montaj SMA' });
R('R29', '49.9Ω 1%', '0603', 'CLK', 'EXTCLK_IN', 'GND', { desc: 'Harici saat girişi 50 Ω sonlandırma (konnektörde).' });
C('C49', '100nF', '0603', 'CLK', 'EXTCLK_IN', 'EXTCLK_AC', { desc: 'AC kuplaj: harici saatin DC seviyesinden bağımsız çalışma. fc = 1/(2π·5.5k·100n) ≈ 289 Hz.' });
R('R30', '100Ω', '0603', 'CLK', 'EXTCLK_AC', 'SCH_IN', { desc: 'Seri koruma direnci (kelepçe diyot akımını sınırlar).' });
R('R31', '13.0k 1%', '0603', 'CLK', 'SCH_IN', '+3V3D', { desc: 'Öngerilim: SCH_IN = 3.3·9.53/(13+9.53) = 1.396 V → 74LVC1G17 histerezis bandının (VT− 0.89–1.20 V, VT+ 1.48–1.92 V) tam ortası. Sinyal yokken çıkış kararlı; gereken min. giriş ≈ 1.1 Vpp.' });
R('R32', '9.53k 1%', '0603', 'CLK', 'SCH_IN', 'GND', { desc: 'Öngerilim (alt). AC kuplaj köşesi: 1/(2π·(13k∥9.53k)·100nF) = 289 Hz.' });
add('D6', 'BAT54S', 'BAT54S', 'SOT23_3', 'CLK', { 3: 'SCH_IN', 1: 'GND', 2: '+3V3D' },
  { desc: 'Giriş kelepçe Schottky çifti: SCH_IN\'i −0.3…3.6 V arasında tutar.', mpn: 'BAT54S' });
add('U10', 'LVC1G17', '74LVC1G17', 'SOT23_5', 'CLK', { 2: 'SCH_IN', 4: 'EXT_TTL0', 5: '+3V3D', 3: 'GND', 1: null },
  { desc: 'Schmitt tetikli tampon: harici saati temiz LVCMOS kare dalgaya çevirir.', mpn: 'TI SN74LVC1G17DBVR', rating: 'tpd ~4 ns @3.3 V' });
C('C50', '100nF', '0402', 'CLK', '+3V3D', 'GND', { desc: DEC + ' (74LVC1G17).' });
R('R33', '33Ω', '0402', 'CLK', 'EXT_TTL0', 'EXT_TTL', { desc: 'Seri kaynak sonlandırma (CMOS kenar çınlamasını bastırır).' });
add('U12', 'MC100EPT20', 'MC100EPT20DG', 'SOIC8', 'CLK', { 7: 'EXT_TTL', 2: 'CLK1_N', 3: 'CLK1_P', 8: '+3V3RF', 5: 'GND', 1: null, 4: null, 6: null },
  { desc: 'LVTTL → diferansiyel LVPECL çevirici (harici saat yolu).', mpn: 'onsemi MC100EPT20DG', rating: 'tPD 370 ps, >1 GHz, ICC 27 mA',
    why: 'Kullanıcının "MC100 VLT20" dediği parça büyük ihtimalle MC100LVELT20; MC100EPT20 pin-uyumlu, daha hızlı ve tüm versiyonları aktif.' });
C('C51', '100nF', '0402', 'CLK', '+3V3RF', 'GND', { desc: DEC + ' (EPT20 harici).' });
R('R34', '33Ω', '0402', 'CLK', 'MCU_CLK', 'MCU_TTL', { desc: 'PIC CCP1 çıkışı seri sonlandırma.' });
R('R35', '10k', '0402', 'CLK', 'MCU_TTL', 'GND', { desc: 'Aşağı çekme: PIC reset anında (pin yüksek empedans) EPT20 girişini tanımlı LOW tutar.' });
add('U13', 'MC100EPT20', 'MC100EPT20DG', 'SOIC8', 'CLK', { 7: 'MCU_TTL', 2: 'CLK0_N', 3: 'CLK0_P', 8: '+3V3RF', 5: 'GND', 1: null, 4: null, 6: null },
  { desc: 'LVTTL → diferansiyel LVPECL çevirici (MCU saat yolu).', mpn: 'onsemi MC100EPT20DG' });
C('C53', '100nF', '0402', 'CLK', '+3V3RF', 'GND', { desc: DEC + ' (EPT20 MCU).' });
for (const [n, r1, r2] of [['CLK0_P', 'R36', 'R37'], ['CLK0_N', 'R38', 'R39'], ['CLK1_P', 'R40', 'R41'], ['CLK1_N', 'R42', 'R43']]) {
  R(r1, '130Ω', '0402', 'CLK', n, '+3V3RF', { desc: `${n} hattı Thevenin sonlandırma (üst) — MC100LVEP14 girişinde.` });
  R(r2, '82Ω', '0402', 'CLK', n, 'GND', { desc: `${n} hattı Thevenin sonlandırma (alt).` });
}
add('U14', 'MC100LVEP14', 'MC100LVEP14DTG', 'TSSOP20', 'CLK', {
  13: 'CLK0_P', 14: 'CLK0_N', 16: 'CLK1_P', 17: 'CLK1_N', 12: 'CLKSEL', 19: 'GND', 15: null,
  1: 'LE_N', 2: 'LE', 3: 'CK_P', 4: 'CK_N', 5: null, 6: null, 7: null, 8: null, 9: 'CLKOUT_P', 10: 'CLKOUT_N',
  18: '+3V3RF', 20: '+3V3RF', 11: 'GND',
}, {
  desc: '1:5 diferansiyel LVPECL saat fan-out, 2:1 giriş seçici (CLK0 = MCU, CLK1 = harici). Q0 → örnekleyici LE, Q1 → yakalama saati, Q4 → CLK OUT (PCB yerleşimine göre seçildi).',
  mpn: 'onsemi MC100LVEP14DTG', rating: 'skew ≤25 ps, jitter 0.3 ps max, >2 GHz, IEE 60 mA',
  why: 'Kaynak saati yormadan akım kazancı + çoğaltma. Q2/Q3 kullanılmıyor — datasheet: kullanılmayan çıkış çifti açık bırakılabilir (skew etkilenmez).',
  warn: 'Q0 → LE̅, Q0̅ → LE bağlıdır (bilinçli ters faz): karşılaştırıcı saat LOW iken TUTAR — yakalama zamanlaması bunun üzerine kurulu (Zamanlama analizi).',
});
C('C54', '100nF', '0402', 'CLK', '+3V3RF', 'GND', { desc: DEC + ' (EP14 VCC pin 18).' });
C('C55', '100nF', '0402', 'CLK', '+3V3RF', 'GND', { desc: DEC + ' (EP14 VCC pin 20).' });
C('C56', '10µF', '0805', 'CLK', '+3V3RF', 'GND', { desc: 'EP14 yerel toplu.' });
C('C57', '10nF', '0402', 'CLK', '+3V3RF', 'GND', { desc: 'EP14 HF dekuplaj (geniş bant için 100 nF ile paralel).' });
R('R44', '1.2k', '0603', 'CLK', 'CLKSEL_MCU', 'CLKSEL', { desc: 'CLK_SEL seviye uyarlama: PIC 3.3 V → 2.28 V (LVPECL VIH 2.135–2.42 V).' });
R('R45', '2.7k', '0603', 'CLK', 'CLKSEL', 'GND', { desc: 'CLK_SEL bölücü alt direnci. LOW = 0 V (cihazın açık-pin varsayılanı, 75 kΩ ile VEE).' });
R('R46', '150Ω', '0402', 'CLK', 'CLKOUT_P', 'GND', { desc: 'Q4 emetör öngerilim direnci (AC kuplajlı çıkış için DC akım yolu).' });
C('C58', '100nF', '0402', 'CLK', 'CLKOUT_P', 'CLKOUT_AC', { desc: 'CLK OUT AC kuplaj (yüksek frekans).' });
C('C59', '10µF', '0805', 'CLK', 'CLKOUT_P', 'CLKOUT_AC', { desc: 'CLK OUT AC kuplaj (düşük frekans: 50 Ω ile fc = 318 Hz).' });
add('J4', 'SMA', 'CLK OUT', 'SMA_EDGE', 'CLK', { 1: 'CLKOUT_AC', 2: 'GND' },
  { desc: 'Tamponlanmış strobe saati çıkışı (LVPECL, AC-kuplaj, ~0.75 Vpp / 50 Ω). DUT senkronu/tetik için.', mpn: 'Kenar montaj SMA' });
R('R47', '150Ω', '0402', 'CLK', 'CLKOUT_N', 'GND', { desc: 'Q4̅ emetör öngerilim (çifti dengeli yüklemek için).' });
C('C60', '100nF', '0402', 'CLK', 'CLKOUT_N', 'CLKOUT_DUM', { desc: 'Q4̅ sahte (dummy) AC yük kuplajı.' });
R('R48', '49.9Ω', '0402', 'CLK', 'CLKOUT_DUM', 'GND', { desc: 'Q4̅ sahte 50 Ω yük — datasheet: diferansiyel çiftin iki ucu da aynı yüklenmeli.' });
TP('TP9', 'CLK', 'MCU_TTL', { desc: 'MCU saat (LVTTL) ölçüm noktası.' });
TP('TP10', 'CLK', 'EXT_TTL', { desc: 'Harici saat (Schmitt sonrası) ölçüm noktası.' });

// ============================================================================
// SAYFA 5 — ÇEVİRİCİLER & YAKALAMA
// ============================================================================
add('U11', 'MC100EPT21', 'MC100EPT21DG', 'SOIC8', 'LOGIC', { 2: 'CMP_P', 3: 'CMP_N', 4: null, 7: 'SAMP_TTL', 8: '+3V3RF', 5: 'GND', 1: null, 6: null },
  { desc: 'Karşılaştırıcı RSPECL çıkışı → LVTTL (D flip-flop D girişi).', mpn: 'onsemi MC100EPT21DG', rating: 'VIHCMR 1.2–3.3 V, VPP ≥150 mV, tPD 0.8–2.25 ns, 275 MHz',
    why: 'LMH7322 çıkışı (VCCO=3.3 V): VOH≈2.2 V, VOL≈1.8 V → ortak mod 2.0 V, salınım 400 mV — EPT21 giriş aralığında (doğrulandı).' });
C('C61', '100nF', '0402', 'LOGIC', '+3V3RF', 'GND', { desc: DEC + ' (EPT21 veri).' });
for (const [n, r1, r2] of [['CMP_P', 'R49', 'R50'], ['CMP_N', 'R51', 'R52']]) {
  R(r1, '130Ω', '0402', 'LOGIC', n, '+3V3RF', { desc: `${n} (LMH7322 çıkışı) Thevenin sonlandırma (üst) — EPT21 girişinde. LMH7322: 50 Ω → VCCO−2 V.` });
  R(r2, '82Ω', '0402', 'LOGIC', n, 'GND', { desc: `${n} Thevenin sonlandırma (alt).` });
}
R('R53', '33Ω', '0402', 'LOGIC', 'SAMP_TTL', 'SAMPLE_D', { desc: 'Seri sonlandırma: EPT21 çıkışı şeffaf fazda GHz hızında değişebilir → kenarları yumuşatır, EMI\'yi azaltır.' });
add('U15', 'MC100EPT21', 'MC100EPT21DG', 'SOIC8', 'LOGIC', { 2: 'CK_P', 3: 'CK_N', 4: null, 7: 'CK_TTL', 8: '+3V3RF', 5: 'GND', 1: null, 6: null },
  { desc: 'Fan-out Q1 saat çıkışı → LVTTL (yakalama saati yolu).', mpn: 'onsemi MC100EPT21DG' });
C('C62', '100nF', '0402', 'LOGIC', '+3V3RF', 'GND', { desc: DEC + ' (EPT21 saat).' });
for (const [n, r1, r2] of [['CK_P', 'R54', 'R55'], ['CK_N', 'R56', 'R57']]) {
  R(r1, '130Ω', '0402', 'LOGIC', n, '+3V3RF', { desc: `${n} Thevenin sonlandırma (üst) — EPT21 girişinde.` });
  R(r2, '82Ω', '0402', 'LOGIC', n, 'GND', { desc: `${n} Thevenin sonlandırma (alt).` });
}
R('R58', '330Ω', '0402', 'LOGIC', 'CK_TTL', 'CK_DLY', { desc: 'Kasıtlı RC gecikme (τ = 330 Ω·22 pF = 7.3 ns): D flip-flop saatinin veri geçerli olduktan SONRA gelmesini garanti eder (setup marjı).' });
C('C63', '22pF C0G', '0402', 'LOGIC', 'CK_DLY', 'GND', { desc: 'RC gecikme kondansatörü (C0G: sıcaklıkla sabit).' });
add('U16', 'LVC1G14', '74LVC1G14', 'SOT23_5', 'LOGIC', { 2: 'CK_DLY', 4: 'DFF_CLK0', 5: '+3V3D', 3: 'GND', 1: null },
  { desc: 'Schmitt tetikli inverter: saati ters çevirir → D flip-flop, karşılaştırıcının TUTMA fazının başında (+gecikme) örnek alır.', mpn: 'TI SN74LVC1G14DBVR',
    why: 'Schmitt girişi, RC ile yavaşlatılmış kenarı temiz kenara çevirir. DFF saat zamanlaması ölçüm doğruluğunu etkilemez (doğruluğu yalnız LE kenarı belirler).' });
C('C64', '100nF', '0402', 'LOGIC', '+3V3D', 'GND', { desc: DEC + ' (74LVC1G14).' });
R('R59', '33Ω', '0402', 'LOGIC', 'DFF_CLK0', 'DFF_CLK', { desc: 'Seri sonlandırma (saat hattı).' });
add('U17', 'LVC1G74', '74LVC1G74', 'SM8', 'LOGIC', { 2: 'SAMPLE_D', 1: 'DFF_CLK', 7: '+3V3D', 6: '+3V3D', 5: 'SAMP_Q0', 3: null, 8: '+3V3D', 4: 'GND' },
  { desc: 'D flip-flop: karşılaştırıcının mandallanmış 1-bit kararını bir sonraki strobe\'a kadar tutar → MCU rahatça okur.', mpn: 'TI SN74LVC1G74DCTR', rating: 'fmax >150 MHz @3.3 V' });
C('C65', '100nF', '0402', 'LOGIC', '+3V3D', 'GND', { desc: DEC + ' (74LVC1G74).' });
R('R60', '100Ω', '0402', 'LOGIC', 'SAMP_Q0', 'SAMPLE_Q', { desc: 'Seri direnç: DFF Q → PIC RC1.' });
R('R61', '100Ω', '0402', 'LOGIC', 'DFF_CLK', 'STROBE', { desc: 'Senkron çıkışı: DFF saati → PIC RB0/INT0 (her örnek için kesme; harici saat modunda zorunlu).' });
TP('TP4', 'LOGIC', 'CMP_P', { desc: 'Karşılaştırıcı çıkışı (RSPECL) ölçüm noktası.' });
TP('TP5', 'LOGIC', 'CK_P', { desc: 'Yakalama saati (LVPECL) ölçüm noktası.' });
TP('TP6', 'LOGIC', 'SAMPLE_D', { desc: 'DFF D girişi (LVTTL) ölçüm noktası.' });
TP('TP7', 'LOGIC', 'DFF_CLK', { desc: 'DFF saati ölçüm noktası.' });

// ============================================================================
// SAYFA 6 — MİKRODENETLEYİCİ & ARAYÜZ
// ============================================================================
add('U18', 'PIC18F25K22', 'PIC18F25K22-I/SO', 'SOIC28W', 'MCU', {
  1: 'MCLR', 2: 'MON_5V', 3: 'MON_N5V', 4: 'MON_VTH', 5: 'VREF', 6: 'ENC_SW', 7: 'DAC_CS', 8: 'GND',
  9: 'OSC1', 10: 'OSC2', 11: 'DAC_LDAC', 12: 'SAMPLE_Q', 13: 'MCU_CLK', 14: 'DAC_SCK',
  15: null, 16: 'DAC_SDI', 17: 'UART_TX', 18: 'UART_RX', 19: 'GND', 20: '+3V3D',
  21: 'STROBE', 22: 'I2C_SCL', 23: 'I2C_SDA', 24: 'CLKSEL_MCU', 25: 'ENC_A', 26: 'ENC_B', 27: 'PGC', 28: 'PGD',
}, {
  desc: '8-bit MCU @ 64 MHz (16 MHz HS kristal ×4 PLL). SPI1→DAC, I²C2→OLED, EUSART1→USB-TTL, CCP1→strobe saati, INT0←strobe senkron, ADC (VREF+ = 2.048 V).',
  mpn: 'Microchip PIC18F25K22-I/SO', rating: '32 KB Flash, 1.5 KB RAM, 2×MSSP, 10-bit ADC',
  why: 'İstenen PIC; ICSP pinleri RB6 (PGC), RB7 (PGD), RE3 (MCLR/VPP) — "R6, R7, R3" bunlardır. 2 MSSP sayesinde SPI ve I²C aynı anda donanımla.',
  warn: 'RC4/SDI1 kullanılmaz ama SPI1 açıkken firmware TRISC4=1, ANSELC4=0 yapmalı. PORTC/PORTA analog açılır: ANSEL ayarlanmalı.',
});
add('Y1', 'XTAL4', '16 MHz CL=18pF', 'XTAL_3225', 'MCU', { 1: 'OSC1', 3: 'OSC2', 2: 'GND', 4: 'GND' },
  { desc: '16 MHz kristal (HS mod) ×4 PLL = 64 MHz. Strobe saati buradan türetilir (kararlılık = kristal).', mpn: 'Abracon ABM8-16.000MHZ-B2-T', rating: '±20 ppm, CL 18 pF' });
C('C66', '27pF C0G', '0402', 'MCU', 'OSC1', 'GND', { desc: 'Kristal yük kondansatörü: C = 2·(CL − Cstray) = 2·(18−5) = 26 → 27 pF.' });
C('C67', '27pF C0G', '0402', 'MCU', 'OSC2', 'GND', { desc: 'Kristal yük kondansatörü.' });
C('C68', '100nF', '0603', 'MCU', '+3V3D', 'GND', { desc: DEC + ' (PIC VDD pin 20).' });
C('C69', '10µF', '0805', 'MCU', '+3V3D', 'GND', { desc: 'PIC yerel toplu.' });
R('R62', '10k', '0603', 'MCU', 'MCLR', '+3V3D', { desc: 'MCLR̅ pull-up (Microchip önerisi).' });
R('R63', '100Ω', '0603', 'MCU', 'MCLR', 'MCLR_SW', { desc: 'Reset butonu seri direnci (Microchip: MCLR çekilirken 50–100 Ω).' });
add('SW1', 'SW2', 'RESET', 'SW_TACT_6x6', 'MCU', { 1: 'MCLR_SW', 2: 'GND' }, { desc: 'Reset butonu.' });
add('J5', 'HDR6', 'ICSP', 'HDR_1x6', 'MCU', { 1: 'MCLR', 2: '+3V3D', 3: 'GND', 4: 'PGD', 5: 'PGC', 6: null },
  { desc: 'PICkit/ICD programlama konnektörü: 1 MCLR/VPP, 2 VDD, 3 VSS, 4 PGD (RB7), 5 PGC (RB6), 6 NC (LVP pini gerekmez).', mpn: '2.54 mm 1×6 pin header' });
add('J6', 'HDR6', 'USB-TTL', 'HDR_1x6', 'MCU', { 1: 'GND', 2: null, 3: null, 4: 'UART_TXD_EXT', 5: 'UART_RXD_EXT', 6: null },
  { desc: 'USB-TTL dönüştürücü bağlantısı (FTDI TTL-232R-3V3 sırası: 1 GND, 2 CTS, 3 VCC(bağlanmaz), 4 TXD, 5 RXD, 6 RTS). 3.3 V seviye modülü kullanın.', mpn: '2.54 mm 1×6 pin header' });
R('R64', '1k', '0603', 'MCU', 'UART_TXD_EXT', 'UART_RX', { desc: 'Dönüştürücü TXD → PIC RX1 (seri koruma; 5 V modülde kelepçe akımını ~1.4 mA\'e sınırlar).' });
R('R65', '220Ω', '0603', 'MCU', 'UART_TX', 'UART_RXD_EXT', { desc: 'PIC TX1 → dönüştürücü RXD (seri koruma).' });
add('J7', 'HDR4', 'OLED I²C', 'HDR_1x4', 'MCU', { 1: 'GND', 2: '+3V3D', 3: 'I2C_SCL', 4: 'I2C_SDA' },
  { desc: 'SSD1306 128×64 I²C OLED modül bağlantısı (GND, VCC, SCL, SDA). Adres 0x3C.', mpn: '0.96" SSD1306 I²C modül' });
R('R66', '4.7k', '0603', 'MCU', 'I2C_SCL', '+3V3D', { desc: 'I²C SCL pull-up (400 kHz).' });
R('R67', '4.7k', '0603', 'MCU', 'I2C_SDA', '+3V3D', { desc: 'I²C SDA pull-up.' });
C('C70', '10µF', '0805', 'MCU', '+3V3D', 'GND', { desc: 'OLED modül besleme toplu (şarj pompası akım darbeleri).' });
C('C71', '100nF', '0603', 'MCU', '+3V3D', 'GND', { desc: 'OLED besleme HF dekuplaj.' });
add('SW2', 'ENC', 'EC11 enkoder', 'ENC_EC11', 'MCU', { A: 'ENC_A', B: 'ENC_B', C: 'GND', S1: 'ENC_SW', S2: 'GND' },
  { desc: 'Döner enkoder + buton: V/div, T/div, tetik seviyesi, menü. Döndür = değer, bas = parametre seç.', mpn: 'Alps EC11E18244A5' });
R('R68', '10k', '0603', 'MCU', 'ENC_A', '+3V3D', { desc: 'Enkoder A pull-up.' });
R('R69', '10k', '0603', 'MCU', 'ENC_B', '+3V3D', { desc: 'Enkoder B pull-up.' });
R('R70', '10k', '0603', 'MCU', 'ENC_SW', '+3V3D', { desc: 'Enkoder buton pull-up.' });
C('C72', '10nF', '0603', 'MCU', 'ENC_A', 'GND', { desc: 'Donanımsal sıçrama (debounce) filtresi τ = 100 µs.' });
C('C73', '10nF', '0603', 'MCU', 'ENC_B', 'GND', { desc: 'Debounce filtresi.' });
C('C74', '10nF', '0603', 'MCU', 'ENC_SW', 'GND', { desc: 'Debounce filtresi.' });
R('R9', '20k 1%', '0603', 'MCU', '+5V', 'MON_5V', { desc: '+5 V izleme bölücüsü (üst): 5 V → 1.667 V (ADC VREF+ = 2.048 V).' });
R('R10', '10k 1%', '0603', 'MCU', 'MON_5V', 'GND', { desc: '+5 V izleme bölücüsü (alt).' });
C('C25', '100nF', '0603', 'MCU', 'MON_5V', 'GND', { desc: 'ADC örnekleme kondansatörü / filtre.' });
R('R11', '10k 1%', '0603', 'MCU', 'VREF', 'MON_N5V', { desc: '−5 V izleme: VREF\'ten seviye kaydırma. MON = 2.048 − 7.048·10/43 = 0.409 V.' });
R('R12', '33k 1%', '0603', 'MCU', 'MON_N5V', '-5V', { desc: '−5 V izleme bölücüsü (alt, −5 V\'a).' });
C('C26', '100nF', '0603', 'MCU', 'MON_N5V', 'GND', { desc: 'ADC filtre.' });
C('C27', '100nF', '0603', 'MCU', 'MON_VTH', 'GND', { desc: 'Eşik geri okuma ADC filtresi.' });
TP('TP8', 'MCU', 'SAMPLE_Q', { desc: 'Örnek biti (DFF Q) ölçüm noktası.' });
for (const h of ['H1', 'H2', 'H3', 'H4']) add(h, 'MH', 'M3', 'MH_M3', 'MCU', { 1: 'GND' }, { desc: 'M3 montaj deliği (kaplamalı, GND\'ye bağlı — şasi/ekran topraklaması).' });

// ============================================================================
// NET META VERİSİ
// ============================================================================
// sınıflar: RF50 (kontrollü empedans), FAST (hızlı CMOS), ANA (analog hassas), DIG (yavaş dijital),
// PWR (güç), PWRHI (yüksek akım), GND
export const NETCLASS = {
  RF50: { name: '50 Ω kontrollü empedans', color: '#ff7a45' },
  FAST: { name: 'Hızlı CMOS (LVTTL)', color: '#b48cff' },
  ANA: { name: 'Hassas analog', color: '#4cd97b' },
  DIG: { name: 'Dijital (yavaş)', color: '#4da3ff' },
  PWR: { name: 'Güç', color: '#ffb547' },
  PWRHI: { name: 'Güç (yüksek akım/anahtarlama)', color: '#ff9f1c' },
  NEG: { name: 'Negatif güç', color: '#ff5f8a' },
  GND: { name: 'Toprak', color: '#8b96a5' },
};

const N = (cls, std, desc, extra = {}) => ({ cls, std, desc, ...extra });
export const NETINFO = {
  GND: N('GND', '0 V', 'Sistem toprağı: iki katta da dökülmüş bakır + dikiş viaları. Alt kat kesintisiz referans düzlem.'),
  VIN_RAW: N('PWRHI', 'DC 9–12 V', 'Adaptör girişi (sigorta öncesi).', { imax: 1.0 }),
  VIN_F: N('PWRHI', 'DC', 'Sigorta sonrası.', { imax: 1.0 }),
  VIN: N('PWRHI', 'DC ≈ 8.65 V', 'Korumalı ana giriş: 7805 + LM2596 besler.', { imax: 1.0 }),
  VIN_SW: N('PWRHI', 'DC', 'LM2596 VIN (izolasyon diyodu sonrası). Açılışta akım sınırına (≈4.5 A) kadar darbe!', { imax: 2.0 }),
  SW_N: N('PWRHI', '150 kHz anahtarlama', 'LM2596 anahtar düğümü (VIN ↔ −9.5 V salınır). Bakır alanı küçük tutulur (EMI).', { imax: 2.0 }),
  VNEG_RAW: N('NEG', '−9.0 V (dalgalı)', 'LM2596 çıkışı = IC GND (pin 3 + TAB).', { imax: 1.0 }),
  VNEG_F: N('NEG', '−9.0 V (filtreli)', 'LC filtre sonrası, L7905 girişi.', { imax: 0.3 }),
  '-5V': N('NEG', '−5.0 V', 'LMH7322 VEE + OPA197 V−.', { imax: 0.3 }),
  '+5V': N('PWR', '+5.0 V', 'L7805 çıkışı: iki LDO + analog ferrit.', { imax: 1.0 }),
  '+5VA': N('PWR', '+5.0 V analog', 'Ferrit sonrası temiz +5 V: LMH7322 VCCI, OPA197 V+, REF3020.', { imax: 0.3 }),
  '+3V3D': N('PWR', '+3.3 V dijital', 'PIC, DAC, OLED, LVC lojik.', { imax: 0.3 }),
  '+3V3RF': N('PWR', '+3.3 V RF/ECL', 'ECL entegreleri, LMH7322 VCCO, Thevenin sonlandırmalar.', { imax: 0.8 }),
  FB_N: N('ANA', 'DC 1.23 V (IC GND\'ye göre)', 'LM2596 geri besleme düğümü — gürültüye hassas, kısa tutulur.'),
  ONOFF_N: N('DIG', 'DC', 'LM2596 ON/OFF (IC GND = −9 V referanslı).'),
  DLY_N: N('DIG', 'DC', 'Gecikmeli başlatma ara düğümü.'),
  RF_IN: N('RF50', 'Analog RF, DC–2 GHz', 'SMA → π-zayıflatıcı girişi. ±6.144 V tam ölçek.', { z0: 50 }),
  RF_ATT: N('RF50', 'Analog RF, ±2.048 V', 'Zayıflatıcı çıkışı → LMH7322 INA− (pin 7) (49.9 Ω ile alıcıda sonlandırılmış). RF düz hat olarak girer; eşik INA+ (pin 8) tarafından gelir — hatlar kesişmez.', { z0: 50, term: 'R18 (49.9 Ω → GND) @ U9' }),
  VTH: N('ANA', 'DC −2.048…+2.047 V', 'Karşılaştırıcı eşik gerilimi (INA+, pin 8). 1 LSB = 1.0 mV (girişte 3.0 mV).'),
  VDAC: N('ANA', 'DC 0…2.0475 V', 'MCP4921 çıkışı. 1 LSB = 0.5 mV.'),
  OPA_INN: N('ANA', 'DC', 'OPA197 eviren giriş (toplama düğümü).'),
  OPA_OUT: N('ANA', 'DC', 'OPA197 çıkışı (Riso öncesi).'),
  VREF: N('ANA', 'DC 2.048 V', 'Hassas referans: DAC VREFA, Rg, PIC VREF+, izleme bölücüleri.'),
  MON_5V: N('ANA', 'DC 1.667 V', '+5 V izleme (ADC AN0).'),
  MON_N5V: N('ANA', 'DC 0.409 V', '−5 V izleme (ADC AN1).'),
  MON_VTH: N('ANA', 'DC = VDAC', 'Eşik geri okuma (ADC AN2).'),
  LEB_PD: N('DIG', 'DC', 'B kanalı LEB → 10 kΩ → VEE.'),
  LEB_PU: N('DIG', 'DC', 'B kanalı LEB̅ → 10 kΩ → VCCO.'),
  LE: N('RF50', 'LVPECL (VOH 2.28 / VOL 1.53 V)', 'Örnekleme strobe → LMH7322 LEA (pin 2). Kaynak: EP14 Q0̅.', { z0: 50, term: 'R22/R23 Thevenin @ U9', pair: 'LE_N' }),
  LE_N: N('RF50', 'LVPECL', 'Strobe tümleyeni → LMH7322 LEA̅ (pin 3). Kaynak: EP14 Q0.', { z0: 50, term: 'R24/R25 Thevenin @ U9', pair: 'LE' }),
  CMP_P: N('RF50', 'RSPECL (VOH 2.2 / VOL 1.8 V)', 'LMH7322 QA̅ (pin 24) → EPT21 D. (RF INA− girişinde olduğundan QA̅ = sinyal > eşik)', { z0: 50, term: 'R49/R50 Thevenin @ U11', pair: 'CMP_N' }),
  CMP_N: N('RF50', 'RSPECL', 'LMH7322 QA (pin 23) → EPT21 D̅.', { z0: 50, term: 'R51/R52 Thevenin @ U11', pair: 'CMP_P' }),
  CK_P: N('RF50', 'LVPECL', 'EP14 Q1 → EPT21 (saat) D. Polarite ZORUNLU (inverter ile DFF zamanlaması) → çift PCB üzerinde bir kez çaprazlanır (via geçişi; zamanlama kritik değil).', { z0: 50, term: 'R54/R55 Thevenin @ U15', pair: 'CK_N' }),
  CK_N: N('RF50', 'LVPECL', 'EP14 Q1̅ → EPT21 (saat) D̅.', { z0: 50, term: 'R56/R57 Thevenin @ U15', pair: 'CK_P' }),
  CLK0_P: N('RF50', 'LVPECL', 'EPT20 (MCU) Q̅ → EP14 CLK0 (düzlemsel yerleşim için ters; saat polaritesi örneklemeyi etkilemez — firmware PWM görevini buna göre ayarlar).', { z0: 50, term: 'R36/R37 Thevenin @ U14', pair: 'CLK0_N' }),
  CLK0_N: N('RF50', 'LVPECL', 'EPT20 (MCU) Q → EP14 CLK0̅.', { z0: 50, term: 'R38/R39 Thevenin @ U14', pair: 'CLK0_P' }),
  CLK1_P: N('RF50', 'LVPECL', 'EPT20 (harici) Q̅ → EP14 CLK1 (düzlemsel yerleşim).', { z0: 50, term: 'R40/R41 Thevenin @ U14', pair: 'CLK1_N' }),
  CLK1_N: N('RF50', 'LVPECL', 'EPT20 (harici) Q → EP14 CLK1̅.', { z0: 50, term: 'R42/R43 Thevenin @ U14', pair: 'CLK1_P' }),
  CLKOUT_P: N('RF50', 'LVPECL', 'EP14 Q4 → AC kuplaj → CLK OUT SMA.', { z0: 50, term: 'Harici cihaz 50 Ω (AC kuplajlı)' }),
  CLKOUT_AC: N('RF50', '~0.75 Vpp AC', 'CLK OUT SMA hattı.', { z0: 50 }),
  CLKOUT_N: N('RF50', 'LVPECL', 'EP14 Q4̅ → sahte yük.', { z0: 50 }),
  CLKOUT_DUM: N('RF50', 'AC', 'Q4̅ sahte yük ara düğümü.'),
  EXTCLK_IN: N('RF50', 'Harici saat', 'CLK IN SMA → 49.9 Ω sonlandırma.', { z0: 50, term: 'R29 (49.9 Ω) @ J3' }),
  EXTCLK_AC: N('FAST', 'AC', 'AC kuplaj sonrası.'),
  SCH_IN: N('FAST', '1.65 V öngerilimli', 'Schmitt tampon girişi.'),
  EXT_TTL0: N('FAST', 'LVCMOS 3.3 V', 'Schmitt çıkışı.'),
  EXT_TTL: N('FAST', 'LVCMOS 3.3 V', 'Harici saat → EPT20 D.'),
  MCU_CLK: N('FAST', 'LVCMOS 3.3 V', 'PIC CCP1 PWM strobe saati.'),
  MCU_TTL: N('FAST', 'LVCMOS 3.3 V', 'MCU saati → EPT20 D.'),
  CLKSEL_MCU: N('DIG', 'LVCMOS', 'PIC RB3 → CLK_SEL bölücüsü.'),
  CLKSEL: N('DIG', 'LVPECL tek uçlu (0 / 2.28 V)', 'EP14 CLK_SEL: L=MCU saati, H=harici saat.'),
  SAMP_TTL: N('FAST', 'LVTTL', 'EPT21 (veri) çıkışı.'),
  SAMPLE_D: N('FAST', 'LVTTL', 'Örnek biti → DFF D.'),
  CK_TTL: N('FAST', 'LVTTL', 'EPT21 (saat) çıkışı.'),
  CK_DLY: N('FAST', 'RC eğimli', 'RC gecikme düğümü → Schmitt inverter.'),
  DFF_CLK0: N('FAST', 'LVCMOS', 'İnverter çıkışı.'),
  DFF_CLK: N('FAST', 'LVCMOS', 'DFF saat girişi.'),
  SAMP_Q0: N('FAST', 'LVCMOS', 'DFF Q.'),
  SAMPLE_Q: N('DIG', 'LVCMOS', 'Örnek biti → PIC RC1.'),
  STROBE: N('DIG', 'LVCMOS', 'Strobe senkron → PIC RB0/INT0.'),
  DAC_CS: N('DIG', 'SPI', 'DAC çip seçme (aktif düşük).'),
  DAC_SCK: N('DIG', 'SPI 16 MHz', 'SPI saat.'),
  DAC_SDI: N('DIG', 'SPI', 'SPI veri (PIC SDO1 → DAC SDI).'),
  DAC_LDAC: N('DIG', 'LVCMOS', 'DAC çıkış güncelleme (aktif düşük).'),
  I2C_SCL: N('DIG', 'I²C 400 kHz', 'OLED saat.'),
  I2C_SDA: N('DIG', 'I²C', 'OLED veri.'),
  UART_TX: N('DIG', 'UART 3.3 V', 'PIC TX1.'),
  UART_RX: N('DIG', 'UART 3.3 V', 'PIC RX1.'),
  UART_TXD_EXT: N('DIG', 'UART', 'Dönüştürücü TXD.'),
  UART_RXD_EXT: N('DIG', 'UART', 'Dönüştürücü RXD.'),
  ENC_A: N('DIG', 'LVCMOS', 'Enkoder A.'), ENC_B: N('DIG', 'LVCMOS', 'Enkoder B.'), ENC_SW: N('DIG', 'LVCMOS', 'Enkoder buton.'),
  MCLR: N('DIG', '3.3 V / VPP 9 V', 'Reset / programlama gerilimi.'),
  MCLR_SW: N('DIG', '—', 'Reset butonu ara düğüm.'),
  PGC: N('DIG', 'ICSP', 'Programlama saati (RB6).'), PGD: N('DIG', 'ICSP', 'Programlama verisi (RB7).'),
  OSC1: N('ANA', '16 MHz', 'Kristal (kısa tut, GND ile çevrele).'), OSC2: N('ANA', '16 MHz', 'Kristal.'),
  LED1_A: N('DIG', 'DC', 'LED.'), LED2_A: N('DIG', 'DC', 'LED.'), LED3_A: N('DIG', 'DC', 'LED.'), LED4_K: N('NEG', 'DC', 'LED (−5 V).'),
};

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
