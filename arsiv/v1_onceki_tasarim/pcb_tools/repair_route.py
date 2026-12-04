# -*- coding: utf-8 -*-
# Onarım yönlendiricisi: Freerouting sonrası kalan bağlanmamış bağlantıları deterministik A* ile tamamlar.
# Kurallar: açıklık 0.2 mm, sinyal 0.25 mm / sınıf genişliği, 45° kırılmalar tercih, alt katta RF hattı altı ve
# −5 V adası yasak, via 0.6/0.3 mm.
import pcbnew, math, heapq, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_pcb import OX, OY, BW, BH, mm, V, L

RES = 0.1
CLR = 0.2
RF_LONG = {'RF_IN', 'RF_ATT', 'EXTCLK_IN', 'CLKOUT_P', 'CLKOUT_AC'}
SKIP = {'GND'}

def pad_geom(p):
    x, y = L(p.GetPosition())
    lay = 'F' if p.IsOnLayer(pcbnew.F_Cu) else ''
    lay += 'B' if p.IsOnLayer(pcbnew.B_Cu) else ''
    sz = p.GetSize(pcbnew.F_Cu if 'F' in lay else pcbnew.B_Cu)
    w, h = pcbnew.ToMM(sz.x), pcbnew.ToMM(sz.y)
    rot = p.GetOrientationDegrees() % 180
    if abs(rot - 90) < 1: w, h = h, w
    circ = p.GetShape(pcbnew.F_Cu if 'F' in lay else pcbnew.B_Cu) == pcbnew.PAD_SHAPE_CIRCLE
    hole = pcbnew.ToMM(p.GetDrillSize().x) if p.GetDrillSize().x > 0 else 0
    return {'x': x, 'y': y, 'w': w, 'h': h, 'circ': circ, 'lay': lay, 'net': p.GetNetname(), 'hole': hole, 'obj': p}

