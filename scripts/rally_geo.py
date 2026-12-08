"""
Shared by scripts/rally-map.py (the scenery) and scripts/rally-kit.py (boats, people, ramps):
low-poly painted geometry in bmesh. Each piece carries its colour in the 'Col' vertex colour layer,
the way the game draws everything with one material.
"""

import math

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


def lin(c):
    v = [int(c[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(u / 12.92 if u <= 0.04045 else ((u + 0.055) / 1.055) ** 2.4 for u in v) + (1.0,)


class Geo:
    """A mesh made of painted boxes, cylinders and balls. x is towards the lane, z is up."""

    def __init__(self):
        self.bm = bmesh.new()
        self.cl = self.bm.loops.layers.float_color.new('Col')

    def _paint(self, verts, c):
        col = lin(c)
        for f in {f for v in verts for f in v.link_faces}:
            for lp in f.loops:
                lp[self.cl] = col

    @staticmethod
    def _m(x, y, z, r, s):
        return Matrix.Translation((x, y, z)) @ Euler(r).to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1))

    def box(self, sx, sy, sz, x=0.0, y=0.0, z=0.0, c='#ffffff', r=(0, 0, 0)):
        """An sx × sy × sz box centred on (x, y, z)."""
        v = bmesh.ops.create_cube(self.bm, size=1, matrix=self._m(x, y, z, r, (sx, sy, sz)))['verts']
        self._paint(v, c)

    def cyl(self, r1, r2, h, x=0.0, y=0.0, z=0.0, c='#ffffff', n=6, r=(0, 0, 0)):
        """A cylinder or cone h tall centred on (x, y, z), r1 at the bottom and r2 at the top."""
        v = bmesh.ops.create_cone(
            self.bm, cap_ends=True, segments=n, radius1=r1, radius2=r2, depth=h, matrix=self._m(x, y, z, r, (1, 1, 1))
        )['verts']
        self._paint(v, c)

    def ball(self, rad, x=0.0, y=0.0, z=0.0, c='#ffffff', s=(1, 1, 1), sub=1):
        v = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=rad, matrix=self._m(x, y, z, (0, 0, 0), s))[
            'verts'
        ]
        self._paint(v, c)

    def prism(self, sx, sy, sz, x=0.0, y=0.0, z=0.0, c='#ffffff', rz=0.0):
        """A gable roof: sx wide at the eaves (bottom at z), sz tall, ridge running sy along y."""
        m = self._m(x, y, z, (0, 0, rz), (1, 1, 1))
        p = [(-sx / 2, -sy / 2, 0), (sx / 2, -sy / 2, 0), (0, -sy / 2, sz)]
        p += [(a, sy / 2, b) for a, _, b in p]
        v = [self.bm.verts.new(m @ Vector(q)) for q in p]
        for f in ((0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)):
            self.bm.faces.new([v[i] for i in f])
        self._paint(v, c)

    def beam(self, a, b, w, c, hgt=None):
        """A thin bar from point a to point b (Blender coordinates)."""
        a, b = Vector(a), Vector(b)
        d = b - a
        q = d.to_track_quat('Z', 'Y')
        m = Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4() @ Matrix.Diagonal((w, hgt or w, d.length, 1))
        v = bmesh.ops.create_cube(self.bm, size=1, matrix=m)['verts']
        self._paint(v, c)

    def loft(self, stations, c, cap=True):
        """
        A hull: closed profiles [(y, [(x, z), …]), …] joined in order along y. Every profile has the
        same number of points, going round the same way; the two end profiles are capped.
        """
        rings = [[self.bm.verts.new((x, y, z)) for x, z in prof] for y, prof in stations]
        n = len(rings[0])
        for a, b in zip(rings, rings[1:]):
            for i in range(n):
                j = (i + 1) % n
                self.bm.faces.new((a[i], a[j], b[j], b[i]))
        if cap:
            self.bm.faces.new(list(reversed(rings[0])))
            self.bm.faces.new(rings[-1])
        self._paint([v for r in rings for v in r], c)

    def tube(self, path, rad, c, n=8, cap=True):
        """A round tube of radius rad along the points of path (open ends capped)."""
        path = [Vector(p) for p in path]
        rings = []
        for i, p in enumerate(path):
            t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
            u = t.cross(up).normalized()
            w = u.cross(t)
            rings.append([self.bm.verts.new(p + (u * math.cos(k * 2 * math.pi / n) + w * math.sin(k * 2 * math.pi / n)) * rad) for k in range(n)])
        for a, b in zip(rings, rings[1:]):
            for k in range(n):
                j = (k + 1) % n
                self.bm.faces.new((a[k], a[j], b[j], b[k]))
        if cap:
            self.bm.faces.new(list(reversed(rings[0])))
            self.bm.faces.new(rings[-1])
        self._paint([v for r in rings for v in r], c)

    def torus(self, R, rad, colors, x=0.0, y=0.0, z=0.0, r=(0, 0, 0), seg=16, n=6):
        """A ring of radius R in the xy plane, tube radius rad, painted in equal arcs of `colors`."""
        m = self._m(x, y, z, r, (1, 1, 1))
        rings = []
        for i in range(seg):
            a = i * 2 * math.pi / seg
            ctr = Vector((math.cos(a), math.sin(a), 0))
            rings.append([self.bm.verts.new(m @ (ctr * (R + rad * math.cos(k * 2 * math.pi / n)) + Vector((0, 0, rad * math.sin(k * 2 * math.pi / n))))) for k in range(n)])
        per = seg // len(colors)
        for i in range(seg):
            a, b = rings[i], rings[(i + 1) % seg]
            fs = [self.bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])) for k in range(n)]
            col = lin(colors[(i // per) % len(colors)])
            for f in fs:
                for lp in f.loops:
                    lp[self.cl] = col


def kit_material():
    m = bpy.data.materials.get('rally_kit') or bpy.data.materials.new('rally_kit')
    try:
        m.use_nodes = True
    except AttributeError:
        pass
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    attr = next((n for n in nt.nodes if n.type == 'VERTEX_COLOR'), None) or nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Col'
    nt.links.new(attr.outputs[0], bsdf.inputs[0])
    for s in bsdf.inputs:
        if s.identifier == 'Roughness':
            s.default_value = 1.0
    return m
