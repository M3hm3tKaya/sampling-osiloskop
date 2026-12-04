# -*- coding: utf-8 -*-
# ETS-2G PCB kurucu — KiCad 10 pcbnew Python API ile (KiCad'in kendi python.exe'si ile çalıştırılır)
#   aşama "place": yerleşim + netler + kenar → export/ETS-2G.kicad_pcb + public/data/pcb.json
#   aşama "route" ve "finish" sonraki adımlarda eklenir (bkz. route_pcb.py)
import pcbnew, json, os, sys, math

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FPDIR = os.path.join(os.environ.get('KICAD_DIR') or os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Programs', 'KiCad', '10.0'), 'share', 'kicad', 'footprints')
OX, OY = 30.0, 30.0          # kart orijini (sayfa koordinatı, mm)
from placement import BW, BH   # kart boyutu (mm) — yerleşim modülünden
mm = pcbnew.FromMM
def V(x, y): return pcbnew.VECTOR2I(mm(OX + x), mm(OY + y))
def L(v): return (pcbnew.ToMM(v.x) - OX, pcbnew.ToMM(v.y) - OY)

inp = json.load(open(os.path.join(ROOT, 'export/pcb/input.json'), encoding='utf-8'))
PCB_PATH = os.path.join(ROOT, 'export', 'ETS-2G.kicad_pcb')

# --------------------------------------------------------------------- yerleşim tablosu
# ref: (x, y, rot)  — kart yerel mm, KiCad açısı (pozitif = saat yönü tersi)
# veya ('pad', num, x, y, rot): belirtilen ped bu noktaya hizalanır
from placement import PLACE, FIXED

def new_board():
    for f in (PCB_PATH.replace('.kicad_pcb', '.kicad_pro'), PCB_PATH.replace('.kicad_pcb', '.kicad_prl')):
        if os.path.exists(f): os.remove(f)
    b = pcbnew.NewBoard(PCB_PATH)
    ds = b.GetDesignSettings()
    ds.SetCopperLayerCount(2)
    ds.m_TrackMinWidth = mm(0.15)
    ds.m_ViasMinSize = mm(0.5)
    ds.m_MinThroughDrill = mm(0.25)
    ds.m_CopperEdgeClearance = mm(0.3)
    ds.m_HoleToHoleMin = mm(0.25)
    ds.m_MinClearance = mm(0.15)
    return b

NETCLASSES = {
    # ad: (iz genişliği, açıklık, via çapı, via deliği)
    'RF50':  (0.92, 0.20, 0.6, 0.3),   # uzun RF hatları: GCPW 50 Ω
    'ECL':   (0.30, 0.20, 0.6, 0.3),   # kısa LVPECL/RSPECL bağlantıları (≤ tr/6), alıcıda 50 Ω sonlandırmalı
    'ECLTOP': (0.30, 0.20, 0.6, 0.3),  # zamanlama-kritik çiftler: yalnız F.Cu (DSN use_layer), ilk geçişte ayrı yönlendirilir
    'PWRSTG': (0.80, 0.20, 0.8, 0.4),  # LM2596 güç katı (giriş, anahtar düğümü, −9 V): ilk geçişte, daraltmasız
    'PWRHI': (0.80, 0.20, 0.8, 0.4),
    'PWR':   (0.50, 0.20, 0.6, 0.3),
    'ANA':   (0.30, 0.20, 0.6, 0.3),
    'GND':   (0.40, 0.20, 0.6, 0.3),
}
RF_LONG = {'RF_IN', 'RF_MID', 'RF_ATT', 'CLKOUT'}
# örnekleme anını / zaman tabanını belirleyen çiftler + veri çifti: üst katta, viasız, altları kesintisiz GND
ECL_TOP = {'LE', 'LE_N'}   # örnekleme anını belirleyen çift: yalnız üst kat, viasız (DLY/CMP çiftleri pin sırası gereği bir kez kesişir)
# güç katı: yüksek akım / anahtarlama döngüsü — geniş, kısa, daraltmasız
PWR_STAGE = {'VIN_RAW', '+12V', 'SW_P', '+5V0', 'SW_N', '-8V'}
CLASS_OF = {'RF50': 'RF50', 'PWRHI': 'PWRHI', 'PWR': 'PWR', 'NEG': 'PWR', 'ANA': 'ANA', 'GND': 'GND', 'FAST': 'Default', 'DIG': 'Default'}

def setup_netclasses(b, nets):
    ns = b.GetDesignSettings().m_NetSettings
    dflt = ns.GetDefaultNetclass()
    dflt.SetTrackWidth(mm(0.25)); dflt.SetClearance(mm(0.2)); dflt.SetViaDiameter(mm(0.6)); dflt.SetViaDrill(mm(0.3))
    for name, (w, c, vd, vdr) in NETCLASSES.items():
        nc = pcbnew.NETCLASS(name)
        nc.SetTrackWidth(mm(w)); nc.SetClearance(mm(c)); nc.SetViaDiameter(mm(vd)); nc.SetViaDrill(mm(vdr))
        ns.SetNetclass(name, nc)
    for n in nets:
        cls = CLASS_OF.get(n['cls'], 'Default')
        if cls == 'RF50' and n['name'] not in RF_LONG: cls = 'ECL'
        if n['name'] in ECL_TOP: cls = 'ECLTOP'
        if n['name'] in PWR_STAGE: cls = 'PWRSTG'
        if n['name'] in ('+5V0F',): cls = 'PWRHI'
        if cls != 'Default':
            ns.SetNetclassPatternAssignment('^' + n['name'].replace('+', '\\+').replace('-', '\\-') + '$', cls)
    ns.RecomputeEffectiveNetclasses() if hasattr(ns, 'RecomputeEffectiveNetclasses') else None

def make_tp_rf(b):
    fp = pcbnew.FOOTPRINT(b)
    fp.SetFPID(pcbnew.LIB_ID('ETS2G', 'TP_RF_GND'))
    p1 = pcbnew.PAD(fp); p1.SetNumber('1'); p1.SetShape(pcbnew.PAD_SHAPE_RECT); p1.SetAttribute(pcbnew.PAD_ATTRIB_SMD)
    p1.SetSize(pcbnew.VECTOR2I(mm(0.9), mm(0.9))); p1.SetLayerSet(p1.SMDMask()); p1.SetPosition(pcbnew.VECTOR2I(0, 0)); fp.Add(p1)
    p2 = pcbnew.PAD(fp); p2.SetNumber('2'); p2.SetShape(pcbnew.PAD_SHAPE_CIRCLE); p2.SetAttribute(pcbnew.PAD_ATTRIB_PTH)
    p2.SetSize(pcbnew.VECTOR2I(mm(1.5), mm(1.5))); p2.SetDrillSize(pcbnew.VECTOR2I(mm(0.8), mm(0.8))); p2.SetLayerSet(p2.PTHMask())
    p2.SetPosition(pcbnew.VECTOR2I(0, mm(2.0))); fp.Add(p2)
    c = pcbnew.PCB_SHAPE(fp); c.SetShape(pcbnew.SHAPE_T_CIRCLE); c.SetCenter(pcbnew.VECTOR2I(0, mm(2.0))); c.SetEnd(pcbnew.VECTOR2I(mm(1.05), mm(2.0)))
    c.SetLayer(pcbnew.F_SilkS); c.SetWidth(mm(0.12)); fp.Add(c)
    return fp

PROJ_LIB = os.path.join(os.path.dirname(PCB_PATH), 'ETS2G.pretty')   # şema dışa aktarıcısının yazdığı proje kütüphanesi (tek kaynak)

# KiCad 10 kütüphanesinde STEP'i olmayan resmi ayak izleri → gövde ölçüsü yakın mevcut model (yalnız 3B görsel; pedler değişmez).
# Alps RK09K için kütüphanede benzer model yok → modelsiz kalır (EasyEDA tablosunda LCSC araması önerilir).
MODEL_SUBST = {
    'Fuse_1812_4532Metric': 'Resistor_SMD.3dshapes/R_1812_4532Metric.step',                        # PTC 1812 gövdesi
    'L_12x12mm_H8mm': 'Inductor_SMD.3dshapes/L_Bourns_SRR1260.step',                               # 12.5 × 12.5 × 6 mm
    'L_10.4x10.4_H4.8': 'Inductor_SMD.3dshapes/L_Wuerth_HCI-1040.step',                            # 10.6 × 10 × 4 mm
    'Oscillator_SMD_EuroQuartz_XO91-4Pin_7.0x5.0mm': 'Oscillator.3dshapes/Oscillator_SMD_Abracon_ASV-4Pin_7.0x5.1mm.step',
    'WQFN-24-1EP_4x4mm_P0.5mm_EP2.6x2.6mm': 'Package_DFN_QFN.3dshapes/QFN-24-1EP_4x4mm_P0.5mm_EP2.6x2.6mm.step',
}

def load_fp(b, name):
    lib, n = name.split(':')
    path = PROJ_LIB if lib == 'ETS2G' else os.path.join(FPDIR, lib + '.pretty')
    fp = pcbnew.FootprintLoad(path, n)
    if fp is None: raise RuntimeError('footprint yok: ' + name)
    fp.SetFPID(pcbnew.LIB_ID(lib, n))     # şema eşliği: sembolün Footprint alanı ile aynı "kütüphane:ad"
    ms = fp.Models()                       # dikkat: 'for m in fp.Models()' kopya döndürür; indeksle erişim gerçek nesneyi değiştirir
    for i in range(len(ms)):
        base = os.path.splitext(os.path.basename(ms[i].m_Filename))[0]
        if base in MODEL_SUBST: ms[i].m_Filename = '${KICAD10_3DMODEL_DIR}/' + MODEL_SUBST[base]
    return fp

def place_all(b, comps, nets):
    netobj = {}
    for n in nets:
        ni = pcbnew.NETINFO_ITEM(b, n['name']); b.Add(ni); netobj[n['name']] = ni
    fps = {}
    for c in comps:
        fp = load_fp(b, c['fp'])
        fp.SetReference(c['ref']); fp.SetValue(c['value'])
        # sembol alanları (KiCad şema eşliği): MPN + Açıklama; BOM özniteliği sembolün in_bom'u ile aynı
        fp.SetField('MPN', c.get('mpn', '')); fp.SetField('Açıklama', c.get('desc', ''))
        ds = fp.GetField('Datasheet')
        if ds is not None: ds.SetText(c.get('ds', ''))
        else: fp.SetField('Datasheet', c.get('ds', ''))
        for fname in ('MPN', 'Açıklama'):
            f = fp.GetField(fname)
            if f: f.SetVisible(False)
        at = fp.GetAttributes()
        fp.SetAttributes((at & ~pcbnew.FP_EXCLUDE_FROM_BOM) | (0 if c.get('bom', True) else pcbnew.FP_EXCLUDE_FROM_BOM))
        b.Add(fp)
        pl = PLACE.get(c['ref'])
        if pl is None:
            print('YERLEŞİM YOK:', c['ref']); pl = (BW + 10, 10, 0)
        if pl[0] == 'pad':
            _, num, x, y, rot = pl
            fp.SetOrientationDegrees(rot); fp.SetPosition(V(0, 0))
            pd = [p for p in fp.Pads() if p.GetNumber() == str(num)][0]
            px, py = L(pd.GetPosition())
            fp.SetPosition(V(x - px, y - py))
        else:
            x, y, rot = pl
            fp.SetOrientationDegrees(rot); fp.SetPosition(V(x, y))
        if c.get('dnp'): fp.SetDNP(True) if hasattr(fp, 'SetDNP') else None
        for pad in fp.Pads():
            net = c['pins'].get(pad.GetNumber())
            if net: pad.SetNet(netobj[net])
        # Regülatör GND pinleri (dönüş akımı + ısı yolu): döküme tam bağlantı (ısıl köprü yerine)
        if c['ref'] in ('U5',):
            for pad in fp.Pads():
                if pad.GetNetname() == 'GND' and pad.GetDrillSize().x > 0: pad.SetLocalZoneConnection(pcbnew.ZONE_CONNECTION_FULL)
        fps[c['ref']] = fp
    return fps, netobj

def outline(b, r=2.0):
    def seg(a, c):
        s = pcbnew.PCB_SHAPE(b); s.SetShape(pcbnew.SHAPE_T_SEGMENT); s.SetStart(V(*a)); s.SetEnd(V(*c)); s.SetLayer(pcbnew.Edge_Cuts); s.SetWidth(mm(0.1)); b.Add(s)
    def arc(cx, cy, a0):
        s = pcbnew.PCB_SHAPE(b); s.SetShape(pcbnew.SHAPE_T_ARC)
        p = lambda a: (cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)))
        s.SetArcGeometry(V(*p(a0)), V(*p(a0 + 45)), V(*p(a0 + 90))); s.SetLayer(pcbnew.Edge_Cuts); s.SetWidth(mm(0.1)); b.Add(s)
    seg((r, 0), (BW - r, 0)); seg((BW, r), (BW, BH - r)); seg((BW - r, BH), (r, BH)); seg((0, BH - r), (0, r))
    arc(BW - r, r, 270); arc(BW - r, BH - r, 0); arc(r, BH - r, 90); arc(r, r, 180)


