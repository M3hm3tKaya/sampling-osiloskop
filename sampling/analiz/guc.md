# Güç Katı — Datasheet Verileri ve Güç Ağacı Hesapları

**Tarih:** 2026-12-04
**Kaynak klasör:** `sampling_datasheets/`, BOM özeti için `excel_ozet.txt`
**Yöntem:** Her PDF'ten metin PyMuPDF ile çıkarıldı. Pinout, grafik ve tablolar sayfa görüntüsü üzerinden ayrıca okunup doğrulandı.

**Gösterim kuralları**
- **(s.N)**, PDF dosyasının N'inci sayfasıdır. Basılı sayfa numarası farklıysa ayrıca belirtilir.
- **[hesap]**: datasheet değerlerinden türetilmiş sonuç.
- **[varsayım]**: datasheet'te bulunmayan, mühendislik varsayımı olarak alınmış değer.
- **[grafik]**: eğriden göz kararı okunmuş değer (±%5–10 okuma hatası olabilir).
- **belirtilmemiş**: ilgili belgede bilgi yok.

---

## 0. Yönetici özeti — kritik bulgular

| # | Önem | Bulgu |
|---|---|---|
| 1 | **KRİTİK** | **LM1085 aşırı ısınıyor.** PD = (12 − 5.73) × 0.498 A ≈ **3.13 W**. TO-263 için RθJA = 40.6 °C/W (s.4) ile TJ ≈ **152 °C (TA = 25 °C)** ve **167 °C (TA = 40 °C)** çıkıyor. Kontrol bölümünün TJmax değeri 125 °C (s.21), mutlak maksimum 150 °C (s.4). TA = 40 °C için θJA ≤ 27 °C/W gerekir; bu da Fig.29'a göre (s.21) ≈ 3000 mm² PCB bakırı demek. [hesap] |
| 2 | **KRİTİK** | **AZ1117 (RF/analog/clock, 0.40 A) aşırı ısınıyor.** PD ≈ 1.0 W. 100 mm² 2 oz bakır için θJA = 100 °C/W (s.4) ile TJ ≈ **125 °C (TA = 25 °C)** ve **140 °C (TA = 40 °C)**; operasyon sınırı 125 °C (s.4). [hesap] |
| 3 | YÜKSEK | **LM2596 inverting topolojide IC'nin GND'si −8.12 V'tadır.** Tab = pin 3 (s.1), yani soğutma bakırı **−VOUT** netine bağlanmalı. ON/OFF eşiği de pin 3'e göre (s.19), bu yüzden ON/OFF pin 3'e (−VOUT) bağlanmalı. Sistem GND'sine bağlanırsa çıkış ≈ −1.6 V'u geçince regülatör kapanır. |
| 4 | YÜKSEK | **LM2596 Cin, VIN ile −VOUT arasındadır** (Fig.22/23, s.17-18) ve normalde **20.1 V** görür. SMBJ15A tam IPP'de klampladığında bu **32.5 V**'a çıkar. **25 V'luk kapasitör (MRW 220 µF/25 V) bu konumda kullanılamaz.** En az 35 V gerekir; datasheet örneğinde 100 µF/50 V kullanılıyor. [hesap] |
| 5 | ORTA | **MC79M05 DPAK pinout'u 78xx'ten farklıdır:** pin 1 = **Ground**, pin 2 = **Input**, pin 3 = Output (s.1). Tab'ın neye bağlı olduğu belgede yazmıyor (pin 2 orta bacak olduğu için pratikte −VIN). 78xx footprint'i kullanılırsa pinler yer değiştirir. Tab bakırı GND'ye bağlanmamalı. |
| 6 | ORTA | **MC79M05CDTRKG "C" grade**, TJ aralığı **0 … +125 °C** (s.2 not 2, s.6). 0 °C altında çalışma garanti değil. |
| 7 | ORTA | **±5 V başlatma sırası:** +5 V (L78M05) 12 V'tan anında gelir, −5 V ise LM2596 + MC79M05 üzerinden gecikmeli gelir. ±5 V arasına bağlı op-amp'lar −5 V rayını pozitife çekebilir. Datasheet D1 Schottky diyotunu (anot OUT, katot GND) "startup" sırasında polarite terslenmesine karşı önerir (s.5). |
| 8 | ORTA | **Yeşil LED HL-PST-1608U51GC:** VF = 2.6 … **3.3 V** @ 10 mA (s.3). 3.3 V rayından sürülürse hiç yanmayabilir veya çok sönük yanar. |
| 9 | ORTA | **SMA (KH-SMA-KE8-G):** kart yuvası 1.7 mm. Genel tolerans ±0.2 mm olduğu için (s.2) yuva en kötü durumda 1.5 mm olabilir ve 1.6 mm kartta sıkışma riski vardır. Pad ölçüleri datasheet'te yok. |
| 10 | BİLGİ | LM2596 −8.12 V gerçek yükte (≈53 mA) **DCM**'de çalışır; 100 mA'de CCM/DCM sınırındadır (Icrit ≈ 91–96 mA). Ipk ≈ 0.25–0.42 A. **SRI1207-101M fazlasıyla uygun.** [hesap] |
| 11 | BİLGİ | LC post-filtre (22 µH + 100 µF): f0 = **3.39 kHz**, Z0 = 0.469 Ω. Elektrolitik ESR'si yüzünden Q ≈ 0.24 (aşırı sönümlü). Zayıflatma **−21 dB @150 kHz, −27.5 dB @300 kHz** (ESR ile sınırlı en kötü durum). İdeal LC'de −66 / −78 dB olurdu. [hesap] |
| 12 | BİLGİ | BOM ile datasheet arasında uyumsuzluklar var (§16): SS14 klasördeki PDF'te yok, SMBJ15A-HT Hottech iken PDF YAGEO, B5819W iken PDF 1N5819W. |

---

## 1. TI LM1085ISX-ADJ/NOPB (DDPAK/TO-263-3, paket kodu KTT)

Datasheet: SNVS038H, Rev. Ocak 2015. PDF sayfa numarası basılı sayfa numarasıyla aynı.
Not: PDF'in s.11'inde Türkçe bir el notu var ("R1 = 121 Ω …"). Bu TI metni değil, kullanıcı notu.

| Parametre | Değer | Koşul / not | Sayfa |
|---|---|---|---|
| Pinout (TO-263, üstten) | **1 = ADJ/GND, 2 = OUTPUT, 3 = INPUT, TAB = VOUT** | Şekilde "TAB IS VOUT" yazıyor | s.3 |
| Sipariş kodu | LM1085ISX-ADJ/NOPB, ACTIVE, KTT, 500/reel | — | s.23 |
| VREF | 1.238 / **1.250** / 1.262 V | TJ = 25 °C, IOUT = 10 mA, VIN−VOUT = 3 V, 10 mA ≤ IOUT ≤ IFULL, 1.5 V ≤ ΔV ≤ 15 V | s.5 |
| VREF (tüm sıcaklık) | 1.225 / 1.250 / 1.270 V | −40 … 125 °C | s.5 |
| IADJ | **55 µA typ**, **120 µA max** | max değer −40 … 125 °C için | s.6 |
| ΔIADJ | 0.2 typ / 5 max µA | 10 mA ≤ IOUT ≤ IFULL, 1.5 ≤ ΔV ≤ 25 V | s.6 |
| Minimum yük akımı | **5.0 typ / 10.0 max mA** | VIN−VOUT = 25 V, −40 … 125 °C; "regülasyonu sürdürmek için gereken min. çıkış akımı" | s.6 |
| Dropout | 1.3 typ / **1.5 max V** | IOUT = 3 A, ΔVREF = %1, tüm sıcaklık | s.5 |
| Dropout ile akım ilişkisi | @0.5 A: ≈1.12 V (−40 °C), ≈0.97 V (25 °C), ≈0.78 V (125 °C). @3 A: ≈1.35 / 1.27 / 1.13 V | Fig.1 | s.7 [grafik] |
| Maks. VIN − VOUT farkı | **29 V** (ADJ) | Mutlak maksimum | s.4 |
| Mutlak maks. VIN | **belirtilmemiş** (yalnızca ΔV sınırı var) | — | s.4 |
| TJ | Mutlak maks. 150 °C; önerilen −40 … 125 °C | Kontrol bölümü 125 °C, çıkış bölümü 150 °C | s.4, s.21 |
| Akım sınırı | 3.2 min / 5.5 typ A @ ΔV = 5 V; 0.2 / 0.5 A @ ΔV = 25 V | — | s.6 |
| Line regülasyonu (ADJ) | %0.015 typ / %0.2 max (tüm sıcaklıkta %0.035 / %0.2) | IOUT = 10 mA, 1.5 ≤ ΔV ≤ 15 V | s.5 |
| Load regülasyonu (ADJ) | %0.1 typ / %0.3 max (tüm sıcaklıkta %0.2 / %0.4) | ΔV = 3 V, 10 mA ≤ IOUT ≤ IFULL | s.5 |
| Ripple rejection | 60 min / 75 typ dB | 120 Hz, COUT = 25 µF tantal, CADJ = 25 µF, IOUT = 3 A, ΔV = 3 V | s.6 |
| CADJ kuralı | 1/(2π·fripple·CADJ) ≤ R1 | Bu tasarımda R1 = 120 Ω → 120 Hz için CADJ ≥ 11 µF, 150 kHz için ≥ 8.8 nF [hesap] | s.10 |
| Çıkış kapasitörü | **10 µF tantal veya 50 µF alüminyum**. CADJ kullanılırsa **22 µF tantal veya 150 µF alüminyum** | Kararlılık için seri ESR gerekir; ESR sıfırı ≈ 500 kHz | s.11 |
| Giriş kapasitörü | "10 µF makul" / "≥10 µF" | — | s.11, s.20 |
| Koruma diyotu | Normalde gerekmez. ADJ pini çıkışa göre ±25 V transient'e dayanır. Dahili OUT→IN diyotu 10–20 A µs darbelere dayanır. **COUT ≥ 1000 µF ve girişin ani kısa devresi** durumunda harici diyot önerilir: **1N4002, anot = VOUT, katot = VIN** (Fig.14) | — | s.12 |
| θ (KTT/TO-263) | **RθJA 40.6**, RθJC(top) 43.0, **RθJC(bot) 0.7**, RθJB 23.1, ψJT 9.9, ψJB 22.1 °C/W | SPRA953 metrikleri; kart koşulu tabloda belirtilmemiş | s.4 |
| Bakır alanı notu | Fig.29 (PCB ısı emici θ ile alan ilişkisi) [grafik]: ≈40 °C/W @ 1000 mm², ≈30 @ 2000, ≈25 @ 3500, ≈22 @ 5000 mm². Bakır kalınlığı ve katman sayısı belirtilmemiş. TAB altına via dizisi önerilir | — | s.21, s.20 |
| Termal formül | PD = (VIN − VOUT)·IL + VIN·IG; θCH: termal macun ile 0.2 °C/W, lehimli 0 °C/W | — | s.20-21 |

