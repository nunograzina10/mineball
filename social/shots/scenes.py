# The photographs behind the posts: real objects in 3D, lit like a night match and rendered with Blender's Cycles.
#
#   python scenes.py night-ball out/ [--w 1080] [--spp 96]     one picture, 9:16
#   python scenes.py dribble out/ --w 720 --spp 18 --fps 30      a move, frame by frame. Join the frames at 60 a second with ffmpeg.
#   python scenes.py --list
#
# Needs Python 3.13 and `pip install bpy==5.3.1 numpy`. Units: 1 is the radius of a ball. The pictures are kept beside the
# studio, so this only has to run when a new one is wanted. The only people are toy players. No crests or brands in any of them.
import math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector

G = (1 + 5 ** .5) / 2
C = bpy.context
R = np.random.default_rng(7)
CREAM, VIOLET, GOLD, INK = (.86, .82, .92), (.20, .035, .66), (.80, .50, .13), (.012, .008, .028)


# ---------- materials ----------
def mat(name, color=(.8, .8, .8), rough=.5, metal=0, coat=0, spec=.5, emit=0, trans=0, sheen=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; i = b.inputs
    i['Base Color'].default_value = (*color, 1); i['Roughness'].default_value = rough; i['Metallic'].default_value = metal
    i['Coat Weight'].default_value = coat; i['Coat Roughness'].default_value = .08; i['Specular IOR Level'].default_value = spec
    i['Transmission Weight'].default_value = trans; i['Sheen Weight'].default_value = sheen
    if emit: i['Emission Color'].default_value = (*color, 1); i['Emission Strength'].default_value = emit
    return m, m.node_tree, b


def bump(nt, b, tex, strength, dist=.01):
    n = nt.nodes.new('ShaderNodeBump'); n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist
    nt.links.new(tex, n.inputs['Height']); nt.links.new(n.outputs['Normal'], b.inputs['Normal']); return n


def tex(nt, kind, scale, **k):
    c = nt.nodes.new('ShaderNodeTexCoord'); t = nt.nodes.new('ShaderNodeTex' + kind)
    t.inputs['Scale'].default_value = scale; nt.links.new(c.outputs['Object'], t.inputs['Vector'])
    for a, v in k.items(): t.inputs[a].default_value = v
    return t


def give(o, m, smooth=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if smooth and hasattr(o.data, 'polygons'): o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    return o


def mesh(name, verts, faces, m=None, smooth=True):
    d = bpy.data.meshes.new(name); d.from_pydata([tuple(v) for v in verts], [], faces); d.update()
    o = bpy.data.objects.new(name, d); C.collection.objects.link(o)
    return give(o, m, smooth) if m else o


# ---------- the balls ----------
def sphere(name, shape, sub=7):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); d = bpy.data.meshes.new(name); bm.to_mesh(d); bm.free()
    n = np.empty(len(d.vertices) * 3); d.vertices.foreach_get('co', n); n = n.reshape(-1, 3); n /= np.linalg.norm(n, axis=1)[:, None]
    h, tint = shape(n); d.vertices.foreach_set('co', (n * (1 + h)[:, None]).ravel())
    a = d.attributes.new('tint', 'FLOAT', 'POINT'); a.data.foreach_set('value', tint.astype(np.float32)); d.update()
    o = bpy.data.objects.new(name, d); C.collection.objects.link(o); return o


step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def football(at=(0, 0, 1), turn=(.5, .35, .2), wet=True, r=1):
    pent = np.array([p for s in (1, -1) for t in (G, -G) for p in ((0, s, t), (s, t, 0), (t, 0, s))]) / math.hypot(1, G)
    hexa = np.array([(x, y, z) for x in (1, -1) for y in (1, -1) for z in (1, -1)]
                    + [p for s in (1, -1) for t in (1, -1) for p in ((s / G, 0, t * G), (t * G, s / G, 0), (0, t * G, s / G))]) / 3 ** .5

    def shape(n):
        p = (n @ pent.T).max(1) / 2.3274; q = np.sort(n @ hexa.T, axis=1) / 2.2673; d = np.where(p > q[:, -1], p - q[:, -1], np.minimum(q[:, -1] - p, q[:, -1] - q[:, -2]))
        return -.03 * (1 - step(0, .02, d)) - .010 * (1 - step(0, .075, d)), step(-.0015, .0015, p - q[:, -1])
    o = sphere('Football', shape); m, nt, b = mat('Football', rough=.34, coat=.35)
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'tint'; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'
    x.inputs['A'].default_value = (.80, .78, .84, 1); x.inputs['B'].default_value = (*VIOLET, 1)
    nt.links.new(a.outputs['Fac'], x.inputs['Factor']); nt.links.new(x.outputs['Result'], b.inputs['Base Color'])
    bump(nt, b, tex(nt, 'Voronoi', 60).outputs['Distance'], .10, .02); give(o, m)
    if wet:
        w = mat('Water', (1, 1, 1), rough=0, trans=1)[0]; bm = bmesh.new()
        for i in range(520):
            v = R.normal(size=3); v /= np.linalg.norm(v); s = .008 + .03 * R.random() ** 4
            if v[2] < -.35: continue
            k = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=s)['verts']; q = Vector(v)
            for t in k: c = t.co - q * t.co.dot(q) * .5; t.co = c + q * 1.0
        d = bpy.data.meshes.new('Drops'); bm.to_mesh(d); bm.free(); w2 = bpy.data.objects.new('Drops', d); C.collection.objects.link(w2); give(w2, w); w2.parent = o
        w2.rotation_euler = tuple(-t * 0 for t in turn)
    o.location, o.rotation_euler, o.scale = at, turn, (r,) * 3; return o


def basketball(at=(0, 0, 1), turn=(.4, .5, .3), r=1):
    def shape(n):
        d = np.minimum(np.abs(n[:, 0]), np.abs(n[:, 1])); c = np.abs(np.abs(n[:, 0]) - (.50 + .36 * n[:, 2] ** 4 + .10 * n[:, 1] ** 2)); d = np.minimum(d, c * .82)
        return -.028 * (1 - step(.010, .030, d)), 1 - step(.016, .024, d)
    o = sphere('Basketball', shape); m, nt, b = mat('Basketball', rough=.46, coat=.12)
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'tint'; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'
    x.inputs['A'].default_value = (.60, .17, .035, 1); x.inputs['B'].default_value = (.012, .008, .012, 1)
    nt.links.new(a.outputs['Fac'], x.inputs['Factor']); nt.links.new(x.outputs['Result'], b.inputs['Base Color'])
    v = tex(nt, 'Voronoi', 44); bump(nt, b, v.outputs['Distance'], .55, .02).invert = True; give(o, m)
    o.location, o.rotation_euler, o.scale = at, turn, (r,) * 3; return o


