# Every object of the page's space, one function each: it returns the pieces that move on
# their own. Sizes are its own; flight-objects.js says how big and where each one stands.
from kit import *

ALL = ['wheel', 'forge', 'comb', 'mind', 'drone', 'gate', 'decks', 'levels', 'table', 'dish', 'pad', 'slate', 'key', 'bits', 'relic', 'nave', 'torre']
REACH = {'torre': 1.1, 'wheel': 2.6, 'forge': 2.0, 'comb': 2.2, 'mind': 2.4, 'drone': 0.5, 'gate': 1.4, 'decks': 1.6, 'levels': 1.4, 'table': 1.2, 'dish': 2.2, 'pad': 1.6, 'slate': 0.25, 'key': 0.16, 'bits': 0.16, 'relic': 0.45, 'nave': 1.7}  # how far around a point looks for what shades it


def sectors(n, M, r0, r1, nr, na, a0=0.0, a1=TAU, gap=0.035, thick=(0.03, 0.09), mats=((WHITE, 8), (GRAPHITE, 2), (METAL, 1)), skip=0.05, seg=3, bevel=0.018):
    """plates on a flat ring, facing z"""
    R = n.rnd
    bag = [m for m, k in mats for _ in range(k)]
    dr, da = (r1 - r0) / nr, (a1 - a0) / na
    for i in range(nr):
        j = 0
        while j < na:
            w = 2 if R.random() < 0.4 and j + 1 < na else 1
            if R.random() >= skip:
                t = R.uniform(*thick)
                A, B = r0 + dr * i + gap / 2, r0 + dr * (i + 1) - gap / 2
                g = gap / ((A + B) / 2) / 2
                b = min(bevel, t * 0.8)
                n.lathe(M, [(A, 0), (A, t - b), (A + b, t), (B - b, t), (B, t - b), (B, 0)], seg * w, R.choice(bag), a0 + da * j + g, a0 + da * (j + w) - g)
            j += w


# ---------------------------------------------------------------------------
# 2013 · Liderança técnica e governança: a wheel in good order, and what holds it together
# ---------------------------------------------------------------------------
def wheel():
    R, W, H = 8.0, 1.5, 1.2  # its radius, how wide its rim is along the axle, how deep
    w = Node('rim', 11)
    I = Matrix()
    # the rim's own body, dark, and the plates over it
    ri, ro, z = R - H / 2, R + H / 2, W / 2
    w.lathe(I, [(ri, -z + 0.25), (ri + 0.25, -z), (ro - 0.25, -z), (ro, -z + 0.25), (ro, z - 0.25), (ro - 0.25, z), (ri + 0.25, z), (ri, z - 0.25)], 128, GRAPHITE, close=True)
    w.wrap(I, ro, -z + 0.27, z - 0.27, 2, 48, seg=2, skip=0.04)
    sectors(w, T(0, 0, z), ri + 0.27, ro - 0.27, 2, 56, seg=2)
    sectors(w, RX(math.pi) @ T(0, 0, z), ri + 0.27, ro - 0.27, 2, 56, seg=2)
    # its lights: a line on each side, and the windows of those who live in it
    for s in (1, -1):
        for k in range(16):
            a = TAU * k / 16
            w.lathe(I, [(ri + 0.02, s * (z + 0.02) - 0.03, GRAPHITE), (ri + 0.02, s * (z + 0.02) + 0.05, AMBER), (ri + 0.13, s * (z + 0.02) + 0.05, GRAPHITE), (ri + 0.13, s * (z + 0.02) - 0.03, GRAPHITE)], 5, None or AMBER, a + 0.05, a + TAU / 16 - 0.05)
    for k in range(64):
        a = TAU * (k + 0.5) / 64
        if k % 8 in (0, 7): continue
        F = RZ(a) @ T(ro + 0.075, 0, 0) @ RY(math.pi / 2) @ RZ(math.pi / 2)
        w.box(F @ T(0, 0, 0.02), 0.52, 0.34, 0.06, GRAPHITE, 0.015)
        for d in (-0.13, 0.13): w.box(F @ T(d, 0, 0.055), 0.17, 0.2, 0.03, WINDOW if w.rnd.random() < 0.8 else DARK, 0.01)
    # joints where the spokes come in, and what grows on the rim
    for k in range(4):
        a = TAU * k / 4 + math.pi / 4
        F = RZ(a)
        w.box(F @ T(R + 0.02, 0, 0), H + 0.42, 1.5, W + 0.36, WHITE, 0.14, 2)
        w.box(F @ T(R + 0.02, 0, 0), H + 0.52, 0.5, W + 0.46, GRAPHITE, 0.06)
        for s in (1, -1):
            w.port(F @ T(R, 0, s * (W / 2 + 0.2)) @ (I if s > 0 else RX(math.pi)), 0.36)
            w.lamp(F @ T(R + H / 2 + 0.24, s * 0.5, 0) @ RY(math.pi / 2), 1.2, 0.07)
        # spokes: a lift's tube, and the trusses that brace it
        w.tube([F @ Vector((1.6, 0, 0)), F @ Vector((ri + 0.1, 0, 0))], 0.30, 20, WHITE)
        for q in range(7):
            x = 2.0 + q * 0.78
            w.lathe(F @ T(x, 0, 0) @ RY(math.pi / 2), [(0.30, -0.06, METAL), (0.37, -0.05, METAL), (0.37, 0.05, METAL), (0.30, 0.06, METAL)], 20)
        for s in (1, -1): w.truss(F @ Vector((1.5, s * 0.62, 0)), F @ Vector((ri + 0.05, s * 0.62, 0)), 0.42, 9, 0.026, METAL)
        w.lamp(F @ T(4.4, 0, 0.29), 3.2, 0.05)
    for k in range(4):
        a = TAU * k / 4
        F = RZ(a) @ T(R + H / 2 + 0.06, 0, 0) @ RY(math.pi / 2)
        w.clutter(F, 0.9, 2.4, 9)
        w.whip(F @ T(0.3, 1.0, 0), 1.0 + 0.3 * k)
        F = RZ(a) @ T(R, 0, W / 2 + 0.05)
        w.clutter(F, 0.8, 2.2, 7, (0.1, 0.34), (0.05, 0.2))
        w.clutter(RZ(a) @ T(ri, 0, 0) @ RY(-math.pi / 2), 0.8, 2.2, 6, (0.1, 0.34), (0.05, 0.2))

    # the hub it turns about: it stays still, with its docks, its dish and its wings
    h = Node('hub', 5)
    h.lathe(I, [(0, -3.4, METAL), (0.9, -3.4, METAL), (1.15, -3.2, GRAPHITE), (1.15, -1.5, GRAPHITE), (1.5, -1.2, WHITE), (1.5, 1.2, GRAPHITE), (1.15, 1.5, GRAPHITE), (1.15, 2.4, WHITE), (0.8, 2.8, METAL), (0, 2.8, METAL)], 48)
    h.wrap(I, 1.5, -1.15, 1.15, 4, 14, seg=3, skip=0.03)
    h.wrap(I, 1.15, -3.1, -1.55, 3, 10, seg=3, mats=((FOIL, 5), (WHITE, 2), (GRAPHITE, 1)), skip=0.0, thick=(0.02, 0.06))
    h.wrap(I, 1.15, 1.55, 2.35, 2, 12, seg=3)
    for zz in (-1.32, 1.32): h.lathe(I, [(1.42, zz - 0.05, GRAPHITE), (1.66, zz - 0.05, AMBER), (1.66, zz + 0.05, GRAPHITE), (1.42, zz + 0.05, GRAPHITE)], 64, close=True)
    h.port(T(0, 0, 2.8), 0.72)
    h.truss((0, 0, -3.3), (0, 0, -8.6), 0.9, 7, 0.04, METAL)
    h.cyl(T(0, 0, -5.3), 0.9, 1.5, 28, WHITE, 0.12)
    h.wrap(T(0, 0, -5.3), 0.9, 0.12, 1.38, 2, 10, seg=2, mats=((FOIL, 3), (WHITE, 4), (GRAPHITE, 1)))
    for k in range(4):
        a = TAU * k / 4 + 0.4
        h.lathe(RZ(a) @ T(1.32, 0, -6.4), [(0, -0.62, WHITE), (0.3, -0.52, WHITE), (0.42, -0.25, WHITE), (0.42, 0.25, WHITE), (0.3, 0.52, WHITE), (0, 0.62, WHITE)], 20)
        h.lathe(RZ(a) @ T(1.32, 0, -6.4), [(0.42, -0.07, METAL), (0.46, -0.05, METAL), (0.46, 0.05, METAL), (0.42, 0.07, METAL)], 20)
        h.bar(RZ(a) @ Vector((0.4, 0, -6.4)), RZ(a) @ Vector((1.0, 0, -6.4)), 0.12, METAL)
    for s in (1, -1):
        F = T(0, 0, -8.1) @ RZ(0.0 if s > 0 else math.pi)
        h.wing(F @ T(0.5, 0, 0) @ RX(0.5), 6.4, 2.6, 6, 2)
    h.box(T(0, 0, -8.5), 1.3, 1.1, 0.9, GRAPHITE, 0.1)
    h.clutter(T(0, 0, -8.98) @ RX(math.pi), 1.1, 0.9, 10)
    h.dish(T(0, 0.9, -8.7) @ RX(-0.9) @ T(0, 0, 0.9), 1.5)
    h.bar((0, 0.4, -8.6), (0, 1.65, -8.15), 0.16, METAL)
    for k in range(3): h.whip(RZ(TAU * k / 3) @ T(1.1, 0, 2.5) @ RY(0.5), 1.5)
    return [w, h]


# ---------------------------------------------------------------------------
# 2015 · Empreendedorismo: a small ship, half built, in the dock where it is being made
# ---------------------------------------------------------------------------
def forge():
    I = Matrix()
    s = Node('ship', 21)
    X = RY(math.pi / 2)  # (z along the ship, its nose at +x)
    # the hull: a spine, the ribs still bare amidships, the skin already on at both ends
    s.box(T(-0.4, 0, 0), 9.6, 0.7, 0.7, GRAPHITE, 0.1)
    for k in range(12):
        x = -3.3 + k * 0.62
        if -1.4 < x < 2.3:
            s.lathe(T(x, 0, 0) @ X @ RZ(math.pi / 8), [(1.62, -0.07), (1.78, -0.07), (1.78, 0.07), (1.62, 0.07)], 8, METAL, close=True)
    for k in range(8):
        a = TAU * (k + 0.5) / 8 + 0.0
        y, z = 1.62 * math.cos(a), 1.62 * math.sin(a)
        s.bar((-1.6, y, z), (2.5, y, z), 0.09, METAL)
    # its bow: a cockpit
    F = T(2.4, 0, 0) @ X @ RZ(math.pi / 8)
    s.lathe(F, [(0, 0, GRAPHITE), (1.62, 0, GRAPHITE), (1.80, 0.12, WHITE), (1.80, 1.3, WHITE), (1.52, 2.1, WHITE), (0.95, 2.85, GRAPHITE), (0.35, 3.1, METAL), (0, 3.12, METAL)], 8)
    for k in range(8):
        a = TAU * (k + 0.5) / 8
        s.skin(F @ RZ(a) @ T(1.66, 0, 0.72) @ RY(math.pi / 2) @ RZ(math.pi / 2), 1.24, 1.05, 0.42, skip=0.06)
        if k in (1, 2, 3, 4):  # its glass
            t = math.atan2(1.80 - 1.52, 0.8)
            G = F @ RZ(a) @ T(1.57, 0, 1.72) @ RY(math.pi / 2 - t) @ RZ(math.pi / 2)
            s.box(G, 1.06, 0.62, 0.10, GRAPHITE, 0.03)
            s.box(G @ T(0, 0, 0.05), 0.90, 0.46, 0.04, WINDOW, 0.02)
    # aft: the engine room, tanks in foil, three bells
    F = T(-4.6, 0, 0) @ X @ RZ(math.pi / 8)
    s.lathe(F, [(0, 0, GRAPHITE), (1.5, 0, GRAPHITE), (1.86, 0.3, WHITE), (1.86, 2.9, WHITE), (1.6, 3.05, GRAPHITE), (0, 3.05, GRAPHITE)], 8)
    for k in range(8):
        a = TAU * (k + 0.5) / 8
        s.skin(F @ RZ(a) @ T(1.72, 0, 1.6) @ RY(math.pi / 2) @ RZ(math.pi / 2), 1.3, 2.4, 0.5, skip=0.10, mats=((WHITE, 8), (GRAPHITE, 3), (METAL, 1), (COPPER, 1)))
    for k in range(3):
        a = TAU * k / 3 + math.pi / 2
        s.bell(T(-4.7, 0.82 * math.cos(a), 0.82 * math.sin(a)) @ RY(-math.pi / 2), 0.66, 1.35)
    for k in (1, 3, 5, 7):
        a = TAU * k / 8
        F = T(-1.0, 1.05 * math.cos(a), 1.05 * math.sin(a))
        s.lathe(F @ X, [(0, -0.75, FOIL), (0.34, -0.62, FOIL), (0.46, -0.3, FOIL), (0.46, 0.9, FOIL), (0.34, 1.2, FOIL), (0, 1.34, FOIL)], 18)
        for z in (-0.25, 0.3, 0.85): s.lathe(F @ X, [(0.45, z - 0.04, METAL), (0.50, z - 0.03, METAL), (0.50, z + 0.03, METAL), (0.45, z + 0.04, METAL)], 18)
    # the crates it is loaded with
    R = s.rnd
    for i in range(3):
        for j in (-1, 1):
            F = T(1.05 + 0.0 * i, 0, 0) @ T(-0.0 + (i - 1) * 0.86, j * 0.62, -0.72)
            s.box(F, 0.76, 0.76, 0.7, R.choice([WHITE, COPPER, GRAPHITE]), 0.05)
            s.box(F @ T(0, j * 0.39, 0), 0.5, 0.03, 0.12, AMBER, 0.005)
    # fins, and a wing out on one side already
    for sg in (1, -1):
        s.plate(T(-4.2, sg * 1.7, 0.05) @ RX(math.pi / 2 * 0 + sg * 0.25) @ T(0, 0, -0.08), [(0, 0), (2.2, 0), (1.0, sg * 2.1), (0.0, sg * 2.3)], 0.16, WHITE, 0.04)
        s.lamp(T(-3.9, sg * 3.5, sg * 0.0 + 0.55) @ RX(sg * 0.25), 0.8, 0.06)
    s.box(T(-3.0, 0, 2.05), 2.0, 0.16, 0.9, GRAPHITE, 0.05)
    s.box(T(-3.2, 0, 2.5), 1.4, 0.12, 0.35, WHITE, 0.04)
    s.clutter(T(-2.9, 0, 1.78), 2.2, 1.0, 12)
    s.clutter(T(3.0, 0, 1.76), 0.9, 0.9, 6, (0.1, 0.3))
    s.whip(T(3.2, 0.3, 1.8), 1.3)
    s.dish(T(3.0, -0.3, 1.9) @ RY(0.6), 0.42)
    for sg in (1, -1): s.lamp(T(3.05, sg * 1.83, 0.0) @ RX(-sg * math.pi / 2), 1.1, 0.07)

    # the dock round it
    d = Node('dock', 22)
    for x in (-4.3, 0.2, 4.4):
        n = 6
        for k in range(n):
            a, b = TAU * k / n + math.pi / 6, TAU * (k + 1) / n + math.pi / 6
            if x > 4 and k == 1: continue
            p, q = (x, 4.2 * math.cos(a), 4.2 * math.sin(a)), (x, 4.2 * math.cos(b), 4.2 * math.sin(b))
            d.truss(p, q, 0.42, 7, 0.030, METAL, (1, 0, 0))
            F = along(p, (0, math.cos(a), math.sin(a)), (1, 0, 0))
            d.box(F, 0.78, 0.78, 0.6, WHITE, 0.08, 2)
            d.box(F @ T(0, 0, 0.3), 0.34, 0.5, 0.12, GRAPHITE, 0.03)
            d.box(F @ T(0, 0, 0.37), 0.12, 0.3, 0.04, AMBER, 0.01)
    for k in range(6):
        if k == 2: continue
        a = TAU * k / 6 + math.pi / 6
        y, z = 4.2 * math.cos(a), 4.2 * math.sin(a)
        d.truss((-5.4, y, z), (5.3, y, z), 0.42, 15, 0.030, METAL)
        d.lamp(along((-1.9, y * 0.93, z * 0.93), (0, -y, -z), (0, z, -y)) , 0.1, 0.05)
    # the clamps that hold the ship, and the workshop alongside
    for x in (-3.4, 2.9):
        for sg in (1, -1):
            d.bar((x, sg * 3.55, -2.0), (x, sg * 1.72, -0.75), 0.22, GRAPHITE, 0.03)
            d.cyl(along((x, sg * 3.0, -1.62), (0, -sg, 0.68)), 0.17, 0.9, 14, METAL, 0.02)
            d.box(along((x, sg * 1.8, -0.8), (0, -sg, 0.68)), 0.6, 0.6, 0.18, METAL, 0.03)
    F = T(0.0, 0, -5.1)
    d.box(F, 7.4, 3.0, 1.5, GRAPHITE, 0.16)
    d.skin(F @ T(0, 0, 0.75), 7.0, 2.6, 0.7)
    for sg in (1, -1):
        G = F @ T(0, sg * 1.5, 0) @ RX(-sg * math.pi / 2)
        d.skin(G, 7.0, 1.1, 0.6)
        d.windows(G @ T(-1.4, sg * 0.1, 0.09), 9, 0.32)
        d.lamp(G @ T(2.2, 0, 0.09), 1.6, 0.08)
    d.skin(F @ T(0, 0, -0.75) @ RX(math.pi), 7.0, 2.6, 0.9)
    d.clutter(F @ T(1.5, 0, 0.84), 3.6, 2.2, 22, (0.16, 0.6), (0.1, 0.5))
    d.port(F @ T(3.7, 0, 0) @ RY(math.pi / 2), 0.55)
    d.port(F @ T(-3.7, 0, 0) @ RY(-math.pi / 2), 0.55)
    for sg in (1, -1):
        d.truss((sg * 2.6, 0, -4.35), (sg * 2.6, 0, -3.75), 0.5, 1, 0.04)
        G = T(sg * 2.2, 0, -5.9)
        d.bar((sg * 2.2, 0, -5.8), (sg * 2.2, 0, -6.6), 0.2, METAL)
    d.wing(T(-2.2, 0.3, -6.7) @ RZ(math.pi / 2) @ RX(0.35), 5.6, 2.2, 5, 2)
    d.wing(T(2.2, 0.3, -6.7) @ RZ(math.pi / 2) @ RX(0.35), 5.6, 2.2, 5, 2)

    # two arms at work on it
    out = [s, d]
    for i, (x, sg) in enumerate(((0.9, 1), (-0.7, -1))):
        a = Node('arm%d' % i, 23 + i)
        a.origin = Vector((x, sg * 2.3, 3.55))
        a.cyl(T(0, 0, -0.2), 0.36, 0.4, 20, GRAPHITE, 0.04)
        a.cyl(T(0, 0, -0.42), 0.26, 0.26, 20, METAL, 0.03)
        p0, p1, p2 = Vector((0, 0, -0.4)), Vector((0.5, -sg * 0.9, -0.85)), Vector((-0.2, -sg * 1.15, -1.75))
        a.bar(p0, p1, 0.2, WHITE, 0.04)
        a.bar(p1, p2, 0.16, WHITE, 0.04)
        for p in (p1, p2): a.cyl(along(p, (1, 0, 0)) @ T(0, 0, -0.15), 0.17, 0.3, 16, METAL, 0.02)
        a.tube([p0 + Vector((0.12, 0, 0)), p1 + Vector((0.2, 0, 0.12)), p2 + Vector((0.16, 0, 0.1))], 0.035, 6, COPPER)
        a.lathe(along(p2, (0.1, -sg * 0.3, -1)), [(0.1, 0, GRAPHITE), (0.1, 0.22, METAL), (0.03, 0.4, COLD), (0, 0.42, COLD)], 10)
        out.append(a)
    return out


