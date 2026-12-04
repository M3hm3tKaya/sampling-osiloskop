// Tasarım kılıf kimliği → KiCad footprint adı (TEK KAYNAK: şema dışa aktarımı, PCB kurucu, footprint çıkarıcı)
// KiCad 10 kurulumu: KICAD_DIR ortam değişkeni veya varsayılan kullanıcı kurulumu (%LOCALAPPDATA%\Programs\KiCad\10.0)
export const KICAD_FP_DIR = (process.env.KICAD_DIR || ((process.env.LOCALAPPDATA || '') + '/Programs/KiCad/10.0')).split('\\').join('/') + '/share/kicad/footprints';
export const FP = {
  '0603': { R: 'Resistor_SMD:R_0603_1608Metric', C: 'Capacitor_SMD:C_0603_1608Metric', FB: 'Inductor_SMD:L_0603_1608Metric' },
  '0805': { R: 'Resistor_SMD:R_0805_2012Metric', C: 'Capacitor_SMD:C_0805_2012Metric', FB: 'Inductor_SMD:L_0805_2012Metric' },
  '0603_LED': 'LED_SMD:LED_0603_1608Metric', SOD123: 'Diode_SMD:D_SOD-123', SMA_DIODE: 'Diode_SMD:D_SMA', SMB_DIODE: 'Diode_SMD:D_SMB', 1812: 'Fuse:Fuse_1812_4532Metric',
  'CP_8x10.5': 'Capacitor_SMD:CP_Elec_8x10.5', 'CP_6.3x7.7': 'Capacitor_SMD:CP_Elec_6.3x7.7', 'CP_6.3x5.4': 'Capacitor_SMD:CP_Elec_6.3x5.4', 'CP_4x5.4': 'Capacitor_SMD:CP_Elec_4x5.4',
  IND_12x12: 'Inductor_SMD:L_12x12mm_H8mm', IND_10x10: 'Inductor_SMD:L_10.4x10.4_H4.8', IND_4x4: 'ETS2G:L_KCD43_4.5x4.0',
  SOIC8: 'Package_SO:SOIC-8_3.9x4.9mm_P1.27mm', TQFP32_7x7: 'Package_QFP:TQFP-32_7x7mm_P0.8mm', TQFP44: 'Package_QFP:TQFP-44_10x10mm_P0.8mm',
  QFN16_3x3: 'ETS2G:QFN-16-1EP_3x3mm_P0.5mm_EP1.7x1.7mm_ThermalVias_D0.25', WQFN24_4x4: 'Package_DFN_QFN:WQFN-24-1EP_4x4mm_P0.5mm_EP2.6x2.6mm',
  SOT23_5: 'Package_TO_SOT_SMD:SOT-23-5', SC70_5: 'Package_TO_SOT_SMD:SOT-353_SC-70-5', SOT223: 'Package_TO_SOT_SMD:SOT-223-3_TabPin2',
  DPAK: 'Package_TO_SOT_SMD:TO-252-2', TO263_3: 'Package_TO_SOT_SMD:TO-263-3_TabPin2', TO263_5: 'Package_TO_SOT_SMD:TO-263-5_TabPin3',
  OSC_7x5: 'Oscillator:Oscillator_SMD_EuroQuartz_XO91-4Pin_7.0x5.0mm', SMA_EDGE: 'ETS2G:SMA_EDGE_KH-SMA-KE8',
  TERM_5_08: 'Connector_Phoenix_MSTB:PhoenixContact_MSTBA_2,5_2-G-5,08_1x02_P5.08mm_Horizontal', 'TERM_5.08': 'Connector_Phoenix_MSTB:PhoenixContact_MSTBA_2,5_2-G-5,08_1x02_P5.08mm_Horizontal',
  HDR_1x8: 'Connector_PinHeader_2.54mm:PinHeader_1x08_P2.54mm_Vertical', HDR_1x5: 'Connector_PinSocket_2.54mm:PinSocket_1x05_P2.54mm_Vertical', HDR_1x7: 'Connector_PinSocket_2.54mm:PinSocket_1x07_P2.54mm_Vertical',
  POT_RK09: 'Potentiometer_THT:Potentiometer_Alps_RK09K_Single_Vertical', TP_PAIR: 'ETS2G:TP_RF_GND', MH_M3: 'MountingHole:MountingHole_3.2mm_M3_Pad_Via',
};
export const isTP = (ref) => /^TP\d+$/.test(ref);
export const fpOf = (c) => { if (isTP(c.ref)) return 'ETS2G:TP_RF_GND'; const f = FP[c.fp]; if (!f) return ''; if (typeof f === 'string') return f; return f[c.part] || f[c.part === 'CP' ? 'C' : c.part === 'L' ? 'FB' : 'R'] || Object.values(f)[0]; };