def bbox_of(fp):
    cy = fp.GetCourtyard(pcbnew.F_CrtYd)
    bb = cy.BBox() if cy.OutlineCount() else fp.GetBoundingBox(False)
    return [pcbnew.ToMM(bb.GetLeft()) - OX, pcbnew.ToMM(bb.GetTop()) - OY, pcbnew.ToMM(bb.GetRight()) - OX, pcbnew.ToMM(bb.GetBottom()) - OY]

def legalize(b, fps, margin=0.15, maxr=9.0, step=0.25):
    """Çakışan küçük parçaları en yakın boş konuma taşır (spiral arama); büyük/kritik parçalar sabit."""
    fixed = set()
    for ref, fp in fps.items():
        pl = PLACE.get(ref)
        bb = bbox_of(fp)
        if pl is None or pl[0] == 'pad' or ref in FIXED or ref[0] in 'UJHY' or ref.startswith(('SW', 'RF', 'SCREW')) or (ref[0] == 'L' and ref[1:].isdigit()) or (bb[2] - bb[0]) * (bb[3] - bb[1]) > 25:
            fixed.add(ref)
    boxes = {r: bbox_of(fp) for r, fp in fps.items()}
    def ovl(A, C): return not (A[0] >= C[2] + margin or C[0] >= A[2] + margin or A[1] >= C[3] + margin or C[1] >= A[3] + margin)
    moved = {}
    # büyükten küçüğe: önce sabitler yerleşik kabul, sonra hareketliler sırayla
    order = sorted([r for r in fps if r not in fixed], key=lambda r: -((boxes[r][2]-boxes[r][0])*(boxes[r][3]-boxes[r][1])))
    placed = set(fixed)
    for r in order:
        B = boxes[r]
        def free(dx, dy):
            T = [B[0]+dx, B[1]+dy, B[2]+dx, B[3]+dy]
            if T[0] < 0.6 or T[1] < 0.6 or T[2] > BW - 0.6 or T[3] > BH - 0.6: return False
            return not any(ovl(T, boxes[o]) for o in placed if o != r)
        if free(0, 0): placed.add(r); continue
        best = None
        k = 1
        while k * step <= maxr and best is None:
            rr = k * step
            n = max(8, int(2 * math.pi * rr / step))
            cands = []
            for i in range(n):
                ang = 2 * math.pi * i / n
                dx, dy = round(rr * math.cos(ang) / 0.05) * 0.05, round(rr * math.sin(ang) / 0.05) * 0.05
                if free(dx, dy): cands.append((abs(dx) + abs(dy), dx, dy))
            if cands: best = min(cands)
            k += 1
        if best:
            _, dx, dy = best
            fp = fps[r]; pos = fp.GetPosition()
            fp.SetPosition(V(pcbnew.ToMM(pos.x) - OX + dx, pcbnew.ToMM(pos.y) - OY + dy))
            boxes[r] = bbox_of(fp); moved[r] = round(math.hypot(dx, dy), 2)
        else:
            moved[r] = 'YER YOK'
        placed.add(r)
    return moved, 0

