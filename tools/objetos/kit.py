# The kit the space's objects are built with (Blender, run by construir.py): plates, hulls,
# trusses, pipes, windows and lamps, put together by code, so that every object of the page
# is of the same make. z is up here; it is turned to the page's own axes on the way out.
import bpy, bmesh, math, random
import numpy as np
from mathutils import Matrix, Vector, Quaternion

TAU = math.pi * 2
# what a face is made of (flight-kit.js draws each its own way)
WHITE, GRAPHITE, METAL, FOIL, AMBER, TEAL, SOLAR, WINDOW, COPPER, SCREEN, COLD, DARK, ENAMEL = range(13)

def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def RX(a): return Matrix.Rotation(a, 4, 'X')
def RY(a): return Matrix.Rotation(a, 4, 'Y')
def RZ(a): return Matrix.Rotation(a, 4, 'Z')
def S(x, y=None, z=None): return Matrix.Diagonal((x, x if y is None else y, x if z is None else z, 1))
def along(p, d, up=(0, 0, 1)):
    """a frame at p with its z along d"""
    d = Vector(d).normalized()
    u = Vector(up)
    if abs(d.dot(u)) > 0.99: u = Vector((1, 0, 0))
    x = u.cross(d).normalized()
    y = d.cross(x)
    M = Matrix((x, y, d)).transposed().to_4x4()
    M.translation = Vector(p)
    return M