# ---------- places ----------
def grass(x=(-16, 16), y=(-10, 90), per=26, line=None):
    # Tufts of bent blades, instanced over the ground. line(x, y) says where the paint is.
    ground = mesh('Soil', [(-200, -60, 0), (200, -60, 0), (200, 400, 0), (-200, 400, 0)], [(0, 1, 2, 3)], mat('Soil', (.010, .022, .010), .9)[0])
    def blades(paint):
        cols = []
        for k in range(5):
            v, f = [], []
            for _ in range(46):
                a, q = R.random() * 6.28, .34 * R.random() ** .5; ox, oy = q * math.cos(a), q * math.sin(a); h = .20 + .20 * R.random(); w = .013 + .010 * R.random(); d = R.random() * 6.28; lean = .05 + .22 * R.random() ** 2; t = R.random() * 6.28
                b = len(v)
                for i in range(5):
                    u = i / 4; ww = w * (1 - u ** 2.2) + .001; bx, by = ox + math.cos(d) * lean * u * u, oy + math.sin(d) * lean * u * u; z = h * (u - .18 * lean * u * u)
                    v += [(bx + math.cos(t) * ww, by + math.sin(t) * ww, z), (bx - math.cos(t) * ww, by - math.sin(t) * ww, z)]
                    if i: f.append((b + 2 * i - 2, b + 2 * i - 1, b + 2 * i + 1, b + 2 * i))
            m, nt, bs = mat(f'Blade{paint}{k}', (.62, .62, .66) if paint else [(.030, .115, .022), (.022, .090, .024), (.045, .140, .024), (.030, .100, .030), (.060, .130, .022)][k], .32, spec=.6)
            bs.inputs['Subsurface Weight'].default_value = 0
            o = mesh(f'Tuft{paint}{k}', v, f, m); o.hide_render = True; cols.append(o)
        return cols
    n = int((x[1] - x[0]) * (y[1] - y[0]) * per / 4); 
    # More tufts close to the camera.
    py = y[0] + (y[1] - y[0]) * R.random(n * 3) ** 1.9; px = R.uniform(*x, n * 3) * (1 + np.maximum(0, py) / 26)
    paint = line(px, py) if line else np.zeros(n * 3, bool)
    for kind in (0, 1):
        tufts = blades(kind); who = R.integers(0, 5, n * 3)
        for k in range(5):
            s = (paint == bool(kind)) & (who == k); P = np.c_[px[s], py[s], np.zeros(s.sum())]
            if not len(P): continue
            scatter(tufts[k], P)
    return ground


def scatter(o, P):
    d = bpy.data.meshes.new('Points'); d.from_pydata([tuple(p) for p in P], [], []); h = bpy.data.objects.new('Scatter ' + o.name, d); C.collection.objects.link(h)
    g = bpy.data.node_groups.new('Scatter', 'GeometryNodeTree'); g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N = g.nodes.new; i, u, inst, info = N('NodeGroupInput'), N('NodeGroupOutput'), N('GeometryNodeInstanceOnPoints'), N('GeometryNodeObjectInfo'); info.inputs['Object'].default_value = o
    rot, sc = N('FunctionNodeRandomValue'), N('FunctionNodeRandomValue'); rot.data_type = 'FLOAT_VECTOR'; rot.inputs[0].default_value = (-.12, -.12, 0); rot.inputs[1].default_value = (.12, .12, 6.28); on = lambda q: [k for k in q if k.enabled]; on(sc.inputs)[0].default_value = .75; on(sc.inputs)[1].default_value = 1.25
    L = g.links.new; L(i.outputs[0], inst.inputs['Points']); L(info.outputs['Geometry'], inst.inputs['Instance']); L(rot.outputs[0], inst.inputs['Rotation']); L(on(sc.outputs)[0], inst.inputs['Scale']); L(inst.outputs[0], u.inputs[0])
    h.modifiers.new('Scatter', 'NODES').node_group = g


def tube(points, r, m, cyclic=False, name='Tube'):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; s = c.splines.new('POLY'); s.points.add(len(points) - 1)
    for p, q in zip(s.points, points): p.co = (*q, 1)
    s.use_cyclic_u = cyclic; o = bpy.data.objects.new(name, c); C.collection.objects.link(o); c.materials.append(m); return o


def goal(y=95, w=33, h=22):
    m = mat('Post', (.85, .84, .9), .3, coat=.5)[0]; tube([(-w, y, 0), (-w, y, h), (w, y, h), (w, y, 0)], .55, m)
    n = mat('Net', (.7, .68, .8), .6)[0]
    for i in np.linspace(-w, w, 45): tube([(i, y, h), (i, y + 9, h * .9), (i, y + 18, 0)], .05, n)
    for j in np.linspace(0, 1, 16): tube([(-w, y + 18 - 9 * j, h * .9 * j), (w, y + 18 - 9 * j, h * .9 * j)], .05, n)


def floodlights(y=230, rows=((-34, 78), (30, 84))):
    m = mat('Lamp', (1, .95, .88), emit=26)[0]
    for x, z in rows:
        for i in range(4):
            for j in range(2):
                bpy.ops.mesh.primitive_circle_add(radius=1.5, fill_type='NGON', location=(x + i * 6.5, y, z + j * 6.5), rotation=(math.pi / 2, 0, 0)); give(C.object, m)


def parquet(m_scale=1.0):
    o = mesh('Court', [(-60, -40, 0), (60, -40, 0), (60, 140, 0), (-60, 140, 0)], [(0, 1, 2, 3)]); m, nt, b = mat('Court', rough=.2, coat=.6); N, L = nt.nodes.new, nt.links.new
    c = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, math.pi / 2); L(c.outputs['Object'], mp.inputs['Vector'])
    br = N('ShaderNodeTexBrick'); L(mp.outputs[0], br.inputs['Vector']); br.inputs['Scale'].default_value = .5 * m_scale; br.inputs['Mortar Size'].default_value = .003; br.inputs['Brick Width'].default_value = 3.2; br.inputs['Row Height'].default_value = .30; br.inputs['Bias'].default_value = 0; br.offset_frequency = 3; br.offset = .37
    br.inputs['Color1'].default_value = (.36, .17, .070, 1); br.inputs['Color2'].default_value = (.24, .105, .040, 1); br.inputs['Mortar'].default_value = (.03, .012, .006, 1)
    g = N('ShaderNodeTexNoise'); gm = N('ShaderNodeMapping'); gm.inputs['Scale'].default_value = (5, .35, 1); L(c.outputs['Object'], gm.inputs['Vector']); L(gm.outputs[0], g.inputs['Vector']); g.inputs['Scale'].default_value = 1.6; g.inputs['Detail'].default_value = 9; g.inputs['Distortion'].default_value = .6
    x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = .75; r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[0].color = (.42, .36, .32, 1); r.color_ramp.elements[1].position = .7
    L(g.outputs['Fac'], r.inputs[0]); L(br.outputs['Color'], x.inputs['A']); L(r.outputs[0], x.inputs['B']); L(x.outputs['Result'], b.inputs['Base Color']); bump(nt, b, br.outputs['Fac'], .25, .01).invert = True; give(o, m, False); return o


def stripe(pts, w=.42, z=.006, color=CREAM):
    m = mat('Paint', color, .3, coat=.4)[0]; a = np.array(pts, float); d = np.gradient(a, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; n = np.c_[-d[:, 1], d[:, 0]] * w / 2
    v = [(*p, z) for p in np.concatenate([a + n, a - n])]; k = len(a); mesh('Line', v, [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)], m, False)


