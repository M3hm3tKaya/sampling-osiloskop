# Analog Bölüm – Datasheet Analizi (LMH7322, OPA141, MCP1501, MCP4921)

Hazırlanma: 2026-12-04 · Kapsam: eşdeğer-zamanlı örnekleme osiloskobu PCB tasarım incelemesi

## 0. Kaynaklar ve okuma notları

| Parça | Dosya | Doküman / revizyon | Not |
|---|---|---|---|
| TI LMH7322 | `sampling_gate/alternatif/lmh7322.pdf` | SNOSAU8I (Mart 2007, rev. Mart 2013), 35 s. | PDF üzerinde **kullanıcıya ait el notları** var (s.1, 4, 15, 32). Bunlar TI metni değildir; aşağıda (§6) bir hatalı not düzeltildi. |
| TI OPA141 | `op-amp/alternatif/opa141.pdf` | SBOS510B (Mart 2010, rev. Mayıs 2010), 36 s. | Eski revizyon; "Riso vs C_L" tablosu / "faz payı vs C_L" grafiği yok. |
| Microchip MCP1501 | `2.048vref/MCP1501-Data-Sheet-DS20005474F.pdf` | Dosya adı "F" ama içerik **DS20005474G** (2015-2022), 39 s. | |
| Microchip MCP4921 | `12bit_dac/MCP4901_4911_4921.pdf` | DS22248A (2010), 50 s. | |
| (çapraz kontrol) onsemi MC100EPT21 | `LVPECL_LVDS_CML -- LVTTL_LVCMOS/MC100EPT21-D.PDF` | s.3–4 | yalnızca (b) için |
| (çapraz kontrol) Microchip SY100EP195V | `delay_line/alternatif/SY100EP195V-...DS20006194A.pdf` | s.4 | yalnızca (c) için |

- "s. N" = PDF sayfa numarası. Dört ana datasheet'te PDF sayfası ile basılı sayfa numarası aynıdır (kontrol edildi).
- Tablolar PDF'ten render edilip görsel olarak okundu (metin çıkarımı sütunları karıştırıyordu).
- "belirtilmemiş" = datasheet bu bilgiyi vermiyor. "(hesap)" / "(tahmin)" = datasheet verisinden benim türettiğim değer.

---

## ÖZET – Kritik bulgular / riskler