---

## 2. Diodes AZ1117CH-3.3TRG1 (SOT-223, "H" paketi)

Datasheet: DS36676 Rev. 4-2, Ocak 2019.

| Parametre | Değer | Koşul / not | Sayfa |
|---|---|---|---|
| Pinout (SOT223 / H) | **1 = ADJ/GND, 2 = OUTPUT, 3 = INPUT, TAB = VOUT** | ⚠ H2 paketinde pinout farklıdır (1 = INPUT, 2 = ADJ/GND, 3 = OUTPUT, tab = ADJ/GND) | s.2 |
| Sipariş / marking | AZ1117CH-3.3TRG1, SOT223, marking **GH16D**, −20 … +125 °C | — | s.11 |
| Maks. giriş | **18 V** (mutlak maks.), **15 V** (önerilen maks.) | — | s.4 |
| VOUT | 3.267 / 3.3 / 3.333 V (25 °C); 3.235 … 3.365 V (−20 … 125 °C) | 1.5 V ≤ VIN − VOUT ≤ 10 V | s.7 |
| Dropout (spec) | SOT223: **1.2 typ / 1.3 max V** @ IOUT = 0.8 A | ΔVOUT = %1 | s.7 |
| Dropout (grafik, TJ = 25 °C) | **0.1 A ≈ 0.99 V; 0.5 A ≈ 1.12 V; 0.8 A ≈ 1.24 V; 1 A ≈ 1.35 V** | −20 °C'de ≈ 1.03 / 1.16 / 1.26 / 1.36 V | s.10 [grafik] (s.9'da akıma göre eğri de var) |
| Çıkış kapasitörü | **en az 10 µF; ESR < 20 Ω**; düşük ESR'li seramikle uyumlu. Kararlılık kriteri olarak başka bir şey yazmıyor | Not 4 | s.3 |
| Giriş kapasitörü | Uygulama devresinde 10 µF (giriş), 22 µF (çıkış). Ayrı bir giriş kapasitörü şartı belirtilmemiş | — | s.3 |
| θJA SOT223 | **125 °C/W** (soğutucusuz), **100 °C/W** (100 mm² = 10×10 mm bakır, 2 oz, 2 katman FR-4, 8×0.5 mm via) | TO252-2 paketi: 100 / 70 °C/W | s.4 |
| θJC SOT223 | 15 °C/W | — | s.7 |
| IQ (sabit versiyon) | **4 typ / 6 max mA** | IOUT = 0 | s.7 |
| Min. yük (yalnızca ADJ) | 1.7 / 5 mA | — | s.4 |
| Line / load reg. (3.3 V) | 0.5 / 6 mV (tüm sıcaklıkta 10 mV); 2 / 15 mV | — | s.7 |
| Akım sınırı | 1 min / 1.35 typ A | — | s.7 |
| PSRR | 70 dB typ | 120 Hz, COUT = 22 µF, ΔV = 3 V, 300 mA | s.7 |
| Termal kapanma | 160 °C, histerezis 16 °C | — | s.7 |
| Koruma diyotu | **belirtilmemiş** | — | — |

---

## 3. ST L78M05ABDT-TR (DPAK)

Datasheet: DocID2146 Rev 20.

| Parametre | Değer | Koşul / not | Sayfa |
|---|---|---|---|
| Pinout (DPAK, üstten, bacaklar sağda) | Üst bacak **OUTPUT**, alt bacak **INPUT**, **TAB = GND**. Şekilde pin numarası yok. Bacaklar aşağı bakacak şekilde döndürülünce sol = INPUT, sağ = OUTPUT olur (standart 1 = IN, 2/tab = GND, 3 = OUT) [hesap: döndürme] | Fig.2 | s.4 |
| Sipariş kodu | L78M05ABDT-TR (DPAK, 5 V) | — | s.44 |
| Maks. giriş | **35 V** (VO = 5–18 V) | — | s.5 |
| TOP (AB) | −40 … 125 °C | — | s.5 |
| RthJA / RthJC (DPAK) | **100 / 8 °C/W** | Bakır koşulu belirtilmemiş | s.5 |
| Kapasitörler | **CI = 0.33 µF, CO = 0.1 µF** (Fig.4). "0.33 µF veya daha büyük tantal, mylar veya HF'de düşük empedanslı başka bir kapasitör". CI, regülatör besleme filtresinden uzaksa gerekir. Kararlılık için CO gerekmez, transient'i iyileştirir | — | s.5, s.24 |
| VO | 4.9 / 5 / 5.1 V (25 °C); 4.8 … 5.2 V (IO 5–350 mA, VI 7–20 V) | Tablo 4, L78M05A | s.8 |
| Line / load reg. | ≤100 mV (VI 7–25 V) / ≤50 mV (8–25 V); ≤100 mV (5–500 mA) / ≤50 mV (5–200 mA) | 25 °C | s.8 |
| Id (sükunet akımı) | **6 mA max** (25 °C). Fig.13: ≈4.2–4.5 mA (VI = 10 V, IO = 200 mA) | — | s.8, s.23 [grafik] |
| Dropout | **2 V typ** (25 °C) | Fig.8: 0 mA ≈ 0.95 V, 500 mA ≈ 1.95 V (25 °C) | s.8, s.22 [grafik] |
| Ripple rejection (SVR) | **62 dB min** (VI 8–18 V, 120 Hz, IO 300 mA). Fig.12 [grafik]: ≈80 dB @ 100 Hz–1 kHz, ≈72 dB @ 10 kHz, ≈58 dB @ 100 kHz (IO 500 mA) | — | s.8, s.23 |
| Isc / Iscp | 300 mA (VI = 35 V) / 700 mA | — | s.8 |
| Koruma diyotu | **belirtilmemiş** (yalnızca iç şemada "Q2 diyot bağlı" notu var) | — | — |

---

## 4. onsemi MC79M05CDTRKG (DPAK-3, case 369C)

Datasheet: MC79M00/D Rev. 15, Temmuz 2013.

