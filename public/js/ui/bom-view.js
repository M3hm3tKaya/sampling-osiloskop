// BOM — malzeme listesi (gruplu) + CSV
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const view = {
  mount(el, app) {
    const { COMPONENTS, LIB, SHEETS } = app.design;
    const groups = new Map();
    for (const c of COMPONENTS) {
      if (LIB[c.part].kind === 'mech') continue;
      const k = [c.part, c.value, c.fp, c.mpn || ''].join('|');
      if (!groups.has(k)) groups.set(k, { ...c, refs: [] });
      groups.get(k).refs.push(c.ref);
    }
    const rows = [...groups.values()].sort((a, b) => a.refs[0].localeCompare(b.refs[0], 'tr', { numeric: true }));
    const dnp = COMPONENTS.filter((c) => c.dnp).length;
    const csv = ['Miktar;Referanslar;Değer;Kılıf;Önerilen parça;Anma;Açıklama', ...rows.map((r) => [r.refs.length, r.refs.join(' '), r.value, r.fp, r.mpn || '', r.rating || '', (r.desc || '').replace(/;/g, ',')].join(';'))].join('\n');
    el.innerHTML = `<div class="doc"><div class="doc-inner">
      <h2>Malzeme listesi (BOM)</h2><div class="sub">${COMPONENTS.length} referans · ${rows.length} farklı kalem · ${dnp} DNP · mekanik (montaj delikleri) hariç</div>
      <div style="display:flex;gap:8px;margin-bottom:12px"><button class="btn primary" id="csv">⬇ CSV indir</button><input id="q" placeholder="Filtre…" style="width:240px"></div>
      <div class="card" style="padding:0;overflow:auto;max-height:calc(100vh - 260px)"><table class="data" id="bt"><tr><th>#</th><th>Adet</th><th>Referanslar</th><th>Değer</th><th>Kılıf</th><th>Önerilen parça</th><th>Anma değerleri</th><th>Görev</th></tr>
      ${rows.map((r, i) => `<tr data-s="${esc((r.refs.join(' ') + r.value + r.mpn + r.desc).toLowerCase())}"><td class="m">${i + 1}</td><td class="m"><b>${r.refs.length}</b></td><td class="m" style="max-width:200px">${r.refs.map((x) => `<span class="netchip" data-ref="${x}">${x}</span>`).join(' ')}</td><td class="m">${esc(r.value)}</td><td class="m">${esc(r.fp)}</td><td>${esc(r.mpn || '—')}</td><td style="font-size:12px;color:var(--muted)">${esc(r.rating || '')}</td><td style="font-size:12.5px">${esc((r.desc || '').slice(0, 140))}</td></tr>`).join('')}</table></div></div></div>`;
    el.querySelector('#csv').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'ETS-2G_BOM.csv'; a.click(); };
    el.querySelector('#q').oninput = (e) => { const q = e.target.value.toLowerCase(); el.querySelectorAll('#bt tr[data-s]').forEach((tr) => (tr.style.display = tr.dataset.s.includes(q) ? '' : 'none')); };
    el.querySelectorAll('[data-ref]').forEach((x) => (x.onclick = () => app.goto('schematic', { type: 'comp', id: x.dataset.ref })));
  },
};
export default view;
