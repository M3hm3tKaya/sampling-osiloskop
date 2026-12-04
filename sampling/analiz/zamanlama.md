# Zamanlama / Saat Yolu — Datasheet Veri Çıkarımı ve Uyumluluk Analizi

Kapsam: SY100EP195V, Si53361, MC100LVELT20, MC100EPT21, SN74LVC1G17 / 1G04 / 1G79, CB3LV-3I-8M0000.
Kaynak klasör: `sampling_datasheets/`. Her bilgi için **PDF sayfa numarası** (PDF dosyasındaki fiziksel sayfa) verilmiştir: "s.N".
"belirtilmemiş" = datasheet'te yazmıyor. "(hesap)" = datasheet değerlerinden türetilmiş, garanti edilmiş bir değer değil.

> Not: Bazı PDF'lerde kullanıcıya ait el yazısı/mavi Türkçe notlar var (örn. EP195 s.17, Si5336x s.9, s.14). Bu notlar datasheet metni olarak **kullanılmadı**; yalnızca basılı datasheet içeriği alıntılandı.

---

## 0. Yönetici Özeti (tasarım kontrolü)

| # | Tasarım kararı | Datasheet'e göre durum | Kaynak |
|---|---|---|---|
| 1 | SY100EP195V VCF ve VEF boşta | **DOĞRU** (CMOS D-girişi modu). "Leaving VCF and VEF open yields a threshold suitable for detecting CMOS output logic levels." | EP195 s.12, Tablo 4-3; s.19 Fig. 8-6 "Note: VCF and VEF are not connected." |
| 2 | SY100EP195V VBB boşta | **DOĞRU** (IN//IN diferansiyel sürülüyorsa). "When unused, this pin should be left unconnected." | EP195 s.14 §5.1 |
| 3 | D0–D9 3.3 V PIC'ten | **UYGUN**: CMOS modunda VIH ≥ 1815 mV, VIL ≤ 1485 mV (VCC=3.3 V). Abs. max VIN = VCC+0.5 V → PIC ve EP195 aynı 3.3 V rayından beslenmeli. | EP195 s.4, s.3 |
| 4 | LEN, SETMIN, SETMAX, /EN → 4.7 kΩ GND | **İŞLEVSEL OLARAK DOĞRU**: LEN=L → latch şeffaf ("Pass Through D[0:10]"); /EN=L → çıkış etkin; SETMIN=SETMAX=L → "As per D Latch". Bu 4 pin **her zaman ECL seviyeli** (VCF'den etkilenmez); 0 V = geçerli LOW (iç 75 kΩ pull-down ile varsayılan durumla aynı; Fig. 7-3'te V_IL(MIN) = 0 V). İleride PIC'ten sürülmek istenirse 3.3 V CMOS HIGH, PECL VIH(max) 2420 mV'u aşar → doğrudan sürülemez. | EP195 s.4, s.11, s.12 (Tablo 4-1, 4-2, 4-5), s.18 |
| 5 | D10 → 4.7 kΩ GND | **DOĞRU** (kaskad yok). D10 yalnızca CASCADE//CASCADE'i sürer. | EP195 s.11 |
| 6 | CB3LV pin 1 boşta | **DATASHEET'E GÖRE İZİNLİ**: Enable truth table "Open → Output". İç pull-up olup olmadığı / değeri belirtilmemiş. Gürültülü ortamda VCC'ye bağlamak daha sağlam. | CB3 s.3 |

**Dikkat edilmesi gereken riskler (ayrıntı aşağıda):**

- **R1 – EP195 gecikme kodu monoton değil (tipik bit ağırlıklarından hesap):** 25 °C tipik değerlerle 63→64 kodunda −61 ps, 255→256'da −86 ps, 511→512'de −86 ps geri adım var. Datasheet INL/DNL/monotonluk vermiyor → ETS için **kod→gecikme kalibrasyon tablosu (LUT) şart**. (EP195 s.6–7)
- **R2 – LEN sürekli LOW (şeffaf latch):** PIC D0–D9'u iki ayrı port yazımıyla güncelliyorsa ara kodlar anlık olarak geçerli olur (gecikme sıçraması). Firmware güncellemeden sonra en az bir tetik çevrimi beklemeli / ilk ölçümü atmalı. (EP195 s.12 Tablo 4-2; Setup D-to-IN min 300 ps, s.7)
- **R3 – Si53361 CLK_SEL iç pull-up'lı:** Boşta bırakılırsa **CLK1** seçilir. Osilatör CLK0'a bağlıysa CLK_SEL mutlaka GND'ye çekilmeli. (Si5336x s.3, s.14)
- **R4 – CB3LV kenar hızı Si53361 giriş eğim şartının altında (hesap):** CB3LV TR/TF (10–90 %) 6 tip / 8 maks ns → ~0.44 / 0.33 V/ns; Si53361 "Minimum input clock slew rate 0.75 V/ns" (prop delay ve additive jitter spesifikasyonları için gerekli). İşlev bozulmaz, ama Si53361 jitter/tPD garantisi geçersiz olur. (CB3 s.2; Si5336x s.14)
- **R5 – MC100LVELT20 VOH(min) vs EP195 VIHCMR(min):** VOH(min) = VCC − 1.145 V (1:1 VCC ile değişir), VIHCMR(min) = 2.0 V sabit → **VCC ≥ 3.145 V** olmalı. 3.3 V'ta marj 155 mV. (ELT20 s.3; EP195 s.4)
- **R6 – MC100LVELT20DG DISCONTINUED**; yalnızca MC100LVELT20DR2G (T&R) aktif görünüyor. (ELT20 s.1)
- **R7 – Si53361 çıkışlarının paralellenmesi** datasheet'te ne yasaklanmış ne onaylanmış (belirtilmemiş); çıkış empedansı da belirtilmemiş. 220 Ω ile sınırlandırıldığı için çapraz akım küçük (hesap ≤ 7.5 mA, ≤125 ps süreyle).

---

## 1. SY100EP195V — 3.3V/5V 1.6 GHz Programmable Delay (32-TQFP)

Dosya: `delay_line/alternatif/SY100EP195V-3-3V-5V-1-6GHz-Programmable-Delay-DS20006194A.pdf` (DS20006194A, 30 sayfa)

### 1.1 Pin tablosu (s.1 pinout + s.11 Tablo 3-1)

| Pin | İsim | Tip | Fonksiyon (datasheet, s.11) |
|---|---|---|---|
| 23, 25, 26, 27, 29, 30, 31, 32, 1, 2 | D[0:9] (D0=23, D1=25, D2=26, D3=27, D4=29, D5=30, D6=31, D7=32, D8=1, D9=2) | Giriş (CMOS/ECL/TTL) | "CMOS, ECL, or TTL Select Inputs: These digital control signals adjust the amount of delay from IN-to-Q… These inputs default to logic low when left unconnected. Bit 0 is the least significant bit, and bit 9 is the most significant bit" |
| 3 | D[10] | Giriş (CMOS/ECL/TTL) | "This input latches just like D[0:9] does. It drives the CASCADE, /CASCADE differential pair. Use only when cascading two or more SY100EP195V to extend the range of delays required." |
| 4, 5 | IN, /IN | ECL diferansiyel giriş | "This is the signal to be delayed. If this input pair is left unconnected, this is equivalent to a logic low input." |
| 6 | VBB | Gerilim çıkışı | "When using a single-ended logic source for IN and /IN, connect the unused input of the differential pair to this pin. This pin can also re-bias AC-coupled inputs to IN and /IN. When used, de-couple this pin to VCC through an 0.01 µF capacitor. Limit current sinking or sourcing to 0.5 mA or less." |
| 7 | VEF | Gerilim çıkışı | "Connect this pin to VCF when the D inputs are ECL. Refer to the Digital Control Logic Standard section … to interface the D inputs to CMOS or TTL." |
| 8 | VCF | Gerilim girişi | "The voltage at this pin sets the logic transition threshold for the D inputs." |
| 9, 24, 28 | VEE | Güç | "Most Negative Supply: Supply ground for PECL systems." |
| 10 | LEN | ECL kontrol girişi | "When logic low, the D inputs flow through. Any changes to the D inputs reflect in the delay between IN, /IN and Q, /Q. When logic high, the logic values at D are latched, and these latched bits determine the delay." |
| 11 | SETMIN | ECL kontrol girişi | "When logic high, the contents of the D register are reset. This sets the delay to the minimum possible, equivalent to D[0:9] being set to 0000000000. When logic low, the value of the D register, or the logic value of SETMAX determines the delay… This input defaults to logic low when left unconnected." |
| 12 | SETMAX | ECL kontrol girişi | "When logic high and SETMIN is logic low, the contents of the D register are set high, and the delay is set to one step greater than the maximum possible with D[0:9] set to 1111111111… This input defaults to logic low when left unconnected." |
| 13, 18, 19, 22 | VCC | Güç | "Most Positive Supply… Bypass to VEE with 0.1 µF and 0.01 µF low-ESR capacitors." |
| 15, 14 | CASCADE, /CASCADE | 100K ECL çıkış | "These outputs are used when cascading two or more SY100EP195V to extend the delay range required." |
| 16 | /EN | ECL kontrol girişi | "When set active low, Q, /Q are a delayed version of IN, /IN. When set inactive high, IN, /IN are gated such that Q, /Q become a differential logic low. This input defaults to logic low when left unconnected." |
| 21, 20 | Q, /Q | 100K ECL çıkış | "This signal pair is the delayed version of IN, /IN." |
| 17 | NC | — | "No Connect: Leave this pin unconnected." |

### 1.2 VCF / VEF / VBB bağlantısı (VCC = 3.3 V, VEE = GND)

- **Datasheet ifadesi (s.12, §4.4):** "When used in systems where VEE connects to ground, SY100EP195V may interface either to PECL, CMOS, or TTL on its D[0:10] inputs. To this end, the VCF pin sets the threshold at which the D inputs switch between logic low and logic high. As shown in Table 4-3, connecting VCF to VEF sets the threshold to PECL (if VCC is 5V) or LVPECL (if VCC is 3.3V). **Leaving VCF and VEF open yields a threshold suitable for detecting CMOS output logic levels.** Leaving VEF open and connecting VCF to a 1.5V source allows the D inputs to accept TTL signals."
- **Tablo 4-3 (s.12):** ECL, PECL → VCF = VEF; **CMOS → No Connect**; TTL → 1.5V Source.
- **TTL alternatifi (s.12):** "If a 1.5V source is not available, connecting VCF to VEE through an appropriate resistor will bias VCF at about 1.5V." Tablo 4-4: VCC 3.3V → **1.5 kΩ**; VCC 5.0V → 500 Ω. Fig. 8-7 (s.19): VCF–1.5 kΩ–0V, VEF NC.
- **Fig. 8-6 (s.19), "Connecting CMOS Signals to the D Inputs" (VCC = +3.3V or +5V):** "Note: VCF and VEF are not connected."
- **§5.2 (s.14):** "In all designs where the SY100EP195V VEE supply is at zero volts, the D inputs may accommodate CMOS and TTL level signals, as well as PECL or LVPECL."
- **VCF/VEF boşta bırakılırsa:** CMOS eşiği → yukarıdaki alıntı (s.12). Pin gerilimleri (s.4): VCF "Input Select Voltage" 1610/1720/1825 mV; VEF "Mode Connection" 1900/2000/2100 mV (min/typ/max).
- **VBB (s.14, §5.1):** "The VBB pin is an internally generated supply, and is available for use only by the SY100EP195V. **When unused, this pin should be left unconnected.**" … "In all cases, VBB current sinking our sourcing must be limited to 0.5 mA or less." VBB = 1775/1875/1975 mV (s.4).
- **Hangi pinler VCF eşiğini kullanır?** Yalnızca **D[0:10]**. s.12 §4.3: "**Note that the LEN input is always PECL, LVPECL, or NECL, the same as the IN, /IN signal pair.** The 11-bit delay control word, however, may also be CMOS or TTL." Pin tablosu LEN/SETMIN/SETMAX//EN için "ECL Control Input" der (s.11).
- **Tablo 4-6 (s.13):** LVPECL (VCC +3.0…+3.6 V, VEE 0 V) → "Delay Control Input Choices: LVPECL, CMOS, TTL".

### 1.3 Kontrol pinleri polaritesi / davranış

| Pin | Davranış | Kaynak |
|---|---|---|
| LEN | **L → "Pass Through D[0:10]"** (şeffaf); **H → "Latch D[0:10]"** | s.12 Tablo 4-2 |
| /EN | **L → "IN, /IN Delayed"**; **H → "Logic Low Delayed"** (Q=L, /Q=H) | s.12 Tablo 4-1; s.1 "A Logic-High on the /EN pin will Force Q to Logic-Low" |
| SETMIN / SETMAX | L/L → "As per D Latch"; L/H → 2100 + 8686 ps; H/L → 2100 ps; H/H → "Not Allowed" | s.12 Tablo 4-5 |
| D10 / CASCADE | D10 latch'lenir ve CASCADE, /CASCADE çiftini sürer; yalnız kaskadda kullanılır. Prop. delay D10→CASCADE: 300/400/500 ps (−40 °C), 325/410/550 (25 °C), 325/430/625 (85 °C) | s.11, s.6 |
| Kaskad | "Each additional SY100EP195V adds about 2100 ps to the minimum delay, and adds another 8686 ps to the delay range." Bağlantı: önceki çipin SETMIN ← /CASCADE, SETMAX ← CASCADE | s.14 §5.3, Fig. 5-1 |

**Dahili pull-down / pull-up dirençleri:**
- IN: **75 kΩ → VEE (GND)**; /IN: **75 kΩ → VCC ve 75 kΩ → VEE** (yani ≈VCC/2 bias). — Fig. 6-1 "Differential Input Structure" (s.17).
- Tek uçlu girişler: **75 kΩ → VEE** — Fig. 6-2 "Single-Ended Input Structure" (s.17). (Şeklin yanındaki pin listesi kullanıcı notudur; datasheet bu şeklin hangi pinlere ait olduğunu yazmıyor, ancak D[0:9], SETMIN, SETMAX, /EN için "defaults to logic low when left unconnected" ifadesi s.11'de var. LEN için açık-uç varsayılanı pin tablosunda yazmıyor; s.1 "Open Input Default State".)
- Giriş akımları (VCC=3.3 V, s.4): IIH maks **150 µA**; IIL: IN min 0.5 µA, /IN min −150 µA.
- **ECL kontrol pinlerini (LEN/SETMIN/SETMAX//EN) 0 V'a çekmek:** DC tabloda "PECL Input Low Voltage" 1355–1675 mV yazıyor (s.4), ancak Fig. 7-3 "Input Levels, PECL" (s.18) V_IL(MIN) çizgisini 0 V'a koyuyor ve pin tablosu açık-uç = LOW diyor (s.11). Yani 0 V (veya 4.7 kΩ ile GND) iç 75 kΩ pull-down'ın zaten ürettiği varsayılan LOW durumdur. IIH = 150 µA yalnız HIGH seviyede geçerlidir; LOW'da pin akımı ~0 olduğundan 4.7 kΩ üzerinde anlamlı gerilim düşümü yoktur (hesap). Bu pinler **3.3 V CMOS ile sürülmemeli**: CMOS HIGH (≈3.3 V) PECL VIH(max) = 2420 mV'u aşar (s.4, Fig. 7-3 "Invalid" bölgesi).

### 1.4 Gecikme parametreleri (AC tablo, VCC = 3.0–5.5 V, s.6–8)

| Parametre | −40 °C (min/typ/max) | +25 °C | +85 °C | Kaynak |
|---|---|---|---|---|
| fMAX | ≥ 1.6 GHz | | | s.6 |
| tPD IN→Q, D[0-9]=0 | 1650 / 2000 / 2450 ps | 1800 / 2070 / 2600 | 1950 / 2150 / 2750 | s.6 |
| tPD IN→Q, D[0-9]=1023 | 9500 / 10551 / 13500 ps | 9800 / 10756 / 14000 | 10600 / 11226 / 15800 | s.6 |
| tPD /EN→Q, D=0 | 1600 / 2150 / 2600 ps | 1800 / 2300 / 2800 | 2000 / 2430 / 3000 | s.6 |
| tRANGE (tPD(MAX)−tPD(MIN)) | 7850 / 8551 / — ps | 8000 / 8686 / — | 8650 / 9076 / — | s.6 |
| Step D0 (LSB) | — / 9 / — ps | — / 10 / — | — / 10 / — | s.6 |
| Step D1…D9 (typ, ps) | 25, 42, 75, 142, 296, 532, 1080, 2100, 4250 | 26, 42, 80, 143, 300, 540, 1095, 2150, 4300 | 27, 43, 81, 150, 310, 565, 1140, 2250, 4500 | s.6–7 |
| Duty cycle skew tPHL−tPLH | — / 25 / — ps (25 °C, diferansiyel) | | | s.7 |
| Cycle-to-cycle jitter tJIT | — / 0.2 / **<1 psRMS** | | | s.8 (Note 10: IN→Q eklenen jitter) |
| Setup D→LEN | 200 min / 0 typ ps | | | s.7 |
| Setup D→IN (Note 6) | 300 min (typ 140/160/180) ps | | | s.7 |
| Setup /EN→IN | 300 min (typ 150/170/180) ps | | | s.7 |
| Hold LEN→D | 200 min (typ 60/100/80) ps | | | s.7 |
| Hold IN→/EN | 400 min (typ 250/280/300) ps | | | s.7 |
| Release /EN→IN | typ 500 ps (25 °C) | | | s.7 |
| Release SETMAX→LEN | 400 min; SETMIN→LEN 350 min ps | | | s.7 |
| Q tr/tf (20–80 %) | ≤150 ps | ≤150 | ≤175 | s.8 |
| CASCADE tr/tf | 180 / 250 | 210 / 300 | 230 / 325 ps (typ/max) | s.8 |

- **Adım sayısı:** 10 bit → kod 0…1023 = **1024 kod** (hesap; s.1 "10-bit width … delay increments of approximately 10 ps"). Ortalama LSB = tRANGE/1023 = **8.49 ps** (25 °C, hesap). Note 4: "The delays of the individual bits are cumulative." (s.8)
- **Programlanabilir aralık:** "2.1 ns to 10.8 ns" (s.1).
- **Lineerlik / INL / DNL / monotonluk:** **belirtilmemiş.** Yalnızca Fig. 2-1 "Delay vs. Tap" (s.10, tipik, garanti değil).
- **Hesap (R1):** Tipik bit ağırlıklarının toplamı tRANGE ile tam eşleşiyor (−40/25/85 °C: 8551/8686/9076 ps). Büyük taşıma geçişlerinde (2^k−1 → 2^k) tipik değerlerle gecikme değişimi:

| Geçiş | −40 °C | +25 °C | +85 °C |
|---|---|---|---|
| 1→2 | +16 ps | +16 | +17 |
| 15→16 | −9 | −15 | −11 |
| 63→64 | −57 | **−61** | −56 |
| 127→128 | −41 | −46 | −46 |
| 255→256 | −101 | **−86** | −76 |
| 511→512 | −51 | **−86** | −76 |

  → Kod→gecikme ilişkisi tipik değerlerde **monoton değildir**; ETS zaman tabanı için cihaz başına kalibrasyon LUT'u gerekir.

### 1.5 IN / /IN giriş gereksinimleri (VCC = 3.3 V, s.4, s.8)

- VIHCMR: **2.0 V min – 3.3 V max** (Note 3: "VIHCMR maximum varies 1:1 with VCC. The VIHCMR range is referenced to the most positive side of the differential input signal.") (s.4)
- VPP "Input Voltage Swing (Differential)": **150 / 800 / 1200 mV** (s.8). (AC ölçüm: "Measured using 750 mV source" s.8 Note 2 → tek taraf salınımı olarak yorumlanır.)
- Tek uçlu PECL girişi (s.4): VIH 2075–2420 mV, VIL 1355–1675 mV.
- **Tek uçlu kullanım:** kullanılmayan giriş VBB'ye (s.11; Fig. 8-1/8-2 s.19, VBB–VCC arası 0.01 µF). AC kuplaj: Fig. 8-3 (s.19) her giriş 50 Ω ile VBB'ye, VBB 0.01 µF ile VCC'ye. s.21: "Connect unused input through 50Ω to VBB. Bypass with a 0.01 µF capacitor to VCC, not GND, because PECL is referenced to VCC."

### 1.6 Çıkış (Q, /Q) — VCC = 3.3 V, 50 Ω → VCC−2 V (s.4)

| | Min | Typ | Max |
|---|---|---|---|
| VOH | 2155 mV | 2280 mV | 2405 mV |
| VOL | 1355 mV | 1480 mV | 1605 mV |

- Tip: "100K ECL Outputs" (açık emetör) (s.11, Fig. 6-3 s.17). Note 2 (s.4): "Input and output parameters vary 1:1 with VCC."
- Önerilen sonlandırma (s.21, §9.0): Fig. 9-1 Thevenin **R1 = 130 Ω → +3.3 V, R2 = 82 Ω → GND** (5 V için R1=82, R2=130); Fig. 9-2 "Y-termination" 50/50 Ω + Rb (3.3 V: **Rb = 46–50 Ω**, 5 V: 110 Ω; "Power-saving alternative"). "Place termination resistors as close to destination inputs as possible." Fig. 9-3: "**Unused output (/Q) must be terminated to balance the output.**"
- CASCADE//CASCADE kullanılmıyorsa ne yapılacağı: **belirtilmemiş** (açık emetör; yüksüz bırakmak akım çekmez — genel ECL pratiği, datasheet ifadesi değil).

### 1.7 Besleme ve termal

- VCC (PECL) 3.0 / 3.3 / 3.6 V; 4.5 / 5.0 / 5.5 V (s.4). Abs. max VCC −0.5…+6.0 V; VIN −0.5 V…VCC+0.5 V; IOUT 50 mA sürekli/100 mA surge; IBB ±0.5 mA; ESD >1.5 kV (s.3).
- **IEE (= besleme akımı) — 150 typ / 175 max mA**, "No load, over supply voltage" (s.4). Note 1: "Required 500 lfpm air flow when using +5V or −5V power supply." Fig. 2-3 (s.10, tipik): 3.3 V'ta ~140–150 mA. → 3.3 V'ta yüksüz güç ≈ 0.50 W typ / 0.58 W max (hesap).
- θJA 50 °C/W (still-air), 42 °C/W (500 lfpm); θJC 20 °C/W; TA −40…+85 °C (s.9). → ΔTj ≈ 0.58 W × 50 = ~29 °C (hesap).

---

## 2. Si53361 (SI53361-B-GM) — 16-QFN 3×3 mm

Dosya: `clock_fanout_buffer/si5336x-datasheet.pdf` (Skyworks, 31 sayfa, May 12, 2025)

### 2.1 Aile içindeki yeri (s.29 Tablo 24)
Si53361-B-GM: Input "2:1 selectable MUX LVCMOS"; LVCMOS Output "**1 bank/8 outputs (settable VDDO)**"; Output Enable "Single"; "dc to 200 MHz"; "16-QFN 3x3 mm". Blok diyagram s.16 Fig. 11.

### 2.2 Pin tablosu (s.3–4, Tablo 2)

| Pin | İsim | Tip | Açıklama |
|---|---|---|---|
| 1 | GND | GND | Ground |
| 2 | Q1 | O | Output Clock 1 |
| 3 | Q0 | O | Output Clock 0 |
| 4 | VDD | P | "Core voltage supply. Bypass with 1.0 µF capacitor, and place as close to the VDD pin as possible." |
| 5 | CLK0 | I | Input Clock 0 |
| 6 | OE | I | "When OE = high, the clock outputs are enabled. When OE = low, the clock outputs are tri-stated. OE features an internal pull-up resistor and may be left unconnected." |
| 7 | CLK1 | I | Input Clock 1 |
| 8 | CLK_SEL | I | "MUX input select pin (LVCMOS). When CLK_SEL is high, CLK1 is selected. When CLK_SEL is low, CLK0 is selected. CLK_SEL contains an internal pull-up resistor." |
| 9 | GND | GND | Ground |
| 10 | Q7 | O | Output Clock 7 |
| 11 | Q6 | O | Output Clock 6 |
| 12 | VDDO | P | "Output voltage supply. Bypass with 1.0 µF capacitor, and place as close to the VDDO pin as possible." |
| 13 | Q5 | O | Output Clock 5 |
| 14 | Q4 | O | Output Clock 4 |
| 15 | Q3 | O | Output Clock 3 |
| 16 | Q2 | O | Output Clock 2 |
| EP | GND pad | GND | "Power supply ground and thermal relief… **The ground pad must be connected to GND to ensure device specifications are met.**" (s.4) |

### 2.3 Lojik / besleme
- **CLK_SEL:** L → CLK0, H → CLK1 (Tablo 6, s.8). İç pull-up → **boşta = CLK1** (s.3).
- **OE:** H → etkin, L → tri-state; iç pull-up, boşta bırakılabilir (s.3). RUP (OEx, CLK_SEL) = **25 kΩ typ** (Tablo 11, s.14). TEN 10 ns typ, TDIS 20 ns typ (s.15).
- **VDD (çekirdek) / VDDO (çıkış)**: her biri 1.71/1.8/1.89, 2.38/2.5/2.63, **2.97/3.3/3.63 V** (Tablo 9, s.13). Çıkış seviyeleri VDDO'ya göre ("For this table, VDD represents the output supply voltage: … VDDO (Si53361)" s.14). VDD ile VDDO arasında sıralama/ilişki kısıtı: **belirtilmemiş**.
- Abs. max: VDD, VDDO −0.5…3.8 V; VIN −0.5…VDD+0.3 V; VOUT (Si53361) ≤ VDDO+0.3 V; ESD HBM 2000 V, CDM 500 V; Tj 125 °C (s.13).

### 2.4 Giriş (VDD = 3.3 V)
- CLK0/CLK1 LVCMOS: VIH ≥ **VDD×0.7 = 2.31 V**, VIL ≤ **VDD×0.3 = 0.99 V**, CIN 5 pF typ (Tablo 10, s.13).
- CLK_SEL / OE: VIH ≥ VDD×0.8 = 2.64 V, VIL ≤ VDD×0.2 = 0.66 V (Tablo 11, s.14).
- Frekans: **dc – 200 MHz** (Tablo 13, s.14). Minimum input pulse width 2 ns. **Minimum input clock slew rate 0.75 V/ns (20–80 %)** — "Required to meet prop delay and additive jitter specifications" (s.14).
- Giriş sonlandırma (s.8, Fig. 5): CMOS sürücü → Rs → 50 Ω hat → CLKx. "Value for Rs should be chosen so that the total source impedance matches the characteristic impedance of the PCB trace." Tablo 5: 2.5/3.3 V'ta AC-kuplaj Yes, DC-kuplaj Yes (1.8 V: AC No).

### 2.5 Çıkış
- Sonlandırma (s.9, Fig. 6): Zout → Rs → Zo 50 Ω → CMOS alıcı(lar). "**Rs = 33 Ω for 3.3 V and 2.5 V operation. Rs = 0 for 1.8 V operation.**" "Unused outputs should be left unconnected."
- **Çıkış empedansı (Zout) değeri: belirtilmemiş.** Dolaylı: Rs=33 Ω önerisi 50 Ω hat için → Zout ≈ 17 Ω (hesap, varsayım). VOH spesifikasyonundan üst sınır: (3.3−2.64)/12 mA ≤ **55 Ω** (hesap, VDDO=3.3 V).
- VOH ≥ **VDDO×0.8** @ IOH = −12 mA (VDD=3.3 V) → ≥ 2.64 V; VOL ≤ **VDDO×0.2** @ IOL = 12 mA → ≤ 0.66 V (Tablo 12, s.14).
- tR/tF ≤ **850 ps** (200 MHz, 20/80 %, 2 pF) ; Duty 40/50/60 % (s.14).
- Propagation delay tPLH/tPHL **1.5 / 3.0 / 4.5 ns** (CL = 2 pF) (s.14).
- Output-to-output skew TSK **40 typ / 125 max ps**; part-to-part TSKPP 0 / — / 300 ps (CL=2 pF) (s.15).
- Additive jitter (12 kHz–20 MHz, s.15 Tablo 14): 3.3 V, 200 MHz: **130 typ / 180 max fs**; 3.3 V, 156.25 MHz: 125 / 220 fs (giriş 1.0 V/ns). Key feature "Low additive jitter: 120 fsRMS" (s.1).
- **Paralel çıkış bağlama kısıtı: belirtilmemiş** (metinde "parallel/tie/short" geçmiyor).

### 2.6 Akım ve termal (s.14–15)
- IDD (çekirdek) **35 mA typ** (VDD=3.3 V, Si53361/62); IDDO **13 mA typ / çıkış** (VDDOx = 3.3 V). Not: "Frequency = 200 MHz, Cload = 0 pF". Maks değer **belirtilmemiş**. 8 çıkış @200 MHz ≈ 35 + 8×13 = 139 mA typ (hesap); düşük frekansta daha az (eğri verilmemiş).
- Maks çıkış frekansı: **200 MHz**.
- 16-QFN θJA 57.6 °C/W, θJC 41.5 °C/W (still air) (Tablo 15, s.15).

---

## 3. MC100LVELT20 — 3.3V LVTTL/LVCMOS → Diferansiyel LVPECL (SOIC-8)

Dosya: `LVTT_LLVCMOS -- LVPECL/MC100LVELT20-D.PDF` (Rev. 2, July 2025)

### 3.1 Pinler (s.2, Fig. 1 + Tablo 1)

| Pin | İsim | Fonksiyon |
|---|---|---|
| 1 | NC | No Connect |
| 2 | Q | Differential PECL Output |
| 3 | /Q | Differential PECL Output |
| 4 | NC | No Connect |
| 5 | GND | Ground |
| 6 | NC | No Connect |
| 7 | D | LVTTL Input |
| 8 | VCC | Positive Supply |

- NC pinlerinin bağlanma şekli: **belirtilmemiş** (yalnızca "No Connect").
- Internal Input Pulldown / Pullup Resistor: **N/A** (s.2 Tablo 2). s.1: "PNP TTL Input for Minimal Loading", "**Q Output will Default HIGH with Input Open**".
- Sipariş: MC100LVELT20DR2G (SOIC-8 NB, 2500/T&R); **MC100LVELT20DG "DISCONTINUED"** (s.1).

### 3.2 Elektriksel
- VCC: **3.0 – 3.6 V** (s.1). Abs. max VCC 6 V, VI 6 V (VI ≤ VCC), Iout 50 mA sürekli / 100 mA surge (s.2).
- Giriş (VCC=3.3 V, s.3 Tablo 4): VIH ≥ **2.0 V**, VIL ≤ **0.8 V**, IIH 20 µA maks (Vin=2.7 V), IIHH 100 µA (6.0 V), **IIL −0.6 mA** (Vin=0.5 V), VIK −1.2 V.
- Çıkış (VCC=3.3 V, 50 Ω → VCC−2.0 V, s.3 Tablo 5; tüm sıcaklıklarda aynı): VOH **2155 / 2280 / 2405 mV**, VOL **1355 / 1480 / 1605 mV**. "Output parameters vary 1:1 with VCC."
- ICC: 20/25/30 (−40 °C), 22/27/32 (25 °C), 23/28/33 mA (85 °C) (s.3).
- AC (VCC 3.0–3.6 V, s.3 Tablo 6): fmax 600 min / 800 typ MHz; tPLH/tPHL 280/350/430 (−40), 300/370/450 (25), 320/400/490 ps (85); device-to-device skew 250 ps maks; random jitter <1 typ / <2 maks ps RMS; tr/tf (20–80 %) 70/100/225, 80/120/225, 90/140/225 ps.
- Sonlandırma: Fig. 3 (s.4) 50 Ω → VTT = VCC − 2.0 V.
- θJA 190 °C/W (0 lfpm) / 130 (500 lfpm); θJC 41–44 °C/W (s.2).

---

## 4. MC100EPT21 — 3.3V Diferansiyel LVPECL/LVDS/CML → LVTTL/LVCMOS (SOIC-8)

Dosya: `LVPECL_LVDS_CML -- LVTTL_LVCMOS/MC100EPT21-D.PDF` (Rev. 23, June 2024)

### 4.1 Pinler (s.2 Fig. 1 + Tablo 1)

| Pin | İsim | Fonksiyon |
|---|---|---|
| 1 | NC | No Connect |
| 2 | D | Differential LVPECL/LVDS/CML Input (*) |
| 3 | /D | Differential LVPECL/LVDS/CML Input (*) |
| 4 | VBB | Output Reference Voltage |
| 5 | GND | Ground |
| 6 | NC | No Connect |
| 7 | Q | LVTTL/LVCMOS Output |
| 8 | VCC | Positive Supply |

(*) "Pin will default to 1/2 of VCC when left open." (s.2). Dahili: D 50 kΩ pull-down, /D 50 kΩ pull-down, D ve /D 50 kΩ pull-up (s.2 Tablo 2).

### 4.2 Elektriksel
- VCC: **3.0 – 3.6 V** (s.1). Abs. max VCC 3.8 V; VIN 0…3.8 V (VI ≤ VCC); IBB ±0.5 mA (s.3).
- Giriş (VCC=3.3 V, s.3 Tablo 4): VIH(SE) 2075–2420 mV; VIL(SE) 1355–1675 mV; VBB 1775/1875/1975 mV; **VIHCMR 1.2 – 3.3 V** (Note 4: min GND ile, maks VCC ile 1:1 değişir; "referenced to the most positive side of the differential input signal"); IIH 150 µA maks; IIL −150 µA min.
- **VPP (diferansiyel konfigürasyon): 150 / 800 / 1200 mV** (s.4 Tablo 6).
- **VBB kullanımı (s.1):** "When single-ended cap coupled, VBB output is tied to the /D input and D is driven for a non-inverting buffer, or VBB output is tied to the D input and /D is driven for an inverting buffer. When cap coupled differentially, VBB output is connected through a resistor to each input pin. If used, the VBB pin should be bypassed to VCC via a 0.01 µF capacitor… For a single-ended direct connection use an external voltage reference source such as a resistor divider. **Do not use VBB for a single-ended direct connection or port to another device.**"
- Çıkış (VCC=3.3 V, s.4 Tablo 5): VOH ≥ **2.4 V** @ IOH = −3.0 mA; VOL ≤ **0.5 V** @ IOL = 24 mA; IOS −130…−80 mA. s.1: "24 mA TTL outputs".
- ICC: ICCH 5/17/25 mA (çıkış HIGH), ICCL 8/21/30 mA (çıkış LOW) (s.4).
- AC (VCC 3.0–3.6 V, s.4 Tablo 6): fmax **275 min / 350 typ MHz**; tPLH/tPHL (iki satır): −40 °C 800/1400/2050 ve 1200/1400/1800 ps; 25 °C 800/1400/2250 ve 1200/1400/1800; 85 °C 900/1600/2950 ve 1100/1300/1900 ps; duty-cycle skew 45/50/55 %; tSKPP 500 ps maks; jitter 3.5 typ / 5 maks ps RMS; tr/tf (0.8–2.0 V) 250/600/900 ps. Note 5: RL = 500 Ω → GND, CL = 20 pF.
- **Açık giriş davranışı:** D ve /D açıkta ikisi de VCC/2'ye gider (s.2) → diferansiyel giriş ≈ 0; bu durumda çıkış seviyesi **belirtilmemiş** (tanımsız/osilasyona açık kabul edilmeli).
- θJA SO-8 190 / 130 °C/W; θJC 41–44 °C/W (s.3). Sipariş: MC100EPT21DG / DR2G (SOIC-8) (s.6).

---

## 5. TI tek kapılı lojik

### 5.1 SN74LVC1G17 (Schmitt buffer, DBV = SOT-23-5) — `schmitt_buffer/sn74lvc1g17.pdf` (SCES351Y, Oct 2025)
- **Pinler (DBV, s.3):** 1 NC ("Not connected"), 2 A (Input), 3 GND, 4 Y (Output), 5 VCC.
- **VT+/VT− (s.6, Tablo 5-1, −40…85 °C):** Datasheet 3.3 V satırı vermiyor; **VCC = 3 V**: VT+ **1.48 – 1.92 V**, VT− **0.89 – 1.2 V**, ΔVT **0.51 – 0.83 V**. (VCC = 4.5 V: VT+ 2.19–2.74, VT− 1.51–1.97.) 3.3 V değeri: **belirtilmemiş**.
- **tpd A→Y @ VCC = 3.3 ± 0.3 V:** 1.5 – 4.6 ns (CL=15 pF, s.7 Tablo 5-2); 1.8 – 5.5 ns (CL=30/50 pF, −40…85 °C, Tablo 5-3); 1.8 – 6.5 ns (−40…125 °C, Tablo 5-4).
- VOH (3 V) ≥ 2.4 V @ −16 mA, ≥ 2.3 V @ −24 mA; VOL ≤ 0.4 V @ 16 mA, ≤ 0.55 V @ 24 mA (s.6).
- **Abs. max VI: −0.5 … 6.5 V** (s.4); önerilen VI 0…5.5 V (s.5).
- **II (A input): ±5 µA** (VI = 5.5 V veya GND) (s.6). Ioff ±10 µA. CI 4.5 pF typ (3.3 V). Cpd 22 pF (3.3 V) (s.7).

### 5.2 SN74LVC1G04 (inverter, DCK = SC70-5) — `inverter_gate/SN74LVC1G04.pdf` (SCES214AD, Oct 2014)
- **Pinler (DCK, s.3):** 1 NC ("No connect"), 2 A (Input), 3 GND, 4 Y (Output), 5 VCC.
- VIH ≥ 2 V, VIL ≤ 0.8 V (VCC 3–3.6 V); Δt/Δv ≤ 10 ns/V (3.3 ± 0.3 V) (s.5).
- **tpd A→Y @ 3.3 ± 0.3 V:** **0.7 – 3.3 ns** (CL = 15 pF, s.6 §7.6); **1 – 4.2 ns** (CL = 30/50 pF, §7.7).
- **Abs. max VI: −0.5 … 6.5 V** (s.4).
- **II (A input): ±5 µA** (s.6). Ioff ±10 µA; CI 3.5 pF typ (3.3 V).
- Not (s.5): "All unused inputs of the device must be held at VCC or GND to ensure proper device operation."

### 5.3 SN74LVC1G79 (pozitif kenar D flip-flop, DCK = SC70-5) — `dff/SN74LVC1G79.pdf` (SCES220U, Apr 2017)
- **Pinler (DCK, s.3):** 1 D (Data input), 2 CLK ("Positive-Edge-Triggered Clock input"), 3 GND, 4 Q (Non-inverted output), 5 VCC.
- **Tetik kenarı: yükselen kenar (CLK↑)** — s.3 ve s.12 Tablo 1 (CLK ↑, D=H → Y=H; CLK ↑, D=L → Y=L; CLK=L → Q0).
- **Zamanlama @ VCC = 3.3 ± 0.3 V (s.6 §6.6, −40…85 °C):** fclock ≤ 160 MHz; tw (CLK high/low) ≥ 2.5 ns; **tsu = 1.3 ns** (data high ve data low); **th = 1 ns**. (−40…125 °C değerleri aynı, §6.7.)
- **tpd CLK→Q @ 3.3 V:** **1 – 4 ns** (CL = 15 pF, s.7 §6.8); **1.7 – 5 ns** (CL = 30/50 pF, −40…85 °C, §6.9); 1.7 – 6 ns (−40…125 °C, §6.10). fmax 160 MHz.
- VIH ≥ 2 V, VIL ≤ 0.8 V (3–3.6 V); Δt/Δv ≤ 10 ns/V (s.5).
- **Abs. max VI: −0.5 … 6.5 V** (s.4).
- **II (tüm girişler): ±10 µA (−40…85 °C), ±5 µA (−40…125 °C)** (s.6, basıldığı gibi). Ioff ±10 µA; CI 4 pF (3.3 V). Cpd 27 pF (3.3 V) (s.7).

---

## 6. CB3LV-3I-8M0000 — CTS HCMOS/TTL Clock Oscillator

Dosya: `8mhz_xtal/CB3_CB3LV_SERIES.pdf` (Doc. 008-0256-0 Rev. G, 3 sayfa)

- **Parça kodu çözümü (s.1):** CB3**LV** = +3.3 Vdc; **3** = ±50 ppm [std]; **I** = −40 °C…+85 °C; **8M0000** = 8 MHz.
- **Paket:** "Standard 7.0mm x 5.0mm 4-Pad Surface Mount Package" (s.1); 7.0±0.2 × 5.0±0.2 mm, yükseklik 1.8 mm maks (s.3).
- **Pinler (s.3, D.U.T. Pin Assignments):** 1 = EOH "Enable"; 2 = GND "Circuit & Package Ground"; 3 = Output "RF Output"; 4 = VCC "Supply Voltage".
- **Pin 1 (Enable) — Enable Truth Table (s.3):** Logic '1' → Output; **Open → Output**; Logic '0' → High Imp. Enable VIH ≥ 2.0 V, Disable VIL ≤ 0.8 V, Enable time TPLZ ≤ 200 ns, Standby current IST ≤ 10 µA (pin 1 = '0') (s.2).
  → **Boşta bırakılabilir** (datasheet "Open → Output"). **Dahili pull-up varlığı/değeri: belirtilmemiş.**
- **Besleme:** CB3LV 3.0 / 3.3 / 3.6 V (±10 %) (s.2). Abs. max VCC −0.5…+7.0 V.
- **Akım (CB3LV, 1.5–20 MHz, CL = 15 pF): 7 typ / 12 max mA** (s.2).
- **Çıkış:** "HCMOS/TTL Compatible Output" (s.1). CMOS yük: VOH ≥ 90 % VCC, VOL ≤ 10 % VCC; TTL yük (10 TTL): VOH ≥ VCC − 0.6 V, VOL ≤ 0.4 V. IOH −8 mA @ VOH = 2.2 V (VCC = 3.0 V); IOL +8 mA @ VOL = 0.4 V (s.2). Maks yük CL ≤ 50 pF (1.5–50 MHz). Duty 45–55 % (s.2).
- **Rise/Fall (10–90 %, CB3LV, 1.5–20 MHz, CL = 15 pF): 6 typ / 8 max ns** (s.2).
- **Frekans kararlılığı:** ±50 ppm (kod 3) — Note 1: "Inclusive of initial tolerance at time of shipment, changes in supply voltage, load, temperature and 1st year aging." (s.2). Aging 3 typ / 5 max ±ppm (ilk yıl).
- Start-up ≤ 10 ms; Period jitter pk-pk ≤ 50 ps, RMS ≤ 5 ps; Phase jitter RMS ≤ 1 ps (12 kHz–20 MHz) (s.2).
- **Bypass:** "CBYPASS should be ≥ 0.01 uF." (s.3, pin 4 yanında); test devresi 0.01 µF (s.3).

---

## 7. Uyumluluk Soruları

### a) Si53361 3.3 V LVCMOS çıkışı (33 Ω seri) → MC100LVELT20 D girişi

| Parametre | Sürücü (Si53361, VDDO = 3.3 V) | Alıcı (ELT20) | Marj |
|---|---|---|---|
| HIGH | VOH ≥ 2.64 V @ −12 mA (s.14) | VIH ≥ 2.0 V (s.3) | ≥ 0.64 V |
| LOW | VOL ≤ 0.66 V @ 12 mA (s.14) | VIL ≤ 0.8 V (s.3) | ≥ 0.14 V (12 mA test koşulunda) |
| DC yük | — | IIL −0.6 mA, IIH 20 µA (s.3) | 33 Ω üzerinde 0.6 mA → 20 mV (hesap) |

- Gerçek yük akımı ≤ 0.6 mA olduğundan VOL, 12 mA test noktasındaki 0.66 V'tan çok daha düşük olur → pratik LOW marjı ~0.7 V (hesap, doğrusal yaklaşım).
- VDDO = 2.97 V (min) durumunda: VOH ≥ 2.376 V > 2.0 V, VOL ≤ 0.594 V < 0.8 V → yine uygun.
- Frekans: ELT20 fmax ≥ 600 MHz; Si53361 ≤ 200 MHz → sorun yok.
- **Sonlandırma:** Si5336x'in önerdiği kaynak (seri) sonlandırma — Rs = 33 Ω @ 3.3 V, Zo = 50 Ω (s.9) — yeterli. Hat **noktadan noktaya** olmalı ve alıcı ucunda **paralel sonlandırma kullanılmamalı** (ELT20 girişi yüksek empedanslı TTL/PNP; s.1 "PNP TTL Input for Minimal Loading"). ELT20 abs. max VI = 6 V → aşım riski yok.
- **Sonuç: doğrudan sürülebilir, ek sonlandırma gerekmez.**

### b) MC100LVELT20 Q//Q → SY100EP195V IN//IN, 50 Ω hat, alıcıda 130 Ω→3.3 V / 82 Ω→GND

- Thevenin eşdeğeri (hesap): RTH = 130‖82 = **50.28 Ω**, VTH = 3.3 × 82/212 = **1.276 V** (ideal VCC − 2 V = 1.300 V; fark −24 mV, ihmal edilebilir). Bu ağ EP195 datasheet'inde önerilen ağın aynısı (EP195 s.21 Fig. 9-1).
- ELT20 çıkışı (s.3): VOH 2155/2280/2405 mV, VOL 1355/1480/1605 mV.
- **VIHCMR kontrolü (EP195 s.4: 2.0–3.3 V, sinyalin en pozitif tarafı):** VOH 2.155–2.405 V → aralık içinde. Min marj **155 mV**.
- **VPP kontrolü (EP195 s.8: 150–1200 mV):** tek taraf salınım typ 800 mV; en kötü köşe kombinasyonu 550 mV (2155−1605) – 1050 mV (2405−1355) → aralık içinde. ELT20 Fig. 2 (s.4): genlik ~880 mV (düşük frekans) → ~800 mV (600 MHz).
- Ortak mod (geçiş noktası): typ (2280+1480)/2 = **1.88 V**; köşeler 1.755–2.005 V (hesap).
- Çıkış akımları (hesap): HIGH ≈ 17.5 / 20.0 / 22.4 mA, LOW ≈ 1.6 / 4.1 / 6.5 mA → ELT20 Iout 50 mA sınırının çok altında.
- EP195 IN girişi 75 kΩ yükleri (s.17) ve IIH ≤ 150 µA → 50 Ω sonlandırma yanında ihmal edilebilir.
- **Uyarı (R5):** ELT20 çıkışları VCC ile 1:1 kayar (s.3 Note 1), EP195 VIHCMR min = 2.0 V sabit (s.4 Note 3 yalnız max'ın kaydığını söyler). VOH(min) = VCC − 1.145 V ≥ 2.0 V → **VCC ≥ 3.145 V** gerekli. VCC = 3.0 V'ta (izinli alt sınır) VOH(min) = 1.855 V → spesifikasyon dışı. 3.3 V rayının regülasyonu bu açıdan kontrol edilmeli.
- Sonlandırma dirençleri EP195 girişine mümkün olduğunca yakın konmalı (EP195 s.21 Note).
- **Sonuç: seviyeler ve ortak mod IN spesifikasyonu içinde (3.3 V nominal).**

### c) SY100EP195V Q//Q (LVPECL, VCC = 3.3 V) — LMH7322 LE sürücüsü olarak çıkış değerleri

| Büyüklük | Min | Typ | Max | Kaynak |
|---|---|---|---|---|
| VOH | 2155 mV | 2280 mV | 2405 mV | EP195 s.4 (50 Ω → VCC−2 V) |
| VOL | 1355 mV | 1480 mV | 1605 mV | EP195 s.4 |
| Ortak mod (VOH+VOL)/2 | 1755 mV* | 1880 mV | 2005 mV* | hesap (*köşe kombinasyonları) |
| Tek taraf salınım | 550 mV* | 800 mV | 1050 mV* | hesap |
| Diferansiyel salınım (p-p) | 1.1 V* | 1.6 V | 2.1 V* | hesap |
| tr/tf (20–80 %) | — | — | 150 ps (−40/25 °C), 175 ps (85 °C) | EP195 s.8 |

- Tüm seviyeler VCC ile 1:1 değişir (s.4 Note 2). Tipik salınım frekansla azalır: Fig. 2-2 (s.10) ~720 mV düşük frekansta, ~560 mV @ 3 GHz (tipik).
- Q ve /Q her ikisi de sonlandırılmalı ("Unused output (/Q) must be terminated to balance the output", s.21). 130/82 Thevenin LMH7322 LE girişlerine yakın yerleştirilmeli (s.21).
- LMH7322 LE giriş spesifikasyonu ile karşılaştırma ayrıca yapılacak.

### d) Beş Si53361 çıkışı, her biri 220 Ω seri, birleştirilip 50 Ω SMA yükü

- **Datasheet kısıtı:** Çıkışların paralellenmesi hakkında **hiçbir ifade yok (belirtilmemiş)**. Çıkış empedansı da belirtilmemiş. İlgili veriler: TSK (çıkışlar arası skew) 40 typ / 125 max ps (s.15); VOH ≥ 0.8·VDDO @ −12 mA (s.14); abs. max VOUT ≤ VDDO + 0.3 V (s.13).
- **Hesap (VDDO = 3.3 V, ideal HIGH = 3.3 V, LOW = 0 V):**

| Varsayılan Zout | Dal direnci | 5 dal paralel (kaynak empedansı) | 50 Ω üzerindeki seviye (HIGH) | Toplam / çıkış başı akım |
|---|---|---|---|---|
| 0 Ω | 220 Ω | 44.0 Ω | 1.755 V | 35.1 / 7.0 mA |
| ~17 Ω (Rs=33 Ω önerisinden) | 237 Ω | **47.4 Ω** | **1.694 V** | 33.9 / 6.8 mA |
| 55 Ω (VOH spec üst sınırı) | 275 Ω | 55.0 Ω | 1.571 V | 31.4 / 6.3 mA |

  → 50 Ω yükte ≈ **0 → 1.57…1.76 V** (typ ~1.69 V) salınım; kaynak empedansı ≈ 44–55 Ω (50 Ω kabloya iyi geri-uyum). Yüksek empedanslı (1 MΩ) ucuna bağlanırsa kaynak uyumlu olduğu için ~3.3 V tam salınım görülür. VDDO = 2.97 V'ta ~1.52 V, 3.63 V'ta ~1.86 V (Zout=17 Ω, hesap).
- Çıkış başı akım (~6.8 mA) VOH test koşulunun (12 mA) altında → DC açıdan uygun.
- Skew kaynaklı çapraz akım: iki çıkış arasında en kötü 3.3 V / 440 Ω ≈ 7.5 mA, en fazla ~125 ps süreyle (hesap) → zararsız; ancak birleşik kenar 5 kenarın ortalamasıdır (≤125 ps ek kenar yumuşaması).
- OE = LOW iken tüm çıkışlar tri-state → SMA düğümü yüzer (s.3).

---

## 8. Kaynak sayfa dizini

| Parça | Kullanılan sayfalar |
|---|---|
| SY100EP195V | s.1 (özellik, pinout), s.3 (abs max), s.4 (LVPECL DC), s.6–8 (AC), s.9 (termal), s.10 (eğriler), s.11 (pin tablosu), s.12–13 (fonksiyonel tanım, Tablo 4-1…4-6), s.14 (VBB, kaskad), s.17 (giriş/çıkış yapıları), s.18 (seviyeler), s.19–20 (D-girişi arayüzleri), s.21 (çıkış sonlandırma) |
| Si5336x | s.1, s.3–4 (Si53361 pinler), s.8 (giriş sonlandırma, MUX), s.9 (çıkış sonlandırma), s.13–15 (elektriksel), s.16 (blok), s.29 (sipariş) |
| MC100LVELT20 | s.1–4 |
| MC100EPT21 | s.1–6 |
| SN74LVC1G17 | s.3–7 |
| SN74LVC1G04 | s.3–6 |
| SN74LVC1G79 | s.3–7, s.12 |
| CB3/CB3LV | s.1–3 |