arc = lambda x, y, r, a=0, b=math.tau, n=120: [(x + r * math.cos(t), y + r * math.sin(t)) for t in np.linspace(a, b, n)]


# ---------- light and camera ----------
def light(at, to, power, size=4, color=(1, .97, .94)):
    d = bpy.data.lights.new('Light', 'AREA'); d.energy, d.size, d.color = power, size, color; o = bpy.data.objects.new('Light', d); o.visible_camera = False; C.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); return o


def camera(at, to, lens=50, f=2.8, focus=None, shift=0):
    d = bpy.data.cameras.new('Camera'); d.lens, d.sensor_fit, d.sensor_height, d.clip_end = lens, 'VERTICAL', 36, 2000; d.shift_y = shift; o = bpy.data.objects.new('Camera', d); C.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); C.scene.camera = o
    # A ball is 1 across here and 11 cm in life, so the lens opens as much as it would on a real one.
    d.dof.use_dof = True; d.dof.focus_distance = (Vector(focus or to) - Vector(at)).length; d.dof.aperture_fstop = f / 9; d.dof.aperture_blades = 9; return o


def world(color=(.010, .006, .030), power=1):
    w = bpy.data.worlds.new('Night'); C.scene.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (*color, 1); b.inputs[1].default_value = power


# ---------- the table: a pitch in slate, with table football players ----------
def table(ball=(0, 0), path=None, spot=None):  # spot draws the box in front of a goal instead of the centre circle
    m, nt, b = mat('Slate', (.030, .018, .085), .55); n = tex(nt, 'Noise', 9, Detail=8.0); bump(nt, b, n.outputs['Fac'], .18, .03)
    mesh('Table', [(-80, -60, 0), (80, -60, 0), (400, 700, 0), (-400, 700, 0)], [(0, 1, 2, 3)], m, False)
    for p in ((arc(*spot, .30, n=30), arc(*spot, .14, n=30), [(-60, 7), (60, 7)], [(-11, 7), (-11, 2.2), (11, 2.2), (11, 7)]) if spot else (arc(0, 0, 9), [(-60, 0), (60, 0)], arc(0, 0, .35, n=30), [(-20, 60), (-20, 34), (20, 34), (20, 60)])): 
        q = [];  # corners need close points either side, so the line keeps its width
        for a, c in zip(p, p[1:]): q += [tuple(np.array(a) + (np.array(c) - np.array(a)) * t) for t in (.001, .999)]
        for i in range(0, len(q) if len(p) < 10 else 0, 2): stripe(q[i:i + 2], .16)
        if len(p) >= 10: stripe(p, .16)
    if path: tube([(*p, .10) for p in path], .075, mat('Gold', (1, .66, .22), .3, .6, emit=.55)[0])


# A table football player: a painted figure on a heavy round base. It is moulded from a few bones, and every point takes the
# paint of the bone it is closest to. face turns it (0 looks at the camera's side, -y), and pose bends it.
SKIN, HAIR = [(.60, .33, .20), (.36, .17, .085), (.13, .055, .028), (.66, .40, .26)], [(.030, .014, .008), (.012, .008, .008), (.010, .007, .007), (.20, .10, .035)]
POSES = {  # knee, foot, elbow and hand on the left (x < 0), then on the right
    'stand': [(-.25, -.03, .92), (-.27, 0, .16), (-.66, .02, 2.16), (-.80, -.10, 1.72), (.25, -.03, .92), (.27, 0, .16), (.66, .02, 2.16), (.80, -.10, 1.72)],
    'run': [(-.22, -.42, 1.02), (-.23, -.30, .22), (-.62, .32, 2.20), (-.56, .02, 1.86), (.22, .08, .92), (.24, .52, .30), (.62, -.24, 2.18), (.46, -.62, 2.26)],
    'call': [(-.27, -.05, .92), (-.31, 0, .16), (-.64, .06, 2.16), (-.76, -.10, 1.72), (.27, -.03, .92), (.31, .04, .16), (.62, -.04, 2.98), (.66, -.10, 3.48)],
    'point': [(-.27, -.05, .92), (-.31, 0, .16), (-.64, .06, 2.16), (-.76, -.10, 1.72), (.27, -.03, .92), (.31, .04, .16), (.66, -.34, 2.36), (.74, -.84, 2.40)],
    'shoot': [(-.25, -.10, .94), (-.27, 0, .16), (-.50, -.30, 2.74), (-.24, -.34, 3.42), (.25, -.10, .94), (.27, 0, .16), (.50, -.30, 2.74), (.24, -.34, 3.42)],
    'bounce': [(-.26, -.12, .92), (-.30, -.06, .16), (-.64, .10, 2.14), (-.70, -.14, 1.74), (.27, .02, .92), (.31, .12, .16), (.62, -.26, 2.06), (.70, -.74, 1.98)],
    'save': [(-.34, -.10, .98), (-.46, 0, .16), (-.88, -.10, 2.56), (-1.30, -.20, 2.86), (.34, -.10, .98), (.46, 0, .16), (.88, -.10, 2.56), (1.30, -.20, 2.86)],
    'reach': [(-.25, -.03, .92), (-.27, 0, .16), (-.66, .02, 2.16), (-.80, -.10, 1.72), (.25, -.03, .92), (.27, 0, .16), (.58, -.44, 2.18), (.50, -1.02, 2.12)],
}


