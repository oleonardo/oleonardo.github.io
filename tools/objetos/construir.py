# Builds the space's objects and writes them for the page (assets/objects/*.bin):
#
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/objetos/construir.py -- [names]
#
# Each is put together by code (objetos.py, out of kit.py), its shading of corners and
# crevices is worked out once here (ambient occlusion, a value a vertex), and so is the light
# its own lamps throw on what is by them; and all of it is packed small: flight-kit.js reads it
# back.
import bpy, sys, os, json, gzip, math, time
import numpy as np
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit, objetos

OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'assets', 'objects'))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SAMPLES = 96


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        P = bpy.context.preferences.addons['cycles'].preferences
        P.compute_device_type = 'METAL'
        P.get_devices()
        for d in P.devices: d.use = True
        sc.cycles.device = 'GPU'
    except Exception as e: print('no gpu', e)
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = False
    w = bpy.data.worlds.new('w')
    w.color = (0, 0, 0)
    sc.world = w
    return sc


def mesh_of(node, mats):
    me = bpy.data.meshes.new(node.name)
    node.bm.normal_update()
    node.bm.to_mesh(me)
    node.bm.free()
    for m in mats: me.materials.append(m)
    ob = bpy.data.objects.new(node.name, me)
    bpy.context.collection.objects.link(ob)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(50))
    w = ob.modifiers.new('w', 'WEIGHTED_NORMAL')
    w.weight = 100
    w.keep_sharp = True
    t = ob.modifiers.new('t', 'TRIANGULATE')
    t.keep_custom_normals = True
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    ob.modifiers.clear()
    ob.data = me2
    return ob


def islands(nv, edges):
    """which piece each vertex belongs to"""
    p = np.arange(nv)
    while True:
        a, b = p[edges[:, 0]], p[edges[:, 1]]
        m = np.minimum(a, b)
        q = p.copy()
        np.minimum.at(q, edges[:, 0], m)
        np.minimum.at(q, edges[:, 1], m)
        q = np.minimum(q, q[q])
        if (q == p).all(): return p
        p = q


def octa(n):
    n = n / np.abs(n).sum(1, keepdims=True)
    x, y = n[:, 0].copy(), n[:, 1].copy()
    neg = n[:, 2] < 0
    sx, sy = np.where(x >= 0, 1, -1), np.where(y >= 0, 1, -1)
    ox, oy = x.copy(), y.copy()
    ox[neg] = (1 - np.abs(y[neg])) * sx[neg]
    oy[neg] = (1 - np.abs(x[neg])) * sy[neg]
    return np.clip(np.round(np.stack([ox, oy], 1) * 127), -127, 127).astype(np.int8)


def arrays(ob):
    me = ob.data
    nl, nt = len(me.loops), len(me.polygons)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi)
    cn = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)
    mt = np.empty(nt, np.int32); me.polygons.foreach_get('material_index', mt)
    ed = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
    ao = np.ones(nl, np.float32)
    if 'ao' in me.color_attributes:
        c = np.empty(nl * 4, np.float32); me.color_attributes['ao'].data.foreach_get('color', c); ao = c.reshape(-1, 4)[:, 0]
    gl = np.zeros((nl, 2), np.float32)
    if 'gl' in me.color_attributes:
        c = np.empty(nl * 4, np.float32); me.color_attributes['gl'].data.foreach_get('color', c); gl = c.reshape(-1, 4)[:, :2]
    uv = np.zeros(nl * 2, np.float32)
    if me.uv_layers: me.uv_layers[0].data.foreach_get('uv', uv)
    u16 = np.round(np.clip(uv.reshape(-1, 2), 0, 1) * 65535).astype(np.int32)
    isl = islands(len(co), ed)
    dice = ((isl.astype(np.int64) * 2654435761) >> 7) % 16
    mat = np.repeat(mt, 3)
    # the page's axes: y up
    P = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)
    N = np.stack([cn[:, 0], cn[:, 2], -cn[:, 1]], 1)
    n8 = octa(N)
    key = np.stack([vi, n8[:, 0].astype(np.int32) * 256 + n8[:, 1], mat, u16[:, 0], u16[:, 1]], 1)
    u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    s = np.zeros(len(u)); c = np.zeros(len(u))
    np.add.at(s, inv, ao); np.add.at(c, inv, 1)
    A = s / c
    G = np.zeros((len(u), 2))
    for k in (0, 1):
        t = np.zeros(len(u)); np.add.at(t, inv, gl[:, k]); G[:, k] = t / c
    # in the order they are first used
    order = np.full(len(u), -1, np.int64)
    _, f = np.unique(inv, return_index=True)
    rank = np.argsort(f)
    order[rank] = np.arange(len(u))
    idx = order[inv]
    back = first[rank]
    return P[vi[back]], n8[back], np.clip(A[rank], 0, 1), (mat[back] | (dice[vi[back]] << 4)).astype(np.uint8), idx, u16[back].astype(np.uint16).view(np.int16), np.sqrt(np.clip(G[rank], 0, 1))