class Node:
    """One rigid piece of an object: everything in it moves together."""
    def __init__(self, name, seed=7):
        self.name = name
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('u')  # (where on its own face each corner is, 0..1 both ways)
        self.rnd = random.Random(seed)
        self.origin = Vector((0, 0, 0))

    # ---- what everything else is made of ----
    def _take(self, src, M, mat):
        vs = [self.bm.verts.new(M @ v.co) for v in src.verts]
        flip = M.to_3x3().determinant() < 0
        src.verts.index_update()
        U, D = src.loops.layers.uv.get('u'), self.uv
        for f in src.faces:
            idx = [v.index for v in f.verts]
            if flip: idx.reverse()
            try: nf = self.bm.faces.new([vs[i] for i in idx])
            except ValueError: continue
            nf.material_index = f.material_index if mat is None else mat
            if U:
                at = [l[U].uv.copy() for l in f.loops]
                if flip: at.reverse()
                for l, q in zip(nf.loops, at): l[D].uv = q
        src.free()

    def box(self, M, x, y, z, mat=WHITE, bevel=0.04, seg=1, taper=None):
        b = bmesh.new()
        bmesh.ops.create_cube(b, size=1)
        for v in b.verts:
            k = 1
            if taper and v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
            v.co = Vector((v.co.x * x, v.co.y * y, v.co.z * z))
        bv = min(bevel, 0.42 * min(x, y, z))
        if bv > 0.001:
            bmesh.ops.bevel(b, geom=b.edges[:], offset=bv, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
        # (each side laid out from edge to edge; a bevel has what the side it comes off has)
        U, big, of = b.loops.layers.uv.new('u'), (x, y, z), {}
        b.normal_update()
        ways = ((1, 2), (0, 2), (0, 1))
        put = lambda v, k: tuple(v.co[i] / big[i] + 0.5 for i in ways[k])
        for f in b.faces:
            k = max(range(3), key=lambda i: abs(f.normal[i]))
            if abs(f.normal[k]) > 0.93:
                for l in f.loops: l[U].uv = of[l.vert] = put(l.vert, k)
        for f in b.faces:
            if max(abs(c) for c in f.normal) <= 0.93:
                for l in f.loops: l[U].uv = of.get(l.vert) or put(l.vert, max(range(3), key=lambda i: abs(l.vert.co[i]) / big[i]))
        self._take(b, M, mat)

    def plate(self, M, pts, h, mat=WHITE, bevel=0.03, plain=False):
        """a flat piece of any outline (convex or not), h thick, on the plane z = 0 (plain: nothing worked into it)"""
        b = bmesh.new()
        lo = [b.verts.new((p[0], p[1], 0)) for p in pts]
        hi = [b.verts.new((p[0], p[1], h)) for p in pts]
        b.faces.new(list(reversed(lo)))
        top = b.faces.new(hi)
        n = len(pts)
        for i in range(n): b.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
        bmesh.ops.recalc_face_normals(b, faces=b.faces[:])
        if bevel > 0:
            ed = [e for e in b.edges if all(abs(v.co.z - h) < 1e-6 for v in e.verts)]
            bmesh.ops.bevel(b, geom=ed, offset=min(bevel, h * 0.9), segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)
        U = b.loops.layers.uv.new('u')
        lx, hx, ly, hy = min(q[0] for q in pts), max(q[0] for q in pts), min(q[1] for q in pts), max(q[1] for q in pts)
        for f in () if plain else b.faces:
            for l in f.loops: l[U].uv = ((l.vert.co.x - lx) / (hx - lx), (l.vert.co.y - ly) / (hy - ly))
            if abs(f.normal.z) < 0.5:
                d = Vector((-f.normal.y, f.normal.x))
                e = [l.vert.co.x * d.x + l.vert.co.y * d.y for l in f.loops]
                for l, q in zip(f.loops, e): l[U].uv = ((q - min(e)) / max(max(e) - min(e), 1e-6), l.vert.co.z / h)
        bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4])
        self._take(b, M, mat)

    def lathe(self, M, prof, n=48, mat=WHITE, a0=0.0, a1=TAU, caps=True, close=False):
        """prof: [(r, z, mat of the band that starts here)] turned round z; close: a ring's own section"""
        full = abs(a1 - a0 - TAU) < 1e-5
        m = n if full else n + 1
        b = bmesh.new()
        rows = []
        P = [(p[0], p[1], (p[2] if len(p) > 2 else mat)) for p in prof]
        for r, z, _ in P:
            if r < 1e-5: rows.append([b.verts.new((0, 0, z))] * m)
            else: rows.append([b.verts.new((r * math.cos(a0 + (a1 - a0) * i / n), r * math.sin(a0 + (a1 - a0) * i / n), z)) for i in range(m)])
        cnt = len(P) if close else len(P) - 1
        # how far along each band is, of the run of them that goes on without a corner
        U, run, L = b.loops.layers.uv.new('u'), [], []
        for j in range(cnt):
            q = P[(j + 1) % len(P)]
            d = Vector((q[0] - P[j][0], q[1] - P[j][1]))
            if not L or d.length < 1e-6 or L[-1][0].length < 1e-6 or d.angle(L[-1][0]) > 0.6 or L[-1][1] != P[j][2]: run.append([])
            run[-1].append((j, d.length))
            L.append((d, P[j][2]))
        V = {}
        for r in run:
            t, at = max(sum(x for _, x in r), 1e-6), 0
            for j, x in r: V[j] = (at / t, (at + x) / t); at += x
        for j in range(cnt):
            A, B = rows[j], rows[(j + 1) % len(P)]
            for i in range(n):
                k = (i + 1) % m
                q = []
                for v in (A[i], A[k], B[k], B[i]):
                    if v not in q: q.append(v)
                if len(q) > 2:
                    f = b.faces.new(q)
                    f.material_index = P[j][2]
                    u0, u1, (v0, v1) = i / n, (i + 1) / n, V[j]
                    if full: u0, u1 = 0.25 + u0 / 2, 0.25 + u1 / 2  # (all the way round: no edge that way; and to the middle, none there)
                    if min(P[j][0], P[(j + 1) % len(P)][0]) < 1e-5: v0, v1 = (0.5 + v0 / 2, 0.5 + v1 / 2) if P[j][0] < 1e-5 else (v0 / 2, v1 / 2)
                    at = {A[i]: (u0, v0), B[k]: (u1, v1), B[i]: (u0, v1), A[k]: (u1, v0)}
                    if A[i] is A[k]: at[A[i]] = ((u0 + u1) / 2, v0)
                    if B[i] is B[k]: at[B[i]] = ((u0 + u1) / 2, v1)
                    for l in f.loops: l[U].uv = at[l.vert]
        if not full and caps:
            for i in (0, m - 1):
                loop = [rows[j][i] for j in range(len(P))]
                loop = [v for k, v in enumerate(loop) if v not in loop[:k]]
                if len(loop) > 2:
                    try:
                        f = b.faces.new(loop)
                        f.material_index = P[0][2]
                    except ValueError: pass
        bmesh.ops.recalc_face_normals(b, faces=b.faces[:])
        bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4])
        self._take(b, M, None)

    def cyl(self, M, r, h, n=24, mat=WHITE, bevel=0.04, r2=None):
        r2 = r if r2 is None else r2
        b = min(bevel, r * 0.4, r2 * 0.4 if r2 > 0 else 1, h * 0.4)
        self.lathe(M, [(0, 0), (r - b, 0), (r, b), (r2, h - b), (r2 - b, h), (0, h)], n, mat)

    def tube(self, pts, r, n=8, mat=METAL, caps=True):
        P = [Vector(p) for p in pts]
        b = bmesh.new()
        rows = []
        up = Vector((0, 0, 1))
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            if abs(d.dot(up)) > 0.95: up = Vector((1, 0, 0)) if abs(d.x) < 0.9 else Vector((0, 1, 0))
            x = up.cross(d).normalized()
            y = d.cross(x)
            up = y
            rows.append([b.verts.new(p + (x * math.cos(TAU * k / n) + y * math.sin(TAU * k / n)) * r) for k in range(n)])
        U, m = b.loops.layers.uv.new('u'), len(rows) - 1
        for i, (A, B) in enumerate(zip(rows, rows[1:])):
            for k in range(n):
                f = b.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
                for l, q in zip(f.loops, ((k / n, i / m), ((k + 1) / n, i / m), ((k + 1) / n, (i + 1) / m), (k / n, (i + 1) / m))): l[U].uv = q
        if caps:
            b.faces.new(list(reversed(rows[0])))
            b.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(b, faces=b.faces[:])
        self._take(b, Matrix(), mat)

    def bar(self, p, q, w, mat=METAL, bevel=0.0):
        p, q = Vector(p), Vector(q)
        L = (q - p).length
        if L < 1e-4: return
        self.box(along((p + q) / 2, q - p), w, w, L, mat, bevel)

    # ---- bigger pieces ----
    def truss(self, p, q, w, bays, r=0.05, mat=METAL, up=(0, 0, 1), sides=4):
        p, q = Vector(p), Vector(q)
        F = along(p, q - p, up)
        L = (q - p).length
        c = [((w / 2) * math.cos(TAU * (k + 0.5) / sides) * math.sqrt(2), (w / 2) * math.sin(TAU * (k + 0.5) / sides) * math.sqrt(2)) for k in range(sides)]
        at = lambda k, z: F @ Vector((c[k % sides][0], c[k % sides][1], z))
        for k in range(sides): self.bar(at(k, 0), at(k, L), r * 2, mat, r * 0.4)
        for i in range(bays + 1):
            z = L * i / bays
            for k in range(sides):
                self.bar(at(k, z), at(k + 1, z), r * 1.3, mat)
                if i < bays: self.bar(at(k + (i & 1), z), at(k + 1 - (i & 1), L * (i + 1) / bays), r * 1.0, mat)

    def cells(self, x0, y0, x1, y1, least, out=None):
        """a sheet cut up into plates, as a hull is"""
        R = self.rnd
        out = [] if out is None else out
        w, h = x1 - x0, y1 - y0
        if max(w, h) > least * 2.1 and (min(w, h) > least * 1.1 or max(w, h) > 2.6 * min(w, h)) and not (max(w, h) < least * 3.4 and R.random() < 0.18):
            k = R.choice([0.5, 0.5, 0.38, 0.62, 0.3])
            if w > h: self.cells(x0, y0, x0 + w * k, y1, least, out); self.cells(x0 + w * k, y0, x1, y1, least, out)
            else: self.cells(x0, y0, x1, y0 + h * k, least, out); self.cells(x0, y0 + h * k, x1, y1, least, out)
        else: out.append((x0, y0, x1, y1))
        return out

    def skin(self, M, w, h, least=0.8, gap=0.035, thick=(0.03, 0.09), mats=((WHITE, 8), (GRAPHITE, 2), (METAL, 1)), skip=0.05, bevel=0.018):
        """a sheet of plates over a flat side, w by h, centred, facing z"""
        R = self.rnd
        bag = [m for m, k in mats for _ in range(k)]
        for x0, y0, x1, y1 in self.cells(-w / 2, -h / 2, w / 2, h / 2, least):
            if R.random() < skip: continue
            t = R.uniform(*thick)
            a, b = x1 - x0 - gap, y1 - y0 - gap
            if a < 0.05 or b < 0.05: continue
            self.box(M @ T((x0 + x1) / 2, (y0 + y1) / 2, t / 2), a, b, t, R.choice(bag), bevel)

    def wrap(self, M, r, z0, z1, nz, na, gap=0.035, thick=(0.03, 0.09), mats=((WHITE, 8), (GRAPHITE, 2), (METAL, 1)), skip=0.05, seg=4, a0=0.0, a1=TAU, bevel=0.018):
        """the same, round a cylinder"""
        R = self.rnd
        bag = [m for m, k in mats for _ in range(k)]
        dz, da = (z1 - z0) / nz, (a1 - a0) / na
        done = set()
        for i in range(nz):
            for j in range(na):
                if (i, j) in done: continue
                ww = 1
                if j + 1 < na and R.random() < 0.38 and (i, j + 1) not in done: ww = 2; done.add((i, j + 1))
                hh = 1
                if ww == 1 and i + 1 < nz and R.random() < 0.3: hh = 2; done.add((i + 1, j))
                if R.random() < skip: continue
                t = R.uniform(*thick)
                g = gap / r / 2
                A0, A1 = a0 + da * j + g, a0 + da * (j + ww) - g
                Z0, Z1 = z0 + dz * i + gap / 2, z0 + dz * (i + hh) - gap / 2
                b = min(bevel, t * 0.8)
                self.lathe(M, [(r, Z0), (r + t - b, Z0), (r + t, Z0 + b), (r + t, Z1 - b), (r + t - b, Z1), (r, Z1)], seg * ww, R.choice(bag), A0, A1, True, False)

    def clutter(self, M, w, h, n, size=(0.12, 0.5), high=(0.06, 0.28), mats=(GRAPHITE, METAL, METAL, WHITE, COPPER)):
        """what sticks out of a hull: boxes, drums and pipes"""
        R = self.rnd
        for _ in range(n):
            x, y = R.uniform(-w / 2, w / 2), R.uniform(-h / 2, h / 2)
            s, t = R.uniform(*size), R.uniform(*high)
            m = R.choice(mats)
            q = R.random()
            if q < 0.6:
                a, b = s * R.uniform(0.5, 1), s * R.uniform(0.3, 1)
                self.box(M @ T(x, y, t / 2) @ RZ(R.choice([0, math.pi / 2])), a, b, t, m, 0.02)
                if R.random() < 0.4: self.box(M @ T(x, y, t) , a * 0.5, b * 0.5, t * 0.5, R.choice(mats), 0.015)
            elif q < 0.82: self.cyl(M @ T(x, y, 0), s * 0.32, t * 1.2, 14, m, 0.02)
            else:
                L = s * R.uniform(1.4, 3)
                d = (1, 0) if R.random() < 0.5 else (0, 1)
                k = 0.035 + 0.02 * R.random()
                for o in range(R.choice([1, 2, 3])):
                    e = o * k * 2.6
                    p = [(x - d[0] * L / 2 + d[1] * e, y - d[1] * L / 2 + d[0] * e, 0), (x - d[0] * L / 2 + d[1] * e, y - d[1] * L / 2 + d[0] * e, k * 2.2), (x + d[0] * L / 2 + d[1] * e, y + d[1] * L / 2 + d[0] * e, k * 2.2), (x + d[0] * L / 2 + d[1] * e, y + d[1] * L / 2 + d[0] * e, 0)]
                    self.tube([M @ Vector(c) for c in p], k, 6, m)

    def windows(self, M, n, step, w=0.16, h=0.26, lit=0.72, mat=WINDOW):
        """a row along x, facing z"""
        R = self.rnd
        self.box(M @ T(0, 0, 0.02), n * step + 0.12, h + 0.16, 0.05, GRAPHITE, 0.018)
        for i in range(n):
            self.box(M @ T((i - (n - 1) / 2) * step, 0, 0.05), w, h, 0.03, mat if R.random() < lit else DARK, 0.012)

    def lamp(self, M, L, w=0.07, mat=AMBER):
        """a strip of light in its own channel, along x, facing z"""
        self.box(M @ T(0, 0, 0.015), L + w * 1.6, w * 2.6, 0.05, GRAPHITE, 0.012)
        self.box(M @ T(0, 0, 0.045), L, w, 0.025, mat, 0.006)

    def port(self, M, r, mat=METAL):
        """a docking ring, facing z"""
        self.lathe(M, [(r * 1.18, -0.3, GRAPHITE), (r * 1.18, 0.05, GRAPHITE), (r * 1.10, 0.13, mat), (r * 1.0, 0.34, mat), (r * 0.92, 0.38, mat), (r * 0.86, 0.34, GRAPHITE), (r * 0.80, 0.10, AMBER), (r * 0.76, 0.08, GRAPHITE), (r * 0.70, 0.02, DARK), (0, 0.0, DARK)], 40)
        for k in range(6):
            a = TAU * k / 6
            self.box(M @ RZ(a) @ T(r * 1.0, 0, 0.36), r * 0.22, r * 0.18, 0.16, GRAPHITE, 0.02)

    def hatch(self, M, r):
        self.lathe(M, [(r, 0, METAL), (r, 0.05, METAL), (r * 0.9, 0.08, GRAPHITE), (r * 0.82, 0.05, WHITE), (r * 0.3, 0.09, WHITE), (0, 0.09, WHITE)], 28)
        self.box(M @ T(0, 0, 0.1), r * 1.1, r * 0.12, 0.05, METAL, 0.01)

    def wing(self, M, L, w, n, m=2, t=0.05):
        """a solar wing: along x from 0 to L, w deep, n panels by m; facing z"""
        self.bar(M @ Vector((0, 0, 0)), M @ Vector((L, 0, 0)), 0.14, METAL, 0.02)
        dx, dy = L / n, w / m
        for i in range(n):
            for j in range(m):
                c = M @ T((i + 0.5) * dx, (j - (m - 1) / 2) * dy, 0.06)
                self.box(c, dx * 0.95, dy * 0.955, t, METAL, 0.012)
                nx, ny = max(1, round(dx * 0.95 / 0.55)), max(1, round(dy * 0.95 / 0.55))
                cx, cy = dx * 0.90 / nx, dy * 0.915 / ny
                for a in range(nx):
                    for b in range(ny):
                        self.quad(c @ T((a - (nx - 1) / 2) * cx, (b - (ny - 1) / 2) * cy, t / 2 + 0.004), cx * 0.94, cy * 0.94, SOLAR)

    def quad(self, M, w, h, mat):
        vs = [self.bm.verts.new(M @ Vector(c)) for c in ((-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0))]
        f = self.bm.faces.new(vs)
        f.material_index = mat
        for l, q in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[self.uv].uv = q

    def dish(self, M, r, deep=0.32, mat=WHITE):
        """a parabola facing z, with what it listens by at its focus"""
        n = 9
        pr = [(r * i / n, deep * r * (i / n) ** 2) for i in range(n + 1)]
        self.lathe(M, [(x, z, mat) for x, z in pr] + [(r * 1.03, deep * r + 0.03, METAL), (r * 1.03, deep * r - 0.05, METAL)] + [(x, z - 0.07, GRAPHITE) for x, z in reversed(pr)], 56)
        f = r * r / (4 * deep * r) * 0.92
        self.cyl(M @ T(0, 0, f), r * 0.07, r * 0.16, 16, GRAPHITE, 0.01)
        for k in range(3):
            a = TAU * k / 3 + 0.5
            self.bar(M @ Vector((r * 0.82 * math.cos(a), r * 0.82 * math.sin(a), deep * r * 0.67)), M @ Vector((r * 0.05 * math.cos(a), r * 0.05 * math.sin(a), f + r * 0.03)), r * 0.018, METAL)

    def bell(self, M, r, h, mat=METAL):
        """an engine's bell, its mouth toward z"""
        pr = [(r * (0.34 + 0.66 * (i / 8) ** 0.6), h * i / 8) for i in range(9)]
        self.lathe(M, [(r * 0.5, -h * 0.28, GRAPHITE), (r * 0.5, -h * 0.05, GRAPHITE)] + [(a, z, mat) for a, z in pr] + [(r * 0.95, h, COPPER)] + [(a * 0.93, z + 0.01, DARK) for a, z in reversed(pr)] + [(0, 0.05, AMBER)], 36)
        for k in range(1, 6): self.lathe(M, [(r * (0.36 + 0.66 * (k / 6) ** 0.6), h * k / 6 - 0.02), (r * (0.40 + 0.66 * (k / 6) ** 0.6), h * k / 6), (r * (0.37 + 0.66 * (k / 6) ** 0.6), h * k / 6 + 0.02)], 36, COPPER)

    def whip(self, M, h, r=0.02):
        self.cyl(M, r * 3.2, h * 0.12, 10, GRAPHITE, 0.01)
        self.tube([M @ Vector((0, 0, h * q)) for q in (0.1, 0.80, 0.93, 1)], r, 6, METAL)
        self.box(M @ T(0, 0, h), r * 3, r * 3, r * 4, AMBER, 0.005)