def figure(side, pose='stand', who=0, look=0, seg=.018, sport='football'):
    P = POSES[pose.lstrip('-')]; P = [(-x, y, z) for x, y, z in P[4:] + P[:4]] if pose[0] == '-' else P  # a minus mirrors the pose
    lk, lf, le, lh, rk, rf, re, rh = P; coach = side == 'coach'; kit = VIOLET if side == 'us' else (.028, .018, .075) if coach else (.80, .77, .86); second = (.045, .025, .13) if side == 'them' else (.80, .77, .86); skin, hair, boot = SKIN[who % 4], HAIR[who % 4], (.012, .009, .02)
    H = Vector((0, -.03, 3.08)); turn = Vector((math.sin(look), -math.cos(look), 0)); bones = [  # from, to, radius at each end, and what it is
        ((-.20, 0, 1.62), lk, .205, .145, 'thigh'), (lk, lf, .155, .105, 'shin'), ((.20, 0, 1.62), rk, .205, .145, 'thigh'), (rk, rf, .155, .105, 'shin'),
        (lf, (lf[0] - .03, lf[1] - .24, lf[2] - .06), .115, .085, 'boot'), (rf, (rf[0] + .03, rf[1] - .24, rf[2] - .06), .115, .085, 'boot'),
        ((-.13, 0, 1.70), (.13, 0, 1.70), .215, .215, 'hips'), ((-.13, 0, 1.92), (-.20, -.02, 2.40), .215, .235, 'body'), ((.13, 0, 1.92), (.20, -.02, 2.40), .215, .235, 'body'), ((-.33, 0, 2.48), (.33, 0, 2.48), .175, .175, 'body'), ((0, -.04, 1.92), (0, -.05, 2.42), .215, .235, 'body'),
        ((-.39, 0, 2.47), le, .165, .125, 'arm'), (le, lh, .125, .095, 'fore'), ((.39, 0, 2.47), re, .165, .125, 'arm'), (re, rh, .125, .095, 'fore'),
        ((0, 0, 2.60), (0, -.02, 2.86), .135, .115, 'neck'), (tuple(H + Vector((0, 0, .06))), tuple(H + turn * .035 - Vector((0, 0, .11))), .245, .185, 'head'), (tuple(H + turn * .20 - Vector((0, 0, .02))), tuple(H + turn * .235 - Vector((0, 0, .07))), .030, .042, 'head')]
    if sport == 'basketball':  # bare arms, wide shorts down to the knee
        bones = [(p, q, a - .035, b - .025, k) if k in ('arm', 'fore') else (p, tuple(Vector(p).lerp(Vector(q), .86)), a, .178, 'short') if k == 'thigh' else (p, q, a, b, k) for p, q, a, b, k in bones] + [((-.20, 0, 1.62), lk, .16, .135, 'thigh'), ((.20, 0, 1.62), rk, .16, .135, 'thigh')]
    for q, e in ((lh, le), (rh, re)): d = (Vector(q) - Vector(e)).normalized(); bones.append((q, tuple(Vector(q) + d * .10), .108, .092, 'hand'))
    bm = bmesh.new()
    for p, q, r1, r2, _ in bones:
        part = bmesh.new()
        for c, r in ((p, r1), (q, r2)): bmesh.ops.create_icosphere(part, subdivisions=3, radius=r, matrix=Matrix.Translation(c))
        h = bmesh.ops.convex_hull(part, input=part.verts[:]); bmesh.ops.delete(part, geom=[g for g in h['geom_interior'] + h['geom_unused'] if isinstance(g, bmesh.types.BMVert)], context='VERTS'); d = bpy.data.meshes.new('Part'); part.to_mesh(d); part.free(); bm.from_mesh(d)
    d = bpy.data.meshes.new('Body'); bm.to_mesh(d); bm.free(); o = bpy.data.objects.new('Figure', d); C.collection.objects.link(o)
    k = o.modifiers.new('Cast', 'REMESH'); k.mode, k.voxel_size = 'VOXEL', seg; k = o.modifiers.new('Soft', 'SMOOTH'); k.factor, k.iterations = .5, 9
    C.view_layer.update(); d = bpy.data.meshes.new_from_object(o.evaluated_get(C.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = d
    n = len(d.vertices); v = np.empty(n * 3); d.vertices.foreach_get('co', v); v = v.reshape(-1, 3); far, along = [], []
    for p, q, r1, r2, _ in bones: p, q = np.array(p), np.array(q); t = np.clip((v - p) @ (q - p) / max(1e-9, (q - p) @ (q - p)), 0, 1); far.append(np.linalg.norm(v - p - t[:, None] * (q - p), axis=1) - r1 - (r2 - r1) * t); along.append(t)
    far, along = np.array(far), np.array(along); best = far.argmin(0); t = along[best, np.arange(n)]; kind = np.array([b[4] for b in bones])[best]; col = np.tile(np.array(kit), (n, 1)); z = v[:, 2]
    put = lambda where, c: col.__setitem__(where, c)
    put(kind == 'hips', second); put((kind == 'body') & (z < 1.80), second); put((kind == 'thigh') & (t < .62), second); put((kind == 'thigh') & (t >= .62), skin); put((kind == 'shin') & (t < .20), skin); put((kind == 'shin') & (t >= .20) & (t < .32), second)
    if sport == 'basketball': put((kind == 'short') | (kind == 'hips') | ((kind == 'body') & (z < 1.80)), kit); put((kind == 'short') & (t > .88), second); put(kind == 'thigh', skin); put((kind == 'shin') & (t < .66), skin); put((kind == 'shin') & (t >= .66), (.80, .77, .86)); put((kind == 'arm') | (kind == 'fore'), skin); put((kind == 'body') & (np.abs(v[:, 0]) > .33) & (z > 2.36), skin); boot = (.80, .77, .86)
    if coach: put((kind == 'thigh') | (kind == 'shin') | (kind == 'hips') | (kind == 'body'), kit); put((kind == 'body') & (np.abs(v[:, 0]) < .035) & (v[:, 1] < 0), (.80, .77, .86))
    put(kind == 'boot', boot); put(kind == 'hand', skin); put((kind == 'fore') & (t > .84), second); put(kind == 'neck', skin); put((kind != 'head') & (z > 2.60) & (z < 2.72) & (np.hypot(v[:, 0], v[:, 1]) < .24), second)
    head = kind == 'head'; put(head, skin); u = (v - np.array(H)) / .25; front = u @ np.array(turn); put(head & ((u[:, 2] > .62 + .10 * front) | ((front < .10) & (u[:, 2] > -.42 - .5 * front))), hair)
    a = d.color_attributes.new('Paint', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[col, np.ones(n)].astype(np.float32).ravel())
    m, nt, b = mat('Paint', rough=.30, coat=.55); c = nt.nodes.new('ShaderNodeAttribute'); c.attribute_name = 'Paint'; nt.links.new(c.outputs['Color'], b.inputs['Base Color']); bump(nt, b, tex(nt, 'Noise', 14).outputs['Fac'], .06, .02); return give(o, m)


def player(x, y, side, r=1.35, size=1, face=0, pose='stand', who=0, look=0, front=0, sport='football'):
    h = r * .62; n = 128; v, f = [], []; prof = [(0, h - .03), (r * .93, h - .03), (r * .95, h), (r * .985, h - .01), (r, h - .05), (r * .985, h * .74), (r * .93, h * .50), (r * .82, h * .28), (r * .66, h * .11), (r * .48, h * .02), (r * .40, 0), (0, 0)]
    for q, z in prof: v += [(q * math.cos(a), q * math.sin(a), z) for a in np.linspace(0, math.tau, n, False)]
    for i in range(len(prof) - 1): f += [(i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n) for j in range(n)]
    o = mesh('Base', v, f, mat('Enamel', (.80, .77, .86) if side == 'them' else VIOLET, .16, coat=1)[0]); o.location, o.rotation_euler = (x, y, 0), (0, 0, face)
    bpy.ops.mesh.primitive_torus_add(major_radius=r * .80, minor_radius=.030, major_segments=128, location=(0, 0, h - .025)); give(C.object, mat('Brass', GOLD, .2, 1)[0]); C.object.parent = o
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=r * .42, depth=.07, location=(0, 0, h)); C.object.modifiers.new('B', 'BEVEL').width = .02; give(C.object, mat('Plate', (.045, .025, .13) if side == 'them' else (.80, .77, .86), .3, coat=.6)[0], False); C.object.parent = o
    g = figure(side, pose, who, look, sport=sport); g.parent = o; g.location, g.scale = (0, .06 - front, h - .01), (size * r / 1.5,) * 3; return o


def smooth(pts, n=60):
    p = np.array(pts, float); t = np.linspace(0, 1, len(p)); u = np.linspace(0, 1, n); c = [np.polyfit(t, p[:, k], len(p) - 1) for k in (0, 1)]; return [(np.polyval(c[0], q), np.polyval(c[1], q)) for q in u]


def table_light(): world((.0016, .0010, .0050)); light((-24, 12, 13), (0, 0, 0), 11000, 4); light((18, -8, 20), (0, 2, 0), 2600, 14, (.55, .44, 1)); light((-9, -20, 9), (0, 0, 2.5), 1500, 5, (1, .90, .80))


SHOTS = {}
shot = lambda f: SHOTS.setdefault(f.__name__.replace('_', '-'), f)


@shot
def night_ball():
    grass(line=lambda x, y: np.abs(np.hypot(x, y - 52) - 50) < .55); football((0, 2.2, 1.02), (.55, .3, .4)); goal(150, 21, 19); world((.012, .007, .036)); light((-30, 105, 60), (0, 155, 6), 90000, 8)
    light((-13, 17, 15), (0, 2, 1), 11000, 3); light((13, 12, 9), (0, 2, 1), 4200, 4, (.55, .42, 1)); light((-6, -13, 10), (0, 2, 1), 1500, 6, (.92, .88, 1)); camera((.5, -12, 1.35), (0, 2.2, 3.5), 60, 2.2, (0, 1.4, 1))


@shot
def court_ball():
    parquet(); stripe(arc(0, 40, 42)); basketball((0, 2, 1), (.7, .45, .5)); world((.008, .005, .02))
    light((-13, 22, 15), (0, 2, 1), 7000, 4); light((13, 12, 8), (0, 2, 1), 1500, 4, (.5, .36, 1)); light((-5, -14, 10), (0, 2, 1), 1100, 7, (1, .92, .86)); camera((.3, -12, 2.2), (0, 2, 3.4), 60, 2.2, (0, 1.2, 1))


@shot
def goal_ahead():
    # Over the ball towards the goal: what a kid sees with their head up.
    grass(y=(-8, 90)); football((0, 1, 1.02), (.2, .9, .1)); goal(70, 33, 22); world((.012, .007, .036)); light((-20, 58, 40), (0, 62, 0), 16000, 8)
    light((-13, 18, 15), (0, 1, 1), 7000, 3); light((12, 10, 9), (0, 1, 1), 2400, 4, (.55, .42, 1)); light((-5, -12, 10), (0, 1, 1), 900, 7, (.85, .8, 1)); camera((-2.2, -14, 5.2), (0, 6, 4.6), 46, 1.7, (0, .6, 1.3))


def net_plane(cx, cz, depth, y=0, w=30, h=36, step=.95, r=.028):
    # A net that a ball has hit: it hugs the ball and falls away in a cone around it.
    # The light catches the net round the ball. Higher up it is in shadow, which leaves room for the words.
    m, nt, b = mat('Net', (.80, .77, .86), .55); c, q, k = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeMapRange'); k.interpolation_type = 'SMOOTHSTEP'
    for i, v in enumerate((cz + .4, cz + 2.6, .80, .035), 1): k.inputs[i].default_value = v
    nt.links.new(c.outputs['Object'], q.inputs[0]); nt.links.new(q.outputs[2], k.inputs[0]); nt.links.new(k.outputs[0], b.inputs['Base Color']); b.inputs['Specular IOR Level'].default_value = .1
    f = lambda x, z: y + depth * np.exp(-(np.hypot(x - cx, z - cz) / 4.2) ** 1.15) - .012 * (z - cz) ** 2 * 0
    def at(x, z):
        d = math.hypot(x - cx, z - cz); k = f(x, z); return (x, max(k, y + depth - 1 + math.sqrt(1.06 ** 2 - d * d)) if d < .95 else k, z)
    for i in range(int(w / step)):
        for q in (0, 1):
            pts = []
            for t in np.linspace(0, 1, 260): u, v = -w / 2 + i * step * 2 - w * .5 * q + w * t * (1 if q == 0 else 1), h * t; 
            line = [(-w / 2 + i * step, z) for z in np.linspace(0, h, 260)] if q == 0 else [(x, i * step) for x in np.linspace(-w / 2, w / 2, 260)]
            c, s_ = math.cos(.785), math.sin(.785); tube([at(cx + (x * c - (z - h / 2) * s_), cz + (x * s_ + (z - h / 2) * c)) for x, z in line], r, m)


@shot
def in_the_net():
    football((0, 2.4, 7), (.9, .2, .5)); net_plane(0, 7, 3.4); world((.0022, .0013, .0070))
    light((2.6, 6.2, 5.6), (0, 2.6, 6.6), 330, .8); light((-3.4, -1.4, 6.6), (0, 2.4, 6.8), 620, 1.2, (.55, .38, 1)); light((-4, 6.5, 3.6), (0, 2.4, 6), 90, 2, (.75, .68, 1)); camera((-4.6, 16.5, 5.6), (0, 2, 9.0), 60, 2.4, (0, 3.2, 7))


@shot
def hoop():
    basketball((.1, 0, 9.1), (.5, .2, .8)); o = mat('Rim', GOLD, .25, 1)[0]; bpy.ops.mesh.primitive_torus_add(major_radius=1.92, minor_radius=.085, major_segments=128, minor_segments=24, location=(0, 0, 9.9)); give(C.object, o)
    n = mat('Cord', (.86, .84, .9), .7)[0]; k = 12
    prof = lambda u: (1.88 - 1.02 * u ** .7 + (.42 * math.exp(-((u - .30) / .22) ** 2)), 9.85 - 3.9 * u)
    for i in range(k):
        for e in (1, -1):
            tube([(prof(u)[0] * math.cos((i + e * u * 2.5) / k * math.tau), prof(u)[0] * math.sin((i + e * u * 2.5) / k * math.tau), prof(u)[1]) for u in np.linspace(0, 1, 80)], .05, n)
    c = mat('Frame', CREAM, .3, coat=.5)[0]; tube([(-7.6, 3.1, 8.6), (7.6, 3.1, 8.6), (7.6, 3.1, 21), (-7.6, 3.1, 21)], .14, c, True); tube([(-2.6, 3.1, 10.4), (2.6, 3.1, 10.4), (2.6, 3.1, 14.4), (-2.6, 3.1, 14.4)], .10, c, True); tube([(0, 1.9, 9.9), (0, 3.2, 9.9)], .22, o)
    world((.010, .006, .028)); light((-7, -8, 13), (0, 0, 8.3), 1900, 2); light((10, 12, 14), (0, 0, 9), 6500, 4, (.55, .38, 1)); light((4, -13, 1), (0, 0, 8.5), 500, 6, (1, .9, .8)); camera((2.8, -17, 2.4), (.2, .6, 11.6), 50, 3.2, (0, -1, 9.2))


def slide_shoe(x, y, turn, left):
    # A pool slide: a shaped sole with a rim, and one wide padded band.
    out = [(0, -2.35), (.62, -2.2), (.86, -1.5), (.78, -.4), (.95, .9), (1.02, 1.7), (.72, 2.55), (.05, 2.8), (-.62, 2.45), (-.92, 1.5), (-.80, .3), (-.78, -1.0), (-.72, -1.9)]
    p = np.array(out); n = len(p); t = np.linspace(0, n, 160, False); i = t.astype(int); u = (t - i)[:, None]; P = lambda k: p[(i + k) % n]
    e = .5 * (2 * P(0) + (P(1) - P(-1)) * u + (2 * P(-1) - 5 * P(0) + 4 * P(1) - P(2)) * u ** 2 + (3 * P(0) - P(-1) - 3 * P(1) + P(2)) * u ** 3)
    if left: e[:, 0] *= -1; e = e[::-1]
    v, f, k = [], [], len(e); rings = [(.93, 0), (1, .08), (1, .46), (.975, .52), (.93, .53), (.90, .47), (.45, .43), (.02, .43)]
    for q, z in rings: v += [(a * q, b * (1 - (1 - q) * .5) if q > .4 else b * q, z + .10 * max(0, -b) / 2.3 * (z > .1)) for a, b in e]
    for r in range(len(rings) - 1): f += [(r * k + j, r * k + (j + 1) % k, (r + 1) * k + (j + 1) % k, (r + 1) * k + j) for j in range(k)]
    m, nt, b = mat('Rubber', (.030, .018, .075), .42); bump(nt, b, tex(nt, 'Voronoi', 16).outputs['Distance'], .25, .02); a = mesh('Sole', v, f, m)
    m2, nt, b = mat('Band', VIOLET, .38, coat=.15); bump(nt, b, tex(nt, 'Noise', 50).outputs['Fac'], .12, .02); v, f = [], []; N, M = 40, 14
    for side in (1, .90):
        for j in range(M):
            w = j / (M - 1); puff = .09 * math.sin(w * math.pi) ** .5
            for q in range(N): a_ = math.pi * q / (N - 1); v.append((math.cos(a_) * (1.04 + puff) * side, .15 + w * 1.55 + .12 * math.sin(a_), .22 + math.sin(a_) ** .75 * (.80 + puff - .16 * w) * side))
    q = N * M
    for s_ in (0, 1): f += [(s_ * q + j * N + i, s_ * q + j * N + i + 1, s_ * q + (j + 1) * N + i + 1, s_ * q + (j + 1) * N + i) for j in range(M - 1) for i in range(N - 1)]
    f += [(j * N + i, j * N + i + 1, q + j * N + i + 1, q + j * N + i) for j in (0, M - 1) for i in range(N - 1)]; c = mesh('Band', v, f, m2)
    for o in (a, c): o.location, o.rotation_euler = (x, y, 0), (0, 0, turn)


@shot
def sandals():
    parquet(); stripe([(-60, 9), (60, 9)]); slide_shoe(-2.0, .2, .30, True); slide_shoe(.35, -.3, .04, False); basketball((2.7, 2.6, 1.0), (.6, .4, 1.1)); world((.008, .005, .02))
    light((-12, 16, 14), (0, 0, .5), 6500, 3); light((12, 8, 8), (0, 0, 1), 1700, 4, (.55, .40, 1)); light((-3, -14, 11), (0, 0, 0), 620, 8, (1, .92, .84)); camera((-.6, -17, 8.8), (.1, 1.0, 3.3), 47, 3.0, (0, -1, .8))


def cushion(name, size, at, turn, m, ribs=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=63, use_grid_fill=True); sx, sy, sz = size
    for v in bm.verts:
        x, y, z = v.co; p = np.array([x, y, z]); k = 8; n = (np.abs(p) ** k).sum() ** (1 / k); x, y, z = p / max(n, 1e-6) * np.abs(p).max(); dome = .16 * (1 - x ** 4) * (1 - y ** 4) * (z > .2)
        seam = min((abs(x - q) for q in (np.linspace(-.42, .42, ribs) if ribs else [])), default=1) if abs(x) < .6 else 1; hs = min(abs(abs(x) - .60), 1); dome -= .07 * math.exp(-(seam / .018) ** 2) * (z > .2) + .15 * math.exp(-(hs / .03) ** 2) * (z > .2); dome += .20 * (z > .2) * step(.6, .8, abs(x)) * (1 - y ** 4)
        v.co = (x * sx, y * sy, z * sz + dome * 2.2)
    d = bpy.data.meshes.new(name); bm.to_mesh(d); bm.free(); o = bpy.data.objects.new(name, d); C.collection.objects.link(o); give(o, m); o.location, o.rotation_euler = at, turn; return o


def seat_scene():
    m, nt, b = mat('Leather', (.026, .018, .050), .40, coat=.1); v = tex(nt, 'Voronoi', 7); bump(nt, b, v.outputs['Distance'], .22, .03)
    cushion('Base', (4.4, 4.2, 1.0), (0, 0, -.6), (.10, 0, 0), m, 3); cushion('Back', (4.4, 5.2, .9), (0, 4.6, 4.4), (1.38, 0, 0), m, 3)
    for x in (-9.3, 9.3): cushion('Side', (4.4, 4.2, 1.0), (x, 0, -.6), (.10, 0, 0), m, 3); cushion('Side', (4.4, 5.2, .9), (x, 4.6, 4.4), (1.38, 0, 0), m, 3)
    football((0, .9, 1.72), (.5, .2, .9), wet=False)
    w = mat('Belt', (.050, .036, .095), .42)[0]
    # The belt runs from the shoulder over the ball to the buckle.
    A, B, O = Vector((-6.2, 3.6, 13.2)), Vector((2.7, -.2, .85)), Vector((0, .9, 1.72)); pts = []
    for u in np.linspace(0, 1, 90):
        M = O + Vector((-.1, -.72, .70)).normalized() * 1.12; p = A.lerp(M, u / .62) if u < .62 else M.lerp(B, (u - .62) / .38)
        pts.append(np.array(p))
    P = np.array(pts)
    for _ in range(14):
        P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; D = P - np.array(O); L = np.linalg.norm(D, axis=1); P = np.where((L < 1.05)[:, None], np.array(O) + D / L[:, None] * 1.05, P)
    T = np.gradient(P, axis=0); D = P - np.array(O); L = np.linalg.norm(D, axis=1); near = np.exp(-np.maximum(0, L - 1.05) / .5)[:, None]; D = D / L[:, None] * near + np.array([-.05, -1, .35]) * (1 - near); W = np.cross(T, D); W /= np.linalg.norm(W, axis=1)[:, None]; v = np.concatenate([P - W * .34, P + W * .34]); k = len(P); o = mesh('Belt', v, [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)], w)
    bk = mat('Buckle', (.02, .02, .025), .35)[0]; bpy.ops.mesh.primitive_cube_add(size=1, location=(2.75, -.25, .78), rotation=(.5, .5, -.4)); C.object.scale = (.75, .28, .95); give(C.object, bk, False); C.object.modifiers.new('B', 'BEVEL').width = .08; C.object.modifiers['B'].segments = 4
    bpy.ops.mesh.primitive_cube_add(size=1, location=(2.72, -.36, 1.08), rotation=(.5, .5, -.4)); C.object.scale = (.42, .12, .2); give(C.object, mat('Press', (.55, .02, .03), .35)[0], False)
    world((.010, .007, .026)); light((-13, -3, 12), (0, 1, 2), 2500, 2.4, (1, .80, .58)); light((13, -5, 11), (0, 1, 2), 1500, 3, (.50, .36, 1)); light((0, -14, 9), (0, 1, 2), 260, 8, (.85, .78, 1))