# ---------------------------------------------------------------------------
# 2016 · Arquitetura de larga escala: a city of six-sided modules, each its own piece
# ---------------------------------------------------------------------------
def hexa(n, M, r, h, top, lit=0.75):
    """one module: six walls of plates, a trim of light, and on its roof what it does"""
    R = n.rnd
    n.lathe(M @ RZ(math.pi / 6), [(0, 0, GRAPHITE), (r * 0.86, 0, GRAPHITE), (r, 0.16, GRAPHITE), (r, h - 0.16, GRAPHITE), (r * 0.9, h, GRAPHITE), (0, h, GRAPHITE)], 6)
    ap = r * math.cos(math.pi / 6)
    for k in range(6):
        F = M @ RZ(TAU * k / 6) @ T(ap, 0, h / 2) @ RY(math.pi / 2) @ RZ(math.pi / 2)
        n.skin(F, r * 0.92, h - 0.4, 0.8, skip=0.04, thick=(0.03, 0.08))
        q = R.random()
        if q < 0.6: n.windows(F @ T(0, (h * 0.18) * R.choice([-1, 1]), 0.08), int(r * 2.4), 0.3, 0.17, 0.2, lit)
        elif q < 0.8: n.lamp(F @ T(0, 0, 0.08), r * 0.6, 0.06)
        n.box(M @ RZ(TAU * k / 6 + math.pi / 6) @ T(r * 0.985, 0, h / 2), 0.16, 0.2, h * 0.96, METAL, 0.03)
    G = M @ T(0, 0, h)
    for k in range(6):
        a0 = TAU * k / 6 + 0.0
        n.lathe(G @ RZ(a0), [(r * 0.60, -0.02, GRAPHITE), (r * 0.60, 0.03, AMBER), (r * 0.64, 0.03, GRAPHITE), (r * 0.64, -0.02, GRAPHITE)], 5, AMBER, 0.06, TAU / 6 - 0.06)
    pts = lambda q: [(q * math.cos(TAU * k / 6), q * math.sin(TAU * k / 6)) for k in range(6)]
    n.plate(G @ RZ(math.pi / 6), pts(r * 0.56), 0.05, WHITE, 0.02)
    if top == 'dome':
        n.lathe(G @ T(0, 0, 0.04), [(r * 0.5, 0, METAL), (r * 0.5, 0.1, METAL), (r * 0.46, 0.12, WINDOW), (r * 0.42, r * 0.22, WINDOW), (r * 0.27, r * 0.38, WINDOW), (0, r * 0.45, METAL)], 18)
        for k in range(9): n.tube([G @ RZ(TAU * k / 9) @ Vector((r * 0.47 * math.cos(q), 0, 0.12 + r * 0.44 * math.sin(q))) for q in (0, 0.4, 0.8, 1.2, 1.5)], 0.025, 5, METAL)
    elif top == 'tower':
        for i, (q, zz) in enumerate(((0.42, 0.9), (0.32, 1.7), (0.2, 2.5))):
            n.box(G @ T(0, 0, zz / 2) @ RZ(0.3 * i), r * q, r * q, zz, WHITE if i % 2 == 0 else GRAPHITE, 0.05)
            n.lamp(G @ RZ(0.3 * i) @ T(r * q / 2 + 0.01, 0, zz - 0.18) @ RY(math.pi / 2) @ RZ(math.pi / 2), r * q * 0.7, 0.05)
        n.whip(G @ T(0, 0, 2.5), 1.3)
    elif top == 'tanks':
        for k in range(3):
            F = G @ RZ(TAU * k / 3) @ T(r * 0.28, 0, 0)
            n.lathe(F, [(0.1, 0, METAL), (r * 0.17, 0.12, FOIL), (r * 0.2, 0.3, FOIL), (r * 0.2, 0.9, FOIL), (r * 0.12, 1.1, METAL), (0, 1.14, METAL)], 16)
        n.tube([G @ Vector((r * 0.28, 0, 1.1)), G @ Vector((0, 0, 1.35)), G @ RZ(TAU / 3) @ Vector((r * 0.28, 0, 1.1))], 0.05, 6, COPPER)
    elif top == 'solar':
        for sg in (1, -1): n.wing(G @ T(0, sg * r * 0.12, 0.25) @ RZ(sg * math.pi / 2) @ RX(0.0), r * 1.1, r * 0.8, 2, 2)
        n.cyl(G, 0.24, 0.4, 14, METAL)
    elif top == 'dish': n.dish(G @ T(0, 0, 0.4) @ RX(0.5), r * 0.5); n.cyl(G, 0.2, 0.55, 14, GRAPHITE)
    elif top == 'port': n.port(G @ T(0, 0, 0.1), r * 0.34)
    else: n.clutter(G @ T(0, 0, 0.04), r * 0.8, r * 0.8, 12, (0.16, 0.5), (0.1, 0.5))
    # under it: what keeps it going
    B = M @ RX(math.pi)
    n.cyl(B, r * 0.4, 0.3, 18, METAL, 0.04)
    n.clutter(B @ T(0, 0, 0), r * 0.9, r * 0.9, 8, (0.16, 0.5), (0.1, 0.4))


def comb():
    c = Node('core', 31)
    r, p = 2.05, 2.05 * math.sqrt(3) + 0.16
    tops = ['tower', 'dome', 'tanks', 'solar', 'dish', 'port', 'yard']
    cells = {}
    for q in range(-2, 3):
        for s in range(-2, 3):
            if abs(q + s) <= 2: cells[(q, s)] = None
    at = lambda q, s: (p * (q + s / 2), p * s * math.sqrt(3) / 2)
    away = {(2, -1): 'm0', (-1, 2): 'm1', (1, 1): 'm2', (-2, 0): 'm3'}
    hole = {(-2, 1), (0, -2)}
    k = 0
    out = [c]
    for (q, s) in sorted(cells):
        if (q, s) in hole: continue
        x, y = at(q, s)
        ring = max(abs(q), abs(s), abs(q + s))
        h = {0: 2.6, 1: 1.9, 2: 1.35}[ring] + 0.3 * c.rnd.random()
        top = 'tower' if ring == 0 else tops[1 + k % 6]
        k += 1
        if (q, s) in away:
            m = Node(away[(q, s)], 40 + k)
            m.origin = Vector((x, y, -h / 2))
            hexa(m, Matrix(), r, h, top)
            for j in range(6): m.bell(RZ(TAU * j / 6 + math.pi / 6) @ T(r * 0.72, 0, 0.02) @ RX(math.pi), 0.2, 0.34)
            out.append(m)
        else:
            hexa(c, T(x, y, -h / 2), r, h, top)
            for j in range(3):  # joined to those next to it
                a = TAU * j / 6 + math.pi / 3 * 0
                nb = [(q + 1, s), (q, s + 1), (q - 1, s + 1)][j]
                if nb in cells and nb not in hole and nb not in away:
                    X, Y = at(*nb)
                    mx, my, d = (x + X) / 2, (y + Y) / 2, Vector((X - x, Y - y, 0)).normalized()
                    c.box(along((mx, my, 0.12), d), 0.7, 1.0, 0.3, METAL, 0.05)
    # below: the keel that carries the whole of it, and its engines
    for a in (0, math.pi / 3, 2 * math.pi / 3):
        d = Vector((math.cos(a), math.sin(a), 0)) * p * 1.6
        c.truss(-d + Vector((0, 0, -2.0)), d + Vector((0, 0, -2.0)), 0.6, 11, 0.045, METAL)
    c.cyl(T(0, 0, -4.4), 1.1, 2.6, 32, GRAPHITE, 0.12)
    c.wrap(T(0, 0, -4.4), 1.1, 0.15, 2.4, 4, 10, seg=3)
    c.lathe(T(0, 0, -4.7), [(1.15, 0.2, GRAPHITE), (1.32, 0.25, AMBER), (1.32, 0.4, GRAPHITE), (1.15, 0.45, GRAPHITE)], 48, close=True)
    for j in range(3):
        a = TAU * j / 3
        c.bell(T(0.5 * math.cos(a), 0.5 * math.sin(a), -4.4) @ RX(math.pi), 0.5, 0.95)
    return out


