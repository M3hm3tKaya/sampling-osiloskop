# -*- coding: utf-8 -*-
# ETS-2G yönlendirme: prep (ön-yönlendirme + fanout + DSN) → [Freerouting] → finish (SES + döküm + dikiş + JSON)
import pcbnew, json, os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_pcb import ROOT, OX, OY, BW, BH, mm, V, L, PCB_PATH, export_json

DSN = os.path.join(ROOT, 'export', 'pcb', 'ETS-2G.dsn')
SES = os.path.join(ROOT, 'export', 'pcb', 'ETS-2G.ses')
PREP = os.path.join(ROOT, 'export', 'pcb', 'ETS-2G_prep.kicad_pcb')
VIA_D, VIA_DR = 0.6, 0.3
CLR = 0.2

def load(path):
    return pcbnew.LoadBoard(path)

def net(b, name): return b.FindNet(name)

def add_track(b, n, pts, w, layer=pcbnew.F_Cu, lock=True):
    for (x1, y1), (x2, y2) in zip(pts[:-1], pts[1:]):
        t = pcbnew.PCB_TRACK(b); t.SetStart(V(x1, y1)); t.SetEnd(V(x2, y2)); t.SetWidth(mm(w)); t.SetLayer(layer); t.SetNet(n); t.SetLocked(lock); b.Add(t)

def add_via(b, n, x, y, d=VIA_D, dr=VIA_DR, lock=True):
    v = pcbnew.PCB_VIA(b); v.SetPosition(V(x, y)); v.SetViaType(pcbnew.VIATYPE_THROUGH)
    try: v.SetWidth(pcbnew.F_Cu, mm(d))
    except TypeError: v.SetWidth(mm(d))
    v.SetDrill(mm(dr)); v.SetNet(n); v.SetLocked(lock); b.Add(v); return v

def pad(b, ref, num):
    fp = b.FindFootprintByReference(ref)
    return [p for p in fp.Pads() if p.GetNumber() == str(num)][0]

def pxy(p): return L(p.GetPosition())

# --------------------------------------------------------------------- engel geometrisi (hızlı kontrol)
def pad_rect(p):
    bb = p.GetBoundingBox()
    return (pcbnew.ToMM(bb.GetLeft()) - OX, pcbnew.ToMM(bb.GetTop()) - OY, pcbnew.ToMM(bb.GetRight()) - OX, pcbnew.ToMM(bb.GetBottom()) - OY)

def rect_circle_dist(r, x, y):
    dx = max(r[0] - x, 0, x - r[2]); dy = max(r[1] - y, 0, y - r[3]); return math.hypot(dx, dy)