@shot
def seat():
    seat_scene(); camera((.4, -14.5, 5.6), (0, 1.5, 3.9), 50, 3.6, (0, 0, 1.8))


@shot
def seat_belt():
    seat_scene(); camera((5.6, -9.5, 6.4), (.7, .6, 2.9), 56, 3.2, (.6, 0, 1.7))


def dawn():
    m, nt, b = mat('Morning', (0, 0, 0), 1, spec=0); c, x, k = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB'); d = nt.nodes.new('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[1].default_value = 62
    e = k.color_ramp.elements; e[0].color, e[1].color, e[1].position = (.85, .34, .12, 1), (.030, .016, .12, 1), .95; q = e.new(.40); q.color = (.26, .085, .20, 1)
    L = nt.links.new; L(c.outputs['Object'], x.inputs[0]); L(x.outputs[2], d.inputs[0]); L(d.outputs[0], k.inputs[0]); L(k.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .8; return m


@shot
def hallway():
    parquet(.9); wall = mat('Wall', (.20, .16, .32), .8)[0]; W = lambda a, b, c, d, m=wall: mesh('Wall', [a, b, c, d], [(0, 1, 2, 3)], m, False)
    W((-8, -40, 0), (-8, 60, 0), (-8, 60, 30), (-8, -40, 30)); W((-8, 26, 0), (-3, 26, 0), (-3, 26, 30), (-8, 26, 30)); W((7.5, 26, 0), (20, 26, 0), (20, 26, 30), (7.5, 26, 30)); W((-3, 26, 20.5), (7.5, 26, 20.5), (7.5, 26, 30), (-3, 26, 30))
    white = mat('Skirting', (.55, .50, .68), .4, coat=.3)[0]
    for a, q, z in (((-7.85, 10, .75), (.15, 60, 1.5), 0), ((7.5, 25.8, 10.3), (.7, .5, 20.6), 0), ((2.25, 25.8, 20.6), (11.2, .5, .7), 0)): bpy.ops.mesh.primitive_cube_add(size=1, location=a); C.object.scale = q; give(C.object, white, False)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(4.6, 23.0, 10.2)); C.object.scale = (7.6, .45, 20.2); C.object.rotation_euler = (0, 0, -.92); C.object.location = (5.2, 22.8, 10.2); give(C.object, white, False)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-3.2, 25.8, 10.3)); C.object.scale = (.7, .5, 20.6); give(C.object, mat('Frame', (.045, .030, .080), .8, spec=.1)[0], False)
    W((-60, 120, -5), (60, 120, -5), (60, 120, 80), (-60, 120, 80), dawn())
    football((-1.0, .5, 1), (.3, .7, .4), wet=False); world((.030, .020, .070)); light((1, 44, 13), (-1, 0, 0), 20000, 5, (1, .74, .50)); light((-3, -16, 16), (0, 2, 1), 1500, 9, (.70, .62, 1)); camera((1.2, -16, 4.2), (0, 6, 5.4), 42, 3.2, (-1, 0, 1))


