# ETS-2G — 2 GHz eşdeğer zamanlı örnekleme osiloskobu

Tek kanal, LMH7322 latch'li karşılaştırıcı örnekleyici + 12-bit eşik taraması, SY100EP195V programlanabilir gecikme hattı (≈ 8.5 ps/adım), Si53361 saat dağıtımı, PIC16F1939. 2 katman FR-4, 160 × 120 mm.
Tasarım, kullanıcının kendi şeması (`sampling/SCH_Schematic1_2026-12-04.pdf`) temel alınarak düzeltildi. Tüm değişiklikler ve gerekçeleri: [`sampling/DUZELTME_RAPORU.md`](sampling/DUZELTME_RAPORU.md).

## İçerik
| Klasör | İçerik |
|---|---|
| `public/` | Web uygulaması: tıklanabilir şema, PCB, hesaplar, simülasyon, doğrulama, rapor (`npm start` → http://localhost:5173) |
| `public/js/design/` | Tasarımın tek kaynağı (`design.js`), hesaplar, kontroller |
| `tools/` | Derleme / doğrulama zinciri (KiCad dışa aktarım, PCB yerleşim + yönlendirme, rapor) |
| `export/` | Üretilmiş dosyalar: EasyEDA Pro (`ETS-2G.epro`), KiCad proje zip'i, Gerber, BOM, dizgi, 3B (STEP/GLB) |
| `sampling/` | Kaynaklar: kullanıcı şeması (PDF), malzeme listesi (Excel), notlar, datasheet'ler, analizler |
| `arsiv/` | Önceki (v1) tasarımın yedeği |
| `claude-oturum/` | Claude Code sohbet geçmişi + proje belleği (başka PC'de devam etmek için) |

## Başka bir bilgisayarda kurulum
**Tek komut** (PowerShell; klasör yolunu kendinize göre yazın). Klasörün içine indirir, araçları kurar, Claude sohbetini tanıtır (sonra açık Claude'da /resume):
```powershell
$env:ETS2G_HEDEF="C:\Users\emreb\OneDrive\Masaüstü\proje"; irm https://raw.githubusercontent.com/M3hm3tKaya/sampling-osiloskop/main/yeni-pc.ps1 | iex
```
Elle kurulum:
1. Gerekenler: **Git**, **Node.js 20+**, **KiCad 10** (varsayılan kullanıcı kurulumu; 3D modeller seçili). İsteğe bağlı: **EasyEDA Pro**, **Claude Code**.
2. Repoyu klonlayın:
   ```powershell
   git clone https://github.com/M3hm3tKaya/sampling-osiloskop.git D:\CODE-PROJECTS\sampling_osiloskop
   cd D:\CODE-PROJECTS\sampling_osiloskop
   powershell -ExecutionPolicy Bypass -File kurulum.ps1
   ```
   `kurulum.ps1` repoda olmayan büyük araçları indirir (Freerouting 2.6.0, taşınabilir JDK 25) ve Node/KiCad'i denetler. KiCad başka bir klasördeyse `KICAD_DIR` ortam değişkenini ayarlayın.
3. Çalıştırın: `npm start` (web) · `npm run all` (tüm zincir, mevcut yönlendirmeyle) · `npm run all:route` (yeniden yönlendirme dahil).

## Claude Code sohbetine devam etmek
```powershell
node claude-oturum/oturum.mjs ice      # sohbet geçmişi + belleği bu PC'nin ~/.claude klasörüne kurar
claude --resume                         # listeden oturumu seçin
```
Proje talimatları `CLAUDE.md`'de; oturum içe aktarılmasa da yeni bir Claude oturumu bunları otomatik okur.
Bu PC'de sohbet ilerledikten sonra geçmişi güncellemek için (ilk bilgisayarda): `node claude-oturum/oturum.mjs disa`, ardından `git add -A && git commit -m "oturum güncellendi" && git push`.
Not: dışa aktarımda e-posta adresleri maskelenir; sohbet dosyası yerel klasör yollarını içerir. `sampling/sampling_datasheets/` içindeki datasheet'ler üreticilerin telifli belgeleridir; repo kalıcı olarak herkese açık kalacaksa bu klasörü çıkarıp yalnız bağlantılarını bırakmak daha doğru olur.

## Doğrulama durumu (son derleme)
19/19 adım başarılı: tasarım kontrolleri 0 hata · KiCad ERC 0 · KiCad netlisti ↔ tasarım birebir (105 net, 551 pin) · KiCad DRC 0 hata / 0 uyarı / 0 bağlantısız / şema eşliği 0 · EasyEDA Pro dönüştürme 0 hata.
