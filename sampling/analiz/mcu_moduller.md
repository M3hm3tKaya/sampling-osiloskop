# MCU ve Modüller: Veri Çıkarımı ve Pin Ataması İncelemesi

Kapsam: PIC16F1939-I/PT (TQFP-44), MPLAB Snap (PG164100), CP2102 USB-UART modülü (HW-598), 2.42" 128x64 SSD1309 7-pin OLED modülü.
Kural: Her bilgi için kaynak ve sayfa verildi. Kaynakta yazmayan her şey **"belirtilmemiş"** olarak işaretlendi. Kaynaktan çıkarılan yorum ve hesaplar **[çıkarım]** ya da **[hesap]** etiketini taşır.

## Kaynaklar

| Kısa ad | Belge | Konum |
|---|---|---|
| **[PIC]** | PIC16(L)F1938/9 Data Sheet, DS40001574C (2011-2013) | `sampling_datasheets/PIC/alternatif/PIC16(L)F1938_9.pdf`. PDF sayfa no = "DS40001574C-page N". |
| **[SNAP-UG]** | MPLAB Snap In-Circuit Debugger User Guide, DS50002787G (Haziran 2023) | https://ww1.microchip.com/downloads/aemDocuments/documents/DEV/ProductDocuments/UserGuides/MPLAB-Snap-In-Circuit-Debugger-User-Guide-50002787.pdf (elektrovadi ürün sayfasındaki bağlantı) |
| **[SNAP-IS]** | MPLAB Snap In-Circuit Debugger Information Sheet, DS50002787A (2018) | https://static.chipdip.ru/lib/447/DOC011447627.pdf (Microchip belgesinin kopyası) |
| **[EV]** | Elektrovadi PG164100 ürün sayfası | https://www.elektrovadi.com/urun/pg164100-microchip-mplab-snap-in-circuit-debugger-programmer-kit |
| **[DN-CP]** | Direnc.net CP2102 HW-598 ürün sayfası ve ürün fotoğrafları (resim id 43690 ve 56069) | https://www.direnc.net/cp2102-4-pin-usb-20-uart-ttl-seri-donusturucu-arduino-modul |
| **[CP2102]** | Silicon Labs CP2102 Data Sheet Rev 1.0 10/04 | https://www.sparkfun.com/datasheets/IC/cp2102.pdf (silabs.com indirmeyi 403 ile reddetti) |
| **[PROTO]** | ProtoSupplies CP2102 modül sayfası (çapraz kontrol) | https://protosupplies.com/product/cp2102-usb-to-ttl-serial-interface-adapter/ |
| **[OLED-PDF]** | TZT "2.42 With Pin" modül belgesi, 19 sayfa, sayfa numarası yok | `sampling_datasheets/i2c_2.54inch_oled/ssd1309-7-pin-datasheet.pdf` (= https://pdf.direnc.net/upload/ssd1309-7-pin-datasheet.pdf) |
| **[DN-OLED]** | Direnc.net OLED ürün sayfası ve ürün fotoğrafları (resim id 67343 arka yüz, 67346 ön yüz) | https://www.direnc.net/242-inc-128x64-oled-ekran-ssd1309-7-pin-spi/iic-i2c-seri-beyaz |
| **[SSD1309]** | Solomon Systech SSD1309 Rev 1.1 (Temmuz 2011) | https://docs.rs/crate/ssd1309/0.2.1/source/doc/SSD1309_v1.1.pdf |
| **[ARD]** | Arduino forum, "2.42" OLED SSD1309 with U8GLIB" | https://forum.arduino.cc/t/2-42-oled-ssd1309-with-u8glib/425247 |
| **[SCEMO] / [EP]** | Scemosystems DIY More 2.42" sayfası; Electropeak 2.42" OLED rehberi | https://scemosystems.fi/en/electric-components/displays/diy-more-white-242-128x64px-33v-oled-display-module-with-ssd1309-driver-spii2c ; https://electropeak.com/learn/interfacing-2-42-inch-oled-spi-i2c-display-module-with-arduino/ |

---

## 1. Microchip PIC16F1939-I/PT (TQFP-44)

### 1.1 TQFP-44 pin tablosu

Kaynaklar: [PIC] s.5 (Pin Diagram – 44-Pin TQFP), s.7 (TABLE 2: 40/44-PIN SUMMARY, 44-Pin TQFP sütunu), s.13–17 (TABLE 1-2 PINOUT DESCRIPTION, giriş tipleri). Dipnot (1) şu anlama gelir: fonksiyon APFCON ile taşınabilir.

Giriş tamponu kısaltmaları: TTL, ST (Schmitt Trigger, CMOS seviyeli), I2C, CMOS ([PIC] s.13–17 Legend).

| TQFP pini | Port | Alternatif fonksiyonlar ([PIC] s.7, Table 2) | Giriş tamponu ([PIC] s.13–17) | IOC / WPU |
|---|---|---|---|---|
| 1 | RC7 | RX/DT, SEG8 | ST (RX: ST) | – / – |
| 2 | RD4 | CPS12, P2D, SEG17 | ST | – |
| 3 | RD5 | CPS13, P1B, SEG18 | ST | – |
| 4 | RD6 | CPS14, P1C, SEG19 | ST | – |
| 5 | RD7 | CPS15, P1D, SEG20 | ST | – |
| 6 | **VSS** | – | – | – |
| 7 | **VDD** | – | – | – |
| 8 | RB0 | AN12, CPS0, SRI, **INT**, SEG0 | TTL (INT: ST) | IOC / WPU |
| 9 | RB1 | AN10, CPS1, C12IN3-, VLCD1 | TTL | IOC / WPU |
| 10 | RB2 | AN8, CPS2, VLCD2 | TTL | IOC / WPU |
| 11 | RB3 | AN9, CPS3, C12IN2-, CCP2(1)/P2A(1), VLCD3 | TTL | IOC / WPU |
| 12 | NC | – | – | – |
| 13 | NC | – | – | – |
| 14 | RB4 | AN11, CPS4, COM0 | TTL | IOC / WPU |
| 15 | RB5 | AN13, CPS5, T1G(1), CCP3(1)/P3A(1), COM1 | TTL | IOC / WPU |
| 16 | RB6 | **ICSPCLK/ICDCLK**, SEG14 | TTL (ICSPCLK: ST) | IOC / WPU |
| 17 | RB7 | **ICSPDAT/ICDDAT**, SEG13 | TTL (ICSPDAT: ST) | IOC / WPU |
| 18 | RE3 | **MCLR/VPP** (yalnız giriş) | TTL (MCLR: ST, VPP: HV) | – / WPU (WPUE3) |
| 19 | RA0 | AN0, C12IN0-, C2OUT(1), SRNQ(1), SS(1), SEG12, VCAP | TTL | – |
| 20 | RA1 | AN1, C12IN1-, SEG7 | TTL | – |
| 21 | RA2 | AN2/VREF-, C2IN+/DACOUT, COM2 | TTL | – |
| 22 | RA3 | AN3/VREF+, C1IN+, SEG15 | TTL | – |
| 23 | RA4 | CPS6, C1OUT, SRQ, **T0CKI**, SEG4 | TTL (T0CKI: ST) | – |
| 24 | RA5 | AN4, CPS7, C2OUT(1), SRNQ(1), SS(1), SEG5, VCAP | TTL | – |
| 25 | RE0 | AN5, CCP3(1)/P3A(1), SEG21 | ST | – |
| 26 | RE1 | AN6, P3B, SEG22 | ST | – |
| 27 | RE2 | AN7, CCP5, SEG23 | ST | – |
| 28 | **VDD** | – | – | – |
| 29 | **VSS** | – | – | – |
| 30 | RA7 | **OSC1/CLKIN**, SEG2 | TTL (CLKIN: CMOS) | – |
| 31 | RA6 | **OSC2/CLKOUT**, VCAP, SEG1 | TTL | – |
| 32 | RC0 | **T1OSO/T1CKI**, P2B(1) | ST | – |
| 33 | NC | – | – | – |
| 34 | NC | – | – | – |
| 35 | RC1 | T1OSI, CCP2(1)/P2A(1) | ST | – |
| 36 | RC2 | CCP1/P1A, SEG3 | ST | – |
| 37 | RC3 | **SCK/SCL**, SEG6 | ST (SCL: I2C) | – |
| 38 | RD0 | CPS8, COM3 | ST | – |
| 39 | RD1 | CPS9, CCP4 | ST | – |
| 40 | RD2 | CPS10, P2B(1) | ST | – |
| 41 | RD3 | CPS11, P2C, SEG16 | ST | – |
| 42 | RC4 | **SDI/SDA**, T1G(1), SEG11 | ST (SDA: I2C) | – |
| 43 | RC5 | **SDO**, SEG10 | ST | – |
| 44 | RC6 | **TX/CK**, SEG9 | ST | – |

- **VDD = pin 7 ve 28, VSS = pin 6 ve 29.** NC pinleri: 12, 13, 33, 34 ([PIC] s.5 TQFP diyagramı ve s.7 Table 2: "VDD … 7, 28", "Vss … 6, 29").
- **Uyarı:** TABLE 1-2 (s.13–17) 28 ve 40/44 pinli kılıfların ortak tablosudur ve 28-pin'e özgü eşlemeler içerir. Örnekler: RB0/CCP4, RB1/P1C, RB2/P1B, RB4/P1D, RB5/P2B, RC6/CCP3/P3A, RC7/P3B, RA4/CCP5. PIC16F1939 için doğru eşleme **Table 2 (s.7)** ve **APFCON (s.123)** ile verilir; yukarıdaki tablo bunlara göre hazırlandı. Giriş tamponu tipleri Table 1-2'den alındı.
- **Analog açılış durumu:** ANSELA/ANSELB/ANSELD/ANSELE bitleri reset sonrasında "1" (analog) olarak başlar. Dijital kullanılacak her pinde bu bitler yazılımla sıfırlanmalıdır ([PIC] s.124 Note: "The ANSELA bits default to the Analog mode after Reset…", s.128 aynı not PORTB için). Table 2'nin ANSEL sütunu RA0–RA5, RB0–RB5, RD0–RD7 ve RE0–RE2 için "Y" gösterir.

### 1.2 Çevre birimleri ve pin seçenekleri

- **MSSP:** Tek modül var. Aile tablosunda PIC16(L)F1939 satırı "MSSP (I2C/SPI) = 1" ([PIC] s.2). Pinleri RC3 = SCK/SCL, RC4 = SDI/SDA, RC5 = SDO ([PIC] s.7). SS pini APFCON.SSSEL ile seçilir: 0 → RA5, 1 → RA0 ([PIC] s.123).
  - I2C modunda SSPEN yalnızca SDA ve SCL pinlerini MSSP'ye bağlar: "In I2C mode: 1 = Enables the serial port and configures the SDA and SCL pins as the source of the serial port pins" ([PIC] s.283). **Bu yüzden RC5 (SDO) I2C modunda GPIO olarak kullanılabilir.**
  - "When enabled, the SDA and SCL pins must be configured as inputs" ([PIC] s.283): TRISC3 ve TRISC4 = 1 olmalı.
- **EUSART:** Tek modül var (s.2 aile tablosu: EUSART = 1). TX/CK = RC6 (pin 44), RX/DT = RC7 (pin 1) ([PIC] s.7).
- **CCP/ECCP:** "Two Capture, Compare, PWM Modules (CCP)" ve "Three Enhanced Capture, Compare, PWM modules (ECCP)" ([PIC] s.1). PIC16F1939 pinleri ([PIC] s.7, s.123):

| Fonksiyon | Varsayılan pin | Alternatif pin (APFCON biti = 1) |
|---|---|---|
| CCP1/P1A | RC2 | – |
| P1B / P1C / P1D | RD5 / RD6 / RD7 | – |
| CCP2/P2A | RC1 (CCP2SEL = 0) | RB3 (CCP2SEL = 1) |
| P2B | RC0 (P2BSEL = 0) | RD2 (P2BSEL = 1) |
| P2C / P2D | RD3 / RD4 | – |
| CCP3/P3A | RE0 (CCP3SEL = 0) | RB5 (CCP3SEL = 1) |
| P3B | RE1 | – |
| CCP4 | RD1 | – |
| CCP5 | RE2 | – |
| T1G | RB5 (T1GSEL = 0) | RC4 (T1GSEL = 1) |

  - APFCON'un bütün bitleri reset sonrasında 0'dır ("R/W-0/0", [PIC] s.123).
  - PWM steering mevcuttur: PSTR1CON, PSTR2CON ve PSTR3CON yazmaçları var ([PIC] s.26, s.37–38). PSTR2CON'un reset değeri `---0 0001`, yani **STR2A = 1** ([PIC] s.37). Single Output modunda "the user firmware can bring out the same PWM signal to one, two, three or four output pins by setting the appropriate STRx<D:A> bits" ([PIC] s.225).
  - PWM periyodu = (PRx + 1) · 4 · TOSC · (TMRx Prescale) ([PIC] s.211, Equation 23-1).
- **Timer clock girişleri:** T0CKI = RA4, T1CKI = RC0 (T1OSO ile aynı pin), T1OSI = RC1 ([PIC] s.7).
- **Analog kanallar:** AN0 = RA0 (pin 19), AN1 = RA1 (pin 20). Tam liste: AN2 RA2, AN3 RA3, AN4 RA5, AN5 RE0, AN6 RE1, AN7 RE2, AN8 RB2, AN9 RB3, AN10 RB1, AN11 RB4, AN12 RB0, AN13 RB5 ([PIC] s.7). Toplam 14 kanal ([PIC] s.1).
- **Interrupt-on-change:** Yalnız PORTB'de var. "The PORTB pins can be configured to operate as Interrupt-On-Change (IOC) pins" ([PIC] s.143). Table 2'de IOC yalnız RB0–RB7 satırlarında görünür ([PIC] s.7). Harici kesme INT = RB0 ([PIC] s.7, s.14).
- **Weak pull-up:** PORTB'nin her pininde tek tek ayarlanabilir (WPUB). "All pull-ups are disabled on a Power-on Reset by the WPUEN bit of the OPTION_REG register" ([PIC] s.128). RE3 için WPUE3 var ([PIC] s.36, s.54). Diğer portlarda weak pull-up belirtilmemiş.
- **LDO/VCAP:** Yalnız F (L olmayan) sürümde var. "The PIC16F193X has an internal Low Dropout Regulator (LDO)… it is always active" ve "Although not required, an external low-ESR capacitor may be connected to the VCAP pin" ([PIC] s.99). VCAPEN<1:0>: 00 → RA0, 01 → RA5, 10 → RA6, **11 → No VCAP** ([PIC] s.56, Table 8-1 s.99). Silinmiş yongada bu bitler "1" okunur (R/P-1, [PIC] s.56).

### 1.3 Elektriksel değerler

| Parametre | Değer | Kaynak |
|---|---|---|
| VDD (PIC16F1939, F sürümü) | 1.8–5.5 V (FOSC ≤ 16 MHz); **2.5–5.5 V (FOSC ≤ 32 MHz)**; "PLL required for 32 MHz operation" | [PIC] s.380 D001, Note 2; s.378 Figure 30-1 |
| **32 MHz @ 3.3 V** | **Uygun.** 3.3 V, Figure 30-1'deki taralı bölgenin içinde (2.5–5.5 V @ 32 MHz). | [PIC] s.378 |
| PLL zamanlama tablosu | "PLL CLOCK TIMING SPECIFICATIONS (VDD = 2.7V TO 5.5V)": F10 giriş 4–8 MHz, F11 VCO/sistem 16–32 MHz, F12 kilitlenme ≤ 2 ms, F13 jitter ±0.25 % | [PIC] s.393 Table 30-3 |
| Mutlak maks. VDD | −0.3 … +6.5 V (F sürümü) | [PIC] s.377 |
| MCLR mutlak maks. | −0.3 … +9.0 V | [PIC] s.377 |
| Pin başına akım | sink 25 mA, source 25 mA (mutlak maks.) | [PIC] s.377 |
| Toplam akım (−40…+85 °C) | VDD'ye giren ≤ 170 mA, VSS'den çıkan ≤ 255 mA | [PIC] s.377 |
| Clamp akımı | IK ≤ 20 mA (VPIN < 0 veya > VDD) | [PIC] s.377 |
| TTL giriş (1.8 ≤ VDD ≤ 4.5 V) | VIL ≤ 0.15·VDD, VIH ≥ 0.25·VDD + 0.8 V. **3.3 V'ta [hesap]: VIL ≤ 0.495 V, VIH ≥ 1.625 V** | [PIC] s.387 D032A/D040A |
| ST giriş (2.0–5.5 V) | VIL ≤ 0.2·VDD, VIH ≥ 0.8·VDD. **3.3 V'ta [hesap]: 0.66 V / 2.64 V** | [PIC] s.387 D033/D041 |
| I2C seviyeleri | VIL ≤ 0.3·VDD, VIH ≥ 0.7·VDD (3.3 V'ta 0.99 V / 2.31 V [hesap]) | [PIC] s.387 |
| MCLR | VIL ≤ 0.2·VDD, VIH ≥ 0.8·VDD | [PIC] s.387 D034/D042 |
| Weak pull-up akımı | VDD = 3.3 V'ta 25 / 100 / 200 µA (min/typ/max) | [PIC] s.387 D070 |
| VOL / VOH | VOL ≤ 0.6 V @ 6 mA, VOH ≥ VDD − 0.7 V @ 3 mA (VDD = 3.3 V) | [PIC] s.387 D080/D090 |
| Port çıkış yükselme/düşme | 3.3–5.0 V'ta TioR typ 15 / max 32 ns, TioF typ 15 / max 30 ns | [PIC] s.394 OS18/OS19 |
| Dekuplaj | "0.1 µF and 0.01 µF values in parallel are recommended" (HFINTOSC toleransı notu) | [PIC] s.393 Note 1 |
| VDD yükselme hızı (POR) | SVDD ≥ 0.05 V/ms | [PIC] s.380 D004 |

### 1.4 Harici 8 MHz CMOS osilatörle saat (OSC1/CLKIN = RA7)

- **FOSC ayarı:** `111 = ECH: External Clock, High-Power mode: CLKIN on RA7/OSC1/CLKIN` ([PIC] s.55). Metin "High power, 4-32 MHz (FOSC = 111)" ve "Medium power, 0.5-4 MHz (FOSC = 110)" der ([PIC] s.61, 5.2.1.1). **Bu yüzden 8 MHz için doğru seçim ECH, ECM değil.**
  - Tutarsızlık: Table 30-1 OS01 "EC Oscillator mode (high)" için CLKIN'i en fazla 20 MHz verir ([PIC] s.392). Bölüm 5.2.1.1 ise 4–32 MHz der. 8 MHz her iki sınırın da içinde.
  - EC modunda OST devre dışıdır ("The Oscillator Start-up Timer (OST) is disabled when EC mode is selected", [PIC] s.61).
  - CLKIN giriş tipi "CMOS" ([PIC] s.14). EC modu için ayrı bir VIH/VIL parametresi **belirtilmemiş** (s.387'de yalnız HS ve RC modu OSC1 eşikleri var). Tam salınımlı 3.3 V CMOS kaynak kullanılmalı [çıkarım].
- **4x PLL ile 8 MHz → 32 MHz: Evet.** "The oscillator module contains a 4X PLL that can be used with both external and internal clock sources… The input frequency for the 4X PLL must fall within specifications" ([PIC] s.62, 5.2.1.4). Spesifikasyon F10 = 4–8 MHz ([PIC] s.393), dolayısıyla 8 MHz izin verilen üst sınırda. Figure 5-1 harici osilatör yolunun 4xPLL'den geçtiğini gösterir ([PIC] s.60).
  - Etkinleştirme: CONFIG2 **PLLEN = 1** ("1 = 4xPLL enabled", [PIC] s.56) ya da OSCCON.SPLLEN. "If PLLEN in Configuration Words = 1: SPLLEN bit is ignored. 4x PLL is always enabled (subject to oscillator requirements)" ([PIC] s.73).
  - Sonuç [hesap]: FOSC = 32 MHz, TCY = 125 ns ([PIC] s.1 "DC – 125 ns instruction cycle").
- **RA6 (OSC2) EC modunda:** "OSC2/CLKOUT is available for general purpose I/O or CLKOUT" ([PIC] s.61). CONFIG1 CLKOUTEN: "1 = CLKOUT function is disabled. I/O or oscillator function on RA6/CLKOUT; 0 = CLKOUT function is enabled on RA6/CLKOUT" ([PIC] s.54). CLKOUT = FOSC/4 ([PIC] s.14), yani 32 MHz'de **8 MHz** [hesap].
- **Not:** FCMEN, IESO ve CLKOUTEN silinmiş yongada "1" okunur (R/P-1/1, [PIC] s.54). Fail-Safe Clock Monitor varsayılan olarak açıktır.

### 1.5 Programlama (ICSP / LVP / MCLR)

- **ICSP için 5 pin:** ICSPCLK, ICSPDAT, MCLR/VPP, VDD, VSS ([PIC] s.359).
- **High-voltage giriş:** "holding the ICSPCLK and ICSPDAT pins low then raising the voltage on MCLR/VPP to VIHH" ([PIC] s.359). VIHH = 8.0–9.0 V ([PIC] s.389 D110). Bulk Erase için VDD ≥ 2.7 V ([PIC] s.389 D112).
- **LVP desteklenir. Ayrı bir PGM pini yoktur; giriş MCLR + 32-bit anahtar ile yapılır:**
  > "1. MCLR is brought to VIL. 2. A 32-bit key sequence is presented on ICSPDAT, while clocking ICSPCLK. Once the key sequence is complete, MCLR must be held at VIL for as long as Program/Verify mode is to be maintained." ([PIC] s.360, 28.2)
  - "If low-voltage programming is enabled (LVP = 1), the MCLR Reset function is automatically enabled and cannot be disabled" ([PIC] s.360). Table 6-2'de LVP = 1 ise MCLR = Enabled ([PIC] s.80).
  - LVP biti reset değeri: R/P-1, yani **silinmiş / fabrika yongasında LVP = 1** ([PIC] s.56).
  - "The LVP bit cannot be programmed to '0' when Programming mode is entered via LVP" ([PIC] s.56 Note 1). "The LVP bit can only be reprogrammed to '0' by using the High-Voltage Programming mode" ([PIC] s.360).
- **MCLR devresi:** PIC veri sayfasında MCLR pull-up direnci, kondansatör ya da diyot değeri **belirtilmemiş**. Bu veri sayfasında "Getting Started" bölümü yok; metinde "getting started" geçmiyor.
  - Veri sayfasının söyledikleri:
    - "The MCLR pin is connected to VDD through an internal weak pull-up" (MCLR enabled iken).
    - "The device has a noise filter in the MCLR Reset path" ([PIC] s.80).
    - TMCL (MCLR low darbe genişliği) ≥ 2 µs ([PIC] s.396 param 30).
    - "It is recommended that isolation devices be used to separate the programming pins from other circuitry… resistors, diodes, or even jumpers" ([PIC] s.361, Figure 28-4).
  - MPLAB Snap kılavuzunun önerileri:
    - "A pull-up resistor (usually around 10-50 kΩ) is recommended to be connected from the VPP/MCLR line to VDD" ([SNAP-UG] s.24).
    - "Do not use capacitors on MCLR… A simple pull-up resistor is generally sufficient."
    - "Do not use pull-ups on PGC/PGD", "Do not use capacitors on PGC/PGD" ([SNAP-UG] s.39).
    - "Do not use diodes on PGC/PGD" ([SNAP-UG] s.40).
  - Figure 28-1'deki VPP limiter devresi yalnızca MPLAB ICD 2 için gereklidir; ICD 2 9 V'tan yüksek VPP üretir ([PIC] s.359, s.389 Note 4).
- **Standart ICSP konnektörü (PICkit tarzı, 6-pin, 0.100"):** 1 = VPP/MCLR, 2 = VDD Target, 3 = VSS, 4 = ICSPDAT, 5 = ICSPCLK, 6 = No Connect ([PIC] s.360 Figure 28-3).
- **Debug:** CONFIG2 DEBUG biti için "0 = In-Circuit Debugger enabled, RB6/ICSPCLK and RB7/ICSPDAT are dedicated to the debugger" ([PIC] s.56). Aile tablosunda Debug sütunu "I/H/E" ve "(I) - Integrated On-Chip" ([PIC] s.2).

### 1.6 Önerilen tasarımın pin ataması incelemesi

| Atama | TQFP pini | Durum | Açıklama |
|---|---|---|---|
| RA7 = 8 MHz CLKIN | 30 | ✅ | FOSC = 111 (ECH), PLLEN = 1 → 32 MHz. VDD = 3.3 V ≥ 2.5 V (D001) ve ≥ 2.7 V (Table 30-3) koşullarını sağlar. 8 MHz, PLL girişinin üst sınırında (F10 maks. 8 MHz; F11 maks. 32 MHz). Osilatörün + toleransı bu sınırı yüzlerce Hz aşabilir [hesap: +50 ppm → +400 Hz]. Spesifikasyon bunun için ayrı bir marj **belirtmez** [çıkarım]. |
| RB0/RB1/RB2 = bit-bang SPI (DAC) | 8/9/10 | ✅ | Tek MSSP I2C'ye ayrıldığı için bit-bang zorunlu ([PIC] s.2). ANSELB0–2 sıfırlanmalı (AN12/AN10/AN8). RB0 INT kullanılamaz hale gelir. |
| RB3 = DFF örnek girişi | 11 | ✅ | TTL giriş: 3.3 V'ta VIH ≥ 1.625 V. ANSELB3 (AN9) sıfırlanmalı. IOC var. Gerekirse CCP2SEL = 1 ile CCP2 capture bu pine alınabilir (s.123). |
| RB4 = clock-sense girişi | 14 | ⚠️ | GPIO ve IOC olarak uygun. **Donanım sayıcı girişi yok.** "Clock-sense" frekans sayımı anlamına geliyorsa saat girişleri T0CKI = RA4 (LED'e ayrıldı) ve T1CKI = RC0 (clock çıkışına ayrıldı). İkisi de dolu. Yalnız varlık/kenar algılama yeterliyse sorun yok. |
| RB6/RB7 = ICSP | 16/17 | ✅ | Başka yük, pull-up veya kondansatör bağlanmamalı ([SNAP-UG] s.39). Snap içinde PGC/PGD hatlarında Ric = 4.7 kΩ var ([SNAP-UG] s.38, Figure 4-4). |
| RC0 = clock buffer'a clock çıkışı | 32 | ⚠️ | **RC0'da FOSC/4 CLKOUT yok; CLKOUT yalnız RA6'da** ([PIC] s.54, s.61). RC0'dan donanım clock'u almanın tek yolu ECCP2 PWM P2B çıkışı (P2BSEL = 0 → RC0). En yüksek hız: PR2 = 0'da [hesap] periyot 4·TOSC = 125 ns (8 MHz), duty yalnız 0/25/50/75 %. Dikkat edilecekler: (a) PSTR2CON reset değeri STR2A = 1, bu durumda **P2A'yı RC1'e (OLED RES) de sürer**. Steering ile yalnız STR2B = 1 yapılmalı. CCP2SEL = 1 seçilmemeli, aksi halde P2A RB3'e (DFF girişi) taşınır. (b) RC0 çıkış önceliğinde T1OSO en üsttedir ([PIC] s.133 Table 12-8), bu yüzden Timer1 osilatörü kapalı tutulmalı. **Sabit 8 MHz isteniyorsa RA6 (pin 31) + CLKOUTEN = 0 daha basit ve boşta bir pin.** |
| RC1 = OLED RES | 35 | ✅ (seri R önerilir) | T1OSI kapalı olmalı. PWM steering notu için RC0 satırına bakın. OLED modülünde RES hattında 4.7 kΩ pull-up ve 100 nF var ([OLED-PDF] s.3). Kondansatörün ani boşalma akımı için seri direnç önerilir (aşağıda §4.6). |
| RC3/RC4 = I2C (OLED) | 37/42 | ✅ | MSSP SCL/SDA. TRISC3/4 = 1 ([PIC] s.283). Pull-up'lar OLED modülünde 4.7 kΩ (§4). |
| RC5 = DAC LDAC | 43 | ✅ | I2C modunda SDO MSSP tarafından sürülmez ([PIC] s.283). GPIO olarak kullanılabilir. |
| RC6/RC7 = UART | 44/1 | ✅ | TX/CK, RX/DT. RC7 ST giriş: 3.3 V'ta VIH ≥ 2.64 V. CP2102 için VOH ≥ VDD − 0.1 V @ 10 µA ([CP2102] s.5), yani yeterli. Kart güçsüzken USB modülünün kartı TXD üzerinden beslemesini önlemek için RC7 hattına ~1 kΩ seri direnç önerilir [çıkarım; IK ≤ 20 mA, s.377]. |
| RD0–RD7 + RE0/RE1 = 10-bit delay kelimesi | 38,39,40,41,2,3,4,5 + 25,26 | ✅ (not) | Hepsi GPIO. ANSELD ve ANSELE0/1 sıfırlanmalı. 10 bit iki porta bölündüğü için PORTD ve PORTE yazımları arasında en az 1 TCY (125 ns) süren bir ara kod oluşur. Gecikme yongasının latch/LEN girişi varsa onunla senkron yükleme önerilir [çıkarım]. |
| RE2 = clock-select | 27 | ✅ | ANSELE2 (AN7) sıfırlanmalı. |
| RA0/RA1 = potansiyometre (ADC) | 19/20 | ✅ (config şartı) | AN0/AN1. **VCAPEN = 11 (No VCAP) kalmalı.** 00 seçilirse RA0 VCAP olur ([PIC] s.56, s.99). Silinmiş değer 11'dir. |
| RA4 = durum LED'i | 23 | ✅ | Pin başına mutlak maks. 25 mA. T0CKI bu pinde, ileride sayıcı gerekirse çakışır. |
| RE3 = MCLR | 18 | ✅ | LVP = 1 olduğu için MCLR her zaman etkin. VDD'ye 10–50 kΩ pull-up (öneri 10 kΩ), kondansatör yok. |
| Boşta kalanlar | RA2, RA3, RA5, RA6, RB5, RC2 | – | RA6 = CLKOUT seçeneği için ayrılabilir. |

Gerekli konfigürasyon (özet):

- `FOSC = ECH (111)`
- `PLLEN = 1`
- `CLKOUTEN = 1`; RA6 clock çıkışı olarak kullanılacaksa 0
- `VCAPEN = 11`
- `LVP = 1`; Snap ile zaten değiştirilemez
- `MCLRE` yok sayılır; LVP = 1 olduğu için MCLR her zaman açık
- `DEBUG = 1`; debugger yönetir ([PIC] s.53, s.56)

---

## 2. MPLAB Snap (PG164100)

### 2.1 8-pin SIL konnektör pin dizilimi

| Pin | Snap adı ([SNAP-UG] s.12 Table 3-1) | ICSP (MCHP) işlevi ([SNAP-UG] s.12) | Information Sheet ([SNAP-IS] s.5 Fig.1-2) | PIC16F1939 bağlantısı |
|---|---|---|---|---|
| 1 | TVPP | MCLR/VPP | 1 = MCLR | RE3/MCLR/VPP (pin 18) |
| 2 | TVDD | VDD | 2 = VDD | Kartın +3.3 V hattı (Snap bu pinden **hedef gerilimini algılar**: "The debugger does sense target voltage", [SNAP-UG] s.61) |
| 3 | GND | GND | 3 = Ground | VSS |
| 4 | PGD | DAT | 4 = PGD | RB7/ICSPDAT (pin 17) |
| 5 | PGC | CLK | 5 = PGC | RB6/ICSPCLK (pin 16) |
| 6 | TAUX | (ICSP'de boş) | **6 = Do not connect** | NC |
| 7 | TTDI | (ICSP'de boş; JTAG TDI, AVR ISP MOSI) | 7 = Unused | NC |
| 8 | TTMS | (ICSP'de boş; JTAG TMS, SWDIO) | 8 = Unused | NC |

- Pin 6 TAUX, AVR JTAG/debugWIRE/PDI/ISP/TPI için RESET ya da CLK olarak kullanılır ([SNAP-UG] s.12).
- "Use of a 6-pin header will result in the loss of functions on Pins 7 and 8 affecting EJTAG, JTAG, SWD and ISP" ([SNAP-UG] s.12, dipnot 1). PIC ICSP için 6-pin başlık yeterlidir. "If the target has a 6-pin connector, make sure to align the Pin 1 appropriately" ([SNAP-UG] s.60).

### 2.2 Güç, gerilim ve HV

- **Hedefi besleyemez:** "Powered through USB cable. Cannot power target; target must be powered from its own power supply" ([SNAP-UG] s.6). "MPLAB Snap cannot power the target. The target board must be powered from its own supply" ([SNAP-UG] s.11). Information Sheet Table 1-1'de "Power to Target: No", "Programmable VDD: No", "Programmable VPP: No" ([SNAP-IS] s.4).
  - Tutarsızlık: [SNAP-UG] s.16–18 ve s.23'teki adaptör kartı tablolarında "MPLAB Snap providing power to target" ifadesi geçer. s.26'da da "This is where you select power to target if desired" yazar. Bunlar diğer araçlardan kopyalanmış genel metinlerdir. Belirleyici ifadeler s.6, s.11 ve Information Sheet'teki ifadelerdir.
- **Hedef gerilim aralığı:** "Supports target supply voltages from 1.2V to 5.0V +/-10%" ([SNAP-UG] s.8). [EV]: "1.20V ile 5.5V arasında hedef voltaj".
- **Mantık seviyeleri:** VIH ≥ 0.7·VDD, VIL ≤ 0.3·VDD. VDD = 3 V'ta VOH ≥ 2.4 V, VOL ≤ 0.55 V ([SNAP-UG] s.60 Table 10-3). "Clock and data signals are in high-impedance mode (even when no power is applied…)" ([SNAP-UG] s.60).
- **HV VPP yok, yalnız LVP:**
  - "Because MPLAB Snap does not support high voltage programming, devices that require high voltage to program are not supported" ([SNAP-UG] s.6).
  - "MPLAB Snap does not support the high voltage Vpp option… only supports the low voltage method (Vpp will not exceed the Vdd supply voltage. Instead a test pattern will be used on Vpp)" ([SNAP-UG] s.54 Table 9-5).
  - "MPLAB Snap (does not support high voltage)" ([SNAP-UG] s.27).
- **PIC16F1939 için sonuç [çıkarım]:**
  - Fabrika/silinmiş yongada LVP = 1 olduğundan Snap, MCLR + 32-bit anahtar yöntemiyle programlayabilir ([PIC] s.56, s.360).
  - LVP ile girildiğinde LVP biti 0'a yazılamaz ([PIC] s.56 Note 1), bu yüzden Snap ile yonga yanlışlıkla HV gerektiren duruma düşürülemez.
  - Yonga başka bir HV programlayıcıyla LVP = 0 yapılırsa Snap onu artık programlayamaz.
  - Bulk erase için VDD ≥ 2.7 V gerekir ([PIC] s.389 D112); 3.3 V'ta uygun.
  - **PIC16F1939'un Snap "Device Support List" (SNAPP/SNAPD sütunları) içinde yer aldığı bu çalışmada doğrulanamadı.** Microchip ürün sayfası 403 döndü ve MPLAB X yerelde kurulu değil. MPLAB X'teki `docs/Device Support.htm` dosyasından kontrol edilmeli ([SNAP-UG] s.6, [SNAP-IS] s.2).

### 2.3 Fiziksel konnektör

- "The connector is an 8-pin SIL header (0.100" spacing)" ([SNAP-UG] s.58). Aralık 2.54 mm.
- Erkek/dişi bilgisi metinde **belirtilmemiş**. [SNAP-UG] s.58 Figure 10-1 fotoğrafında J4 açıkça **dik açılı dişi (receptacle) gövde** olarak görünüyor [çıkarım, fotoğraftan]. Bu durumda hedef kartta **1×8 (veya 1×6) erkek pin header, 2.54 mm** kullanılmalı.
- **Pin-1 işareti:** "Make sure to align the Pin 1 on the debugger (▲) to Pin 1 on the target" ([SNAP-UG] s.11). "Pin 1 Marker - This designates the pin 1 location" ([SNAP-UG] s.58). Figure 10-1'de üçgen, J4'ün "GND" test noktası tarafındaki ucunda. Bileşen yüzü görünür ve konnektör aşağıdayken bu en sağdaki pindir [çıkarım, fotoğraftan].
- **Karta konacak başlık:** 1×8 erkek, 2.54 mm. Pin 1 kare ped olmalı ve silkscreen'de "1/MCLR" yazmalı. Dizilim: 1 MCLR, 2 VDD(sense), 3 GND, 4 PGD(RB7), 5 PGC(RB6), 6/7/8 NC.

---

## 3. CP2102 USB-UART modülü (HW-598)

### 3.1 Başlık pinleri

- **Ürün sayfası metni:** "5 Pinli ttl konnektor çıkış pinleri vardır. Bu pinler 3.3V, TXD, RXD, GND ve 5V dur." ([DN-CP], ürün açıklaması). Aynı sayfada "Silabs CP2102 entegresi", "12Mbps hızında USB 2.0", "300 bps to 1.5 Mbps", "Standart USB type A erkek soket" ifadeleri de geçer.
  - **Tutarsızlık:** URL'deki ürün adı "cp2102-**4-pin**-usb-20…", fakat metin ve fotoğraflar **5 pin** gösteriyor.
- **Fiziksel sıra ve silkscreen:** Direnc.net'in iki ürün fotoğrafında da (resim 56069 ve 43690) silkscreen sırası **3V3 – TXD – RXD – GND – +5V**. "3V3" ucu, kartın "USB To TTL" yazısı bulunan kenarındadır.
  - Modül bileşen yüzü yukarıda, USB fiş size dönük ve header pinleri sizden uzağa bakacak şekilde tutulduğunda soldan sağa: **3V3, TXD, RXD, GND, +5V** [fotoğraftan çıkarım].
- **Çapraz kontrol:** [PROTO] aynı sırayı veriyor: "3V3, TX, RX, GND, +5V". Ancak orada başlık "1 x 6 Right Angle Header" olarak tanımlanmış ve altıncı pin etiketsiz; farklı bir varyant olabilir.
- **Güven:** Etiket sırası yüksek güvenli (iki satıcı fotoğrafı ve bir bağımsız kaynak). Elinize geçecek modülün aynı baskı olduğu orta güvenli; gelen modülün silkscreen'i kontrol edilmeli. Fotoğraflarda "HW-598" baskısı görünmüyor.
- **Pin aralığı:** Ürün sayfasında **belirtilmemiş**. Fotoğraflarda standart tek sıra pin header görünüyor; 2.54 mm olduğu varsayımdır, doğrulanmalı.
- **Ölçüler:** [DN-CP]'de belirtilmemiş. [PROTO]: "PCB only: 21mm x 14mm"; "With connector: 41mm x 14mm".

### 3.2 Gerilim seviyeleri ve güç pinleri

- **CP2102 VDD:** Dahili regülatörün çıkışıdır; "Output Voltage 3.0 / 3.3 / 3.6 V" ve "The maximum regulator supply current is 100 mA" ([CP2102] s.13 Table 8). Modülde VDD'nin bu regülatörden beslendiği [PROTO] ile tutarlıdır: "3.3V power output. (75mA current limit)".
- **I/O seviyeleri** ([CP2102] s.5 Table 3, VDD = 2.7–3.6 V):
  - VOH ≥ VDD − 0.7 V @ 3 mA ve ≥ VDD − 0.1 V @ 10 µA
  - VOL ≤ 0.6 V @ 8.5 mA
  - VIH ≥ 2.0 V, VIL ≤ 0.8 V
  - I/O mutlak maks. 5.8 V ([CP2102] s.5 Table 1). Bu, girişlerin 5 V toleranslı olduğunu gösterir [çıkarım].
  - Sonuç: TXD 0–3.3 V salınır ve 3.3 V PIC ile doğrudan uyumludur.
- **3V3 pini:** Çıkıştır; CP2102 regülatörünün çıkışıdır ([PROTO], [CP2102] s.13).
- **+5V pini:** Çıkıştır; USB VBUS'tır. [PROTO]: "This is the USB 5V power… (500mA current limit)". [DN-CP] güç pinlerinin yönünü ve akımını **belirtmemiş**.
- **Bağlantı:** Modül TXD → PIC RC7/RX; modül RXD ← PIC RC6/TX; GND–GND.
- **Öneri [çıkarım]:** Kartın kendi beslemesi varsa 3V3 ve +5V pinlerini karttaki raylara **bağlamayın**. Aksi halde geri besleme ve rayların paralel çalışması oluşur. Kart footprint'inde bu iki pin yalnız ped olarak kalsın (NC).

---

## 4. 2.42" 128x64 OLED, SSD1309, 7-pin SPI/I2C modülü

### 4.1 Pin sırası (pin 1 → 7)

| Pin | Mekanik çizim tablosu ([OLED-PDF] s.4) | Arka yüz silkscreen ([DN-OLED] resim 67343) | İşlev ([OLED-PDF] s.4 "1.5 Pin Definition") |
|---|---|---|---|
| 1 | VSS | GND | "Ground of Logic Circuit" |
| 2 | VDD | VCC | "Power Supply for Logic". Modül şemasında bu pin **XC6206 LDO'nun girişi**dir (J2-2 = VCC → Q1 "XC6206 (662K)" → VDD) ([OLED-PDF] s.3 şema) |
| 3 | SCLK | SCK | "Serial clock input" |
| 4 | SDA | SDA | "Serial data input" |
| 5 | RES | RES | "When the pin is low, initialization of the chip is executed. Keep this pin pull high during normal operation." |
| 6 | DC | DC | Data/Command. I2C modunda **SA0** (adres biti) |
| 7 | CS | CS | "Chip is selected when CS0 = 'L'" |

Direnc.net ürün sayfası da aynı 1..7 sırasını verir ([DN-OLED]).

### 4.2 Besleme ve akım

- **Modül girişi (pin 2):** Ürün sayfasında besleme gerilimi **belirtilmemiş** ([DN-OLED]). Şemaya göre XC6206 3.3 V LDO girişidir ([OLED-PDF] s.3). Panel boost devresi (HM1308/"ZC33", L1 10 µH, D1 1N5819) bu LDO'nun çıkışı olan VDD'den beslenir ([OLED-PDF] s.3).
  - Farklı satıcılar farklı değer veriyor: [SCEMO] "Operating voltage: 3,3VDC", [EP] "VCC … 5 V".
  - XC6206'nın giriş sınırı bu kaynaklarda **belirtilmemiş**.
- **Panel/IC seviyesinde:** VDD 1.65–3.3 V, VCC (panel) 11.5–12.5 V ([OLED-PDF] s.5, 3.1 DC Characteristics). Mutlak maks. VDD −0.3…4 V ([OLED-PDF] s.4). [SSD1309] s.7: "VDD = 1.65V ~ 3.3V for IC logic".
- **Akım** ([OLED-PDF] s.6, 3.2):
  - "Normal mode current consumption – All pixels on": typ 17 mA, max 25 mA
  - Standby (10 % piksel): 0.5 / 1.5 mA
  - "Normal mode power consumption" 71.5 / 97.5 mW
- **Sigorta önerisi:** "We recommend you to install excess current preventive unit (fuses, etc.) to the power circuit (VDD). (Recommend value: 0.5A)" ([OLED-PDF] s.13, 8.3).
- **Sinyal seviyesi [çıkarım]:** SDA ve SCK pull-up'ları (R7, R6 = 4.7 kΩ) ve RES pull-up'ı (R5 = 4.7 kΩ) modülün 3.3 V VDD'sine bağlıdır ([OLED-PDF] s.3). Bu yüzden modül 5 V ile beslense bile hatlar 3.3 V'ta kalır ve PIC için güvenlidir.

### 4.3 I2C moduna geçiş

- **Modül şeması (I2C versiyonu, "2.42_IIC.SCH")** ([OLED-PDF] s.3):
  - BS1 = VDD, BS2 = GND
  - CS# = GND, D/C# = GND, R/W# = GND, E/RD# = GND
  - D0 = SCK, **D1 ve D2 birbirine bağlı = SDA**
  - Header'da pin 6 (DC) ve pin 7 (CS) **GND** ağına bağlı
  - SPI şemasında ("2.42_SPI.SCH") ise BS1 = BS2 = GND, CS# = CS, D/C# = DC, D2 = GND ([OLED-PDF] s.3)
- **SSD1309 gereksinimi:** BS[2:0] = 010 → I2C ([SSD1309] s.13 Table 7-2). Table 8-1'de I2C satırı: D2 = SDAOUT, D1 = SDAIN, D0 = SCL; E, R/W# ve **CS# "Tie LOW"**; D/C# = SA0 ([SSD1309] s.15). "When I2C mode is selected, D2, D1 should be tied together and serve as SDAout, SDAin… D0 is the serial clock input, SCL" ([SSD1309] s.14).
- **Kart üzerindeki direnç değişimi revizyona göre değişir:**
  - Direnc.net arka yüz fotoğrafında (Ver: 3.1) silkscreen'de bir "IIC:/SPI:" listesi var. "SPI: R8" ve bir "(SPI)R8" pedi okunabiliyor. IIC listesi fotoğraf çözünürlüğünde R9–R12 gibi görünüyor ama **kesin okunamadı** ([DN-OLED] resim 67343). **Elinizdeki kartın arka yüz yazısı esas alınmalı.**
  - Başka revizyonlarda: "R3, 4,7kΩ / R4, empty / R5, 0Ω (or just jump it)" ([SCEMO]); "change R4 to R3 and also add a resistor to R5" ([EP]); eski kartlarda "remove R17. Solder links on R13, R15" ([ARD] post 5).
  - Ürün sayfasında I2C geçiş talimatı **belirtilmemiş** ([DN-OLED]).
- **I2C adresi:** "Either '0111100' or '0111101'… D/C# pin acts as SA0" ([SSD1309] s.19). Yani 7-bit **0x3C (DC = GND)** veya **0x3D (DC = VDD)**. [ARD] post 5: "DC selects I2C address 0x3C or 0x3D".
- **Ana kartta CS ve DC [çıkarım]:**
  - **CS (pin 7) → GND, DC (pin 6) → GND (adres 0x3C).** Fabrika I2C şemasında bu iki header pini zaten modül üstünde GND'ye bağlı ([OLED-PDF] s.3). Bu nedenle DC'yi VDD'ye çekmek (0x3D) bu varyantta kısa devre riski taşır. GND her iki varyantta da güvenlidir.
  - [ARD] post 7'deki uyarı: DC/RES doğrudan kısa devre edilmemeli, dirençle çekilmeli. Bu nedenle 0 Ω yerine ~1 kΩ ile GND'ye çekmek de seçenektir.
- **I2C hızı:** tcycle ≥ 2.5 µs → **≤ 400 kHz**. tR ve tF ≤ 300 ns ([SSD1309] s.58 Table 13-6).

### 4.4 RES gereksinimi

- "RES# Reset low pulse width": **min 3 µs** ([SSD1309] s.53 Table 13-1).
- Modül akışı: "Power up VDD (RES# as Low State)" → "Power Stabilized (Delay Recommended)" → "Set RES# as High (3µs Delay Minimum)" → "Initialized State" ([OLED-PDF] s.7–8). Örnek kodda `RES=0; delay(1000); RES=1;` var ([OLED-PDF] s.8–9).
- **Modülde RES hattında R5 = 4.7 kΩ pull-up (VDD'ye) ve C8 = 100 nF (GND'ye) var** ([OLED-PDF] s.3). Güç açılışında τ ≈ 0.47 ms'lik bir RC reset oluşur [hesap].
- **Öneri [çıkarım]:**
  - RC1 → RES hattına 220–470 Ω seri direnç koyun. PIC pini 100 nF'ı doğrudan boşaltırken anlık akım pin mutlak maks. 25 mA'i aşabilir ([PIC] s.377); 3.3 V / 25 mA ≈ 132 Ω.
  - RES'i en az 1 ms low tutun, sonra high'a sürün ve I2C trafiğinden önce yaklaşık 1 ms bekleyin.
  - Güç sırası notları: "VDD should not be power down before VCC power down"; Display OFF → VCC kapat → 100 ms → VDD kapat ([OLED-PDF] s.7, 4.2). Modülde VCC (12 V) yerel boost ile VDD'den üretildiğinden bu sıra kullanıcı tarafından ayrıca kontrol edilemez [çıkarım].

### 4.5 Mekanik

Kaynak: [OLED-PDF] s.4, "1.4 Mechanical Drawing", revizyon tablosu "V4.2 – 7pin position – 2021-07-13", model "GME242-7PIN_LCM".

- **PCB:** 71.00 × 43.50 mm ("71,00PCB", "43,50PCB"). Fotoğraflarda "72.0mm" ve "43.0mm" ölçüleri de görünür ([OLED-PDF] s.14–15).
- **Montaj delikleri:** "4-Ø2.50". Merkezden merkeze **67.00 × 39.50 mm** ("67,00HOLE", "39,50HOLE"). Her kenardan 2.00 mm içeride [hesap: (71 − 67)/2, (43.5 − 39.5)/2].
  - [SCEMO] farklı bir satıcı kartı için "4x 3mm holes with 39x68mm spread" diyor.
- **Diğer ölçüler:**
  - Aktif alan 55.01 × 27.49 (A/A); VA 57.00 × 29.50; ayrıca 62.00 ve (39.80) ölçüleri
  - Sağ üstte (3.25); (38.30); 19.725 (A/A merkez)
  - Kalınlık "6.0(max)", "3.80", "PCB 1,00"
  - Ürün sayfası: "Aktif Alan 55.01 × 27.50 mm", "Modül Boyutu: × × 6.00 mm (maksimum)" (eksik veri) ([DN-OLED]).
- **Header (V4.2 çizimi):**
  - 7 pin, **2.54 mm aralık** ("P2.54X6=15,240"), delik "Ø0.90".
  - Ön görünüşte **sol kısa kenarda dikey** dizilir; pin 7 (CS) üstte, pin 1 (GND) altta. Pin 1'in PCB alt kenarına uzaklığı **14.12 mm** (rakamın son hanesi kullanıcı işaretiyle kısmen örtülü). Kontrol [hesap]: 14.12 + 15.24 + 14.14 = 43.50, yani header dikeyde ortalı.
  - Yatayda bir "1.50" ölçüsü var; referans kenarı çizimden kesin okunamıyor. Muhtemelen PCB sol kenarı → pin ekseni [çıkarım]. Kumpasla doğrulanmalı.
- **⚠️ İki farklı header konumu var:**
  - V4.2 çizimi ve [OLED-PDF] s.15–16 fotoğrafları header'ı **sol kısa kenarda** gösterir.
  - [OLED-PDF] s.1–2 fotoğrafları ve **direnc.net ürün fotoğrafları** (ön yüz resim 67346; arka yüz "Ver: 3.1", resim 67343) header'ı **üst uzun kenarda, yatay** gösterir. Ön görünüşte soldan sağa "CS 7 … 1 GND".
  - Direnc.net'ten gelecek kartın hangi revizyon olduğu belirsiz. **PCB footprint'i, eldeki modül ölçülmeden kesinleştirilmemeli.** Ver 3.1 (üst kenar) yerleşiminin ölçülü çizimi kaynaklarda **belirtilmemiş**.

---

## 5. Kısa sonuç listesi

1. **Snap başlığı (kartta, 1×8 erkek, 2.54 mm):** 1 MCLR/VPP (RE3, pin 18; 10 kΩ → VDD, kondansatör yok); 2 VDD (sense, +3.3 V); 3 GND; 4 PGD = RB7 (pin 17); 5 PGC = RB6 (pin 16); 6 NC ("Do not connect"); 7 NC; 8 NC.
2. **CP2102 HW-598 (fiziksel sıra):** 3V3 – TXD – RXD – GND – +5V (bileşen yüzü yukarı, pinler uzağa bakarken soldan sağa). Yalnız TXD → RC7 (~1 kΩ seri), RXD ← RC6 ve GND bağlanmalı. 3V3 ve +5V çıkıştır, NC bırakılmalı.
3. **OLED:** 1 GND, 2 VCC (LDO girişi), 3 SCK, 4 SDA, 5 RES, 6 DC, 7 CS. I2C için kart üzerinde direnç değişimi gerekir (arka yüz legend'ine bakın). DC ve CS ana kartta GND'ye bağlanır, adres 0x3C. RES ≥ 3 µs low; modülde 100 nF var, seri R önerilir. I2C ≤ 400 kHz.
4. **PIC sorunları:**
   - (a) RC0'da CLKOUT yok. Sabit 8 MHz için RA6 + CLKOUTEN = 0 kullanılmalı. RC0 kullanılacaksa ECCP2 P2B steering ile STR2A = 0 yapılmalı (aksi halde RC1/OLED RES'e PWM çıkar).
   - (b) RB4 clock-sense donanım sayıcısı değildir. T0CKI (RA4) ve T1CKI (RC0) başka işlere ayrılmış.
   - (c) VCAPEN = 11 olmalı (RA0 pot).
   - (d) Tüm ANSEL bitleri sıfırlanmalı.
   - (e) LVP = 1 kalmalı (Snap'in tek yöntemi).
   - (f) 8 MHz, PLL girişinin üst sınırında.