gold = lambda pts, r=.075: tube([(*p, .10) for p in pts], r, mat('Gold', (1, .66, .22), .3, .6, emit=.55)[0], name='Path')
def dashes(pts, every=5):
    for i in range(0, len(pts) - 2, every): gold(pts[i:i + 3])


@shot
def table_shoulder():
    # A pass on its way to a player with somebody behind them.
    table(); player(1, 0, 'us', 1.5, face=-.5, look=1.9); player(4.4, 6.0, 'them', 1.5, face=-.5, pose='run', who=3); player(-5.4, -6.2, 'us', 1.5, face=2.5, pose='run', who=1); football((-2.1, -3.0, .66), (.4, .2, 0), r=.66, wet=False); gold(smooth([(-4.5, -5.35), (-2.75, -3.65)], 8)); table_light(); camera((-5, -23, 13), (0, 1.5, 3.2), 52, 3.6, (0, -1, .5), 0.08)


@shot
def table_chase():
    # Straight after the ball is lost.
    table(); player(1.6, 2.2, 'them', 1.5, face=2.4, pose='run', who=3); football((3.6, 4.2, .66), (.9, .2, 0), r=.66, wet=False); player(-2.0, -1.2, 'us', 1.5, face=2.3, pose='run', who=1); gold(smooth([(-6.6, -6.2), (-5.2, -3.6), (-3.2, -2.1)], 40)); table_light(); camera((-5, -23, 13), (0, 1.5, 3.2), 52, 3.6, (0, -.5, .5), 0.09)


