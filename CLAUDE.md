# ETS-2G — 2 GHz eşdeğer zamanlı örnekleme osiloskobu (Claude Code proje talimatları)

## Dil ve çalışma tarzı
- Tüm yanıtlar **Türkçe**. Kullanıcı RF/donanım tasarımcısı; maksimum titizlik ve her değişiklikten sonra doğrulama istiyor.
- Tasarım kararlarını datasheet değerleriyle (sayfa numaralı, `sampling/analiz/*.md`) gerekçelendir. Kullanıcı gerekli araçları kurma yetkisi verdi.

## Mimari (rev2 — kullanıcının kendi şeması temel)
- Kaynak şema: `sampling/SCH_Schematic1_2026-12-04.pdf`; parça listesi `sampling/Malzeme_Listesi-v2.xlsx` (kırmızı satırlar kullanılmaz); notlar `sampling/OPA141AIDR.txt`; datasheet'ler `sampling/sampling_datasheets/`.
- **Tek doğruluk kaynağı:** `public/js/design/design.js` (bileşen + net; her parçada kullanıcı şemasına göre `was`/`chg`, kaldırılanlar `REMOVED`). Pinler `library.js`, semboller `symbols.js`, şema yerleşimi `schematic.js`, ayak izi haritası `tools/lib/fpmap.mjs`.
- Hesaplar `public/js/design/analysis.js` (güç/termal, sıralı ETS zamanlaması, eşik döngüsü, zayıflatıcı, `resistorPower` — her direnç için en kötü durum kuralı; yeni direnç eklenirse kural yaz, yoksa R-PWR kontrolü hata verir). Kontroller `checks.js`, PCB kontrolleri `pcb-check.js`.
- PCB: `tools/pcb/build_pcb.py` (+`placement.py`) → `route_pcb.py` prep / lockP / prep2 / finish → `repair_route.py`.

## Komutlar
- `npm start` → http://localhost:5173 (şema, PCB, hesaplar, simülasyon, doğrulama, rapor, dışa aktarma)
- `npm run all` → kontroller → KiCad şema/ERC/netlist karşılaştırma → PCB → DRC → Gerber → 3B (STEP/GLB/görüntü) → EasyEDA dönüştürme testi (mevcut yönlendirmeyle)
- `npm run all:route` → aynısı + Freerouting P/A/B (yerleşim veya ön-yönlendirme değiştiyse; ~10 dk)
- `node tools/make-report.mjs` → `sampling/DUZELTME_RAPORU.md` + `export/DUZELTME_RAPORU.md`
- Yeni PC: `kurulum.ps1` (Freerouting + JDK indirir, Node/KiCad denetler); sohbet geçmişi: `node claude-oturum/oturum.mjs ice`

## Bilinen tuzaklar
- Ayak izinde Edge.Cuts çizgisi → KiCad modal "Board outline is malformed" diyaloğu açar, Python sonsuza dek bekler. `PCB_VIA.GetWidth()` katmansız çağrılırsa assert diyaloğu → `GetWidth(pcbnew.F_Cu)`.
- `for m in fp.Models()` kopya döndürür; değiştirmek için indeksle eriş.
- Parmak izi (`export/pcb/prep_hash.txt` ↔ `routed_hash.txt`): ped konum+net ve kilitli izler. Ped boyutu / 3B model yolu değişikliği yeniden yönlendirme gerektirmez; yerleşim veya ön-yönlendirme değişikliği gerektirir.
- Python heredoc ile JS/regex düzenlerken kaçışlar bozuluyor (`\b` → geri-silme karakteri) → Edit aracını kullan.
- EasyEDA Pro (yarı çevrimdışı, oturum açılmamış): KiCad içe aktarıcısı 3B modelin yalnız adını alır; `lib_3DModel.create` çalışmaz. Kullanıcı modelleri EasyEDA'da Tools → 3D Model Manager ile atar (`export/EasyEDA_3B_model_tablosu.md`).
