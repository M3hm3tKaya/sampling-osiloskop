---
name: ets2g-project-structure
description: "ETS-2G proje mimarisi — tek doğruluk kaynağı design.js, doğrulama/üretim zinciri, 3 geçişli PCB yönlendirme, araç yolları, bilinen tuzaklar (rev2)"
metadata:
  node_type: memory
  type: project
  originSessionId: cebea320-f4ca-4f43-98e2-51e534cac539
  modified: 2026-12-04T22:39:10.794Z
---

- rev2 (2026-12-04/05): kullanıcının kendi şeması (sampling/SCH_Schematic1_2026-12-04.pdf) temel alındı; ref numaraları kullanıcınınki. design.js her parçada `was`/`chg`, kaldırılanlar `REMOVED`; tools/make-report.mjs → sampling/ + export/DUZELTME_RAPORU.md. Eski tasarım arsiv/v1_onceki_tasarim/.
- Tek doğruluk kaynağı: public/js/design/design.js (bileşen+net); library.js (pinler); analysis.js (güç, zamanlama, resistorPower: her direnç için en kötü durum kuralı — yeni direnç eklenirse kural yazılmazsa R-PWR hata verir); tools/lib/fpmap.mjs ayak izi haritasının tek kaynağı.
- Zincir: `npm run all` (yönlendirmesiz, mevcut SES) / `npm run all:route` (Freerouting P→A→B, ~10 dk). Web: `npm start` → localhost:5173.
- PCB: tools/pcb/build_pcb.py (+placement.py, MODEL_SUBST: KiCad'de STEP'i olmayan ayak izlerine benzer model) → route_pcb.py prep/lockP/prep2/finish → repair_route.py (A*: poligon tam iz yasağı, hedef kümenin bakırına ilk temasta durur, tek IC pedi için kaçış saplaması, GND dışı dökümler sözde ped).
- Parmak izi (prep_hash): ped konum+net ve kilitli izler; tek pedli `unconnected-*` NC netleri yok sayılır. Ped BOYUTU ve 3B model yolu izde yok → bunları değiştirmek yeniden yönlendirme gerektirmez.
- Tuzaklar: (1) ayak izinde Edge.Cuts çizgisi → KiCad modal "Board outline is malformed" diyaloğu, python sonsuza dek bekler (Get-Process MainWindowTitle ile teşhis). (2) PCB_VIA.GetWidth() katmansız assert → modal diyalog; GetWidth(pcbnew.F_Cu) kullan. (3) `for m in fp.Models()` kopya döndürür; indeksle değiştir. (4) Freerouting ECL geçişi köşe pinlerini kapatabilir → kritik besleme bağlantılarını prep'te kilitle (U18 pin 1). (5) Python heredoc'ta JS düzenlerken kaçış karışır → Edit aracını kullan.
- KiCad ayak izlerini UUID sırasıyla saklar → sıra-bağımlı adımlarda referansa göre sırala. pcb.json ped w/h yerel; kart eksenine hizalı için bw/bh.
- Araç yolları: KiCad %LOCALAPPDATA%/Programs/KiCad/10.0 (veya KICAD_DIR ortam değişkeni; kod bu ikisinden okur, 3dmodels kurulu olmalı). Freerouting 2.6.0 jar + taşınabilir JDK 25 (tools/bin, tools/jdk) repoda yok → yeni PC'de `kurulum.ps1` indirir.
- Taşınma: GitHub'da özel repo (README'de bağlantı). Sohbet geçmişi + bellek `claude-oturum/` içinde (`node claude-oturum/oturum.mjs disa` bu PC'de güncelle, `... ice` yeni PC'de kur; e-posta maskelenir).
- EasyEDA Pro 4.1.123 (HALF_OFFLINE, oturum açılmamış): CLI `easyeda-pro.exe open --headless true` / `invoke --code-file … --ext-uuid eda`; API ad alanı küçük harf (eda.dmt_Project, eda.lib_3DModel, eda.sys_FileSystem). readFileFromFileSystem yalnız EDA klasörü (OneDrive/Belgeler/EasyEDA-Pro) içinde okur. lib_3DModel.create yarı çevrimdışında boş döner (kişisel kütüphane yok). KiCad içe aktarıcısı 3B modelin yalnız başlığını alır (parse3DModel). Yeni projeler OneDrive'daki EasyEDA-Pro/projects'e eprj3 klasörü olarak yazılır — deney sonrası temizle.
- EasyEDA dönüştürme testi: chameleon/<sürüm>/js/convert-node-server.js `--cmd conversion` (build-all her derlemede, export/ETS-2G.epro).
Bkz. [[user-profile]].