@shot
def table_hands():
    table(); player(-1.52, -.6, 'us', 1.5, face=1.1, pose='reach', who=2, look=-.35, front=.34); player(1.50, -.6, 'them', 1.5, face=-1.1, pose='-reach', look=.35, front=.34); table_light(); camera((-2.4, -18, 9.4), (0, .8, 2.7), 50, 3.0, (0, -1.6, .5), 0.07)


@shot
def table_mates():
    table(); player(-1.5, -.8, 'us', 1.5, face=.5, who=1); player(1.35, .35, 'us', 1.5, face=-.35); football((3.6, -1.2, .66), (.9, .4, .2), r=.66, wet=False); player(-5, 8, 'them', 1.5, face=.4, who=3); table_light(); camera((-2, -20, 10.4), (.6, .8, 3.0), 50, 3.0, (0, -1.6, .5), 0.07)


@shot
def table_call():
    # Somebody free, and the pass they are asking for.
    table(); player(-4.6, -4.4, 'us', 1.5, face=2.5, who=1); football((-3.0, -2.4, .66), (.2, .4, .2), r=.66, wet=False); player(4.3, 4.3, 'us', 1.5, face=-.6, pose='call'); player(-1.8, 4.8, 'them', 1.5, face=.2, who=3); dashes(smooth([(-2.2, -1.7), (1.2, .4), (3.2, 3.0)], 42)); table_light(); camera((-5, -23, 13), (0, 1.5, 3.2), 52, 4, (0, -1, .5), 0.115)


@shot
def table_coach():
    table(); player(-1.9, -.8, 'us', 1.15, face=.9, look=.2, who=1); player(1.15, -.2, 'coach', 1.9, face=-.6, pose='stand', who=3); table_light(); camera((-2.4, -19, 9.6), (.3, .8, 2.9), 50, 3.0, (0, -1.8, .5), 0.13)


def toy_goal(y=7, w=8, h=5, d=3):
    # The small goal that stands on the tactics table.
    m = mat('Post', (.85, .84, .9), .25, coat=.8)[0]; tube([(-w, y, 0), (-w, y, h), (w, y, h), (w, y, 0)], .17, m); n = mat('Net', (.42, .40, .52), .6)[0]
    for i in np.linspace(-w, w, 29): tube([(i, y, h), (i, y + d * .5, h * .94), (i, y + d, 0)], .018, n)
    for j in np.linspace(0, 1, 11): tube([(-w, y + d - d * .5 * j, h * .94 * j), (w, y + d - d * .5 * j, h * .94 * j)], .018, n)


