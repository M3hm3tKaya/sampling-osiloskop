// Dışa aktarım: EasyEDA Pro / KiCad dosyaları, üretim çıktıları, doğrulama
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const FILES = [
  ['ETS-2G.epro', 'EasyEDA Pro projesi (doğrudan açılır)', 'EasyEDA Pro içe aktarma motoruyla (chameleon) dönüştürüldü ve doğrulandı: 0 hata, parça/via/iz sayıları kartla birebir. EasyEDA Pro: Dosya → Aç.'],
  ['ETS-2G_EasyEDA_KiCad_proje.zip', 'EasyEDA Pro / KiCad proje paketi', 'Şema (.kicad_sch), PCB (.kicad_pcb), sembol + footprint kütüphanesi, proje dosyası — EasyEDA Pro: Dosya → İçe Aktar → KiCad → bu zip'],
  ['ETS-2G.kicad_sch', 'Şema (KiCad 6 biçimi)', 'EasyEDA Pro ve KiCad 6–10 açar. Tek sayfa, 6 bölüm.'],
  ['ETS-2G.kicad_pcb', 'PCB (KiCad biçimi)', 'Yerleşim + iz + via + GND dökümü. EasyEDA Pro ile içe aktarılabilir.'],
  ['ETS2G.kicad_sym', 'Sembol kütüphanesi', 'Projedeki tüm özel semboller.'],
  ['ETS-2G_sema.pdf', 'Şema PDF', 'kicad-cli ile üretilmiş baskıya hazır şema.'],
  ['ETS-2G_gerber.zip', 'Gerber + delik (üretim)', 'JLCPCB/PCBWay için 2 katman, 1.6 mm FR-4.'],
  ['ETS-2G_BOM.csv', 'BOM (CSV)', 'Malzeme listesi.'],
  ['ETS-2G_pos.csv', 'Dizgi (pick-and-place) dosyası', 'Üst yüz bileşen koordinatları.'],
  ['ETS-2G_3B.step', '3B kart (STEP, KiCad modelleriyle)', 'Tüm bileşen gövdeleri, serigrafi ve maske dahil. FreeCAD, Fusion 360, SolidWorks açar. Muhafaza tasarımı için.'],
  ['ETS-2G_3B.glb', '3B kart (GLB)', 'Windows "3D Görüntüleyici" veya tarayıcıda doğrudan açılır.'],
  ['EasyEDA_3B_model_tablosu.md', 'EasyEDA 3B model eşleştirme tablosu', 'Her ayak izi için adet, referanslar, KiCad modeli ve EasyEDA kütüphanesinde arama önerisi.'],
  ['DUZELTME_RAPORU.md', 'Şema düzeltme raporu', 'Değişen/yeni/kaldırılan parçalar, kritik hatalar, alternatif parçalar, hesaplar.'],
  ['ETS-2G.net', 'KiCad netlist', 'kicad-cli tarafından şemadan çıkarılan netlist (doğrulama girdisi).'],
  ['erc.rpt', 'ERC raporu', 'KiCad elektriksel kural kontrolü.'],
  ['drc.json', 'DRC raporu', 'KiCad tasarım kuralı kontrolü (bölge yeniden doldurularak, şema eşliği dahil).'],
];
const view = {
  async mount(el, app) {
    let ver = null;
    try { const r = await fetch('export/verification.json', { cache: 'no-store' }); if (r.ok) ver = await r.json(); } catch { /* */ }
    const avail = ver?.files || [];
    el.innerHTML = `<div class="doc"><div class="doc-inner">
      <h2>Dışa aktar — EasyEDA Pro / KiCad / üretim</h2>
      <div class="sub">Tüm çıktılar bu sayfadaki tasarım verisinden üretilir ve KiCad 10 araçlarıyla bağımsız olarak doğrulanır.</div>
      <div class="grid g2">
        <div class="card"><h3>EasyEDA Pro'da açma</h3><ol>
          <li><b>En kolay yol:</b> EasyEDA Pro'da <b>Dosya → Aç</b> ile <code>export/ETS-2G.epro</code> dosyasını açın. Bu dosya EasyEDA Pro'nun kendi dönüştürücüsüyle üretildi ve her derlemede otomatik sınanıyor.</li>
          <li><b>KiCad içe aktarma ile:</b> <b>Dosya → İçe Aktar → KiCad</b> → dosya seçiminde <code>export/ETS-2G_EasyEDA_KiCad_proje.zip</code> dosyasını seçin. Zip içinde şema + PCB + proje + kütüphaneler birlikte durur. EasyEDA'nın belgesi de tek tek dosya yerine KiCad proje zip'ini öneriyor.</li>
          <li>Yalnız tek bir belge istiyorsanız <code>ETS-2G.kicad_sch</code> (şema) veya <code>ETS-2G.kicad_pcb</code> (kart) dosyası da tek başına seçilebilir.</li>
          <li>EasyEDA bakır dökümleri içe aktarırken yeniden hesaplar; açtıktan sonra dökümleri <b>yeniden doldurup</b> kendi <b>DRC</b>'sini çalıştırın.</li></ol>
          <div class="note">KiCad 10 da kuruldu: <code>.kicad_pro</code> dosyasını doğrudan açabilirsiniz.</div></div>
        <div class="card"><h3>3B modeller EasyEDA'da neden görünmedi?</h3>
          <p><b>Sizin hatanız değil, atlanan bir klasör de yok.</b> KiCad 3B modelleri projede değil, KiCad'in kurulum klasöründe (<code>3dmodels/*.step</code>, 3.2 GB) durur. Ayak izi yalnız dosya yolunu tutar. EasyEDA Pro'nun KiCad içe aktarıcısı da bu yoldan yalnız <b>model adını</b> alır; dönüştürücü kodunda <code>parse3DModel</code> başlık + ofset okuyup geometrisi boş bir model kaydı oluşturuyor. EasyEDA'da 3B gövdeler ise proje dosyasında değil, kütüphanede (çevrimiçi sistem kütüphanesi / oturum açılmış kişisel kütüphane) durur ve bileşene UUID ile bağlanır.</p>
          <p>EasyEDA'nın kendi API'siyle otomatik eklemeyi de denedim. Yarı çevrimdışı modda ve oturum açılmadan <code>lib_3DModel.create</code> model oluşturmuyor; kişisel kütüphane yok. Modunuzu ya da hesabınızı sizin yerinize değiştirmedim.</p>
          <ol><li><b>EasyEDA'da:</b> PCB editörü → <b>Tools → 3D Model Manager</b>. <code>EasyEDA_3B_model_tablosu.md</code>'deki her ayak izi tipi için kütüphanede arayıp atayın (tek tip için atama, o tipteki tüm parçalara uygulanır). Sonra <b>View → 3D Preview</b>.</li>
          <li><b>KiCad modelleriyle hazır 3B:</b> <code>ETS-2G_3B.step</code> / <code>ETS-2G_3B.glb</code> (bu sayfadan indirilebilir) ve Genel Bakış'taki görüntüler. KiCad'de <code>ETS-2G.kicad_pro</code> → <b>Görünüm → 3B Görüntüleyici</b>.</li></ol></div>
        <div class="card"><h3>Doğrulama özeti</h3>${ver ? ver.items.map((v) => `<div style="display:flex;gap:8px;align-items:flex-start;margin:6px 0"><span class="badge ${v.ok ? 'ok' : 'err'}">${v.ok ? '✓' : '✗'}</span><div><b>${esc(v.name)}</b><br><small style="color:var(--muted);font-family:var(--mono)">${esc(v.detail)}</small></div></div>`).join('') : '<p style="color:var(--muted)">npm run all çalıştırılmadı.</p>'}</div>
      </div>
      <h3>Dosyalar</h3>
      <div class="card" style="padding:0"><table class="data"><tr><th>Dosya</th><th>İçerik</th><th>Not</th><th></th></tr>
      ${FILES.map(([f, t, n]) => { const ok = avail.includes(f); return `<tr><td class="m">${f}</td><td>${t}</td><td style="font-size:12.5px;color:var(--muted)">${n}</td><td>${ok ? `<a class="btn" href="export/${f}" download>⬇ İndir</a>` : '<span class="badge warn">yok</span>'}</td></tr>`; }).join('')}</table></div>
      <h3>Yeniden üretim</h3><div class="mathline">npm run all        # şema → KiCad → ERC/netlist karşılaştırma → PCB → DRC → üretim çıktıları
npm run verify     # yalnız tasarım kontrolleri
npm start          # bu sayfayı http://localhost:5173 adresinde sunar</div>
    </div></div>`;
  },
};
export default view;
