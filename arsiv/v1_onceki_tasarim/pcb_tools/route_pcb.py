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

RF_LONG_NETS = ('RF_IN', 'RF_ATT', 'EXTCLK_IN', 'CLKOUT_P', 'CLKOUT_AC')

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
    ok = pcbnew.ExportSpecctraDSN(b, dst_dsn); dsn_use_layer(dst_dsn, 'ECLTOP', 'F.Cu'); nrf = dsn_rf_keepouts(dst_dsn, b); print('DSN:', ok, dst_dsn, 'RF bandı', nrf)

def lockP(): stage_lock(PREP, SES_P, {'PWRSTG'}, set(), PREP_P, DSN_A, 'P')
def prep2(): stage_lock(PREP_P, SES_A, {'ECLTOP'}, {'ECLTOP'}, PREP2, DSN_B, 'A')

def prep():
    b = load(PCB_PATH)
    rf_in, rf_att, gnd, n5 = net(b, 'RF_IN'), net(b, 'RF_ATT'), net(b, 'GND'), net(b, '-5V')
    # 1) RF giriş hattı — düz, 50 Ω GCPW (0.92 mm), pine yakın 0.25 mm daralma
    y = 30.0
    x_sma = pxy(pad(b, 'J2', '1'))[0]
    x_r16a, x_r16b = pxy(pad(b, 'R16', '1'))[0], pxy(pad(b, 'R16', '2'))[0]
    x_pin = pxy(pad(b, 'U9', '7'))[0]
    add_track(b, rf_in, [(x_sma, y), (x_r16a, y)], 0.92)
    # geniş kısım pinden 1.55 mm önce biter: komşu pin 8 (VTH, 0.5 mm adım) girişine ≥0.4 mm açıklık bırakır
    add_track(b, rf_att, [(x_r16b, y), (x_pin - 1.55, y)], 0.92)
    add_track(b, rf_att, [(x_pin - 1.55, y), (x_pin, y)], 0.25)
    # VTH: C39 (1 nF) → C40 (100 pF) → 45° → U9 pin 8 (RF neck'inden 0.25 mm, pin 9 pedinden 0.51 mm)
    vth = net(b, 'VTH'); c39, c40, p8 = pxy(pad(b, 'C39', '1')), pxy(pad(b, 'C40', '1')), pxy(pad(b, 'U9', '8'))
    yk = p8[1] + 0.9
    add_track(b, vth, [c39, c40, (c40[0], yk), (c40[0] + (yk - p8[1]), p8[1]), p8], 0.25)
    # 1b) CLK OUT: U14 pin 9 → gövde altı (0.3 mm) → sağ uç → y=17.8 doğu 50 Ω GCPW → C59‖C58 → J4
    #     (gövde altı kısım ≈ 3.5 mm ≈ 19 ps ≪ tr; GCPW, R46 emiter yükünden itibaren başlar)
    clk_p, clk_ac, ext_in = net(b, 'CLKOUT_P'), net(b, 'CLKOUT_AC'), net(b, 'EXTCLK_IN')
    p9 = pxy(pad(b, 'U14', '9')); r46 = pxy(pad(b, 'R46', '1'))
    c59a, c59b = pxy(pad(b, 'C59', '1')), pxy(pad(b, 'C59', '2'))
    c58a, c58b = pxy(pad(b, 'C58', '1')), pxy(pad(b, 'C58', '2'))
    j4 = pxy(pad(b, 'J4', '1'))
    yc = r46[1]
    # ped içinden çıkış 0.40 mm (komşu pin 8/10 açıklığı); y ≤ ped iç ucu − 0.52 mm'den itibaren 0.92 mm
    # (gövde altını da GND dökümü doldurur → gövde altında da GCPW benzeri yapı)
    y_wide = p9[1] - 0.74 - 0.52
    add_track(b, clk_p, [p9, (p9[0], y_wide)], 0.4)
    add_track(b, clk_p, [(p9[0], y_wide), (p9[0], yc + 0.5), (p9[0] + 0.5, yc), (r46[0] - 0.7, yc)], 0.92)
    xd = c59a[0] - 0.4                                    # 45° iniş C59 hizasına
    add_track(b, clk_p, [(r46[0] - 0.7, yc), (xd - (yc - c59a[1]), yc), (xd, c59a[1]), (c58a[0] - 0.6, c58a[1])], 0.92)
    add_track(b, clk_p, [(c58a[0] - 0.6, c58a[1]), c58a], 0.56)          # 0402 pedine daralma (ped2 açıklığı)
    add_track(b, clk_ac, [c58b, (c58b[0], c59b[1])], 0.5)
    add_track(b, clk_ac, [c59b, (c58b[0], c59b[1]), (j4[0], c59b[1] - (j4[0] - c58b[0])), j4], 0.92)
    # 1c) EXT CLK girişi: J3 → R29 (50 Ω şönt) → C49 — düz dikey GCPW
    c49 = pxy(pad(b, 'C49', '1'))
    add_track(b, ext_in, [pxy(pad(b, 'J3', '1')), (c49[0], c49[1] - 0.35)], 0.92)
    add_track(b, ext_in, [(c49[0], c49[1] - 0.35), c49], 0.6)
    # 1d) B.Cu iz yasağı (via serbest): RF hatlarının ve LE çiftinin altındaki referans düzlem bütün kalsın
    def keepout(poly, name):
        z = pcbnew.ZONE(b); z.SetLayer(pcbnew.B_Cu); z.SetIsRuleArea(True)
        z.SetDoNotAllowTracks(True); z.SetDoNotAllowVias(False); z.SetDoNotAllowPads(False); z.SetDoNotAllowFootprints(False)
        try: z.SetDoNotAllowZoneFills(False)
        except AttributeError: z.SetDoNotAllowCopperPour(False)
        z.SetZoneName(name)
        o = z.Outline(); o.NewOutline()
        for (qx, qy) in poly: o.Append(mm(OX + qx), mm(OY + qy))
        b.Add(z)
    x_pin7 = pxy(pad(b, 'U9', '7'))[0]
    keepout([(0.3, y - 1.4), (x_pin7, y - 1.4), (x_pin7, y + 1.4), (0.3, y + 1.4)], 'KO_RF_IN')
    jx = pxy(pad(b, 'J3', '1'))[0]
    keepout([(jx - 1.4, 0.3), (jx + 1.4, 0.3), (jx + 1.4, pxy(pad(b, 'C49', '1'))[1] + 0.8), (jx - 1.4, pxy(pad(b, 'C49', '1'))[1] + 0.8)], 'KO_EXTCLK')
    le_top = pxy(pad(b, 'U14', '1'))[1]; le_bot = pxy(pad(b, 'U9', '2'))[1]
    keepout([(21.6, le_top + 0.6), (24.5, le_top + 0.6), (24.5, le_bot - 0.6), (21.6, le_bot - 0.6)], 'KO_LE')
    # 1e) Kritik çiftlerin arasında kalabilecek kısa besleme bağlantıları (deterministik, kilitli):
    #     U9 VCCOA pin 1 → C30 (dekuplaj) ← R22 (LE Thevenin 130 Ω üst ucu); R24 (LE_N 130 Ω) → C57 (+3V3RF)
    p3 = net(b, '+3V3RF')
    u1 = pxy(pad(b, 'U9', '1')); c30 = pxy(pad(b, 'C30', '1')); r22 = pxy(pad(b, 'R22', '2'))
    yt = c30[1]
    add_track(b, p3, [u1, (u1[0] + (u1[1] - yt), yt), (c30[0], yt)], 0.25)      # pin 1'den 45° çıkış
    add_track(b, p3, [r22, (r22[0], yt - 0.45), (r22[0] + 0.45, yt)], 0.25)
    p21, p22 = pxy(pad(b, 'U9', '21')), pxy(pad(b, 'U9', '22'))
    c31, c32 = pxy(pad(b, 'C31', '1')), pxy(pad(b, 'C32', '1'))
    add_track(b, p3, [p21, c31], 0.25)                                          # VCCOA pin 21 → C31
    add_track(b, p3, [p22, (p22[0] + 0.5, p22[1]), (p22[0] + 0.5 + (p21[1] - p22[1]), p21[1])], 0.25)   # pin 22 → 45° → aynı hat
    add_track(b, p3, [c31, c32], 0.3)                                           # C31 ‖ C32
    # CLK_SEL (statik DC seçim): pin 12 üstten CLK0 çiftinin yatay koluyla kapalı → gövde altından sağ uca (F.Cu),
    #   sonra B.Cu atlaması (F.Cu'da cep duvarı oluşturmaz; CLK0 B.Cu koridorunun ≥0.33 mm dışında) → R45.
    #   Açıklıklar: via A–pin 11 0.36, via A–CLKOUT_P 0.27, via B–R45 0.27 mm.
    csel = net(b, 'CLKSEL'); p12 = pxy(pad(b, 'U14', '12')); r45 = pxy(pad(b, 'R45', '1'))
    yb, xa, xv = p12[1] + 1.18, 29.75, 33.6
    add_track(b, csel, [p12, (p12[0], yb - 0.3), (p12[0] + 0.3, yb), (xa, yb)], 0.25)
    add_via(b, csel, xa, yb, 0.5, 0.25)
    add_track(b, csel, [(xa, yb), (xv, yb), (xv, r45[1] + 0.6)], 0.25, layer=pcbnew.B_Cu)
    add_via(b, csel, xv, r45[1] + 0.6, 0.5, 0.25)
    add_track(b, csel, [(xv, r45[1] + 0.6), (xv + 0.6, r45[1]), r45], 0.25)
    r24 = pxy(pad(b, 'R24', '2')); c57 = pxy(pad(b, 'C57', '1'))
    ymid = c57[1] + (r24[0] - c57[0])
    add_track(b, p3, [r24, (r24[0], ymid), c57], 0.3)
    # 2) LMH7322: VEE pinleri doğrudan EP'ye (aynı net), EP termal viaları, alt katta −5 V adası
    ep = pad(b, 'U9', '25'); ex, ey = pxy(ep)
    for num in ('4', '10', '11', '12', '13', '15'):
        px_, py_ = pxy(pad(b, 'U9', num))
        horiz = abs(px_ - ex) > abs(py_ - ey)
        # iz ucu EP kenarının 0.15 mm içinde biter (köşe pinlerinde komşu pine açıklık korunur)
        tx = (ex - 1.3 + 0.15 if px_ < ex else ex + 1.3 - 0.15) if horiz else px_
        ty = (ey - 1.3 + 0.15 if py_ < ey else ey + 1.3 - 0.15) if not horiz else py_
        add_track(b, n5, [(px_, py_), (tx, ty)], 0.2)
    for i in (-0.8, 0, 0.8):
        for j in (-0.8, 0, 0.8): add_via(b, n5, ex + i, ey + j, 0.5, 0.25)
    z = pcbnew.ZONE(b); z.SetLayer(pcbnew.B_Cu); z.SetNet(n5); z.SetAssignedPriority(5)
    o = z.Outline(); o.NewOutline()
    for (qx, qy) in [(ex - 1.7, ey - 1.7), (ex + 1.7, ey - 1.7), (ex + 1.7, ey + 1.7), (ex - 1.7, ey + 1.7)]: o.Append(mm(OX + qx), mm(OY + qy))
    z.SetLocalClearance(mm(0.2)); z.SetMinThickness(mm(0.2)); z.SetPadConnection(pcbnew.ZONE_CONNECTION_FULL); b.Add(z)
    # 3) GND fanout viaları (her SMD GND pedi için en yakın geçerli konum)
    ob = Obst(b)
    nfan, fails = 0, []
    # KiCad ayak izlerini (rastgele) UUID sırasıyla saklar → sabit sıra için referansa göre (fanout'lar birbirini etkiler)
    for fp in sorted(b.GetFootprints(), key=lambda f: f.GetReference()):
        cx, cy = L(fp.GetPosition())
        for p in fp.Pads():
            if p.GetNetname() != 'GND' or p.GetDrillSize().x > 0 or not p.IsOnLayer(pcbnew.F_Cu): continue
            px_, py_ = pxy(p); r = pad_rect(p)
            hw_, hh_ = (r[2] - r[0]) / 2, (r[3] - r[1]) / 2
            # büyük pedler: ped içine via (konnektör/termal ped)
            if hw_ * hh_ * 4 > 3.0:
                k = 0
                for dx in (-0.35, 0.35):
                    for dy in (-0.35, 0.35):
                        if hw_ > 0.7 and hh_ > 0.7 and ob.via_ok(px_ + dx * hw_ * 1.2, py_ + dy * hh_ * 1.2, 'GND', clr=0.15):
                            add_via(b, gnd, px_ + dx * hw_ * 1.2, py_ + dy * hh_ * 1.2); ob.vias.append((px_ + dx * hw_ * 1.2, py_ + dy * hh_ * 1.2, 0.3, 'GND')); k += 1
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
                    if ob.via_ok(vx, vy, 'GND') and ob.seg_ok((px_, py_), (vx, vy), 0.2, 'GND'):
                        add_track(b, gnd, [(px_, py_), (vx, vy)], 0.4 if min(hw_, hh_) > 0.25 else 0.25)
                        add_via(b, gnd, vx, vy)
                        ob.vias.append((vx, vy, 0.3, 'GND')); ob.tracks.append(((px_, py_), (vx, vy), 0.2, 'GND', pcbnew.F_Cu))
                        nfan += 1; done = True; break
                if done: break
            if not done: fails.append(f"{fp.GetReference()}.{p.GetNumber()}")
    print('GND fanout:', nfan, 'başarısız:', fails)
    for f in (PREP.replace('.kicad_pcb', '.kicad_pro'), PREP.replace('.kicad_pcb', '.kicad_prl')):
        if os.path.exists(f): os.remove(f)
    pcbnew.SaveBoard(PREP, b)
    # hazırlık parmak izi: pedler + sabit izler + vialar → yönlendirme sonucu (SES) bu kartla eşleşmeli
    import hashlib
    items = sorted([('P', p.GetNetname(), p.GetPosition().x, p.GetPosition().y) for fp in b.GetFootprints() for p in fp.Pads()] +
                   [('T', t.GetNetname(), t.GetStart().x, t.GetStart().y, t.GetEnd().x, t.GetEnd().y) for t in b.GetTracks()])
    h = hashlib.sha1(repr(items).encode()).hexdigest()[:16]
    open(os.path.join(ROOT, 'export', 'pcb', 'prep_hash.txt'), 'w').write(h)
    print('hazırlık parmak izi:', h)
    ok = pcbnew.ExportSpecctraDSN(b, DSN)
    print('DSN:', ok, DSN, '· ECLTOP yalnız F.Cu:', dsn_use_layer(DSN, 'ECLTOP', 'F.Cu'), '· RF F.Cu yasak bandı:', dsn_rf_keepouts(DSN, b))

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