# ---------------------------------------------------------------------------
# 2025 · Orquestração e agentes: a mind at work, held inside the rings of who answers for it
# ---------------------------------------------------------------------------
def mind():
    I = Matrix()
    c = Node('core', 51)
    # twenty faces, cut, each a plate a little off the light inside
    b = bmesh.new()
    bmesh.ops.create_icosphere(b, subdivisions=3, radius=1)
    c.lathe(I, [(0, -2.15, TEAL)] + [(2.15 * math.cos(q), 2.15 * math.sin(q), TEAL) for q in [(-80 + 10 * i) * math.pi / 180 for i in range(17)]] + [(0, 2.15, TEAL)], 40)
    R = c.rnd
    for f in b.faces:
        o = f.calc_center_median().normalized()
        up = R.choice([0.10, 0.10, 0.16, 0.24])
        if R.random() < 0.07: continue
        F = along(o * 2.2, o)
        inv = F.inverted()
        pts = [inv @ (v.co.normalized() * 2.2) for v in f.verts]
        pts = [(q.x * 0.90, q.y * 0.90) for q in pts]
        c.plate(F, pts, up, R.choice([GRAPHITE, GRAPHITE, WHITE, METAL, GRAPHITE]), 0.05)
        if R.random() < 0.22: c.cyl(F @ T(0, 0, up), 0.07, 0.06, 10, TEAL, 0.01)
    b.free()
    for s in (1, -1):
        F = T(0, 0, s * 2.2) @ (I if s > 0 else RX(math.pi))
        c.port(F @ T(0, 0, 0.1), 0.6)
    out = [c]
    # three rings, one inside the other: people's (amber)
    for i, (r, w) in enumerate(((3.6, 0.42), (4.6, 0.5), (5.8, 0.62))):
        g = Node('ring%d' % i, 52 + i)
        h = w * 0.55
        g.lathe(I, [(r - h / 2, -w / 2 + 0.06), (r - h / 2 + 0.06, -w / 2), (r + h / 2 - 0.06, -w / 2), (r + h / 2, -w / 2 + 0.06), (r + h / 2, w / 2 - 0.06), (r + h / 2 - 0.06, w / 2), (r - h / 2 + 0.06, w / 2), (r - h / 2, w / 2 - 0.06)], 112, GRAPHITE, close=True)
        n = 24 + i * 8
        g.wrap(I, r + h / 2, -w / 2 + 0.07, w / 2 - 0.07, 1, n, seg=2, skip=0.12, mats=((WHITE, 6), (METAL, 3), (GRAPHITE, 2)))
        for s in (1, -1): sectors(g, (I if s > 0 else RX(math.pi)) @ T(0, 0, w / 2), r - h / 2 + 0.05, r + h / 2 - 0.05, 1, n, seg=2, skip=0.25, thick=(0.02, 0.05), mats=((WHITE, 5), (METAL, 4), (COPPER, 1)))
        for k in range(n // 2):
            a = TAU * k / (n // 2)
            g.lathe(I, [(r - h / 2 + 0.01, -0.05, GRAPHITE), (r - h / 2 - 0.03, -0.05, AMBER), (r - h / 2 - 0.03, 0.05, GRAPHITE), (r - h / 2 + 0.01, 0.05, GRAPHITE)], 4, AMBER, a, a + TAU / (n // 2) * 0.62)
        for k in range(2):  # the pivots it turns on
            F = RZ(math.pi * k + (math.pi / 2 if i % 2 else 0)) @ T(r, 0, 0) @ RY(math.pi / 2)
            g.box(F, w * 1.5, w * 1.9, h * 1.9, WHITE, 0.07, 2)
            g.cyl(F @ T(0, 0, h * 0.8), w * 0.42, 0.44, 20, METAL, 0.04)
            g.cyl(F @ RX(math.pi) @ T(0, 0, h * 0.8), w * 0.3, 0.3, 20, METAL, 0.04)
        for k in range(4):
            a = TAU * (k + 0.5) / 4
            F = RZ(a) @ T(r + h / 2, 0, 0) @ RY(math.pi / 2)
            g.clutter(F, w * 0.6, 1.2, 4, (0.1, 0.26), (0.05, 0.16))
        out.append(g)
    # the cradle it all hangs in
    d = Node('cradle', 58)
    F = T(0, 0, 0)
    d.lathe(F, [(6.5, -0.4), (6.7, -0.55), (7.3, -0.55), (7.5, -0.4), (7.5, 0.4), (7.3, 0.55), (6.7, 0.55), (6.5, 0.4)], 72, GRAPHITE, math.pi * 1.08, math.pi * 1.92, close=True)
    d.wrap(F, 7.5, -0.36, 0.36, 2, 26, seg=2, a0=math.pi * 1.09, a1=math.pi * 1.91)
    for s in (1, -1): sectors(d, (I if s > 0 else RX(math.pi) ) @ T(0, 0, 0.55), 6.72, 7.28, 1, 26, (math.pi * 1.09 if s > 0 else math.pi * 0.09), (math.pi * 1.91 if s > 0 else math.pi * 0.91), seg=2)
    for a in (math.pi * 1.08, math.pi * 1.92):
        F = RZ(a) @ T(6.95, 0, 0)
        d.box(F, 1.3, 1.3, 1.6, WHITE, 0.14, 2)
        d.box(F, 1.4, 0.5, 1.7, GRAPHITE, 0.06)
        d.cyl(F @ RY(-math.pi / 2) @ T(0, 0, 0.5), 0.4, 0.7, 24, METAL, 0.05)
        for s in (1, -1): d.lamp(F @ T(0, 0, s * 0.82) @ (I if s > 0 else RX(math.pi)), 0.7, 0.07)
    # its foot: where people work
    F = T(0, -8.2, 0)
    d.box(F, 4.6, 2.0, 2.6, GRAPHITE, 0.2)
    for s in (1, -1):
        G = F @ T(0, 0, s * 1.3) @ (I if s > 0 else RY(math.pi))
        d.skin(G, 4.2, 1.6, 0.6)
        d.windows(G @ T(-0.5, 0.25, 0.09), 8, 0.32, 0.2, 0.28)
        d.windows(G @ T(-0.5, -0.3, 0.09), 8, 0.32, 0.2, 0.28)
        d.lamp(G @ T(1.55, 0, 0.09) @ RZ(math.pi / 2), 1.1, 0.08)
    for s in (1, -1): d.skin(F @ T(s * 2.3, 0, 0) @ RY(s * math.pi / 2), 2.2, 1.6, 0.6); d.port(F @ T(s * 2.4, 0, 0) @ RY(s * math.pi / 2), 0.5)
    d.skin(F @ T(0, -1.0, 0) @ RX(math.pi / 2), 4.2, 2.2, 0.7)
    d.clutter(F @ T(0, -1.05, 0) @ RX(math.pi / 2), 3.6, 1.8, 24, (0.2, 0.7), (0.1, 0.6))
    for s in (1, -1):
        d.bar((s * 1.4, -7.2, 0), (s * 2.6, -6.6, 0), 0.4, METAL, 0.05)
        d.wing(T(s * 1.2, -9.3, 0) @ RX(math.pi / 2) @ RZ(0 if s > 0 else math.pi) @ T(1.2, 0, 0) @ RX(0.2), 5.4, 2.0, 5, 2)
    d.whip(F @ T(1.2, -1.0, 0.6) @ RX(math.pi / 2), 2.2)
    out.append(d)
    return out


# an agent: small, quick, one eye
def drone():
    n = Node('body', 61)
    I = Matrix()
    n.lathe(I, [(0, -0.34, GRAPHITE)] + [(0.36 * math.cos(q), 0.34 * math.sin(q), WHITE if q > 0.15 else GRAPHITE) for q in [(-75 + 15 * i) * math.pi / 180 for i in range(11)]] + [(0, 0.34, WHITE)], 26)
    n.lathe(I, [(0.355, -0.03, GRAPHITE), (0.385, -0.03, TEAL), (0.385, 0.03, GRAPHITE), (0.355, 0.03, GRAPHITE)], 40, close=True)
    # the eye, looking along +y
    F = T(0, 0.32, 0.02) @ RX(-math.pi / 2)
    n.lathe(F, [(0.24, -0.06, GRAPHITE), (0.23, 0.05, METAL), (0.18, 0.09, METAL), (0.16, 0.05, DARK), (0.09, 0.05, TEAL), (0, 0.075, TEAL)], 28)
    for s in (1, -1):
        G = T(s * 0.38, 0, 0)
        n.bar(G @ Vector((-0.06, 0, 0)), G @ Vector((0.22, 0, 0.02)), 0.07, METAL, 0.01)
        n.lathe(G @ T(0.42, 0, 0.02), [(0.20, -0.07, WHITE), (0.24, -0.05, WHITE), (0.24, 0.05, WHITE), (0.20, 0.07, GRAPHITE), (0.165, 0.05, TEAL), (0.165, -0.05, GRAPHITE)], 28, close=True)
        n.cyl(G @ T(0.42, 0, -0.03), 0.05, 0.1, 12, GRAPHITE, 0.01)
        for k in range(3): n.bar(G @ T(0.42, 0, 0.02) @ RZ(TAU * k / 3) @ Vector((0.03, 0, 0)), G @ T(0.42, 0, 0.02) @ RZ(TAU * k / 3) @ Vector((0.18, 0, 0)), 0.02, METAL)
    n.whip(T(0, -0.1, 0.32) @ RX(0.3), 0.3, 0.009)
    n.box(T(0, -0.33, -0.02), 0.24, 0.16, 0.2, GRAPHITE, 0.03)
    n.lathe(T(0, -0.40, -0.02) @ RX(math.pi / 2), [(0.05, 0, METAL), (0.08, 0.08, METAL), (0.06, 0.08, TEAL), (0, 0.03, TEAL)], 14)
    return [n]


# ---------------------------------------------------------------------------
# AI-DLC: a gate where a person says yes, and it opens
# ---------------------------------------------------------------------------
def gate():
    I = Matrix()
    f = Node('frame', 71)
    ri, ro, z = 2.45, 3.25, 0.42
    f.lathe(I, [(ri, -z + 0.12), (ri + 0.12, -z), (ro - 0.18, -z), (ro, -z + 0.18), (ro, z - 0.18), (ro - 0.18, z), (ri + 0.12, z), (ri, z - 0.12)], 96, GRAPHITE, close=True)
    f.wrap(I, ro, -z + 0.2, z - 0.2, 1, 30, seg=2, skip=0.08)
    for s in (1, -1):
        F = I if s > 0 else RX(math.pi)
        sectors(f, F @ T(0, 0, z), 2.92, ro - 0.2, 1, 36, seg=2, skip=0.05)
        for k in range(12):  # the light that says whether it may be gone through
            a = TAU * k / 12
            f.lathe(F @ T(0, 0, z), [(2.68, -0.02, GRAPHITE), (2.68, 0.05, AMBER), (2.84, 0.05, GRAPHITE), (2.84, -0.02, GRAPHITE)], 6, AMBER, a + 0.05, a + TAU / 12 - 0.05)
    for k in range(6):
        F = RZ(TAU * k / 6 + math.pi / 6)
        f.box(F @ T(ro - 0.02, 0, 0), 0.62, 0.95, 1.16, WHITE, 0.09, 2)
        f.box(F @ T(ro - 0.02, 0, 0), 0.70, 0.36, 1.26, GRAPHITE, 0.04)
        f.cyl(F @ T(ro + 0.2, 0, 0) @ RY(math.pi / 2), 0.17, 0.3, 18, METAL, 0.03)
        for s in (1, -1): f.box(F @ T(ro - 0.02, 0, s * 0.64), 0.4, 0.09, 0.03, AMBER, 0.005)
    for k in range(3):
        F = RZ(TAU * k / 3 - math.pi / 2) @ T(ro + 0.06, 0, 0) @ RY(math.pi / 2)
        f.clutter(F, 0.6, 1.3, 7, (0.12, 0.36), (0.08, 0.26))
        f.whip(F @ T(0, 0.4, 0), 0.8)
    out = [f]
    # its leaves: six, drawn back into the frame one beside the other
    for k in range(6):
        b = Node('leaf%d' % k, 80 + k)
        a0 = TAU * k / 6
        d = Vector((math.cos(a0), math.sin(a0), 0))
        c60, s60 = math.cos(TAU / 12), math.sin(TAU / 12)
        F = RZ(a0) @ T(0, 0, -0.09)
        r = 2.62
        pts = [(0.05, 0.0), (r * c60 * 0.985, -r * s60 * 0.95), (r * 0.985, 0), (r * c60 * 0.985, r * s60 * 0.95)]
        b.plate(F, pts, 0.18, GRAPHITE, 0.03)
        for s in (1, -1):
            G = F @ T(0, 0, 0.18) if s > 0 else F @ RX(math.pi)
            b.plate(G, [(0.62, 0), (r * c60 * 0.86, -r * s60 * 0.62), (r * 0.86, 0), (r * c60 * 0.86, r * s60 * 0.62)], 0.05, WHITE, 0.02)
            b.box(G @ T(1.55, 0, 0.06), 1.25, 0.08, 0.03, AMBER, 0.006)
            for q in (1, -1): b.box(G @ RZ(q * TAU / 12 * 0.82) @ T(1.55, 0, 0.03), 1.3, 0.05, 0.05, METAL, 0.01)
        out.append(b)
    return out


# ---------------------------------------------------------------------------
# The platform: five decks, one over the other
# ---------------------------------------------------------------------------
def deck_body(n, r, h, mats=((WHITE, 8), (GRAPHITE, 2), (METAL, 1)), light=AMBER):
    """an eight-sided deck, its floor at z = 0"""
    n.lathe(RZ(math.pi / 8), [(0, -h, GRAPHITE), (r * 0.82, -h, GRAPHITE), (r, -h * 0.55, GRAPHITE), (r, -0.12, GRAPHITE), (r * 0.985, 0, GRAPHITE), (0, 0, GRAPHITE)], 8)
    ap = r * math.cos(math.pi / 8)
    side = 2 * r * math.sin(math.pi / 8)
    for k in range(8):
        F = RZ(TAU * k / 8) @ T(ap, 0, -h * 0.30) @ RY(math.pi / 2) @ RZ(math.pi / 2)
        n.skin(F, side * 0.96, h * 0.42, 0.7, skip=0.04, thick=(0.03, 0.08), mats=mats)
        n.lamp(F @ T(0, -h * 0.36, -0.03), side * 0.7, 0.055, light)
        n.box(RZ(TAU * (k + 0.5) / 8) @ T(r * 0.99, 0, -h * 0.33), 0.22, 0.26, h * 0.62, METAL, 0.04)
    # the floor: plates, a walk round it
    n.skin(I_(), ap * 1.36, ap * 1.36, 0.9, skip=0.05, thick=(0.02, 0.05), mats=((GRAPHITE, 6), (WHITE, 3), (METAL, 1)))
    n.clutter(T(0, 0, -h) @ RX(math.pi), r * 1.0, r * 1.0, 16, (0.2, 0.7), (0.1, 0.4))


def I_(): return Matrix()


def decks():
    out = []
    R, H = 4.6, 0.62
    # the foundation: what was there before, made safe to build on
    d = Node('d0', 90)
    deck_body(d, R * 1.06, 0.9)
    for x, y in ((-2.2, -1.6), (-2.2, 0.2), (-2.2, 2.0)):
        d.lathe(T(x, y, 0.05), [(0.72, 0, METAL), (0.78, 0.1, WHITE), (0.78, 1.0, WHITE), (0.6, 1.25, WHITE), (0, 1.32, METAL)], 26)
        for z in (0.3, 0.6, 0.9): d.lathe(T(x, y, 0.05), [(0.77, z - 0.03, METAL), (0.82, z - 0.02, COPPER), (0.82, z + 0.02, METAL), (0.77, z + 0.03, METAL)], 26)
    d.tube([(-1.45, -1.6, 0.5), (-0.6, -1.6, 0.5), (-0.6, 2.0, 0.5), (-1.45, 2.0, 0.5)], 0.09, 10, COPPER)
    d.tube([(-1.45, 0.2, 0.8), (0.4, 0.2, 0.8), (0.4, 0.2, 0.1)], 0.09, 10, METAL)
    for i in range(3):
        for j in range(4):  # the old systems, still running
            F = T(1.15 + i * 0.85, -2.0 + j * 1.05, 0.55)
            d.box(F, 0.62, 0.8, 1.1, GRAPHITE, 0.05)
            for q in range(4): d.box(F @ T(-0.32, 0, -0.35 + q * 0.23), 0.03, 0.55, 0.05, AMBER if d.rnd.random() < 0.5 else COLD, 0.005)
            d.box(F @ T(0, 0, 0.56), 0.4, 0.5, 0.06, METAL, 0.01)
    out.append(d)
    # governance: a wall round it, one way in, and the record of everything
    d = Node('d1', 91)
    deck_body(d, R, H)
    for k in range(20):
        if k in (9, 10): continue
        a = TAU * (k + 0.5) / 20
        F = RZ(a) @ T(3.55, 0, 0.42)
        d.box(F, 0.26, 1.02, 0.84, WHITE if k % 3 else GRAPHITE, 0.05)
        d.box(F @ T(0.14, 0, 0.18), 0.03, 0.7, 0.10, AMBER, 0.006)
        d.box(F @ T(-0.14, 0, 0.18), 0.03, 0.7, 0.10, AMBER, 0.006)
    for s in (1, -1):
        F = T(-3.55, s * 0.72, 0.75)
        d.box(F, 0.6, 0.4, 1.5, WHITE, 0.07, 2)
        d.lamp(F @ T(-0.31, 0, 0) @ RY(-math.pi / 2), 1.0, 0.09)
    d.box(T(-3.55, 0, 1.42), 0.5, 1.8, 0.22, GRAPHITE, 0.05)
    for i in range(3):
        for j in range(3):
            F = T(-0.9 + i * 0.95, -0.95 + j * 0.95, 0)
            h = 1.5 if i == j == 1 else 1.05
            d.lathe(F @ RZ(math.pi / 4), [(0.42, 0, GRAPHITE), (0.42, h, GRAPHITE), (0.36, h + 0.06, METAL), (0, h + 0.06, METAL)], 4)
            for z in range(int(h / 0.16)): d.box(F @ T(0, 0, 0.12 + z * 0.16), 0.63, 0.63, 0.045, AMBER if (z + i + j) % 3 == 0 else COLD if (z * 3 + i) % 5 == 0 else METAL, 0.005)
    out.append(d)
    # orchestration: everything goes through the ring in the middle
    d = Node('d2', 92)
    deck_body(d, R, H, light=TEAL)
    d.lathe(T(0, 0, 0.75), [(1.35, -0.22), (1.42, -0.3), (1.78, -0.3), (1.85, -0.22), (1.85, 0.22), (1.78, 0.3), (1.42, 0.3), (1.35, 0.22)], 56, GRAPHITE, close=True)
    d.wrap(T(0, 0, 0.75), 1.85, -0.2, 0.2, 1, 22, seg=2, skip=0.1)
    for s in (1, -1): d.lathe(T(0, 0, 0.75), [(1.52, s * 0.29, GRAPHITE), (1.52, s * 0.34, TEAL), (1.68, s * 0.34, GRAPHITE), (1.68, s * 0.29, GRAPHITE)], 56, close=True)
    d.lathe(T(0, 0, 0.75), [(0, -0.62, TEAL)] + [(0.62 * math.cos(q), 0.62 * math.sin(q), TEAL) for q in [(-75 + 15 * i) * math.pi / 180 for i in range(11)]] + [(0, 0.62, TEAL)], 24)
    for k in range(5): d.lathe(T(0, 0, 0.75) @ RX(TAU * k / 10) @ RZ(0.3), [(0.64, -0.045), (0.72, -0.045), (0.72, 0.045), (0.64, 0.045)], 36, GRAPHITE, close=True)
    for k in range(8):
        a = TAU * (k + 0.5) / 8
        F = RZ(a)
        d.tube([F @ Vector((1.8, 0, 0.75)), F @ Vector((2.4, 0, 0.75)), F @ Vector((2.9, 0, 0.35)), F @ Vector((3.3, 0, 0.35))], 0.10, 10, METAL)
        d.box(F @ T(3.55, 0, 0.35), 0.7, 0.9, 0.7, WHITE, 0.07, 2)
        d.box(F @ T(3.55, 0, 0.72), 0.45, 0.6, 0.08, GRAPHITE, 0.02)
        d.box(F @ T(3.55, 0, 0.77), 0.30, 0.42, 0.03, TEAL, 0.01)
    out.append(d)
    # the agents, each with a place of its own
    d = Node('d3', 93)
    deck_body(d, R, H, light=TEAL)
    for k in range(7):
        x, y = (0, 0) if k == 6 else (2.35 * math.cos(TAU * k / 6), 2.35 * math.sin(TAU * k / 6))
        d.lathe(T(x, y, 0.04), [(0.92, 0, GRAPHITE), (0.92, 0.12, METAL), (0.84, 0.16, TEAL), (0.76, 0.16, GRAPHITE), (0.7, 0.10, WHITE), (0.3, 0.10, GRAPHITE), (0, 0.10, GRAPHITE)], 30)
        for j in range(3):
            F = T(x, y, 0) @ RZ(TAU * j / 3 + 0.5)
            d.bar(F @ Vector((0.88, 0, 0.1)), F @ Vector((0.98, 0, 0.75)), 0.09, WHITE, 0.02)
            d.box(F @ T(0.94, 0, 0.78), 0.2, 0.12, 0.08, TEAL, 0.01)
    out.append(d)
    # the experience: where people come in
    d = Node('d4', 94)
    deck_body(d, R * 0.98, H)
    d.lathe(T(0, 0, 0.02), [(1.75, 0, METAL), (1.75, 0.18, METAL), (1.66, 0.2, WINDOW), (1.5, 0.72, WINDOW), (1.05, 1.25, WINDOW), (0.5, 1.5, METAL), (0, 1.54, METAL)], 28)
    for k in range(14): d.tube([RZ(TAU * k / 14) @ Vector(q) for q in ((1.70, 0, 0.2), (1.54, 0, 0.74), (1.08, 0, 1.28), (0.5, 0, 1.53))], 0.03, 5, METAL)
    d.whip(T(0, 0, 1.5), 1.0)
    for k in range(6):  # screens turned to whoever comes
        F = RZ(TAU * (k + 0.5) / 6) @ T(3.0, 0, 0.62)
        d.bar(F @ Vector((0, 0, -0.6)), F @ Vector((0, 0, -0.1)), 0.14, METAL, 0.02)
        d.box(F @ T(0.02, 0, 0.18), 0.12, 1.5, 0.9, GRAPHITE, 0.04)
        d.box(F @ T(0.09, 0, 0.18), 0.02, 1.36, 0.76, SCREEN, 0.004)
    out.append(d)
    # what joins them
    n = Node('spine', 95)
    for k in range(4):
        F = RZ(TAU * (k + 0.5) / 4)
        n.tube([F @ Vector((R * 0.80, 0, -0.5)), F @ Vector((R * 0.80, 0, 0.5))], 0.16, 12, METAL)
        n.tube([F @ Vector((R * 0.80, 0.34, -0.5)), F @ Vector((R * 0.80, 0.34, 0.5))], 0.06, 8, COPPER)
    out.append(n)
    return out


# ---------------------------------------------------------------------------
# Maturity: four places, each with more standing on it than the one before
# ---------------------------------------------------------------------------
def island(n, x, y, h, edge=0.5):
    """a slab with cut corners, x by y, its floor at z = 0; what holds it up under it"""
    c = edge
    pts = [(-x / 2 + c, -y / 2), (x / 2 - c, -y / 2), (x / 2, -y / 2 + c), (x / 2, y / 2 - c), (x / 2 - c, y / 2), (-x / 2 + c, y / 2), (-x / 2, y / 2 - c), (-x / 2, -y / 2 + c)]
    n.plate(T(0, 0, -h), pts, h, GRAPHITE, 0.05)
    n.skin(I_(), x - c * 1.2, y - c * 1.2, 0.75, skip=0.03, thick=(0.02, 0.05), mats=((GRAPHITE, 4), (WHITE, 5), (METAL, 1)))
    for s in (1, -1):
        G = T(0, s * y / 2, -h / 2) @ RX(-s * math.pi / 2)
        n.skin(G, x - 2 * c, h * 0.86, 0.7, skip=0.04)
        n.lamp(G @ T(0, 0, 0.08), (x - 2 * c) * 0.7, 0.07)
        G = T(s * x / 2, 0, -h / 2) @ RY(s * math.pi / 2)
        n.skin(G, h * 0.86, y - 2 * c, 0.7, skip=0.04)
    B = T(0, 0, -h) @ RX(math.pi)
    n.clutter(B, x * 0.8, y * 0.7, int(x * 3), (0.2, 0.7), (0.1, 0.5))
    for s in (1, -1): n.bell(B @ T(s * x * 0.32, 0, 0.15), 0.34, 0.55)


def levels():
    out = []
    W, D = 6.4, 3.4
    # 1: one team, one dome, everything measured
    n = Node('l0', 101); island(n, W, D, 0.5)
    n.lathe(T(-1.2, 0.2, 0.03), [(0.95, 0, METAL), (0.95, 0.16, METAL), (0.88, 0.18, WINDOW), (0.70, 0.55, WINDOW), (0.35, 0.80, WINDOW), (0, 0.88, METAL)], 22)
    for k in range(8): n.tube([T(-1.2, 0.2, 0) @ RZ(TAU * k / 8) @ Vector(q) for q in ((0.92, 0, 0.18), (0.73, 0, 0.58), (0.36, 0, 0.84))], 0.025, 5, METAL)
    n.lathe(T(1.3, -0.1, 0.03), [(0.8, 0, METAL), (0.8, 0.06, AMBER), (0.72, 0.06, GRAPHITE), (0, 0.06, GRAPHITE)], 32)
    n.whip(T(2.5, 0.9, 0), 1.5); n.box(T(2.3, 0.9, 0.2), 0.7, 0.6, 0.4, WHITE, 0.05); n.clutter(T(0.2, 1.1, 0.03), 1.2, 0.6, 6)
    out.append(n)
    # 2: what everything after it stands on
    n = Node('l1', 102); island(n, W, D, 0.75)
    for x in (-2.0, -0.7, 0.6):
        n.box(T(x, 0.5, 0.5), 1.0, 1.4, 1.0, WHITE, 0.07, 2)
        n.windows(T(x, -0.2, 0.55) @ RX(math.pi / 2), 3, 0.26, 0.15, 0.2)
        n.box(T(x, 0.5, 1.03), 0.7, 1.0, 0.1, GRAPHITE, 0.03)
    n.tube([(-2.6, -0.7, 0.12), (2.4, -0.7, 0.12)], 0.09, 8, COPPER); n.tube([(-2.6, -0.95, 0.12), (2.4, -0.95, 0.12)], 0.09, 8, METAL)
    n.lathe(T(2.1, 0.3, 0.03), [(0.55, 0, METAL), (0.6, 0.1, FOIL), (0.6, 1.0, FOIL), (0.4, 1.25, METAL), (0, 1.3, METAL)], 20)
    n.whip(T(1.4, 1.1, 0), 1.7); n.lamp(T(0, -1.3, 0.02), 4.4, 0.06, TEAL)
    out.append(n)
    # 3: many at once
    n = Node('l2', 103); island(n, W, D, 0.75)
    R = n.rnd
    for i in range(6):
        for j in range(2):
            x, y = -2.3 + i * 0.92, 0.95 - j * 1.05
            if (i, j) in ((2, 1), (5, 1)): continue
            h = R.uniform(0.6, 1.5) * (1.25 if j == 0 else 0.8)
            n.box(T(x, y, h / 2), 0.7, 0.75, h, R.choice([WHITE, WHITE, GRAPHITE]), 0.05)
            n.box(T(x, y, h), 0.45, 0.5, 0.14, METAL, 0.03)
            for z in range(int(h / 0.34)): n.box(T(x, y - 0.385, 0.25 + z * 0.34), 0.46, 0.03, 0.12, WINDOW if R.random() < 0.8 else DARK, 0.005)
    n.dish(T(-0.45, -0.45, 0.35) @ RX(0.7), 0.55); n.cyl(T(-0.45, -0.45, 0), 0.12, 0.45, 12, GRAPHITE)
    n.lathe(T(2.3, -0.5, 0.03), [(0.55, 0, METAL), (0.55, 0.06, TEAL), (0.47, 0.06, GRAPHITE), (0, 0.06, GRAPHITE)], 28)
    n.lamp(T(0, -1.35, 0.02), 4.8, 0.06, TEAL); n.whip(T(-2.7, 1.2, 0), 2.0)
    out.append(n)
    # 4: it runs by itself, with people in the tower over it
    n = Node('l3', 104); island(n, W, D, 0.75)
    for i, (q, z0, z1) in enumerate(((1.5, 0, 0.8), (1.1, 0.8, 1.7), (0.7, 1.7, 2.6))):
        n.lathe(T(0, 0.3, 0) @ RZ(math.pi / 8 * i), [(q, z0, WHITE), (q * 0.92, z1 - 0.08, GRAPHITE), (q * 0.8, z1, GRAPHITE), (0, z1, GRAPHITE)], 8)
        n.lathe(T(0, 0.3, 0), [(q * 1.0, z0 + 0.30, GRAPHITE), (q * 1.05, z0 + 0.30, WINDOW), (q * 1.04, z0 + 0.5, GRAPHITE), (q * 0.96, z0 + 0.5, GRAPHITE)], 32, close=True)
    n.lathe(T(0, 0.3, 2.6), [(0.5, 0, METAL), (0.95, 0.12, WHITE), (0.98, 0.18, WINDOW), (0.92, 0.42, WHITE), (0.6, 0.55, GRAPHITE), (0, 0.58, METAL)], 32)
    n.whip(T(0, 0.3, 3.15), 1.0)
    n.lathe(T(0, 0.3, 1.75) @ RX(0.24), [(1.85, -0.06, METAL), (1.95, -0.08, WHITE), (2.08, -0.05, AMBER), (2.08, 0.05, WHITE), (1.95, 0.08, METAL), (1.85, 0.06, METAL)], 72, close=True)
    for s in (1, -1):
        for y in (-0.8, 0.8):
            n.lathe(T(s * 2.3, y, 0.03), [(0.5, 0, METAL), (0.5, 0.06, TEAL), (0.42, 0.06, GRAPHITE), (0, 0.06, GRAPHITE)], 24)
        n.box(T(s * 2.2, 0, 0.3), 0.8, 0.5, 0.6, WHITE, 0.05)
    n.lamp(T(0, -1.35, 0.02), 4.8, 0.06, TEAL)
    out.append(n)
    return out


# ---------------------------------------------------------------------------
# Your seat: a table for four, and what is on it
# ---------------------------------------------------------------------------
def table():
    t = Node('table', 111)
    I = Matrix()
    t.lathe(I, [(0, -0.9, GRAPHITE), (1.1, -0.9, GRAPHITE), (1.25, -0.8, METAL), (0.8, -0.55, GRAPHITE), (0.55, -0.1, GRAPHITE), (0.6, 0.35, GRAPHITE), (1.9, 0.62, GRAPHITE), (2.45, 0.68, WHITE), (2.55, 0.74, WHITE), (2.55, 0.82, METAL), (2.45, 0.88, GRAPHITE), (1.62, 0.88, GRAPHITE), (1.55, 0.80, DARK), (0, 0.80, DARK)], 72)
    t.lathe(I, [(1.60, 0.86, GRAPHITE), (1.60, 0.90, AMBER), (1.68, 0.90, GRAPHITE), (1.68, 0.86, GRAPHITE)], 72, close=True)
    sectors(t, T(0, 0, 0.88), 1.76, 2.42, 1, 20, seg=3, skip=0.0, thick=(0.02, 0.035), mats=((GRAPHITE, 5), (WHITE, 2), (METAL, 1)))
    for k in range(4):
        F = RZ(TAU * k / 4) @ T(2.1, 0, 0.92)
        t.box(F @ RY(-0.12), 0.42, 0.9, 0.06, GRAPHITE, 0.02)
        t.box(F @ RY(-0.12) @ T(0, 0, 0.04), 0.34, 0.8, 0.02, SCREEN, 0.004)
    # the floor under it all
    t.lathe(T(0, 0, -0.9), [(0, -0.35, GRAPHITE), (3.9, -0.35, GRAPHITE), (4.75, -0.2, GRAPHITE), (4.9, -0.08, METAL), (4.8, 0, GRAPHITE), (0, 0, GRAPHITE)], 72)
    sectors(t, T(0, 0, -0.9), 1.4, 4.0, 3, 32, seg=2, skip=0.04, thick=(0.015, 0.035), mats=((GRAPHITE, 6), (WHITE, 2), (METAL, 1)))
    for k in range(24):
        a = TAU * k / 24
        t.lathe(T(0, 0, -0.9), [(4.2, -0.02, GRAPHITE), (4.2, 0.03, AMBER), (4.32, 0.03, GRAPHITE), (4.32, -0.02, GRAPHITE)], 5, AMBER, a + 0.03, a + TAU / 24 - 0.03)
    t.wrap(T(0, 0, -0.9), 4.72, -0.2, -0.04, 1, 36, seg=2, skip=0.1, thick=(0.02, 0.05))
    t.clutter(T(0, 0, -1.25) @ RX(math.pi), 5, 5, 26, (0.2, 0.7), (0.1, 0.5))
    for k in range(4): t.bell(RZ(TAU * (k + 0.5) / 4) @ T(3.0, 0, -1.2) @ RX(math.pi), 0.42, 0.7)
    out = [t]
    for k in range(4):
        c = Node('seat%d' % k, 112 + k)
        a = TAU * k / 4
        c.origin = Vector((3.35 * math.cos(a), 3.35 * math.sin(a), -0.9))
        F = RZ(a)  # (its back to +x, away from the table)
        c.lathe(I, [(0, 0, METAL), (0.42, 0, METAL), (0.42, 0.06, GRAPHITE), (0.12, 0.14, METAL), (0.1, 0.62, METAL), (0, 0.62, METAL)], 24)
        c.box(F @ T(0, 0, 0.70), 0.82, 0.86, 0.16, GRAPHITE, 0.06, 2)
        c.box(F @ T(-0.02, 0, 0.80), 0.70, 0.70, 0.10, WHITE, 0.05, 2)
        c.box(F @ T(0.40, 0, 1.22) @ RY(0.16), 0.14, 0.82, 1.05, GRAPHITE, 0.06, 2)
        c.box(F @ T(0.32, 0, 1.18) @ RY(0.16), 0.09, 0.66, 0.80, WHITE, 0.05, 2)
        c.box(F @ T(0.50, 0, 1.85) @ RY(0.16), 0.14, 0.44, 0.26, WHITE, 0.05, 2)
        c.box(F @ T(0.49, 0, 1.25) @ RY(0.16) @ T(0.0, 0, 0), 0.03, 0.10, 0.80, AMBER, 0.01)
        for s in (1, -1):
            c.box(F @ T(0.02, s * 0.48, 0.98), 0.62, 0.12, 0.08, GRAPHITE, 0.03)
            c.box(F @ T(0.02, s * 0.48, 1.025), 0.44, 0.05, 0.02, AMBER, 0.005)
            c.bar(F @ Vector((0.2, s * 0.46, 0.70)), F @ Vector((0.2, s * 0.48, 0.96)), 0.08, METAL, 0.01)
        out.append(c)
    return out


# ---------------------------------------------------------------------------
# The contact: a great dish that sends what is written
# ---------------------------------------------------------------------------
def dish():
    I = Matrix()
    b = Node('base', 121)
    b.lathe(I, [(0, -5.2, GRAPHITE), (2.6, -5.2, GRAPHITE), (3.0, -4.9, WHITE), (3.0, -3.9, WHITE), (2.7, -3.6, GRAPHITE), (1.7, -3.4, GRAPHITE), (1.4, -1.8, GRAPHITE), (1.7, -1.4, METAL), (1.7, -1.0, METAL), (0, -1.0, METAL)], 48)
    b.wrap(I, 3.0, -4.85, -3.95, 2, 26, seg=2)
    b.wrap(I, 1.5, -3.2, -2.0, 2, 12, seg=3, mats=((WHITE, 5), (FOIL, 2), (GRAPHITE, 2)))
    for k in range(4):
        F = RZ(TAU * k / 4 + 0.4)
        b.truss(F @ Vector((2.9, 0, -4.4)), F @ Vector((6.6, 0, -4.9)), 0.8, 6, 0.045, METAL)
        b.box(F @ T(6.9, 0, -4.9), 1.2, 1.4, 1.0, WHITE, 0.12, 2)
        b.box(F @ T(6.9, 0, -4.9), 1.3, 0.5, 1.1, GRAPHITE, 0.05)
        b.bell(F @ T(6.9, 0, -5.5) @ RX(math.pi), 0.42, 0.7)
        b.lamp(F @ T(6.9, 0, -4.34), 0.8, 0.08)
        b.windows(RZ(TAU * k / 4) @ T(3.09, 0, -4.4) @ RY(math.pi / 2) @ RZ(math.pi / 2), 6, 0.3, 0.17, 0.24)
    b.clutter(T(0, 0, -5.2) @ RX(math.pi), 4, 4, 22, (0.3, 0.9), (0.2, 0.8))
    b.lathe(I, [(1.72, -1.32, GRAPHITE), (1.82, -1.32, AMBER), (1.82, -1.14, GRAPHITE), (1.72, -1.14, GRAPHITE)], 56, close=True)
    # the yoke it turns on
    y = Node('yoke', 122)
    y.cyl(T(0, 0, -1.0), 1.5, 0.5, 40, WHITE, 0.08)
    for s in (1, -1):
        y.plate(T(0, s * 1.35 - 0.2, -0.55) @ RX(math.pi / 2) @ T(0, 0, -0.4), [(-1.1, 0), (1.1, 0), (0.62, 2.1), (0.0, 2.45), (-0.62, 2.1)], 0.42, WHITE, 0.08)
        y.cyl(T(0, s * 1.35 + (0.2 if s > 0 else -0.2), 1.0) @ RX(-s * math.pi / 2), 0.62, 0.3, 32, METAL, 0.05)
        y.lamp(T(0, s * 1.35 + s * 0.24, 0.1) @ RX(-s * math.pi / 2) @ RZ(math.pi / 2), 1.0, 0.08)
    y.clutter(T(0, 0, -0.5), 1.6, 1.8, 12, (0.2, 0.6), (0.1, 0.4))
    # the dish itself, facing z, about its own axle
    d = Node('bowl', 123)
    d.origin = Vector((0, 0, 1.0))
    r, deep = 6.2, 0.30
    n = 12
    pr = [(r * i / n, 1.1 + deep * r * (i / n) ** 2) for i in range(n + 1)]
    d.lathe(I, [(x, z, WHITE) for x, z in pr] + [(r * 1.02, pr[-1][1] + 0.05, METAL), (r * 1.03, pr[-1][1] - 0.1, METAL)] + [(x, z - 0.14, GRAPHITE) for x, z in reversed(pr)], 96)
    for i in range(3, n, 3): d.lathe(I, [(pr[i][0] - 0.03, pr[i][1] - 0.02, GRAPHITE), (pr[i][0] - 0.02, pr[i][1] + 0.03, GRAPHITE), (pr[i][0] + 0.03, pr[i][1] + 0.045, GRAPHITE), (pr[i][0] + 0.04, pr[i][1] + 0.0, GRAPHITE)], 96, close=True)
    for k in range(24):  # its ribs, before and behind
        F = RZ(TAU * k / 24)
        d.tube([F @ Vector((x, 0, z + 0.012)) for x, z in pr[1:]], 0.022, 5, GRAPHITE)
        if k % 2 == 0:
            bk = [(x, z - 0.14 - 0.55 * (1 - x / r)) for x, z in pr[2:]]
            d.tube([F @ Vector((x, 0, z)) for x, z in bk], 0.06, 6, METAL)
            for x, z in bk[1::3]: d.bar(F @ Vector((x, 0, z)), F @ Vector((x, 0, z + 0.55 * (1 - x / r))), 0.05, METAL)
    d.lathe(I, [(r * 1.02, pr[-1][1] - 0.02, GRAPHITE), (r * 1.055, pr[-1][1] - 0.0, AMBER), (r * 1.055, pr[-1][1] + 0.07, GRAPHITE), (r * 1.02, pr[-1][1] + 0.09, GRAPHITE)], 96, close=True)
    f = r / (4 * deep) * 0.86 + 1.1
    for k in range(4):
        F = RZ(TAU * k / 4 + math.pi / 4)
        d.truss(F @ Vector((r * 0.74, 0, 1.1 + deep * r * 0.55)), F @ Vector((0.42, 0, f - 0.1)), 0.24, 10, 0.022, METAL)
    d.lathe(T(0, 0, f), [(0, -0.55, AMBER), (0.36, -0.55, METAL), (0.52, -0.4, WHITE), (0.52, 0.3, WHITE), (0.36, 0.5, GRAPHITE), (0, 0.52, GRAPHITE)], 32)
    d.lathe(T(0, 0, f), [(0.51, -0.14, GRAPHITE), (0.56, -0.14, AMBER), (0.56, -0.05, GRAPHITE), (0.51, -0.05, GRAPHITE)], 32, close=True)
    d.cyl(T(0, 0, 0.2), 1.0, 1.0, 32, GRAPHITE, 0.1)
    d.cyl(T(0, 0, 1.05), 0.34, 0.5, 24, METAL, 0.05)
    d.cyl(RX(math.pi / 2) @ T(0, 0, -1.3), 0.34, 2.6, 28, METAL, 0.04)
    d.box(T(0, 0, -0.5), 1.2, 1.2, 1.2, WHITE, 0.12, 2)
    d.clutter(T(0, 0, -1.1) @ RX(math.pi), 1.0, 1.0, 8, (0.2, 0.5), (0.1, 0.4))
    return [b, y, d]


# ---------------------------------------------------------------------------
# The start: the pad the guide takes off from
# ---------------------------------------------------------------------------
def pad():
    I = Matrix()
    n = Node('pad', 131)
    R = n.rnd
    ring = lambda prof, seg=96: n.lathe(I, prof, seg)
    # the body: stepped, a rim of steel, and a belt of it between two shadows
    ring([(0, -0.74, GRAPHITE), (2.6, -0.74, GRAPHITE), (3.35, -0.58, GRAPHITE), (3.62, -0.40, GRAPHITE), (3.72, -0.34, METAL), (3.84, -0.30, METAL), (3.88, -0.24, METAL), (3.88, -0.12, METAL), (3.84, -0.06, GRAPHITE), (3.74, -0.045, GRAPHITE), (3.74, -0.02, GRAPHITE), (2.60, -0.02, GRAPHITE), (2.60, -0.045, GRAPHITE), (0, -0.045, GRAPHITE)])
    # the outer ring: twelve fields, a rib between each two; every third is for the works
    for k in range(12):
        a0, a1 = TAU * k / 12 + 0.022, TAU * (k + 1) / 12 - 0.022
        works = k % 3 == 1
        z = 0.016 if works else 0.036
        def field(r0, r1, b0, b1, m, h=z, e=0.012): n.lathe(I, [(r0, -0.03), (r0, h - e), (r0 + e, h), (r1 - e, h), (r1, h - e), (r1, -0.03)], max(3, round((b1 - b0) * 14)), m, b0, b1)
        g = 0.007
        if works:
            field(2.70, 2.86, a0, a1, METAL, 0.028)
            for q in range(3):
                b0, b1 = a0 + (a1 - a0) * q / 3, a0 + (a1 - a0) * (q + 1) / 3
                field(2.875, 3.44, b0 + g * (q > 0), b1 - g * (q < 2), GRAPHITE)
            field(3.455, 3.70, a0, a1, WHITE, 0.036)
        else:
            m = (a0 + a1) / 2 + (0.05 if k % 2 else -0.05)
            field(2.70, 2.98, a0, a1, WHITE)
            field(2.995, 3.70, a0, m - g, WHITE)
            field(2.995, 3.70, m + g, a1, WHITE)
        # the rib, its two bolts, and at its foot a guide light
        F = RZ(TAU * k / 12)
        n.box(F @ T(3.20, 0, 0.012), 1.02, 0.085, 0.075, GRAPHITE, 0.016)
        for x in (2.80, 3.20, 3.58): n.cyl(F @ T(x, 0, 0.046), 0.021, 0.014, 10, METAL, 0.004)
        n.lathe(F @ T(3.80, 0, -0.05), [(0.060, -0.02, METAL), (0.060, 0.022, METAL), (0.046, 0.030, AMBER), (0.034, 0.048, AMBER), (0, 0.054, AMBER)], 16)
    # the channel of light: let in between two lips of steel, a bridge over it at each rib
    ring([(2.34, -0.02, METAL), (2.34, 0.030, METAL), (2.355, 0.042, METAL), (2.385, 0.042, METAL), (2.40, 0.030, GRAPHITE), (2.40, -0.035, GRAPHITE), (2.58, -0.035, GRAPHITE), (2.58, 0.030, METAL), (2.595, 0.042, METAL), (2.655, 0.042, METAL), (2.67, 0.030, METAL), (2.67, -0.02, METAL)])
    for k in range(24):
        a0, a1 = TAU * k / 24 + 0.030, TAU * (k + 1) / 24 - 0.030
        n.lathe(I, [(2.435, -0.04, GRAPHITE), (2.435, -0.006, AMBER), (2.545, -0.006, GRAPHITE), (2.545, -0.04, GRAPHITE)], 5, AMBER, a0, a1)
        n.box(RZ(TAU * k / 24) @ T(2.49, 0, 0.008), 0.21, 0.050 if k % 2 else 0.085, 0.044, METAL if k % 2 else GRAPHITE, 0.010)
    # the floor within: six-sided tiles, close laid, each with its own way of being worn
    s = 0.158
    hexa = lambda r: [(r * math.cos(TAU * (k + 0.5) / 6), r * math.sin(TAU * (k + 0.5) / 6)) for k in range(6)]
    for i in range(-14, 15):
        for j in range(-14, 15):
            x, y = s * math.sqrt(3) * (i + 0.5 * (j & 1)), s * 1.5 * j
            d = math.hypot(x, y)
            if d + s * 0.97 > 2.335 or d - s * 0.97 < 1.165: continue
            q = R.random()
            n.plate(T(x, y, -0.02), hexa(s - 0.010), 0.042 if q < 0.9 else 0.034, GRAPHITE if q < 0.93 else METAL, 0.010)
    # (what the tiles leave at their two edges)
    for r0, r1 in ((1.165, 1.245), (2.255, 2.34)): ring([(r0, -0.02, GRAPHITE), (r0, 0.012, GRAPHITE), (r1, 0.012, GRAPHITE), (r1, -0.02, GRAPHITE)])
    # the middle: a collar, a thread of light, and the shutter the jets blow on, its blades one over the other
    ring([(0.93, -0.02, METAL), (0.93, 0.044, METAL), (0.945, 0.056, METAL), (1.145, 0.056, METAL), (1.165, 0.040, METAL), (1.165, -0.02, METAL)])
    for k in range(24):
        F = RZ(TAU * (k + 0.5) / 24)
        n.box(F @ T(1.045, 0, 0.058), 0.115, 0.045, 0.014, GRAPHITE, 0.005)
    for k in range(4): n.lathe(I, [(0.862, -0.02, GRAPHITE), (0.862, 0.026, AMBER), (0.908, 0.026, GRAPHITE), (0.908, -0.02, GRAPHITE)], 12, AMBER, TAU * k / 4 + 0.03, TAU * (k + 1) / 4 - 0.03)
    ring([(0.80, -0.03, METAL), (0.80, 0.036, METAL), (0.812, 0.046, METAL), (0.838, 0.046, METAL), (0.85, 0.036, METAL), (0.85, -0.03, METAL)])
    m = 9
    for k in range(m):
        a = TAU * k / m
        # (from its pin on the rim across to past the middle; the edge that shows is ground bright)
        p = [Vector((0.80 * math.cos(a + t * TAU / m * 1.9), 0.80 * math.sin(a + t * TAU / m * 1.9))) for t in (0, 0.25, 0.5, 0.75, 1.0)]
        c = Vector((0.115 * math.cos(a + 2.0), 0.115 * math.sin(a + 2.0)))
        F = T(0, 0, -0.018) @ Matrix.Rotation(0.034, 4, Vector((math.cos(a + 0.75), math.sin(a + 0.75), 0)))
        n.plate(F, [(q.x, q.y) for q in p] + [(c.x, c.y)], 0.014, METAL if k % 3 else GRAPHITE, 0.005, plain=True)
    n.lathe(I, [(0.125, 0.0, METAL), (0.125, 0.026, METAL), (0.110, 0.036, GRAPHITE), (0.062, 0.036, AMBER), (0.040, 0.034, GRAPHITE), (0, 0.040, GRAPHITE)], 32)
    # three arms, each with an engine that keeps it where it is; between them, the blocks of the clamps
    for k in range(3):
        F = RZ(TAU * k / 3 + 0.5)
        n.truss(F @ Vector((3.6, 0, -0.32)), F @ Vector((6.4, 0, -0.32)), 0.44, 6, 0.028, METAL)
        n.tube([F @ Vector((3.6, 0.10, -0.20)), F @ Vector((5.0, 0.13, -0.24)), F @ Vector((6.4, 0.10, -0.20))], 0.035, 8, COPPER)
        n.box(F @ T(3.76, 0, -0.32), 0.34, 0.74, 0.50, GRAPHITE, 0.06, 2)
        n.box(F @ T(6.8, 0, -0.3), 1.0, 1.2, 0.7, WHITE, 0.09, 2)
        n.box(F @ T(6.8, 0, -0.3), 1.08, 0.4, 0.78, GRAPHITE, 0.04)
        n.bell(F @ T(6.8, 0, -0.65) @ RX(math.pi), 0.34, 0.55)
        n.lamp(F @ T(6.8, 0, 0.08), 0.7, 0.07)
        n.whip(F @ T(7.1, 0.4, 0.05), 1.0)
        F = RZ(TAU * (k + 0.5) / 3 + 0.5) @ T(3.44, 0, 0)
        n.box(F @ T(0, 0, 0.055), 0.58, 1.44, 0.10, GRAPHITE, 0.03)
        n.box(F @ T(0, 0, 0.175), 0.48, 1.30, 0.20, WHITE, 0.055, 2, (0.86, 0.94))
        for y in (0.665, -0.665): n.box(F @ T(0, y, 0.15), 0.42, 0.10, 0.24, GRAPHITE, 0.03, 2)
        n.box(F @ T(0, 0, 0.272), 0.20, 1.02, 0.030, GRAPHITE, 0.012)
        n.lamp(F @ T(0, 0, 0.284) @ RZ(math.pi / 2), 0.84, 0.055)
        for y in (0.45, -0.45): n.box(F @ T(-0.245, y, 0.165), 0.035, 0.24, 0.10, METAL, 0.012)
        n.box(F @ T(-0.243, 0, 0.165), 0.02, 0.44, 0.035, AMBER, 0.006)
        # (the claw, folded back: what holds a ship by its feet)
        for y in (0.28, -0.28):
            n.bar(F @ Vector((0.26, y, 0.10)), F @ Vector((0.50, y, -0.10)), 0.10, METAL, 0.02)
            n.cyl(F @ T(0.24, y - 0.09, 0.15) @ RX(-math.pi / 2), 0.055, 0.18, 14, METAL, 0.01)
    # its belt, all the way round: plates, and what is plugged into them
    n.wrap(I, 3.60, -0.40, -0.33, 1, 36, seg=2, skip=0.1, thick=(0.02, 0.05), mats=((GRAPHITE, 4), (METAL, 1)))
    for k in range(24):
        if k % 4 == 0: continue
        n.lamp(RZ(TAU * (k + 0.5) / 24) @ T(3.885, 0, -0.18) @ RZ(math.pi / 2) @ RX(math.pi / 2), 0.34, 0.032)
    n.clutter(T(0, 0, -0.74) @ RX(math.pi), 3.4, 3.4, 22, (0.2, 0.7), (0.1, 0.5))
    n.bell(T(0, 0, -0.78) @ RX(math.pi), 0.8, 1.0)
    return [n]


# ---------------------------------------------------------------------------
# A slate: the frame of every screen the page's text stands on, 4 by 3 (its corners go
# out to whatever size is asked of it: flight-kit.js)
# ---------------------------------------------------------------------------
def slate():
    n = Node('frame', 141)
    X, Y, w = 2.0, 1.5, 0.11
    # behind: the case
    c = 0.30
    out = lambda e: [(-X - e + c, -Y - e), (X + e - c, -Y - e), (X + e, -Y - e + c), (X + e, Y + e - c), (X + e - c, Y + e), (-X - e + c, Y + e), (-X - e, Y + e - c), (-X - e, -Y - e + c)]
    n.plate(T(0, 0, -0.20), out(0.03), 0.14, GRAPHITE, 0.03)
    # the bezel: four bars and four cut corners, white over graphite
    for s in (1, -1):
        n.box(T(0, s * (Y - 0.0), -0.02), 2 * X - 2 * c, w, 0.13, GRAPHITE, 0.02)
        n.box(T(s * (X - 0.0), 0, -0.02), w, 2 * Y - 2 * c, 0.13, GRAPHITE, 0.02)
        # (on each bar a rail, and a lip of steel toward the glass. In pieces, from the middle of the
        # side to under the claw: a long one has nothing of its own to be lit by but its two
        # ends, and those are in the dark, under the claws)
        for cuts, up in (((0.34, 0.62, 0.98, 1.16, 1.30), False), ((0.27, 0.46, 0.64, 0.80), True)):
            for q in (1, -1):
                for u0, u1 in zip(cuts, cuts[1:]):
                    m, L = q * (u0 + u1) / 2, u1 - u0
                    def bar(off, z, wide, high, mat, e):
                        if up: n.box(T(s * (X + off), m, z), wide, L, high, mat, e)
                        else: n.box(T(m, s * (Y + off), z), L, wide, high, mat, e)
                    bar(0.0, -0.016, w + 0.012, 0.130, GRAPHITE, 0.014)
                    bar(0.030, 0.048, 0.050, 0.030, WHITE, 0.009)
                    bar(-0.040, 0.046, 0.016, 0.018, METAL, 0.005)
        for q in (1, -1):
            a, b = Vector((s * (X - c), q * Y, 0)), Vector((s * X, q * (Y - c), 0))
            F = along((a + b) / 2, b - a) @ RY(0)
            L = (b - a).length
            n.box(T(*((a + b) / 2 + Vector((0, 0, 0.0)))) @ RZ(math.atan2((b - a).y, (b - a).x)), L + 0.12, w + 0.05, 0.17, WHITE, 0.03)
            # the claws of its corners, along each side
            n.box(T(s * (X - c - 0.20), q * (Y + 0.01), 0.005), 0.42, w + 0.05, 0.16, WHITE, 0.03)
            n.box(T(s * (X + 0.01), q * (Y - c - 0.20), 0.005), w + 0.05, 0.42, 0.16, WHITE, 0.03)
            for d in ((-c - 0.32, 0.0), (0.0, -c - 0.32)): n.cyl(T(s * (X + d[0]), q * (Y + d[1]), 0.08), 0.022, 0.02, 8, METAL, 0.004)
            n.box(T(s * (X - c - 0.20), q * (Y + 0.01), 0.09), 0.24, 0.022, 0.012, AMBER, 0.003)
            # (the elbow of it: a plate let in, two bolts, and the end of the claw shod in steel)
            G = T(*((a + b) / 2)) @ RZ(math.atan2((b - a).y, (b - a).x))
            n.box(G @ T(0, 0, 0.088), L - 0.10, 0.075, 0.020, GRAPHITE, 0.006)
            for d in (-0.13, 0.13): n.cyl(G @ T(d, 0, 0.096), 0.016, 0.012, 10, METAL, 0.003)
            n.box(T(s * (X - c - 0.415), q * (Y + 0.01), 0.005), 0.035, w + 0.075, 0.175, METAL, 0.010)
            n.box(T(s * (X + 0.01), q * (Y - c - 0.415), 0.005), w + 0.075, 0.035, 0.175, METAL, 0.010)
    # the middle of each side
    n.box(T(0, Y + 0.02, 0.0), 0.7, w + 0.09, 0.17, WHITE, 0.035)
    n.box(T(0, Y + 0.02, 0.09), 0.42, 0.028, 0.012, AMBER, 0.003)
    n.box(T(0, -Y - 0.02, 0.0), 0.9, w + 0.09, 0.17, GRAPHITE, 0.035)
    for k in range(5): n.box(T(-0.24 + k * 0.12, -Y - 0.02, 0.09), 0.05, 0.05, 0.016, AMBER if k == 2 else METAL, 0.004)
    for s in (1, -1): n.box(T(s * (X + 0.02), 0, 0.0), w + 0.09, 0.56, 0.17, GRAPHITE, 0.035); n.box(T(s * (X + 0.02), 0, 0.09), 0.03, 0.34, 0.012, AMBER, 0.003)
    # its back, seen by who flies round it: what holds it up there. (Drawn out with the rest:
    # what is over .55 of the way out goes with its edge, what is under .30 stays in the
    # middle, and what lies between, the fins, spreads.)
    B = T(0, 0, -0.20) @ RX(math.pi)
    # the works: a drum with its light, on a block
    n.plate(B, [(-0.56, -0.28), (-0.40, -0.42), (0.40, -0.42), (0.56, -0.28), (0.56, 0.28), (0.40, 0.42), (-0.40, 0.42), (-0.56, 0.28)], 0.16, WHITE, 0.03)
    n.cyl(B @ T(0, 0, 0.16), 0.33, 0.12, 28, GRAPHITE, 0.03)
    n.cyl(B @ T(0, 0, 0.27), 0.24, 0.03, 28, AMBER, 0.006)
    n.cyl(B @ T(0, 0, 0.28), 0.19, 0.07, 28, METAL, 0.02)
    for s in (1, -1):
        for q in (1, -1): n.cyl(B @ T(s * 0.44, q * 0.28, 0.16), 0.035, 0.03, 8, METAL, 0.006)
    # its spine and its spar, a light along each
    for s in (1, -1):
        n.box(B @ T(s * 1.19, 0, 0.06), 1.24, 0.30, 0.13, GRAPHITE, 0.03)
        n.box(B @ T(s * 1.19, 0, 0.13), 1.10, 0.05, 0.02, AMBER, 0.004)
        n.box(B @ T(0, s * 0.90, 0.06), 0.34, 0.98, 0.13, GRAPHITE, 0.03)
        for q in (1, -1):
            n.box(B @ T(s * 1.19, q * 0.115, 0.13), 1.16, 0.03, 0.03, METAL, 0.006)
            n.box(B @ T(q * 0.12, s * 0.90, 0.13), 0.03, 0.90, 0.03, METAL, 0.006)
    # what it throws its heat off with, a field in each quarter
    for s in (1, -1):
        for q in (1, -1):
            for k in range(9):
                n.box(B @ T(s * 1.02, q * (0.28 + k * 0.105), 0.07), 1.20, 0.022, 0.12, METAL if k % 4 else COPPER, 0.004)
            for x in (0.50, 1.02, 1.54): n.box(B @ T(s * x, q * 0.70, 0.045), 0.05, 1.0, 0.09, GRAPHITE, 0.01)
    # round it, a girder; at its corners what steers it
    for s in (1, -1):
        n.box(B @ T(0, s * (Y - 0.20), 0.06), 2 * X - 0.9, 0.11, 0.15, GRAPHITE, 0.025)
        n.box(B @ T(s * (X - 0.20), 0, 0.06), 0.11, 2 * Y - 0.9, 0.15, GRAPHITE, 0.025)
        for q in (1, -1):
            C = B @ T(s * (X - 0.24), q * (Y - 0.24), 0)
            n.plate(C, [(-0.22, -0.22), (0.10, -0.22), (0.22, -0.10), (0.22, 0.10), (0.10, 0.22), (-0.22, 0.22)] if s * q > 0 and s > 0 else [(-0.21, -0.21), (0.21, -0.21), (0.21, 0.21), (-0.21, 0.21)], 0.15, WHITE, 0.03)
            n.cyl(C @ T(0, 0, 0.15), 0.115, 0.09, 18, METAL, 0.012, 0.085)
            n.cyl(C @ T(0, 0, 0.235), 0.062, 0.012, 14, AMBER, 0.002)
            for d in ((0.15, -0.15), (-0.15, 0.15)): n.cyl(C @ T(d[0], d[1], 0.15), 0.022, 0.02, 8, METAL, 0.004)
    return [n]


# ---------------------------------------------------------------------------
# The keys: what is pressed on the page is a key of the ship's own. A housing, and a cap that
# goes down in it; and a well, for what is typed. Built 4 by 1, and drawn out to the size each has on the page (as the slates are).
def cut(X, Y, e, a, b):
    """the outline, e further out: a off the top left and bottom right corners, b off the others"""
    a, b, x, y = a + e * 0.586, b + e * 0.586, X + e, Y + e
    return [(-x + b, -y), (x - a, -y), (x, -y + a), (x, y - b), (x - b, y), (-x + a, y), (-x, y - a), (-x, -y + b)]


def loft(n, rows, outline, foot=None, lid=None):
    """rows: [(how far out, z, mat of the band up to the next)], bottom to top"""
    R = [[n.bm.verts.new((x, y, z)) for x, y in outline(e)] for e, z, _ in rows]
    m = len(R[0])
    for (A, B), (_, _, mat) in zip(zip(R, R[1:]), rows):
        for i in range(m): n.bm.faces.new((A[i], A[(i + 1) % m], B[(i + 1) % m], B[i])).material_index = mat
    if foot is not None: n.bm.faces.new(list(reversed(R[0]))).material_index = foot
    if lid is not None: n.bm.faces.new(R[-1]).material_index = lid


def strokeline(pts, w):
    """the outline (counterclockwise) of a line w wide through pts, its corners mitred"""
    def side(P):
        L = []
        for (x0, y0), (x1, y1) in zip(P, P[1:]):
            d = math.hypot(x1 - x0, y1 - y0)
            nx, ny = (y1 - y0) / d, -(x1 - x0) / d
            L.append((nx, ny, nx * x0 + ny * y0 + w / 2))
        a, b, c = L[0]
        out = [(P[0][0] + a * w / 2, P[0][1] + b * w / 2)]
        for (a, b, c), (p, q, r) in zip(L, L[1:]):
            k = a * q - b * p
            out.append(((c * q - b * r) / k, (a * r - c * p) / k))
        a, b, c = L[-1]
        return out + [(P[-1][0] + a * w / 2, P[-1][1] + b * w / 2)]
    return side(pts) + side(pts[::-1])


def soft(X, Y, e, r, n=9):
    """the outline of a box with round corners, e further out"""
    x, y, r = X + e, Y + e, max(r + e, 0.01)
    return [(sx * (x - r) + r * math.cos(t), sy * (y - r) + r * math.sin(t))
            for q, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1)))
            for t in ((q + k / n) * math.pi / 2 for k in range(n + 1))]


def key():
    # (nothing of a screen's about it, whose corners are cut, with claws and a line of light:
    # a cap of steel, round at its corners and proud of a plain ring. Built 4 by 2, for the
    # round of its corners to be clear of its middle)
    X, Y, r = 2.0, 1.0, 0.36
    out = lambda e: soft(X, Y, e, r)
    n = Node('base', 151)
    loft(n, [(0.05, -0.30, GRAPHITE), (0.135, -0.24, GRAPHITE), (0.150, -0.20, GRAPHITE), (0.150, -0.035, METAL), (0.128, -0.004, METAL), (0.104, 0.004, GRAPHITE), (0.060, -0.004, GRAPHITE), (0.034, -0.030, DARK), (0.030, -0.24, DARK)], out, GRAPHITE, DARK)
    c = Node('cap', 152)
    loft(c, [(-0.012, -0.22, GRAPHITE), (-0.012, 0.100, METAL), (-0.022, 0.134, METAL), (-0.044, 0.155, METAL), (-0.070, 0.162, DARK)], out, GRAPHITE, DARK)
    X, Y = 2.0, 0.5
    w = Node('well', 153)
    hole = lambda e: cut(X, Y, e, 0.12, 0.12)
    loft(w, [(0.10, -0.10, GRAPHITE), (0.10, 0.015, METAL), (0.078, 0.042, GRAPHITE), (0.022, 0.042, METAL), (0.0, 0.026, AMBER), (-0.012, 0.005, GRAPHITE), (-0.05, -0.07, DARK)], hole, GRAPHITE, None)
    for s in (1, -1):
        for q in (1, -1): w.box(T(s * (X - 0.02), q * (Y - 0.02), 0.02) @ RZ(-s * q * math.pi / 4), 0.22, 0.10, 0.09, WHITE, 0.018)
    return [n, c, w]


# ---------------------------------------------------------------------------
# The small pieces: the modules of the panel along the top, the rail the years and the
# sectors are on (a beam with a groove of light, a cut stone in its socket for each stop),
# the plates of the tags, and the guide's helmet, which goes along the panel's route.
def further(pts, e):
    """a convex outline (counterclockwise), each side of it e further out"""
    n, L = len(pts), []
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
        d = math.hypot(x1 - x0, y1 - y0)
        nx, ny = (y1 - y0) / d, -(x1 - x0) / d
        L.append((nx, ny, nx * x0 + ny * y0 + e))
    out = []
    for i in range(n):
        (a, b, c), (p, q, r) = L[i - 1], L[i]
        k = a * q - b * p
        out.append(((c * q - b * r) / k, (a * r - c * p) / k))
    return out


POD = [(0.0, -0.30, GRAPHITE), (0.075, -0.20, GRAPHITE), (0.075, 0.015, METAL), (0.052, 0.05, GRAPHITE), (0.024, 0.054, AMBER), (0.004, 0.054, GRAPHITE), (-0.018, 0.05, METAL), (-0.034, 0.0, DARK)]


def bar(n, a, b, w, z, h, mat, k=1.0, off=0.0, lamp=False):
    """a block lying along the side a-b, off out from it"""
    a, b = Vector((*a, 0)), Vector((*b, 0))
    d = (b - a).normalized()
    c = (a + b) / 2 + Vector((d.y, -d.x, 0)) * off
    M = T(c.x, c.y, z) @ RZ(math.atan2(d.y, d.x))
    n.box(M, (b - a).length * k, w, h, mat, 0.022)
    if lamp: n.box(M @ T(0, 0, h / 2 + 0.004), (b - a).length * k * 0.6, 0.026, 0.012, AMBER, 0.003)


def middle(name, seed, a, b, c):
    """the middle one: its foot cut at both ends; a, b: its corners, (in from the side, up)"""
    n = Node(name, seed)
    X, Y, top = 2.0, 0.5, 0.80
    slope = a[0] / (1 - a[1])
    side = [(X - b, -Y), (X - a[0], -Y + a[1]), (X + slope * (top - Y), top)]
    pts = side + [(-x, y) for x, y in reversed(side)]
    loft(n, POD, lambda e: further(pts, e), GRAPHITE, DARK)
    for s in (1, -1):
        p, q = (s * side[0][0], side[0][1]), (s * side[1][0], side[1][1])
        if s < 0: p, q = q, p
        bar(n, p, q, 0.13, -0.03, 0.20, WHITE, 1.10, 0.03)
        lo, hi = (s * side[1][0], side[1][1]), (s * (X - a[0] * 0.45), 0.05)
        if s < 0: lo, hi = hi, lo
        bar(n, lo, hi, 0.11, -0.05, 0.16, GRAPHITE, 0.5, 0.05, True)
        n.box(T(s * (X - b - c), -Y - 0.045, -0.04), 0.34, 0.10, 0.18, WHITE, 0.022)
        n.cyl(T(s * (X - b - c), -Y - 0.045, 0.05), 0.026, 0.016, 8, METAL, 0.004)
    # what the route is read by: a lip in the middle of its foot
    n.box(T(0, -Y - 0.045, -0.04), 1.0, 0.11, 0.18, GRAPHITE, 0.022)
    n.box(T(0, -Y - 0.045, 0.056), 0.62, 0.026, 0.012, AMBER, 0.003)
    for s in (1, -1): n.box(T(s * 0.42, -Y - 0.045, 0.056), 0.05, 0.05, 0.014, METAL, 0.004)
    return n


def wing(name, seed, k, s):
    """one of the two at the sides: cut on the slant (k) at the end toward the middle"""
    n = Node(name, seed)
    X, Y, top = 2.0, 0.5, 0.80
    pts = [(-X - 0.4, -Y), (X - k, -Y), (X + k * (top - Y), top), (-X - 0.4, top)]
    if s < 0: pts = [(-x, y) for x, y in reversed(pts)]
    loft(n, POD, lambda e: further(pts, e), GRAPHITE, DARK)
    f = lambda a, b: (a, b) if s > 0 else ((-b[0], b[1]), (-a[0], a[1]))
    at = lambda y: (X - k * (0.5 - y), y)
    bar(n, *f(at(-0.5), at(-0.12)), 0.13, -0.03, 0.20, WHITE, 1.0, 0.035)
    bar(n, *f((X - k - 0.44, -Y), (X - k + 0.02, -Y)), 0.13, -0.03, 0.20, WHITE, 1.0, 0.035)
    bar(n, *f(at(0.02), at(0.40)), 0.10, -0.05, 0.16, GRAPHITE, 0.9, 0.05, True)
    bar(n, *f((-0.6, -Y), (0.3, -Y)), 0.10, -0.05, 0.16, GRAPHITE, 0.9, 0.05, True)
    n.cyl(T(s * (X - k - 0.22), -Y - 0.035, 0.07), 0.026, 0.016, 8, METAL, 0.004)
    return n


def bits():
    out = [middle('podc', 161, (20 / 68, 11 / 68), 38 / 68, 0.30), middle('podcs', 162, (7 / 60, 7 / 60), 16 / 60, 0.34)]
    out += [wing('podl', 163, 24 / 56, 1), wing('podr', 164, 24 / 56, -1), wing('podls', 165, 12 / 52, 1), wing('podrs', 166, 12 / 52, -1)]
    # the beam: its groove is where the light runs
    n = Node('beam', 167)
    loft(n, [(0.0, -0.15, GRAPHITE), (0.035, -0.10, GRAPHITE), (0.035, 0.015, METAL), (0.012, 0.045, GRAPHITE), (-0.030, 0.045, METAL), (-0.042, 0.0, DARK)], lambda e: cut(2.0, 0.1, e, 0.05, 0.05), GRAPHITE, DARK)
    for s in (1, -1): n.box(T(s * 2.0, 0, -0.03), 0.16, 0.32, 0.20, WHITE, 0.025)
    out.append(n)
    gem = [(0, -0.5), (0.5, 0), (0, 0.5), (-0.5, 0)]
    n = Node('stud', 168)
    loft(n, [(0.02, -0.24, GRAPHITE), (0.12, -0.15, GRAPHITE), (0.12, 0.02, METAL), (0.075, 0.075, GRAPHITE), (0.0, 0.075, METAL), (-0.025, 0.0, DARK)], lambda e: further(gem, e), GRAPHITE, DARK)
    out.append(n)
    n = Node('gem', 169)
    loft(n, [(-0.07, -0.05, AMBER), (-0.07, 0.07, AMBER), (-0.22, 0.17, AMBER)], lambda e: further(gem, e), None, AMBER)
    out.append(n)
    # a tag's plate, a line of light down its near end
    n = Node('chip', 170)
    loft(n, [(0.0, -0.16, GRAPHITE), (0.035, -0.10, GRAPHITE), (0.035, 0.02, METAL), (0.0, 0.055, GRAPHITE), (-0.045, 0.055, GRAPHITE), (-0.07, 0.015, DARK)], lambda e: cut(2.0, 0.5, e, 0.16, 0.05), GRAPHITE, DARK)
    n.box(T(-1.84, -0.02, 0.03), 0.05, 0.46, 0.03, AMBER, 0.006)
    n.box(T(1.80, -0.44, 0.0), 0.26, 0.10, 0.14, WHITE, 0.02)
    out.append(n)
    # the guide's helmet
    n = Node('helm', 171)
    n.box(T(0, 0, 0), 1.22, 1.02, 1.0, ENAMEL, 0.33, 5)
    n.box(T(0, 0.45, 0.02), 0.26, 0.20, 0.82, GRAPHITE, 0.06, 2)
    n.box(T(0, 0.545, 0.05), 0.07, 0.03, 0.5, AMBER, 0.01)
    n.box(T(0, -0.05, 0.36), 1.00, 0.66, 0.34, COPPER, 0.14, 3)
    n.box(T(0, -0.05, 0.41), 0.86, 0.52, 0.32, DARK, 0.11, 3)
    for s in (1, -1):
        n.box(T(s * 0.20, -0.05, 0.572), 0.13, 0.27, 0.03, TEAL, 0.012)
        n.cyl(T(s * 0.56, -0.02, -0.02) @ RY(s * math.pi / 2), 0.25, 0.13, 20, METAL, 0.03)
        n.cyl(T(s * 0.68, -0.02, -0.02) @ RY(s * math.pi / 2), 0.14, 0.04, 16, AMBER, 0.01)
    n.box(T(0, -0.50, 0.02), 0.62, 0.14, 0.6, GRAPHITE, 0.05, 2)
    out.append(n)
    # what the page's lines, dots and gauges are: a lamp in its channel and a bulb in its
    # socket, one of the agents' and one of the people's; a cell of a gauge; the seam
    # between two plates, a light at its near end
    for name, seed, lit in (('lamp', 172, AMBER), ('lampt', 173, TEAL)):
        n = Node(name, seed)
        loft(n, [(0.0, -0.14, GRAPHITE), (0.035, -0.09, GRAPHITE), (0.035, 0.015, METAL), (0.008, 0.045, GRAPHITE), (-0.022, 0.045, METAL), (-0.036, 0.015, lit), (-0.040, 0.070, lit), (-0.066, 0.092, lit)], lambda e: cut(2.0, 0.1, e, 0.045, 0.045), GRAPHITE, lit)
        for s in (1, -1): n.box(T(s * 1.99, 0, -0.01), 0.13, 0.27, 0.17, METAL, 0.022)
        out.append(n)
    n = Node('seam', 174)
    loft(n, [(0.0, -0.06, GRAPHITE), (0.022, -0.03, GRAPHITE), (0.022, 0.012, METAL), (0.002, 0.030, METAL), (-0.010, 0.012, AMBER), (-0.012, 0.020, AMBER)], lambda e: cut(2.0, 0.035, e, 0.012, 0.012), GRAPHITE, AMBER)
    n.box(T(-1.90, 0, 0.0), 0.26, 0.11, 0.09, METAL, 0.014)
    n.box(T(-1.90, 0, 0.048), 0.17, 0.040, 0.014, AMBER, 0.004)
    n.box(T(1.96, 0, 0.0), 0.10, 0.11, 0.08, METAL, 0.014)
    out.append(n)
    n = Node('cell', 175)
    loft(n, [(0.0, -0.22, GRAPHITE), (0.07, -0.14, GRAPHITE), (0.07, 0.03, METAL), (0.02, 0.08, GRAPHITE), (-0.035, 0.08, METAL), (-0.065, 0.03, AMBER), (-0.075, 0.12, AMBER), (-0.14, 0.17, AMBER)], lambda e: cut(0.5, 0.5, e, 0.20, 0.06), GRAPHITE, AMBER)
    out.append(n)
    for name, seed, lit in (('bulb', 176, AMBER), ('bulbt', 177, TEAL)):
        n = Node(name, seed)
        n.lathe(Matrix(), [(0.0, -0.24, GRAPHITE), (0.40, -0.24, GRAPHITE), (0.50, -0.15, GRAPHITE), (0.50, 0.02, METAL), (0.45, 0.08, GRAPHITE), (0.38, 0.08, METAL), (0.345, 0.02, lit), (0.335, 0.12, lit), (0.285, 0.22, lit), (0.195, 0.30, lit), (0.09, 0.345, lit), (0.0, 0.355, lit)], 24, lit)
        for q in range(3): n.box(RZ(q * TAU / 3 + 0.5) @ T(0.47, 0, 0.0), 0.12, 0.14, 0.17, METAL, 0.02)
        out.append(n)
    # what starts a video: a round key, the sign on it a lamp
    n = Node('playb', 178)
    n.lathe(Matrix(), [(0.0, -0.24, GRAPHITE), (0.50, -0.24, GRAPHITE), (0.60, -0.15, GRAPHITE), (0.60, 0.00, METAL), (0.575, 0.045, GRAPHITE), (0.548, 0.055, AMBER), (0.530, 0.055, GRAPHITE), (0.495, 0.045, METAL), (0.478, 0.01, DARK), (0.478, -0.10, DARK), (0.0, -0.10, DARK)], 48, DARK)
    for q in range(4):
        M = RZ(q * TAU / 4 + TAU / 8)
        n.box(M @ T(0.60, 0, -0.045), 0.13, 0.30, 0.23, WHITE, 0.028)
        n.box(M @ T(0.605, 0, 0.076), 0.030, 0.17, 0.014, AMBER, 0.004)
        n.box(RZ(q * TAU / 4) @ T(0.615, 0, -0.07), 0.07, 0.13, 0.13, METAL, 0.018)
        for s in (1, -1): n.cyl(M @ T(0.60, s * 0.115, 0.068), 0.017, 0.012, 8, METAL, 0.003)
    out.append(n)
    n = Node('playc', 179)
    n.lathe(Matrix(), [(0.0, -0.10, GRAPHITE), (0.455, -0.10, GRAPHITE), (0.455, 0.055, METAL), (0.430, 0.090, METAL), (0.395, 0.098, GRAPHITE), (0.372, 0.080, DARK), (0.0, 0.080, DARK)], 48, DARK)
    # (a ring of lamps under its edge)
    for q in range(12): n.box(RZ(q * TAU / 12) @ T(0.330, 0, 0.086), 0.030, 0.105, 0.018, AMBER, 0.005)
    tri = [(0.215, 0.0), (-0.125, 0.190), (-0.125, -0.190)]
    loft(n, [(0.030, 0.07, GRAPHITE), (0.030, 0.105, METAL), (0.010, 0.125, GRAPHITE), (-0.010, 0.120, AMBER), (-0.014, 0.160, AMBER), (-0.034, 0.182, AMBER)], lambda e: further(tri, e), GRAPHITE, AMBER)
    out.append(n)
    # the frame that closes on a world: a claw at each corner of it
    n = Node('ret', 180)
    for sx in (1, -1):
        for sy in (1, -1):
            n.box(T(sx * 1.57, sy * 1.94, 0), 0.80, 0.11, 0.20, METAL, 0.022)
            n.box(T(sx * 1.94, sy * 1.57, 0), 0.11, 0.80, 0.20, METAL, 0.022)
            n.box(T(sx * 1.50, sy * 1.94, 0.106), 0.60, 0.045, 0.018, AMBER, 0.004)
            n.box(T(sx * 1.94, sy * 1.50, 0.106), 0.045, 0.60, 0.018, AMBER, 0.004)
            n.box(T(sx * 1.90, sy * 1.90, 0) @ RZ(-sx * sy * math.pi / 4), 0.30, 0.17, 0.27, WHITE, 0.026)
            n.box(T(sx * 1.16, sy * 1.94, 0), 0.07, 0.16, 0.24, GRAPHITE, 0.018)
            n.box(T(sx * 1.94, sy * 1.16, 0), 0.16, 0.07, 0.24, GRAPHITE, 0.018)
    out.append(n)
    # the one that closes on a name of the panel: one side of it
    n = Node('brk', 181)
    n.box(T(-0.10, 0, 0), 0.085, 0.94, 0.17, METAL, 0.02)
    n.box(T(-0.10, 0, 0.092), 0.040, 0.70, 0.018, AMBER, 0.004)
    for s in (1, -1): n.box(T(0.0, s * 0.455, 0), 0.27, 0.09, 0.19, WHITE, 0.02)
    out.append(n)
    # which way a world lies that is out of sight
    n = Node('point', 182)
    n.lathe(T(-0.24, 0, 0), [(0.0, -0.14, GRAPHITE), (0.20, -0.14, GRAPHITE), (0.25, -0.08, GRAPHITE), (0.25, 0.02, METAL), (0.215, 0.06, GRAPHITE), (0.18, 0.06, METAL), (0.165, 0.02, AMBER), (0.14, 0.09, AMBER), (0.08, 0.13, AMBER), (0.0, 0.145, AMBER)], 24, AMBER)
    tri = [(0.50, 0.0), (0.16, 0.24), (0.16, -0.24)]
    loft(n, [(0.0, -0.10, GRAPHITE), (0.025, -0.05, GRAPHITE), (0.025, 0.03, METAL), (0.0, 0.06, GRAPHITE), (-0.022, 0.05, AMBER), (-0.028, 0.09, AMBER), (-0.05, 0.11, AMBER)], lambda e: further(tri, e), GRAPHITE, AMBER)
    out.append(n)
    # the pilot's sights: where the nose points, near and further off
    n = Node('aim', 183)
    rim = [(0.445, -0.045), (0.50, -0.045), (0.50, 0.045), (0.445, 0.045)]
    for q in (0, 1):
        n.lathe(RZ(q * math.pi + math.pi / 4), rim, 24, METAL, 0.0, math.pi / 2, True, True)
        n.box(RZ(q * math.pi + math.pi / 2) @ T(0.425, 0, 0.0), 0.15, 0.040, 0.10, AMBER, 0.008)
        for s in (1, -1): n.box(RZ(q * math.pi + math.pi / 2 + s * math.pi / 4) @ T(0.472, 0, 0.0), 0.10, 0.07, 0.13, WHITE, 0.014)
    out.append(n)
    n = Node('aimi', 184)
    n.lathe(Matrix(), [(0.36, -0.08), (0.50, -0.08), (0.50, 0.03), (0.36, 0.03)], 28, METAL, close=True)
    n.lathe(Matrix(), [(0.40, 0.02), (0.46, 0.02), (0.46, 0.09), (0.40, 0.09)], 28, AMBER, close=True)
    out.append(n)
    # the signs on the keys, raised: dark ones on a lit key, lit ones on a dark key
    raised = lambda lid: [(0.030, -0.03, GRAPHITE), (0.030, 0.05, METAL), (0.0, 0.085, GRAPHITE), (-0.012, 0.075, lid), (-0.016, 0.115, lid), (-0.045, 0.145, lid)]
    tri = [(0.29, 0.0), (-0.19, 0.30), (-0.19, -0.30)]
    n = Node('sgplay', 185)
    loft(n, [(0.03, -0.03, GRAPHITE), (0.03, 0.05, DARK), (0.0, 0.13, METAL), (-0.02, 0.15, DARK)], lambda e: further(tri, e), DARK, DARK)
    out.append(n)
    n = Node('sgdart', 186)
    dart = [(0.0, 0.41), (-0.345, -0.375), (0.0, -0.1875), (0.345, -0.375)]
    loft(n, raised(AMBER), lambda e: further(dart, e), GRAPHITE, AMBER)
    out.append(n)
    n = Node('sgx', 187)
    for q in (0, 1): loft(n, [(e, z + 0.004 * q, m) for e, z, m in raised(AMBER)], lambda e: [tuple((RZ(math.pi / 4 + q * math.pi / 2) @ Vector((x, y, 0))).xy) for x, y in further([(-0.36, -0.055), (0.36, -0.055), (0.36, 0.055), (-0.36, 0.055)], e)], GRAPHITE, AMBER)
    out.append(n)
    # a bar of the sound's: as tall as it is loud; and the same on a lit key
    for name, seed, foot, lid in (('sbar', 188, METAL, AMBER), ('sbard', 189, DARK, DARK)):
        n = Node(name, seed)
        loft(n, [(0.0, -0.25, GRAPHITE), (0.0, 0.25, foot), (-0.10, 0.42, lid), (-0.26, 0.55, lid)], lambda e: cut(0.5, 2.0, e, 0.16, 0.16), GRAPHITE, lid)
        out.append(n)
    # his mark: < LO />, cut out of the metal, the L a lamp of the agents', the O one of ours
    n = Node('mark', 190)
    P = lambda *pts: [((x - 42) / 40, (20 - y) / 40) for x, y in pts]
    def line(pts, lid, z=0.0, w=3.6 / 40):
        loft(n, [(0.012, z - 0.12, GRAPHITE), (0.012, z + 0.02, METAL), (0.0, z + 0.045, GRAPHITE), (-0.006, z + 0.04, lid), (-0.008, z + 0.065, lid), (-0.020, z + 0.080, lid)], lambda e: further(strokeline(pts, w), e), GRAPHITE, lid)
    line(P((15.6, 11.4), (6, 20), (15.6, 28.6)), WHITE)
    line(P((28, 11), (28, 28), (42, 28)), TEAL)
    line(P((64, 28.8), (71.4, 11.2)), WHITE, 0.012)
    line(P((68, 11.4), (77.4, 20), (68, 28.6)), WHITE)
    M = T(2 / 40, 0, 0.018) @ S(1.155, 1, 1) @ RZ(math.pi / 6)
    r = 7 / 40
    n.lathe(M, [(r - 0.036, -0.12), (r + 0.034, -0.12), (r + 0.034, 0.03), (r - 0.036, 0.03)], 6, METAL, close=True)
    n.lathe(M, [(r - 0.026, 0.025), (r + 0.024, 0.025), (r + 0.012, 0.075), (r - 0.014, 0.075)], 6, AMBER, close=True)
    n.lathe(T(2 / 40, 0, 0.018), [(0.0, -0.08, GRAPHITE), (0.075, -0.08, GRAPHITE), (0.075, 0.02, METAL), (0.062, 0.03, TEAL), (0.050, 0.075, TEAL), (0.0, 0.095, TEAL)], 20, TEAL)
    out.append(n)
    # (each shaded by itself: laid out apart)
    for i, n in enumerate(out): n.origin = Vector((i * 8.0, 0, 0))
    return out


# ---------------------------------------------------------------------------
# What the robot finds out there (flight-relics.js): a heart, one of five, in an armoured
# cage that opens in two, two rings turning round it. The hearts stand up, facing the page;
# the same sign, lying down, is what the key it brings has on it.
# ---------------------------------------------------------------------------
def relic():
    I = Matrix()
    R = 1.0
    out = []
    for name, seed, s in (('capa', 201, 1), ('capb', 202, -1)):
        n = Node(name, seed)
        U = I if s > 0 else RX(math.pi)
        # its ribs, a plate over each, and where they meet
        for k in range(4):
            M = U @ RZ(k * TAU / 4 + TAU / 8) @ RX(math.pi / 2)
            a, b = math.radians(9), math.radians(68)
            n.lathe(M, [(R - 0.075, -0.075), (R - 0.045, -0.10), (R + 0.02, -0.10), (R + 0.04, -0.08), (R + 0.04, 0.08), (R + 0.02, 0.10), (R - 0.045, 0.10), (R - 0.075, 0.075)], 14, GRAPHITE, a, b, close=True)
            n.wrap(M, R + 0.04, -0.082, 0.082, 1, 4, gap=0.03, thick=(0.035, 0.06), mats=((WHITE, 5), (WHITE, 2), (METAL, 1)), skip=0, seg=3, a0=a + 0.03, a1=b - 0.02, bevel=0.014)
            n.lathe(M, [(R - 0.077, -0.022, GRAPHITE), (R - 0.092, -0.022, AMBER), (R - 0.092, 0.022, GRAPHITE), (R - 0.077, 0.022, GRAPHITE)], 10, AMBER, a + 0.10, b - 0.22)
            for q in (1, -1): n.lathe(M, [(R - 0.02, q * 0.13 - 0.016), (R + 0.012, q * 0.13 - 0.016), (R + 0.012, q * 0.13 + 0.016), (R - 0.02, q * 0.13 + 0.016)], 12, COPPER, a, b, close=True)
            # the foot of it, that locks onto the other half's
            F = U @ RZ(k * TAU / 4 + TAU / 8) @ T(R - 0.01, 0, 0.085)
            n.box(F, 0.20, 0.30, 0.13, WHITE, 0.03, 2)
            n.box(F @ T(0, 0, -0.045), 0.22, 0.17, 0.06, METAL, 0.012)
            n.box(F @ T(0.103, 0, 0.012), 0.012, 0.16, 0.026, AMBER, 0.003)
        P = U @ T(0, 0, R * 0.80)
        n.lathe(P, [(0.20, -0.06, GRAPHITE), (0.44, -0.10, GRAPHITE), (0.50, -0.05, METAL), (0.50, 0.03, WHITE), (0.42, 0.13, WHITE), (0.33, 0.175, GRAPHITE), (0.29, 0.16, AMBER), (0.26, 0.16, GRAPHITE), (0.24, 0.20, METAL), (0.15, 0.225, GRAPHITE), (0.11, 0.17, DARK), (0.0, 0.17, DARK)], 40)
        n.lathe(P, [(0.0, -0.06, TEAL), (0.16, -0.05, TEAL), (0.20, -0.02, METAL), (0.20, 0.02, METAL)], 24, TEAL)
        for k in range(8):
            G = P @ RZ(k * TAU / 8) @ T(0.485, 0, 0.0)
            n.box(G, 0.07, 0.13, 0.11, GRAPHITE if k % 2 else METAL, 0.014)
        n.clutter(P @ T(0, 0, 0.13), 0.52, 0.52, 5, (0.05, 0.12), (0.03, 0.08))
        out.append(n)
    # the rings
    for name, seed, r, w in (('ringa', 203, 1.34, 0.15), ('ringb', 204, 1.60, 0.12)):
        n = Node(name, seed)
        h = w * 0.55
        n.lathe(I, [(r - h / 2, -w / 2 + 0.02), (r - h / 2 + 0.02, -w / 2), (r + h / 2 - 0.02, -w / 2), (r + h / 2, -w / 2 + 0.02), (r + h / 2, w / 2 - 0.02), (r + h / 2 - 0.02, w / 2), (r - h / 2 + 0.02, w / 2), (r - h / 2, w / 2 - 0.02)], 72, GRAPHITE, close=True)
        n.wrap(I, r + h / 2, -w / 2 + 0.025, w / 2 - 0.025, 1, 22, gap=0.022, thick=(0.012, 0.028), mats=((WHITE, 6), (METAL, 2), (GRAPHITE, 2)), skip=0.10, seg=2, bevel=0.008)
        for k in range(10):
            a = TAU * k / 10
            n.lathe(I, [(r - h / 2 + 0.004, -0.016, GRAPHITE), (r - h / 2 - 0.010, -0.016, AMBER), (r - h / 2 - 0.010, 0.016, GRAPHITE), (r - h / 2 + 0.004, 0.016, GRAPHITE)], 4, AMBER, a, a + TAU / 10 * 0.55)
        for k in range(2):
            F = RZ(math.pi * k + (math.pi / 2 if name == 'ringb' else 0)) @ T(r, 0, 0) @ RY(math.pi / 2)
            n.box(F, w * 1.7, w * 2.3, h * 2.0, WHITE, 0.02, 2)
            n.cyl(F @ T(0, 0, h * 0.9), w * 0.40, 0.09, 16, METAL, 0.012)
            n.cyl(F @ RX(math.pi) @ T(0, 0, h * 0.8), w * 0.30, 0.12, 14, METAL, 0.012)
        out.append(n)
    # the hearts: the same front and back, lit on both
    rows = lambda t=1.0, lit=TEAL: [(-0.040, -0.15 * t, lit), (-0.012, -0.115 * t, lit), (0.0, -0.085 * t, METAL), (0.028, -0.05 * t, GRAPHITE), (0.028, 0.05 * t, METAL), (0.0, 0.085 * t, lit), (-0.012, 0.115 * t, lit), (-0.040, 0.15 * t, lit)]
    def sign(n, pts, w=None, t=1.0):
        P = strokeline(pts, w) if w else pts
        loft(n, rows(t), lambda e: further(P, e), TEAL, TEAL)
    def ring(n, c, a, b, t=1.0, k=40, mat=TEAL):
        n.lathe(T(c[0], c[1], 0), [(a, -0.12 * t, METAL), (a + 0.03, -0.14 * t, mat), (b - 0.03, -0.14 * t, METAL), (b, -0.12 * t, GRAPHITE), (b, 0.12 * t, METAL), (b - 0.03, 0.14 * t, mat), (a + 0.03, 0.14 * t, METAL), (a, 0.12 * t, GRAPHITE)], k, mat, close=True)
    def ball(n, c, r, mat=TEAL):
        n.lathe(T(c[0], c[1], 0), [(0, -r, mat)] + [(r * math.cos(q), r * math.sin(q), mat) for q in [(-72 + 18 * i) * math.pi / 180 for i in range(9)]] + [(0, r, mat)], 20, mat)
    hearts = []
    # 0 thrust: two chevrons, one after the other
    n = Node('h0', 210)
    for y in (0.20, -0.20): sign(n, [(-0.40, y - 0.22), (0, y + 0.16), (0.40, y - 0.22)], 0.17)
    hearts.append(n)
    # 1 search: a sight, and what it has found in it
    n = Node('h1', 211)
    ring(n, (0, 0), 0.33, 0.46)
    ball(n, (0, 0), 0.16)
    for k in range(4): n.box(RZ(k * TAU / 4) @ T(0.50, 0, 0), 0.20, 0.075, 0.13, METAL if k % 2 else WHITE, 0.018)
    hearts.append(n)
    # 2 agents: one that decides, three at work for it
    n = Node('h2', 212)
    ball(n, (0, 0), 0.19)
    for k in range(3):
        a = TAU * k / 3 + math.pi / 2
        c = (0.44 * math.cos(a), 0.44 * math.sin(a))
        n.bar((0.17 * math.cos(a), 0.17 * math.sin(a), 0), (0.36 * math.cos(a), 0.36 * math.sin(a), 0), 0.055, METAL, 0.01)
        ball(n, c, 0.115)
        ring(n, c, 0.135, 0.185, 0.6, 24, METAL)
    hearts.append(n)
    # 3 a chain of thought: one step leads to the next
    n = Node('h3', 213)
    st = [(-0.42, -0.26), (-0.14, 0.24), (0.14, -0.16), (0.42, 0.30)]
    for p, q in zip(st, st[1:]): n.bar((*p, 0), (*q, 0), 0.075, METAL, 0.012)
    for i, c in enumerate(st):
        r = 0.115 + 0.022 * i
        loft(n, rows(0.95), lambda e, c=c, r=r: further([(c[0], c[1] - r), (c[0] + r, c[1]), (c[0], c[1] + r), (c[0] - r, c[1])], e), TEAL, TEAL)
    hearts.append(n)
    # 4 guardrails: a shield, a smaller one in it
    n = Node('h4', 214)
    sh = lambda k: [(0, -0.50 * k), (0.30 * k, -0.24 * k), (0.40 * k, 0.06 * k), (0.40 * k, 0.36 * k), (0, 0.50 * k), (-0.40 * k, 0.36 * k), (-0.40 * k, 0.06 * k), (-0.30 * k, -0.24 * k)]
    A, B = sh(1.0), sh(0.70)
    for z, s in ((0.0, 1), (0.0, -1)):
        # (a frame: its outside, its face, its inside)
        P = [[(0.0, 0.0, METAL), (0.0, 0.085, METAL), (-0.03, 0.12, TEAL)], [(0.03, 0.12, METAL), (0.0, 0.085, GRAPHITE), (0.0, 0.0, GRAPHITE)]]
        L = [[n.bm.verts.new((x, y, s * h)) for x, y in further(A, e)] for e, h, _ in P[0]] + [[n.bm.verts.new((x, y, s * h)) for x, y in further(B, e)] for e, h, _ in P[1]]
        mats = [m for _, _, m in P[0]] + [m for _, _, m in P[1]]
        for (a, b), m in zip(zip(L, L[1:]), mats):
            for i in range(8):
                q = (a[i], a[(i + 1) % 8], b[(i + 1) % 8], b[i])
                n.bm.faces.new(q if s > 0 else q[::-1]).material_index = m
    sign(n, sh(0.42), None, 0.9)
    hearts.append(n)
    for n in hearts:
        for v in n.bm.verts: v.co = RX(math.pi / 2) @ v.co
    # the cap of the key that thrusts: dark, its sign a lamp, a ring of them under its edge
    n = Node('dashc', 215)
    n.lathe(Matrix(), [(0.0, -0.10, GRAPHITE), (0.455, -0.10, GRAPHITE), (0.455, 0.055, METAL), (0.430, 0.090, METAL), (0.395, 0.098, GRAPHITE), (0.372, 0.080, DARK), (0.0, 0.080, DARK)], 48, DARK)
    for q in range(12): n.box(RZ(q * TAU / 12) @ T(0.340, 0, 0.086), 0.026, 0.095, 0.016, AMBER, 0.005)
    up1 = [(0.026, 0.07, GRAPHITE), (0.026, 0.105, METAL), (0.008, 0.125, GRAPHITE), (-0.008, 0.120, AMBER), (-0.012, 0.155, AMBER), (-0.028, 0.175, AMBER)]
    for y in (0.095, -0.095): loft(n, up1, lambda e, y=y: further(strokeline([(-0.185, y - 0.095), (0, y + 0.075), (0.185, y - 0.095)], 0.088), e), GRAPHITE, AMBER)
    out += hearts + [n]
    for i, n in enumerate(out[2:]): n.origin = Vector(((i + 1) * 9.0, 0, 0))
    return out


# ---------------------------------------------------------------------------
# The ship out there (flight-ship.js): the guide lands on her, and only there is it put back
# as it was made. Bow at +x, her deck at z = 0 with the landing ring forward, the hangar and
# the bridge aft of it, an engine out on a wing at either side. Two arms stand by the ring.
# ---------------------------------------------------------------------------
NAVE = dict(pad=5.6, ring=3.3, arm=(2.05, 1.95))

def sheet(n, A, B, C, D, least=0.8, gap=0.035, thick=(0.03, 0.09), mats=((WHITE, 8), (GRAPHITE, 2), (METAL, 1)), skip=0.05, bevel=0.02, edge=0.05):
    """plates over any four-cornered side: A to B along it, A to D up it, facing (B - A) x (D - A)"""
    R = n.rnd
    A, B, C, D = (Vector(p) for p in (A, B, C, D))
    bag = [m for m, k in mats for _ in range(k)]
    U, V = ((B - A).length + (C - D).length) / 2, ((D - A).length + (C - B).length) / 2
    N = (C - A).cross(D - B).normalized()
    at = lambda u, v: A.lerp(B, u).lerp(D.lerp(C, u), v)
    if U < 0.12 or V < 0.12: return
    for x0, y0, x1, y1 in n.cells(edge, edge, U - edge, V - edge, least):
        if R.random() < skip or x1 - x0 < 0.08 + gap or y1 - y0 < 0.08 + gap: continue
        t, m = R.uniform(*thick), R.choice(bag)
        b, g = min(bevel, t * 0.8), gap / 2
        b2 = bmesh.new()
        rows = [[b2.verts.new(at(x / U, y / V) + N * z) for x, y in ((x0 + e, y0 + e), (x1 - e, y0 + e), (x1 - e, y1 - e), (x0 + e, y1 - e))] for e, z in ((g, 0), (g, t - b), (g + b, t))]
        for P, Q in zip(rows, rows[1:]):
            for i in range(4): b2.faces.new((P[i], P[(i + 1) % 4], Q[(i + 1) % 4], Q[i]))
        b2.faces.new(rows[-1])
        n._take(b2, Matrix(), m)


def shell(n, secs, least=0.9, bare=(), core=GRAPHITE, **kw):
    """a body out of its cross-sections, stern to bow, its plates on: secs: [(x, [(y, z)...])], each
    outline the same way round (clockwise seen from the bow); bare: the sides left without"""
    R = [[n.bm.verts.new((x, y, z)) for y, z in P] for x, P in secs]
    m = len(R[0])
    n.bm.faces.new(R[0][::-1]).material_index = core
    n.bm.faces.new(R[-1]).material_index = core
    for A, B in zip(R, R[1:]):
        for i in range(m):
            q = (A[i], B[i], B[(i + 1) % m], A[(i + 1) % m])
            if (q[0].co - q[3].co).length < 1e-5 and (q[1].co - q[2].co).length < 1e-5: continue
            n.bm.faces.new(q).material_index = core
            if i in bare: continue
            sheet(n, q[0].co, q[1].co, q[2].co, q[3].co, least, **kw)


def nave():
    I, X = Matrix(), RY(math.pi / 2)  # (X: z along her, toward the bow)
    PX, PR = NAVE['pad'], NAVE['ring']
    # ---- the hull ----
    h = Node('hull', 301)
    six = lambda a, b, c, zt, zc, zk: [(a, zt), (b, zc), (c, zk), (-c, zk), (-b, zc), (-a, zt)]
    S = [(-15.2, 3.3, 4.0, 2.4, -0.35, -1.7, -3.1), (-12.6, 4.3, 5.1, 3.5, -0.22, -1.7, -3.6), (-4.0, 4.9, 5.7, 4.1, -0.22, -1.6, -3.7),
         (5.6, 4.9, 5.6, 4.1, -0.22, -1.5, -3.3), (10.4, 4.5, 5.1, 3.5, -0.22, -1.4, -2.8), (12.4, 3.5, 4.1, 2.6, -0.24, -1.3, -2.3)]
    shell(h, [(q[0], six(*q[1:])) for q in S], 0.95, bare=(5,), skip=0.035, mats=((WHITE, 11), (GRAPHITE, 3), (METAL, 1)))
    side = lambda x: next(((A, B, (x - A[0]) / (B[0] - A[0])) for A, B in zip(S, S[1:]) if A[0] <= x <= B[0]))
    def flank(x, sg, v):
        """a frame on her side, above the chine: x along her, v from the chine (0) to the deck (1)"""
        A, B, u = side(x)
        q = [A[i] + (B[i] - A[i]) * u for i in range(7)]
        p = Vector((x, sg * (q[2] + (q[1] - q[2]) * v), q[5] + (q[4] - q[5]) * v))
        d = Vector((B[0] - A[0], sg * ((B[2] - A[2]) * (1 - v) + (B[1] - A[1]) * v), 0)).normalized()
        w = Vector((0, sg * (q[1] - q[2]), q[4] - q[5])).normalized()
        nrm = d.cross(w).normalized() if sg < 0 else w.cross(d).normalized()
        M = Matrix((d, nrm.cross(d), nrm)).transposed().to_4x4()
        M.translation = p + nrm * 0.075
        return M
    for sg in (1, -1):
        # her windows, two rows of them aft and one forward; a line of light along the chine
        for x, v, k in ((-9.6, 0.66, 9), (-9.9, 0.28, 7), (-3.4, 0.62, 10), (-0.4, 0.28, 6), (6.9, 0.52, 7)): h.windows(flank(x, sg, v), k, 0.34, 0.17, 0.24, 0.74)
        for x in (-13.7, -6.6, 1.4, 7.0): h.lamp(flank(x, sg, 0.045), 1.5, 0.075)
        # a hatch and a port, and what stands off her
        h.port(flank(-6.7, sg, 0.42) @ T(0, 0, 0.02), 0.46)
        h.hatch(flank(1.9, sg, 0.52), 0.40)
        for x in (-12.2, 3.6, 9.6): h.clutter(flank(x, sg, 0.42), 1.1, 0.8, 9, (0.12, 0.42), (0.05, 0.2))
        # the tanks slung under the chine
        for x in (-7.4, -1.0, 1.9):
            F = T(x, sg * 4.95, -3.05)
            h.lathe(F @ X, [(0, -1.25, FOIL), (0.42, -1.1, FOIL), (0.62, -0.72, FOIL), (0.62, 0.72, FOIL), (0.42, 1.1, FOIL), (0, 1.25, FOIL)], 20)
            for z in (-0.6, 0.6): h.lathe(F @ X, [(0.60, z - 0.06, METAL), (0.68, z - 0.05, METAL), (0.68, z + 0.05, METAL), (0.60, z + 0.06, METAL)], 20)
            for z in (-0.6, 0.6): h.bar((x + z, sg * 4.5, -3.0), (x + z, sg * 5.1, -2.2), 0.14, GRAPHITE, 0.02)
    # under her: the keel, what is bolted on to it, and her belly lamps
    h.box(T(-3.4, 0, -3.8), 14.5, 2.4, 0.5, GRAPHITE, 0.16)
    h.skin(T(-3.4, 0, -4.05) @ RX(math.pi), 13.9, 2.1, 0.7)
    for x in (-8.5, -3.2, 2.0): h.clutter(T(x, 0, -3.62) @ RX(math.pi), 3.0, 6.4, 18, (0.2, 0.7), (0.1, 0.36))
    for x in (-8.6, 1.2):
        h.lathe(T(x, 0, -4.05) @ RX(math.pi), [(1.0, 0, WHITE), (1.0, 0.16, WHITE), (0.86, 0.22, GRAPHITE), (0.80, 0.14, AMBER), (0.66, 0.12, GRAPHITE), (0.60, 0.04, DARK), (0, 0.04, DARK)], 40)
    # her bow: cut off square, two jaws ahead of it, and what she sees by held between them
    h.lathe(T(12.35, 0, -1.25) @ X, [(1.25, -0.2, GRAPHITE), (1.25, 0.16, WHITE), (1.12, 0.30, WHITE), (0.98, 0.30, AMBER), (0.90, 0.26, GRAPHITE), (0.82, 0.10, METAL), (0.34, 0.10, METAL), (0.30, 0.62, METAL), (0.20, 0.74, COLD), (0, 0.78, COLD)], 48)
    for k in range(8): h.box(T(12.35, 0, -1.25) @ X @ RZ(TAU * k / 8) @ T(0.60, 0, 0.13), 0.36, 0.06, 0.12, GRAPHITE, 0.01)
    for sg in (1, -1):
        jaw = lambda c, w, zt, zm, zk: [(sg * c + q[0] * w, q[1]) for q in ((0.62, zt), (1.0, zm), (0.72, zk), (-0.72, zk), (-1.0, zm), (-0.62, zt))]
        J = [(10.9, 3.35, 1.30, -0.30, -1.25, -2.45), (13.4, 3.15, 1.24, -0.34, -1.20, -2.20), (16.4, 2.75, 0.92, -0.55, -1.15, -1.85), (17.9, 2.52, 0.52, -0.80, -1.12, -1.55)]
        shell(h, [(q[0], jaw(*q[1:])) for q in J], 0.62, skip=0.03, mats=((WHITE, 11), (GRAPHITE, 3), (METAL, 1)))
        h.box(T(17.95, sg * 2.52, -1.15), 0.22, 0.62, 0.42, GRAPHITE, 0.06)
        h.box(T(18.07, sg * 2.52, -1.15), 0.05, 0.42, 0.12, AMBER, 0.01)
        for a, b in zip(J[:3], J[1:]):
            for q in (1, -1):
                p0, p1 = Vector((a[0], sg * a[1] + q * (a[2] + 0.07), a[4])), Vector((b[0], sg * b[1] + q * (b[2] + 0.07), b[4]))
                h.box(along((p0 + p1) / 2, p1 - p0), 0.10, 0.10, (p1 - p0).length - 0.24, GRAPHITE, 0.02)
                h.box(along((p0 + p1) / 2 + Vector((0, q * 0.04, 0)), p1 - p0), 0.05, 0.07, (p1 - p0).length * 0.62, AMBER, 0.008)
        h.clutter(T(13.9, sg * 3.1, -0.37), 2.2, 1.1, 9, (0.12, 0.4), (0.06, 0.2))
        h.truss((13.2, 0, -1.25), (13.9, sg * 1.95, -1.25), 0.3, 3, 0.03, METAL)

    # ---- the deck ----
    d = Node('deck', 302)
    edge = [(-1.9, 5.15), (6.0, 5.15), (10.4, 4.75), (12.75, 3.55)]
    out = [(x, -y) for x, y in edge] + [(x, y) for x, y in reversed(edge)]
    d.plate(T(0, 0, -0.24), out, 0.20, GRAPHITE, 0.05)
    wide = lambda x: next((a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) for a, b in zip(edge, edge[1:]) if a[0] <= x <= b[0]), 0)
    # its plates: small and well fitted, clear of the ring and of the edge
    bag = [GRAPHITE] * 9 + [WHITE] * 2 + [METAL]
    for x0, y0, x1, y1 in d.cells(-1.85, -4.9, 12.65, 4.9, 0.62):
        far = max(abs(y0), abs(y1))
        if far > min(wide(x0), wide(min(12.75, x1))) - 0.30: continue
        nx, ny = max(x0, min(PX, x1)), max(y0, min(0, y1))
        if math.hypot(nx - PX, ny) < PR + 0.72: continue
        t = d.rnd.uniform(0.035, 0.05)
        d.box(T((x0 + x1) / 2, (y0 + y1) / 2, -0.04 + t / 2), x1 - x0 - 0.03, y1 - y0 - 0.03, t, d.rnd.choice(bag), 0.012)
    # the ring: a drum let into it, lights round it, the mark in the middle
    P = T(PX, 0, 0)
    d.lathe(P, [(0, -0.02, GRAPHITE), (PR + 0.70, -0.02, GRAPHITE), (PR + 0.70, -0.06, GRAPHITE)], 72)
    sectors(d, P @ T(0, 0, -0.02), PR + 0.12, PR + 0.68, 1, 40, seg=2, skip=0.0, gap=0.03, thick=(0.035, 0.045), mats=((WHITE, 9), (GRAPHITE, 1)))
    for k in range(24):
        a = TAU * k / 24
        d.lathe(P, [(PR - 0.10, -0.02, GRAPHITE), (PR - 0.10, 0.025, GRAPHITE), (PR - 0.06, 0.035, AMBER), (PR + 0.03, 0.035, GRAPHITE), (PR + 0.07, 0.025, GRAPHITE), (PR + 0.07, -0.02, GRAPHITE)], 4, AMBER, a + 0.03, a + TAU / 24 - 0.03)
    sectors(d, P @ T(0, 0, -0.02), 1.62, PR - 0.14, 2, 24, seg=3, skip=0.0, gap=0.028, thick=(0.025, 0.035), mats=((GRAPHITE, 7), (METAL, 2)))
    d.lathe(P, [(1.36, -0.02, METAL), (1.36, 0.028, METAL), (1.40, 0.036, METAL), (1.54, 0.036, METAL), (1.58, 0.028, METAL), (1.58, -0.02, METAL)], 64)
    sectors(d, P @ T(0, 0, -0.02), 0.62, 1.32, 1, 12, seg=5, skip=0.0, gap=0.028, thick=(0.028, 0.032), mats=((WHITE, 1),))
    d.lathe(P, [(0.0, 0.012, GRAPHITE), (0.42, 0.012, GRAPHITE), (0.45, 0.024, AMBER), (0.52, 0.024, GRAPHITE), (0.58, 0.0, GRAPHITE)], 48)
    # what leads in to it: chevrons from the bow, a run of lamps down either side
    for i in range(3):
        x = 12.2 - i * 0.82
        for sg in (1, -1): d.box(T(x, sg * 0.30, 0.022) @ RZ(sg * 0.72), 0.78, 0.13, 0.03, AMBER, 0.008)
    d.box(T(12.78, 0, -0.14), 0.20, 6.9, 0.24, WHITE, 0.06)
    d.box(T(12.89, 0, -0.13), 0.03, 4.6, 0.07, AMBER, 0.01)
    x = -1.2
    while x < 12.4:
        for sg in (1, -1):
            y = wide(x) - 0.17
            d.box(T(x, sg * y, 0.02), 0.62, 0.20, 0.11, WHITE, 0.03)
            d.box(T(x, sg * y, 0.08), 0.30, 0.07, 0.03, AMBER, 0.008)
        x += 1.42
    for a, b in zip(edge, edge[1:]):
        for sg in (1, -1): d.box(along(((a[0] + b[0]) / 2, sg * (a[1] + b[1]) / 2, -0.15), (b[0] - a[0], sg * (b[1] - a[1]), 0)), 0.22, 0.16, math.hypot(b[0] - a[0], b[1] - a[1]) - 0.06, WHITE, 0.05)
    # where the arms stand, and what is stowed about it
    for sg in (1, -1):
        d.cyl(T(PX - 0.9, sg * 4.32, -0.02), 0.44, 0.16, 28, WHITE, 0.03)
        d.cyl(T(PX - 0.9, sg * 4.32, 0.13), 0.33, 0.05, 28, AMBER, 0.01)
        R = d.rnd
        for i, (x, w) in enumerate(((0.1, 0.9), (1.15, 0.7), (-0.95, 0.8))):
            H = R.uniform(0.45, 0.8)
            d.box(T(x, sg * 4.15, H / 2), w, 0.72, H, [WHITE, COPPER, GRAPHITE][i], 0.05)
            d.box(T(x, sg * 4.15, H), w * 0.7, 0.5, 0.05, GRAPHITE, 0.02)
            d.box(T(x, sg * 3.785, H * 0.55), w * 0.6, 0.03, 0.07, AMBER, 0.006)
        d.tube([(-0.4, sg * 3.55, 0.03), (0.8, sg * 3.5, 0.05), (2.0, sg * 3.9, 0.05), (3.2, sg * 4.3, 0.05), (PX - 1.3, sg * 4.32, 0.06)], 0.045, 7, COPPER)
        d.tube([(-0.4, sg * 3.42, 0.03), (0.8, sg * 3.36, 0.05), (2.0, sg * 3.76, 0.05), (3.2, sg * 4.18, 0.05), (PX - 1.3, sg * 4.22, 0.06)], 0.03, 6, METAL)

    # ---- aft: the hangar, the bridge over it, what drives her ----
    t = Node('tower', 303)
    W, H0, x0, x1 = 2.55, 2.75, -7.4, -1.75  # (its mouth: half as wide, as high; from the back of it to the front)
    for sg in (1, -1):
        wall = [(x0 - 4.4, sg * W), (x1, sg * W), (x1, sg * 3.75), (x1 - 1.0, sg * 4.35), (x0 - 3.2, sg * 4.35), (x0 - 4.4, sg * 3.5)]
        t.plate(T(0, 0, -0.1), wall if sg > 0 else wall[::-1], H0 + 0.1, GRAPHITE, 0.05)
        a, b = (x1 - 1.0, sg * 4.35), (x0 - 3.2, sg * 4.35)
        q = [(b[0], b[1], 0.05), (a[0], a[1], 0.05), (a[0], a[1], H0), (b[0], b[1], H0)]
        sheet(t, *(q if sg < 0 else [q[1], q[0], q[3], q[2]]), 0.8)
        q = [(x1 - 1.0, sg * 4.35, 0.05), (x1, sg * 3.75, 0.05), (x1, sg * 3.75, H0), (x1 - 1.0, sg * 4.35, H0)]
        sheet(t, *(q if sg < 0 else [q[1], q[0], q[3], q[2]]), 0.6)
        t.windows(T(-6.6, sg * 4.44, 1.95) @ RX(-sg * math.pi / 2) @ (I if sg < 0 else RZ(math.pi)), 9, 0.36, 0.18, 0.26, 0.8)
        t.lamp(T(-6.6, sg * 4.44, 0.62) @ RX(-sg * math.pi / 2), 2.4, 0.08)
        # the jamb of its mouth
        t.box(T(x1 + 0.10, sg * (W + 0.42), H0 / 2), 0.42, 0.84, H0, WHITE, 0.08, 2)
        t.box(T(x1 + 0.325, sg * (W + 0.13), H0 / 2), 0.03, 0.09, H0 - 0.5, AMBER, 0.01)
        for k in range(4): t.box(T(x1 + 0.32, sg * (W + 0.55), 0.35 + k * 0.62) @ RX(sg * 0.7), 0.03, 0.42, 0.10, GRAPHITE if k & 1 else AMBER, 0.008)
        # inside: its ribs, and the lamps along its walls
        for k in range(5):
            x = x1 - 0.7 - k * 1.05
            t.box(T(x, sg * (W - 0.08), H0 / 2), 0.20, 0.20, H0, METAL, 0.03)
            t.box(T(x - 0.52, sg * (W - 0.02), 1.55), 0.62, 0.05, 0.10, AMBER, 0.01)
            t.box(T(x - 0.52, sg * (W - 0.12), 0.35), 0.78, 0.28, 0.62, [GRAPHITE, WHITE, COPPER][k % 3], 0.04)
            t.box(T(x, sg * (W - 0.46), H0 - 0.34) @ RX(sg * 0.785), 0.16, 0.95, 0.12, METAL, 0.02)
    # its roof, its back wall and the door in that
    t.box(T((x0 + x1) / 2, 0, H0 + 0.16), x1 - x0 + 0.1, 2 * W + 0.4, 0.34, GRAPHITE, 0.05)
    for k in range(5): t.lamp(T(x1 - 1.22 - k * 1.05, 0, H0 - 0.02) @ RX(math.pi) @ RZ(math.pi / 2), 2.2, 0.10)
    t.box(T(x0 - 0.2, 0, H0 / 2), 0.4, 2 * W, H0, GRAPHITE, 0.05)
    t.box(T(x0 + 0.05, 0, 1.0), 0.12, 1.7, 2.0, METAL, 0.05)
    for sg in (1, -1): t.box(T(x0 + 0.12, sg * 0.40, 0.98), 0.08, 0.74, 1.8, WHITE, 0.04)
    t.box(T(x0 + 0.14, 0, 2.28), 0.08, 1.5, 0.14, AMBER, 0.02)
    for sg in (1, -1): t.windows(T(x0 + 0.02, sg * 1.75, 1.75) @ RZ(math.pi / 2) @ RX(math.pi / 2), 3, 0.34, 0.2, 0.3, 1.0)
    t.box(T((x0 + x1) / 2, 0, -0.02), x1 - x0, 2 * W, 0.06, METAL, 0.01)
    # the lintel over the mouth
    t.box(T(x1 + 0.10, 0, H0 + 0.24), 0.50, 2 * W + 1.9, 0.66, WHITE, 0.10, 2)
    t.box(T(x1 + 0.37, 0, H0 + 0.02), 0.04, 2 * W - 0.2, 0.09, AMBER, 0.01)
    t.box(T(x1 + 0.36, 0, H0 + 0.32), 0.05, 2.6, 0.26, GRAPHITE, 0.03)
    for k in range(3): t.box(T(x1 + 0.395, (k - 1) * 0.62, H0 + 0.32), 0.03, 0.34, 0.10, AMBER, 0.01)
    # the bridge: set back, its glass leaning out over the deck
    z = H0 + 0.33
    B = [(-11.6, 2.4, 3.3, z, z + 0.7, z + 1.5), (-9.0, 2.9, 3.9, z, z + 0.8, z + 2.0), (-3.9, 2.9, 3.8, z, z + 0.8, z + 2.0), (-3.05, 2.5, 3.1, z, z + 0.8, z + 0.85)]
    shell(t, [(x, [(a * 0.86, c), (b, m), (a, l), (-a, l), (-b, m), (-a * 0.86, c)]) for x, a, b, l, m, c in B[:3]], 0.7, bare=(2,), skip=0.03)
    # (its face: two rows of slabs, and the glass between)
    for k in range(9):
        y = (k - 4) * 0.70
        q = 0.10 * abs(k - 4) ** 1.5
        F = T(-3.72 - q, y, 0) @ RZ(-0.075 * (k - 4) * 1.0)
        t.box(F @ T(0.10, 0, z + 0.34), 0.62, 0.70, 0.68, WHITE if k & 1 else GRAPHITE, 0.05)
        t.box(F @ T(0.16, 0, z + 1.14) @ RY(0.30), 0.34, 0.70, 0.90, GRAPHITE, 0.03)
        t.box(F @ T(0.34, 0, z + 1.16) @ RY(0.30), 0.06, 0.58, 0.72, WINDOW, 0.02)
        t.box(F @ T(0.14, 0, z + 1.80), 0.90, 0.71, 0.34, WHITE, 0.07)
    t.box(T(-3.0, 0, z + 1.80), 0.05, 1.7, 0.08, AMBER, 0.01)
    # on its roof: a second step, the mast, what it listens with
    r = z + 2.0
    shell(t, [(-10.0, [(1.4, r + 0.7), (1.9, r + 0.3), (1.9, r - 0.05), (-1.9, r - 0.05), (-1.9, r + 0.3), (-1.4, r + 0.7)]), (-5.6, [(1.2, r + 0.9), (1.6, r + 0.4), (1.6, r - 0.05), (-1.6, r - 0.05), (-1.6, r + 0.4), (-1.2, r + 0.9)])], 0.6, bare=(2,))
    t.windows(T(-5.52, 0, r + 0.42) @ RZ(math.pi / 2) @ RX(math.pi / 2), 5, 0.36, 0.2, 0.22, 1.0)
    t.lathe(T(-9.0, 0, r + 0.72), [(1.0, -0.1, GRAPHITE), (1.0, 0.14, WHITE), (0.92, 0.22, WHITE), (0.84, 0.22, AMBER), (0.80, 0.20, GRAPHITE), (0.76, 0.34, WHITE), (0.62, 0.62, WHITE), (0.40, 0.82, WHITE), (0.16, 0.92, GRAPHITE), (0, 0.93, GRAPHITE)], 40)
    for sg in (1, -1): t.whip(T(-5.9, sg * 1.2, r + 0.75), 1.1, 0.014)
    t.dish(T(-6.7, 0.0, r + 1.25) @ RY(0.75), 0.75)
    t.cyl(T(-6.7, 0, r + 0.75), 0.16, 0.5, 14, METAL, 0.02)
    t.clutter(T(-10.7, 0, z + 1.5), 1.2, 3.0, 14, (0.14, 0.5), (0.08, 0.34))
    # behind it: the machine house, and the fins it throws its heat off with
    shell(t, [(-15.0, [(2.4, 1.9), (3.1, 1.0), (3.2, -0.3), (-3.2, -0.3), (-3.1, 1.0), (-2.4, 1.9)]), (-11.7, [(2.7, 2.9), (3.5, 1.4), (3.6, -0.3), (-3.6, -0.3), (-3.5, 1.4), (-2.7, 2.9)])], 0.7, bare=(2,), mats=((WHITE, 8), (GRAPHITE, 3), (METAL, 1), (COPPER, 1)))
    t.clutter(T(-13.3, 0, 2.42) @ RY(-0.29), 2.6, 3.4, 26, (0.2, 0.7), (0.1, 0.5))
    for sg in (1, -1):
        for k in range(3):
            F = T(-13.4 + k * 0.95, sg * 2.5, 2.0) @ RX(-sg * 0.42)
            t.plate(F @ RX(math.pi / 2) @ T(0, 0, -0.04), [(-0.40, 0), (0.40, 0), (0.12, 2.5), (-0.62, 2.7)], 0.08, GRAPHITE, 0.02)
            for j in range(7): t.box(F @ T(-0.09 - j * 0.035, 0, 0.36 + j * 0.30), 0.60, 0.13, 0.035, METAL if j % 3 else COPPER, 0.006)
            t.box(F @ T(-0.25, 0, 2.62), 0.6, 0.11, 0.06, AMBER, 0.01)

    # ---- her engines ----
    e = Node('drive', 304)
    # three of them in her stern
    e.lathe(T(-15.9, 0, -1.75) @ X @ RZ(math.pi / 8), [(0, 0, GRAPHITE), (2.7, 0, GRAPHITE), (3.0, 0.3, METAL), (3.0, 0.95, METAL), (0, 0.95, METAL)], 8)
    for y, zz, k in ((0, -1.15, 1.25), (1.85, -2.15, 0.95), (-1.85, -2.15, 0.95)): e.bell(T(-15.75, y, zz) @ RY(-math.pi / 2), k, 1.9 * k)
    e.clutter(T(-15.95, 0, -1.7) @ RY(-math.pi / 2), 4.0, 4.6, 26, (0.16, 0.5), (0.08, 0.3))
    for sg in (1, -1):
        # and one out on a wing at either side
        C = Vector((-9.4, sg * 9.6, -1.55))
        F = T(*C) @ X @ RZ(math.pi / 8)
        body = [(0, -4.6, GRAPHITE), (0.95, -4.6, GRAPHITE), (1.30, -4.0, GRAPHITE), (1.42, -3.0, GRAPHITE), (1.42, 2.6, GRAPHITE), (1.26, 3.7, GRAPHITE), (1.06, 4.3, GRAPHITE), (0, 4.3, GRAPHITE)]
        e.lathe(F, body, 8)
        ap = math.cos(math.pi / 8)
        for k in range(8):
            a0, a1 = TAU * k / 8, TAU * (k + 1) / 8
            at = lambda rr, zz, a: F @ Vector((rr * math.cos(a), rr * math.sin(a), zz))
            for (ra, za), (rb, zb), m in (((1.30, -4.0), (1.42, -3.0), 0.5), ((1.42, -3.0), (1.42, 2.6), 0.75), ((1.42, 2.6), (1.26, 3.7), 0.5)):
                sheet(e, at(ra, za, a0), at(ra, za, a1), at(rb, zb, a1), at(rb, zb, a0), m, skip=0.03, mats=((WHITE, 10), (GRAPHITE, 2), (METAL, 1)))
        # its mouth: a ring of light round a turbine
        G = T(C.x + 4.3, C.y, C.z) @ X
        e.lathe(G, [(1.06, -0.1, WHITE), (1.24, 0.0, WHITE), (1.24, 0.34, WHITE), (1.12, 0.46, METAL), (0.98, 0.42, AMBER), (0.90, 0.36, GRAPHITE), (0.86, 0.0, GRAPHITE), (0.86, -0.1, GRAPHITE)], 40)
        e.lathe(G, [(0.30, 0.0, METAL), (0.26, 0.22, METAL), (0.10, 0.36, AMBER), (0, 0.38, AMBER)], 24)
        for k in range(14): e.box(G @ RZ(TAU * k / 14) @ T(0.57, 0, 0.06) @ RX(0.6), 0.58, 0.16, 0.025, METAL, 0.006)
        e.bell(T(C.x - 4.45, C.y, C.z) @ RY(-math.pi / 2), 1.12, 2.0)
        e.lamp(T(C.x, C.y + sg * 1.42, C.z) @ RX(-sg * math.pi / 2), 3.4, 0.09)
        e.box(T(C.x + 0.2, C.y, C.z + 1.42), 4.4, 0.30, 0.30, GRAPHITE, 0.06)
        e.box(T(C.x - 1.8, C.y, C.z + 1.95), 1.9, 0.14, 0.95, WHITE, 0.05, taper=(0.55, 1))
        e.box(T(C.x - 1.95, C.y, C.z + 2.42), 0.8, 0.10, 0.06, AMBER, 0.01)
        # the wing
        root, tip = [(-13.0, sg * 4.6), (-4.6, sg * 5.1)], [(-6.6, sg * 8.1), (-12.2, sg * 8.1)]
        wg = root + tip
        A0, A1 = (wg if sg > 0 else wg[::-1]), -1.95
        e.plate(T(0, 0, A1), A0, 0.44, GRAPHITE, 0.10)
        for zz, up in ((A1 + 0.44, 1), (A1, -1)):
            q = [(-12.8, sg * 5.2, zz), (-5.0, sg * 5.3, zz), (-6.85, sg * 7.9, zz), (-12.0, sg * 7.9, zz)]
            sheet(e, *(q if sg * up > 0 else [q[1], q[0], q[3], q[2]]), 0.75, thick=(0.03, 0.06))
        L = [Vector((-4.72, sg * 5.2, A1 + 0.22)), Vector((-6.62, sg * 8.0, A1 + 0.22))]
        e.box(along((L[0] + L[1]) / 2, L[1] - L[0]), 0.40, 0.16, (L[1] - L[0]).length, WHITE, 0.06)
        e.box(along((L[0] + L[1]) / 2 + Vector((0.20, sg * 0.13, 0)), L[1] - L[0]), 0.07, 0.07, (L[1] - L[0]).length * 0.8, AMBER, 0.01)
        for k in range(3): e.tube([(-11.6 + k * 0.22, sg * 5.0, A1 + 0.52), (-11.3 + k * 0.22, sg * 6.4, A1 + 0.56), (-11.0 + k * 0.22, sg * 8.2, A1 + 0.60)], 0.05, 7, COPPER if k == 1 else METAL)

    # ---- the two arms ----
    pieces = [h, d, t, e]
    La, Lb = NAVE['arm']
    for i, sg in enumerate((1, -1)):
        at = Vector((PX - 0.9, sg * 4.32, 0.36))
        a = Node('up%d' % i, 310 + i)  # (from the shoulder up along z)
        a.origin = at
        a.cyl(T(0, 0, -0.20), 0.27, 0.26, 24, GRAPHITE, 0.03)
        a.cyl(RX(math.pi / 2) @ T(0, 0, -0.20), 0.20, 0.40, 24, METAL, 0.03)
        a.box(T(0, 0, La * 0.5), 0.24, 0.26, La - 0.34, WHITE, 0.06, 2)
        a.box(T(0.13, 0, La * 0.5), 0.03, 0.09, La * 0.52, AMBER, 0.008)
        for q in (1, -1): a.box(T(0, q * 0.15, La * 0.5), 0.12, 0.05, La * 0.6, GRAPHITE, 0.015)
        a.tube([(-0.16, 0, 0.1), (-0.21, 0, La * 0.4), (-0.21, 0, La * 0.7), (-0.10, 0, La - 0.05)], 0.032, 7, COPPER)
        b = Node('fo%d' % i, 312 + i)  # (from the elbow on)
        b.origin = at + Vector((0, 0, La))
        b.cyl(RX(math.pi / 2) @ T(0, 0, -0.17), 0.17, 0.34, 24, METAL, 0.03)
        b.box(T(0, 0, Lb * 0.46), 0.18, 0.20, Lb * 0.74, WHITE, 0.05, 2)
        b.box(T(0.095, 0, Lb * 0.46), 0.03, 0.06, Lb * 0.44, AMBER, 0.006)
        b.tube([(-0.13, 0, 0.05), (-0.16, 0, Lb * 0.4), (-0.12, 0, Lb * 0.84)], 0.024, 6, COPPER)
        # (its hand: a ring to see through, three fingers about it)
        b.cyl(T(0, 0, Lb * 0.84), 0.13, 0.12, 20, GRAPHITE, 0.02)
        b.lathe(T(0, 0, Lb * 0.90), [(0.10, 0.0, METAL), (0.17, 0.03, METAL), (0.17, 0.10, METAL), (0.13, 0.13, AMBER), (0.09, 0.12, GRAPHITE), (0.06, 0.06, DARK), (0, 0.06, DARK)], 24)
        for k in range(3):
            F = RZ(TAU * k / 3) @ T(0.16, 0, Lb * 0.92)
            b.box(F @ T(0.02, 0, 0.08) @ RY(0.35), 0.05, 0.08, 0.20, WHITE, 0.015)
            b.box(F @ T(0.035, 0, 0.22) @ RY(-0.30), 0.04, 0.06, 0.16, GRAPHITE, 0.01)
        pieces += [a, b]
    return pieces