# --------------------------------------------------------------------- görüntüleyici JSON
def shape_pts(s):
    t = s.GetShape()
    if t == pcbnew.SHAPE_T_SEGMENT: return [L(s.GetStart()), L(s.GetEnd())]
    if t == pcbnew.SHAPE_T_RECT:
        a, c = L(s.GetStart()), L(s.GetEnd()); return [a, (c[0], a[1]), c, (a[0], c[1]), a]
    if t in (pcbnew.SHAPE_T_ARC, pcbnew.SHAPE_T_CIRCLE):
        if t == pcbnew.SHAPE_T_CIRCLE:
            cx, cy = L(s.GetCenter()); r = pcbnew.ToMM(s.GetRadius())
            return [(cx + r * math.cos(a * math.pi / 18), cy + r * math.sin(a * math.pi / 18)) for a in range(37)]
        cx, cy = L(s.GetCenter()); r = pcbnew.ToMM(s.GetRadius())
        a0 = math.atan2(L(s.GetStart())[1] - cy, L(s.GetStart())[0] - cx)
        ang = s.GetArcAngle().AsDegrees() if hasattr(s.GetArcAngle(), 'AsDegrees') else 90
        n = max(4, int(abs(ang) / 10))
        return [(cx + r * math.cos(a0 + math.radians(ang) * i / n), cy + r * math.sin(a0 + math.radians(ang) * i / n)) for i in range(n + 1)]
    if t == pcbnew.SHAPE_T_POLY:
        ps = s.GetPolyShape(); out = []
        if ps.OutlineCount():
            o = ps.Outline(0); out = [L(o.CPoint(i)) for i in range(o.PointCount())]; out.append(out[0])
        return out
    return []

