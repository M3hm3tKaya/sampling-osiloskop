# ETS-2G rev2 — Şema düzeltme raporu

Kaynak: `SCH_Schematic1_2026-12-04.pdf` (PDF'ten geometrik olarak çıkarılan netlist: `sampling/analiz/kullanici_netlist.json`), `OPA141AIDR.txt`, `Malzeme_Listesi-v2.xlsx`, datasheet klasörü (`sampling/analiz/*.md`, her bilgi sayfa numaralı).
Referans numaraları sizin şemanızdakiyle aynıdır; yeni parçalar mevcut numaraların devamından numaralandı.

## 1. Kritik hatalar (devre çalışmazdı veya zarar görürdü)

| Konu | Sizin şemanız | Düzeltme | Neden (datasheet) |
|---|---|---|---|
| LE polaritesi ↔ DFF fazı | U18 LEA ← U8 Q̅, LEA̅ ← U8 Q | U18 LEA ← U8 Q (pin 21), LEA̅ ← U8 Q̅ (pin 20) | LMH7322'de LE = 1 → TUT. Sizin bağlantınızla örnek gecikmeli saatin DÜŞEN kenarında (T/2 + d) alınıyor, DFF ise ters saatle T/2 + δ (δ = 0.7–3.3 ns) anında okuyor → karşılaştırıcı hâlâ İZLEME modunda; gecikme kodu örnekleme anını hiç değiştirmiyordu. Yeni: örnek t = d, tutma d … T/2 + d, DFF T/2 + δ'da tutulan değeri okur. |
| SY100EP195V VCC pinleri | Pin 18, 19, 22 yalnız C42/C43'e bağlı | Pin 13, 18, 19, 22 → +3V3 | Çıkış katı (Q/Q̅, ≈ 45 mA) beslemesini yonga içi metalden pin 13 üzerinden alıyordu. Datasheet: tüm VCC pinleri beslenmeli (s.11). |
| LM1085 ısınması | 12 V → 5.73 V, ≈ 0.50 A | LM2596 düşürücü (U29) 12 → 5.08 V, LM1085 doğrudan +3V3 (RF) | Eski: P ≈ 3.1 W → TJ ≈ 152 °C (sınır 125 °C). Yeni: P ≈ 0.90 W → TJ ≈ 62 °C. |
| AZ1117 (RF rayı) ısınması | 5.73 V → 3.3 V, ≈ 0.44 A | Kaldırıldı (U4); RF rayı TO-263 LM1085'te | Eski: P ≈ 1.07 W, SOT-223 100 °C/W → TJ ≈ 132 °C. |
| PIC saat çıkışı | Si53361 CLK1 ← RC0 | CLK1 ← RA6/CLKOUT (R89 33 Ω) | RC0'da saat üreten çevre birimi yok (FOSC/4 yalnız RA6; RC0'daki P2B PWM'i P2A ile RC1 = OLED RES'i de sürerdi). |
| LMH7322 B kanalı girişleri | INB− 10 kΩ → 3.3 V, INB+ 10 kΩ → GND | INB− 10 kΩ → GND, INB+ = +0.16 V (R79 20 kΩ / R66 1 kΩ) | INB− = 3.3 V giriş aralığı dışında (VCCI − 2 = +3.0 V); fark 3.3 V > VRID ±1 V → giriş kenetleme diyotları sürekli iletimdeydi. |
| Zayıflatıcı oranı | 10× (−19.8 dB): 60 Ω şönt / 240 Ω / 60∥50 Ω | 9.54 dB (÷3) π: 100 Ω / 66 Ω / 100 Ω + 50 Ω sonlandırma | İstenen 9.54 dB; ±6.144 V tam ölçek → karşılaştırıcıda ±2.048 V. |

## 2. Değişen parçalar (değer / parça / bağlantı)

