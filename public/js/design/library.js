// ============================================================================
// ETS-2G (rev2) — Parça kütüphanesi (sembol pinleri + elektriksel pin tipleri)
// Pin numaraları kullanıcının sampling/sampling_datasheets klasöründeki resmi
// datasheet'lerden doğrulanmıştır (ayrıntı: sampling/analiz/*.md, sayfa numaralı).
// Pin tipi kodları (KiCad ERC ile aynı): in, out, bidi, pas (pasif), pwr (power_in),
// pwo (power_out), nc (no_connect), oe (open_emitter)
// side: L/R/T/B — şema sembolünde pinin çıktığı kenar
// ============================================================================

const P = (num, name, type, side, extra = {}) => ({ num: String(num), name, type, side, ...extra });
const DS = 'sampling/sampling_datasheets/';

export const LIB = {
  // ---------------------------------------------------------------- pasifler
  R: { kind: 'passive', symbol: 'R', prefix: 'R', pins: [P(1, '1', 'pas', 'L'), P(2, '2', 'pas', 'R')] },
  C: { kind: 'passive', symbol: 'C', prefix: 'C', pins: [P(1, '1', 'pas', 'L'), P(2, '2', 'pas', 'R')] },
  CP: { kind: 'passive', symbol: 'CP', prefix: 'C', pins: [P(1, '+', 'pas', 'L'), P(2, '−', 'pas', 'R')] },
  L: { kind: 'passive', symbol: 'L', prefix: 'L', pins: [P(1, '1', 'pas', 'L'), P(2, '2', 'pas', 'R')] },
  FB: { kind: 'passive', symbol: 'FB', prefix: 'L', pins: [P(1, '1', 'pas', 'L'), P(2, '2', 'pas', 'R')] },
  DS: { kind: 'passive', symbol: 'DS', prefix: 'D', pins: [P(1, 'K', 'pas', 'R'), P(2, 'A', 'pas', 'L')] },
  TVS: { kind: 'passive', symbol: 'TVS', prefix: 'D', pins: [P(1, 'K', 'pas', 'R'), P(2, 'A', 'pas', 'L')] },
  LED: { kind: 'passive', symbol: 'LED', prefix: 'LED', pins: [P(1, 'K', 'pas', 'R'), P(2, 'A', 'pas', 'L')] },
  PTC: { kind: 'passive', symbol: 'PTC', prefix: 'F', pins: [P(1, '1', 'pas', 'L'), P(2, '2', 'pas', 'R')] },
  POT: {
    kind: 'passive', symbol: 'POT', prefix: 'RV',
    pins: [P(1, '1', 'pas', 'L'), P(2, 'W', 'pas', 'B'), P(3, '3', 'pas', 'R')],
    note: 'Döner potansiyometre B10K (lineer), 9 mm dikey. 1 ve 3 uçlar, 2 sürgü (wiper).',
  },

  // ---------------------------------------------------------------- konnektörler / mekanik
  SMA: { kind: 'conn', symbol: 'SMA', prefix: 'J', pins: [P(1, 'SIG', 'pas', 'R'), P(2, 'GND', 'pas', 'B')],
    note: 'SMA dişi, kart kenarı (end-launch) 180°. Merkez pin Ø0.95 mm, 4 toprak bacağı (2 üst + 2 alt), 1.6 mm kart.' },
  TERM2: { kind: 'conn', symbol: 'HDR', prefix: 'J', pins: [P(1, '1', 'pas', 'L'), P(2, '2', 'pas', 'L')],
    note: '2EDGK-2P takılabilir klemens, 5.08 mm adım. Pin 2 = +12 V, pin 1 = GND (kullanıcı şeması ile aynı).' },
  HDR5: { kind: 'conn', symbol: 'HDR', prefix: 'J', pins: [1, 2, 3, 4, 5].map((i) => P(i, String(i), 'pas', 'L')) },
  HDR7: { kind: 'conn', symbol: 'HDR', prefix: 'J', pins: [1, 2, 3, 4, 5, 6, 7].map((i) => P(i, String(i), 'pas', 'L')) },
  HDR8: { kind: 'conn', symbol: 'HDR', prefix: 'J', pins: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => P(i, String(i), 'pas', 'L')) },
  TP2: { kind: 'conn', symbol: 'TP2', prefix: 'TP', pins: [P(1, 'SIG', 'pas', 'L'), P(2, 'GND', 'pas', 'B')] },
  MH: { kind: 'mech', symbol: 'MH', prefix: 'H', pins: [P(1, '1', 'pas', 'B')] },

  // ---------------------------------------------------------------- güç entegreleri
  L78M05: {
    kind: 'ic', symbol: 'REG3', prefix: 'U', ds: 'https://www.st.com/resource/en/datasheet/l78m.pdf', dsLocal: DS + 'lineer_regülatör/5v_500ma/L78M.pdf',
    pins: [P(1, 'IN', 'pwr', 'L'), P(2, 'GND', 'pwr', 'B'), P(3, 'OUT', 'pwo', 'R')],
    note: 'DPAK (TO-252): 1=IN, 2=GND (tab), 3=OUT. ST: CI = 0.33 µF, CO = 0.1 µF.',
  },
  MC79M05: {
    kind: 'ic', symbol: 'REG3', prefix: 'U', ds: 'https://www.onsemi.com/pdf/datasheet/mc79m00-d.pdf', dsLocal: DS + 'lineer_regülatör/-5v_500ma/MC79M0.PDF',
    pins: [P(2, 'IN', 'pwr', 'L'), P(1, 'GND', 'pwr', 'B'), P(3, 'OUT', 'pwo', 'R')],
    note: 'DİKKAT DPAK: 1=GND, 2=IN (tab = IN, −8 V!), 3=OUT — 78xx ile pin sırası FARKLI.',
  },
  AZ1117_33: {
    kind: 'ic', symbol: 'REG3', prefix: 'U', ds: 'https://www.diodes.com/assets/Datasheets/AZ1117C.pdf', dsLocal: DS + 'lineer_regülatör/3.3v/özdisan/AZ1117C.pdf',
    pins: [P(3, 'IN', 'pwr', 'L'), P(1, 'GND', 'pwr', 'B'), P(2, 'OUT', 'pwo', 'R')],
    note: 'SOT-223 (H): 1=ADJ/GND, 2=OUT, 3=IN, tab=OUT. COUT ≥ 10 µF, ESR < 20 Ω. Dropout 1.12 V @ 0.5 A.',
  },
  LM1085ADJ: {
    kind: 'ic', symbol: 'REG3', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/lm1085.pdf', dsLocal: DS + 'lineer_regülatör/REG LIN Positive Adjustable 1.25 to 15 V 3A/LM1085_TEXAS.pdf',
    pins: [P(3, 'IN', 'pwr', 'L'), P(1, 'ADJ', 'pas', 'B'), P(2, 'OUT', 'pwo', 'R')],
    note: 'TO-263-3: 1=ADJ, 2=OUT, 3=IN, tab=OUT. VOUT = 1.25·(1+R2/R1)+IADJ·R2. CADJ varsa COUT ≥ 150 µF alüminyum.',
  },
  LM2596ADJ: {
    kind: 'ic', symbol: 'LM2596', prefix: 'U', ds: 'https://www.onsemi.com/pdf/datasheet/lm2596-d.pdf', dsLocal: DS + 'lm2596/LM2596_ONS.PDF',
    pins: [P(1, 'VIN', 'pwr', 'L'), P(5, 'ON/OFF', 'in', 'L'), P(2, 'OUTPUT', 'out', 'R'), P(4, 'FB', 'in', 'R'), P(3, 'GND', 'pwr', 'B')],
    note: 'TO-263-5: 1=VIN 2=OUT 3=GND 4=FB 5=ON/OFF, tab = pin 3. Ters çeviren modda GND (ve tab) = −VOUT!',
  },

  // ---------------------------------------------------------------- analog / RF
  LMH7322: {
    kind: 'ic', symbol: 'LMH7322', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/lmh7322.pdf', dsLocal: DS + 'sampling_gate/alternatif/lmh7322.pdf',
    pins: [
      P(8, 'INA+', 'in', 'L'), P(7, 'INA−', 'in', 'L'), P(2, 'LEA', 'in', 'L'), P(3, 'LEA̅', 'in', 'L'),
      P(6, 'RHYSA', 'pas', 'L'), P(9, 'RHREFA', 'pas', 'L'),
      P(11, 'INB+', 'in', 'L'), P(12, 'INB−', 'in', 'L'), P(17, 'LEB', 'in', 'L'), P(16, 'LEB̅', 'in', 'L'),
      P(13, 'RHYSB', 'pas', 'L'), P(10, 'RHREFB', 'pas', 'L'),
      P(23, 'QA', 'oe', 'R'), P(24, 'QA̅', 'oe', 'R'), P(20, 'QB', 'oe', 'R'), P(19, 'QB̅', 'oe', 'R'),
      P(5, 'VCCIA', 'pwr', 'T'), P(14, 'VCCIB', 'pwr', 'T'), P(1, 'VCCOA', 'pwr', 'T'), P(22, 'VCCOA', 'pwr', 'T'),
      P(18, 'VCCOB', 'pwr', 'T'), P(21, 'VCCOB', 'pwr', 'T'),
      P(4, 'VEEA', 'pwr', 'B'), P(15, 'VEEB', 'pwr', 'B'), P(25, 'DAP', 'pwr', 'B'),
    ],
    note: 'WQFN-24 4×4, 0.5 mm. LE=1 → TUT (hold), LE=0 → izle. Giriş farkı ±1 V (VRID); RHREF içeride VEE\'ye bağlı. DAP = VEE (−5 V)!',
  },
  OPA141: {
    kind: 'ic', symbol: 'OPAMP', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/opa141.pdf', dsLocal: DS + 'op-amp/alternatif/opa141.pdf',
    pins: [P(3, '+IN', 'in', 'L'), P(2, '−IN', 'in', 'L'), P(6, 'OUT', 'out', 'R'), P(7, 'V+', 'pwr', 'T'), P(4, 'V−', 'pwr', 'B'),
      P(1, 'NC', 'nc', 'B'), P(5, 'NC', 'nc', 'B'), P(8, 'NC', 'nc', 'B')],
    note: 'SOIC-8 (D). ±5 V: giriş ortak mod −5.1 … +1.5 V, çıkış ±4.8 V.',
  },
  MCP1501: {
    kind: 'ic', symbol: 'MCP1501', prefix: 'U', ds: 'https://ww1.microchip.com/downloads/aemDocuments/documents/APID/ProductDocuments/DataSheets/MCP1501-High-Precision-Buffered-Voltage-Reference-DS20005474G.pdf', dsLocal: DS + '2.048vref/MCP1501-Data-Sheet-DS20005474F.pdf',
    pins: [P(1, 'VDD', 'pwr', 'L'), P(3, 'SHDN̅', 'in', 'L'), P(7, 'VOUT', 'pwo', 'R'), P(8, 'FEEDBACK', 'in', 'R'),
      P(2, 'GND', 'pwr', 'B'), P(4, 'GND', 'pwr', 'B'), P(5, 'GND', 'pwr', 'B'), P(6, 'GND', 'pwr', 'B')],
    note: 'SOIC-8. FEEDBACK (8) OUT\'a (7) bağlı olmalı. COUT 0–1 nF (seri dirençsiz ≤10 nF).',
  },
  MCP4921: {
    kind: 'ic', symbol: 'MCP4921', prefix: 'U', ds: 'https://ww1.microchip.com/downloads/en/DeviceDoc/22248a.pdf', dsLocal: DS + '12bit_dac/MCP4901_4911_4921.pdf',
    pins: [P(2, 'CS̅', 'in', 'L'), P(3, 'SCK', 'in', 'L'), P(4, 'SDI', 'in', 'L'), P(5, 'LDAC̅', 'in', 'L'),
      P(6, 'VREF', 'in', 'R'), P(8, 'VOUT', 'out', 'R'), P(1, 'VDD', 'pwr', 'T'), P(7, 'VSS', 'pwr', 'B')],
    note: 'SOIC-8. Komut: 0x3000|D (GA=1 → 1×, tamponsuz VREF). Bit15=1 komutu yok sayar!',
  },

  // ---------------------------------------------------------------- saat / ECL
  SI53361: {
    kind: 'ic', symbol: 'SI53361', prefix: 'U', ds: 'https://www.skyworksinc.com/-/media/Skyworks/SL/documents/public/data-sheets/si5336x-datasheet.pdf', dsLocal: DS + 'clock_fanout_buffer/si5336x-datasheet.pdf',
    pins: [
      P(5, 'CLK0', 'in', 'L'), P(7, 'CLK1', 'in', 'L'), P(8, 'CLK_SEL', 'in', 'L'), P(6, 'OE', 'in', 'L'),
      P(3, 'Q0', 'out', 'R'), P(2, 'Q1', 'out', 'R'), P(16, 'Q2', 'out', 'R'), P(15, 'Q3', 'out', 'R'),
      P(14, 'Q4', 'out', 'R'), P(13, 'Q5', 'out', 'R'), P(11, 'Q6', 'out', 'R'), P(10, 'Q7', 'out', 'R'),
      P(4, 'VDD', 'pwr', 'T'), P(12, 'VDDO', 'pwr', 'T'),
      P(1, 'GND', 'pwr', 'B'), P(9, 'GND', 'pwr', 'B'), P(17, 'EP', 'pwr', 'B'),
    ],
    note: '16-QFN 3×3, EP 1.70 mm → GND (zorunlu). 2:1 MUX, 8 LVCMOS çıkış, dc–200 MHz. CLK_SEL: L=CLK0, H=CLK1 (iç pull-up 25 kΩ). Rs = 33 Ω (3.3 V).',
  },
  MC100LVELT20: {
    kind: 'ic', symbol: 'EPT20', prefix: 'U', ds: 'https://www.onsemi.com/pdf/datasheet/mc100lvelt20-d.pdf', dsLocal: DS + 'LVTT_LLVCMOS -- LVPECL/MC100LVELT20-D.PDF',
    pins: [P(7, 'D', 'in', 'L'), P(2, 'Q', 'oe', 'R'), P(3, 'Q̅', 'oe', 'R'), P(8, 'VCC', 'pwr', 'T'), P(5, 'GND', 'pwr', 'B'),
      P(1, 'NC', 'nc', 'B'), P(4, 'NC', 'nc', 'B'), P(6, 'NC', 'nc', 'B')],
    note: 'SOIC-8: 1 NC, 2 Q, 3 Q̅, 4 NC, 5 GND, 6 NC, 7 D, 8 VCC. tPD 0.30–0.45 ns. VOH(min) = VCC−1.145 V.',
  },
  SY100EP195: {
    kind: 'ic', symbol: 'EP195', prefix: 'U', ds: 'https://ww1.microchip.com/downloads/aemDocuments/documents/OTH/ProductDocuments/DataSheets/SY100EP195V-3-3V-5V-1-6GHz-Programmable-Delay-DS20006194A.pdf', dsLocal: DS + 'delay_line/alternatif/SY100EP195V-3-3V-5V-1-6GHz-Programmable-Delay-DS20006194A.pdf',
    pins: [
      P(4, 'IN', 'in', 'L'), P(5, 'I̅N̅', 'in', 'L'),
      P(23, 'D0', 'in', 'L'), P(25, 'D1', 'in', 'L'), P(26, 'D2', 'in', 'L'), P(27, 'D3', 'in', 'L'), P(29, 'D4', 'in', 'L'),
      P(30, 'D5', 'in', 'L'), P(31, 'D6', 'in', 'L'), P(32, 'D7', 'in', 'L'), P(1, 'D8', 'in', 'L'), P(2, 'D9', 'in', 'L'), P(3, 'D10', 'in', 'L'),
      P(10, 'LEN', 'in', 'L'), P(11, 'SETMIN', 'in', 'L'), P(12, 'SETMAX', 'in', 'L'), P(16, 'E̅N̅', 'in', 'L'),
      P(21, 'Q', 'oe', 'R'), P(20, 'Q̅', 'oe', 'R'), P(15, 'CASCADE', 'oe', 'R'), P(14, 'C̅A̅S̅C̅A̅D̅E̅', 'oe', 'R'),
      P(6, 'VBB', 'pwo', 'R'), P(7, 'VEF', 'pwo', 'R'), P(8, 'VCF', 'in', 'R'), P(17, 'NC', 'nc', 'R'),
      P(13, 'VCC', 'pwr', 'T'), P(18, 'VCC', 'pwr', 'T'), P(19, 'VCC', 'pwr', 'T'), P(22, 'VCC', 'pwr', 'T'),
      P(9, 'VEE', 'pwr', 'B'), P(24, 'VEE', 'pwr', 'B'), P(28, 'VEE', 'pwr', 'B'),
    ],
    note: 'TQFP-32 7×7 (EP yok). VCF/VEF açık → D[0:10] CMOS eşiği. LEN/SETMIN/SETMAX/E̅N̅ her zaman ECL. tPD 2.07–10.76 ns (kod 0–1023), adım ≈ 8.5 ps.',
  },
  MC100EPT21: {
    kind: 'ic', symbol: 'EPT21', prefix: 'U', ds: 'https://www.onsemi.com/pdf/datasheet/mc100ept21-d.pdf', dsLocal: DS + 'LVPECL_LVDS_CML -- LVTTL_LVCMOS/MC100EPT21-D.PDF',
    pins: [P(2, 'D', 'in', 'L'), P(3, 'D̅', 'in', 'L'), P(4, 'VBB', 'pwo', 'L'), P(7, 'Q', 'out', 'R'), P(8, 'VCC', 'pwr', 'T'), P(5, 'GND', 'pwr', 'B'),
      P(1, 'NC', 'nc', 'B'), P(6, 'NC', 'nc', 'B')],
    note: 'SOIC-8: 1 NC, 2 D, 3 D̅, 4 VBB, 5 GND, 6 NC, 7 Q, 8 VCC. VIHCMR 1.2–3.3 V, VPP ≥ 150 mV.',
  },
  LVC1G17: {
    kind: 'ic', symbol: 'BUF', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/sn74lvc1g17.pdf', dsLocal: DS + 'schmitt_buffer/sn74lvc1g17.pdf',
    pins: [P(2, 'A', 'in', 'L'), P(4, 'Y', 'out', 'R'), P(5, 'VCC', 'pwr', 'T'), P(3, 'GND', 'pwr', 'B'), P(1, 'NC', 'nc', 'B')],
    note: 'SOT-23-5 (DBV): 1 NC, 2 A, 3 GND, 4 Y, 5 VCC. Giriş 5.5 V toleranslı.',
  },
  LVC1G04: {
    kind: 'ic', symbol: 'INV', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/sn74lvc1g04.pdf', dsLocal: DS + 'inverter_gate/SN74LVC1G04.pdf',
    pins: [P(2, 'A', 'in', 'L'), P(4, 'Y', 'out', 'R'), P(5, 'VCC', 'pwr', 'T'), P(3, 'GND', 'pwr', 'B'), P(1, 'NC', 'nc', 'B')],
    note: 'SC70-5 (DCK): 1 NC, 2 A, 3 GND, 4 Y, 5 VCC. tpd 0.7–3.3 ns @ 3.3 V, 15 pF.',
  },
  LVC1G79: {
    kind: 'ic', symbol: 'DFF5', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/sn74lvc1g79.pdf', dsLocal: DS + 'dff/SN74LVC1G79.pdf',
    pins: [P(1, 'D', 'in', 'L'), P(2, 'CLK', 'in', 'L'), P(4, 'Q', 'out', 'R'), P(5, 'VCC', 'pwr', 'T'), P(3, 'GND', 'pwr', 'B')],
    note: 'SC70-5 (DCK): 1 D, 2 CLK (↑), 3 GND, 4 Q, 5 VCC. tsu 1.3 ns, th 1.0 ns @ 3.3 V.',
  },
  CB3LV: {
    kind: 'ic', symbol: 'OSC4', prefix: 'U', ds: 'https://www.ctscorp.com/wp-content/uploads/2016.12.15-CB3_CB3LV.pdf', dsLocal: DS + '8mhz_xtal/CB3_CB3LV_SERIES.pdf',
    pins: [P(1, 'EN', 'in', 'L'), P(3, 'OUT', 'out', 'R'), P(4, 'VDD', 'pwr', 'T'), P(2, 'GND', 'pwr', 'B')],
    note: '7.0×5.0 mm 4 ped: 1 EN (açık/1 = çıkış), 2 GND, 3 OUT, 4 VDD. CBYPASS ≥ 10 nF.',
  },

  // ---------------------------------------------------------------- mikrodenetleyici
  PIC16F1939: {
    kind: 'ic', symbol: 'PIC', prefix: 'U', ds: 'https://ww1.microchip.com/downloads/en/DeviceDoc/40001574C.pdf', dsLocal: DS + 'PIC/alternatif/PIC16(L)F1938_9.pdf',
    pins: [
      P(18, 'RE3/MCLR̅', 'in', 'L'), P(30, 'RA7/CLKIN', 'in', 'L'), P(31, 'RA6/CLKOUT', 'bidi', 'L'),
      P(19, 'RA0/AN0', 'bidi', 'L'), P(20, 'RA1/AN1', 'bidi', 'L'), P(21, 'RA2', 'bidi', 'L'), P(22, 'RA3', 'bidi', 'L'),
      P(23, 'RA4', 'bidi', 'L'), P(24, 'RA5', 'bidi', 'L'),
      P(25, 'RE0', 'bidi', 'L'), P(26, 'RE1', 'bidi', 'L'), P(27, 'RE2', 'bidi', 'L'),
      P(32, 'RC0/T1CKI', 'bidi', 'L'), P(35, 'RC1', 'bidi', 'L'), P(36, 'RC2', 'bidi', 'L'), P(37, 'RC3/SCL', 'bidi', 'L'),
      P(42, 'RC4/SDA', 'bidi', 'L'), P(43, 'RC5', 'bidi', 'L'), P(44, 'RC6/TX', 'bidi', 'L'), P(1, 'RC7/RX', 'bidi', 'L'),
      P(8, 'RB0', 'bidi', 'R'), P(9, 'RB1', 'bidi', 'R'), P(10, 'RB2', 'bidi', 'R'), P(11, 'RB3', 'bidi', 'R'),
      P(14, 'RB4', 'bidi', 'R'), P(15, 'RB5', 'bidi', 'R'), P(16, 'RB6/ICSPCLK', 'bidi', 'R'), P(17, 'RB7/ICSPDAT', 'bidi', 'R'),
      P(38, 'RD0', 'bidi', 'R'), P(39, 'RD1', 'bidi', 'R'), P(40, 'RD2', 'bidi', 'R'), P(41, 'RD3', 'bidi', 'R'),
      P(2, 'RD4', 'bidi', 'R'), P(3, 'RD5', 'bidi', 'R'), P(4, 'RD6', 'bidi', 'R'), P(5, 'RD7', 'bidi', 'R'),
      P(7, 'VDD', 'pwr', 'T'), P(28, 'VDD', 'pwr', 'T'), P(6, 'VSS', 'pwr', 'B'), P(29, 'VSS', 'pwr', 'B'),
      P(12, 'NC', 'nc', 'B'), P(13, 'NC', 'nc', 'B'), P(33, 'NC', 'nc', 'B'), P(34, 'NC', 'nc', 'B'),
    ],
    note: 'TQFP-44 10×10, 0.8 mm. ECH + 4×PLL: 8 MHz → 32 MHz. CLKOUT (FOSC/4) yalnız RA6. T1CKI = RC0. LVP=1 (Snap yalnız LVP).',
  },
};

// Pin tipi Türkçe açıklamaları
export const PIN_TYPE_TR = {
  in: 'Giriş', out: 'Çıkış', bidi: 'Çift yönlü', pas: 'Pasif', pwr: 'Besleme girişi', pwo: 'Besleme çıkışı', nc: 'Bağlantısız', oe: 'Açık emetör (ECL)',
};