| Parametre | Değer | Koşul / not | Sayfa |
|---|---|---|---|
| Pinout | **Pin 1 = Ground, 2 = Input, 3 = Output.** DPAK'ta 4 = tab. **Tab'ın hangi pine bağlı olduğu belirtilmemiş.** Pin 2 orta bacaktır ve DPAK'ta orta bacak tab ile ortaktır, bu yüzden pratikte tab = **Input (−VIN)** (endüstri konvansiyonu, doğrulanmalı) | ⚠ 78xx DPAK'ta orta/tab GND'dir, burada değil | s.1 |
| Sipariş | MC79M05CDTRKG, DPAK, 2500/reel, **TJ = 0 … +125 °C** | B grade: −40 … +125 °C | s.6, s.2 not 2 |
| Maks. giriş | **VI = −35 V** | — | s.2 |
| θ (DPAK) | **RθJA 92 °C/W, RθJC 6.0 °C/W** | — | s.2 |
| Bakır notu | Fig.1 [grafik] (2 oz bakır): serbest hava 92 °C/W; minimum pad ≈ 67 °C/W; L = 15 mm ≈ 50 °C/W; L = 30 mm ≈ 47 °C/W | — | s.4 |
| Kapasitörler | **Cin = 0.33 µF, CO = 1.0 µF.** "Cin, regülatör besleme filtresinden uzaksa gerekir"; "CO kararlılığı ve transient yanıtı iyileştirir" | Standart uygulama | s.1 |
| Tantal notu | **belirtilmemiş** (PDF'te "tantal" kelimesi geçmiyor) | — | — |
| Giriş başlık payı | "Giriş, ripple'ın tepe noktasında bile tipik olarak 1.1 V daha negatif kalmalı" | — | s.1 |
| VO | −4.8 / −5.0 / −5.2 V (25 °C); −4.75 … −5.25 V (−7 ≥ VI ≥ −25 V, 5–350 mA) | VI = −10 V, IO = 350 mA | s.2 |
| Line / load reg. | 7 / 50 mV (−7 … −25 V); 2 / 30 mV (−8 … −18 V); 30 / 100 mV (5–500 mA) | 25 °C | s.2 |
| Sükunet (IIB) | **4.3 typ / 8.0 max mA** (25 °C) | — | s.2 |
| Ripple rejection | **54 min / 66 typ dB** @ 120 Hz | — | s.2 |
| Dropout | **1.1 V typ** @ 500 mA, 25 °C | — | s.2 |
| Gürültü | 40 µV (10 Hz – 100 kHz) | — | s.2 |
| Koruma diyotları | Genelde **COUT < 10 µF ise gerekmez.** **D1: anot = Output, katot = Gnd** (startup, power-off ve kısa devrede çıkış polaritesinin terslenmesine karşı). **D2: anot = Input, katot = Output** (giriş kısa devresinde COUT'u deşarj eder). Önerilen diyot: MBRS140 veya eşdeğeri (Fig.2) | — | s.5 |

---

## 5. onsemi LM2596DSADJR4G (D2PAK/TO-263-5) ve −8.12 V inverting tasarım

Datasheet: LM2596/D Rev. 0, Kasım 2008.

### 5.1 Datasheet verileri

| Parametre | Değer | Koşul / not | Sayfa |
|---|---|---|---|
| Pinout | **1 = Vin, 2 = Output (switch emiteri), 3 = Ground, 4 = Feedback, 5 = ON/OFF; ısı yüzeyi (terminal 6) Pin 3'e bağlı** | — | s.1, s.3 |
| Sipariş | LM2596DSADJR4G, D2PAK, 800/T&R | — | s.23 |
| VFB | **1.23 V nom**; 1.193 … 1.267 V (25 °C); 1.18 … 1.28 V (tüm sıcaklık) | 8.5 ≤ Vin ≤ 40 V, 0.5–3 A, Vout = 5 V | s.4 |
| FB bias akımı | 25 / 100 nA (tüm sıcaklıkta 200 nA) | — | s.4 |
| fosc | 135 / **150** / 165 kHz; 120 … 180 kHz (tüm sıcaklık). Kısa devre veya aşırı yükte ≈30 kHz'e düşer | — | s.4 |
| Maks. besleme | **45 V** (mutlak maks.); çalışma 4.5–40 V | — | s.2, s.3 |
| Inverting sınırı | "Regülatör üzerindeki gerilim giriş ve çıkış gerilimlerinin mutlak toplamıdır ve **≤ 40 V** olmalıdır" | — | s.18 |
| Output pini mutlak maks. | Output ile Ground arası (sürekli) **−1.0 V** | Schottky diyot gerekir | s.2 |
| Vsat | 1.5 typ / 1.8 max V (2.0 V tüm sıcaklık) @ 3 A. Fig.9 [grafik]: ≈0.88 V @ 0.3 A, 25 °C | — | s.4, s.6 |
| Maks. duty | %95 | — | s.4 |
| Akım sınırı (tepe) | **4.2 / 5.6 / 6.9 A** (25 °C); 3.5 … 7.5 A (tüm sıcaklık) | — | s.4 |
| IQ / Istby | 5 / 10 mA; 80 / 200 µA (250 µA) | — | s.4 |
| ON/OFF | Eşik 1.6 V typ. **VIH (OFF) ≥ 2.2 V (2.4 V)**, **VIL (ON) ≤ 1.0 V (0.8 V)**. **Pin açık bırakılırsa ON.** Mutlak maks. −0.3 V ≤ V ≤ +Vin. IIH 15 / 30 µA @ 5 V | — | s.3, s.4, s.2 |
| ON/OFF referansı (inverting) | "IC'nin GND pini artık topraklı değildir; ON/OFF eşiği (**≈1.3 V**) negatif çıkışa göre alınmalıdır." Seviye kaydırma örnekleri Fig.24 (optokuplör) ve Fig.25 (PNP). ⚠ Eşik değeri s.3'te 1.6 V, s.19'da 1.3 V olarak geçiyor | — | s.19 |
| VOUT formülü | Vout = Vref (1 + R2/R1), Vref = 1.23 V. **R1 1.0–5.0 kΩ aralığında olmalı** | — | s.9 |
| θ D2PAK | **RθJA 70 °C/W, RθJC 5.0 °C/W** | — | s.2 |
| Bakır | En az 0.4 in² (260 mm²), ideal olarak ≥ 2 in² (1300 mm²) ve 0.0028" (2 oz) kalınlık. 6 in² (4000 mm²) üzerinde belirgin bir iyileşme olmaz. Output pininin (2) bakırı minimumda tutulmalı | — | s.16, s.3 |
| TJ | Maks. 125 °C, muhafazakar tasarım için ≤ 110 °C | — | s.17 |

**Inverting uygulama (Fig.22 ve Fig.23, s.17-18):**
- Bileşenler: Cin **100 µF/50 V**, L1 **33 µH**, D1 **1N5822**, Cout **220 µF**; çıkış −12 V @ 0.7 A. Fig.23'te ayrıca C1 0.1 µF + R2 47 kΩ ile gecikmeli başlatma var. Cin, **+Vin ile alt ray (IC GND = −Vout) arasına** bağlı. ON/OFF ve GND pinleri de −Vout rayına bağlı. D1'in katodu switch düğümünde, anodu −Vout'ta. L1, switch düğümü ile sistem GND arasında.
- "Vin + |Vout| ≤ 40 V"; 12 V veya üstü girişte ≈0.7 A verilebilir (s.18).
- **Başlatma:** "Hafif yükte bile yüksek başlatma akımı gerekebilir; akım sınırı **< 5.0 A** olan kaynağı aşırı yükleyebilir; bu akım **≥ 2.0 ms** sürer." Gecikmeli başlatma veya UVLO önerilir: Fig.27 ve Fig.29 (s.18, s.20).
- **Bobin aralığı: 68 … 220 µH** (s.18).
- Tepe akım formülü (s.18): Ipeak ≈ ILoad(Vin + |Vo|)/Vin + Vin·ton/(2L1), burada ton = |Vo|/(Vin + |Vo|) · 1/fosc. ⚠ Datasheet bu formülde **"fosc = 52 kHz"** yazıyor. Bu büyük olasılıkla LM2575'ten kalmış bir hata; LM2596'nın frekansı 150 kHz (s.1, s.4).
- Duty: d = |Vout|/(|Vout| + Vin) (buck-boost için, s.14).
- Cout: buck'a göre daha büyük olmalı (s.18). Datasheet'in genel önerisi düşük ESR'li **220–1500 µF** elektrolitik (s.10). Gerilim değeri ≥ 1.5 × Vout (s.10). **ESR < 0.05 Ω olursa kararsızlık riski** (s.14). Cout'un 150 kHz'deki RMS ripple değeri, tepeden tepeye bobin ripple'ının en az %50 üzerinde olmalı (s.14; buck için yazılmış bir kural).
- Cin RMS akım kuralı: Irms > 1.2·d·ILoad (s.14). Cin düşük ESR'li olmalı ve IC'ye yakın konmalı (s.9, s.14).
- Catch diyot: akım değeri ≥ 1.2 × maks. yük; sağlam tasarım için akım değeri LM2596 akım sınırı kadar olmalı. Ters gerilim ≥ 1.25 × maks. giriş (s.9). Schottky veya soft-recovery diyot kullanılmalı; **1N4001 ve 1N5400 uygun değil** (s.15). Diyot IC'ye yakın konmalı (s.15).
- Çıkış ek LC filtresi: datasheet "20 µH, 100 µF" öneriyor ve bunun ripple/transient'i **10 kat veya daha fazla** azalttığını söylüyor (s.16). Tasarımdaki 22 µH/100 µF seçimi bununla uyumlu.
- CFF (buck için Tablo 1, s.11): Vout 6 V için 5 nF, 9 V için 2 nF. Inverting için değer verilmemiş. ≈8 V'a interpolasyonla ≈3 nF çıkıyor [hesap]; 5.6 kΩ'a paralel bağlanır.

### 5.2 Bu tasarım için hesaplar (VIN = 12 V, R1 = 1 kΩ FB→IC-GND, R2 = 5.6 kΩ FB→sistem GND)

**Çıkış gerilimi** [hesap]: Vout = −1.23 × (1 + 5.6/1.0) = **−8.118 V**. VFB toleransı ile 25 °C'de −7.87 … −8.36 V, tüm sıcaklıkta −7.79 … −8.45 V. R1 = 1 kΩ, s.9'daki 1–5 kΩ aralığında.

**Kabuller [varsayım]:** Vsat ≈ 0.9 V @ 0.3 A (Fig.9, s.6). SS34 için VD ≈ 0.4 V. η: 100 mA'de %75–80, 53 mA'de %65–70.

| Durum | d (CCM) | ΔIL p-p | IL ort. | Icrit | Mod | Ipk (switch = bobin) |
|---|---|---|---|---|---|---|
| 100 mA, ideal (150 kHz, 100 µH) | 0.404 | 0.323 A | 0.168 A | 0.096 A | CCM (sınırda) | **0.329 A** |
| 100 mA, kayıplı | 0.434 | 0.321 A | 0.177 A | 0.091 A | CCM (sınırda) | **0.337 A** |
| 100 mA, en kötü (11.4 V, 120 kHz, L −%20) | 0.448 | 0.490 A | 0.181 A | 0.135 A | DCM | **0.421 A** |
| ≈53 mA gerçek yük (MC79M05: 45 mA + IIB), kayıplı | — | — | 0.094 A | 0.091 A | **DCM** (d ≈ 0.33) | **0.245 A** |
| ≈53 mA, en kötü | — | — | — | — | DCM | 0.307 A |
| Datasheet formülü, fosc = 150 kHz | — | — | — | — | — | 0.329 A |
| Datasheet formülü, basılı fosc = 52 kHz | — | — | — | — | — | 0.633 A (muhafazakar) |

- **Gerilim stresleri** (switch, diyot, Cin) [hesap]: 12 + 8.12 = **20.1 V** nominal. 12.6 V + 8.36 V için 21.0 V. SMBJ15A klampında (VC = 24.4 V) **32.5 V**; SMBJ13A klampında 29.6 V. 40 V sınırının altında kalıyor ✓.
- **Diyot** [hesap]: ortalama akım = Iout = 0.1 A, tepe ≈ 0.34–0.42 A, VR ≈ 20.1 V. 1.25 × 20.1 = 25.2 V ≤ 40 V olduğu için **SS34 (40 V, 3 A) uygun ✓**. SS34'ün VF'si (0.55 V max @ 3 A) "Output pini −1.0 V" sınırının içinde kalıyor ✓. SS34 1.2× yük kuralını karşılıyor. 3 A < ICL (5.6 A typ) olduğu için datasheet'in "sağlam" kuralını tam karşılamıyor; kısa devre için IFSM 100 A var.
- **Cout akımı** [hesap]: diyot Irms ≈ 0.147 A, Cout Irms ≈ **0.11 A** (100 mA, sınır modu).
  - MRW 220 µF/25 V: 320 mA @ 120 Hz ✓, 25 V ≥ 1.5 × 8.12 V ✓. ESR(120 Hz) ≤ 0.96 Ω (DF'ten, §7) > 0.05 Ω ✓.
  - Datasheet'in buck kuralı (Irms ≥ 1.5 × ΔIL = 0.48 A @150 kHz) MRW'nin 120 Hz değeriyle karşılanmıyor. MRW'nin HF çarpanı belirtilmemiş.
- **Cin akımı** [hesap]: 1.2 × 0.434 × 0.1 = **0.052 A** ✓. **Gerilim:** VIN ile −VOUT arasında **20.1 V nominal, 32.5 V surge** olduğu için **≥ 35 V kapasitör gerekli**. MRW 100 µF/35 V sınırda uygun (surge'de %93 yük); datasheet 50 V kullanıyor.
- **Çıkış ripple** [hesap, üst sınır]: ≈ Ipk × ESR ≈ 0.34 × 0.96 ≈ 0.33 V p-p. Gerçek HF ESR daha düşüktür, ancak belirtilmemiş.
- **IC kaybı** [hesap]: PD ≈ VIN·IQ + Vsat·Isw,avg ≈ 12 × 0.005 + 0.9 × 0.077 ≈ **0.13 W**. TJ ≈ 40 + 0.13 × 70 ≈ **49 °C** ✓.
- **12 V'tan çekilen akım** [hesap, η varsayımlı]: 100 mA yükte ≈ **0.085–0.090 A**, 53 mA yükte ≈ **0.051–0.055 A**.
- **SRI1207-101M uygunluğu** [hesap]: 100 µH, s.18'deki 68–220 µH aralığında ✓. Ipk 0.25–0.42 A ≪ IDC 2.9 A ✓. DCR kaybı ≈ 0.20² × 0.22 ≈ 9 mW ✓. Ekranlı (s.1) olduğu için EMI açısından olumlu. → **Uygun, hatta büyük.** Not: başlatmada veya kısa devrede switch akımı ICL'ye (3.5–7.5 A) kadar çıkar ve bu 2.9 A IDC'nin üzerindedir; bobin geçici olarak doyuma girebilir, ancak cycle-by-cycle akım sınırı devreyi korur.
- **Yerleşim kuralları:**
  - ON/OFF pin 3'e (−VOUT) bağlanmalı (Fig.22).
  - Tab/pin 3 bakırı −8.12 V netidir; sistem GND'ye bağlanmamalı.
  - Cin, pin 1 ile pin 3 arasına IC'ye yakın konmalı. Ek olarak +12 V ile sistem GND arasına da bulk kapasitör önerilir.
  - FB dirençleri IC'ye yakın konmalı (s.8).

---

## 6. Bobinler

| Parça | L / tolerans | Isat | Irms / IDC | DCR | Boyut / footprint | Sayfa |
|---|---|---|---|---|---|---|
| **SRI1207-101M** (Core Master) | 100 µH, M = ±%20; test 1 kHz/1 V (≥100 µH için) | **belirtilmemiş** (Isat ile Irms ayrımı yok) | **IDC 2.90 A** (tanımı belirtilmemiş) | **0.22 Ω** (typ veya max belirtilmemiş) | A 12.0±0.5 × B 12.0±0.5 × C 8.0 max mm; alt terminal D 8.0 ref, E 5.0 ref. Önerilen land pattern belirtilmemiş. "Shielded" | s.1, s.2, s.3 |
| **SRI1004-220M** (Core Master) | 22 µH ±%20; test 1 kHz/1 V | L–I eğrisi: 21.50 µH @ 0 A, 21.10 @ 1.5 A, 19.60 @ 2.5 A, **18.05 @ 3.0 A (−%16)**, 16.10 @ 3.3 A | **IDC 3.0 A (max)** | **0.1 Ω max** (ölçülen 0.084–0.087 Ω) | 10.0±0.5 × 10.0±0.5 × 4.5 max mm. Land: L 10.5, G 5.2, H 4.0 (ref), dolayısıyla pad ≈ **2.65 × 4.0 mm**, aralık 5.2 mm [hesap] | s.1, s.2, s.3 |
| **KCD43-220M** (Galaxy, "güncel") | 22 µH ±%20 @ 100 kHz/1 V | **0.92 A typ** (L düşüşü %30). ⚠ Karakteristik notu (3) "%10" diyor, tablo ile çelişiyor | **belirtilmemiş** (not (2)'de ΔT = 40 °C tanımı var ama değer verilmemiş) | **310 mΩ max** @ 25 °C | A 4.5±0.3, B 4.0±0.3, yükseklik C 3.2±0.3 mm. Alt terminal genişliği 5.2 mm (1.85 / 2.1 / 1.85). "Recommended PCB layout" tablosu **boş**. Çizimde sargı açıkta görünüyor (ekransız drum core izlenimi; datasheet açıkça belirtmiyor). Metal toz çekirdek, 1 MHz'e kadar, −55 … +125 °C | s.3, s.4 |

### 6.1 LC post-filtre: 22 µH + (100 µF elektrolitik ∥ 100 nF), LM2596 çıkışından MC79M05'e

- **f0** = 1/(2π√(22 µH · 100 µF)) = **3.39 kHz**; Z0 = √(L/C) = **0.469 Ω** [hesap].
- **Elektrolitik ESR'si:** MRW 100 µF/35 V için datasheet'te empedans/ESR "/" (belirtilmemiş). Yalnızca DF = 0.14 @ 120 Hz verilmiş, buradan **ESR(120 Hz) ≤ 1.86 Ω** [hesap]. HF'deki ESR bundan düşüktür ama değeri bilinmiyor. Aşağıdaki tablo bu yüzden ESR'yi parametrik olarak gösteriyor. Hesapta yük 153 Ω (53 mA), 100 nF MLCC için ESR 5 mΩ alındı.
- **Kısaltmalar:** Q = Z0/(ESR + DCR); ζ = sönüm oranı; H(f) = filtrenin gerilim kazancı.

| ESR [varsayım] | Bobin (DCR) | Q | ζ | Tepe kazancı | H @ 150 kHz | H @ 300 kHz |
|---|---|---|---|---|---|---|
| **1.86 Ω** (DF'ten, üst sınır) | SRI1004 (0.086 Ω) | **0.24** | 2.07 | +0.1 dB | **−21.1 dB** | **−27.5 dB** |
| 1.86 Ω | KCD43 (0.31 Ω) | 0.22 | 2.31 | yok | −21.1 dB | −27.5 dB |
| 1.0 Ω | SRI1004 | 0.43 | 1.16 | +0.5 dB | −26.4 dB | −32.5 dB |
| 0.5 Ω | SRI1004 / KCD43 | 0.80 / 0.58 | 0.62 / 0.86 | +1.8 / 0 dB | −32.4 dB | −38.4 dB |
| 0.2 Ω | SRI1004 / KCD43 | 1.64 / 0.92 | 0.30 / 0.54 | +5.3 / +1.1 dB | −40.3 dB | −46.4 dB |
| 0.05 Ω (polimer/MLCC benzeri) | SRI1004 / KCD43 | 3.45 / 1.30 | 0.14 / 0.38 | **+10.8** / +3.0 dB | −52.2 dB | −58.3 dB |
| 0 Ω (ideal 2. derece) | — | — | — | — | −65.8 dB | −77.9 dB |

- **Yorum** [hesap]:
  - 150–300 kHz'de zayıflatmayı ESR belirler: |H| ≈ ESR/XL, burada XL(150 kHz) = 20.7 Ω.
  - 100 nF MLCC'nin reaktansı 150 kHz'de 10.6 Ω, 300 kHz'de 5.3 Ω. Bu, elektrolitiğin ESR'sinden büyük olduğu için 100 nF bu frekanslarda neredeyse etkisiz. MLCC'nin işi MHz seviyesindeki switching spike'larını bastırmak.
  - Elektrolitik ESR'si filtreyi doğal olarak sönümlüyor; rezonans tepesi yok, bu iyi.
  - Elektrolitik polimer veya seramikle değiştirilirse 3.4 kHz'te +5…+11 dB tepe oluşur.
  - KCD43'ün daha yüksek DCR'si (0.31 Ω) sönümü artırır. DC düşümü 53–100 mA'de 16–31 mV ile ihmal edilebilir.
  - MC79M05'in 150 kHz'deki PSRR'si **belirtilmemiş** (yalnızca 120 Hz: 54/66 dB).
  - ⚠ KCD43 ekransız görünüyor; hassas RF/clock hatlarından uzak yerleştirilmeli.

---

## 7. Kapasitörler

ESR değerleri DF'ten hesaplandı: ESR(120 Hz) = tanδ / (2π·120·C) [hesap]. Hiçbir datasheette 100 kHz'deki ESR veya empedans verilmemiş.

| Parça | Kılıf (D×L) | Sıcaklık / ömür | tanδ @ 120 Hz | ESR @ 120 Hz [hesap] | Z/ESR @ 100 kHz | Ripple akımı | Footprint (datasheet) | Sayfa |
|---|---|---|---|---|---|---|---|---|
| **MRW-025V221MF105-T/R** (Koshin) 220 µF/25 V | **Φ8 × 10.5** | −40 … +105 °C, 2000 h | 0.16 | ≤ 0.96 Ω | **belirtilmemiş** ("/") | **320 mA rms** (120 Hz, 105 °C) | A 8.3, B 8.3, C 9.0, W 0.7–1.1, P 3.1 mm. Land pattern belirtilmemiş | s.1 |
| **MRW-035V101ME077-T/R** (Koshin) 100 µF/35 V | **Φ6.3 × 7.7** | −40 … +105 °C, 2000 h | 0.14 | ≤ 1.86 Ω | **belirtilmemiş** | **100 mA rms** (120 Hz, 105 °C) | A 6.6, B 6.6, C 7.2, W 0.5–0.8, P 1.9 mm | s.1 |
| **JCS1H100M063054** (jb) 10 µF/50 V | **Φ6.3 × 5.4** (BOM kodu "063054"; tabloda 5×5.4 seçeneği de var) | −40 … +85 °C, 2000 h | 0.14 | ≤ 18.6 Ω | **belirtilmemiş** | **28 mA rms** (120 Hz, 85 °C); 5×5.4 için 20 mA. ≥10 kHz'de ×1.30 → ≈36 mA | 6.3×5.4: A 2.4, B 6.6, C 6.6, E 2.2±0.2, L 5.4±0.6 mm | s.1, s.2 (katsayı), s.3 (tablo) |
| **JCS1C220M040054** (jb) 22 µF/16 V | **Φ4 × 5.4** (BOM kodu "040054") | −40 … +85 °C, 2000 h | 0.20 | ≤ 12.1 Ω | **belirtilmemiş** | **20 mA rms** (120 Hz, 85 °C); 5×5.4 için 27 mA. ×1.30 → ≈26 mA | 4×5.4: A 1.8, B 4.3, C 4.3, E 1.0±0.2, L 5.4±0.6 mm | s.1, s.2 |

- JCS düşük sıcaklık empedans oranı Z(−25 °C)/Z(20 °C): 50 V için 2, 16 V için 3 (s.1). Kaçak akım ≤ 0.01CV veya 3 µA (s.1).
- **AZ1117 çıkışı (ESR < 20 Ω, ≥10 µF):**
  - JCS 22 µF/16 V (≤12.1 Ω) ✓.
  - JCS 10 µF/50 V (≤18.6 Ω @ 20 °C) **sınırda**; soğukta aşılabilir. AZ1117 seramikle uyumlu olduğu için paralel bir MLCC önerilir.
- **LM1085 çıkışı (≥50 µF alüminyum; CADJ varsa ≥150 µF):** MRW 220 µF ✓.
- JCS kapasitörler 85 °C sınıfında. LM1085 ve AZ1117 gibi sıcak bölgelere yakın konmamalı.

---

## 8. Diyotlar

| Parça | VRRM | IF(AV) | VF | IR | Diğer | Paket / polarite | Sayfa |
|---|---|---|---|---|---|---|---|
| **SS34** (Microdiode, SS32…SS3200 PDF) | **40 V** | 3.0 A | **0.55 V max @ 3.0 A** | **0.5 mA @ 25 °C, 20 mA @ 125 °C** (VDC'de) | IFSM 100 A; CJ 500 pF; RθJA 55 °C/W (5×5 mm pad); TJ −55 … +125 °C | DO-214AC/SMA; **renk bandı = katot**. Önerilen pad: A 1.68, B 1.52, C 3.90, D 2.41, E 5.45 mm | s.1, s.3 |
| **SS14** | — | — | — | — | **Bu PDF'te yok** (PDF yalnızca SS32…SS3200'ü kapsıyor). BOM: SS14-MD (Microdiode) → **belirtilmemiş, ayrı datasheet gerekli** | — | — |
| **B5819W** (PDF: Hottech **1N5819W**, marking "SL") | **40 V** (VRM, VRRM, VRWM, VR) | **1 A** (IO); IFRM 1.5 A; IFSM 9 A | **0.6 V max @ 1 A; 0.9 V max @ 3 A** | **1 mA max @ 40 V** | Pd 500 mW; **RθJA 250 °C/W**; CD 120 pF @ 4 V | SOD-123. Şekilde bant "−" ucunda, yani **bant = katot** | s.1, s.2 |
| **SMBJ13A** (YAGEO) | VRWM **13.0 V** | — | VBR **14.40 … 15.90 V** @ IT = 1 mA | IR ≤ 1 µA @ VRWM | **VC 21.5 V @ IPP 28.0 A** (10/1000 µs); marking LG | SMB/DO-214AA | s.3 |
| **SMBJ15A** (YAGEO) | VRWM **15.0 V** | — | VBR **16.70 … 18.50 V** @ 1 mA | IR ≤ 1 µA | **VC 24.4 V @ IPP 24.6 A**; marking LM | SMB | s.3 |
| SMBJ ortak | PPPM 600 W (10/1000 µs); PM(AV) 5.0 W @ TA = 50 °C; IFSM 100 A; RθJL 20, RθJA 100 °C/W; TJ −55 … +150 °C | — | — | — | — | **"Renk bandı katodu gösterir (bidirectional hariç)"**. Pad 1.75 × 2.18 mm, aralık 2.16 mm | s.2, s.3 |

⚠ BOM'daki SMBJ15A **SMBJ15A-HT (Hottech)**; klasördeki PDF YAGEO'ya ait. Değerler JEDEC standardı olduğu için muhtemelen aynı, ancak Hottech datasheet'i ile doğrulanmalı.

---

## 9. PTC — Fuzetec FSMD1812 serisi

Klasörde datasheet yok. Kaynak: Fuzetec "Product Specification and Approval Sheet", No. PQ04-01ER, Version B1, 2017/9/13 (web, bkz. Kaynaklar). Ölçüm koşulu 23 °C.

| Parça | IH | IT | VMAX | IMAX | Pd (trip sonrası) | Maks. trip süresi | RMIN | R1MAX | Sayfa |
|---|---|---|---|---|---|---|---|---|---|
| **FSMD150-24R** | **1.50 A** | **3.00 A** | **24 V DC** | 100 A | 1.0 W | **1.5 s @ 8.0 A** | 0.040 Ω | 0.120 Ω | s.1 |
| **FSMD110-33R** | **1.10 A** | **2.20 A** | **33 V DC** | 100 A | 0.8 W | **0.5 s @ 8.0 A** | 0.060 Ω | 0.200 Ω | s.1 |

- **Tanımlar (s.2):**
  - IH: 23 °C durgun havada açmadan taşınan maksimum akım.
  - IT: kesin açtığı minimum akım.
  - R1MAX: trip'ten veya 260 °C reflow'dan 1 saat sonraki maksimum direnç.
- **Termal derating** (eğri A, her iki parça için) [grafik, doğrusal okuma]: −40 °C'de %145, 20 °C'de %100, 40 °C'de ≈%85, 50 °C'de ≈%77, 60 °C'de ≈%70, 70 °C'de ≈%62, 85 °C'de %51 (s.3).
- **Tipik trip süresi** (eğri J = FSMD150, H = FSMD110; s.3) [grafik, H-I-J eğrileri iç içe]: ≈1 s @ ≈4–5.5 A, ≈0.1 s @ ≈7–8 A.
- **Boyut ve pad:** gövde 4.37–4.73 × 3.07–3.41 mm. FSMD150-24R yüksekliği 0.60–1.55 mm, FSMD110-33R 0.80–1.30 mm (s.2). Önerilen pad: genişlik **1.78**, uzunluk **3.50**, aralık **3.45 mm** (s.5).
- Uyarı (s.4): "PPTC ara sıra oluşan aşırı akım içindir; tekrarlanan veya uzun süreli trip öngörülmemiştir." Dalga lehimine uygun değil (s.5).

---

## 10. LED'ler

| Parça | VF @ test akımı | Maks. IF | Diğer | Polarite | Sayfa |
|---|---|---|---|---|---|
| **LTST-C190KRKT** (Lite-On, AlInGaP kırmızı, 0603) | **1.60 min / typ verilmemiş / 2.40 max V @ 20 mA** | **DC 25 mA**; tepe 60 mA (1/10 duty, 0.1 ms) | VR 5 V; Pd 62.5 mW; IR ≤ 10 µA @ 5 V; IV 18–180 mcd @ 20 mA; λd 631 nm | Alt yüzde **T-çentikli terminal = KATOT** ("CATHODE" etiketi); polarite sembolü + / − | PDF s.2 ve s.5 (basılı "Page 1 / 4 of 12"); s.3 (mutlak maks.) |
| **HL-PST-1608U51GC** (Honglitronic, InGaN yeşil, 1608/0603) | **2.6 min / typ verilmemiş / 3.3 max V @ 10 mA** (ölçüm toleransı ±0.1 V) | **IF 20 mA**; IFP 140 mA (1/10 duty, 0.1 ms) | VR 5 V; Pd 50 mW; ESD 1000 V HBM; IV 600–800 mcd @ 10 mA; λd 517–527 nm | Şemada **pin 1 = katot, pin 2 = anot**. Alt yüzde T-şekilli polarite işareti. Önerilen pad: toplam 2.60 mm, aralık 0.60 mm, yükseklik 1.10 mm, yani pad ≈ 1.0 × 1.1 mm [hesap] | s.2, s.3 |

⚠ Yeşil LED'in VF'si 3.3 V'a kadar çıkabildiği için 3.3 V rayında yeterli parlaklık garanti değil. 5 V rayından sürülmesi önerilir.

---

## 11. Tactile switch — Connfly DS1042-03 (6×6 mm SMD)

Tek sayfalık, görüntü tabanlı PDF (s.1).

- **İç bağlantı (Circuit diagram):** **pin 1 ↔ pin 2** birbirine bağlı, **pin 3 ↔ pin 4** birbirine bağlı. Anahtar (1,2) grubu ile (3,4) grubu arasında. Pin numaralarının gövde üzerindeki fiziksel konumu çizimde **belirtilmemiş**; montaj öncesi multimetreyle kontrol önerilir.
- **Önerilen PCB layout** (tolerans ±0.05): 4 pad, her biri **1.0 mm** (Y) × **1.8 mm** (X). X'te dış uçlar arası 10.0 mm, iç kenarlar arası 6.4 mm; pad merkezleri arası 8.2 mm [hesap]. Y'de merkezler arası **4.5 mm**.
- **Gövde:** 6 × 6 mm. Bacak aralığı 4.5±0.1 mm, bacak genişliği 0.7 mm. Taban 7.4 mm, bacak dahil 9 mm. Aktüatör Ø3.5 mm. Yükseklik (H) sipariş koduna göre 4.3–23 mm.
- **Elektriksel:** SPST, kontak değeri **50 mA @ 12 V DC**, kontak direnci ≤ 100 mΩ, ömür 100.000 çevrim, −25 … +70 °C.

---

## 12. SMA edge-launch — Kinghelm KH-SMA-KE8-G

PDF: `1F7E…DC4D67.pdf`.

- **Elektriksel (s.1):** 50 Ω, VSWR ≤ 1.35, DC–6 GHz, kontak direnci iç iletken ≤ 3 mΩ / dış iletken ≤ 2 mΩ, PTFE dielektrik, altın kaplama pirinç, mating torku 0.8–1.13 N·m, ≥ 500 çevrim, −40 … +85 °C.
- **Mekanik (s.2, çizim; belirtilmeyen tolerans ±0.2 mm):**
  - Flanş 6.5 × 6.5 mm. Toplam boy 13.5 mm (4 mm pinler + 8 mm diş, 1/4-36UNEF).
  - **Merkez pin:** yuvarlak, **Ø0.95 mm**, flanştan **4 mm** çıkıntı. Merkez pin üst toprak bacaklarıyla aynı seviyede, flanş üstünden 2.8 mm aşağıda.
  - **Toprak bacakları:** 4 adet, **0.9 × 0.9 mm** kare kesit, 4 mm uzunluk. Yatayda iç aralık 4.2 mm, dış aralık 6.0 mm, bacak merkezleri arası **5.1 mm** [hesap]. 2 bacak kartın üstünde, 2 bacak altında.
  - **Kart yuvası:** üst ve alt bacaklar arası **1.7 mm** (nominal). 1.6 mm kart için 0.1 mm boşluk kalır. ±0.2 mm toleransla yuva 1.5 mm'ye inerse **sıkışma riski** var [hesap].
- **Pad ölçüleri:** merkez pad genişliği/uzunluğu ve toprak pad ölçüleri **belirtilmemiş**.
  - Öneri [varsayım]: merkez pad ≈ 1.0–1.1 × 4.5 mm.
  - Toprak padleri üstte ve altta ≥ 1.2 × 4.5 mm, merkezleri 5.1 mm aralıklı.
  - Pad'in 50 Ω hatta göre geniş olması kapasitif süreksizlik yaratır. Pad altında referans düzlemi geri çekilmeli (cut-back) veya CPWG geçişi kullanılmalı.
- ⚠ BOM'da SMA, rfmarket'ten parça numarası olmadan alınıyor. Klasördeki çizim Kinghelm'e ait; satın alınan parçanın ölçüleri doğrulanmalı.

---

## 13. Güç ağacı hesapları (giriş 12 V DC)

### 13.1 Ayar noktaları [hesap]

- **LM1085:**
  - VOUT = 1.25 × (1 + 430/120) = **5.729 V**; IADJ·R2 eklenince 5.753 V (typ).
  - Bant: 25 °C'de 5.70 … 5.81 V; tüm sıcaklıkta 5.67 … 5.87 V (direnç toleransı hariç).
- **LM1085 yük akımı:**
  - Bileşenler: 0.40 + 0.08 A, 2 × IQ(AZ1117) = 2 × 4 mA (typ) / 2 × 6 mA (max), bölücü akımı 1.25/120 = 10.4 mA.
  - Toplam: **0.498 A typ / 0.502 A max**.
- **Minimum yük şartı:**
  - Bölücü akımı **10.42 mA** (en kötü VREF 1.225 V ve R1 +%1 ile 10.1 mA), spec max 10.0 mA'in üzerinde ✓. Margin çok az, fakat spec VIN − VOUT = 25 V'ta verilmiş; burada ΔV ≈ 6.3 V.
  - Ayrıca AZ1117'lerin IQ akımları (≥ 2 × 4 mA) her zaman akar. **Şart sağlanıyor ✓.**

### 13.2 Kayıp ve TJ tablosu

Varsayımlar: VIN = 12.0 V, PTC düşümü ihmal (≤ 76 mV). Kullanılan θJA değerleri datasheet'ten.

| Regülatör | Formül | PD | θJA (kaynak, bakır koşulu) | TJ @ TA = 25 °C | TJ @ TA = 40 °C | Sınır | Sonuç |
|---|---|---|---|---|---|---|---|
| **LM1085** (12 → 5.73 V, 0.498 A) | (12 − 5.73) × 0.498 + 12 × 55 µA | **3.13 W** (11.4 V'ta 2.83 W, 12.6 V'ta 3.43 W) | 40.6 (s.4; JEDEC metriği, kart belirtilmemiş) | **152 °C** | **167 °C** | 125 °C (kontrol), 150 °C (mutlak) | ❌ |
| **AZ1117 RF** (5.73 → 3.3 V, 0.40 A) | 2.43 × 0.40 + 5.73 × 0.004…0.006 | **1.00 W** (0.95–1.06 W) | 100 (100 mm², 2 oz, 2 katman, 8 via; s.4) / 125 (soğutucusuz) | **125 °C** | **140 °C** (125 °C/W ile 165 °C) | 125 °C | ❌ |
| **AZ1117 DIG** (5.73 → 3.3 V, 0.08 A) | 2.43 × 0.08 + 5.73 × 0.004 | **0.22 W** | 100 / 125 | 47 °C | 62 °C (67 °C) | 125 °C | ✓ |
| **L78M05** (12 → 5 V, 40 mA) | 7 × 0.040 + 12 × 0.0045…0.006 | **0.33–0.35 W** (12.6 V'ta 0.38 W) | 100 (s.5) | 58–60 °C | **73–75 °C** | 125 °C | ✓ |
| **MC79M05** (−8.12 → −5 V, 45 mA) | 3.12 × 0.045 + 8.12 × 0.0043…0.008 | **0.18–0.21 W** | 92 (serbest hava) / ≈67 (min. pad, Fig.1) | 41–44 °C | **56–59 °C** | 125 °C (C grade) | ✓ |
| **LM2596** (inverting) | VIN·IQ + Vsat·Isw | ≈0.13 W | 70 (s.2) | 34 °C | 49 °C | 125 °C (110 °C önerilen) | ✓ |

- Toplam lineer kayıp ≈ **5.0 W**. 12 V'tan çekilen güç ≈ 7.1–7.6 W, faydalı yük gücü ≈ 2.0 W, dolayısıyla toplam verim ≈ %27 [hesap].
- Gerekli θJA (TJ = 125 °C için):
  - **LM1085:** TA = 40 °C'de ≤ 27.2 °C/W, TA = 50 °C'de ≤ 24.0 °C/W. RθJC(bot) = 0.7 °C/W olduğundan θHA ≈ 26.5 / 23.3 °C/W gerekir. Fig.29'a göre bu **≈ 3000 / 4500 mm²** bakır alanı demek [grafik + hesap].
  - **AZ1117 RF:** TA = 40 °C'de ≤ 85 °C/W. Datasheet'te 100 mm²'den büyük bakır alanı için veri yok.
- **Başlık payları:**
  - LM1085: 11.3 V − 5.73 V = 5.6 V ≫ 1.5 V. Fazla pay doğrudan ısıya dönüşüyor.
  - AZ1117: 2.43 V ≫ ≈1.1 V (0.4 A'deki dropout).
  - MC79M05: ≥ 2.79 V (en kötü −7.79 V) > 1.1 V ✓.
  - L78M05: 7 V > 2 V ✓.

### 13.3 Isı problemi için seçenekler [hesap/öneri]

**A) En iyi seçenek:** LM1085 yerine ikinci bir LM2596'yı buck olarak kullanmak (12 → ≈4.8–5.0 V) ve ardına LC filtre koymak. BOM'da LM2596 zaten var.
- LM1085'in ≈3.1 W'ı ≈0.5–0.6 W anahtarlama kaybına iner.
- 12 V'tan çekilen akım bu kolda ≈0.5 A'den ≈0.25 A'e düşer.
- Dezavantaj: RF/clock rayına 150 kHz ripple riski. Bunu LC filtre ve AZ1117'nin PSRR'si karşılamalı.

**B) Mevcut topolojiyi koruyarak:**
- LM1085 çıkışını **≈4.8–5.0 V**'a düşürmek. Örnek: R1 = 120 Ω ile R2 = 340 Ω → 4.81 V, R2 = 360 Ω → 5.02 V. Bölücü akımı 10.4 mA'de kalır, min. yük şartı sağlanır.
  - AZ1117 RF kaybı 0.62–0.71 W'a iner, TJ @ 40 °C ≈ 102–111 °C (100 °C/W ile).
  - AZ1117'nin 0.4 A'deki dropout'u ≈1.09 V (25 °C), ≈1.13 V (−20 °C); 4.8 V girişte ≥ 0.3 V pay kalır.
- **Ancak** LM1085'in çıkışını düşürmek onun kendi kaybını artırır. Bu yüzden LM1085 önüne seri bir güç direnci eklenmeli: **Rs ≈ 8.2 Ω, ≥ 3 W** (örneğin paralel 2512 dirençler).
  - Rs kaybı 0.498 A'de ≈ 2.0 W.
  - LM1085 girişi ≈ 7.85 V, kaybı ≈ 1.4–1.5 W, TJ @ 40 °C ≈ 97–102 °C.
  - 11.4 V girişte LM1085 başlık payı 2.2–2.4 V ≥ 1.5 V ✓.
- RF rayı için **AZ1117CD (TO252)** de düşünülebilir: θJA 70 °C/W (soğutucu bakırıyla, s.4). Ancak TO252 pinout seçenekleri farklıdır (s.1).

**C) Yalnızca bakır alanını artırmak:** LM1085 için ≈3000–4500 mm² (örneğin 55×55 mm), AZ1117 RF için 100 mm²'den çok daha fazla bakır gerekir. Pratik değil.

### 13.4 Toplam 12 V giriş akımı [hesap]

| Kol | Akım |
|---|---|
| LM1085 kolu (IL + IADJ) | 0.498 A |
| L78M05 (40 mA + Id 4.5 mA) | 0.045 A |
| LM2596 (53 mA gerçek yük … 100 mA tasarım yükü) | 0.051 … 0.090 A |
| **Toplam** | **≈ 0.59 … 0.63 A** (LED'ler ve diğer yükler hariç) |

- PTC üzerindeki düşüm: Rmin 0.04 Ω ile 25 mV, R1max 0.12 Ω ile **76 mV**; kayıp ≤ 48 mW.
- **Adaptör:** ≥ 1 A sürekli önerilir. Ayrıca LM2596 başlatmasında birkaç ms süren ≈5 A darbe olabilir (s.18). Akım sınırı düşük adaptörlerde bu darbeyi bulk kapasitörler karşılamalı.

### 13.5 FSMD150-24R uygunluğu [hesap]

| Ortam | IH (derated) | IT (derated) | Yük 0.63 A için IH payı |
|---|---|---|---|
| 25 °C | 1.44 A | 2.88 A | 2.3× |
| 40 °C | 1.27 A | 2.55 A | 2.0× |
| 50 °C | 1.16 A | 2.32 A | 1.8× |
| 60 °C | 1.05 A | 2.09 A | 1.7× |
| 70 °C | 0.93 A | 1.87 A | 1.5× |
| 85 °C | 0.77 A | 1.53 A | 1.2× |

- **Normal yükte** 85 °C'ye kadar trip olmaz ✓. PTC, sıcak LM1085 ve AZ1117 bölgesinden uzağa yerleştirilmeli; yerel kart sıcaklığı ortamdan yüksek olabilir.
- **LM2596 başlatma darbesi** (≈5 A, ≥2 ms; s.18):
  - Eğri J'ye göre 5 A'de tipik trip süresi ≈ 1 s. 2–5 ms'lik bir darbe için I²t ≈ 5² × 0.005 = 0.125 A²s; bu, 5 A'de 1 s'lik trip enerjisinin (≈25 A²s) çok altında.
  - Hot-plug sırasında bulk kapasitörlerin dolma darbesi de µs–ms mertebesindedir.
  - **Nuisance trip yok ✓.**
- **Koruma sınırı:** IT = 3 A (23 °C). 1.5–3 A arasındaki aşırı yükler uzun sürede açar veya hiç açmaz. 1–2 A akım sınırlı adaptörde PTC hiç trip olmayabilir; bu durumda adaptörün kendi koruması devreye girer.

### 13.6 TVS klamp gerilimi ile mutlak maks. değerlerin karşılaştırması [hesap]

SMBJ15A: VBR 16.7–18.5 V, **VC = 24.4 V @ 24.6 A**. SMBJ13A: VC = 21.5 V @ 28 A. Gerçek adaptör geçici olaylarında akım IPP'nin çok altında kalacağından klamp gerilimi VBR'ye yakın olur.

| Eleman (12 V rayında) | Sınır | SMBJ15A (24.4 V) | SMBJ13A (21.5 V) |
|---|---|---|---|
| L78M05 | VI 35 V (s.5) | ✓ | ✓ |
| LM1085 | VIN − VOUT ≤ 29 V (s.4); başlatmada VOUT ≈ 0, yani VIN ≤ 29 V | ✓ | ✓ |
| LM2596 | Vin 45 V (s.2) ve Vin + \|Vout\| ≤ 40 V (s.18) | ✓ (24.4 / 32.5 V) | ✓ (21.5 / 29.6 V) |
| SS34 (inverting diyotu) | 40 V | ✓ (32.5 V) | ✓ (29.6 V) |
| MRW 220 µF/**25 V** (12 V rayında) | 25 V | ✓ sınırda (0.6 V pay) | ✓ (3.5 V pay) |
| **LM2596 Cin (VIN ↔ −VOUT)** | Kapasitör değeri | **≥ 35 V gerekli** (32.5 V) | ≥ 35 V gerekli (29.6 V) |
| AZ1117 | 18 V (yalnızca LM1085 kısa devre olursa 12 V görür) | Normalde maruz değil ✓ | ✓ |
| MC79M05 | −35 V (yalnızca −8 V rayında) | maruz değil ✓ | ✓ |

**Yön:** TVS unidirectional, **katot (bant) +12 V'a, anot GND'ye**; datasheet'e uygun (s.2). Ters polaritede TVS iletime geçer (IFSM 100 A) ve PTC'yi trip ettirir. Bu, PTC + TVS kombinasyonunun doğal ters polarite koruması işlevi görmesini sağlar [yorum].

### 13.7 Koruma diyotu yön kuralları

| Regülatör | Datasheet'te yazan | Bu tasarım için öneri |
|---|---|---|
| **LM1085** | Normalde gerekmez. COUT ≥ 1000 µF ve ani giriş kısa devresi varsa **1N4002: anot = VOUT, katot = VIN** (Fig.14). ADJ pini için diyot gerekmez (±25 V) (s.12) | COUT (MRW 220 µF) < 1000 µF, gerek yok |
| **AZ1117C** | **belirtilmemiş** | Genel pratik (LM317 ailesi): anot OUT, katot IN. 22 µF COUT ile gerek yok |
| **L78M05** | **belirtilmemiş** | Genel 78xx pratiği: anot OUT → katot IN (büyük COUT varsa). ±5 V sistemde **anot GND → katot +5 V OUT** yönünde Schottky (B5819W/SS14), +5 V rayının negatife çekilmesini önler [öneri] |
| **MC79M05** | COUT < 10 µF ise gerekmez. **D1: anot = Output (−5 V), katot = GND. D2: anot = Input (−8 V), katot = Output (−5 V).** MBRS140 veya eşdeğeri (s.5) | **D1 şiddetle önerilir** (+5 V'un önce geldiği başlatma sırası nedeniyle). COUT ≥ 10 µF ise D2 de eklenmeli. B5819W (40 V/1 A) veya SS14 uygun |

---

## 14. Karşılaştırmalar

### 14.1 SMBJ13A ile SMBJ15A (12 V ±%5 giriş)

| Kriter | SMBJ13A | SMBJ15A |
|---|---|---|
| VRWM | 13.0 V | 15.0 V |
| 12.6 V (+%5) için pay | **0.4 V (%3)** | **2.4 V (%16)** |
| VBR min | 14.4 V | 16.7 V |
| VC @ IPP | **21.5 V** @ 28 A | 24.4 V @ 24.6 A |
| Adaptörün yüksüz yükselmesi | Regüle SMPS adaptör ≤ 13 V kalırsa uygun. Yüksüzde 13–14.4 V'a çıkan adaptörde VRWM aşılır ve kaçak artar; > 14.4 V'ta iletim başlar, PTC trip olabilir | Yüksüz 15–16.7 V'a kadar sorunsuz |
| 25 V kapasitör marjı | Daha iyi (3.5 V) | Sınırda (0.6 V, yalnızca tam IPP'de) |

**Sonuç:** Adaptör toleransı ve yüksüz yükselme belirsizse **SMBJ15A tercih edilmeli**. 12 V rayındaki tüm kapasitörler ≥ 25 V olmalı, LM2596 Cin'i ≥ 35 V olmalı. Regülesiz (lineer, trafolu) "12 V" adaptörler yüksüzde 16–17 V'a çıkabilir; bu durumda SMBJ15A da iletime geçebilir. **Regüleli SMPS adaptör kullanılmalı** [yorum].

### 14.2 FSMD110-33R ile FSMD150-24R

| Kriter | FSMD110-33R | FSMD150-24R |
|---|---|---|
| IH / IT (23 °C) | 1.10 / 2.20 A | 1.50 / 3.00 A |
| IH @ 50 / 60 / 70 / 85 °C | 0.85 / 0.77 / 0.69 / **0.56 A** | 1.16 / 1.05 / 0.93 / 0.77 A |
| 0.63 A yük için güvenli ortam | **≈ ≤ 65 °C** (70 °C'de pay %9, 85 °C'de trip) | ≤ 85 °C ✓ |
| VMAX | **33 V** (yanlışlıkla takılan 24 V adaptörde güvenli) | 24 V (24 V adaptörde sınırda) |
| Trip hızı | 0.5 s @ 8 A (max) | 1.5 s @ 8 A (max) |
| RMIN / R1MAX | 0.06 / 0.20 Ω (0.63 A'de 38 / 126 mV) | 0.04 / 0.12 Ω (25 / 76 mV) |

**Sonuç:** Mevcut ısı yükünde (≈5 W lineer kayıp nedeniyle kart içi sıcaklık yüksek) **FSMD150-24R daha güvenli**. LM1085 ısısı §13.3'teki seçeneklerle düşürülür ve kart içi sıcaklık ≤ 60 °C'de kalırsa, FSMD110-33R daha hızlı ve daha düşük akımda koruma sağlar; ayrıca 33 V dayanımı nedeniyle tercih edilebilir.

> **Not (her iki PTC için):** PTC + TVS kombinasyonu süreğen aşırı gerilime (örneğin yanlışlıkla 24 V adaptör) karşı koruma sağlamaz. PTC trip olana kadar (2–3 A'de birkaç saniye) TVS ≈ 17–19 V × 2–3 A ≈ 40–55 W harcar. Bu güç, SMB paketinin 600 W (yalnızca 10/1000 µs darbe) ve 5 W sürekli (PM(AV)) sınırlarının çok üzerindedir, dolayısıyla TVS hasar görebilir [hesap/yorum].

---

## 15. Aksiyon listesi (öncelik sırasıyla)

1. **LM1085 ve AZ1117-RF termal tasarımını yeniden ele al.** §13.3'teki A seçeneği (buck ön-regülatör) önerilir. B seçeneği: LM1085 çıkışı ≈4.8–5.0 V + seri ≈8.2 Ω/≥3 W direnç; RF için TO252 paket. LM1085'in TAB altına via dizisi koy (s.20).
2. **LM2596 inverting yerleşimi:**
   - Tab/pin 3 = −8.12 V bakırı.
   - ON/OFF → pin 3.
   - Cin (VIN ↔ −VOUT) **≥ 35 V**; MRW 100 µF/35 V veya daha iyisi 50 V.
   - Catch diyot SS34, pin 2'ye yakın.
   - FB dirençleri IC'ye yakın.
   - İsteğe bağlı CFF ≈ 2.2–3.3 nF, 5.6 kΩ'a paralel.
   - Başlatma darbesi için UVLO veya gecikmeli başlatma devresi düşün (Fig.27/29, s.20).
3. **LM2596 Cout:** düşük ESR'li ≥ 220 µF (MRW 220 µF/25 V uygun; ESR > 0.05 Ω). Ardından KCD43 veya SRI1004 + 100 µF ∥ 100 nF post-filtre. KCD43'ü RF hatlarından uzak tut.
4. **MC79M05:** footprint'te pin 1 = GND, pin 2 = IN (tab), pin 3 = OUT. D1 Schottky ekle (anot −5 V, katot GND). COUT ≥ 10 µF ise D2 de ekle. 0 °C altında çalışma gerekiyorsa B-grade (MC79M05BDTRKG) seç.
5. **L78M05:** +5 V çıkışa Schottky ekle (anot GND, katot +5 V). CI = 0.33 µF, CO = 0.1 µF.
6. **AZ1117 çıkışları:** ≥ 10 µF ve ESR < 20 Ω (JCS 22 µF/16 V + MLCC). JCS 10 µF/50 V tek başına sınırda.
7. **Yeşil LED'i 5 V rayından sür.**
8. **SMA:** 1.6 mm kart ile 1.7±0.2 mm yuva uyumunu numuneyle doğrula. Pad ve cut-back tasarımını stackup'a göre yap.
9. **Tact switch:** iç bağlı pin çiftlerini (1-2, 3-4) footprint'te doğru eşle. Fiziksel numaralandırmayı ölçerek teyit et.

---

## 16. BOM ile datasheet arasındaki uyumsuzluklar

| BOM satırı | Klasördeki PDF | Not |
|---|---|---|
| SS14-MD (Microdiode) | SS32…SS3200 (yalnızca 3 A serisi) | **SS14 verisi yok**, ayrı datasheet gerekli |
| SMBJ15A-HT (**Hottech**) | YAGEO SMBJ | JEDEC değerleri muhtemelen aynı; doğrulanmalı |
| SMBJ13A/TR7 (YAGEO) | YAGEO SMBJ | ✓ |
| B5819W (Hottech) | **1N5819W** (Hottech, marking SL) | İsim farklı; aynı parça olduğu doğrulanmalı |
| LM2596S-ADJ (direnc.net, parça no yok, URL'de "173khz") | onsemi LM2596 (150 kHz) | Farklı üretici ve frekans olabilir; LC ve bobin hesabı 150 kHz'e göre yapıldı |
| SMA EDGE 180° (rfmarket, parça no yok) | Kinghelm KH-SMA-KE8-G | Ölçüler doğrulanmalı |
| FSMD110-33R / FSMD150-24R | **klasörde yok** | Web'den alınan Fuzetec PQ04-01ER B1 kullanıldı |
| JCS1H100M063054 / JCS1C220M040054 | JCS serisi (aynı PDF iki klasörde) | Kılıf BOM kodundan çözüldü: 6.3×5.4 ve 4×5.4 |

---

## Kaynaklar

- Klasördeki datasheet'ler (yukarıda dosya yolları verildi).
- Fuzetec FSMD1812 Series, PQ04-01ER Version B1 (2017/9/13): https://static.chipdip.ru/lib/861/DOC012861961.pdf
- LCSC FSMD110-33R ürün sayfası: https://www.lcsc.com/product-detail/C181347.html
- BOM: `excel_ozet.txt` (parça numaraları ve kılıf kodları)
