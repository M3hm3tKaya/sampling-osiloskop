// ============================================================================
// ETS-2G — Parça kütüphanesi (sembol pinleri + elektriksel pin tipleri + kılıf)
// Pin numaraları resmi datasheet'lerden doğrulanmıştır (kaynaklar 'ds' alanında).
// Pin tipi kodları (KiCad ERC ile aynı): in, out, bidi, pas (pasif), pwr (power_in),
// pwo (power_out), nc (no_connect), oe (open_emitter)
// side: L/R/T/B — şema sembolünde pinin çıktığı kenar
// ============================================================================

const P = (num, name, type, side, extra = {}) => ({ num: String(num), name, type, side, ...extra });

export const LIB = {
  // ---------------------------------------------------------------- pasifler
  R: { kind: 'passive', symbol: 'R', prefix: 'R', pins: [P(1, '1', 'pas', 'L'), P(2, '2', 'pas', 'R')] },
  C: { kind: 'passive', symbol: 'C', prefix: 'C', pins: [P(1, '1', 'pas', 'L'), P(2, '2', 'pas', 'R')] },
  CP: { kind: 'passive', symbol: 'CP', prefix: 'C', pins: [P(1, '+', 'pas', 'L'), P(2, '−', 'pas', 'R')] },
  L: { kind: 'passive', symbol: 'L', prefix: 'L', pins: [P(1, '1', 'pas', 'L'), P(2, '2', 'pas', 'R')] },
  FB: { kind: 'passive', symbol: 'FB', prefix: 'FB', pins: [P(1, '1', 'pas', 'L'), P(2, '2', 'pas', 'R')] },
  D: { kind: 'passive', symbol: 'D', prefix: 'D', pins: [P(1, 'K', 'pas', 'R'), P(2, 'A', 'pas', 'L')] },
  DS: { kind: 'passive', symbol: 'DS', prefix: 'D', pins: [P(1, 'K', 'pas', 'R'), P(2, 'A', 'pas', 'L')] },
  TVS: { kind: 'passive', symbol: 'TVS', prefix: 'D', pins: [P(1, 'K', 'pas', 'R'), P(2, 'A', 'pas', 'L')] },
  LED: { kind: 'passive', symbol: 'LED', prefix: 'LED', pins: [P(1, 'K', 'pas', 'R'), P(2, 'A', 'pas', 'L')] },
  PTC: { kind: 'passive', symbol: 'PTC', prefix: 'F', pins: [P(1, '1', 'pas', 'L'), P(2, '2', 'pas', 'R')] },
  BAT54S: {
    kind: 'ic', symbol: 'BAT54S', prefix: 'D', ds: 'https://www.onsemi.com/pdf/datasheet/bat54sl-d.pdf',
    pins: [P(1, 'A1', 'pas', 'B'), P(2, 'K2', 'pas', 'T'), P(3, 'K1/A2', 'pas', 'L')],
  },
  XTAL4: {
    kind: 'passive', symbol: 'XTAL4', prefix: 'Y',
    pins: [P(1, 'X1', 'pas', 'L'), P(2, 'GND', 'pas', 'B'), P(3, 'X2', 'pas', 'R'), P(4, 'GND', 'pas', 'B')],
  },

  // ---------------------------------------------------------------- konnektörler
  SMA: { kind: 'conn', symbol: 'SMA', prefix: 'J', pins: [P(1, 'SIG', 'pas', 'R'), P(2, 'GND', 'pas', 'B')] },
  DCJACK: { kind: 'conn', symbol: 'DCJACK', prefix: 'J', pins: [P(1, '+', 'pas', 'R'), P(2, '−', 'pas', 'R'), P(3, 'SW', 'pas', 'R')] },
  HDR4: { kind: 'conn', symbol: 'HDR', prefix: 'J', pins: [1, 2, 3, 4].map((i) => P(i, String(i), 'pas', 'L')) },
  HDR6: { kind: 'conn', symbol: 'HDR', prefix: 'J', pins: [1, 2, 3, 4, 5, 6].map((i) => P(i, String(i), 'pas', 'L')) },
  TP2: { kind: 'conn', symbol: 'TP2', prefix: 'TP', pins: [P(1, 'SIG', 'pas', 'L'), P(2, 'GND', 'pas', 'B')] },
  TP1: { kind: 'conn', symbol: 'TP1', prefix: 'TP', pins: [P(1, 'SIG', 'pas', 'L')] },
  MH: { kind: 'mech', symbol: 'MH', prefix: 'H', pins: [P(1, '1', 'pas', 'B')] },
  SW2: { kind: 'conn', symbol: 'SW', prefix: 'SW', pins: [P(1, '1', 'pas', 'L'), P(2, '2', 'pas', 'R')] },
  ENC: {
    kind: 'conn', symbol: 'ENC', prefix: 'SW',
    pins: [P('A', 'A', 'pas', 'R'), P('B', 'B', 'pas', 'R'), P('C', 'C', 'pas', 'R'), P('S1', 'S1', 'pas', 'L'), P('S2', 'S2', 'pas', 'L')],
  },

  // ---------------------------------------------------------------- güç entegreleri
  L7805: {
    kind: 'ic', symbol: 'REG3', prefix: 'U', ds: 'https://www.st.com/resource/en/datasheet/l78.pdf',
    pins: [P(1, 'IN', 'pwr', 'L'), P(2, 'GND', 'pwr', 'B'), P(3, 'OUT', 'pwo', 'R')],
    note: 'TO-220: 1=IN, 2=GND, 3=OUT, tab=GND',
  },
  L7905: {
    kind: 'ic', symbol: 'REG3', prefix: 'U', ds: 'https://www.st.com/resource/en/datasheet/l79.pdf',
    pins: [P(2, 'IN', 'pwr', 'L'), P(1, 'GND', 'pwr', 'B'), P(3, 'OUT', 'pwo', 'R')],
    note: 'DİKKAT TO-220: 1=GND, 2=IN, 3=OUT, tab=IN (−9 V!) — 7805 ile pin sırası FARKLI',
  },
  LM1117: {
    kind: 'ic', symbol: 'REG3', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/lm1117.pdf',
    pins: [P(3, 'VIN', 'pwr', 'L'), P(1, 'GND', 'pwr', 'B'), P(2, 'VOUT', 'pwo', 'R')],
    note: 'SOT-223: 1=ADJ/GND, 2=VOUT, 3=VIN, tab = pin 2 (VOUT) — footprint içinde tab pedi de "2" numaralıdır',
  },
  LM2596ADJ: {
    kind: 'ic', symbol: 'LM2596', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/lm2596.pdf',
    pins: [P(1, 'VIN', 'pwr', 'L'), P(5, 'ON/OFF', 'in', 'L'), P(2, 'OUTPUT', 'out', 'R'), P(4, 'FB', 'in', 'R'), P(3, 'GND', 'pwr', 'B')],
    note: 'TO-263-5: 1=VIN 2=OUT 3=GND 4=FB 5=ON/OFF, tab = pin 3 (footprint içinde tab pedi "3"). Ters çeviren modda GND = −VOUT!',
  },
  REF3020: {
    kind: 'ic', symbol: 'REF', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/ref30.pdf',
    pins: [P(1, 'IN', 'pwr', 'L'), P(2, 'OUT', 'pwo', 'R'), P(3, 'GND', 'pwr', 'B')],
  },

  // ---------------------------------------------------------------- analog / RF
  LMH7322: {
    kind: 'ic', symbol: 'LMH7322', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/lmh7322.pdf',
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
    note: 'WQFN-24 4×4 mm, 0.5 mm adım. Çift kanal (A kullanılıyor, B güvenli duruma bağlı). DAP → VEE',
  },
  OPA197: {
    kind: 'ic', symbol: 'OPAMP', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/opa197.pdf',
    pins: [P(3, '+IN', 'in', 'L'), P(2, '−IN', 'in', 'L'), P(6, 'OUT', 'out', 'R'), P(7, 'V+', 'pwr', 'T'), P(4, 'V−', 'pwr', 'B'),
      P(1, 'NC', 'nc', 'B'), P(5, 'NC', 'nc', 'B'), P(8, 'NC', 'nc', 'B')],
  },
  MCP4921: {
    kind: 'ic', symbol: 'MCP4921', prefix: 'U', ds: 'https://ww1.microchip.com/downloads/en/DeviceDoc/21897B.pdf',
    pins: [P(2, 'CS̅', 'in', 'L'), P(3, 'SCK', 'in', 'L'), P(4, 'SDI', 'in', 'L'), P(5, 'LDAC̅', 'in', 'L'),
      P(6, 'VREFA', 'in', 'R'), P(8, 'VOUTA', 'out', 'R'), P(1, 'VDD', 'pwr', 'T'), P(7, 'AVSS', 'pwr', 'B')],
  },

  // ---------------------------------------------------------------- ECL / saat
  MC100LVEP14: {
    kind: 'ic', symbol: 'EP14', prefix: 'U', ds: 'https://www.onsemi.com/pdf/datasheet/mc100lvep14-d.pdf',
    pins: [
      P(13, 'CLK0', 'in', 'L'), P(14, 'CLK0̅', 'in', 'L'), P(16, 'CLK1', 'in', 'L'), P(17, 'CLK1̅', 'in', 'L'),
      P(12, 'CLK_SEL', 'in', 'L'), P(19, 'EN̅', 'in', 'L'), P(15, 'VBB', 'out', 'L'),
      P(1, 'Q0', 'oe', 'R'), P(2, 'Q0̅', 'oe', 'R'), P(3, 'Q1', 'oe', 'R'), P(4, 'Q1̅', 'oe', 'R'),
      P(5, 'Q2', 'oe', 'R'), P(6, 'Q2̅', 'oe', 'R'), P(7, 'Q3', 'oe', 'R'), P(8, 'Q3̅', 'oe', 'R'),
      P(9, 'Q4', 'oe', 'R'), P(10, 'Q4̅', 'oe', 'R'),
      P(18, 'VCC', 'pwr', 'T'), P(20, 'VCC', 'pwr', 'T'), P(11, 'VEE', 'pwr', 'B'),
    ],
    note: 'TSSOP-20. CLK_SEL: L=CLK0, H=CLK1 (açıkta L). EN̅: L=etkin. Kullanılmayan çıkış çifti açık bırakılabilir.',
  },
  MC100EPT20: {
    kind: 'ic', symbol: 'EPT20', prefix: 'U', ds: 'https://www.onsemi.com/pdf/datasheet/mc10ept20-d.pdf',
    pins: [P(7, 'D', 'in', 'L'), P(2, 'Q', 'oe', 'R'), P(3, 'Q̅', 'oe', 'R'), P(8, 'VCC', 'pwr', 'T'), P(5, 'GND', 'pwr', 'B'),
      P(1, 'NC', 'nc', 'B'), P(4, 'NC', 'nc', 'B'), P(6, 'NC', 'nc', 'B')],
    note: 'SOIC-8: 1 NC, 2 Q, 3 Q̅, 4 NC, 5 GND, 6 NC, 7 D, 8 VCC. Açık giriş → Q=H.',
  },
  MC100EPT21: {
    kind: 'ic', symbol: 'EPT21', prefix: 'U', ds: 'https://www.onsemi.com/pdf/datasheet/mc100ept21-d.pdf',
    pins: [P(2, 'D', 'in', 'L'), P(3, 'D̅', 'in', 'L'), P(4, 'VBB', 'out', 'L'), P(7, 'Q', 'out', 'R'), P(8, 'VCC', 'pwr', 'T'), P(5, 'GND', 'pwr', 'B'),
      P(1, 'NC', 'nc', 'B'), P(6, 'NC', 'nc', 'B')],
    note: 'SOIC-8: 1 NC, 2 D, 3 D̅, 4 VBB, 5 GND, 6 NC, 7 Q, 8 VCC. Abs max VCC 3.8 V!',
  },
  LVC1G17: {
    kind: 'ic', symbol: 'BUF', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/sn74lvc1g17.pdf',
    pins: [P(2, 'A', 'in', 'L'), P(4, 'Y', 'out', 'R'), P(5, 'VCC', 'pwr', 'T'), P(3, 'GND', 'pwr', 'B'), P(1, 'NC', 'nc', 'B')],
  },
  LVC1G14: {
    kind: 'ic', symbol: 'INV', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/sn74lvc1g14.pdf',
    pins: [P(2, 'A', 'in', 'L'), P(4, 'Y', 'out', 'R'), P(5, 'VCC', 'pwr', 'T'), P(3, 'GND', 'pwr', 'B'), P(1, 'NC', 'nc', 'B')],
  },
  LVC1G74: {
    kind: 'ic', symbol: 'DFF', prefix: 'U', ds: 'https://www.ti.com/lit/ds/symlink/sn74lvc1g74.pdf',
    pins: [P(2, 'D', 'in', 'L'), P(1, 'CLK', 'in', 'L'), P(7, 'PRE̅', 'in', 'T'), P(6, 'CLR̅', 'in', 'B'),
      P(5, 'Q', 'out', 'R'), P(3, 'Q̅', 'out', 'R'), P(8, 'VCC', 'pwr', 'T'), P(4, 'GND', 'pwr', 'B')],
    note: 'DCT (SM8) / DCU (VSSOP-8): 1 CLK, 2 D, 3 Q̅, 4 GND, 5 Q, 6 CLR̅, 7 PRE̅, 8 VCC',
  },

  // ---------------------------------------------------------------- mikrodenetleyici
  PIC18F25K22: {
    kind: 'ic', symbol: 'PIC', prefix: 'U', ds: 'https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/PIC18%28L%29F2X-4XK22-Data-Sheet-40001412H.pdf',
    pins: [
      P(1, 'RE3/MCLR̅/VPP', 'in', 'L'), P(2, 'RA0/AN0', 'bidi', 'L'), P(3, 'RA1/AN1', 'bidi', 'L'), P(4, 'RA2/AN2', 'bidi', 'L'),
      P(5, 'RA3/VREF+', 'in', 'L'), P(6, 'RA4', 'bidi', 'L'), P(7, 'RA5/SS1', 'bidi', 'L'), P(8, 'VSS', 'pwr', 'B'),
      P(9, 'RA7/OSC1', 'in', 'L'), P(10, 'RA6/OSC2', 'out', 'L'), P(11, 'RC0', 'bidi', 'L'), P(12, 'RC1', 'bidi', 'L'),
      P(13, 'RC2/CCP1', 'bidi', 'L'), P(14, 'RC3/SCK1', 'bidi', 'L'),
      P(15, 'RC4/SDI1', 'bidi', 'R'), P(16, 'RC5/SDO1', 'bidi', 'R'), P(17, 'RC6/TX1', 'bidi', 'R'), P(18, 'RC7/RX1', 'bidi', 'R'),
      P(19, 'VSS', 'pwr', 'B'), P(20, 'VDD', 'pwr', 'T'),
      P(21, 'RB0/INT0', 'bidi', 'R'), P(22, 'RB1/SCL2', 'bidi', 'R'), P(23, 'RB2/SDA2', 'bidi', 'R'), P(24, 'RB3', 'bidi', 'R'),
      P(25, 'RB4/IOC', 'bidi', 'R'), P(26, 'RB5/IOC', 'bidi', 'R'), P(27, 'RB6/PGC', 'bidi', 'R'), P(28, 'RB7/PGD', 'bidi', 'R'),
    ],
    note: 'SOIC-28 (7.5 mm). 64 MHz @ VDD ≥ 2.7 V, −40…+85 °C. ICSP: pin1 MCLR, pin27 PGC, pin28 PGD.',
  },
};

// Pin tipi Türkçe açıklamaları
export const PIN_TYPE_TR = {
  in: 'Giriş', out: 'Çıkış', bidi: 'Çift yönlü', pas: 'Pasif', pwr: 'Besleme girişi', pwo: 'Besleme çıkışı', nc: 'Bağlantısız', oe: 'Açık emetör (ECL)',
};