def poly_set_to_list(ps):
    res = []
    for i in range(ps.OutlineCount()):
        o = ps.Outline(i)
        ring = [L(o.CPoint(j)) for j in range(o.PointCount())]
        holes = []
        for h in range(ps.HoleCount(i)):
            hh = ps.Hole(i, h); holes.append([L(hh.CPoint(j)) for j in range(hh.PointCount())])
        res.append({'o': [[round(x, 4), round(y, 4)] for x, y in ring], 'h': [[[round(x, 4), round(y, 4)] for x, y in r] for r in holes]})
    return res

SHAPE_NAME = {pcbnew.PAD_SHAPE_RECT: 'rect', pcbnew.PAD_SHAPE_CIRCLE: 'circle', pcbnew.PAD_SHAPE_OVAL: 'oval', pcbnew.PAD_SHAPE_ROUNDRECT: 'roundrect', pcbnew.PAD_SHAPE_TRAPEZOID: 'rect', pcbnew.PAD_SHAPE_CUSTOM: 'rect'}

def export_json(b, extra=None):
    comps, pads = [], []
    for fp in b.GetFootprints():
        x, y = L(fp.GetPosition())
        bb = fp.GetCourtyard(pcbnew.F_CrtYd).BBox() if fp.GetCourtyard(pcbnew.F_CrtYd).OutlineCount() else fp.GetBoundingBox(False)
        silk, fab = [], []
        for g in fp.GraphicalItems():
            if not isinstance(g, pcbnew.PCB_SHAPE): continue
            if g.GetLayer() == pcbnew.F_SilkS: silk.append({'p': [[round(a, 3), round(c, 3)] for a, c in shape_pts(g)], 'w': pcbnew.ToMM(g.GetWidth()), 'f': g.IsSolidFill() if hasattr(g, 'IsSolidFill') else False})
            elif g.GetLayer() == pcbnew.F_Fab: fab.append({'p': [[round(a, 3), round(c, 3)] for a, c in shape_pts(g)]})
        rt = fp.Reference()
        comps.append({'ref': fp.GetReference(), 'value': fp.GetValue(), 'fp': str(fp.GetFPID().GetLibItemName()), 'x': round(x, 4), 'y': round(y, 4), 'rot': fp.GetOrientationDegrees(),
                      'bb': [round(v, 3) for v in (pcbnew.ToMM(bb.GetLeft()) - OX, pcbnew.ToMM(bb.GetTop()) - OY, pcbnew.ToMM(bb.GetRight()) - OX, pcbnew.ToMM(bb.GetBottom()) - OY)],
                      'silk': silk, 'fab': fab, 'refpos': [round(v, 3) for v in L(rt.GetPosition())]})
        for p in fp.Pads():
            if not (p.IsOnLayer(pcbnew.F_Cu) or p.IsOnLayer(pcbnew.B_Cu)): continue
            px, py = L(p.GetPosition())
            sz = p.GetSize(pcbnew.F_Cu if p.IsOnLayer(pcbnew.F_Cu) else pcbnew.B_Cu)
            d = p.GetDrillSize()
            pads.append({'ref': fp.GetReference(), 'num': p.GetNumber(), 'net': (None if p.GetNetname().startswith('unconnected-') else (p.GetNetname() or None)), 'x': round(px, 4), 'y': round(py, 4),
                         'w': round(pcbnew.ToMM(sz.x), 4), 'h': round(pcbnew.ToMM(sz.y), 4), 'rot': p.GetOrientationDegrees(),
                         'bw': round(pcbnew.ToMM(p.GetBoundingBox().GetWidth()), 4), 'bh': round(pcbnew.ToMM(p.GetBoundingBox().GetHeight()), 4),
                         'shape': SHAPE_NAME.get(p.GetShape(pcbnew.F_Cu) if hasattr(p, 'GetShape') else 0, 'rect'),
                         'rr': p.GetRoundRectRadiusRatio(pcbnew.F_Cu) if hasattr(p, 'GetRoundRectRadiusRatio') else 0,
                         'layers': (['F'] if p.IsOnLayer(pcbnew.F_Cu) else []) + (['B'] if p.IsOnLayer(pcbnew.B_Cu) else []),
                         'drill': [round(pcbnew.ToMM(d.x), 3), round(pcbnew.ToMM(d.y), 3)] if d.x > 0 else None})
    tracks, vias = [], []
    for t in b.GetTracks():
        if isinstance(t, pcbnew.PCB_VIA):
            x, y = L(t.GetPosition())
            vias.append({'x': round(x, 4), 'y': round(y, 4), 'd': pcbnew.ToMM(t.GetWidth(pcbnew.F_Cu)), 'drill': pcbnew.ToMM(t.GetDrillValue()), 'net': t.GetNetname(), 'locked': t.IsLocked()})
        else:
            a, c = L(t.GetStart()), L(t.GetEnd())
            tracks.append({'a': [round(a[0], 4), round(a[1], 4)], 'b': [round(c[0], 4), round(c[1], 4)], 'w': pcbnew.ToMM(t.GetWidth()), 'l': 'F' if t.GetLayer() == pcbnew.F_Cu else 'B', 'net': t.GetNetname(), 'locked': t.IsLocked()})
    zones = []
    for z in b.Zones():
        for lay in (pcbnew.F_Cu, pcbnew.B_Cu):
            if not z.IsOnLayer(lay): continue
            zones.append({'net': z.GetNetname(), 'l': 'F' if lay == pcbnew.F_Cu else 'B', 'prio': z.GetAssignedPriority() if hasattr(z, 'GetAssignedPriority') else 0, 'fill': poly_set_to_list(z.GetFilledPolysList(lay))})
    # net istatistikleri
    ns = {}
    for t in tracks:
        s_ = ns.setdefault(t['net'], {'len': 0, 'lenTop': 0, 'lenBot': 0, 'widths': set(), 'vias': 0})
        ln = math.hypot(t['b'][0] - t['a'][0], t['b'][1] - t['a'][1])
        s_['len'] += ln; s_['lenTop' if t['l'] == 'F' else 'lenBot'] += ln; s_['widths'].add(round(t['w'], 3))
    for v in vias:
        if v['net'] in ns: ns[v['net']]['vias'] += 1
    for n, s_ in ns.items():
        wmin = min(s_['widths']) if s_['widths'] else 0
        s_['widths'] = sorted(s_['widths'])
        s_['delayPs'] = s_['len'] * 5.4
        s_['iCap'] = 0.048 * (10 ** 0.44) * ((wmin / 0.0254) * 1.378) ** 0.725 if wmin else 0
        if n in RF_LONG: s_['z0'] = 50.0
        s_['len'] = round(s_['len'], 3); s_['lenTop'] = round(s_['lenTop'], 3); s_['lenBot'] = round(s_['lenBot'], 3)
    data = {'board': {'w': BW, 'h': BH, 'r': 2.0}, 'comps': comps, 'pads': pads, 'tracks': tracks, 'vias': vias, 'zones': zones, 'netStats': ns}
    if extra: data.update(extra)
    os.makedirs(os.path.join(ROOT, 'public', 'data'), exist_ok=True)
    with open(os.path.join(ROOT, 'public', 'data', 'pcb.json'), 'w', encoding='utf-8') as f: json.dump(data, f, ensure_ascii=False)
    return data