@shot
def penalty():
    # One against one, before the run-up.
    table(spot=(.5, -2.2)); toy_goal(); player(.9, 5.4, 'them', 1.5, pose='save', who=3); football((.5, -2.2, .66), (.4, .2, .3), r=.66, wet=False); player(-2.2, -4.6, 'us', 1.5, face=2.6, who=1); table_light(); camera((-5, -23, 12), (0, 1.5, 3.2), 43, 4, (0, -2, .5), .205)


@shot
def penalty_side():
    # The corner is chosen, and the ball hasn't moved yet.
    table(spot=(.6, -3.6)); toy_goal(); player(1.2, 5.4, 'them', 1.5, pose='save', who=3); football((.6, -3.6, .66), (.9, .4, .2), r=.66, wet=False); dashes(smooth([(-.1, -2.6), (-3.4, 2.2), (-6.4, 7.6)], 42)); table_light(); camera((2.4, -23, 12), (-1, 1.5, 3.2), 43, 4, (0, -1, .5), .205)


@shot
def penalty_spot():
    grass(y=(-8, 90), line=lambda x, y: np.hypot(x, (y - 1) * .8) < 2.5); football((0, 1, 1.05), (.9, .5, .3)); goal(62, 24, 17); world((.012, .007, .036)); light((-20, 52, 40), (0, 56, 0), 16000, 8)
    light((-13, 18, 15), (0, 1, 1), 7000, 3); light((12, 10, 9), (0, 1, 1), 2400, 4, (.55, .42, 1)); light((-5, -12, 10), (0, 1, 1), 1100, 7, (.85, .8, 1)); camera((1.6, -13, 6.4), (0, 4, 4.0), 48, 2.0, (0, .6, 1.3))


# The same players for basketball: sleeveless jerseys, on a wooden court.
def court():
    parquet(.55); o = bpy.data.objects['Court']
    for p in (arc(0, 0, 9), arc(0, 0, .35, n=30)): stripe(p, .16)
    for a, b in (((-60, 0), (60, 0)), ((-20, 34), (20, 34))): stripe([a, b], .16)
def court_light(): world((.0016, .0010, .0050)); light((-20, 12, 13), (0, 1, 0), 6800, 4, (1, .93, .84)); light((18, -8, 20), (0, 2, 0), 2000, 14, (.55, .44, 1)); light((-9, -20, 9), (0, 0, 2.5), 1700, 5, (1, .90, .80))
hooper = lambda *a, **k: player(*a, sport='basketball', **k)


@shot
def court_call():
    court(); hooper(-4.6, -4.4, 'us', 1.5, face=2.5, who=1); basketball((-3.0, -2.4, .66), (.2, .4, .2), r=.66); hooper(4.3, 4.3, 'us', 1.5, face=-.6, pose='call'); hooper(-1.8, 4.8, 'them', 1.5, face=.2, who=3); dashes(smooth([(-2.2, -1.7), (1.2, .4), (3.2, 3.0)], 42)); court_light(); camera((-5, -23, 13), (0, 1.5, 3.2), 52, 4, (0, -1, .5), .115)


@shot
def court_mates():
    court(); hooper(-1.5, -.8, 'us', 1.5, face=.4, who=2); hooper(1.45, .35, 'us', 1.5, face=-.3, who=3, pose='call'); basketball((3.6, -1.2, .66), (.9, .4, .2), r=.66); hooper(-5, 8, 'them', 1.5, face=.4); court_light(); camera((-2, -20, 10.4), (.6, .8, 3.0), 50, 3.0, (0, -1.6, .5), .09)


@shot
def court_shot():
    # Both hands on the ball, about to shoot.
    court(); hooper(.7, -.6, 'us', 1.9, face=-.55, pose='shoot', who=1); q = Vector((.7 - .52 * .55 * 1.27, -.6 - .85 * .55 * 1.27, 1.17 + 3.72 * 1.27)); basketball(tuple(q), (.6, .3, .9), r=.50); hooper(-5, 6, 'them', 1.5, face=.4, who=3); court_light(); camera((-2.4, -19, 9.6), (.3, .8, 2.9), 50, 3.0, (0, -1.8, .5), .15)


# Moves: a player and the ball go past another one. at(t) puts everything in place t seconds in.
def dribble():
    table(); d = player(0, 1.5, 'them', 1.5, who=3); u = player(-7, -8, 'us', 1.5, face=math.pi, pose='run', who=1); b = football((0, 0, .66), r=.66, wet=False); table_light(); camera((-4, -25, 16), (0, 1.5, 3.6), 50, 5, (0, -1, .5), .03); b.rotation_mode = 'QUATERNION'
    ys = lambda t: np.interp(t, [0, .2, 2.4, 2.75, 3.6, 4.4], [-7.2, -7.1, -3.6, -3.2, 5.6, 9.5]); last = {}
    def at(t):
        y = float(ys(t)); side = lambda y: -.6 - 3.0 * float(step(-3.0, .6, y)) + 1.6 * float(step(4, 10, y)); x = side(y); u.location = (x, y, 0); touch = .55 * abs(math.sin(t * 3.2)) if t < 2.4 else .9 + 1.1 * float(step(2.5, 3, t)) * (1 - float(step(3.2, 4.2, t))); p = Vector((side(y + 2.3 + touch) , y + 2.3 + touch, .66))
        w = float(step(1.0, 2.3, t)); d.location = (.55 - .5 * w + .5 * float(step(2.9, 3.6, t)) * -1, 1.9 + .25 * math.sin(t * 5) * (1 - w), 0)
        if 'p' in last:
            m = p - last['p']
            if m.length > 1e-5: from mathutils import Quaternion; b.rotation_quaternion = Quaternion(Vector((0, 0, 1)).cross(m), m.length / .66) @ b.rotation_quaternion
        last['p'] = p; b.location = p
    return at, 4.4
MOVES = {'dribble': dribble}


def main():
    a = sys.argv[1:]
    if a == ['--list']: return print('\n'.join([*SHOTS, *MOVES]))
    opt = lambda k, d: int(a[a.index(k) + 1]) if k in a else d
    names = [x for x in a[0].split(',')]; out = a[1]; w = opt('--w', 1080)
    for n in names:
        bpy.ops.wm.read_factory_settings(use_empty=True); global R; R = np.random.default_rng(7); s = C.scene; s.render.engine = 'CYCLES'; s.cycles.samples = opt('--spp', 96); s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.max_bounces = 6; s.cycles.sample_clamp_indirect = 6
        s.render.resolution_x, s.render.resolution_y = w, w * 16 // 9; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 93
        if n in MOVES:
            at, long = MOVES[n](); fps = opt('--fps', 15); s.render.use_persistent_data = True; one = '--at' in a
            for i in ([opt('--at', 0)] if one else range(int(long * fps))):
                for k in range(0 if one else i, i + 1): at(k / fps)
                p = os.path.abspath(os.path.join(out, n, f'{i:04d}.jpg'))
                if one or not os.path.exists(p): s.render.filepath = p; bpy.ops.render.render(write_still=True)
            continue
        SHOTS[n](); s.render.filepath = os.path.abspath(os.path.join(out, n + '.jpg')); bpy.ops.render.render(write_still=True); print('made', s.render.filepath)


if __name__ == '__main__': main()