| Ref | Eski | Yeni | Gerekçe |
|---|---|---|---|
| F1 | FSMD110-33R | FSMD150-24R (Fuzetec FSMD150-24R) | Açıklama dosyanızdaki seçime (FSMD150-24R) uyduruldu. 1.1 A versiyon 65 °C üstü kart sıcaklığında yük akımına yaklaşır; LM2596 açılış darbesi (≈5 A, ≥2 ms) 1.5 A versiyonu attırmaz (≈1 s). |
| U28 | SMBJ13A | SMBJ15A (SMBJ15A-HT (Hottech)) | SMBJ13A'nın VRWM'si 13 V: 12 V ±%5 adaptörde (12.6 V) yalnız 0.4 V pay kalıyor, yüksüz adaptörde sızıntı/ısınma. SMBJ15A ile pay 2.4 V; VC 24.4 V tüm regülatörlerin mutlak sınırının altında. |
| C64 | — | 100µF/35V (MRW-035V101ME077-T/R (100 µF 35 V, Φ6.3×7.7)) | Görevi: LM1085 girişi yerine artık +12 V ana giriş topluyu (LM1085 artık 5 V hattan beslenir). |
| C62 | — | 100nF/50V (CL21B104KBCNNNC (100 nF 50 V)) | Paket 0805 / 50 V (12 V hatta 16 V'luk 0603 yerine; TVS kenetlemesinde 24 V görür). |
| U25 | 12 V → 5.73 V ön regülatör (iki AZ1117'yi besliyordu) | LM1085ISX-ADJ (TI LM1085ISX-ADJ/NOPB) | Görev değişti: +5.08 V'tan doğrudan +3.365 V RF rayını üretir. Kayıp ≈0.9 W (maks yük) → TJ ≈ 62 °C (25 °C ortam). TO-263 tab bakırı 3.3 V netidir. |
| R54 | 430 Ω (5.73 V için) | 82Ω 1% (CRCW060382R0FKEA (82 Ω %1)) | VOUT = 1.25·(1+202/120) + 55 µA·202 Ω = 3.365 V. (3.3 V üstü bilinçli: MC100LVELT20 VOH(min) = VCC−1.145 V, EP195 VIHCMR ≥ 2.0 V → VCC ≥ 3.145 V şartında 155 mV pay.) |
| C66 | 10 µF | 10µF/10V (CL10A106MP8NNNC (10 µF 10 V)) | 0603 seramik (ADJ ≈ 2.1 V). |
| U7 | — | AZ1117CH-3.3 (Diodes AZ1117CH-3.3TRG1) | Girişi 5.73 V yerine +5.08 V (kayıp ≈0.12 W). |
| LED4 | KT-0603W (beyaz) | KIRMIZI (LTST-C190KRKT (0603 kırmızı)) | Excel'deki kırmızı LED. Beyaz/yeşil LED'in VF'si (≈2.8–3.3 V) 3.3 V rayında yetersiz. |
| LED2 | KT-0603W (beyaz) | KIRMIZI (LTST-C190KRKT (0603 kırmızı)) | Excel'deki kırmızı LED. |
| LED1 | KT-0603W (beyaz) | YEŞİL (HL-PST-1608U51GC (0603 yeşil)) | Excel'deki yeşil LED (VF 2.6–3.3 V → 5 V rayında yeterli). |
| C22 | — | 100nF/50V (CL21B104KBCNNNC (100 nF 50 V)) | Paket 0805 / 50 V. |
| C24 | 4.7 µF (gerilim belirtilmemiş) | 4.7µF/50V (CL21A475KBQNNNE (4.7 µF 50 V X5R)) | 50 V seçildi: bu kondansatör 20.1 V (kenetlemede 32.5 V) görür; 25 V'luk parça yetmez. |
| LED3 | KT-0603W (beyaz) | YEŞİL (HL-PST-1608U51GC (0603 yeşil)) | Excel'deki yeşil LED. |
| R70 | 120 Ω (R70 ∥ R71 = 60 Ω şönt, 10× zayıflatıcı) | 200Ω 1/4W (PS03W4F2000T5E (200 Ω %1 1/4 W, 0603) — Excel dışı, aynı seri) | 9.54 dB (÷3) π: Rşönt = 50·(K+1)/(K−1) = 100 Ω. Excel'de 100 Ω yükü taşıyan (0.377 W) tek parça yok → iki adet 1/4 W 200 Ω paralel. |
| R71 | 120 Ω | 200Ω 1/4W (PS03W4F2000T5E (200 Ω %1 1/4 W)) | R70 ile aynı. |
| R74 | 240 Ω | 33Ω 1/3W (HP05W3F330JT5E (33 Ω %1 1/3 W)) | Rseri = 50·(K²−1)/(2K) = 66.67 Ω → 2 × 33 Ω 1/3 W (0805). Gerçek: Zin = 49.75 Ω, zayıflatma 9.51 dB. |
| R72 | 120 Ω (R72 ∥ R73) | 100Ω 1% (WR06X1000FGL (100 Ω %1 1/10 W)) | π çıkış şöntü = 100 Ω. |
| U18 | — | LMH7322SQ (TI LMH7322SQ/NOPB) | LEA ↔ LEA̅ yer değiştirdi (LEA ← EP195 Q, LEA̅ ← EP195 Q̅). Ayrıntı: zamanlama analizi. INB− artık 10 kΩ ile GND'de, INB+ ≈ +0.157 V (giriş aralığı içinde). |
| R66 | 10 kΩ → GND | 1k (0603SAJ0102T5E (1 kΩ %5 1/10 W)) | Kullanılmayan kanalın girişleri tanımlı ve küçük bir farkla (+0.16 V, /fark/ < 1 V) sabitlenir. |
| R67 | 10 kΩ → 3.3 V | 10k (0603SAJ0103T5E (10 kΩ %5)) | INB− = 3.3 V, giriş aralığının (VCCI−2 = +3.0 V) dışındaydı; ayrıca fark 3.3 V → giriş kenetleme diyotları iletir. |
| R31 | — | 82Ω (0805S8J0820T5E (82 Ω %5 1/8 W)) | Paket 0805 (0603 1/10 W'ta %71 yük). |
| R33 | — | 82Ω (0805S8J0820T5E (82 Ω %5 1/8 W)) | Paket 0805. |
| R43 | — | 82Ω (0805S8J0820T5E (82 Ω %5 1/8 W)) | Paket 0805. |
| R41 | — | 82Ω (0805S8J0820T5E (82 Ω %5 1/8 W)) | Paket 0805. |
| U17 | — | OPA141AID (TI OPA141AIDR) | DC geri besleme R36 sonrası VTH düğümünden alınır: LMH7322 giriş kenetleme akımı (/fark/ > 1.3 V iken mA mertebesi) R36'da IR hatası yaratıyordu (≈0.1–0.4 V); şimdi döngü içinde düzeltilir. |
| R26 | 10 kΩ %5 | 10k 1% (0805S8F1002T5E (10 kΩ %1 1/8 W)) | %1 (Excel 0805 10 kΩ %1): kazanç/ofset hatası ±%10 → ±%2. |
| R27 | 20 kΩ %5, op-amp çıkışından | 10k 1% (0805S8F1002T5E (10 kΩ %1 1/8 W)) | 20 kΩ = 2 × 10 kΩ %1; geri besleme R36 sonrası VTH düğümünden (çift geri besleme). |
| R28 | 20 kΩ %5 | 10k 1% (0805S8F1002T5E (10 kΩ %1 1/8 W)) | 2 × 10 kΩ %1. |
| R29 | 10 kΩ %5 | 10k 1% (0805S8F1002T5E (10 kΩ %1 1/8 W)) | %1. |
| U2 | — | Si53361-B-GM (Skyworks Si53361-B-GM) | CLK1 artık RA6/CLKOUT'tan (RC0'da saat çıkışı yok). Çıkış ataması PCB geometrisine göre yeniden yapıldı (8 çıkış aynı saatin kopyası): CLK OUT ← Q3–Q7 (aynı köşe), LVELT20 ← Q2, DFF saati ← Q1, PIC RC0/T1CKI ← Q0 (RB4 yerine). Tüm sürücü çıkışlarında 33 Ω seri direnç (datasheet Rs = 33 Ω). |
| R7 | Q4 → R7 | 33Ω (0603SAF330JT5E (33 Ω %1)) | Çıkış ataması: Q2. |
| R8 | — | 82Ω (0805S8J0820T5E (82 Ω %5 1/8 W)) | Paket 0805 (70 mW). |
| R11 | — | 82Ω (0805S8J0820T5E (82 Ω %5 1/8 W)) | Paket 0805. |
| U8 | — | SY100EP195VTG (Microchip SY100EP195VTG) | VCC pinleri 18, 19, 22 yalnız C42/C43'e bağlıydı (3.3 V'a değil) → +3V3'e bağlandı. Q → LEA, Q̅ → LEA̅ (yer değişimi). |
| C42 | — | 100nF (MCF03KTB160104 (100 nF 16 V)) | Bağlı olduğu VCC pinleri artık +3V3'te. |
| C43 | — | 10nF (0603B103J500CT (10 nF 50 V)) | Bağlı olduğu VCC pinleri artık +3V3'te. |
| U6 | — | PIC16F1939-I/PT (Microchip PIC16F1939-I/PT) | RA6/CLKOUT → Si53361 CLK1 (RC0 yerine). RC0/T1CKI ← Si53361 Q5 (RB4 yerine; RB4'te sayıcı yok). Kullanılmayan pinler (RA2, RA3, RA5, RB4, RB5, RC2) firmware'de çıkış-LOW yapılmalı. |
| U20 | EN (pin 1) bağlantısız | CB3LV-3I-8M0000 (CTS CB3LV-3I-8M0000) | EN → VDD: datasheet "açık = çıkış" diyor ama iç pull-up değeri belirtilmemiş; gürültülü kartta yanlışlıkla Hi-Z olmasın. |
| U11 | 1×5 başlık | MPLAB SNAP (1×8 erkek pin başlık 2.54 mm) | Snap'in konnektörü 8 pinli: 1×8 başlık ile pin 1 hizası yanlış takılamaz (pin 1 ▲ işaretli). 1–5 sırası sizinkiyle aynı. |
| U22 | 1×3 başlık (1 RX, 2 GND, 3 TX) | CP2102 HW-598 (1×5 dişi soket 2.54 mm) | Modül doğrudan takılabilsin diye pin sırası modülle aynı yapıldı; TXD → RC7 (RX), RXD ← RC6 (TX). |
| LED5 | KT-0603W (beyaz) | KIRMIZI (LTST-C190KRKT (0603 kırmızı)) | Excel'deki kırmızı LED (beyaz LED 3.3 V GPIO'dan ≈0.3 mA ile çok sönük). |
| SCREW1 | Bağlantısız | M3 (M3 vida + aralayıcı) | GND'ye bağlandı (RF kartında kasa/ekran sürekliliği ve ESD yolu). |
| SCREW2 | Bağlantısız | M3 (M3 vida + aralayıcı) | GND'ye bağlandı (RF kartında kasa/ekran sürekliliği ve ESD yolu). |
| SCREW3 | Bağlantısız | M3 (M3 vida + aralayıcı) | GND'ye bağlandı (RF kartında kasa/ekran sürekliliği ve ESD yolu). |
| SCREW4 | Bağlantısız | M3 (M3 vida + aralayıcı) | GND'ye bağlandı (RF kartında kasa/ekran sürekliliği ve ESD yolu). |
| SCREW5 | Bağlantısız | M3 (M3 vida + aralayıcı) | GND'ye bağlandı (RF kartında kasa/ekran sürekliliği ve ESD yolu). |

## 3. Yeni eklenen parçalar

| Ref | Değer | Paket | Görev | Not |
|---|---|---|---|---|
| U29 | LM2596DSADJR4G | TO263_5 | Anahtarlamalı düşürücü: +12 V → +5.08 V (LM1085 ve AZ1117'yi besler). | LM1085 12 V'tan 5.73 V üretirken ≈3.1 W harcıyordu (TJ ≈ 152 °C, sınır 125 °C) ve RF hattındaki AZ1117 ≈1 W (TJ ≈ 125–140 °C). Düşürücü ile lineer kayıplar ≈0.85 W'a iner. |
| C82 | 100µF/35V | CP_6.3x7.7 | U29 giriş kondansatörü — VIN (pin 1) ile GND (pin 3) arasına, IC'ye en yakın. |  |
| C83 | 100nF/50V | 0805 | U29 VIN HF dekuplajı. |  |
| D16 | SS34 | SMA_DIODE | U29 serbest dönüş (catch) Schottky diyodu. |  |
| L4 | 100µH | IND_12x12 | U29 güç bobini (E·T = 19.5 V·µs, ΔI ≈ 0.20 A, CCM). |  |
| C84 | 220µF/25V | CP_8x10.5 | U29 çıkış kondansatörü (düşük ESR elektrolitik). |  |
| C85 | 100nF | 0603 | +5V0 HF dekuplajı. |  |
| R85 | 4.7k 1% | 0603 | U29 geri besleme R1 (FB → GND), 1–5 kΩ aralığında (datasheet). |  |
| R86 | 10k 1% | 0805 | U29 geri besleme R2 üst parçası (R2 = R86 + R87 = 14.7 kΩ). |  |
| R87 | 4.7k 1% | 0603 | U29 geri besleme R2 alt parçası. VOUT = 1.23·(1+14.7/4.7) = 5.08 V. |  |
| L5 | 22µH | IND_10x10 | +5V0 LC son filtre bobini (anahtarlama gürültüsünü RF/ECL rayından ayırır). |  |
| C86 | 100µF/35V | CP_6.3x7.7 | LC filtre kondansatörü. |  |
| C87 | 4.7µF/50V | 0805 | LC filtre HF kondansatörü (elektrolitiğin ESR'sini 150 kHz'te by-pass eder). |  |
| C88 | 100nF | 0603 | +5V0F HF dekuplajı. |  |
| R88 | 120Ω 1% | 0603 | LM1085 R2 alt parçası. | (R2 = 202 Ω, Excel'de tek parça yok) |
| C89 | 100µF/35V | CP_6.3x7.7 | Ters çevirici CIN: datasheet Fig. 22'deki gibi +VIN ile IC GND (−VOUT) arasında. Normalde 20.1 V, TVS kenetlemesinde 32.5 V görür → 35 V. | onsemi uygulama devresinde CIN 100 µF, +VIN ile −VOUT arasındadır. Yalnız 4.7 µF ile anahtarlama akımı sistem GND üzerinden dolaşıyordu. |
| C81 | 4.7µF/50V | 0805 | LC filtre HF kondansatörü: elektrolitiğin ESR'si (≤1.86 Ω) yüzünden 150 kHz'te zayıflatma −21 dB'de kalıyordu. | 150 kHz'te filtre zayıflatmasını ≈ −21 dB'den ≈ −45 dB'ye çıkarır. |
| R78 | 33Ω 1/3W | 0805 | π seri kolu 2/2. | (R74 ile seri) |
| R79 | 20k | 0603 | B kanalı INB+ bölücü üst direnci. |  |
| R80 | 10k 1% | 0805 | Rf 2/2. | (R27 ile seri) |
| R81 | 10k 1% | 0805 | +IN bölücü üst 2/2. | (R28 ile seri) |
| R82 | 220Ω | 0603 | Tetik girişi seri koruma: −5 V'luk bir girişte kenetleme akımını 20 mA ile sınırlar (LVC1G17 IIK ≤ 50 mA). 220 Ω · 4.5 pF = 1 ns. | SMA doğrudan LVC1G17 girişine bağlıydı (koruma yok). |
| R83 | 10k | 0603 | Tetik girişi açıkken tanımlı LOW (gürültüyle yanlış tetiği önler). |  |
| R90 | 33Ω | 0603 | Q1 → COMP_CLK kaynak sonlandırma (datasheet Rs = 33 Ω). |  |
| R91 | 33Ω | 0603 | Q0 → PIC RC0/T1CKI kaynak sonlandırma. |  |
| R89 | 33Ω | 0603 | PIC CLKOUT (FOSC/4 = 8 MHz) → Si53361 CLK1 seri sonlandırma. |  |
| R84 | 220Ω | 0603 | RES seri direnç: RC1, 200 nF'ı (C74 + modüldeki 100 nF) doğrudan boşaltmasın. |  |

## 4. Kaldırılan parçalar

| Ref | Sizin şemanızda | Neden |
|---|---|---|
| U4 | AZ1117CH-3.3 (RF 3.3 V rayı, 5.73 V girişli) | ≈1 W kayıp, TJ 125–140 °C. Görevini TO-263 kılıflı LM1085 (U25) devraldı. |
| C8 | 100 nF (U4 girişi) | U4 kaldırıldı. |
| C67 | 10 µF (U4 girişi) | U4 kaldırıldı. |
| C9 | 100 nF (U4 çıkışı) | U4 kaldırıldı (+3V3 dekuplajı C63/C68 ve entegre yanındaki kondansatörlerle). |
| C70 | 22 µF (U4 çıkışı) | U4 kaldırıldı. |
| D10 | B5819W (U4 koruması) | U4 kaldırıldı (LM1085 koruması D6). |
| R73 | 120 Ω (eski çıkış şöntünün yarısı) | π çıkış şöntü tek 100 Ω (R72) oldu. |
| R37 | 10 kΩ (RHYSA–RHREFA histerezis direnci) | Kaldırıldı: TI datasheet s.23 — histerezis istenmiyorsa RHYS açık bırakılır (RHREF içeride VEE’ye bağlı). 10 kΩ ≈ 9–12 mV histerezis örnekleyicide eşiği önceki karara bağlı olarak ±5 mV kaydırıyordu; ayrıca pin 6/9 çevresindeki yer LE/VTH/VCCI kaçışlarına gerekli. |
| R17 | 4.7 kΩ (D10 → GND) | Kaldırıldı: D10 yalnız CASCADE/C̅A̅S̅C̅A̅D̅E̅ çıkışlarını sürer (datasheet s.11); kaskad kullanılmadığından D10 önemsizdir ve iç 75 kΩ pull-down zaten LOW yapar. Pin kaçışı DLY_IN Thevenin bölgesini tıkıyordu. |

## 5. Excel dışı / alternatif parçalar

| Ref | Parça | Neden |
|---|---|---|
| R70, R71 | 200 Ω %1 1/4 W 0603 (PS03W4F2000T5E — Excel'deki 240R/120R 1/4 W ile aynı seri) | π giriş şöntü 100 Ω DC tam ölçekte 0.377 W taşır; Excel'de bunu taşıyan 100 Ω yok. 2 × 200 Ω paralel: parça başı 189 mW DC / 94 mW sinüs (1/4 W). |
| U26, U27 | B10K 9 mm dikey potansiyometre | Sizin şemanızda var, Excel listesinde yok. |
| RF3, RF4, RF5 | SMA kenar (Kinghelm KH-SMA-KE8-G ölçüleri) | Excel'de parça numarası yok (rfmarket). Footprint datasheet çiziminden: merkez pin Ø0.95, 4 toprak bacağı, 5.1 mm aralık. |

Sizin şemanızda kullandığınız alternatif (klasörde "alternatif" alt klasörlü) parçalar korunmuştur: **LMH7322** (örnekleme kapısı), **OPA141** (op-amp), **SY100EP195V** (gecikme hattı), **PIC16F1939** (MCU — Excel'de kırmızı işaretli PIC16F18876-I/P yerine), **MCP4921**, **MCP1501**. Kırmızı satırlardaki parçalar (PIC16F18876-I/P, 40 pin soket, AMS1117-3.3, AMS1117-5.0) kullanılmadı.

## 6. Hesaplar

- **Zayıflatıcı:** Rşönt = 50·(K+1)/(K−1) = 100 Ω, Rseri = 50·(K²−1)/(2K) = 66.67 Ω (K = 3). Seçilen 100 / 66 / 100 Ω + 50 Ω: Zin = 49.75 Ω, A = 9.51 dB. Güç (tam ölçek DC): R70/R71 189 mW (1/4 W), R74/R78 126 mW (1/3 W), R72/R75/R76 42 mW (1/10 W).
- **Eşik:** VTH = 2.048 − 2·VDAC, 1 LSB = 1 mV (girişte 3 mV). OPA141 +IN = 0.683 V. Çift geri besleme (R27+R80 VTH düğümünden, C31 100 pF op-amp çıkışından): faz payı ≈ 90°, tepe yok, −3 dB ≈ 110 kHz.
- **Zamanlama:** saat ≤ 20.5 MHz (en kötü, %40 görev; tipik 39 MHz); gecikme kodu ≥ 117 (en kötü köşede DFF tutma); pencere ≈ 7.65 ns; adım ≈ 8.49 ps; geri adım -86 ps @ kod 512 → kalibrasyon tablosu gerekli.
- **CLK OUT:** 5 × (220 + 17) Ω ∥ = 47.4 Ω kaynak → 50 Ω yükte 1.73 Vpp.
- **Güç:** +3V3 442/546 mA, +3V3D 34/55 mA, +5V 15/28 mA, −5V 47/78 mA; 12 V giriş 303/408 mA.
  - U25 LM1085-ADJ (+3V3 RF/ECL): P = 0.90 W, TJ ≈ 62 °C (25 °C ortam)
  - U7 AZ1117-3.3 (+3V3D): P = 0.12 W, TJ ≈ 37 °C (25 °C ortam)
  - U12 L78M05 (+5V analog): P = 0.26 W, TJ ≈ 49 °C (25 °C ortam)
  - U16 MC79M05 (−5V): P = 0.27 W, TJ ≈ 49 °C (25 °C ortam)
- **130/82 Ω Thevenin sorunuz:** Doğru. 130 ∥ 82 = 50.3 Ω, Vth = 3.365·82/212 = 1.30 V ≈ VCC − 2 V. Açık emetörlü LVPECL/RSPECL çıkışlar için şart (EP195 datasheet Fig. 9-1 aynısı; LMH7322 test yükü 50 Ω → VCCO − 2 V). Sonlandırma alıcı tarafına konur: DLY → U8 (4.6 mm), CMP → U19 (4.7–4.9 mm). LE çiftinde doğu (LE) 130 Ω pine 1.8 mm, 82 Ω 3.5 mm. Batıda (LE̅) pin 5 dekuplajı (C36) araya girdiği için 82 Ω 4.8 mm, 130 Ω 6.5 mm. İletim hattı benzetimine göre (50 Ω, 6 ps/mm, tr 150 ps, 1.5 pF giriş) LE pinindeki aşma ilk yerleşimdeki 317 mV'tan 184 mV (LE) / 270 mV'a (LE̅) indi; ideal uçta bile 99 mV (düşük empedanslı sürücü + giriş kapasitesi). Mutlak sınırın altında; örnekleme anı yükselen kenarın geçişinde belirlendiği için kalan biçim bozulması sabit gecikme olarak kalibrasyona girer.

## 6a. Tüm dirençlerin güç kaybı (en kötü statik durum)

Her direnç için en kötü durum alındı: saat durup ECL hattı HIGH/LOW kalırsa, çıkış kısa devre, iki çıkış çatışması, ray toleransı üst sınırı (+3V3 3.40 V, +5V 5.2 V). Anma: 0603 = 0.1 W, 0805 = 0.125 W, "1/4 W" / "1/3 W" yazanlar güç serisi. Ölçüt: ≤ %70 (kalın film dirençler 70 °C ortama kadar tam anma gücü taşır). Zayıflatıcıda ±6.144 V tam ölçek sinüs; DC/kare dalga parantez içinde.

| Ref | Değer | Paket | P (en kötü) | Anma | Yük | Varsayım |
|---|---|---|---|---|---|---|
| R31 | 82Ω | 0805 | 76.5 mW | 125 mW | %61 | VOH,max 2.50 V², hat HIGH'da sabit (saat durursa) |
| R33 | 82Ω | 0805 | 76.5 mW | 125 mW | %61 | VOH,max 2.50 V², hat HIGH'da sabit (saat durursa) |
| R8 | 82Ω | 0805 | 76.5 mW | 125 mW | %61 | VOH,max 2.50 V², hat HIGH'da sabit (saat durursa) |
| R11 | 82Ω | 0805 | 76.5 mW | 125 mW | %61 | VOH,max 2.50 V², hat HIGH'da sabit (saat durursa) |
| R43 | 82Ω | 0805 | 70.2 mW | 125 mW | %56 | VOH,max 2.40 V², LMH7322 çıkışı |
| R41 | 82Ω | 0805 | 70.2 mW | 125 mW | %56 | VOH,max 2.40 V², LMH7322 çıkışı |
| R2 | 220Ω | 0603 | 45.3 mW | 100 mW | %45 | çıkış kısa devre: 3.4/47.4 Ω/5 (50 Ω yükte 7.0 mA) |
| R3 | 220Ω | 0603 | 45.3 mW | 100 mW | %45 | çıkış kısa devre: 3.4/47.4 Ω/5 (50 Ω yükte 7.0 mA) |
| R4 | 220Ω | 0603 | 45.3 mW | 100 mW | %45 | çıkış kısa devre: 3.4/47.4 Ω/5 (50 Ω yükte 7.0 mA) |
| R5 | 220Ω | 0603 | 45.3 mW | 100 mW | %45 | çıkış kısa devre: 3.4/47.4 Ω/5 (50 Ω yükte 7.0 mA) |
| R6 | 220Ω | 0603 | 45.3 mW | 100 mW | %45 | çıkış kısa devre: 3.4/47.4 Ω/5 (50 Ω yükte 7.0 mA) |
| R70 | 200Ω 1/4W | 0603 | 94.4 mW | 250 mW | %38 (DC %75) | ±6.144 V tam ölçek sinüs (DC: R70 189 / R74 126 / R72 42 mW) |
| R71 | 200Ω 1/4W | 0603 | 94.4 mW | 250 mW | %38 (DC %75) | ±6.144 V tam ölçek sinüs (DC: R70 189 / R74 126 / R72 42 mW) |
| R30 | 130Ω 1% | 0603 | 29.1 mW | 100 mW | %29 | (VCC 3.4 − VOL,min 1.46)², EP195/LVELT20 hattı LOW'da sabit |
| R32 | 130Ω 1% | 0603 | 29.1 mW | 100 mW | %29 | (VCC 3.4 − VOL,min 1.46)², EP195/LVELT20 hattı LOW'da sabit |
| R9 | 130Ω 1% | 0603 | 29.1 mW | 100 mW | %29 | (VCC 3.4 − VOL,min 1.46)², EP195/LVELT20 hattı LOW'da sabit |
| R10 | 130Ω 1% | 0603 | 29.1 mW | 100 mW | %29 | (VCC 3.4 − VOL,min 1.46)², EP195/LVELT20 hattı LOW'da sabit |
| R72 | 100Ω 1% | 0603 | 21.0 mW | 100 mW | %21 (DC %42) | ±6.144 V tam ölçek sinüs (DC: R70 189 / R74 126 / R72 42 mW) |
| R75 | 100Ω 1% | 0603 | 21.0 mW | 100 mW | %21 (DC %42) | ±6.144 V tam ölçek sinüs (DC: R70 189 / R74 126 / R72 42 mW) |
| R76 | 100Ω 1% | 0603 | 21.0 mW | 100 mW | %21 (DC %42) | ±6.144 V tam ölçek sinüs (DC: R70 189 / R74 126 / R72 42 mW) |
| R42 | 130Ω 1% | 0603 | 19.7 mW | 100 mW | %20 | (VCC 3.4 − VOL,min 1.80)², LMH7322 hattı LOW'da sabit |
| R40 | 130Ω 1% | 0603 | 19.7 mW | 100 mW | %20 | (VCC 3.4 − VOL,min 1.80)², LMH7322 hattı LOW'da sabit |
| R74 | 33Ω 1/3W | 0805 | 62.9 mW | 333 mW | %19 (DC %38) | ±6.144 V tam ölçek sinüs (DC: R70 189 / R74 126 / R72 42 mW) |
| R78 | 33Ω 1/3W | 0805 | 62.9 mW | 333 mW | %19 (DC %38) | ±6.144 V tam ölçek sinüs (DC: R70 189 / R74 126 / R72 42 mW) |
| R88 | 120Ω 1% | 0603 | 13.3 mW | 100 mW | %13 | I = Vref,max(1.262) / R53 (LM1085 ADJ) |
| R51 | 1k | 0603 | 11.6 mW | 100 mW | %12 | çatışma (iki çıkış zıt sürerse) — koruma direnci |
| R50 | 1k | 0603 | 11.6 mW | 100 mW | %12 | çatışma (iki çıkış zıt sürerse) — koruma direnci |
| R68 | 1k | 0603 | 11.6 mW | 100 mW | %12 | çatışma (iki çıkış zıt sürerse) — koruma direnci |
| R69 | 1k | 0603 | 11.6 mW | 100 mW | %12 | çatışma (iki çıkış zıt sürerse) — koruma direnci |
| R53 | 120Ω | 0805 | 13.3 mW | 125 mW | %11 | I = Vref,max(1.262) / R53 (LM1085 ADJ) |
| R25 | 5.6k | 0603 | 9.1 mW | 100 mW | %9 | /VOUT,max/ − Vref |
| R54 | 82Ω 1% | 0603 | 9.1 mW | 100 mW | %9 | I = Vref,max(1.262) / R53 (LM1085 ADJ) |

Listede olmayan 42 direnç/pot anmasının %5'inden azını harcar. En yüklü: R31 %61. Hiçbir direnç %70'i aşmıyor; 0402 kullanılmadı.

## 6b. Programlayıcı, USB-TTL ve OLED başlıkları

| Başlık | Pin sırası | Not |
|---|---|---|
| U11 — MPLAB Snap (PG164100) | 1 MCLR · 2 VDD · 3 GND · 4 PGD (RB7) · 5 PGC (RB6) · 6–8 boş | 1×8 erkek başlık, pin 1 ▲ işaretli. Snap yalnız düşük gerilimle (LVP) programlar: config'te LVP = 1 bırakın. MCLR 10 kΩ pull-up, kondansatör yok. |
| U22 — CP2102 USB-TTL (HW-598) | 1 3V3 (bağlı değil) · 2 TXD → RC7/RX · 3 RXD ← RC6/TX · 4 GND · 5 +5V (bağlı değil) | 1×5 dişi; modül doğrudan takılır. Hatlarda 1 kΩ seri koruma (R50/R51). Kart beslemesi modülden alınmaz. |
| H1 — OLED 2.42" SSD1309 (I²C) | 1 GND · 2 VCC · 3 SCL · 4 SDA · 5 RES · 6 DC = GND · 7 CS = GND | Adres 0x3C. Modülün arkasında I²C direnç seçimi yapılmalı. RES 220 Ω seri + 10 kΩ pull-up. |

## 7. Doğrulama

Tasarım kontrolleri: 90 OK, 2 uyarı, 0 hata, 4 bilgi.
- **Uyarı — DFF tutma (hold): karşılaştırıcı tekrar izlemeye geçmeden yakalama:** En kötü köşede kod ≥ 117 gerekir (kod 0'da marj -0.94 ns); tipikte kod 0'da +1.73 ns. Firmware: tarama kodu 117…1023 → zaman penceresi ≈ 7.65 ns (3.48 → 11.13 ns).
- **Uyarı — Gecikme hattı çözünürlüğü ve monotonluk:** Ortalama adım 8.49 ps (≈ 118 GS/s eşdeğer), aralık 8.686 ns. Tipik bit ağırlıklarıyla geri adım -86 ps @ kod 512 (monoton değil) → kart başına kod→gecikme kalibrasyon tablosu (LUT) gerekli. EP195 LEN = 0 (şeffaf): kod iki port yazımında ara değer alır → yazımdan sonraki ilk örneği at.

## 8. PCB doğrulaması

KiCad 10 DRC (dökümler yeniden doldurularak, şema eşliği dahil): **0 hata, 0 uyarı, 0 bağlantısız, 0 şema eşliği sorunu**. KiCad ERC 0; KiCad netlisti tasarım netlistiyle pin pin aynı.

- 2 katman FR-4 1.6 mm, 160 × 120 mm. RF hattı 0.92 mm GCPW (≈ 50 Ω, alan çözücü), altında B.Cu iz yasağı; LE çifti üst katta viasız. İz ≥ 0.15 mm (tercih 0.25), 90° köşe yok (45° pah), delik ≥ 0.25 mm, boş bakır GND dökümü + 2.5 mm ızgara dikiş viaları + RF via çitleri. Her test noktasının yanında GND pedi.
- Çift içi kayma (sürücü pininden alıcı pinine iz boyunca): LE/LE̅ < 1 ps, CMP ≈ 3 ps, DLY_IN ≈ 20 ps (sabit ofset, kalibrasyonla düşer).

## 9. 3B modeller ve EasyEDA

**Sizin hatanız değil, atlanan bir klasör de yok.** KiCad 3B modelleri projede değil, KiCad kurulumunda (`3dmodels/*.step`) durur; ayak izi yalnız yolu tutar. EasyEDA Pro'nun KiCad içe aktarıcısı bu yoldan yalnız **model adını** alır: dönüştürücüdeki `parse3DModel` başlık + ofset okuyup geometrisi boş bir model kaydı oluşturur. EasyEDA'da 3B gövdeler proje dosyasında değil, kütüphanede durur (çevrimiçi sistem kütüphanesi veya oturum açılmış kişisel kütüphane) ve bileşene UUID ile bağlanır. EasyEDA API'siyle (`lib_3DModel.create`) otomatik eklemeyi denedim; yarı çevrimdışı modda, oturum açılmadan model oluşturulmuyor. Modunuz ve hesabınız değiştirilmedi.

1. **EasyEDA'da:** PCB editörü → **Tools → 3D Model Manager**. `export/EasyEDA_3B_model_tablosu.md`'deki her ayak izi tipi için kütüphanede arayıp atayın, sonra **View → 3D Preview**.
2. **KiCad modelleriyle hazır 3B:** `export/ETS-2G_3B.step` (muhafaza tasarımı için) ve `export/ETS-2G_3B.glb` (Windows 3D Görüntüleyici). KiCad'de `ETS-2G.kicad_pro` → Görünüm → 3B Görüntüleyici. KiCad kütüphanesinde modeli olmayan 5 ayak izine gövde ölçüsü yakın modeller atandı (PTC 1812, iki güç bobini, osilatör, WQFN-24). Alps RK09K potansiyometrenin modeli KiCad'de yok; U26/U27 modelsiz kaldı.
