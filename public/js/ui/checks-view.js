// Doğrulama sayfası — tasarım kontrolleri + bağımsız KiCad doğrulamaları
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const view = {
  async mount(el, app) {
    this.app = app;
    const ch = app.checks || (await app.refreshChecks());
    let ver = null;
    try { const r = await fetch('export/verification.json', { cache: 'no-store' }); if (r.ok) ver = await r.json(); } catch { /* yok */ }
    const s = ch.summary;
    const cats = [...new Set(ch.results.map((r) => r.cat))];
    el.innerHTML = `<div class="doc"><div class="doc-inner">
      <h2>Doğrulama</h2><div class="sub">Tasarım her değişiklikte baştan sona yeniden kontrol edilir: elektriksel kurallar, seviye uyumu, güç/termal, zamanlama, RF sonlandırma, PCB kuralları ve bağımsız KiCad araç zinciri.</div>
      <div class="grid g4">
        <div class="card stat"><span class="u">Başarılı</span><span class="v" style="color:var(--ok)">${s.ok}</span></div>
        <div class="card stat"><span class="u">Uyarı</span><span class="v" style="color:var(--warn)">${s.warn}</span></div>
        <div class="card stat"><span class="u">Hata</span><span class="v" style="color:var(--err)">${s.err}</span></div>
        <div class="card stat"><span class="u">Bilgi</span><span class="v" style="color:var(--accent)">${s.info}</span></div>
      </div>
      <h3>Bağımsız araç zinciri (KiCad 10 · kicad-cli)</h3>
      <div class="card">${ver ? `<table class="data"><tr><th>Kontrol</th><th>Sonuç</th><th>Ayrıntı</th></tr>${ver.items.map((v) => `<tr><td>${esc(v.name)}</td><td><span class="badge ${v.ok ? 'ok' : 'err'}">${v.ok ? 'GEÇTİ' : 'KALDI'}</span></td><td class="m">${esc(v.detail)}</td></tr>`).join('')}</table><div class="lbl" style="margin-top:6px">Oluşturma: ${esc(ver.time)} · <code>npm run all</code> ile yeniden üretilir.</div>` : '<p style="color:var(--muted)">Henüz üretilmedi — <code>npm run all</code>.</p>'}</div>
      <h3>Tüm kontroller</h3>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <select id="fStat"><option value="">Tüm durumlar</option><option value="err">Hata</option><option value="warn">Uyarı</option><option value="ok">Başarılı</option><option value="info">Bilgi</option></select>
        <select id="fCat"><option value="">Tüm kategoriler</option>${cats.map((c) => `<option>${esc(c)}</option>`).join('')}</select>
        <input id="fTxt" placeholder="Ara…" style="width:220px">
      </div>
      <div class="card" style="padding:0" id="chkList"></div></div></div>`;
    const render = () => {
      const st = el.querySelector('#fStat').value, ct = el.querySelector('#fCat').value, q = el.querySelector('#fTxt').value.toLowerCase();
      const rows = ch.results.filter((r) => (!st || r.status === st) && (!ct || r.cat === ct) && (!q || (r.title + r.detail + r.id).toLowerCase().includes(q)));
      el.querySelector('#chkList').innerHTML = rows.map((r, i) => `<div class="checkrow" data-i="${ch.results.indexOf(r)}"><div><span class="badge ${r.status}">${{ ok: 'OK', warn: 'UYARI', err: 'HATA', info: 'BİLGİ' }[r.status]}</span></div><div class="c">${esc(r.cat)}<br><small style="font-family:var(--mono)">${esc(r.id)}</small></div><div class="d"><b>${esc(r.title)}</b><small>${esc(r.detail)}</small></div></div>`).join('') || '<div style="padding:16px;color:var(--muted)">Eşleşen kontrol yok.</div>';
      el.querySelectorAll('.checkrow').forEach((d) => (d.onclick = () => { const r = ch.results[+d.dataset.i]; const sel = r.nets?.length ? { type: 'net', id: r.nets[0] } : r.refs?.length ? { type: 'comp', id: r.refs[0] } : null; if (sel) app.goto(r.cat === 'PCB' ? 'pcb' : 'schematic', sel); }));
    };
    el.querySelectorAll('#fStat,#fCat,#fTxt').forEach((x) => (x.oninput = render));
    render();
  },
};
export default view;