| # | Önem | Bulgu | Kaynak |
|---|---|---|---|
| R1 | **YÜKSEK** | LMH7322 diferansiyel giriş aralığı **VRID = −1 V … +1 V** (min/max). Tasarımda INA+ = RF (±2.048 V), INA− = VTH (±2.048 V) → |VIN+ − VIN−| **4.096 V'a kadar** çıkar. VRID aşılınca girişler arasındaki **2 seri diyotlu anti-paralel clamp + 2×250 Ω** iletime geçer; giriş akımı µA'den **mA seviyesine** çıkar (tahmin ≈4–5 mA @ 4.1 V). Bu akım 100 Ω üzerinden INA− eşiğinde **yüzlerce mV DC kayma**, RF düğümünde de yüklenme/bozulma üretir. Hasar yok (abs. max ±13 V) ama ölçüm doğruluğu açısından ciddi. | s.4, s.11 (Fig.17), s.12 (Tablo 1), s.9 (Fig.13), s.2 |
| R2 | **YÜKSEK (bağlantı)** | LMH7322 **EP/DAP (pin 25) VEE'ye (−5 V) bağlanmalı**, GND'ye değil. DAP içeriden bond-wire ile VEE pinlerine bağlı → EP GND'ye lehimlenirse −5 V rayı GND'ye kısa devre olur. | s.15 (pin 25), s.16 |
| R3 | **YÜKSEK (bağlantı)** | LMH7322 **RHREFA/RHREFB içeride VEE'ye bağlıdır**. RHREF pinleri GND'ye veya başka bir gerilime bağlanmamalı; histerezis direnci sadece RHYS–RHREF arasına konur veya RHYS açık bırakılır. | s.23 |
| R4 | ORTA (firmware) | MCP4921'de **bit 15 A/B DEĞİLDİR**: 0 = DAC'a yaz, **1 = komutu yok say**. Ayrıca varsayılan **GA = 0 → 2x kazanç**; VTH = 2.048 − 2·VDAC formülü için **GA=1 (1x)** ve **SHDN=1** gönderilmeli. Önerilen kelime: `0x3000 | D` (unbuffered) veya `0x7000 | D` (buffered). | s.24, s.20 |
| R5 | ORTA | LE polaritesi: **LE = '1' (LE# = '0') → HOLD/latched; LE = '0' (LE# = '1') → şeffaf (izleme)**. Örnekleme anı LE'nin yükselen kenarıdır. Pin sırası kanal A ile B'de aynalanmış: A: pin2=LEA, pin3=LEA#; B: **pin17=LEB, pin16=LEB#**. | s.14–15, s.7 (Fig.3) |
| R6 | DÜŞÜK-ORTA | OPA141 100 Ω + 10 nF yükü ile **kararlı** (geri besleme op-amp pininden alındığı için 100 Ω izolasyon direnci görevi görür). Ancak Rf=20 kΩ/Rin=10 kΩ ile op-amp giriş kapasitesi (8 pF diff + 6 pF CM) ~1.4–2.4 MHz'te bir geri besleme kutbu yaratır → faz payı (tahmin) **≈30–40°**. Rf'ye paralel **4.7–10 pF** önerilir. | s.13, s.10–11 (Fig.18–20), s.4 |
| R7 | DÜŞÜK | LE sürüşü (SY100EP195V LVPECL 2.28/1.48 V) LMH7322 VRI-LE (−3.6 … +2.5 V) içinde; TI PECL sürüşüne açıkça izin veriyor (VCCO−VEE ≥ 3.3 V koşulu sağlanıyor: 8.3 V). Fakat ±0.8 V diferansiyel, VRID-LE (±0.4 V typ) değerini aşar → LE clamp'ı akım çeker (datasheet miktar vermiyor). Üst marj en kötü durumda yalnız 95 mV (2.405 V vs 2.5 V). | s.4–5, s.15; EP195 s.4 |
| R8 | BİLGİ | MCP1501 + yalnız 330 pF çıkış kondansatörü **uygun** (Fig.5-1: 0–1 nF; seri dirençsiz max 10 nF). 1 µF/2.2 µF/10 µF **doğrudan OUT'a bağlanamaz** (seri direnç gerekir, örn. 50 Ω + 2.2 µF, Fig.5-4). FEEDBACK (pin 8) OUT'a (pin 7) **mutlaka** bağlanmalı. | s.3, s.19, s.20 |
| R9 | BİLGİ | Eşik zincirinin kalibrasyonsuz hatası onlarca mV mertebesinde: OPA141 VOS ±3.5 mV × gürültü kazancı 3 = ±10.5 mV; LMH7322 VOS ±8 mV; MCP4921 offset ≤1 %FSR, gain ≤1 %FSR (×2 VTH'de). Yazılımsal kalibrasyon gerekir. | OPA141 s.4; LMH7322 s.4; MCP4921 s.4 |

---

## 1. TI LMH7322 (LMH7322SQ, 24-pin WQFN 4×4 mm, RTW0024A)

### 1.1 Pin tablosu (Table 2, s.14–15; Figure 3 Footprint, s.7)

| Pin | İsim | Açıklama (TI) | Kanal | TI yorumu (aynen/özet) |
|---|---|---|---|---|
| 1 | VCCOA | Positive Supply Output Stage | A | Çıkış katı beslemesi giriş katından bağımsız; farklı lojik aileleri için. |
| 2 | LEA | Latch Enable Input | A | "Logic '1' sets the part on hold. Logic levels are RSPECL (Reduced Swing PECL) compatible." |
| 3 | LEA# | Latch Enable Input Not | A | "Logic '0' sets the part on hold. Logic levels are RSPECL compatible." |
| 4 | VEEA | Negative Supply | A | "connected to the VEEB via a string of two anti-parallel diodes (see Figure 17)" |
| 5 | VCCIA | Positive Supply for Input Stage | A | Giriş katı beslemesi çıkıştan bağımsız. |
| 6 | RHYSA | Hysteresis Resistor | A | Histerezis, bu pinden RHREFA'ya bağlanan dirençle belirlenir. |
| 7 | INA− | Negative Input | A | "Input for analog voltages between 200 mV below VEEA and 2V below VCCIA." |
| 8 | INA+ | Positive Input | A | aynı (VEEA−0.2 V … VCCIA−2 V) |
| 9 | RHREFA | Reference Voltage Hysteresis Resistor | A | RHYSA ile arasına direnç. (İçeride VEE'ye bağlı, s.23) |
| 10 | RHREFB | Reference Voltage Hysteresis Resistor | B | RHYSB ile arasına direnç. (İçeride VEE'ye bağlı, s.23) |
| 11 | INB+ | Positive Input | B | VEEB−0.2 V … VCCIB−2 V |
| 12 | INB− | Negative Input | B | VEEB−0.2 V … VCCIB−2 V |
| 13 | RHYSB | Hysteresis Resistor | B | RHREFB'ye direnç |
| 14 | VCCIB | Positive Supply for Input Stage | B | |
| 15 | VEEB | Negative Supply | B | VEEA'ya iki anti-paralel diyotla bağlı |
| 16 | **LEB#** | Latch Enable Input Not | B | "Logic '0' sets the part on hold." |
| 17 | **LEB** | Latch Enable Input Logic | B | "'1' sets the part on hold." |
| 18 | VCCOB | Positive Supply for Output Stage | B | |
| 19 | QB# | Inverted Output | B | Seviyeler VCCOB ile belirlenir |
| 20 | QB | Output | B | |
| 21 | VCCOB | Positive Supply for Output Stage | B | "See other VCCOB" |
| 22 | VCCOA | Positive Supply for Output Stage | A | "See other VCCOA." |
| 23 | QA | Output | A | Seviyeler VCCOA ile belirlenir |
| 24 | QA# | Inverted Output | A | |
| 25 | DAP (EP) | Central pad at the bottom of the package | A&B | "This pad is connected to the VEE pins and its purpose is to transfer heat outside the part." |

**EP bağlantısı (s.16, "The DAP and the VEE Pins"):** "both VEE pins are connected to the DAP, and thus to each other, through bond wires. As a consequence, the DAP is at the same potential as the VEE pins ... A more solid VEE connection is obtained if the two VEE pins and the DAP are all connected to the minimum supply on the PCB". Isı: "heat can be transferred using vias below this pad to the copper plane VEE is connected to." Paket çizimi notu (s.32): "The package thermal pad must be soldered to the printed circuit board". EP boyutu 2.6 ± 0.1 mm, pin aralığı 0.5 mm (s.32); land pattern EP (2.6) mm, via Ø0.2 (s.33); stencil EP %78 kaplama (s.34).
→ **EP = VEE (−5 V) bakır alanı, termal vialar VEE düzlemine.** EP'yi GND'ye bağlamak = VEE–GND kısa devresi.

### 1.2 Besleme aralıkları

| Parametre | Değer | Sayfa |
|---|---|---|
| Çalışma: Supply Voltage (VCCx − VEE) | 2.7 V … 12 V | s.2 (Operating Conditions) |
| Abs. max (VCCx − VEE) | 13.2 V | s.2 |
| VCCI ve VCCO | Birbirinden bağımsız ("The supply pin for the output stage is independent of the supply pin for the input pin") | s.14 |
| VCCO için ayrı bir mutlak aralık | belirtilmemiş (yalnız VCCO − VEE ≤ 12 V kuralı) | – |
| Önerilen split-supply | Açık bir "önerilen" ifade **belirtilmemiş**. Ancak tüm "Typical Performance Characteristics" eğrileri **VCCI = +5 V, VCCO = +3.3 V, VEE = −5 V** koşulunda verilmiş. | s.8–10 |
| Örnek konfigürasyonlar | ECL→RSPECL: VCCI=GND, VCCO=5 V, VEE=−5.2 V (Fig.22); Analog→LVDS: VCCI=5 V, VCCO=2.5 V, VEE=−5 V (Fig.24) | s.16–17 |
| Çalışma sıcaklığı / θJA | −40…+125 °C / 38 °C/W | s.2 |

Tasarım kontrolü: VCCI − VEE = 5 − (−5) = **10 V** ✓, VCCO − VEE = 3.3 − (−5) = **8.3 V** ✓ (≤ 12 V).

### 1.3 Giriş karakteristikleri (5 V tablosu s.4; 12 V s.3; 2.7 V s.6 – sayılar 5 V tablosundan)

| Parametre | Min | Typ | Max | Koşul | Sayfa |
|---|---|---|---|---|---|
| IB Input Bias Current | −5 µA | −2.6 µA | – | VIN diff = 0 V; RHYS = 8 kΩ, biased at VCM | s.4 (12 V: −2.9 µA s.3; 2.7 V: −2.5 µA s.6) |
| IOS | −250 nA | 40 nA | +250 nA | | s.4 |
| VOS | −8 mV | −2 mV | +8 mV | | s.4 |
| TC VOS | | 12 µV/°C | | | s.4 |
| **VRI Input Voltage Range** | **VEE − 0.2 V** | | **VCCI − 1.5 V** | for CMRR ≥ 50 dB | s.3, 4, 6 |
| VRI (pin tablosunda) | VEE − 0.2 V | | **VCCI − 2 V** | "Input for analog voltages between 200 mV below VEEA and 2V below VCCIA" | s.14–15 |
| **VRID Input Differential Voltage Range** | **−1 V** | | **+1 V** | | s.3, 4, 6 |
| CMRR / PSRR / AV | | 80 dB / 80 dB / 53 dB | | CMRR: 0 V ≤ VCM ≤ VCC1−0.2 | s.4 |
| Abs. max: Differential Voltage at Input Pins | ±13 V | | | | s.2 |
| Abs. max: Voltage at Input Pins | VEE − 0.2 V … VCCI + 0.2 V | | | | s.2 |

**Not:** VRI üst sınırı tabloda VCCI − 1.5 V, pin tablosunda VCCI − 2 V; tutarsızlık var → muhafazakâr değer **VCCI − 2 V = +3.0 V** (VCCI = 5 V için). Alt sınır −5.2 V.

**Büyük diferansiyel girişte davranış (clamp):**
- s.11 (Input & Output Topology): "Further protection of the inputs is provided by the two resistors of **250 Ω**, in conjunction with the **string of anti-parallel diodes connected between both bases of the input stage**." ve "When using this part be aware of situations in which the differential input voltage level is such that these diodes are conducting. In this case the input current is raised far above the normal value stated in the datasheet tables because input current is flowing through the bypass diode string between both inputs."
- Fig.17 (s.11): her yönde **2 seri diyot** (anti-paralel çift), her girişte 250 Ω seri direnç (dış pin → 250 Ω → baz), giriş katı **PNP** çifti (akım kaynağı VCCI'dan) → IB negatif (akım pinden dışarı akar). Ayrıca her giriş pininde VCCI ve VEE'ye ESD diyotları.
- Tablo 1 (s.12) VRID tanımı: "Differential voltage between positive and negative input at which the input clamp is not working. The difference can be as high as the supply voltage but excessive input currents are flowing through the clamp diodes and protection resistors."
- Fig.13 (s.9, VCM = 2.5 V, VS = 5 V): |Vdiff| ≲ 0.2 V'ta akım iki giriş arasında paylaşılır; |Vdiff| ≈ 0.2…1.2 V arası bir giriş ≈ −5 µA, diğeri ≈ 0 µA; **|Vdiff| ≈ 1.2–1.3 V'ta clamp başlar, ≈ 1.45 V'ta akım ölçek dışına (>+10 µA / <−15 µA) dikleşir.** mA bölgesi için değer belirtilmemiş.
- Clamp akımı (tahmin, Fig.17 modelinden): I ≈ (|Vdiff| − Vclamp) / (2×250 Ω + R_S+ + R_S−), Vclamp ≈ 1.4–1.6 V (2 diyot).

### 1.4 Latch Enable (LE / LE#)

| Konu | Datasheet | Sayfa |
|---|---|---|
| Polarite | LE (pin 2 / 17): "Logic '1' sets the part on hold." LE# (pin 3 / 16): "Logic '0' sets the part on hold." → **LE yüksek / LE# düşük = latched (hold); LE düşük / LE# yüksek = şeffaf (çıkış girişi izler)** | s.14–15 |
| Latch fonksiyonu | "If the latch function is enabled, the output is frozen and the logic information on the output pins, present at that moment, is held until the latch function is disabled." | s.15 |
| Sürekli şeffaf yapma | "If the LE pin is connected to VEE via a resistor of 10 kΩ and the LE-not pin is connected via 10 kΩ to the VCCO pin the part is continuously on." | s.15 |
| Referans | "Since the latch input stage is referenced to VCCO, the resistors to set the LE function should be connected to this voltage. ... If connected to the wrong supply, the latch function will not work." | s.15 |
| Seviye uyumu | "The input levels for the latch pins should comply with RSPECL, **but can also be driven with PECL type of signals if the minimum supply (VCCO − VEE) is larger or equal to 3.3V**." | s.15 |
| Min. diferansiyel LE | "The minimum differential latch input voltage should be 100 mV." | s.15 |
| VRI-LE (Latch Enable Voltage Range) | **VEE + 1.4 V … VCCO − 0.8 V** (for CMRR ≥ 50 dB). VCCO=3.3 V, VEE=−5 V → **−3.6 V … +2.5 V** (hesap) | s.3, 4, 6 |
| VRID-LE | ±0.4 V (typ). Tanım: "Differential Voltage between LE and LE# at which the clamp isn't working. The difference can be as high as the supply voltage but excessive input currents are flowing through the clamp diodes and protection resistors." | s.5, s.13 |
| IB-LE | 3 µA typ, 10 µA max (Biased at RSPECL Level) | s.4 |
| VOS-LE | +5 mV typ (5 V), −5 mV (12 V, 2.7 V) | s.4, s.3, s.6 |
| Abs. max Voltage at LE Pins | VEE − 0.2 V … VCCO + 0.2 V (→ −5.2 … +3.5 V) | s.2 |
| tsLE Latch Setup | 95 ps (5 V) / 77 ps (12 V) / 102 ps (2.7 V) – typ | s.5 / s.4 / s.7 |
| thLE Latch Hold | 29 ps (5 V) / 33 ps (12 V) / 37 ps (2.7 V) | s.5 / s.4 / s.7 |
| tPD_LE Latch to Output Delay | 893 ps (5 V) / 944 ps (12 V) / 906 ps (2.7 V). Tanım: "Delay time between the moment the latch input crosses the switching level H to L and the moment the differential output signal crosses the 50% level." | s.5 / s.4 / s.7; s.14 |
| Minimum latch pulse width | **belirtilmemiş** (tablodaki "Minimum Pulse Width" 255–265 ps giriş/çıkış darbe genişliğidir, LE için değil) | – |
| Zamanlama diyagramı | Fig.20 "LE Timing": ts LE LE yükselen kenarından önce, th LE sonra; tPD LE LE düşen kenarından çıkışa | s.14 |

### 1.5 Çıkış (RSPECL, emitter follower)

| Parametre | Değer | Sayfa |
|---|---|---|
| Çıkış yapısı | İki emitter follower, VCCO'ya referanslı; "Each of the output transistors is active when a current is flowing through any external output resistor connected to a lower supply rail." Sonlandırma: 50 Ω → VT = VCCO − 2 V, veya daha büyük dirençle VEE'ye. | s.12 |
| VOH | VCCO − 1.1 V (typ; min/max yok) | s.3, 5, 6 |
| VOL | VCCO − 1.5 V (typ; min/max yok) | s.3, 5, 6 |
| VOD (tek uçlu salınım, VOH−VOL ortalaması) | 355 mV (5 V) / 360 mV (12 V) / 350 mV (2.7 V), typ | s.5 / s.3 / s.6 |
| Metin | "The output voltages for '1' and '0' have a difference of approximately 400 mV and are respectively 1.1V (for the '1') and 1.5V (for the '0') below the VCCO." | s.12 |
| Test yükü | RL = 50 Ω to VCCO − 2 V | s.3–7 başlıkları |
| Akım örneği (VCCO = 2.5 V, VT = VCCO−2 V, 50 Ω) | yüksek 18 mA, düşük 10 mA; 400 Ω→−5 V ile 16/15 mA | s.12 |
| Abs. max Current at Output Pins | 25 mA | s.2 |
| tr / tf (20–80 %) | 160 / 160 ps (5 V), 155/155 (12 V), 165/165 (2.7 V); CL = 2 pF, overdrive 100 mV | s.5, s.4, s.7 |
| tPD (5 V) | 783 ps (OD 20 mV), 718 (50 mV), 708 (100 mV), 708 (1 V) | s.5 |
| Dispersion (5 V) | overdrive 20↔100 mV: 75 ps; 100 mV↔1 V: 5 ps; slew 50 ps; CM 24 ps | s.5 |
| Q–Q# skew (5 V) | ΔtPDLH 29 ps, ΔtPDHL 47 ps | s.5 |
| Toggle rate / min pulse width | 3.9 Gb/s / 260 ps (5 V); 4 Gb/s / 255 ps (12 V); 3.8 Gb/s / 265 ps (2.7 V) | s.5, s.3, s.6 |
| RMS jitter | 572 fs (5 V) | s.5 |
| Analog bant genişliği | belirtilmemiş (yalnız toggle rate) | – |

### 1.6 Histerezis (RHYS, RHREF)

- s.23: "The LMH7322 offers the possibility to introduce hysteresis by connecting a resistor between the RHYS pin and the RHREF pin. This hysteresis setting resistor may vary between zero ohm and infinite. ... When no resistor is present ... no hysteresis is configured."
- s.23: "Due to the internal structure a current must be drawn from the RHYS pin. ... **the RHREF and VEE are connected internally within the LMH7322. Therefore, the hysteresis resistor should only be connected between RHYS and RHREF or left open if no hysteresis is required.**"
- s.23: "Connecting the RHYS pin to another voltage as provided by the RHREF pin is not covered in the resistor selection plot and the designer of such a circuit must be aware of abnormal behavior."
- Formül: **belirtilmemiş**; yalnız grafik Fig.16 (s.10) = Fig.33 (s.23), VCM = 300 mV, 25 °C, VS = 2.7/5/12 V. Grafikten okunan (yaklaşık): 0 Ω ≈ 55–58 mV, ~2.5 kΩ ≈ 32 mV, ~4 kΩ ≈ 22 mV, ~8 kΩ ≈ 12 mV, ~16 kΩ ≈ 6 mV, 32 kΩ ≈ 1 mV.
- Tablo: Hyst = 25 / 50 / 75 mV (min/typ/max), RHYS = 0 Ω (s.3, 4, 6). DC tabloları RHYS = 1 kΩ koşulunda.
- Kullanılmıyorsa: **RHYS açık bırakılır** (s.23).
- Tasarım notu: örnekleme uygulamasında histerezis eşiği ±VHYS/2 kadar duruma bağlı kaydırır → doğruluk için açık (0 histerezis) mantıklı; şeffaf modda eşik yakınında osilasyon görülürse 16–32 kΩ (≈1–6 mV) küçük bir değer denenebilir (öneri, datasheet dışı).

### 1.7 Kullanılmayan kanal B

Datasheet'te kullanılmayan kanal için **açık bir öneri belirtilmemiş**. Datasheet gerçeklerine dayanan öneri:

| Pin | Öneri | Dayanak |
|---|---|---|
| VCCIB (14), VCCOB (18, 21), VEEB (15) | Normal raylara bağla (besle). Beslemesiz bırakma davranışı belirtilmemiş; VEEA–VEEB diyot+DAP ile zaten bağlı. | s.15, s.16 |
| INB+ (11), INB− (12) | VRI içinde sabit DC ve **tanımlı bir fark (≈ +50…100 mV)**; örn. INB− → 1 kΩ → GND, INB+ → 1 kΩ → GND ve 100 kΩ → +5 V (≈ +49 mV). |Vdiff| < 1 V tutulmalı (clamp). **INB−'yi VEE'ye bağlamak gibi büyük fark verilmemeli.** | s.4 VRI/VRID |
| LEB (17), LEB# (16) | Sabit şeffaf: LEB → 10 kΩ → VEE, LEB# → 10 kΩ → VCCO (TI yöntemi). (Not: bu VRI-LE dışına çıkar ve LE clamp'ı ~0.3 mA çeker; TI'ın kendi önerisi olduğu için kabul.) | s.15 |
| RHYSB (13), RHREFB (10) | Açık (histerezis yok) veya RHYSB–RHREFB kısa (≈50 mV histerezis → gürültüye karşı daha kararlı sabit çıkış). RHREFB'yi GND'ye bağlama. | s.23 |
| QB (20), QB# (19) | Açık bırakılabilir: dış direnç yoksa emitter follower akım çekmez (≈29 mA yük akımı ve ≈36 mW tasarruf). Açık bırakma için açık ifade belirtilmemiş. | s.12 |

### 1.8 Besleme akımları

| Parametre | Typ | Max (25 °C) | Max (sıcaklık uçları, bold) | Sayfa |
|---|---|---|---|---|
| IVCCI / kanal (5 V) | 6.3 mA | 10 mA | 12 mA | s.5 |
| IVCCO / kanal (5 V), "Load Current Excluded" | 15.8 mA | 20 mA | 25 mA | s.5 |
| IVCCI / IVCCO (12 V) | 6.5 / 16.3 mA | 10 / 20 | 12 / 25 | s.3 |
| IVCCI / IVCCO (2.7 V) | 6.2 / 15.5 mA | 10 / 20 | 12 / 25 | s.6 |
| IVEE | **belirtilmemiş** (Tablo 1'de yalnız tanım: "Current flowing to the negative supply pin", s.13). Metin: "The supply current is 23 mA at 5V (per comparator, load current excluded.)" (s.11). KCL ile IEE ≈ IVCCI + IVCCO ≈ 22 mA typ / ≤ 37 mA max (sıcaklık) kanal başına (hesap). | | | s.11, s.13 |

Güç tahmini (hesap, VCCI=+5, VCCO=+3.3, VEE=−5, typ): kanal başına 10 V×6.3 mA + 8.3 V×15.8 mA ≈ 194 mW + çıkış izleyicileri (18.4 mA×1.1 V + 10.4 mA×1.5 V ≈ 36 mW) ≈ 230 mW; iki kanal ≈ 0.46 W → ΔTj ≈ 0.46 × 38 ≈ 17.5 °C.

### 1.9 Layout / decoupling

- s.27 (PCB Layout Considerations): küçük SMD pasifler; "at least one ground plane, providing a low impedance path for all decoupling capacitors"; giriş ve çıkış izleri birbirini "görmemeli" (paralel yakın yürütme yok); bileşenler düz ve alçak; LMH7322EVAL referans kart.
- s.24–26: çıkış hatları 50 Ω (tek uçlu) / diferansiyel mikroşerit; "the termination resistor must be connected at the far end of the line. Open connections after the termination resistor ... must be as short as possible."; prob kapasitesi ~10 pF → 318 MHz kutup (s.24).
- s.16: EP + iki VEE pini PCB'de VEE'ye; EP altı termal via → VEE düzlemi.
- Decoupling kondansatör değerleri/yerleşimi: **belirtilmemiş**.

---

## 2. TI OPA141 (SOIC-8, D paketi)

### 2.1 Pin tablosu (s.6)

| Pin | İsim |
|---|---|
| 1 | NC ("no internal connection") |
| 2 | −In |
| 3 | +In |
| 4 | V− |
| 5 | NC |
| 6 | Out |
| 7 | V+ |
| 8 | NC |

### 2.2 Elektriksel karakteristikler (VS = +4.5…+36 V / ±2.25…±18 V, TA = 25 °C, RL = 2 kΩ midsupply; s.4–5)

| Parametre | Min | Typ | Max | Not | Sayfa |
|---|---|---|---|---|---|
| Besleme aralığı | ±2.25 V | | ±18 V | tek besleme 4.5–36 V | s.5, s.1 |
| Abs. max besleme | | | ±20 V | | s.2 |
| **VCM Common-Mode Range** | **(V−) − 0.1 V** | | **(V+) − 3.5 V** | ±5 V'ta: −5.1 … +1.5 V (hesap) | s.4 |
| Not | "For VS less than ±3.5V, the common-mode input range does not include midsupply." | | | | s.13 |
| **VO Output swing, RL = 10 kΩ** | (V−) + 0.2 V | | (V+) − 0.2 V | ±5 V'ta ±4.8 V | s.5 |
| **VO Output swing, RL = 2 kΩ** | (V−) + 0.35 V | | (V+) − 0.35 V | ±5 V'ta ±4.65 V | s.5 |
| ISC | | +36 mA (source) / −30 mA (sink) | | | s.5 |
| Çıkış akımı notu | "...a lower load resistance may be used, as long as the output current does not exceed 13mA; otherwise, the device short-circuit current protection circuit may activate." | | | | s.15 |
| GBW | | 10 MHz | | | s.4 |
| Slew rate | | 20 V/µs | | | s.4 |
| Settling 12-bit (0.024 %) | | 880 ns | | | s.4 |
| Overload recovery | | 600 ns | | | s.4 |
| AOL | 114 dB | 126 dB | | VO = (V−)+0.35…(V+)−0.35, 2 kΩ | s.4 |
| RO open-loop output impedance | | 10 Ω | | f = 1 MHz, IO = 0 (Fig.18: ~2 Ω @10–100 kHz, ~40–45 Ω >10 MHz) | s.5, s.10 |
| IB | | ±2 pA | ±20 pA | ±5 nA sıcaklıkta | s.4 |
| IOS | | ±2 pA | ±20 pA | ±1 nA sıcaklıkta | s.4 |
| VOS (VS = ±18 V) | | ±1 mV | ±3.5 mV | ±4.3 mV sıcaklıkta | s.4 |
| Drift | | ±2 µV/°C | ±10 µV/°C | | s.4 |
| PSRR | | ±0.14 µV/V | ±2 µV/V | ±4 µV/V sıcaklıkta | s.4 |
| CMRR | 120 dB | 126 dB | | | s.4 |
| Gürültü en | | 12 nV/√Hz @10 Hz; 6.5 nV/√Hz @100 Hz ve 1 kHz | | 0.1–10 Hz: 250 nVpp / 42 nVrms | s.4 |
| Gürültü in | | 0.8 fA/√Hz @1 kHz | | | s.4 |
| Giriş empedansı | | Diff 10^13 Ω ‖ 8 pF; CM 10^13 Ω ‖ 6 pF | | | s.4 |
| IQ (amplifikatör başına) | | 1.8 mA | 2.3 mA | 3.1 mA sıcaklıkta | s.5 |
| Faz dönmesi | "No Phase Reversal" | | | | s.15 |
| Giriş koruma | Girişler raylara diyot clamp'lı; >0.5 V aşımda akım ≤10 mA ile sınırlanmalı | | | | s.2 |
| Decoupling | "In most cases, 0.1µF capacitors are adequate." | | | | s.13 |

### 2.3 Kapasitif yük kararlılığı

- s.13 (CAPACITIVE LOAD AND STABILITY): "The combination of low closed-loop gain and high capacitive loads decreases the phase margin of the amplifier and can lead to gain peaking or oscillations. As a result, heavier capacitive loads must be isolated from the output. The simplest way to achieve this isolation is to add a small resistor (**ROUT equal to 50 Ω, for example**) in series with the output." AB-028 (SBOA015) referansı.
- Fig.19 (s.10, G = +1) ve Fig.20 (s.11, G = −1, RI = RF = 2 kΩ, **RF op-amp çıkış pininden – ROUT'tan önce – alınıyor**): ROUT = 0 Ω → aşma C_L ile hızla artar (≈35–42 % @ 500–800 pF, eğri orada kesiliyor); ROUT = 24 Ω → ≈23–27 % plato; **ROUT = 51 Ω → ≈15–21 % tepe, sonra C_L arttıkça düşüyor** (eksen 0–1000 pF).
- Faz payı vs C_L grafiği: **belirtilmemiş**. Riso için tablo/formül: **belirtilmemiş** (yalnız 0/24/51 Ω eğrileri).
- Gain/Phase (Fig.15, s.10, ±18 V): faz eğrisi ≈85° @1 MHz, ≈72° @10 MHz.

---

## 3. Microchip MCP1501 (MCP1501-20E/SN, SOIC-8)

### 3.1 Pin tablosu (Table 1-1, s.3; Package Types s.1)

| SOIC pin | Sembol | Fonksiyon |
|---|---|---|
| 1 | VDD (VIN) | Power Supply Input |
| 2, 4, 5, 6 | GND | System Ground |
| 3 | SHDN# | Shutdown Pin Active Low |
| 7 | OUT | VREF Output |
| 8 | FEEDBACK | VREF Feedback |
| – | EP | yalnız WDFN'de (pin 9) |

Parça kodu: MCP1501-20E/SN = 2.048 V, E sıcaklık (−40…+125 °C), SN = 8-lead SOIC (s.23 işaretleme tablosu "MCP1501-20E/SN … 150120").

### 3.2 FEEDBACK ve OUT (s.3, s.9)

- 1.1 OUT: "On the WDFN and SOIC package, **this should be connected to the FEEDBACK pin at the device**. The output driver and the Feedback are tristated when in shutdown."
- 1.2 FEEDBACK: "This is the buffer amplifier feedback pin. On the WDFN and SOIC package, this should be connected to the OUT pin at the device. This connection is internal on the SOT-23 package. Note that if there is routing impedance or IR-drop between the OUT and FEEDBACK pins, **it is the FEEDBACK pin which accurately holds the output voltage**."
- 2.1.10 (s.9): "These pins can be routed separately and connected near the point of load to reduce or eliminate routing-related voltage drop in a system." (Kelvin bağlantı.)
- → FEEDBACK açık bırakılırsa davranış belirtilmemiş; **bağlantı zorunlu kabul edilmeli** (ya pinde OUT'a kısa, ya yük noktasında).

### 3.3 SHDN# (s.3, s.6, s.19)

- Aktif düşük: "This pin is active low. When this pin is low there will be no output." (s.3)
- "Before using the Shutdown pin, the device should first be powered up." (s.3, s.6 Note 3)
- Eşikler (VIN = 5.5 V): VIL = 1.35 V, VIH = 3.80 V (Typ sütununda) (s.6).
- **VDD'ye bağlanabilir mi?** Evet – Figure 5-1 Basic Circuit Configuration'da (s.19) pin 3 SHDN# doğrudan VDD hattına bağlı çizilmiş (Fig.5-3, 5-4'te de aynı, s.20).
- Shutdown akımı: 205 nA typ, 25 °C (s.6).

### 3.4 Kondansatörler

| Konu | Datasheet | Sayfa |
|---|---|---|
| Çıkış kondansatörü gerekliliği | "**An output capacitor is not required for stability** of the voltage reference, but may be optionally added to provide noise filtering or act as a charge-reservoir for switching loads" | s.19 |
| Fig.5-1 çıkış C | **0–1 nF** (OUT/FEEDBACK düğümünde) | s.19 |
| 5.1.2 Load Capacitor | "**The maximum capacitive load without series resistance is 10nF.** However, larger capacitors may be implemented if a resistor is used in series with a larger load capacitor. Refer to Figure 3-29, Figure 3-30 and Figure 3-31" | s.19 |
| Fig.3-27 (MCP1501-20) | C_L = 100 pF, 1 nF, 4.7 nF, 10 nF transient yanıtları | s.15 |
| Fig.3-30 (MCP1501-20) | C_L = 4.7 nF ile RS = 0/100/330 Ω | s.15 |
| Fig.5-4 örnek | OUT → **50 Ω + 2.2 µF** (seri RC GND'ye) + VREF düğümünde 1 nF | s.20 |
| Fig.5-3 örnek | OUT'ta 1 nF | s.20 |
| Kondansatör tipi | belirtilmemiş (çıkış için); giriş için "ceramic" | s.19 |
| 330 pF | **Uygun** (0–1 nF ve ≤10 nF aralığında) | s.19 |
| 1 µF / 2.2 µF / 10 µF doğrudan | **Uygun değil** (>10 nF seri dirençsiz yasak); seri dirençle (örn. 50 Ω + 2.2 µF, Fig.5-4) kullanılabilir. µF bölgesi için seri R değeri tablosu belirtilmemiş. | s.19, s.20 |
| VDD (giriş) C | Fig.5-1: **0.1–2.2 µF**; "optional 2.2 µF ceramic capacitor. This capacitor would be required if the input voltage has excessive noise." 1.5: "recommended to connect a 0.1uF capacitor very close to the VDD pin." | s.19, s.3 |

### 3.5 Diğer parametreler (Table 2-1, s.5–6)

| Parametre | Min | Typ | Max | Koşul | Sayfa |
|---|---|---|---|---|---|
| VDD (MCP1501-20) | 2.25 V | | 5.5 V | | s.5 |
| Abs. max VDD | | | 5.5 V | | s.5 |
| VOUT (MCP1501-20) | 2.0460 V | 2.0480 V | 2.0500 V | 25 °C (±0.1 %) | s.6 |
| Tempco | | 10 ppm/°C | 50 ppm/°C | −40…+125 °C | s.6 |
| Line reg. | | 5 ppm/V | 50 ppm/V | | s.6 |
| Load reg. sink / source | | 10 / 15 ppm/mA | 40 / 70 ppm/mA | −5 mA < ILOAD / ILOAD < +5 mA | s.6 |
| Dropout | | | 200 mV | −5…+5 mA | s.6 |
| PSRR | | 94 dB | | VIN = 5.5 V, 60 Hz 100 mVpp | s.6 |
| Max load current | | ±20 mA | | 25 °C | s.6 |
| Abs. max çıkış akımı | | | 30 mA sink / 30 mA source | | s.5 |
| IDD | | 140 µA | 550 µA (350 µA @25 °C) | no load | s.6 |
| Gürültü MCP1501-10 | | 18 µVpp / 30 µVrms | | 0.1–10 Hz / 0.1 Hz–10 kHz | s.6 |
| Gürültü MCP1501-40 | | 57 µVpp / 97 µVrms | | | s.6 |
| Gürültü MCP1501-20 | **belirtilmemiş** (tabloda yok; Fig.3-8 gürültü yoğunluğu grafiği var) | | | | s.6, s.12 |
| Output voltage hysteresis | | 300 µV | | | s.6 |

---

## 4. Microchip MCP4921 (MCP4921-E/SN, SOIC-8)

### 4.1 Pin tablosu (Table 3-1, s.17)

| Pin | Sembol | Açıklama |
|---|---|---|
| 1 | VDD | Supply Voltage Input (2.7V to 5.5V) |
| 2 | CS# | Chip Select Input |
| 3 | SCK | Serial Clock Input |
| 4 | SDI | Serial Data Input |
| 5 | LDAC# | DAC Output Synchronization Input |
| 6 | VREF | Voltage Reference Input |
| 7 | VSS | Ground reference |
| 8 | VOUT | DAC Analog Output |

### 4.2 Elektriksel (VDD = 5 V, VREF = 2.048 V, G = 2x, RL = 5 kΩ→GND, CL = 100 pF; s.3–4)

| Parametre | Min | Typ | Max | Koşul | Sayfa |
|---|---|---|---|---|---|
| VDD | 2.7 V | | 5.5 V | | s.3 |
| IDD | | 175 µA | 350 µA | VDD = 5 V, unbuffered, code 0 | s.3 |
| IDD | | 125 µA | 250 µA | VDD = 3 V | s.3 |
| ISHDN_SW | | 3.3 µA | 6 µA | | s.3 |
| VPOR | | 2.0 V | | | s.3 |
| INL (MCP4921) | −12 LSb | ±2 LSb | +12 LSb | | s.3 |
| DNL (MCP4921) | −0.75 LSb | ±0.2 LSb | +0.75 LSb | monoton (tasarımla) | s.3 |
| Offset error | | ±0.02 %FSR | 1 %FSR | code 0x000 | s.4 |
| Gain error | | −0.10 %FSR | 1 %FSR | code 0xFFF | s.4 |
| **VREF range – Buffered** | 0.040 V | | VDD − 0.040 V | | s.4 |
| **VREF range – Unbuffered** | 0 V | | VDD | | s.4 |
| **RVREF (unbuffered)** | | 165 kΩ | | | s.4 |
| CVREF (unbuffered) | | 7 pF | | | s.4 |
| **Output swing** | | 0.01 V … VDD − 0.04 V | | "Accuracy is better than 1 LSb for VOUT = 10 mV to (VDD – 40 mV)" | s.4 |
| Phase margin | | 66° | | | s.4 |
| Slew rate | | 0.55 V/µs | | | s.4 |
| ISC | | 15 mA | 24 mA | (125 °C typ 17 mA, s.6) | s.4 |
| **Settling time** | | 4.5 µs | | ½ LSB, ¼→¾ FS | s.4 |
| Major code glitch | | 45 nV·s | | | s.4 |

- Çıkış aralığı: G = 1x: VOUT = VREF·D/4096 (0 … 2.0475 V @ 2.048 V); G = 2x: VOUT = 2·VREF·D/4096, VDD'yi aşamaz (s.17 §3.6, s.24).
- Kapasitif yük: "the amplifier will also drive high capacitive loads without oscillation" (s.20); **sayısal max C_L belirtilmemiş** (test koşulu 100 pF).
- Sink yükünde (çıkışın akım çektiği durumda) swing: **belirtilmemiş**.

### 4.3 SPI ve komut kelimesi

| Konu | Datasheet | Sayfa |
|---|---|---|
| SPI modu | "supports Mode 0,0 and Mode 1,1"; veri SCK yükselen kenarında alınır; CS# yazma boyunca düşük | s.23 |
| Max SCK | 20 MHz (TA = 25 °C, Note 1: tasarımla garanti) | s.7 |
| Zamanlama | tHI/tLO ≥ 15 ns, tCSSR ≥ 40 ns, tSU ≥ 15 ns, tHD ≥ 10 ns, tCHS ≥ 15 ns, tCSH ≥ 15 ns, **tLD (LDAC pulse) ≥ 100 ns**, tLS ≥ 40 ns, tIDLE ≥ 40 ns | s.7 |
| Lojik seviyeler | VIH ≥ 0.7 VDD, VIL ≤ 0.2 VDD (Schmitt) | s.7 |
| Kelime | 16 bit; 16. clock'tan sonrakiler yok sayılır; 16 clock tamamlanmadan CS# yükselirse yazma iptal | s.23 |
| bit 15 | **0 = Write to DAC register; 1 = Ignore this command** (MCP4921'de A/B yok) | s.24 |
| bit 14 BUF | 1 = Buffered, 0 = Unbuffered (varsayılan unbuffered) | s.24, s.20 |
| bit 13 GA# | **1 = 1x** (VOUT = VREF·D/4096), **0 = 2x** (varsayılan 2x) | s.24, s.20 |
| bit 12 SHDN# | 1 = aktif, 0 = shutdown (VOUT ≈ 500 kΩ) | s.24 |
| bit 11–0 | D11…D0 | s.24 |
| LDAC# | Düşük → giriş register'ı çıkış register'ına aktarılır. "This pin can be tied to low (VSS) if the VOUT update is desired at the rising edge of the CS pin." | s.17, s.23, s.27 |
| POR | Çıkış yüksek empedans (SHDN=0, ~500 kΩ) "until a valid write command is received, and the LDAC pin meets the input low threshold." | s.20 |
| Bypass | "0.1 µF (ceramic) to ground. An additional 10 µF capacitor (tantalum) in parallel is also recommended"; "as close to the device power pin (VDD) as possible (within 4 mm)"; VDD/VSS analog düzlemde | s.17, s.27 |

Tasarım için komut: `0x3000 | D` (BUF=0, GA#=1→1x, SHDN#=1) veya `0x7000 | D` (BUF=1).

---

## 5. Sorular ve hesaplar

### (a) Eşik zinciri: MCP4921 → OPA141 (inverting) → 100 Ω / 10 nF → LMH7322 INA−

Devre: OPA141 +In = 2.048 V × 10k/(20k+10k) = **0.6827 V**; VTH = (1 + 20k/10k)·0.6827 − (20k/10k)·VDAC = **2.048 − 2·VDAC** (hesap). VDAC 0…2.0475 V (G=1x) → VTH +2.048 … −2.047 V. DAC LSB = 0.5 mV → VTH LSB = 1.0 mV.

**a1) LMH7322 ortak mod (VCCI = +5 V, VEE = −5 V):**
- VRI = −5.2 V … +3.5 V (tablo, s.4) / −5.2 V … **+3.0 V** (pin tablosu, s.14–15).
- INA+ (±2.048 V) ve INA− (±2.048 V) → **her ikisi de aralık içinde** ✓ (muhafazakâr üst marj 0.95 V, alt marj 3.15 V). Abs. max −5.2…+5.2 V da sağlanıyor.

**a2) LMH7322 diferansiyel giriş – ASIL SORUN:**
- En kötü durum |INA+ − INA−| = 2.048 − (−2.048) = **4.096 V** ≫ VRID = ±1 V (s.4). Abs. max ±13 V aşılmıyor (hasar yok), fakat clamp iletimde.
- Clamp akımı tahmini: I ≈ (|Vd| − Vclamp)/(500 Ω + R_S+ + R_S−); Vclamp ≈ 1.4–1.6 V (Fig.13'teki diz, Fig.17'de 2 diyot); R_S+ ≈ 25 Ω (50 Ω kaynak + 50 Ω sonlandırma varsayımı; gerçek değer RF ağına bağlı), R_S− = 100 Ω (DC) / ≈0 Ω (HF'de 10 nF kısa devre).

| |Vd| | DC clamp akımı (R toplam ≈ 625 Ω) | 100 Ω üzerinde DC kayma | HF tepe akım (R ≈ 525 Ω) |
|---|---|---|---|
| ≤ 1.0 V | ≈ 5 µA (normal giriş akımı, Fig.13) | ≤ 0.5 mV | – |
| 1.5 V | 0 … ~0.16 mA (diz bölgesi, belirsiz) | 0 … ~16 mV | – |
| 2.0 V | 0.64 … 0.96 mA | 64 … 96 mV | 0.8 … 1.1 mA |
| 3.0 V | 2.2 … 2.6 mA | 224 … 256 mV | 2.7 … 3.0 mA |
| 4.096 V | 4.0 … 4.3 mA | **400 … 430 mV** | 4.8 … 5.1 mA |

(hesap/tahmin; datasheet mA bölgesi için eğri vermiyor)

- Normal (clamp'sız) DC hata: IB 2.6 µA typ / 5 µA max (s.4) × 100 Ω = **0.26 / 0.5 mV** (≈0.25–0.5 VTH-LSB). Akım pinden dışarı aktığından INA− pindeki gerilim op-amp çıkışından bu kadar yüksektir; ayrıca Fig.13'e göre bu akım comparator durumuna göre 0 ↔ ~5 µA arasında değişir (≈0.5 mV duruma bağlı kayma).
- **Clamp durumunda:** geri besleme op-amp pininden alındığı için 100 Ω üzerindeki I·R düşümü **düzeltilmez**; 10 nF ortalamayı alır (τ = 100 Ω × 10 nF = 1 µs, fc = 159 kHz). Ortalama clamp akımı × 100 Ω kadar eşik kayması oluşur; RF sinyalin eşikten uzak olduğu süre ve yönüne bağlıdır → **sinyal-geçmişine bağlı, doğrusal olmayan eşik hatası** (yüzlerce mV'a kadar). Aynı akım RF düğümünü de yükler (≈5 mA × ~25 Ω ≈ 0.1 V bozulma) ve 10 nF'a darbe enjekte eder (ör. 5 mA × 10 ns / 10 nF = 5 mV/10 ns).
- Öneri (datasheet dışı): (i) |INA+ − INA−| ≤ ~1 V olacak şekilde RF/eşik aralığını küçültmek (ör. ±0.5 V RF ve buna uygun eşik ölçeği), (ii) geri beslemeyi (DC için) LMH7322 pinindeki düğümden almak + op-amp pininden küçük AC geri besleme kondansatörü (çift geri besleme), (iii) daha büyük VRID'li bir comparator değerlendirmek. Hangisi seçilirse seçilsin, bu madde tasarım kararı gerektiriyor.

**a3) OPA141 +In = 0.683 V, ±5 V:** VCM = (V−)−0.1 … (V+)−3.5 = **−5.1 V … +1.5 V** (s.4) → 0.683 V **içeride** ✓ (üst marj 0.817 V). −In de sanal olarak 0.683 V'ta ✓.

**a4) OPA141 ±2.048 V salınım (±5 V):** RL = 10 kΩ'da ±4.8 V, 2 kΩ'da ±4.65 V (s.5) → ±2.048 V **rahatça** ✓ (≥2.6 V marj). DC yük: Rf (20 kΩ → 0.683 V) + clamp akımı (≤ ~5 mA) → ≤13 mA kılavuzunun altında (s.15). Büyük eşik adımlarında 10 nF'ı 100 Ω üzerinden şarj akımı ≈ ΔV/100 Ω (4 V adımda ≈40 mA istek) → akım sınırına (+36/−30 mA, s.5) girer; hasar yok, yalnız oturma yavaşlar. RC oturma: 4.096 V tam adımın ½ VTH-LSB'ye (0.5 mV) oturması ≈ ln(4.096/0.0005) × τ = ln(8192) × 1 µs ≈ 9 µs (+ DAC 4.5 µs); küçük (birkaç LSB) adımlarda çok daha kısa.
DAC yükü: VDAC = 0'da DAC 68 µA **çeker** (sink), VDAC = 2.048'de 137 µA **verir** (hesap). Sink durumunda MCP4921 swing'i belirtilmemiş.

**a5) OPA141 kararlılığı (100 Ω + 10 nF, geri besleme op-amp pininde):**
- Datasheet yaklaşımı (seri ROUT ile izolasyon, s.13) tam olarak uygulanmış: Fig.20'deki devre (RF op-amp pininden, ROUT sonra C_L) ile aynı topoloji. ROUT = 51 Ω'da aşma C_L arttıkça platoya/azalmaya gidiyor; burada ROUT = 100 Ω (2×) ve gürültü kazancı 3 (G = −1 eğrisinin gürültü kazancı 2'den daha kararlı). 10 nF grafiğin (≤1 nF) dışında → **ekstrapolasyon**.
- Analiz (hesap): yükün getirdiği kutup-sıfır çifti: sıfır 1/(2π·100 Ω·10 nF) = 159 kHz, kutup 1/(2π·(100 + RO)·10 nF) ≈ 133–156 kHz (RO ≈ 2–20 Ω, Fig.18) → en fazla ≈5° ek faz gecikmesi (~145 kHz'te), kesişimde (~2–3 MHz) ≈0°; kesişimde yük ≈100 Ω rezistif (|Zc| ≈ 5–8 Ω). **Kapasitif yükten kaynaklı kararsızlık beklenmez** ✓.
- **Ayrı bir faz payı uyarısı (hesap):** −In düğümünde Rin‖Rf = 6.67 kΩ ile giriş kapasitesi (8 pF diff + 6 pF CM, s.4, + PCB) → geri besleme kutbu ≈ 1.4–2.4 MHz; döngü kesişimi ≈ 1.95–2.4 MHz → ek gecikme ≈ 45–54° → **faz payı ≈ 30–40°** (osilasyon değil ama zil/aşma). Çözüm: **Rf (20 kΩ) paraleline Cf ≈ Cin·Rin/Rf ≈ 5–7 pF (4.7–10 pF)**. Oluşabilecek ~2 MHz zil 100 Ω/10 nF filtresiyle comparator pininde ≥ 20 dB bastırılır.

### (b) LMH7322 QA/QA# → Thevenin 130 Ω/82 Ω → MC100EPT21

| Büyüklük | Değer | Kaynak |
|---|---|---|
| VOH | VCCO − 1.1 V = **2.2 V** (typ; min/max yok) | LMH7322 s.4–5 (tablo), s.12 |
| VOL | VCCO − 1.5 V = **1.8 V** (typ) | aynı |
| Tek uçlu salınım | ≈ 400 mV (metin) / VOD = 355 mV typ (5 V tablosu) | s.12 / s.5 |
| Diferansiyel p-p | ≈ 2 × 355…400 mV ≈ 0.71…0.8 V (hesap) | – |
| Ortak mod | (2.2 + 1.8)/2 = **2.0 V** (hesap) | – |
| Datasheet test yükü | 50 Ω → VCCO − 2 V = 1.30 V | s.3–7 |
| Thevenin eşdeğer | VT = 3.3 × 82/212 = **1.276 V**, RT = 130‖82 = **50.28 Ω** (hesap) → spesifikasyona çok yakın (VT 24 mV düşük) ✓ | – |
| Çıkış akımları | IOH ≈ (2.2 − 1.276)/50.28 = **18.4 mA**, IOL ≈ (1.8 − 1.276)/50.28 = **10.4 mA** (< 25 mA abs. max ✓) | s.2 |
| 3.3 V ray yükü (bir kanal çıkış çifti) | 130 Ω'lar ≈ 8.5 + 11.5 = 20 mA + LMH7322 çıkış akımı 28.8 mA + IVCCO 15.8 mA ≈ **65 mA typ** (hesap) | – |
| MC100EPT21 VIHCMR (VCC = 3.3 V) | 1.2 V … 3.3 V ("referenced to the most positive side of the differential input signal") → 2.2 V ✓ | EPT21 s.3 |
| MC100EPT21 VPP | 150 mV min / 800 typ / 1200 max → ≈400 mV ✓ (min'in ≈2.4–2.7 katı; LMH7322 için garanti min VOD yok, marj typ'e dayalı) | EPT21 s.4 |

### (c) LMH7322 LE/LE# ← SY100EP195V (LVPECL, 3.3 V)

| Kontrol | Değer | Sonuç |
|---|---|---|
| SY100EP195V VOH / VOL (VCC = 3.3 V, 50 Ω → VCC−2 V) | 2.155 / **2.280** / 2.405 V ; 1.355 / **1.480** / 1.605 V (EP195 s.4) | – |
| LMH7322 VRI-LE (VEE = −5, VCCO = 3.3) | −3.6 V … **+2.5 V** (s.4) | ✓ Tümü içeride; en kötü üst marj 2.5 − 2.405 = **95 mV** |
| Abs. max LE | −5.2 … +3.5 V (s.2) | ✓ |
| PECL izni | VCCO − VEE = 8.3 V ≥ 3.3 V (s.15) | ✓ TI açıkça izin veriyor |
| Min. diferansiyel 100 mV | en kötü 2.155 − 1.605 = 0.55 V; typ 0.8 V (s.15) | ✓ |
| VRID-LE ±0.4 V typ | ±0.8 V typ sürüş > ±0.4 V → **LE clamp'ı iletimde**, ek akım (miktar belirtilmemiş, s.5/s.13) | ⚠ kabul edilebilir (TI izin veriyor) ama SY100EP195V çıkışına ek yük |
| IB-LE | 3 µA typ / 10 µA max → LE pinleri hattı sonlandırmaz; 130/82 Thevenin (veya 50 Ω → VCC−2 V) sonlandırma şart | s.4 |
| Polarite | Q → LE, Q# → LE# ise: Q yüksek = HOLD, Q düşük = şeffaf; örnekleme anı = LE yükselen kenarı (tsLE 95 ps, thLE 29 ps typ, 5 V tablosu) | s.14–15, s.5 |

Sonuç: **LMH7322 LE giriş gereksinimleri içinde** (VRID-LE notu ve 95 mV üst marj dikkate alınarak).
Not: VRI-LE değerleri VEE = 0 V tablolarında formül olarak verilmiştir; VEE = −5 V'a uygulanması formül ekstrapolasyonudur.

### (d) MCP1501: yalnız 330 pF çıkış C, VDD'de 2.2 µF + 100 nF

- Çıkış 330 pF: Fig.5-1'deki 0–1 nF aralığında ve 5.1.2'deki "max 10 nF seri dirençsiz" sınırının altında; "output capacitor is not required for stability" (s.19). Fig.3-27 (s.15) MCP1501-20'nin 100 pF–10 nF ile kararlı geçici yanıtını gösteriyor → **UYGUN** ✓.
- VDD: 2.2 µF + 100 nF = Fig.5-1'deki 0.1–2.2 µF önerisi + 1.5'teki "0.1 µF very close to the VDD pin" önerisi → **UYGUN** ✓ (VDD kondansatörü için üst sınır/kararlılık kısıtı belirtilmemiş).
- Şartlar: FEEDBACK (8) OUT'a (7) bağlı olmalı; SHDN# (3) VDD'ye bağlanabilir (Fig.5-1); tüm GND pinleri (2, 4, 5, 6) GND'ye; VDD ≥ 2.25 V.
- Yük: OPA141 bölücü 2.048 V/30 kΩ = 68 µA + MCP4921 VREF (unbuffered 165 kΩ) ≈ 12 µA → ≈ 81 µA ≪ ±20 mA ✓ (hesap).
- Opsiyonel: DAC VREF'e SPI güncelleme/kod geçişi kaynaklı tepkiyi azaltmak için datasheet'in izin verdiği seri-R + büyük C (örn. 50 Ω + 2.2 µF, Fig.5-4) eklenebilir; doğrudan µF kondansatör **bağlanmamalı**.

---

## 6. PDF üzerindeki kullanıcı notlarıyla ilgili düzeltmeler

| Yer | Not | Düzeltme |
|---|---|---|
| LMH7322 s.4, VRI-LE altı | "VCCO−0.8 = +3.3v" | VCCO = 3.3 V için **VCCO − 0.8 = +2.5 V** (sağdaki not "+2.5 V üst sınır" doğru). |
| LMH7322 s.1 | "VRI −5.2 V ile +3.5 V" | Tablo VCCI−1.5 V (+3.5 V) diyor, pin tablosu (s.14–15) VCCI−2 V (+3.0 V) diyor → muhafazakâr **+3.0 V**. Ayrıca asıl kısıt ortak mod değil, **VRID = ±1 V diferansiyel** (R1). |
| LMH7322 s.4 sol not | "simetrik maks ±3.5 V genlikte sinyal bağlanabilir" | Ortak mod açısından en fazla −5.2…+3.0 V; ancak eşik ile sinyal farkı ±1 V'u aşınca clamp akımı akar (R1). |
| LMH7322 s.1 | "RSPECL çıkışının 400 mV diferansiyel salınımı" | 400 mV (≈355 mV typ VOD) **tek uçlu** salınımdır; diferansiyel p-p ≈ 0.71–0.8 V. MC100EPT21 için sonuç (uygun) değişmez. |
| LMH7322 s.15 | "PECL türü sinyallerle sürülebilir (8.3 V > 3.3 V)" | Doğru; ek olarak VRID-LE ±0.4 V nedeniyle LE clamp'ı akım çeker (R7). |