def seg_pt(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay; Ln = vx * vx + vy * vy
    t = 0 if Ln == 0 else max(0, min(1, ((px - ax) * vx + (py - ay) * vy) / Ln))
    return math.hypot(px - ax - t * vx, py - ay - t * vy)

def load_items(b):
    pads = [pad_geom(p) for fp in b.GetFootprints() for p in fp.Pads() if (p.IsOnLayer(pcbnew.F_Cu) or p.IsOnLayer(pcbnew.B_Cu))]
    trks, vias = [], []
    for t in b.GetTracks():
        if isinstance(t, pcbnew.PCB_VIA):
            x, y = L(t.GetPosition()); vias.append({'x': x, 'y': y, 'r': pcbnew.ToMM(t.GetWidth(pcbnew.F_Cu)) / 2, 'net': t.GetNetname()})
        else:
            a, c = L(t.GetStart()), L(t.GetEnd())
            trks.append({'a': a, 'b': c, 'hw': pcbnew.ToMM(t.GetWidth()) / 2, 'lay': 'F' if t.GetLayer() == pcbnew.F_Cu else 'B', 'net': t.GetNetname()})
    return pads, trks, vias

# --------------------------------------------------------------------- kümeler (union-find)
def clusters(pads, trks, vias, net):
    P = [p for p in pads if p['net'] == net]; T = [t for t in trks if t['net'] == net]; Vv = [v for v in vias if v['net'] == net]
    items = [('p', p) for p in P] + [('t', t) for t in T] + [('v', v) for v in Vv]
    par = list(range(len(items)))
    def f(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    def in_pad(p, x, y, m=0.02):
        if p['circ']: return math.hypot(x - p['x'], y - p['y']) <= p['w'] / 2 + m
        return abs(x - p['x']) <= p['w'] / 2 + m and abs(y - p['y']) <= p['h'] / 2 + m
    def touch(a, c):
        ka, A = a; kc, C = c
        if ka == 't' and kc == 't':
            if A['lay'] != C['lay']: return False
            return (seg_pt(*A['a'], *C['a'], *C['b']) <= A['hw'] + C['hw'] or seg_pt(*A['b'], *C['a'], *C['b']) <= A['hw'] + C['hw']
                    or seg_pt(*C['a'], *A['a'], *A['b']) <= A['hw'] + C['hw'] or seg_pt(*C['b'], *A['a'], *A['b']) <= A['hw'] + C['hw'])
        if ka == 't' or kc == 't':
            t, o, ko = (A, C, kc) if ka == 't' else (C, A, ka)
            if ko == 'v': return seg_pt(o['x'], o['y'], *t['a'], *t['b']) <= o['r'] + t['hw'] * 0.5
            if t['lay'] not in o['lay']: return False
            if in_pad(o, *t['a'], t['hw'] * 0.5) or in_pad(o, *t['b'], t['hw'] * 0.5): return True
            # iz pedin üzerinden geçiyor (uç noktaları ped dışında) → ped merkezinin segmente uzaklığı
            return seg_pt(o['x'], o['y'], *t['a'], *t['b']) <= t['hw'] + min(o['w'], o['h']) / 2 - 0.02
        if ka == 'v' and kc == 'v': return math.hypot(A['x'] - C['x'], A['y'] - C['y']) < 0.01
        v, p = (A, C) if ka == 'v' else (C, A)
        return in_pad(p, v['x'], v['y'])
    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            if f(i) != f(j) and touch(items[i], items[j]): par[f(i)] = f(j)
    groups = {}
    for i, it in enumerate(items): groups.setdefault(f(i), []).append(it)
    return [g for g in groups.values() if any(k == 'p' for k, _ in g)] + [g for g in groups.values() if not any(k == 'p' for k, _ in g)]

def anchor_pts(group):
    pts = []
    for k, it in group:
        if k == 'p': pts.append((it['x'], it['y'], it['lay']))
        elif k == 'v': pts.append((it['x'], it['y'], 'FB'))
        else:
            pts.append((it['a'][0], it['a'][1], it['lay'])); pts.append((it['b'][0], it['b'][1], it['lay']))
            mx, my = (it['a'][0] + it['b'][0]) / 2, (it['a'][1] + it['b'][1]) / 2; pts.append((mx, my, it['lay']))
    return pts

# --------------------------------------------------------------------- ızgara A*
def route_pair(b, pads, trks, vias, zones_keep, net, A, Bp, hw, window=8.0):
    x0 = max(0.4, min(A[0], Bp[0]) - window); x1 = min(BW - 0.4, max(A[0], Bp[0]) + window)
    y0 = max(0.4, min(A[1], Bp[1]) - window); y1 = min(BH - 0.4, max(A[1], Bp[1]) + window)
    nx, ny = int((x1 - x0) / RES) + 1, int((y1 - y0) / RES) + 1
    N = nx * ny
    blk = [bytearray(N), bytearray(N)]            # 0: F, 1: B
    vblk = bytearray(N)
    def mark_rect(li, cx, cy, hx, hy):
        ia, ib = max(0, int((cx - hx - x0) / RES)), min(nx - 1, int((cx + hx - x0) / RES) + 1)
        ja, jb = max(0, int((cy - hy - y0) / RES)), min(ny - 1, int((cy + hy - y0) / RES) + 1)
        g = blk[li] if li < 2 else vblk
        for j in range(ja, jb + 1):
            yy = y0 + j * RES
            if abs(yy - cy) > hy: continue
            row = j * nx
            for i in range(ia, ib + 1):
                if abs(x0 + i * RES - cx) <= hx: g[row + i] = 1
    def mark_circle(li, cx, cy, r):
        ia, ib = max(0, int((cx - r - x0) / RES)), min(nx - 1, int((cx + r - x0) / RES) + 1)
        ja, jb = max(0, int((cy - r - y0) / RES)), min(ny - 1, int((cy + r - y0) / RES) + 1)
        g = blk[li] if li < 2 else vblk
        for j in range(ja, jb + 1):
            yy = y0 + j * RES; row = j * nx
            for i in range(ia, ib + 1):
                if math.hypot(x0 + i * RES - cx, yy - cy) <= r: g[row + i] = 1
    def mark_seg(li, a, c, r):
        g = blk[li] if li < 2 else vblk
        ia, ib = max(0, int((min(a[0], c[0]) - r - x0) / RES)), min(nx - 1, int((max(a[0], c[0]) + r - x0) / RES) + 1)
        ja, jb = max(0, int((min(a[1], c[1]) - r - y0) / RES)), min(ny - 1, int((max(a[1], c[1]) + r - y0) / RES) + 1)
        for j in range(ja, jb + 1):
            yy = y0 + j * RES; row = j * nx
            for i in range(ia, ib + 1):
                if seg_pt(x0 + i * RES, yy, a[0], a[1], c[0], c[1]) <= r: g[row + i] = 1
    rv = 0.3  # via yarıçapı
    inside = lambda x, y, m: x0 - m <= x <= x1 + m and y0 - m <= y <= y1 + m
    for p in pads:
        if not inside(p['x'], p['y'], 6): continue
        same = p['net'] == net
        for li, ln in ((0, 'F'), (1, 'B')):
            if ln not in p['lay'] or same: continue
            if p['circ']: mark_circle(li, p['x'], p['y'], p['w'] / 2 + hw + CLR)
            else: mark_rect(li, p['x'], p['y'], p['w'] / 2 + hw + CLR, p['h'] / 2 + hw + CLR)
        if not same:
            if p['circ']: mark_circle(2, p['x'], p['y'], p['w'] / 2 + rv + CLR)
            else: mark_rect(2, p['x'], p['y'], p['w'] / 2 + rv + CLR, p['h'] / 2 + rv + CLR)
        if p['hole']: mark_circle(2, p['x'], p['y'], p['hole'] / 2 + 0.15 + 0.3)
    for t in trks:
        if t['net'] == net or not (inside(*t['a'], 6) or inside(*t['b'], 6)): continue
        li = 0 if t['lay'] == 'F' else 1
        mark_seg(li, t['a'], t['b'], t['hw'] + hw + CLR); mark_seg(2, t['a'], t['b'], t['hw'] + rv + CLR)
        if t['net'] in RF_LONG and t['lay'] == 'F': mark_seg(1, t['a'], t['b'], t['hw'] + 1.0 + hw)   # RF altı (alt kat) yasak
    for v in vias:
        if v['net'] == net or not inside(v['x'], v['y'], 6): continue
        mark_circle(0, v['x'], v['y'], v['r'] + hw + CLR); mark_circle(1, v['x'], v['y'], v['r'] + hw + CLR); mark_circle(2, v['x'], v['y'], v['r'] + rv + 0.25)
    for (zx0, zy0, zx1, zy1, znet) in zones_keep:
        if znet != net: mark_rect(1, (zx0 + zx1) / 2, (zy0 + zy1) / 2, (zx1 - zx0) / 2 + hw + CLR, (zy1 - zy0) / 2 + hw + CLR); mark_rect(2, (zx0 + zx1) / 2, (zy0 + zy1) / 2, (zx1 - zx0) / 2 + rv + CLR, (zy1 - zy0) / 2 + rv + CLR)
    # kart kenarı
    for li in (0, 1, 2):
        g = blk[li] if li < 2 else vblk
        m = (hw if li < 2 else rv) + 0.35
        for j in range(ny):
            for i in range(nx):
                x, y = x0 + i * RES, y0 + j * RES
                if x < m or y < m or x > BW - m or y > BH - m: g[j * nx + i] = 1
    idx = lambda i, j: j * nx + i
    def cell(x, y): return max(0, min(nx - 1, int(round((x - x0) / RES)))), max(0, min(ny - 1, int(round((y - y0) / RES))))
    si, sj = cell(A[0], A[1]); ti, tj = cell(Bp[0], Bp[1])
    starts = [(0 if 'F' in A[2] else 1)] if A[2] != 'FB' else [0, 1]
    if 'F' in A[2] and 'B' in A[2]: starts = [0, 1]
    tl = [0, 1] if ('F' in Bp[2] and 'B' in Bp[2]) or Bp[2] == 'FB' else [0 if 'F' in Bp[2] else 1]
    # başlangıç/bitiş hücrelerini (kendi pedlerinin içinde) serbest bırak
    for (ci, cj) in ((si, sj), (ti, tj)):
        for dj in range(-2, 3):
            for di in range(-2, 3):
                ii, jj = ci + di, cj + dj
                if 0 <= ii < nx and 0 <= jj < ny:
                    blk[0][idx(ii, jj)] = 0 if (ci, cj) == (si, sj) and 0 in starts or (ci, cj) == (ti, tj) and 0 in tl else blk[0][idx(ii, jj)]
                    blk[1][idx(ii, jj)] = 0 if (ci, cj) == (si, sj) and 1 in starts or (ci, cj) == (ti, tj) and 1 in tl else blk[1][idx(ii, jj)]
    DIRS = [(1, 0, 1.0), (-1, 0, 1.0), (0, 1, 1.0), (0, -1, 1.0), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)]
    VIA_COST, BOT = 25.0, 1.8
    h = lambda i, j: (max(abs(i - ti), abs(j - tj)) + 0.414 * min(abs(i - ti), abs(j - tj)))
    g = {}; prev = {}
    pq = []
    for l in starts:
        s = (si, sj, l, -1); g[s] = 0; heapq.heappush(pq, (h(si, sj), 0, s))
    goal = None; it = 0
    while pq:
        f_, gc, s = heapq.heappop(pq)
        if gc > g.get(s, 1e18) + 1e-9: continue
        i, j, l, d = s
        if i == ti and j == tj and l in tl: goal = s; break
        it += 1
        if it > 2_500_000: break
        for k, (di, dj, c) in enumerate(DIRS):
            ii, jj = i + di, j + dj
            if not (0 <= ii < nx and 0 <= jj < ny) or blk[l][idx(ii, jj)]: continue
            turn = 0
            if d >= 0 and d != k:
                pdi, pdj = DIRS[d][0], DIRS[d][1]
                dot = pdi * di + pdj * dj
                turn = 0.6 if dot > 0 else (6.0 if dot == 0 else 40.0)
            nc = gc + c * (BOT if l == 1 else 1) + turn
            ns = (ii, jj, l, k)
            if nc < g.get(ns, 1e18): g[ns] = nc; prev[ns] = s; heapq.heappush(pq, (nc + h(ii, jj), nc, ns))
        if not vblk[idx(i, j)]:
            ns = (i, j, 1 - l, -1); nc = gc + VIA_COST
            if not blk[1 - l][idx(i, j)] and nc < g.get(ns, 1e18): g[ns] = nc; prev[ns] = s; heapq.heappush(pq, (nc + h(i, j), nc, ns))
    if not goal: return None
    path = []; s = goal
    while s in prev: path.append(s); s = prev[s]
    path.append(s); path.reverse()
    return [(x0 + i * RES, y0 + j * RES, l) for (i, j, l, d) in path], (A, Bp)

def simplify(path):
    out = [path[0]]
    for k in range(1, len(path) - 1):
        a, c, n = out[-1], path[k], path[k + 1]
        if c[2] != a[2] or n[2] != c[2]: out.append(c); continue
        if abs((c[0] - a[0]) * (n[1] - c[1]) - (c[1] - a[1]) * (n[0] - c[0])) > 1e-9: out.append(c)
    out.append(path[-1]); return out

def commit(b, net, pts, w, A, Bp):
    ni = b.FindNet(net)
    # uçları gerçek ped/iz noktalarına bağla
    pts = list(pts)
    pts[0] = (A[0], A[1], pts[0][2]); pts[-1] = (Bp[0], Bp[1], pts[-1][2])
    for k in range(len(pts) - 1):
        a, c = pts[k], pts[k + 1]
        if a[2] != c[2]:
            v = pcbnew.PCB_VIA(b); v.SetPosition(V(a[0], a[1])); v.SetViaType(pcbnew.VIATYPE_THROUGH)
            v.SetWidth(pcbnew.F_Cu, mm(0.6)); v.SetDrill(mm(0.3)); v.SetNet(ni); b.Add(v); continue
        if math.hypot(c[0] - a[0], c[1] - a[1]) < 1e-6: continue
        t = pcbnew.PCB_TRACK(b); t.SetStart(V(a[0], a[1])); t.SetEnd(V(c[0], c[1])); t.SetWidth(mm(w)); t.SetLayer(pcbnew.F_Cu if a[2] == 0 else pcbnew.B_Cu); t.SetNet(ni); b.Add(t)

def class_width(b, net):
    try: return pcbnew.ToMM(b.FindNet(net).GetNetClass().GetTrackWidth())
    except Exception: return 0.25

def repair(b, max_rounds=3, log=print):
    zones_keep = []
    for z in b.Zones():
        if z.GetNetname() != 'GND' and z.IsOnLayer(pcbnew.B_Cu):
            bb = z.GetBoundingBox(); zones_keep.append((pcbnew.ToMM(bb.GetLeft()) - OX, pcbnew.ToMM(bb.GetTop()) - OY, pcbnew.ToMM(bb.GetRight()) - OX, pcbnew.ToMM(bb.GetBottom()) - OY, z.GetNetname()))
    # kendi bakır dökümü olan netler (ör. −5 V EP adası) döküm üzerinden bağlanır → onarım dışı (KiCad DRC doğrular)
    zone_nets = {z.GetNetname() for z in b.Zones() if not z.GetIsRuleArea() and z.GetNetname()}
    nets = sorted({p.GetNetname() for fp in b.GetFootprints() for p in fp.Pads() if p.GetNetname() and p.GetNetname() not in SKIP
                   and p.GetNetname() not in zone_nets and not p.GetNetname().startswith('unconnected-')})
    fails = []
    for rnd in range(max_rounds):
        pads, trks, vias = load_items(b)
        todo = []
        for net in nets:
            cl = clusters(pads, trks, vias, net)
            if len(cl) > 1: todo.append((net, cl))
        log(f'tur {rnd + 1}: {sum(len(c) - 1 for _, c in todo)} eksik bağlantı, {len(todo)} net')
        if not todo: return []
        fails = []
        for net, cl in todo:
            w = class_width(b, net)
            widths = [w, 0.25, 0.2] if w > 0.26 else [w, 0.2]
            stuck = set()
            while True:
                pads, trks, vias = load_items(b)
                cl = clusters(pads, trks, vias, net)
                if len(cl) <= 1: break
                # tüm küme çiftleri için en yakın uç noktalar, mesafe sırasıyla (takılan çift atlanır)
                cand = []
                for i in range(len(cl)):
                    pi = anchor_pts(cl[i])
                    for j in range(i + 1, len(cl)):
                        best = None
                        for a in pi:
                            for c in anchor_pts(cl[j]):
                                d = math.hypot(a[0] - c[0], a[1] - c[1])
                                if not best or d < best[0]: best = (d, a, c)
                        cand.append((best[0], i, j, best[1], best[2]))
                cand.sort(key=lambda z: z[0])
                done = False
                for (d, i, j, A, Bp) in cand:
                    key = (round(A[0], 2), round(A[1], 2), round(Bp[0], 2), round(Bp[1], 2))
                    if key in stuck: continue
                    for wtry in widths:
                        r = route_pair(b, pads, trks, vias, zones_keep, net, A, Bp, wtry / 2)
                        if r is None: r = route_pair(b, pads, trks, vias, zones_keep, net, A, Bp, wtry / 2, window=20.0)
                        if r:
                            path, (A2, B2) = r
                            commit(b, net, simplify(path), wtry, A2, B2)
                            log(f'  ✓ {net}: {d:.1f} mm, genişlik {wtry}')
                            done = True; break
                    if done: break
                    stuck.add(key)
                if not done:
                    fails.append(net); log(f'  ✗ {net}: {len(cl) - 1} küme bağlanamadı'); break
    return fails

if __name__ == '__main__':
    path = sys.argv[1]
    b = pcbnew.LoadBoard(path)
    f = repair(b)
    pcbnew.SaveBoard(path, b)
    print('BAŞARISIZ:', f)

# --------------------------------------------------------------------- 90° köşe → 45° pah
def chamfer(b, d=0.45, log=print):
    """Aynı net/katman/genişlikte uç uca birleşen iz çiftlerinde iç açı < 135° ise köşe pahlanır (her kırılma ≤ 45° olur)."""
    n = 0
    for _ in range(3):
        # tüm izler (önceki geçişlerde kilitlenenler dahil); yalnız ≥0.9 mm GCPW ön-yönlendirmeleri hariç
        tr = [t for t in b.GetTracks() if not isinstance(t, pcbnew.PCB_VIA) and pcbnew.ToMM(t.GetWidth()) < 0.9]
        ends = {}
        for t in tr:
            for e in ('s', 'e'):
                p = t.GetStart() if e == 's' else t.GetEnd()
                ends.setdefault((t.GetNetCode(), t.GetLayer(), p.x, p.y), []).append((t, e))
        done = set(); changed = 0
        # ped üstündeki / via'daki birleşimler pahlanmaz (uçlar pedden ayrılırsa bağlantı kopar)
        prects = [(p.GetBoundingBox(), p.GetNetCode()) for fp in b.GetFootprints() for p in fp.Pads()]
        vpos = {(v.GetPosition().x, v.GetPosition().y) for v in b.GetTracks() if isinstance(v, pcbnew.PCB_VIA)}
        # başka net bakırı (açıklık kontrolü için): pedler (dikdörtgen), vialar (daire), izler (segment) — mm
        obst_p = [(L(p.GetPosition()), pcbnew.ToMM(p.GetBoundingBox().GetWidth()) / 2, pcbnew.ToMM(p.GetBoundingBox().GetHeight()) / 2, p.GetNetCode(), p.IsOnLayer(pcbnew.F_Cu), p.IsOnLayer(pcbnew.B_Cu)) for fp in b.GetFootprints() for p in fp.Pads()]
        obst_v = [(L(v.GetPosition()), pcbnew.ToMM(v.GetWidth(pcbnew.F_Cu)) / 2, v.GetNetCode()) for v in b.GetTracks() if isinstance(v, pcbnew.PCB_VIA)]
        def clear_ok(q1, q2, w, netc, layer, others):
            a, c = L(q1), L(q2); hw = pcbnew.ToMM(w) / 2; need = 0.2 + 0.01
            box = (min(a[0], c[0]) - 3, min(a[1], c[1]) - 3, max(a[0], c[0]) + 3, max(a[1], c[1]) + 3)
            near = lambda x, y: box[0] <= x <= box[2] and box[1] <= y <= box[3]
            for (pp, hx, hy, nc, onF, onB) in obst_p:
                if nc == netc or not near(*pp) or not (onF if layer == pcbnew.F_Cu else onB): continue
                # segmentin dikdörtgene uzaklığı ≈ örnekleme (5 nokta)
                for k in range(6):
                    x = a[0] + (c[0] - a[0]) * k / 5; y = a[1] + (c[1] - a[1]) * k / 5
                    dx = max(abs(x - pp[0]) - hx, 0); dy = max(abs(y - pp[1]) - hy, 0)
                    if math.hypot(dx, dy) < hw + need: return False
            for (vp, r, nc) in obst_v:
                if nc == netc or not near(*vp): continue
                if seg_pt(vp[0], vp[1], a[0], a[1], c[0], c[1]) < r + hw + need: return False
            for t in others:
                if t.GetNetCode() == netc or t.GetLayer() != layer: continue
                ta, tc = L(t.GetStart()), L(t.GetEnd())
                if not (near(*ta) or near(*tc)): continue
                th = pcbnew.ToMM(t.GetWidth()) / 2
                d = min(seg_pt(ta[0], ta[1], a[0], a[1], c[0], c[1]), seg_pt(tc[0], tc[1], a[0], a[1], c[0], c[1]),
                        seg_pt(a[0], a[1], ta[0], ta[1], tc[0], tc[1]), seg_pt(c[0], c[1], ta[0], ta[1], tc[0], tc[1]))
                if d < th + hw + need: return False
            return True
        all_tr = [t for t in b.GetTracks() if not isinstance(t, pcbnew.PCB_VIA)]
        for key in sorted(ends.keys()):                 # deterministik sıra
            lst = ends[key]
            if len(lst) != 2: continue
            (t1, e1), (t2, e2) = lst
            if id(t1) in done or id(t2) in done: continue
            wch = min(t1.GetWidth(), t2.GetWidth())          # boyun geçişinde dar olan genişlik
            P = pcbnew.VECTOR2I(key[2], key[3])
            if (key[2], key[3]) in vpos or any(bb.Contains(P) for bb, nc in prects if nc == key[0]): continue
            o1 = t1.GetEnd() if e1 == 's' else t1.GetStart(); o2 = t2.GetEnd() if e2 == 's' else t2.GetStart()
            v1 = (o1.x - P.x, o1.y - P.y); v2 = (o2.x - P.x, o2.y - P.y)
            l1, l2 = math.hypot(*v1), math.hypot(*v2)
            if l1 < 1 or l2 < 1: continue
            cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (l1 * l2)
            ang = math.degrees(math.acos(max(-1, min(1, cos))))
            if ang >= 134.5: continue       # zaten ≥135° (en fazla 45° kırılma) veya düz
            q1 = q2 = None
            for dmm in (d, 0.3, 0.2, 0.12):              # iç taraftaki engele yaklaşmayan en büyük pah
                dd = min(mm(dmm), l1 * 0.45, l2 * 0.45)
                c1 = pcbnew.VECTOR2I(int(P.x + v1[0] / l1 * dd), int(P.y + v1[1] / l1 * dd))
                c2 = pcbnew.VECTOR2I(int(P.x + v2[0] / l2 * dd), int(P.y + v2[1] / l2 * dd))
                if clear_ok(c1, c2, wch, key[0], key[1], all_tr): q1, q2 = c1, c2; break
            if q1 is None: continue
            if e1 == 's': t1.SetStart(q1)
            else: t1.SetEnd(q1)
            if e2 == 's': t2.SetStart(q2)
            else: t2.SetEnd(q2)
            c = pcbnew.PCB_TRACK(b); c.SetStart(q1); c.SetEnd(q2); c.SetWidth(wch); c.SetLayer(t1.GetLayer()); c.SetNet(t1.GetNet()); c.SetLocked(t1.IsLocked()); b.Add(c)
            done.add(id(t1)); done.add(id(t2)); changed += 1
        n += changed
        if not changed: break
    log(f'pah kırılan köşe: {n}')
    return n