def place_refs(b, size=0.8, thick=0.15, gap=0.12):
    """Serigrafi referans yerleştirici: her referans için ped/serigrafi/diğer referans/kart kenarı ile çakışmayan
    ilk aday konum seçilir; sığmazsa referans F.Fab'a (montaj çizimi) taşınır. Dönüş: (silk'te, fab'a taşınan)."""
    def bbmm(bb, infl=0.0):
        return (pcbnew.ToMM(bb.GetLeft()) - infl, pcbnew.ToMM(bb.GetTop()) - infl, pcbnew.ToMM(bb.GetRight()) + infl, pcbnew.ToMM(bb.GetBottom()) + infl)
    def hit(r, s): return not (r[2] <= s[0] or s[2] <= r[0] or r[3] <= s[1] or s[3] <= r[1])
    obst = []
    for fp in b.GetFootprints():
        for p in fp.Pads(): obst.append(bbmm(p.GetBoundingBox(), gap))
        for g in fp.GraphicalItems():
            if g.GetLayer() == pcbnew.F_SilkS and not isinstance(g, pcbnew.PCB_TEXT): obst.append(bbmm(g.GetBoundingBox(), gap * 0.5))
    edge = (OX + 0.3, OY + 0.3, OX + BW - 0.3, OY + BH - 0.3)
    placed, onsilk, tofab = [], 0, []
    fps = sorted(b.GetFootprints(), key=lambda f: (-(bbox_of(f)[2] - bbox_of(f)[0]) * (bbox_of(f)[3] - bbox_of(f)[1]), f.GetReference()))
    for fp in fps:
        ref = fp.Reference()
        if not ref.IsVisible() or ref.GetLayer() != pcbnew.F_SilkS: continue
        ref.SetTextSize(pcbnew.VECTOR2I(mm(size), mm(size))); ref.SetTextThickness(mm(thick)); ref.SetKeepUpright(True)
        x0, y0, x1, y1 = bbox_of(fp); x0 += OX; x1 += OX; y0 += OY; y1 += OY
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        hw = len(ref.GetText()) * size * 0.45 + 0.1; hh = size * 0.55 + 0.05
        cands = []
        if (x1 - x0) > 2 * hw + 1.0 and (y1 - y0) > 2 * hh + 1.0: cands.append((cx, cy, 0))      # büyük gövdenin içi
        cands += [(cx, y0 - hh - 0.05, 0), (cx, y1 + hh + 0.05, 0), (x0 - hw - 0.05, cy, 0), (x1 + hw + 0.05, cy, 0),
                  (x0 - hh - 0.05, cy, 90), (x1 + hh + 0.05, cy, 90),
                  (x0 + hw, y0 - hh - 0.05, 0), (x1 - hw, y0 - hh - 0.05, 0), (x0 + hw, y1 + hh + 0.05, 0), (x1 - hw, y1 + hh + 0.05, 0),
                  (cx, y0 - hh - 0.6, 0), (cx, y1 + hh + 0.6, 0), (x0 - hw - 0.6, cy, 0), (x1 + hw + 0.6, cy, 0)]
        ok = None
        for (x, y, a) in cands:
            r = (x - hw, y - hh, x + hw, y + hh) if a == 0 else (x - hh, y - hw, x + hh, y + hw)
            if r[0] < edge[0] or r[1] < edge[1] or r[2] > edge[2] or r[3] > edge[3]: continue
            if any(hit(r, o) for o in obst) or any(hit(r, o) for o in placed): continue
            ok = (x, y, a, r); break
        if ok:
            x, y, a, r = ok
            ref.SetTextAngleDegrees(a); ref.SetPosition(pcbnew.VECTOR2I(mm(x), mm(y)))
            placed.append(r); onsilk += 1
        else:
            ref.SetLayer(pcbnew.F_Fab); tofab.append(fp.GetReference())
    return onsilk, tofab

