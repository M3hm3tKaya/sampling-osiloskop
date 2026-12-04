# EasyEDA Pro — 3B model eşleştirme tablosu

EasyEDA'nın KiCad içe aktarıcısı yalnız model **adını** taşır; STEP geometrisini almaz. Bu yüzden içe aktarılan kartta 3B gövdeler görünmez.
Çözüm: PCB editöründe **Tools → 3D Model Manager** (Araçlar → 3D Model Yöneticisi) penceresinde aşağıdaki her ayak izi için kütüphaneden model arayıp atayın. Ardından **View → 3D Preview** ile kontrol edin. KiCad modelleriyle tam 3B kart: `ETS-2G_3B.step` / `ETS-2G_3B.glb`.

| # | Ayak izi (KiCad) | Adet | Referanslar | KiCad 3B modeli | EasyEDA'da arama önerisi |
|---|---|---|---|---|---|
| 1 | Resistor_SMD:R_0603_1608Metric | 56 | R66 R46 R58 R79 R21 R20 R57 R84 R69 R9 R59 R72 … | R_0603_1608Metric.step | R0603 |
| 2 | Capacitor_SMD:C_0603_1608Metric | 50 | C30 C51 C77 C78 C63 C53 C39 C88 C57 C40 C36 C33 … | C_0603_1608Metric.step | C0603 |
| 3 | Resistor_SMD:R_0805_2012Metric | 16 | R41 R74 R78 R29 R27 R80 R31 R8 R86 R28 R26 R43 … | R_0805_2012Metric.step | R0805 |
| 4 | ETS2G:TP_RF_GND | 13 | TP16 TP19 TP17 TP14 TP15 TP13 TP6 TP20 TP4 TP3 TP5 TP25 … | TP_RF_GND.step | TP_RF_GND |
| 5 | Capacitor_SMD:CP_Elec_6.3x7.7 | 9 | C60 C61 C86 C82 C21 C64 C29 C89 C59 | CP_Elec_6.3x7.7.step | CAP-SMD_BD6.3 |
| 6 | Capacitor_SMD:C_0805_2012Metric | 7 | C87 C20 C22 C62 C24 C83 C81 | C_0805_2012Metric.step | C0805 |
| 7 | MountingHole:MountingHole_3.2mm_M3_Pad_Via | 5 | SCREW2 SCREW4 SCREW3 SCREW5 SCREW1 | — (modeli yok) | MountingHole_3.2mm_M3_Pad_Via |
| 8 | Package_SO:SOIC-8_3.9x4.9mm_P1.27mm | 5 | U19 U9 U17 U3 U10 | SOIC-8_3.9x4.9mm_P1.27mm.step | SOIC-8 |
| 9 | Diode_SMD:D_SOD-123 | 5 | D15 D11 D12 D13 D14 | D_SOD-123.step | D_SOD-123 |
| 10 | LED_SMD:LED_0603_1608Metric | 5 | LED3 LED5 LED2 LED4 LED1 | LED_0603_1608Metric.step | LED0603 |
| 11 | ETS2G:SMA_EDGE_KH-SMA-KE8 | 3 | RF5 RF4 RF3 | SMA_Amphenol_132289_EdgeMount.step | SMA-SMD_KE |
| 12 | Diode_SMD:D_SMA | 3 | D16 D6 D1 | D_SMA.step | SMA |
| 13 | Capacitor_SMD:CP_Elec_8x10.5 | 3 | C25 C68 C84 | CP_Elec_8x10.5.step | CAP-SMD_BD8 |
| 14 | Package_TO_SOT_SMD:SOT-353_SC-70-5 | 2 | U24 U23 | SOT-353_SC-70-5.step | SOT-353 |
| 15 | Package_TO_SOT_SMD:TO-252-2 | 2 | U16 U12 | TO-252-2.step | TO-252-2 |
| 16 | Potentiometer_THT:Potentiometer_Alps_RK09K_Single_Vertical | 2 | U27 U26 | Potentiometer_Alps_RK09K_Single_Vertical.step | RES-ADJ-TH_RK09 |
| 17 | Inductor_SMD:L_12x12mm_H8mm | 2 | L2 L4 | L_Bourns_SRR1260.step | IND-SMD_L12 |
| 18 | Package_TO_SOT_SMD:TO-263-5_TabPin3 | 2 | U29 U14 | TO-263-5_TabPin3.step | TO-263-5 |
| 19 | Capacitor_SMD:CP_Elec_6.3x5.4 | 1 | C65 | CP_Elec_6.3x5.4.step | CAP-SMD_BD6.3 |
| 20 | Package_TO_SOT_SMD:TO-263-3_TabPin2 | 1 | U25 | TO-263-3_TabPin2.step | TO-263-3 |
| 21 | ETS2G:L_KCD43_4.5x4.0 | 1 | L1 | L_Bourns-SRN4018.step | L_KCD43_4.5x4.0 |
| 22 | ETS2G:QFN-16-1EP_3x3mm_P0.5mm_EP1.7x1.7mm_ThermalVias_D0.25 | 1 | U2 | QFN-16-1EP_3x3mm_P0.5mm_EP1.7x1.7mm.step | QFN-16_L3.0-W3.0 |
| 23 | Connector_Phoenix_MSTB:PhoenixContact_MSTBA_2,5_2-G-5,08_1x02_P5.08mm_Horizontal | 1 | U5 | PhoenixContact_MSTBA_2,5_2-G-5,08_1x02_P5.08mm_Horizontal.step | CONN-TH_2P-P5.08 |
| 24 | Fuse:Fuse_1812_4532Metric | 1 | F1 | R_1812_4532Metric.step | Fuse_1812_4532Metric |
| 25 | Connector_PinHeader_2.54mm:PinHeader_1x08_P2.54mm_Vertical | 1 | U11 | PinHeader_1x08_P2.54mm_Vertical.step | HDR-TH_08P-P2.54-V |
| 26 | Inductor_SMD:L_10.4x10.4_H4.8 | 1 | L5 | L_Wuerth_HCI-1040.step | IND-SMD_L10.4 |
| 27 | Package_DFN_QFN:WQFN-24-1EP_4x4mm_P0.5mm_EP2.6x2.6mm | 1 | U18 | QFN-24-1EP_4x4mm_P0.5mm_EP2.6x2.6mm.step | WQFN-24_L4.0-W4.0 |
| 28 | Package_QFP:TQFP-44_10x10mm_P0.8mm | 1 | U6 | TQFP-44_10x10mm_P0.8mm.step | TQFP-44_L10.0 |
| 29 | Oscillator:Oscillator_SMD_EuroQuartz_XO91-4Pin_7.0x5.0mm | 1 | U20 | Oscillator_SMD_Abracon_ASV-4Pin_7.0x5.1mm.step | Oscillator_SMD_EuroQuartz_XO91-4Pin_7.0x5.0mm |
| 30 | Package_QFP:TQFP-32_7x7mm_P0.8mm | 1 | U8 | TQFP-32_7x7mm_P0.8mm.step | TQFP-32_L7.0 |
| 31 | Capacitor_SMD:CP_Elec_4x5.4 | 1 | C69 | CP_Elec_4x5.4.step | CAP-SMD_BD4 |
| 32 | Diode_SMD:D_SMB | 1 | U28 | D_SMB.step | SMB |
| 33 | Package_TO_SOT_SMD:SOT-23-5 | 1 | U1 | SOT-23-5.step | SOT-23-5 |
| 34 | Connector_PinSocket_2.54mm:PinSocket_1x07_P2.54mm_Vertical | 1 | H1 | PinSocket_1x07_P2.54mm_Vertical.step | HDR-TH_07P-P2.54-V-F |
| 35 | Inductor_SMD:L_0603_1608Metric | 1 | L3 | L_0603_1608Metric.step | L_0603_1608Metric |
| 36 | Connector_PinSocket_2.54mm:PinSocket_1x05_P2.54mm_Vertical | 1 | U22 | PinSocket_1x05_P2.54mm_Vertical.step | HDR-TH_05P-P2.54-V-F |
| 37 | Package_TO_SOT_SMD:SOT-223-3_TabPin2 | 1 | U7 | SOT-223.step | SOT-223-3 |