def planes(a):
    """the bytes of each number apart, the differences only: it packs much smaller"""
    a = np.asarray(a)
    d = np.diff(a, axis=0, prepend=np.zeros((1,) + a.shape[1:], a.dtype)).T.reshape(-1)
    if a.dtype.itemsize == 1: return d.astype(np.uint8).tobytes()
    z = ((d.astype(np.int32) << 1) ^ (d.astype(np.int32) >> 31)).astype(np.uint32) & 0xffff
    return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()


def write(name, obs, nodes):
    parts, head = [], {'f': 2, 'nodes': []}
    data = [arrays(o) for o in obs]
    big = max(np.abs(d[0]).max() for d in data)
    head['k'] = float(big)
    tv = ti = 0
    for (P, N, A, X, I, U, G), nd in zip(data, nodes):
        q = np.round(P / big * 32767).astype(np.int16)
        hi, codes = 0, np.empty(len(I), np.int64)
        for k, i in enumerate(I):
            codes[k] = hi - i
            if i == hi: hi += 1
        assert codes.max() < 65536, 'too many in one piece'
        c = codes.astype(np.uint16)
        # (the differences wrap round in 16 bits)
        raw = [planes(q), planes(N), planes(np.round(A * 255).astype(np.uint8)[:, None]), X.tobytes(), planes(U), planes(np.round(G * 255).astype(np.uint8)), (c & 255).astype(np.uint8).tobytes() + (c >> 8).astype(np.uint8).tobytes()]
        o = nd.origin
        lo, up = P.min(0), P.max(0)
        head['nodes'].append({'n': nd.name, 'o': [round(o.x, 4), round(o.z, 4), round(-o.y, 4)], 'v': len(P), 'i': len(I), 'b': [round(float(x), 3) for x in [*lo, *up]]})
        parts += raw
        tv += len(P); ti += len(I) // 3
    j = json.dumps(head, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    blob = len(j).to_bytes(4, 'little') + j + b''.join(parts)
    os.makedirs(OUT, exist_ok=True)
    f = os.path.join(OUT, name + '.bin')
    z = gzip.compress(blob, 9, mtime=0)
    open(f, 'wb').write(z)
    print(f'== {name}: {tv} vertices, {ti} triangles, {len(blob) // 1024} KB, packed {len(z) // 1024} KB')


def build(name):
    t = time.time()
    sc = clear()
    sc.world.light_settings.distance = objetos.REACH.get(name, 3.0)
    mats = []
    for i in range(13):
        m = bpy.data.materials.new(str(i))
        mats.append(m)
        # (its lamps are lit: the amber ones red here, the agents' green, to be told apart)
        m.use_nodes = True
        tree = m.node_tree
        tree.nodes.clear()
        o = tree.nodes.new('ShaderNodeOutputMaterial')
        shine = {kit.AMBER: (1, 0, 0, 1), kit.WINDOW: (0.35, 0, 0, 1), kit.TEAL: (0, 1, 0, 1)}.get(i)
        q = tree.nodes.new('ShaderNodeEmission' if shine else 'ShaderNodeBsdfDiffuse')
        q.inputs['Color'].default_value = shine or (0.5, 0.5, 0.5, 1)
        if shine: q.inputs['Strength'].default_value = 3.0
        tree.links.new(q.outputs[0], o.inputs[0])
    nodes = getattr(objetos, name)()
    obs = []
    for nd in nodes:
        ob = mesh_of(nd, mats)
        ob.location = nd.origin
        obs.append(ob)
    bpy.context.view_layer.update()
    for ob in obs:
        ca = ob.data.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER')
        ob.data.color_attributes.active_color = ca
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        ca = ob.data.color_attributes.new('gl', 'FLOAT_COLOR', 'CORNER')
        ob.data.color_attributes.active_color = ca
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
    write(name, obs, nodes)
    print(f'   {time.time() - t:.1f} s')


for n in (ARGS or objetos.ALL): build(n)