def courtyard_overlaps(b):
    fps = list(b.GetFootprints()); out = []
    cy = [(fp, fp.GetCourtyard(pcbnew.F_CrtYd)) for fp in fps]
    for i in range(len(cy)):
        for j in range(i + 1, len(cy)):
            a, b2 = cy[i][1], cy[j][1]
            if a.OutlineCount() == 0 or b2.OutlineCount() == 0: continue
            if not a.BBox().Intersects(b2.BBox()): continue
            inter = a.CloneDropTriangulation() if hasattr(a, 'CloneDropTriangulation') else pcbnew.SHAPE_POLY_SET(a)
            inter.BooleanIntersection(b2) if hasattr(inter, 'BooleanIntersection') else inter.BooleanIntersection(b2, pcbnew.SHAPE_POLY_SET.PM_FAST)
            if inter.OutlineCount() and inter.Area() > 0.02e12 * 1e-6:
                out.append((cy[i][0].GetReference(), cy[j][0].GetReference(), round(inter.Area() / 1e12, 3)))
    return out

if __name__ == '__main__':
    stage = sys.argv[1] if len(sys.argv) > 1 else 'place'
    b = new_board()
    setup_netclasses(b, inp['nets'])
    fps, netobj = place_all(b, inp['comps'], inp['nets'])
    outline(b)
    moved, its = legalize(b, fps)
    print('düzeltilen parçalar:', len(moved), 'yer yok:', [r for r, v in moved.items() if isinstance(v, str)], sorted([(r, v) for r, v in moved.items() if not isinstance(v, str)], key=lambda x: -x[1])[:15])
    ov = courtyard_overlaps(b)
    for a, c, ar in ov: print('ÇAKIŞMA', a, c, ar, 'mm2')
    print('courtyard çakışma sayısı:', len(ov))
    ns, nf = place_refs(b)
    print('serigrafi referansı:', ns, 'parça; F.Fab katmanına taşınan:', len(nf), nf)
    pcbnew.SaveBoard(PCB_PATH, b)
    export_json(b, {'stage': stage})
    print('kaydedildi', PCB_PATH)