def seg_pt(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay; Ln = vx * vx + vy * vy
    t = 0 if Ln == 0 else max(0, min(1, ((px - ax) * vx + (py - ay) * vy) / Ln))
    return math.hypot(px - ax - t * vx, py - ay - t * vy)

class Obst:
    def __init__(self, b):
        self.pads = []
        for fp in b.GetFootprints():
            for p in fp.Pads():
                self.pads.append((pad_rect(p), p.GetNetname(), p.IsOnLayer(pcbnew.F_Cu), p.IsOnLayer(pcbnew.B_Cu), p.GetDrillSize().x > 0))
        self.tracks = []; self.vias = []
        for t in b.GetTracks():
            if isinstance(t, pcbnew.PCB_VIA): x, y = L(t.GetPosition()); self.vias.append((x, y, pcbnew.ToMM(t.GetWidth(pcbnew.F_Cu)) / 2, t.GetNetname()))
            else: a, c = L(t.GetStart()), L(t.GetEnd()); self.tracks.append((a, c, pcbnew.ToMM(t.GetWidth()) / 2, t.GetNetname(), t.GetLayer()))
        self.holes = []
        for fp in b.GetFootprints():
            for p in fp.Pads():
                if p.GetDrillSize().x > 0: x, y = pxy(p); self.holes.append((x, y, pcbnew.ToMM(p.GetDrillSize().x) / 2))
    def local(self, x, y, R=6.0):
        """(x, y) çevresindeki engellerle hafif kopya — fanout döngüsünü O(N²)'den kurtarır."""
        o = Obst.__new__(Obst)
        o.pads = [q for q in self.pads if rect_circle_dist(q[0], x, y) < R]
        o.tracks = [t for t in self.tracks if seg_pt(x, y, t[0][0], t[0][1], t[1][0], t[1][1]) < R]
        o.vias = [v for v in self.vias if math.hypot(v[0] - x, v[1] - y) < R]
        o.holes = [h for h in self.holes if math.hypot(h[0] - x, h[1] - y) < R]
        o.parent = self
        return o
    def via_ok(self, x, y, netname, r=VIA_D / 2, clr=CLR):
        if x < 1 or y < 1 or x > BW - 1 or y > BH - 1: return False
        for rect, n, f, bk, th in self.pads:
            if n != netname or th:
                if rect_circle_dist(rect, x, y) < r + clr + (0.05 if n == netname else 0): return False
        for (a, c, hw, n, lay) in self.tracks:
            if n != netname and seg_pt(x, y, a[0], a[1], c[0], c[1]) < r + hw + clr: return False
        for (vx, vy, vr, n) in self.vias:
            if math.hypot(vx - x, vy - y) < r + vr + (clr if n != netname else 0.25): return False
        for (hx, hy, hr) in self.holes:
            if math.hypot(hx - x, hy - y) < hr + VIA_DR / 2 + 0.3: return False
        return True
    def seg_ok(self, a, c, hw, netname, layerF=True, clr=CLR):
        for rect, n, f, bk, th in self.pads:
            if n == netname or not (f if layerF else bk): continue
            # dikdörtgen-doğru uzaklığı (örnekleme)
            for i in range(11):
                t = i / 10; x = a[0] + (c[0] - a[0]) * t; y = a[1] + (c[1] - a[1]) * t
                if rect_circle_dist(rect, x, y) < hw + clr: return False
        for (p, q, hw2, n, lay) in self.tracks:
            if n == netname or (lay == pcbnew.F_Cu) != layerF: continue
            for i in range(11):
                t = i / 10; x = a[0] + (c[0] - a[0]) * t; y = a[1] + (c[1] - a[1]) * t
                if seg_pt(x, y, p[0], p[1], q[0], q[1]) < hw + hw2 + clr: return False
        return True

# --------------------------------------------------------------------- PREP

# --------------------------------------------------------------------- DSN: sınıf katman kısıtı
def dsn_use_layer(path, cls, layer='F.Cu'):
    """Specctra DSN'de net sınıfının (circuit ...) bloğuna (use_layer ...) ekler → Freerouting o sınıfı tek katmanda tutar."""
    txt = open(path, encoding='utf-8').read()
    i = txt.find('(class ' + cls + ' ')
    if i < 0: print('DSN: sınıf yok', cls); return False
    j = txt.find('(circuit', i)
    k = txt.find(chr(10), j)
    txt = txt[:k] + chr(10) + '        (use_layer ' + layer + ')' + txt[k:]
    open(path, 'w', encoding='utf-8').write(txt)
    return True

RF_LONG_NETS = ('RF_IN', 'RF_MID', 'RF_ATT', 'CLKOUT')

def dsn_rf_keepouts(path, b, half_extra=0.8):
    """Yalnız Freerouting için (DSN'e, KiCad kartına değil): geniş RF izleri boyunca F.Cu iz+via yasak bandı.
    Başka netlerin RF hattını enlemesine kesmesini (ör. seri direnç pedleri arasından) ve GCPW yan toprağını bölmesini önler."""
    txt = open(path, encoding='utf-8').read()
    out = []
    for t in b.GetTracks():
        if isinstance(t, pcbnew.PCB_VIA) or t.GetNetname() not in RF_LONG_NETS or pcbnew.ToMM(t.GetWidth()) < 0.9: continue
        (x1, y1), (x2, y2) = L(t.GetStart()), L(t.GetEnd())
        dx, dy = x2 - x1, y2 - y1; ln = math.hypot(dx, dy)
        if ln < 1e-6: continue
        half = pcbnew.ToMM(t.GetWidth()) / 2 + 0.2 + half_extra
        ux, uy = dx / ln, dy / ln; nx, ny = -uy, ux
        pts = [(x1 - ux * half + nx * half, y1 - uy * half + ny * half), (x2 + ux * half + nx * half, y2 + uy * half + ny * half),
               (x2 + ux * half - nx * half, y2 + uy * half - ny * half), (x1 - ux * half - nx * half, y1 - uy * half - ny * half)]
        coords = '  '.join(f'{(OX + qx) * 1000:.1f} {-(OY + qy) * 1000:.1f}' for (qx, qy) in pts)
        out.append(f'    (keepout "" (polygon F.Cu 0  {coords}))')
    i = txt.find('    (wire_keepout')
    if i < 0: i = txt.find('    (via')
    txt = txt[:i] + chr(10).join(out) + chr(10) + txt[i:]
    open(path, 'w', encoding='utf-8').write(txt)
    return len(out)

def keepout_along(b, tracks, half, name):
    """Her iz segmenti boyunca B.Cu iz yasağı (via serbest) dikdörtgeni."""
    n = 0
    for t in tracks:
        (x1, y1), (x2, y2) = L(t.GetStart()), L(t.GetEnd())
        dx, dy = x2 - x1, y2 - y1; ln = math.hypot(dx, dy)
        if ln < 1e-6: continue
        ux, uy = dx / ln, dy / ln; nx, ny = -uy, ux
        poly = [(x1 - ux * half + nx * half, y1 - uy * half + ny * half), (x2 + ux * half + nx * half, y2 + uy * half + ny * half),
                (x2 + ux * half - nx * half, y2 + uy * half - ny * half), (x1 - ux * half - nx * half, y1 - uy * half - ny * half)]
        z = pcbnew.ZONE(b); z.SetLayer(pcbnew.B_Cu); z.SetIsRuleArea(True)
        z.SetDoNotAllowTracks(True); z.SetDoNotAllowVias(False); z.SetDoNotAllowPads(False); z.SetDoNotAllowFootprints(False)
        try: z.SetDoNotAllowZoneFills(False)
        except AttributeError: z.SetDoNotAllowCopperPour(False)
        z.SetZoneName(name)
        o = z.Outline(); o.NewOutline()
        for (qx, qy) in poly: o.Append(mm(OX + qx), mm(OY + qy))
        b.Add(z); n += 1
    return n

PREP_P = os.path.join(ROOT, 'export', 'pcb', 'ETS-2G_prepP.kicad_pcb')
PREP2 = os.path.join(ROOT, 'export', 'pcb', 'ETS-2G_prep2.kicad_pcb')
DSN_A = os.path.join(ROOT, 'export', 'pcb', 'ETS-2G_a.dsn')
DSN_B = os.path.join(ROOT, 'export', 'pcb', 'ETS-2G_b.dsn')
SES_P = os.path.join(ROOT, 'export', 'pcb', 'ETS-2G_p.ses')
SES_A = os.path.join(ROOT, 'export', 'pcb', 'ETS-2G_a.ses')

def stage_lock(src, ses, lock_cls, keep_cls, dst, dst_dsn, tag):
    """Önceki geçişin SES'ini al → seçili sınıfların izlerini kilitle → (isteğe bağlı) altlarına B.Cu koridoru → sonraki DSN."""
    b = load(src)
    ok = pcbnew.ImportSpecctraSES(b, ses); print(tag, 'SES içe aktarıldı:', ok)
    sel = [t for t in b.GetTracks() if t.GetNetClassName() in lock_cls]
    for t in sel: t.SetLocked(True)
    trk = [t for t in sel if not isinstance(t, pcbnew.PCB_VIA)]
    bad = [t for t in b.GetTracks() if t.GetNetClassName() == 'ECLTOP' and (isinstance(t, pcbnew.PCB_VIA) or t.GetLayer() != pcbnew.F_Cu)]
    keep = [t for t in trk if t.GetNetClassName() in keep_cls]
    nk = keepout_along(b, keep, 0.15 + 0.2 + 0.6, 'KO_' + tag) if keep else 0
    thin = [t for t in trk if t.GetNetClassName() == 'PWRSTG' and pcbnew.ToMM(t.GetWidth()) < 0.79]
    print(f'{tag}: kilitlenen iz {len(trk)} · ECLTOP alt kat/via ihlali: {len(bad)} · B.Cu koridor: {nk} · daralmış güç izi: {len(thin)}')
    for f in (dst.replace('.kicad_pcb', '.kicad_pro'), dst.replace('.kicad_pcb', '.kicad_prl')):
        if os.path.exists(f): os.remove(f)
    pcbnew.SaveBoard(dst, b)
    ok = pcbnew.ExportSpecctraDSN(b, dst_dsn); nrf = dsn_rf_keepouts(dst_dsn, b); print('DSN:', ok, dst_dsn, 'RF bandı', nrf)

def lockP(): stage_lock(PREP, SES_P, {'PWRSTG'}, set(), PREP_P, DSN_A, 'P')
def prep2(): stage_lock(PREP_P, SES_A, {'ECL'}, set(), PREP2, DSN_B, 'A')

def prep_hash(b):
    """Hazırlık parmak izi: ped konumları + netleri, sabit iz/vialar. Tek pedli 'unconnected-*' NC netleri
    yönlendirmeyi etkilemez → boş net sayılır (KiCad netlistinin yeniden üretilmesi izi değiştirmesin)."""
    import hashlib
    nn = lambda s: '' if s.startswith('unconnected-') else s
    items = sorted([('P', nn(p.GetNetname()), p.GetPosition().x, p.GetPosition().y) for fp in b.GetFootprints() for p in fp.Pads()] +
                   [('T', t.GetNetname(), t.GetStart().x, t.GetStart().y, t.GetEnd().x, t.GetEnd().y) for t in b.GetTracks()])
    return hashlib.sha1(repr(items).encode()).hexdigest()[:16]

def prep():
    b = load(PCB_PATH)
    gnd, n5 = net(b, 'GND'), net(b, '-5V')
    P = lambda r, n: pxy(pad(b, r, n))
    W = 0.92                                     # 50 Ω GCPW (FD alan çözücü, maskeli, s = 0.20 mm)
    crit = []                                    # altına B.Cu iz yasağı konacak kritik izler
    def trk(nn, pts, w, keep=True):
        n = net(b, nn); add_track(b, n, pts, w)
        if keep: crit.extend([t for t in b.GetTracks() if not isinstance(t, pcbnew.PCB_VIA) and t.GetNetname() == nn and t.IsLocked()])
    # 1) RF zinciri: SMA → R74 → R78 → U18 pin 8 (INA+) — düz GCPW; pine 1.6 mm kala 0.25 mm boyun
    y = P('U18', '8')[1]
    x_sma, x_pin = P('RF5', '1')[0], P('U18', '8')[0]
    trk('RF_IN', [(x_sma, y), (P('R74', '1')[0], y)], W)
    trk('RF_MID', [(P('R74', '2')[0], y), (P('R78', '1')[0], y)], W)
    neck = x_pin - 2.0                           # geniş iz uç kapağı (r = 0.46) VTH'den ≥ 0.3 mm uzak
    trk('RF_ATT', [(P('R78', '2')[0], y), (neck, y)], W)
    trk('RF_ATT', [(neck, y), (x_pin, y)], 0.25)
    for r, nn in (('R70', 'RF_IN'), ('R71', 'RF_IN'), ('R72', 'RF_ATT'), ('R75', 'RF_ATT'), ('R76', 'RF_ATT')):
        px_, py_ = P(r, '1'); trk(nn, [(px_, py_), (px_, y)], 0.6)
    # 1b) VTH: C40 (pin 7 dibinde) → pin 7 (INA−), RF boynunun üstünden paralel 0.25 mm boşlukla
    cx, cy = P('C40', '1'); p7 = P('U18', '7')
    trk('VTH', [(cx, cy), (cx, p7[1]), p7], 0.25, keep=False)
    # 1c) LE çifti (örnekleme strobe'u): EP195 Q/Q̅ → LMH7322 LEA/LEA̅, üst kat, viasız + alıcıda Thevenin saplamaları
    q, qn = P('U8', '21'), P('U8', '20'); le, len_ = P('U18', '2'), P('U18', '3')
    trk('LE', [q, (q[0], le[1])], 0.3)
    trk('LE_N', [qn, (qn[0], len_[1] - 0.9), (len_[0], len_[1] - 0.6), len_], 0.3)
    for r, nn, xl in (('R31', 'LE', q[0]), ('R30', 'LE', q[0]), ('R33', 'LE_N', qn[0]), ('R32', 'LE_N', qn[0])):
        px_, py_ = P(r, '1'); trk(nn, [(xl, py_), (px_, py_)], 0.3)
    # 1d) U18 pin 1 (VCCOA, +3V3) köşe pini: LE hattı ile R30'un LE pedi arasında kalır; ECL geçişi (CMP_N) yolu
    #     kapatmadan önce R30'un +3V3 pedine 45° köşeli kısa bağlantı (C34 bu pede komşu)
    p1, r30 = P('U18', '1'), P('R30', '2')
    yb = p1[1] - 0.76                              # ped üst ucu (−0.4375) ile R30 pedi alt kenarı arasında
    add_track(b, net(b, '+3V3'), [p1, (p1[0], yb + 0.15), (p1[0] + 0.15, yb), (r30[0] - 0.15, yb), (r30[0], yb - 0.15), r30], 0.25)
    # 2) LMH7322: VEE pinleri (4, 15) doğrudan EP'ye; EP termal viaları; alt katta −5 V adası
    ep = pad(b, 'U18', '25'); ex, ey = pxy(ep)
    for num in ('4', '15'):
        px_, py_ = P('U18', num)
        ty = ey - 1.3 + 0.15 if py_ < ey else ey + 1.3 - 0.15
        add_track(b, n5, [(px_, py_), (px_, ty)], 0.2)
    for i in (-0.8, 0, 0.8):
        for j in (-0.8, 0, 0.8): add_via(b, n5, ex + i, ey + j, 0.5, 0.25)
    z = pcbnew.ZONE(b); z.SetLayer(pcbnew.B_Cu); z.SetNet(n5); z.SetAssignedPriority(5)
    o = z.Outline(); o.NewOutline()
    for (qx, qy) in [(ex - 1.7, ey - 1.7), (ex + 1.7, ey - 1.7), (ex + 1.7, ey + 1.7), (ex - 1.7, ey + 1.7)]: o.Append(mm(OX + qx), mm(OY + qy))
    z.SetLocalClearance(mm(0.2)); z.SetMinThickness(mm(0.2)); z.SetPadConnection(pcbnew.ZONE_CONNECTION_FULL); b.Add(z)
    # 2b) B.Cu iz yasak koridoru: RF zinciri ve LE çiftinin altındaki GND referans düzlemi kesintisiz kalsın
    seen, kt = set(), []
    for t in crit:
        k = (t.GetStart().x, t.GetStart().y, t.GetEnd().x, t.GetEnd().y)
        if k not in seen: seen.add(k); kt.append(t)
    print('B.Cu kritik koridor dikdörtgeni:', keepout_along(b, kt, 0.46 + 0.2 + 0.6, 'KO_RF_LE'))
    # 2c) QFN GND pinleri (Si53361 1, 9) doğrudan aynı netteki EP'ye
    for ref, epn in (('U2', '17'),):
        fp_ = b.FindFootprintByReference(ref)
        eps = [q for q in fp_.Pads() if q.GetNumber() == epn and q.GetDrillSize().x == 0]
        ex2, ey2 = pxy(eps[0]); half = pcbnew.ToMM(eps[0].GetSize(pcbnew.F_Cu).x) / 2
        for q in fp_.Pads():
            if q.GetNetname() != 'GND' or q.GetNumber() == epn or q.GetDrillSize().x > 0: continue
            px_, py_ = pxy(q)
            horiz = abs(px_ - ex2) > abs(py_ - ey2)
            tx = (ex2 - half + 0.15 if px_ < ex2 else ex2 + half - 0.15) if horiz else px_
            ty = (ey2 - half + 0.15 if py_ < ey2 else ey2 + half - 0.15) if not horiz else py_
            add_track(b, gnd, [(px_, py_), (tx, ty)], 0.2)
    # 3) GND fanout viaları (her SMD GND pedi için en yakın geçerli konum)
    ob = Obst(b)
    nfan, fails = 0, []
    # KiCad ayak izlerini (rastgele) UUID sırasıyla saklar → sabit sıra için referansa göre (fanout'lar birbirini etkiler)
    for fp in sorted(b.GetFootprints(), key=lambda f: f.GetReference()):
        cx, cy = L(fp.GetPosition())
        for p in fp.Pads():
            if p.GetNetname() != 'GND' or p.GetDrillSize().x > 0 or not p.IsOnLayer(pcbnew.F_Cu): continue
            if any(q.GetNumber() == p.GetNumber() and q.GetDrillSize().x > 0 for q in fp.Pads()): continue   # dahili termal vialı EP
            if fp.GetReference() == 'U2' and p.GetNumber() in ('1', '9'): continue                           # EP'ye bağlandı
            px_, py_ = pxy(p); r = pad_rect(p)
            obL = ob.local(px_, py_)
            hw_, hh_ = (r[2] - r[0]) / 2, (r[3] - r[1]) / 2
            # büyük pedler: ped içine via (konnektör/termal ped)
            if hw_ * hh_ * 4 > 3.0:
                k = 0
                for dx in (-0.35, 0.35):
                    for dy in (-0.35, 0.35):
                        if hw_ > 0.7 and hh_ > 0.7 and obL.via_ok(px_ + dx * hw_ * 1.2, py_ + dy * hh_ * 1.2, 'GND', clr=0.15):
                            add_via(b, gnd, px_ + dx * hw_ * 1.2, py_ + dy * hh_ * 1.2)
                            for L_ in (ob, obL): L_.vias.append((px_ + dx * hw_ * 1.2, py_ + dy * hh_ * 1.2, 0.3, 'GND'))
                            k += 1
                if k: nfan += 1; continue
            ux, uy = px_ - cx, py_ - cy
            nrm = math.hypot(ux, uy) or 1; ux, uy = ux / nrm, uy / nrm
            dirs = []
            # önce pedin uzun ekseni boyunca dışa/içe (ince adımlı paketlerde tek geçerli yol)
            if hh_ > hw_ * 1.3: dirs += [(0, 1 if uy > 0 else -1), (0, -1 if uy > 0 else 1)]
            elif hw_ > hh_ * 1.3: dirs += [(1 if ux > 0 else -1, 0), (-1 if ux > 0 else 1, 0)]
            for k in range(18):
                a = math.atan2(uy, ux) + (k // 2) * (math.pi / 8) * (1 if k % 2 == 0 else -1)
                dirs.append((math.cos(a), math.sin(a)))
            done = False
            for dist in (0.75, 0.95, 1.2, 1.5, 1.9):
                for (dx, dy) in dirs:
                    ext = abs(dx) * hw_ + abs(dy) * hh_
                    vx, vy = px_ + dx * (ext + dist - 0.3), py_ + dy * (ext + dist - 0.3)
                    if obL.via_ok(vx, vy, 'GND') and obL.seg_ok((px_, py_), (vx, vy), 0.2, 'GND'):
                        add_track(b, gnd, [(px_, py_), (vx, vy)], 0.4 if min(hw_, hh_) > 0.25 else 0.25)
                        add_via(b, gnd, vx, vy)
                        for L_ in (ob, obL): L_.vias.append((vx, vy, 0.3, 'GND')); L_.tracks.append(((px_, py_), (vx, vy), 0.2, 'GND', pcbnew.F_Cu))
                        nfan += 1; done = True; break
                if done: break
            if not done: fails.append(f"{fp.GetReference()}.{p.GetNumber()}")
    print('GND fanout:', nfan, 'başarısız:', fails)
    for f in (PREP.replace('.kicad_pcb', '.kicad_pro'), PREP.replace('.kicad_pcb', '.kicad_prl')):
        if os.path.exists(f): os.remove(f)
    pcbnew.SaveBoard(PREP, b)
    # hazırlık parmak izi: pedler + sabit izler + vialar → yönlendirme sonucu (SES) bu kartla eşleşmeli
    h = prep_hash(b)
    open(os.path.join(ROOT, 'export', 'pcb', 'prep_hash.txt'), 'w').write(h)
    print('hazırlık parmak izi:', h)
    ok = pcbnew.ExportSpecctraDSN(b, DSN)
    print('DSN:', ok, DSN, '· RF F.Cu yasak bandı:', dsn_rf_keepouts(DSN, b))

# --------------------------------------------------------------------- FINISH
def add_gnd_zone(b, layer, prio=0):
    z = pcbnew.ZONE(b); z.SetLayer(layer); z.SetNet(net(b, 'GND')); z.SetAssignedPriority(prio)
    o = z.Outline(); o.NewOutline()
    for (qx, qy) in [(0.3, 0.3), (BW - 0.3, 0.3), (BW - 0.3, BH - 0.3), (0.3, BH - 0.3)]: o.Append(mm(OX + qx), mm(OY + qy))
    z.SetLocalClearance(mm(0.2)); z.SetMinThickness(mm(0.2))
    z.SetPadConnection(pcbnew.ZONE_CONNECTION_THT_THERMAL) if hasattr(pcbnew, 'ZONE_CONNECTION_THT_THERMAL') else z.SetPadConnection(pcbnew.ZONE_CONNECTION_THERMAL)
    z.SetThermalReliefGap(mm(0.3)); z.SetThermalReliefSpokeWidth(mm(0.5))
    z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_ALWAYS)
    b.Add(z); return z

def fill(b):
    f = pcbnew.ZONE_FILLER(b); f.Fill(b.Zones())

def inside_fill(b, layer, x, y, r):
    for z in b.Zones():
        if z.GetNetname() != 'GND' or not z.IsOnLayer(layer): continue
        ps = z.GetFilledPolysList(layer)
        ok = True
        for (dx, dy) in [(0, 0), (r, 0), (-r, 0), (0, r), (0, -r), (r * .7, r * .7), (-r * .7, r * .7), (r * .7, -r * .7), (-r * .7, -r * .7)]:
            if not ps.Contains(V(x + dx, y + dy)): ok = False; break
        if ok: return True
    return False

def finish(do_import=True):
    b = load(PREP2 if os.path.exists(PREP2) else PREP)
    if do_import and os.path.exists(SES):
        ok = pcbnew.ImportSpecctraSES(b, SES); print('SES içe aktarıldı:', ok)
    # Freerouting'in kilitli (EP termal / fanout) via'nın dibine koyduğu aynı-net via'lar → izleri kilitli via'ya taşı, sil
    vias = [t for t in b.GetTracks() if isinstance(t, pcbnew.PCB_VIA)]
    locked = [v for v in vias if v.IsLocked()]
    ndup = 0
    for v in [v for v in vias if not v.IsLocked()]:
        vp = v.GetPosition()
        for lv in locked:
            if lv.GetNetCode() != v.GetNetCode(): continue
            lp = lv.GetPosition()
            d = pcbnew.ToMM(math.hypot(vp.x - lp.x, vp.y - lp.y))
            if d < pcbnew.ToMM(v.GetDrillValue() + lv.GetDrillValue()) / 2 + 0.25:
                for t in b.GetTracks():
                    if isinstance(t, pcbnew.PCB_VIA) or t.GetNetCode() != v.GetNetCode(): continue
                    if t.GetStart() == vp: t.SetStart(lp)
                    if t.GetEnd() == vp: t.SetEnd(lp)
                b.Remove(v); ndup += 1
                break
    print('yinelenen via temizlendi:', ndup)
    # Freerouting'in tamamlayamadığı bağlantılar: deterministik onarım yönlendiricisi
    import repair_route
    fails = repair_route.repair(b)
    print('onarım sonrası başarısız netler:', fails)
    repair_route.chamfer(b)
    # dejenere (≤ 10 µm) iz segmentleri: bakır noktası, bağlantıya katkısı yok (bitişik izler zaten örtüşür) → sil
    dot = [t for t in b.GetTracks() if not isinstance(t, pcbnew.PCB_VIA) and pcbnew.ToMM(t.GetLength()) < 0.01]
    for t in dot: b.Remove(t)
    print('dejenere iz silindi:', len(dot))
    b.BuildConnectivity()
    try: print('KiCad bağlantı: bağlanmamış (dökümler hariç) =', b.GetConnectivity().GetUnconnectedCount(False))
    except Exception as e: print('KiCad bağlantı sayacı yok:', e)
    zf = add_gnd_zone(b, pcbnew.F_Cu); zb = add_gnd_zone(b, pcbnew.B_Cu)
    fill(b)
    gnd = net(b, 'GND')
    ob = Obst(b)
    # RF via çitleri: geniş (≥0.9 mm) RF izlerinin iki yanı, 1.5 mm aralıkla
    fence = 0
    for t in list(b.GetTracks()):
        if isinstance(t, pcbnew.PCB_VIA) or pcbnew.ToMM(t.GetWidth()) < 0.9: continue
        a, c = L(t.GetStart()), L(t.GetEnd()); ln = math.hypot(c[0] - a[0], c[1] - a[1])
        if ln < 1.0: continue
        ux, uy = (c[0] - a[0]) / ln, (c[1] - a[1]) / ln; nx, ny = -uy, ux
        off = pcbnew.ToMM(t.GetWidth()) / 2 + 0.2 + 0.45
        k = int(ln / 1.5)
        for i in range(k + 1):
            s = (ln - k * 1.5) / 2 + i * 1.5
            for sg in (1, -1):
                x, y = a[0] + ux * s + nx * off * sg, a[1] + uy * s + ny * off * sg
                if ob.via_ok(x, y, 'GND') and inside_fill(b, pcbnew.F_Cu, x, y, 0.32) and inside_fill(b, pcbnew.B_Cu, x, y, 0.32):
                    add_via(b, gnd, x, y); ob.vias.append((x, y, 0.3, 'GND')); fence += 1
    # dikiş viaları: 2.5 mm ızgara, iki katta da dökümün içinde
    stitch = 0
    g = 2.5
    yy = 1.5
    while yy < BH - 1.2:
        xx = 1.5 + (g / 2 if int(yy / g) % 2 else 0)
        while xx < BW - 1.2:
            if ob.via_ok(xx, yy, 'GND', clr=0.25) and inside_fill(b, pcbnew.F_Cu, xx, yy, 0.55) and inside_fill(b, pcbnew.B_Cu, xx, yy, 0.55):
                add_via(b, gnd, xx, yy); ob.vias.append((xx, yy, 0.3, 'GND')); stitch += 1
            xx += g
        yy += g
    fill(b)
    print('via çiti:', fence, 'dikiş viası:', stitch)
    pcbnew.SaveBoard(PCB_PATH, b)
    export_json(b, {'stage': 'routed'})
    print('kaydedildi', PCB_PATH)

if __name__ == '__main__':
    st = sys.argv[1] if len(sys.argv) > 1 else 'prep'
    if st == 'prep': prep()
    elif st == 'lockP': lockP()
    elif st == 'prep2': prep2()
    elif st == 'finish': finish(True)
    elif st == 'finish-noroute': finish(False)
    elif st == 'hash': print('parmak izi:', prep_hash(load(sys.argv[2])))