# ---------------------------------------------------------------------------
# The launch tower: it stands on the rim of the pad and holds the screen of the start. Its
# foot, two kinds of storey (as many of them, one on the other, as the screen is high), its
# head, the arm that grips the screen by its edge, and the lift that goes up and down it.
# The screen is on its -x side; what is seen of it from the start is its -y side.
# ---------------------------------------------------------------------------
TORRE = dict(w=0.56, bay=1.5, foot=1.0)
def torre():
    W, H, G = TORRE['w'], TORRE['bay'], TORRE['foot']
    I = Matrix()

    # ---- the foot ----
    f = Node('foot', 401)
    oct1 = lambda x, y, c: [(-x + c, -y), (x - c, -y), (x, -y + c), (x, y - c), (x - c, y), (-x + c, y), (-x, y - c), (-x, -y + c)]
    f.plate(T(0, 0, -0.55), oct1(1.05, 1.0, 0.35), 0.5, GRAPHITE, 0.05)
    f.plate(T(0, 0, -0.05), oct1(1.25, 1.2, 0.4), 0.28, WHITE, 0.06)
    f.plate(T(0, 0, 0.23), oct1(1.10, 1.05, 0.36), 0.07, GRAPHITE, 0.02)
    f.skin(T(0, 0, 0.30), 1.9, 1.8, 0.42, 0.03, (0.015, 0.04), ((WHITE, 4), (GRAPHITE, 5), (METAL, 1)), 0.10)
    f.lamp(T(0, -1.20, 0.10) @ RX(math.pi / 2), 1.35, 0.06)
    for s in (1, -1): f.lamp(T(s * 1.25, 0, 0.10) @ RZ(s * math.pi / 2) @ RX(math.pi / 2), 1.2, 0.05)
    # what it holds on to the pad by: four claws, each on its ram
    for sx in (1, -1):
        for sy in (1, -1):
            F = T(sx * 1.18, sy * 1.02, 0) @ RZ(math.atan2(sy, sx))
            f.box(F @ T(0.20, 0, 0.02), 0.62, 0.34, 0.30, GRAPHITE, 0.05)
            f.box(F @ T(0.52, 0, -0.16), 0.22, 0.44, 0.66, WHITE, 0.06, 2, (0.8, 0.8))
            f.box(F @ T(0.50, 0, -0.52), 0.34, 0.52, 0.12, METAL, 0.03)
            f.tube([F @ Vector((0.02, 0.10, 0.26)), F @ Vector((0.34, 0.10, 0.30)), F @ Vector((0.50, 0.10, 0.14))], 0.035, 8, METAL)
            f.tube([F @ Vector((0.02, -0.10, 0.26)), F @ Vector((0.34, -0.10, 0.30)), F @ Vector((0.50, -0.10, 0.14))], 0.035, 8, COPPER)
            f.box(F @ T(0.52, 0, 0.19), 0.10, 0.20, 0.03, AMBER, 0.006)
    # the first storey's walls: buttresses, and the hall the lift stands in
    for sx in (1, -1):
        for sy in (1, -1):
            f.box(T(sx * W, sy * W, 0.62), 0.24, 0.24, 0.72, WHITE, 0.05, 2, (0.72, 0.72))
            f.bar((sx * 0.98, sy * 0.92, 0.30), (sx * (W + 0.03), sy * (W + 0.03), 0.96), 0.09, METAL, 0.01)
    f.box(T(0, 0.10, 0.64), 0.80, 0.70, 0.66, GRAPHITE, 0.04)
    f.skin(T(0, 0.455, 0.64) @ RX(-math.pi / 2), 0.72, 0.58, 0.24, 0.02, (0.015, 0.035))
    f.windows(T(0, -0.255, 0.72) @ RX(math.pi / 2), 4, 0.17, 0.10, 0.20, 0.9)
    f.box(T(0, 0, G - 0.03), 2 * W + 0.30, 2 * W + 0.30, 0.09, GRAPHITE, 0.02)
    # a house of machines beside it, away from the screen
    M = T(1.02, 0.18, 0.62)
    f.box(M, 0.62, 1.05, 0.66, WHITE, 0.07, 2)
    f.skin(M @ T(0.31, 0, 0) @ RZ(math.pi / 2) @ RX(math.pi / 2), 0.92, 0.52, 0.26, 0.02, (0.015, 0.04))
    f.windows(M @ T(0, -0.53, 0.08) @ RX(math.pi / 2), 3, 0.17, 0.10, 0.17, 0.85)
    for k in range(3): f.cyl(M @ T(-0.16 + k * 0.16, 0.18, 0.33), 0.06, 0.20 + 0.05 * k, 12, METAL, 0.01)
    f.whip(M @ T(0.18, -0.30, 0.33), 0.8, 0.014)
    # what feeds the pad: hoses, down and away toward it
    for k in range(3):
        y = -0.86 + k * 0.13
        f.tube([(0.62, y, 0.34), (0.90, y - 0.10, 0.44), (1.26, y - 0.28, 0.40), (1.62, y - 0.42, 0.06), (1.86, y - 0.50, -0.34)], 0.042, 9, (COPPER, METAL, GRAPHITE)[k])
        f.cyl(T(0.62, y, 0.29), 0.075, 0.07, 12, METAL, 0.01)
    f.clutter(T(0, 0, -0.55) @ RX(math.pi), 1.7, 1.6, 14, (0.14, 0.42), (0.08, 0.30))
    f.bell(T(0, 0, -0.60) @ RX(math.pi), 0.30, 0.42)

    # ---- a storey: legs, braces, floor, pipes, the rails of the lift ----
    def storey(n, kind):
        for sx in (1, -1):
            for sy in (1, -1):
                n.box(T(sx * W, sy * W, H / 2), 0.13, 0.13, H, WHITE if sy < 0 else GRAPHITE, 0.022)
                n.box(T(sx * W, sy * W, 0.10), 0.20, 0.20, 0.13, GRAPHITE, 0.03)
                n.box(T(sx * W, sy * W, H - 0.10), 0.19, 0.19, 0.10, METAL, 0.03)
        for z in (0.04, H * 0.52):
            for s in (1, -1):
                n.box(T(0, s * W, z), 2 * W, 0.07, 0.08, METAL, 0.012)
                n.box(T(s * W, 0, z), 0.07, 2 * W, 0.08, METAL, 0.012)
        # (braced: a cross on each side but the lift's)
        for s in (1, -1):
            n.bar((s * W, -W, 0.08), (s * W, W, H * 0.50), 0.046, METAL, 0.006)
            n.bar((s * W, W, 0.08), (s * W, -W, H * 0.50), 0.046, METAL, 0.006)
            n.bar((s * W, -W, H * 0.55), (s * W, W, H - 0.05), 0.046, METAL, 0.006)
            n.bar((s * W, W, H * 0.55), (s * W, -W, H - 0.05), 0.046, METAL, 0.006)
        n.bar((-W, W, 0.08), (W, W, H - 0.06), 0.046, METAL, 0.006)
        n.bar((W, W, 0.08), (-W, W, H - 0.06), 0.046, METAL, 0.006)
        # the lift's rails, up its front, with their light
        for s in (1, -1):
            n.box(T(s * 0.27, -W - 0.05, H / 2), 0.055, 0.09, H, GRAPHITE, 0.012)
            n.box(T(s * 0.27, -W - 0.105, H / 2), 0.022, 0.02, H * 0.86, METAL, 0.004)
        n.box(T(-W - 0.075, -W, H / 2), 0.022, 0.035, H * 0.70, AMBER, 0.005)
        n.box(T(W + 0.075, -W, H / 2), 0.022, 0.035, H * 0.70, AMBER, 0.005)
        # pipes up its back
        for k in range(4):
            x = -0.36 + k * 0.15
            n.tube([(x, W + 0.09, 0), (x, W + 0.09, H)], 0.036 + 0.010 * (k & 1), 9, (METAL, COPPER, WHITE, METAL)[k])
        for z in (0.35, 1.08): n.box(T(-0.135, W + 0.06, z), 0.66, 0.05, 0.07, GRAPHITE, 0.012)
        # a floor half way, and what is on it
        n.box(T(0, 0.10, H * 0.52), 2 * W - 0.10, 2 * W - 0.30, 0.03, GRAPHITE, 0.006)
        if kind == 0:
            n.box(T(0.06, 0.18, 0.44), 0.66, 0.46, 0.60, WHITE, 0.05, 2)
            n.skin(T(0.06, -0.05, 0.44) @ RX(math.pi / 2), 0.58, 0.52, 0.20, 0.018, (0.012, 0.03), ((WHITE, 6), (GRAPHITE, 3), (METAL, 1)))
            n.cyl(T(-0.20, 0.16, H * 0.54), 0.15, 0.48, 18, METAL, 0.05)
            n.cyl(T(0.16, 0.16, H * 0.54), 0.15, 0.48, 18, WHITE, 0.05)
            n.box(T(-0.02, 0.0, H * 0.54 + 0.24), 0.70, 0.05, 0.06, GRAPHITE, 0.01)
        else:
            # (one with people in it: a gallery about it, a rail, windows)
            n.box(T(0, 0.14, 0.42), 0.88, 0.66, 0.62, GRAPHITE, 0.05)
            n.windows(T(0, -0.20, 0.46) @ RX(math.pi / 2), 4, 0.19, 0.12, 0.24, 0.9)
            for s in (1, -1): n.windows(T(s * 0.445, 0.14, 0.46) @ RZ(s * math.pi / 2) @ RX(math.pi / 2), 3, 0.18, 0.11, 0.22, 0.8)
            n.plate(T(0, 0, 0.0), [(-W - 0.34, -W + 0.10), (-W - 0.34, W + 0.10), (-W - 0.14, W + 0.34), (W + 0.14, W + 0.34), (W + 0.34, W + 0.10), (W + 0.34, -W + 0.10), (W + 0.10, -W - 0.02), (-W - 0.10, -W - 0.02)], 0.05, WHITE, 0.015)
            rail = [(-W - 0.31, -W + 0.12), (-W - 0.31, W + 0.09), (-W - 0.13, W + 0.31), (W + 0.13, W + 0.31), (W + 0.31, W + 0.09), (W + 0.31, -W + 0.12)]
            for z in (0.17, 0.29): n.tube([(x, y, z) for x, y in rail], 0.013, 6, METAL)
            for (x, y), (u, v) in zip(rail, rail[1:]):
                m = max(1, round(math.hypot(u - x, v - y) / 0.24))
                for q in range(m): n.bar((x + (u - x) * q / m, y + (v - y) * q / m, 0.04), (x + (u - x) * q / m, y + (v - y) * q / m, 0.30), 0.018, METAL)
            for s in (1, -1): n.lamp(T(s * (W + 0.345), 0, 0.02) @ RZ(s * math.pi / 2) @ RX(math.pi / 2), 0.7, 0.03)
            n.dish(T(W + 0.12, 0.22, H * 0.74) @ RZ(0.5) @ RY(1.15), 0.24, 0.30)
            n.cyl(T(-0.10, 0.16, H * 0.54), 0.19, 0.44, 20, WHITE, 0.06)
    b0 = Node('bay0', 411); storey(b0, 0)
    b1 = Node('bay1', 417); storey(b1, 1)

    # ---- its head: the machines of the lift, a gallery, a boom over the screen ----
    h = Node('head', 423)
    h.plate(I, oct1(0.98, 0.98, 0.30), 0.09, WHITE, 0.02)
    h.box(T(0, 0, -0.03), 2 * W + 0.24, 2 * W + 0.24, 0.10, GRAPHITE, 0.02)
    h.box(T(0.06, 0.06, 0.42), 1.16, 1.02, 0.62, WHITE, 0.09, 2)
    h.skin(T(0.06, 0.575, 0.42) @ RX(-math.pi / 2), 1.0, 0.48, 0.24, 0.02, (0.015, 0.04))
    h.windows(T(0.06, -0.455, 0.44) @ RX(math.pi / 2), 5, 0.19, 0.12, 0.22, 0.95)
    h.windows(T(0.645, 0.06, 0.44) @ RZ(math.pi / 2) @ RX(math.pi / 2), 4, 0.19, 0.12, 0.22, 0.85)
    h.box(T(0.06, 0.06, 0.76), 1.24, 1.10, 0.07, GRAPHITE, 0.02)
    h.lamp(T(0.06, -0.49, 0.76) @ RX(math.pi / 2), 0.95, 0.035)
    h.clutter(T(0.12, 0.10, 0.795), 0.8, 0.7, 10, (0.10, 0.28), (0.06, 0.20))
    pts = [(-0.94, -0.62), (-0.62, -0.94), (0.62, -0.94), (0.94, -0.62), (0.94, 0.62), (0.62, 0.94), (-0.62, 0.94), (-0.94, 0.62)]
    for z in (0.22, 0.36): h.tube([(x, y, z) for x, y in pts], 0.013, 6, METAL)
    for (x, y), (u, v) in zip(pts, pts[1:]):
        m = max(1, round(math.hypot(u - x, v - y) / 0.26))
        for q in range(m + 1): h.bar((x + (u - x) * q / m, y + (v - y) * q / m, 0.08), (x + (u - x) * q / m, y + (v - y) * q / m, 0.37), 0.018, METAL)
    # (the mast, its lamp: low, there is the page's menu over it)
    h.cyl(T(0.06, 0.06, 0.79), 0.17, 0.10, 18, GRAPHITE, 0.02)
    h.truss((0.06, 0.06, 0.88), (0.06, 0.06, 1.20), 0.17, 2, 0.013, METAL)
    h.cyl(T(0.06, 0.06, 1.20), 0.12, 0.05, 16, GRAPHITE, 0.01)
    h.cyl(T(0.06, 0.06, 1.25), 0.085, 0.13, 16, AMBER, 0.03)
    h.cyl(T(0.06, 0.06, 1.38), 0.10, 0.035, 16, METAL, 0.01)
    h.whip(T(0.06, 0.06, 1.41), 0.26, 0.010)
    h.whip(T(0.52, 0.42, 0.79), 0.55, 0.010)
    h.dish(T(0.50, -0.22, 0.98) @ RZ(-0.7) @ RY(0.75), 0.22, 0.30)
    h.cyl(T(0.50, -0.22, 0.78), 0.04, 0.20, 10, METAL, 0.005)
    # the boom: out over the screen, stays to its mast, two hooks on it
    B = 0.52
    h.box(T(-0.62, 0.06, B), 0.30, 0.56, 0.44, GRAPHITE, 0.05)
    h.box(T(-0.80, 0.06, B), 0.12, 0.36, 0.32, WHITE, 0.04, 2)
    h.truss((-0.84, 0.06, B), (-4.4, 0.06, B), 0.21, 14, 0.017, METAL)
    h.box(T(-4.48, 0.06, B), 0.24, 0.32, 0.32, WHITE, 0.05, 2)
    h.box(T(-4.48, -0.105, B), 0.12, 0.02, 0.16, AMBER, 0.006)
    h.box(T(-2.40, 0.06, B), 0.26, 0.32, 0.32, WHITE, 0.05, 2)
    h.box(T(-2.40, -0.105, B), 0.12, 0.02, 0.16, AMBER, 0.006)
    h.tube([(0.02, 0.06, 1.17), (-2.40, 0.06, B + 0.16)], 0.015, 5, METAL)
    h.tube([(0.02, 0.06, 1.17), (-4.44, 0.06, B + 0.16)], 0.015, 5, METAL)
    for k in range(7): h.box(T(-1.10 - k * 0.48, -0.085, B), 0.20, 0.020, 0.024, AMBER, 0.004)

    # ---- the arm: out of the tower's side, and the hand that has the screen by its edge ----
    a = Node('arm', 431)  # (from the tower's own side, x = 0, to the edge of the screen, x = -1)
    a.box(T(0.02, 0, 0), 0.16, 0.86, 0.62, GRAPHITE, 0.04)
    a.box(T(-0.10, 0, 0), 0.14, 0.52, 0.44, WHITE, 0.05, 2)
    for s in (1, -1):
        a.bar((-0.10, s * 0.17, 0.13), (-0.72, s * 0.17, 0.13), 0.065, WHITE, 0.012)
        a.bar((-0.10, s * 0.17, -0.13), (-0.72, s * 0.17, -0.13), 0.065, WHITE, 0.012)
        for k in range(3):
            x = -0.14 - k * 0.19
            a.bar((x, s * 0.17, -0.13), (x - 0.19, s * 0.17, 0.13), 0.030, METAL)
        a.box(T(-0.42, s * 0.212, 0.13), 0.40, 0.014, 0.024, AMBER, 0.003)
    a.tube([(-0.05, 0.0, 0.20), (-0.30, 0.0, 0.28), (-0.62, 0.0, 0.24), (-0.80, 0.0, 0.10)], 0.030, 8, COPPER)
    a.tube([(-0.05, 0.0, -0.20), (-0.30, 0.0, -0.28), (-0.62, 0.0, -0.24), (-0.80, 0.0, -0.10)], 0.024, 8, METAL)
    a.cyl(T(-0.12, 0, 0) @ RY(-math.pi / 2), 0.075, 0.36, 16, METAL, 0.01)
    a.cyl(T(-0.46, 0, 0) @ RY(-math.pi / 2), 0.048, 0.30, 16, METAL, 0.008)
    a.box(T(-0.78, 0, 0), 0.16, 0.50, 0.66, GRAPHITE, 0.05)
    for s in (1, -1):
        a.box(T(-0.93, s * 0.25, 0), 0.34, 0.10, 0.56, WHITE, 0.035, 2)
        a.box(T(-1.08, s * 0.195, 0), 0.10, 0.05, 0.50, METAL, 0.012)
        a.box(T(-0.92, s * 0.306, 0), 0.05, 0.014, 0.34, AMBER, 0.004)
        for z in (0.2, -0.2): a.cyl(T(-0.84, s * 0.29, z) @ RX(s * -math.pi / 2), 0.030, 0.03, 8, METAL, 0.006)

    # ---- the lift: a cabin on its rails, someone in it ----
    l = Node('lift', 437)
    l.box(T(0, 0, 0), 0.50, 0.40, 0.70, WHITE, 0.08, 2)
    l.box(T(0, -0.205, 0.06), 0.36, 0.02, 0.40, WINDOW, 0.01)
    l.box(T(0, -0.215, 0.06), 0.02, 0.02, 0.42, GRAPHITE, 0.004)
    for s in (1, -1):
        l.box(T(s * 0.255, 0.0, 0.06), 0.02, 0.24, 0.36, WINDOW, 0.01)
        l.box(T(s * 0.27, 0.215, 0), 0.10, 0.07, 0.60, GRAPHITE, 0.015)
    for z in (0.37, -0.37): l.box(T(0, 0, z), 0.54, 0.44, 0.06, GRAPHITE, 0.015)
    l.box(T(0, -0.222, -0.24), 0.30, 0.016, 0.028, AMBER, 0.004)
    l.box(T(0, -0.222, 0.36), 0.36, 0.016, 0.022, AMBER, 0.004)
    l.cyl(T(0, 0.02, 0.40), 0.09, 0.07, 14, METAL, 0.01)
    return [f, b0, b1, h, a, l]
