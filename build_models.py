# blender -b --factory-startup -P build_models.py  → models/board.glb
# 環島大富翁的所有模型：6 個棋子、房屋飯店、車站等地標、中央風景、骰子。正面朝 -Y（匯出後是 +Z）
import bpy, os, math, random
bpy.ops.wm.read_factory_settings(use_empty=True)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "board.glb")
PI = math.pi
random.seed(7)
MATS = {}


def lin(c):
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c)


def mat(hexcol, rough=0.6, emit=0, name=None):
    key = name or f"{hexcol}-{rough}-{emit}"
    if key not in MATS:
        m = MATS[key] = bpy.data.materials.new(key)
        if not m.node_tree:
            m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        col = (*lin(tuple(int(hexcol[i:i + 2], 16) / 255 for i in (0, 2, 4))), 1)
        b.inputs["Base Color"].default_value = col
        b.inputs["Roughness"].default_value = rough
        if emit:
            b.inputs["Emission Color"].default_value = col
            b.inputs["Emission Strength"].default_value = emit
    return MATS[key]


OWNER = lambda: mat("d94a3a", 0.5, 0, "Owner")  # 網頁會換成地主的顏色
parts = []


def add(o, m, smooth=False, bevel=0, seg=2):
    o.data.materials.clear()
    o.data.materials.append(m if not isinstance(m, str) else mat(m))
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, seg, "ANGLE"
        bpy.ops.object.modifier_apply(modifier="b")
    if smooth:
        bpy.ops.object.shade_smooth()
    parts.append(o)
    return o


def box(m, loc, size, bevel=0.03, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    bpy.context.object.scale = size
    return add(bpy.context.object, m, False, bevel)


def ball(m, loc, size, seg=20, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(6, seg // 2), radius=1, location=loc, rotation=rot)
    bpy.context.object.scale = size if isinstance(size, tuple) else (size,) * 3
    return add(bpy.context.object, m, True)


def cyl(m, loc, r1, h, r2=None, v=20, rot=(0, 0, 0), bevel=0, smooth=None):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r1 if r2 is None else r2, depth=h, location=loc, rotation=rot)
    o = add(bpy.context.object, m, False, bevel)
    if smooth or (smooth is None and v >= 16):
        bpy.ops.object.shade_smooth_by_angle(angle=0.7)
    return o


def torus(m, loc, R, r, rot=(0, 0, 0), v=24):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=v, minor_segments=8, location=loc, rotation=rot)
    return add(bpy.context.object, m, True)


def prism(m, loc, w, d, h, bevel=0.02):  # 斜屋頂，屋脊沿 Y
    v = [(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (0, -d / 2, h), (-w / 2, d / 2, 0), (w / 2, d / 2, 0), (0, d / 2, h)]
    me = bpy.data.meshes.new("p")
    me.from_pydata(v, [], [(0, 1, 2), (4, 3, 5), (1, 4, 5, 2), (3, 0, 2, 5), (0, 3, 4, 1)])
    o = bpy.data.objects.new("p", me)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    o.location = loc
    return add(o, m, False, bevel)


def done(name):  # 合成一個物件，原點在腳底中心；先放在各自的位置沒關係，網頁會重新擺
    global parts
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    parts = []
    return o


def base():  # 棋子底座用玩家顏色
    cyl(OWNER(), (0, 0, .05), .34, .1, .31, 28, bevel=.02)


# ── 棋子（高約 1） ──
base()  # 黑熊
F, W = mat("2b2b33", .8), mat("ffffff", .7)
ball(F, (0, 0, .36), (.26, .22, .28)); ball(F, (0, -.02, .74), (.25, .22, .22))
for s in (-1, 1):
    ball(F, (s * .18, 0, .93), .085); ball("c99a6b", (s * .18, -.05, .93), .05); ball(F, (s * .25, -.08, .42), (.08, .09, .17), rot=(0, s * .4, 0)); ball(F, (s * .13, -.14, .14), (.1, .14, .08))
    ball(W, (s * .09, -.205, .78), .042); ball("101014", (s * .09, -.238, .78), .024)
    box(W, (s * .075, -.222, .47), (.18, .035, .05), .015, (0, s * -.6, 0))
ball("d8b48a", (0, -.19, .68), (.1, .09, .075)); ball("101014", (0, -.275, .705), (.036, .025, .026))
done("t0")

base()  # 珍奶
cyl("dfa873", (0, 0, .42), .2, .58, .27, 28); cyl("ffffff", (0, 0, .735), .295, .07, .295, 28, bevel=.02); ball("f4fbff", (0, 0, .76), (.26, .26, .11))
cyl("e8382f", (.06, 0, .98), .035, .42, rot=(0, .22, 0))
for i in range(22):
    a = i * 2.4; z = .17 + (i % 3) * .065; ball("3b1f14", (math.cos(a) * (.195 + z * .04), math.sin(a) * (.195 + z * .04), z), .04, 10)
for s in (-1, 1):
    ball("2a1710", (s * .085, -.238, .5), (.026, .016, .034))
ball("f08a8a", (-.15, -.205, .44), (.035, .02, .02)); ball("f08a8a", (.15, -.205, .44), (.035, .02, .02)); ball("2a1710", (0, -.238, .44), (.03, .016, .014))
done("t1")

base()  # 臺灣藍鵲
ball("1f62d6", (0, .02, .42), (.21, .26, .24), rot=(.35, 0, 0)); ball("eaf3ff", (0, -.12, .36), (.15, .15, .17)); ball("14182a", (0, -.1, .72), (.17, .18, .17))
cyl("e8382f", (0, -.31, .7), .055, .18, 0, 14, rot=(PI / 2, 0, 0)); box("1f62d6", (0, .42, .34), (.14, .46, .04), .015, (.5, 0, 0)); box("ffffff", (0, .6, .24), (.15, .09, .045), .015, (.5, 0, 0))
for s in (-1, 1):
    ball("1749a8", (s * .2, .05, .42), (.05, .2, .14), rot=(.5, 0, 0)); ball("ffcb3d", (s * .085, -.235, .76), .04); ball("101014", (s * .092, -.268, .762), .022); cyl("e8382f", (s * .07, -.02, .15), .02, .12, v=8)
done("t2")

base()  # 鳳梨
ball("f6b21d", (0, 0, .42), (.25, .25, .33), 24)
for r in range(5):
    for k in range(9):
        a = (k + r % 2 / 2) / 9 * 2 * PI; z = .2 + r * .11; q = .25 * math.sqrt(max(0, 1 - ((z - .42) / .33) ** 2)); ball("d98a0c", (math.cos(a) * q, math.sin(a) * q, z), (.036,) * 3, 8)
for k in range(13):
    a = k * 2.4; t = k / 13; cyl("2aa05a" if k % 2 else "1f8048", (math.cos(a) * .09 * (1 - t), math.sin(a) * .09 * (1 - t), .82 + t * .08), .055, .32, 0, 6, rot=(math.sin(a) * -.75 * (1 - t), math.cos(a) * .75 * (1 - t), 0), smooth=False)
for s in (-1, 1):
    ball("ffffff", (s * .085, -.238, .5), .046); ball("101014", (s * .085, -.275, .5), .025)
ball("8a3d10", (0, -.262, .41), (.045, .018, .02))
done("t3")

base()  # 機車（朝前）
T, G = mat("22252b", .8), mat("16a394", .35)
for y in (-.27, .27):
    torus(T, (0, y, .24), .1, .045, (0, PI / 2, 0)); cyl("d5dadd", (0, y, .24), .06, .07, rot=(0, PI / 2, 0))
box(G, (0, .2, .42), (.22, .4, .2), .06); box("4a2f22", (0, .17, .55), (.2, .36, .07), .03); box(G, (0, -.02, .27), (.2, .34, .06), .02); box(G, (0, -.22, .48), (.22, .09, .42), .04, (-.18, 0, 0))
cyl(T, (0, -.18, .76), .02, .42, rot=(0, PI / 2, 0)); box(G, (0, -.2, .74), (.15, .12, .12), .04); ball("fff2b0", (0, -.275, .74), (.05, .03, .05)); box("e8382f", (0, .41, .44), (.14, .03, .05), .01); box("f5f5f5", (0, .39, .34), (.13, .03, .08), .01)
ball("ffcb3d", (0, .13, .7), (.13, .14, .13)); box("22252b", (0, .02, .69), (.2, .05, .07), .02)
for s in (-1, 1):
    cyl("d5dadd", (s * .17, -.19, .84), .012, .16, v=8); ball("cfe9f5", (s * .18, -.2, .93), (.045, .012, .035))
done("t4")

base()  # 天燈
cyl(mat("e8452f", .7, .35), (0, 0, .5), .2, .5, .3, 6, smooth=False, bevel=.02); cyl(mat("f0644a", .7, .35), (0, 0, .82), .3, .15, .12, 6, smooth=False, bevel=.02); cyl("ffcb3d", (0, 0, .24), .215, .05, v=6, smooth=False); ball(mat("ffd24a", .5, 2), (0, 0, .2), (.07, .07, .09), 10)
for s in (-1, 1):
    ball("ffffff", (s * .085, -.235, .58), .046); ball("101014", (s * .085, -.275, .58), .025)
torus("ffffff", (0, -.222, .47), .04, .012, (PI / 2, 0, 0), 14)
done("t5")


# 神明（Owner 是袍色）與路障
cyl("f4f7fb", (0, 0, .05), .3, .1, .24, 12, bevel=.03); cyl(OWNER(), (0, 0, .34), .26, .52, .12, 20); ball("f1c9a0", (0, -.01, .72), .16); box("2b2b33", (0, .01, .86), (.3, .2, .08), .02); box("2b2b33", (0, .01, .94), (.16, .14, .1), .02)
cyl("f7f7f7", (0, -.12, .55), .012, .28, .075, 10); box("ffcb3d", (0, -.2, .36), (.18, .05, .07), .02)
for s in (-1, 1):
    box("2b2b33", (s * .24, .01, .87), (.2, .05, .03), .01); ball(OWNER(), (s * .19, -.08, .46), (.08, .12, .08)); ball("101014", (s * .055, -.155, .74), .02, 10)
done("god")
for s in (-1, 1):
    box("5d6670", (s * .3, 0, .16), (.05, .3, .05), .01); box("5d6670", (s * .3, 0, .3), (.05, .05, .5), .01)
for k in range(6):
    box("e8382f" if k % 2 == 0 else "ffffff", (-.36 + k * .145, -.03, .42), (.145, .04, .16), .004)
ball(mat("ffb02e", .4, 1.5), (0, 0, .58), .06, 12); cyl("5d6670", (0, 0, .52), .05, .06); done("block")


# ── 房屋（Owner 是屋頂顏色） ──
def house(x, y, s, h):
    box("fff6e6", (x, y, h / 2), (.3 * s, .3 * s, h), .015); prism(OWNER(), (x, y, h), .38 * s, .38 * s, .18 * s)
    box("7a4a2c", (x, y - .15 * s, .07 * s), (.08 * s, .02, .14 * s), .004)
    for k in range(max(1, int(h / .2))):
        for d in (-1, 1):
            if k or s < .9: box("69b9d8", (x + d * .08 * s, y - .15 * s, .18 * s + k * .16), (.06 * s, .016, .07 * s), .003)


house(0, 0, 1, .28); done("house")
H = mat("fff6e6", .6)  # 飯店
box(H, (0, 0, .4), (.62, .34, .8), .02); box(OWNER(), (0, 0, .82), (.68, .4, .06), .015); box(OWNER(), (0, -.2, .17), (.3, .14, .04), .01); box("5b3a24", (0, -.175, .08), (.14, .02, .15), .005)
for r in range(4):
    for c in range(5):
        box(mat("ffd873", .4, .5) if (r * 3 + c) % 4 == 0 else mat("5aaccf", .25), (-.23 + c * .115, -.172, .27 + r * .14), (.07, .015, .08), .004)
for k in range(3):
    cyl("ffcb3d", (-.14 + k * .14, 0, .91), .035, .12, 0, 5, smooth=False)
done("hotel")
cyl("f2f2f2", (0, 0, .25), .016, .5, v=8); box(OWNER(), (.11, 0, .42), (.2, .015, .13), .005); cyl(OWNER(), (0, 0, .02), .07, .04); done("flag")

# ── 特殊格地標 ──
box("f3f6f7", (0, 0, .2), (.7, .34, .36), .02); box("2a7fb8", (0, 0, .42), (.8, .44, .06), .02); cyl("ffffff", (0, -.18, .56), .1, .05, rot=(PI / 2, 0, 0)); cyl("2a7fb8", (0, -.15, .56), .125, .05, rot=(PI / 2, 0, 0)); box("2b2b33", (0, -.212, .59), (.012, .01, .06), .002); box("2b2b33", (.02, -.212, .56), (.05, .01, .012), .002)
for c in (-.24, 0, .24):
    box("3c5560", (c, -.172, .15), (.13, .02, .24), .01)
done("station")
W2 = mat("ffffff", .35)  # 飛機
ball(W2, (0, 0, .34), (.1, .46, .1), 24); box(W2, (0, .02, .32), (.86, .16, .025), .01); box("e8382f", (0, .36, .36), (.32, .1, .02), .008); box("e8382f", (0, .38, .46), (.025, .13, .2), .01, (.35, 0, 0)); ball("2b4a5a", (0, -.33, .385), (.06, .07, .04), 14)
for s in (-1, 1):
    cyl("9fb4bd", (s * .22, -.05, .27), .035, .14, rot=(PI / 2, 0, 0))
cyl("aab8bd", (0, 0, .14), .02, .28, v=8); done("plane")
box("ffffff", (0, 0, .2), (.26, .5, .12), .02); box("1d4f91", (0, .02, .09), (.3, .72, .14), .05); ball("1d4f91", (0, -.34, .1), (.14, .18, .075), 14); box("ffffff", (0, .04, .3), (.22, .36, .09), .02)  # 郵輪
for y in (-.04, .12):
    cyl("e8382f", (0, y, .41), .045, .16, .04, 14)
for k in range(5):
    for s in (-1, 1):
        box("5aaccf", (s * .131, -.18 + k * .09, .2), (.01, .05, .04), .002)
done("ship")
box("b9bcc4", (0, 0, .3), (.62, .42, .6), .02); box("8d919c", (0, 0, .62), (.7, .5, .07), .015)
for c in (-.17, .17):
    box("23252c", (c, -.212, .36), (.18, .02, .2), .005)
    for k in (-.05, 0, .05):
        cyl("e4e7ec", (c + k, -.226, .36), .009, .2, v=6)
for c in (-.3, -.1, .1, .3):
    box("8d919c", (c, -.2, .68), (.08, .08, .08), .01)
box("5b3a24", (0, -.215, .12), (.12, .02, .22), .005); done("jail")
box("7a4a2c", (0, 0, .13), (.7, .34, .26), .015)  # 夜市攤
for k in range(7):
    box("e8382f" if k % 2 == 0 else "ffffff", (-.33 + k * .11, -.05, .56), (.11, .5, .025), .004, (-.3, 0, 0))
for s in (-1, 1):
    cyl("5b3a24", (s * .33, -.13, .38), .015, .34, v=8); cyl("5b3a24", (s * .33, .14, .42), .015, .5, v=8); ball(mat("ff5a3a", .5, 1.2), (s * .24, -.27, .4), (.05, .05, .06), 12)
for k in range(6):
    ball(["f2a13a", "d9542b", "8fbf3f"][k % 3], (-.25 + k * .1, -.07 + .03 * (k % 2), .29), .045, 10)
done("market")
cyl("dfe5ea", (0, 0, .06), .2, .12, bevel=.02); ball(mat("ff3a2e", .3, .9), (0, 0, .2), (.14, .14, .18)); box("2b2b33", (0, 0, .02), (.5, .5, .04), .01)
for s in (-1, 1):
    box("2a62c9" if s > 0 else "ffffff", (s * .2, 0, .07), (.07, .3, .07), .01)
done("siren")
for s in (-1, 1):  # 起點牌樓
    cyl("d3372b", (s * .42, 0, .34), .05, .68); cyl("8c98a0", (s * .42, 0, .03), .08, .06)
box("d3372b", (0, 0, .6), (.9, .08, .07), .015); box("1f7a55", (0, 0, .74), (1.14, .26, .06), .02); prism("1f7a55", (0, 0, .76), .3, .26, .1); box("ffcb3d", (0, -.05, .66), (.34, .04, .09), .01); done("gate")
box("fff1c9", (0, 0, .28), (.34, .05, .5), .01)  # 稅單
for k in range(4):
    box("6b5f45", (0 if k else -.04, -.03, .44 - k * .09), (.22 if k else .14, .01, .022), .002)
cyl("e0a526", (.2, -.1, .05), .1, .05, bevel=.01); cyl("f2c14a", (.22, -.09, .1), .1, .05, bevel=.01); done("tax")
for name, col in (("qluck", "e8382f"), ("qfate", "7b3fd0")):  # 機會問號、命運信封
    if name == "qluck":
        for k in range(15):
            a = PI - k / 14 * 1.45 * PI; ball(col, (math.cos(a) * .13, 0, .47 + math.sin(a) * .13), .05, 10)
        cyl(col, (0, 0, .26), .05, .16); ball(col, (0, 0, .1), .062)
    else:
        box(col, (0, 0, .28), (.52, .07, .36), .02); box("5d2aa8", (-.12, -.04, .36), (.3, .012, .03), .004, (0, .62, 0)); box("5d2aa8", (.12, -.04, .36), (.3, .012, .03), .004, (0, -.62, 0)); cyl("ffcb3d", (0, -.04, .28), .06, .03, rot=(PI / 2, 0, 0))
    done(name)


# ── 中央風景 ──
def rock(name, R, h, snow):  # 低多邊形山
    bpy.ops.mesh.primitive_cone_add(vertices=11, radius1=R, radius2=.06, depth=h, location=(0, 0, h / 2))
    o = bpy.context.object
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.subdivide(number_cuts=3); bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.transform_apply(location=True)
    for v in o.data.vertices:
        k = v.co.z / h
        f = max(0, 1 - k) ** .25 * .2 * R if v.co.z > .02 else .04
        v.co.x += random.uniform(-f, f); v.co.y += random.uniform(-f, f)
        if v.co.z > .02: v.co.z += random.uniform(-.05, .05) * h
    for m in ("3f9a62", "2f7f55", "8d9a86" if not snow else "ffffff"):
        o.data.materials.append(mat(m, .95))
    for p in o.data.polygons:
        z = p.center.z / h
        p.material_index = 2 if z > .74 else (0 if (p.index * 7) % 3 else 1)
    parts.append(o); return done(name)


rock("mount1", 1.1, 1.7, True); rock("mount2", .9, 1.1, False)
for k in range(8):  # 101 大樓
    cyl(mat("3fa9a0", .3), (0, 0, .62 + k * .2), .17, .19, .215, 4, rot=(0, 0, PI / 4), smooth=False); box("d7c06a", (0, 0, .715 + k * .2), (.32, .32, .02), .004)
cyl(mat("348f88", .3), (0, 0, .27), .27, .54, .19, 4, rot=(0, 0, PI / 4), smooth=False); box("d7c06a", (0, 0, 2.2), (.2, .2, .1), .01); cyl("e8f2f2", (0, 0, 2.45), .03, .45, .005, 8); done("tower")
cyl("7a5133", (0, 0, .1), .035, .2, v=7)
for k, (r, z) in enumerate(((.2, .28), (.16, .42), (.1, .55))):
    cyl("2f8f5b" if k % 2 else "267a4d", (0, 0, z), r, .22, .02, 8, smooth=False)
done("tree")
for k in range(5):  # 椰子樹
    cyl("a5744a", (.012 * k * k, 0, .06 + k * .11), .035 - k * .003, .13, .03 - k * .003, 7, rot=(0, .06 * k, 0))
for k in range(7):
    a = k / 7 * 2 * PI; ball("2fa35c", (.19 + math.cos(a) * .15, math.sin(a) * .15, .58), (.16, .045, .018), 8, rot=(0, .45, a))
done("palm")
# ── 日本地圖 ──
N, K = 44, 14  # 富士山：凹弧山坡、鋸齒雪線、山頂火口
vs, fs = [], []
for k in range(K + 1):
    t = k / K; R = .2 + 1.3 * (1 - t) ** 1.9; z = 1.65 * t
    for j in range(N):
        a = j / N * 2 * PI; w = 1 + .035 * math.sin(a * 9 + k) * (1 - t); vs.append((math.cos(a) * R * w, math.sin(a) * R * w, z))
vs.append((0, 0, 1.5))
for k in range(K):
    for j in range(N):
        q = (j + 1) % N; fs.append((k * N + j, k * N + q, (k + 1) * N + q, (k + 1) * N + j))
fs += [(K * N + j, K * N + (j + 1) % N, len(vs) - 1) for j in range(N)]
me = bpy.data.meshes.new("fuji"); me.from_pydata(vs, [], fs); o = bpy.data.objects.new("fuji0", me); bpy.context.collection.objects.link(o)
for m in ("5673b0", "ffffff"):
    me.materials.append(mat(m, .9))
for f in me.polygons:
    a = math.atan2(f.center.y, f.center.x); f.material_index = 1 if f.center.z > .95 + .16 * math.sin(a * 8) + .07 * math.sin(a * 17) else 0; f.use_smooth = True
parts.append(o); done("fuji")
for s in (-1, 1):  # 鳥居
    cyl("e0402f", (s * .42, 0, .42), .05, .84, .045); cyl("2b2b33", (s * .42, 0, .04), .07, .08)
box("e0402f", (0, 0, .66), (1.0, .07, .07), .01); box("2b2b33", (0, 0, .91), (1.25, .13, .05), .015); box("e0402f", (0, 0, .85), (1.15, .1, .07), .01); box("e0402f", (0, 0, .75), (.07, .05, .14), .005); done("torii")
for k in range(5):  # 五重塔
    w = .62 - k * .075; z = .1 + k * .3; box("b5402e", (0, 0, z + .1), (w * .62, w * .62, .2), .008); box("f7ead2", (0, 0, z + .1), (w * .64, w * .4, .1), .004); cyl("39414f", (0, 0, z + .24), w * .78, .12, w * .4, 4, rot=(0, 0, PI / 4), smooth=False)
box("9a9ea6", (0, 0, .04), (.7, .7, .08), .01); cyl("d7a93a", (0, 0, 1.76), .025, .4, .008, 8); done("pagoda")
def lattice(col, h, w, wh):  # 鐵塔
    for s in (-1, 1):
        for t in (-1, 1):
            pts = [(w * (1 - k / 6) ** 1.8 + .03, h * k / 6) for k in range(7)]
            for (r1, z1), (r2, z2) in zip(pts, pts[1:]):
                d = (s * (r2 - r1), t * (r2 - r1), z2 - z1); L = math.sqrt(sum(q * q for q in d))
                cyl(col, (s * (r1 + r2) / 2, t * (r1 + r2) / 2, (z1 + z2) / 2), .03, L * 1.06, .026, 6, rot=(math.atan2(-d[1], d[2]) if 0 else -math.asin(d[1] / L), math.atan2(d[0], d[2]), 0), smooth=False)
    for k in (1, 2.2, 3.4, 4.6):
        r = w * (1 - k / 6) ** 1.8 + .05; box(wh if k in (2.2, 4.6) else col, (0, 0, h * k / 6), (r * 2, r * 2, .05), .004)
    cyl(wh, (0, 0, h + .12), .025, .36, .006, 8)
lattice("ee5230", 1.9, .42, "ffffff"); done("tokyo")
cyl("6b4534", (0, 0, .14), .035, .28, .025, 7)  # 櫻花樹
for x, y, z, r, c in ((0, 0, .42, .19, "f7a8c4"), (.14, .03, .36, .13, "fbc4d7"), (-.13, -.04, .37, .14, "f391b4"), (.02, -.1, .5, .12, "fbc4d7")):
    ball(mat(c, .95), (x, y, z), (r, r, r * .8), 9)
done("sakura")

# ── 世界地圖 ──
lattice("8a6a4c", 2.1, .5, "a58460"); done("eiffel")
box("c9a66b", (0, 0, .7), (.3, .3, 1.4), .01); box("b08d55", (0, 0, 1.43), (.38, .38, .06), .01); box("c9a66b", (0, 0, 1.6), (.34, .34, .32), .01); cyl("3d6b5d", (0, 0, 1.95), .25, .4, .01, 4, rot=(0, 0, PI / 4), smooth=False)  # 大笨鐘
for rz in range(4):
    a = rz * PI / 2; cyl("fffbe8", (math.sin(a) * .172, -math.cos(a) * .172, 1.6), .12, .012, rot=(PI / 2, 0, a)); box("22252b", (math.sin(a) * .182, -math.cos(a) * .182, 1.64), (.014, .014, .08), 0)
for z in (.3, .65, 1.0):
    for x in (-.08, 0, .08):
        box("7d6238", (x, -.152, z), (.03, .01, .24), .002)
done("clock")
G2 = mat("6fb7a0", .7)  # 自由女神
box("b9a88c", (0, 0, .2), (.42, .42, .4), .02); cyl(G2, (0, 0, .72), .17, .66, .1, 10, smooth=False); ball(G2, (0, 0, 1.13), (.085, .085, .11)); cyl(G2, (.14, 0, 1.22), .035, .5, rot=(0, .25, 0)); cyl("ffcb3d", (.2, 0, 1.49), .03, .08, .05, 8); ball(mat("ffb02e", .5, 1), (.2, 0, 1.57), (.05, .05, .075), 10); box(G2, (-.12, -.09, .9), (.1, .05, .17), .01, (0, .2, 0))
for k in range(7):
    a = (k - 3) * .42; cyl(G2, (math.sin(a) * .13, 0, 1.2 + math.cos(a) * .1), .013, .15, .002, 5, rot=(0, a, 0))
done("liberty")
for k, (x, h, w) in enumerate(((-.36, .5, .34), (-.12, .72, .36), (.12, .62, .34), (.34, .42, .3))):  # 雪梨歌劇院
    for s in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=1, location=(x + s * .004, 0, .1)); o = bpy.context.object; o.scale = (w * .62, w * .42, h * .85); add(o, "fdfdf8", True)
box("c8a27c", (0, 0, .06), (1.3, .6, .12), .02); done("opera")


# ── 各地著名景點（網頁會縮放到同樣大小，這裡只管比例） ──
STONE, SEA, GRASS, RED, WH, DARK, GOLD = "b7ae9c", "3fa7c9", "7db85f", "b5402e", "fbf7ec", "39414f", "e3b23c"


def hip(m, z, w, d, h, t=.45, x=0, y=0):  # 四面斜的屋頂，t＝頂部剩多寬
    v = [(x + sx * w / 2 * k, y + sy * d / 2 * k, z + zz) for k, zz in ((1, 0), (t, h)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    me = bpy.data.meshes.new("h"); me.from_pydata(v, [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    o = bpy.data.objects.new("h", me); bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = o; o.select_set(True)
    return add(o, m)


def rod(m, a, b, r, v=6):  # 兩點之間的桿子
    d = [q - p for p, q in zip(a, b)]; L = math.sqrt(sum(q * q for q in d))
    return cyl(m, tuple((p + q) / 2 for p, q in zip(a, b)), r, L, v=v, rot=(0, math.acos(d[2] / L), math.atan2(d[1], d[0])), smooth=False)


def arch(m, x, z, R, w, r=.04, y=0, n=12, sq=1):  # 立著的半圓拱
    P = [(x + math.cos(PI * k / n) * R, y, z + math.sin(PI * k / n) * R * sq) for k in range(n + 1)]
    for a, b in zip(P, P[1:]):
        d = math.atan2(b[2] - a[2], b[0] - a[0]); box(m, ((a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2), (math.hypot(b[0] - a[0], b[2] - a[2]) * 1.15, w, r), 0, (0, -d, 0))


def wins(m, y, xs, zs, w=.06, h=.09):
    for x in xs:
        for z in zs: box(m, (x, y, z), (w, .02, h), 0)


def plate(m, r=.62, h=.06, sy=.8):
    o = cyl(m, (0, 0, h / 2), r, h, v=28); o.scale = (1, sy, 1)


def tiers(n, w, z, h, wall, roof, k=.82, ratio=1, eave=1.4):  # 層層縮小的樓閣，回傳頂端高度
    for i in range(n):
        q = w * k ** i; box(wall, (0, 0, z + h / 2), (q, q * ratio, h), .006); hip(roof, z + h, q * eave, q * ratio * eave, h * .6, .6); z += h * 1.5
    return z


# 台灣
box(STONE, (0, 0, .14), (1.1, .8, .28), .02); box("d9cfb8", (0, -.46, .08), (.3, .2, .16), .01); z = tiers(3, .74, .28, .22, RED, "2f8f6b", .84, .8); hip("2f8f6b", z - .12, .55, .45, .2, .2)  # 莒光樓
for x in (-.28, -.1, .1, .28): cyl(WH, (x, -.33, .39), .02, .22, v=8)
done("juguang")
plate(SEA, .75, .06, .85)  # 雙心石滬
for cx, cy, s in ((-.16, .16, .36), (.2, -.2, .3)):
    for k in range(34):
        a = k / 34 * 2 * PI; x = math.sin(a) ** 3; y = (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 16; box("4c5157", (cx + x * s, cy + y * s, .1), (.075, .075, .1), .015, (0, 0, a))
done("weir")
box(SEA, (0, 0, .03), (1.5, .6, .06), .02)  # 三仙台八拱橋
for k in range(5):
    x = -.56 + k * .28; h = .34 - abs(k - 2) * .07; arch("e9edf0", x, .05, .14, .2, .05, 0, 8, h / .14)
    if k < 4: cyl("e9edf0", (x + .14, 0, .1), .03, .2, v=8)
ball("5a7d4f", (.72, .05, .06), (.2, .24, .2), 8); done("sanxian")
for s in (-1, 1):  # 太魯閣：峽谷與長春祠
    box("a9a6a0", (s * .42, .05, .45), (.42, .8, .9), .05, (0, s * -.12, 0)); box("c9c6bf", (s * .5, .12, .62), (.36, .6, .9), .06, (0, s * .1, .1)); ball("5d9a55", (s * .5, .1, 1.1), (.2, .25, .1), 8)
box(SEA, (0, -.05, .03), (.5, .95, .05), .01); box(RED, (0, -.28, .42), (.6, .12, .04), .005); box(WH, (0, .22, .5), (.34, .2, .18), .01); hip("e08a2c", .59, .46, .32, .14, .4, 0, .22)
for x in (-.2, 0, .2): box(RED, (x, -.34, .48), (.02, .02, .1), 0)
done("taroko")
plate(SEA, .75, .05, .7); ball("4f8f52", (.06, 0, .04), (.42, .28, .42), 12); ball("5da05c", (-.28, 0, .04), (.2, .18, .22), 10); ball("4f8f52", (-.6, -.02, .05), (.1, .09, .13), 10); cyl("5da05c", (.56, 0, .06), .07, .28, 0, 8, rot=(0, PI / 2, 0)); done("turtle")  # 龜山島
plate(GRASS, .6, .1); cyl("ffffff", (0, 0, .56), .17, .92, .13, 24); cyl("2b2b33", (0, 0, 1.04), .2, .05, v=20); cyl("bfe3ee", (0, 0, 1.13), .1, .14, v=14); cyl("2b2b33", (0, 0, 1.26), .15, .13, .01, 20); box("ffffff", (.28, .05, .2), (.34, .3, .2), .01); hip("e9e4d8", .3, .4, .36, .08, .6, .28, .05)
for k in range(9): a = k / 9 * 2 * PI; box("ffffff", (math.cos(a) * .5, math.sin(a) * .4, .14), (.1, .04, .1), .005, (0, 0, a + PI / 2))
done("light")
plate(SEA, .8, .05, .7)  # 龍虎塔
for s in (-1, 1):
    for k in range(6):
        cyl("f0c05a", (s * .3, .1, .14 + k * .19), .15 - k * .006, .13, v=8, smooth=False); cyl("e2602c", (s * .3, .1, .23 + k * .19), .22 - k * .006, .06, .13, 8, smooth=False)
    cyl("e2602c", (s * .3, .1, 1.32), .14, .2, .01, 8, smooth=False)
    c = "2f9a63" if s < 0 else "f0a02c"; ball(c, (s * .3, -.28, .16), (.15, .13, .13), 12); ball("ffffff", (s * .3, -.4, .13), (.07, .04, .04), 8)
    for t in (-1, 1): ball("101014", (s * .3 + t * .06, -.39, .21), .022, 8)
done("dragon")
box("a9583c", (0, 0, .13), (1.2, .7, .26), .02)  # 赤崁樓
for s in (-1, 1): box(WH, (s * .3, 0, .38), (.4, .4, .24), .01); wins(RED, -.2, (s * .3 - .1, s * .3 + .1), (.38,), .08, .16); hip("c0502f", .5, .6, .6, .12, .6, s * .3); box(WH, (s * .3, 0, .68), (.26, .26, .14), .01); hip("c0502f", .75, .46, .46, .2, .3, s * .3)
done("chihkan")
for k in range(7): a = k * 2.4; r = .22 + .09 * (k % 3); cyl("2f7d4c" if k % 2 else "276b42", (math.cos(a) * r * 1.7, .25 + abs(math.sin(a)) * .15, .5), .17, .9, .01, 8, smooth=False)  # 阿里山森林鐵路
plate(GRASS, .8, .06, .75); box("8b7355", (0, -.2, .08), (1.4, .22, .04), .01)
for x, c in ((-.42, "c9302c"), (.02, "c9302c"), (.46, "c9302c")): box(c, (x, -.2, .24), (.4, .2, .22), .03); box("f5e9c8", (x, -.2, .21), (.405, .205, .04), 0); wins("27333a", -.3, (x - .1, x + .02, x + .14), (.29,), .08, .07)
cyl("2b2b33", (-.55, -.2, .4), .03, .12, .045, 10); done("alishan")
plate(SEA, .75, .05, .8); ball("4f9455", (.05, .14, .04), (.5, .36, .2), 12); z = .2  # 日月潭慈恩塔
for k in range(6): cyl(WH, (.05, .12, z + .06), .13 - k * .01, .13, v=8, smooth=False); cyl("c8452e", (.05, .12, z + .15), .22 - k * .015, .07, .11 - k * .01, 8, smooth=False); z += .18
cyl(GOLD, (.05, .12, z + .1), .03, .24, .005, 8); box("7a4a2c", (-.38, -.36, .08), (.26, .1, .06), .02); box(WH, (-.38, -.36, .15), (.14, .08, .07), .01); done("cien")
box("9fc7cf", (0, 0, .03), (1.4, .8, .06), .02); box("b08a5a", (-.1, -.2, .1), (1.1, .09, .03), .004, (0, 0, .1))  # 高美濕地
for x, y, h in ((-.48, .12, .9), (0, .22, 1.1), (.48, .1, .95)):
    cyl("ffffff", (x, y, h / 2), .028, h, .016, 10); ball("ffffff", (x, y - .03, h), .04, 10)
    for k in range(3): a = k * 2 * PI / 3 + x; cyl("ffffff", (x + math.sin(a) * .17, y - .05, h + math.cos(a) * .17), .022, .34, .006, 6, rot=(0, a, 0), smooth=False)
done("gaomei")
for s in (-1, 1): box(STONE, (s * .36, 0, .22), (.46, .5, .44), .02)  # 新竹東門城
box(STONE, (0, 0, .38), (.4, .5, .12), .01); arch("8f8775", 0, .16, .13, .52, .03, 0, 8); box(RED, (0, 0, .56), (.7, .3, .24), .01); hip("a8572f", .68, .98, .56, .14, .7); box(RED, (0, 0, .87), (.46, .2, .12), .01); hip("a8572f", .93, .72, .42, .18, .5); wins("ffcb3d", -.155, (-.22, 0, .22), (.57,), .1, .12); done("eastgate")
box("8fa39a", (0, .2, .34), (1.3, .3, .68), .02)  # 石門水庫
for k in range(6): x = -.5 + k * .2; box("dfe5e2", (x, 0, .42), (.05, .34, .72), .005); box("c9302c", (x + .1 if k < 5 else x, -.02, .62), (.13, .03, .14), 0)
for k in range(5): box("e8f7fb", (-.4 + k * .2, -.2, .24), (.13, .34, .06), .02, (.9, 0, 0))
box("dfe5e2", (0, .08, .8), (1.3, .2, .05), .01); box(SEA, (0, -.4, .04), (1.3, .4, .08), .02); done("shimen")
box("b23a2a", (0, 0, .4), (.7, .56, .8), .015); box("9c3024", (0, 0, .83), (.76, .62, .06), .01)  # 淡水紅毛城
for x in (-.32, -.16, 0, .16, .32): box("9c3024", (x, -.28, .9), (.08, .06, .08), 0); box("9c3024", (x, .28, .9), (.08, .06, .08), 0)
for s in (-1, 1): cyl("b23a2a", (s * .36, -.28, .84), .07, .24, v=10); cyl("9c3024", (s * .36, -.28, 1.0), .09, .1, .01, 10)
for x in (-.2, 0, .2):
    for z in (.2, .5): arch("f1d9c9", x, z, .06, .03, .02, -.285, 6); box("3a2a26", (x, -.28, z), (.1, .02, .12), 0)
done("redfort")
cyl("b4442f", (0, -.08, .26), .48, .52, v=8, rot=(0, 0, PI / 8), smooth=False); cyl(WH, (0, -.08, .54), .5, .05, v=8, rot=(0, 0, PI / 8), smooth=False); cyl("6a7076", (0, -.08, .68), .5, .24, .12, 8, rot=(0, 0, PI / 8), smooth=False); cyl("b4442f", (0, -.08, .85), .1, .12, v=8); cyl("6a7076", (0, -.08, .96), .14, .12, .01, 8)  # 西門紅樓
box("b4442f", (0, .4, .22), (1.1, .4, .44), .01); prism("6a7076", (0, .4, .44), 1.16, .46, .16)
for x in (-.1, .1): box(WH, (x, -.53, .34), (.07, .03, .14), 0)
box("4a2f22", (0, -.53, .12), (.16, .03, .24), 0); done("redhouse")

# 日本
def castle(name, wall, roof, n, w, gold):
    hip("9a968c", 0, w * 1.75, w * 1.5, .26, .8); z = .26
    for i in range(n):
        q = w * (1 - i * .17); box(wall, (0, 0, z + .08), (q, q * .82, .16), .005); wins("2b2b33", -q * .41 - .003, [q * .25 * j for j in (-1, 0, 1)], (z + .09,), .05, .05)
        hip(roof, z + .16, q * 1.35, q * 1.15, .12, .62); prism(roof, (0, -q * .5, z + .18), q * .45, q * .16, .12); z += .25
    q = w * (1 - n * .17); box(wall, (0, 0, z + .06), (q, q * .8, .16), .005); hip(roof, z + .14, q * 1.45, q * 1.2, .2, .25)
    for s in (-1, 1): cyl(GOLD, (s * q * .22, 0, z + .38), .03, .13, .008, 6)
    if gold: box(GOLD, (0, -q * .42, z + .08), (q * .7, .02, .05), 0)
    done(name)


castle("osaka", WH, "3f8f7a", 4, .72, True); castle("nagoya", "f5f3ee", "5f9c86", 3, .78, False)
box(STONE, (0, 0, .08), (1.4, .8, .16), .01); box("b9322a", (0, .05, .32), (1.16, .42, .32), .01); hip("c8452e", .48, 1.4, .68, .13, .75, 0, .05); box("b9322a", (0, .05, .66), (.82, .32, .14), .01); hip("c8452e", .73, 1.1, .54, .16, .65, 0, .05); prism("c8452e", (0, -.24, .5), .46, .2, .17)  # 首里城
for k in range(7): cyl("e9503f", (-.48 + k * .16, -.2, .32), .022, .32, v=8)
box(GOLD, (0, -.345, .56), (.14, .02, .06), 0); done("shuri")
plate(SEA, .9, .05, .85); cyl("7d6a5a", (0, 0, .4), .72, .72, .16, 14, smooth=False); cyl("5f8a55", (0, 0, .14), .8, .22, .6, 14, smooth=False); cyl(mat("ff6a2e", .6, .8), (0, 0, .755), .12, .03, v=12)  # 櫻島
for k, (x, z, r) in enumerate(((.02, .9, .1), (.1, 1.04, .14), (.22, 1.2, .17))): ball("c9c6c4", (x, 0, z), r, 10)
done("sakurajima")
cyl(mat("7fb9d6", .2), (0, 0, .75), .2, 1.4, .12, 3, rot=(0, 0, PI / 6), smooth=False); box("eef3f5", (0, 0, .06), (.7, .6, .12), .02); cyl("eef3f5", (0, 0, 1.02), .17, .07, v=3, rot=(0, 0, PI / 6), smooth=False); cyl("eef3f5", (0, 0, 1.68), .025, .5, .006, 8)
for z in (.35, .6, .85, 1.2): cyl("eef3f5", (0, 0, z), .205 - z * .052, .02, v=3, rot=(0, 0, PI / 6), smooth=False)
done("fukuoka")
box(SEA, (0, 0, .03), (1.5, .8, .06), .02)  # 眼鏡橋
for s in (-1, 1): arch("8f9089", s * .34, .06, .28, .34, .1, 0, 12)
for k in range(13): x = -.72 + k * .12; box("a6a79f", (x, 0, .47 - abs(x) ** 2 * .35), (.13, .36, .1), .004); box("b7b8b0", (x, -.17, .55 - abs(x) ** 2 * .35), (.05, .04, .09), 0)
cyl("8f9089", (0, 0, .2), .07, .34, v=8); done("megane")
plate(SEA, .75, .05, .7)  # 嚴島大鳥居
for s in (-1, 1):
    cyl("e0502f", (s * .36, 0, .42), .06, .8, .045, 12)
    for t in (-1, 1): cyl("e0502f", (s * .36, t * .2, .24), .035, .44, v=8); box("e0502f", (s * .36, t * .1, .34), (.03, .22, .03), 0)
box("e0502f", (0, 0, .66), (.98, .06, .07), .005); box("e0502f", (0, 0, .82), (1.12, .1, .07), .005); box("5a3b2c", (0, 0, .88), (1.26, .18, .05), .01); box("5a3b2c", (0, -.04, .74), (.09, .05, .12), 0); done("itsuku")
for k in range(18):  # 神戶港塔
    a = k / 18 * 2 * PI
    for t in (-1, 1): b = a + t * 1.5; rod("e0392c", (math.cos(a) * .26, math.sin(a) * .26, .08), (math.cos(b) * .24, math.sin(b) * .24, 1.2), .012, 5)
for z, r in ((.1, .27), (.65, .19), (1.2, .25)): torus("e0392c", (0, 0, z), r, .02)
cyl("dfe9ee", (0, 0, .6), .1, 1.2); cyl("eef3f5", (0, 0, 1.28), .24, .14); cyl("e0392c", (0, 0, 1.5), .02, .36, .005, 8); cyl("cfd6da", (0, 0, .04), .4, .08); done("kobe")
plate("5aa7a0", .8, .05, .75); box(STONE, (0, .05, .07), (.8, .6, .06), .01); box("7a5133", (0, .05, .2), (.6, .42, .2), .01); hip("6b5b4a", .3, .86, .66, .07, .8, 0, .05)  # 金閣寺
box(GOLD, (0, .05, .45), (.6, .42, .18), .01); hip("6b5b4a", .54, .86, .66, .12, .55, 0, .05); box(GOLD, (0, .05, .73), (.34, .28, .16), .01); hip("6b5b4a", .81, .56, .46, .2, .1, 0, .05); cyl(GOLD, (0, .05, 1.08), .03, .16, .005, 8)
ball("3f7f4c", (-.55, .1, .16), (.14, .14, .18), 8); ball("4c8f55", (.55, .2, .16), (.12, .12, .16), 8); done("kinkaku")
plate("7fb6c4", .7, .05, .7)  # 兼六園琴柱燈籠
rod("8f9089", (-.02, 0, .62), (-.3, -.02, .04), .05, 8); rod("8f9089", (.02, 0, .62), (.26, -.02, .14), .05, 8); ball("7b7c75", (.32, 0, .06), (.2, .18, .13), 8); cyl("9a9b93", (0, 0, .66), .2, .08, v=6, smooth=False); cyl("a6a79f", (0, 0, .8), .14, .2, v=6, smooth=False); box(mat("ffd873", .5, .8), (0, -.125, .8), (.1, .02, .1), 0); cyl("8f9089", (0, 0, .98), .3, .16, .04, 6, smooth=False); ball("8f9089", (0, 0, 1.1), .055, 8); done("kotoji")
box(STONE, (0, 0, .2), (.4, .8, .4), .03); B = mat("4d6b60", .6)  # 伊達政宗騎馬像
ball(B, (0, 0, .74), (.13, .3, .15), 14); rod(B, (0, -.2, .8), (0, -.36, 1.02), .07, 8); ball(B, (0, -.42, 1.02), (.06, .13, .07), 10); rod(B, (0, .28, .78), (0, .4, .56), .035)
for x in (-.08, .08): rod(B, (x, -.2, .7), (x, -.24 if x > 0 else -.38, .41 if x > 0 else .56), .032); rod(B, (x, .2, .7), (x, .22, .41), .035); rod(B, (x * 1.5, 0, .9), (x * 2, -.06, .64), .04)
ball(B, (0, .02, 1.02), (.1, .08, .17), 12); ball(B, (0, 0, 1.25), .075, 12); arch(GOLD, .02, 1.36, .13, .015, .025, -.05, 8, -.6); done("date")
plate(SEA, .85, .05, .9)  # 五稜郭
for k in range(5): a = k / 5 * 2 * PI + PI / 2; o = cyl(GRASS, (math.cos(a) * .3, math.sin(a) * .27, .09), .3, .1, v=3, rot=(0, 0, a), smooth=False)
cyl(GRASS, (0, 0, .09), .34, .1, v=5, rot=(0, 0, PI / 2), smooth=False); cyl("eef1f2", (0, 0, .68), .08, 1.1, .06, 5, smooth=False); cyl("eef1f2", (0, 0, 1.28), .12, .12, .24, 5, smooth=False); cyl(mat("5aaccf", .25), (0, 0, 1.4), .24, .12, v=5, smooth=False); cyl("eef1f2", (0, 0, 1.49), .25, .06, v=5, smooth=False); cyl("eef1f2", (0, 0, 1.7), .015, .36, v=6); done("goryo")
box(WH, (0, .08, .3), (1.1, .5, .6), .01); prism("b7352c", (0, .08, .6), 1.2, .6, .3); box(WH, (0, -.18, .55), (.3, .26, 1.1), .01); box(WH, (0, -.18, 1.12), (.3, .3, .06), .01); hip("b7352c", 1.15, .38, .38, .3, .05, 0, -.18); cyl("fffbe8", (0, -.32, .92), .11, .02, rot=(PI / 2, 0, 0)); torus("2b2b33", (0, -.33, .92), .115, .014, (PI / 2, 0, 0)); box("2b2b33", (0, -.34, .96), (.016, .01, .08), 0); box("2b2b33", (.03, -.34, .92), (.06, .01, .016), 0)  # 札幌時計台
wins("6b4a35", -.175, (-.4, -.26, .26, .4), (.2, .42), .07, .12); done("tokei")
for s in (-1, 1):  # 淺草雷門
    box("d0382a", (s * .42, 0, .34), (.3, .36, .68), .01); box("3a2a26", (s * .42, -.185, .3), (.18, .02, .4), 0)
box("d0382a", (0, 0, .66), (1.2, .34, .14), .01); hip("5c646c", .74, 1.5, .78, .2, .55); box("5c646c", (0, 0, .96), (.8, .1, .07), .01); ball("e8402c", (0, -.1, .36), (.19, .19, .23), 20); cyl("2b2b33", (0, -.1, .57), .12, .05); cyl("2b2b33", (0, -.1, .14), .12, .05); box("2b2b33", (0, -.285, .37), (.08, .02, .22), 0); done("kaminari")
box("d9cdb4", (0, .02, .34), (1.0, .7, .68), .04); box("c6b897", (0, .02, .7), (1.06, .76, .05), .02); box("d9cdb4", (0, -.1, .86), (.3, .3, .34), .01); box("c6b897", (0, -.1, 1.05), (.36, .36, .05), .01); hip("6f8f86", 1.07, .28, .28, .24, .2, 0, -.1); cyl("c6b897", (0, -.1, 1.4), .015, .2, v=6)  # 銀座和光
cyl("fffbe8", (0, -.26, .88), .1, .02, rot=(PI / 2, 0, 0)); box("2b2b33", (0, -.275, .915), (.014, .01, .07), 0); box("2b2b33", (.025, -.275, .88), (.055, .01, .014), 0)
wins("4a5f6b", -.335, [-.4 + k * .16 for k in range(6)], (.3, .52), .08, .14); box("2f4450", (0, -.335, .1), (.9, .02, .16), 0); done("wako")

# 世界
box("e6ddc8", (0, 0, .06), (1.2, 1.0, .12), .01)  # 鄭王廟
def prang(x, y, s):
    z = .1
    for k in range(6): q = (.5 - k * .075) * s; hh = .12 * s; box("efe6d2" if k % 2 else "cdb89a", (x, y, z + hh / 2), (q, q, hh), .004); z += hh
    cyl("efe6d2", (x, y, z + .22 * s), .09 * s, .46 * s, .035 * s, 12); cyl(GOLD, (x, y, z + .53 * s), .025 * s, .22 * s, .003, 8)
prang(0, .05, 1)
for sx in (-1, 1):
    for sy in (-1, 1): prang(sx * .44, .05 + sy * .36, .5)
done("arun")
box(STONE, (0, 0, .05), (1.2, .5, .1), .01)  # 峇里島天空之門
for s in (-1, 1):
    for k in range(7): w = .44 - k * .055; box("8d8377" if k % 2 else "a59a8b", (s * (.14 + w / 2), 0, .19 + k * .165), (w, .36 - k * .03, .17), .006)
    box(GOLD, (s * .2, -.185, .3), (.06, .02, .14), 0)
done("bali")
hip("5da05c", 0, 1.3, 1.0, .34, .35); cyl("e8ecee", (0, 0, .76), .06, .9, .045, 14); cyl("e8ecee", (0, 0, 1.2), .12, .09, .19, 20); cyl("3c5a6b", (0, 0, 1.28), .19, .08, v=20); cyl("e8ecee", (0, 0, 1.35), .16, .06, .12, 20); cyl("d7dde0", (0, 0, 1.5), .035, .26, v=8); cyl("e8382f", (0, 0, 1.75), .02, .3, .005, 8); box(RED, (-.3, -.22, .33), (.2, .12, .09), .005); hip("4a6b5b", .37, .28, .2, .08, .5, -.3, -.22); done("namsan")
box(SEA, (0, -.35, .03), (1.5, .4, .06), .01); box("d9dee0", (0, .05, .08), (1.4, .5, .16), .01)  # 濱海灣金沙
for x in (-.45, 0, .45):
    for s in (-1, 1): box(mat("a9cfdc", .25), (x, .05 + s * .05, .56), (.26, .12, .86), .01, (s * .07, 0, 0))
    for k in range(6): box(WH, (x, -.055, .24 + k * .12), (.27, .06, .015), 0)
box("eef1f2", (.06, .05, 1.03), (1.5, .28, .07), .03); ball("eef1f2", (.78, .05, 1.03), (.2, .14, .04), 12)
for k in range(6): ball("3f8f4c", (-.5 + k * .2, .05, 1.1), (.07, .07, .05), 8)
done("sands")
plate("e6cf9b", .6, .06)  # 哈里發塔
for k in range(3):
    a = k * 2 * PI / 3 + PI / 2
    for j in range(6): r = .25 - j * .042; h = .35 + j * .2; cyl(mat("b9ccd6", .25), (math.cos(a) * r, math.sin(a) * r, h / 2), .07, h, v=10)
cyl(mat("cbdae2", .25), (0, 0, .8), .07, 1.6, .045, 12); cyl("eef3f5", (0, 0, 1.8), .03, .5, .004, 8); done("burj")
hip("5f8f5a", 0, 1.1, .9, .42, .3); box(STONE, (0, 0, .5), (.22, .2, .18), .01); C = mat("eeeae0", .7)  # 里約基督像
cyl(C, (0, 0, .9), .11, .64, .075, 12); ball(C, (0, -.01, 1.32), (.065, .065, .085), 12); box(C, (0, 0, 1.14), (.94, .08, .1), .03); box(C, (0, 0, 1.08), (.5, .09, .16), .04)
for s in (-1, 1): ball(C, (s * .49, 0, 1.14), (.06, .035, .03), 8)
done("christ")
hip("7f9a62", 0, 1.6, .9, .25, .82); hip("8d8474", .25, 1.28, .62, .42, .86); box("a59b88", (0, 0, .68), (1.1, .52, .04), .01); cyl("8d8474", (-.72, 0, .3), .18, .55, .03, 8, smooth=False); cyl("8d8474", (.7, 0, .2), .2, .36, .06, 8, smooth=False)  # 桌山
for k, x in enumerate((-.4, -.15, .12, .38)): ball("ffffff", (x, -.1, .74), (.2, .2, .05), 10)
for k in range(7): box([WH, "f2c14a", "e2876a"][k % 3], (-.55 + k * .18, -.5, .05), (.1, .1, .1), .004)
done("table")
for lv in range(4):  # 羅馬競技場：右邊缺一角
    for k in range(26):
        a = k / 26 * 2 * PI
        if lv >= 2 and -1.4 < math.atan2(math.sin(a + .3), math.cos(a + .3)) < .5: continue
        x, y = math.cos(a) * .66, math.sin(a) * .52; box("d9c39a", (x, y, .11 + lv * .18), (.05, .07, .18), 0, (0, 0, a)); box("e6d3ae", (x, y, .2 + lv * .18), (.1, .17, .04), 0, (0, 0, a))
o = cyl("cdb488", (0, 0, .03), .5, .06, v=26); o.scale = (1.05, .8, 1); done("colosseum")
box("cbb48c", (0, .1, .28), (.8, .6, .56), .01)  # 聖家堂
for x, y, h in ((-.33, -.25, 1.25), (-.12, -.27, 1.5), (.12, -.27, 1.5), (.33, -.25, 1.25), (-.2, .25, 1.2), (.2, .25, 1.2)):
    cyl("d8c29a", (x, y, h * .42), .09, h * .84, .06, 12); cyl("b89a6b", (x, y, h * .9), .06, h * .2, .012, 12); ball(["f2c14a", "e8382f", "7ac0a0"][int(abs(x * 10)) % 3], (x, y, h), .035, 8)
    for z in (.5, .65, .8): box("8a7350", (x, y - .075, h * z), (.03, .02, .08), 0)
cyl("e2cfa8", (0, .05, .95), .15, 1.0, .05, 12); cyl("f2c14a", (0, .05, 1.52), .05, .16, .01, 8); prism("e2cfa8", (0, -.24, .5), .42, .1, .26); box("5b4630", (0, -.26, .14), (.18, .12, .28), .01); done("sagrada")
for k in range(3): box("e9e1cf", (0, 0, .03 + k * .05), (1.4 - k * .08, .86 - k * .08, .05), .003)  # 帕德嫩神殿
for k in range(8):
    for y in (-.33, .33): cyl("f3ecdc", (-.54 + k * .154, y, .42), .05, .54, .04, 10)
for k in (1, 2, 3):
    for x in (-.54, .54): cyl("f3ecdc", (x, -.33 + k * .165, .42), .05, .54, .04, 10)
box("e9e1cf", (0, 0, .73), (1.22, .78, .1), .004); box("cfc4ab", (0, .02, .42), (.8, .34, .52), .004)
for y in (-.36, .36): v = prism("e9e1cf", (0, y, .78), 1.24, .08, .2)
hip("c9826a", .78, 1.16, .68, .17, .1); done("parthenon")
for k in range(6):  # 布蘭登堡門
    x = -.55 + k * .22; box("d8c7a2", (x, .06, .33), (.07, .34, .6), .003); cyl("e6d7b5", (x, -.16, .35), .04, .56, .035, 10)
box("d8c7a2", (0, .02, .03), (1.35, .6, .06), .005); box("e6d7b5", (0, .02, .69), (1.32, .52, .12), .006); box("d8c7a2", (0, .02, .8), (.86, .42, .12), .006); G3 = mat("5f9c86", .6)
for k in range(4): x = -.12 + k * .08; ball(G3, (x, -.12, .95), (.028, .11, .06), 8); rod(G3, (x, -.2, .98), (x, -.25, 1.06), .022)
box(G3, (0, .05, .95), (.18, .1, .14), .01); rod(G3, (0, .05, 1.0), (0, .05, 1.2), .035); ball(G3, (0, .05, 1.24), .035, 8); rod(G3, (.04, .05, 1.1), (.1, .0, 1.34), .01); done("branden")
for s in (-1, 1): rod("8d9aa2", (s * .4, 0, .04), (0, 0, .74), .03)  # 維也納摩天輪
for y in (-.07, .07): torus("6f7d86", (0, y, .78), .6, .018, (PI / 2, 0, 0), 36); torus("6f7d86", (0, y, .78), .5, .01, (PI / 2, 0, 0), 30)
for k in range(12): a = k / 12 * 2 * PI + .13; x, z = math.cos(a), math.sin(a); rod("9aa7ae", (0, 0, .78), (x * .6, 0, .78 + z * .6), .008, 4); box("c9302c", (x * .6, 0, .78 + z * .6 - .03), (.13, .2, .09), .01)
box("cfd6da", (0, 0, .03), (1.1, .5, .06), .01); ball("6f7d86", (0, 0, .78), .07, 12); done("riesen")
ball("3a8fd0", (0, 0, .95), .62, 32); cyl("7a4a2c", (0, 0, .08), .42, .12, .34, 24, bevel=.02); cyl(GOLD, (0, 0, .24), .05, .24, v=12); torus(GOLD, (0, 0, .95), .7, .03, (PI / 2, .4, 0), 40)  # 地球儀：陸塊用貼著球面的小塊拼
for lat, lon, r in ((50, -100, .2), (40, -95, .17), (62, -110, .16), (20, -102, .09), (-5, -60, .15), (-18, -56, .14), (-34, -66, .09), (70, -40, .1), (50, 12, .12), (60, 25, .12), (18, 5, .15), (12, 25, .15), (-8, 24, .13), (-24, 24, .1), (28, 45, .1), (55, 60, .18), (60, 95, .2), (50, 85, .17), (35, 100, .18), (22, 79, .11), (62, 130, .15), (15, 103, .08), (-25, 134, .14), (37, 138, .05), (23.7, 121, .04), (-2, 112, .07)):
    a, b = math.radians(lat), math.radians(lon - 110 - 90); d = (math.cos(a) * math.cos(b), math.cos(a) * math.sin(b), math.sin(a)); o = ball("7cc46a" if r > .06 else "ffcb3d", tuple(q * .6 + (0, 0, .95)[i] for i, q in enumerate(d)), (r, r, .045), 10, (0, PI / 2 - a, b))
done("globe")

# ── 40 格新增地標 ──
# 台灣：連江東湧燈塔、嘉義市射日塔、雲林西螺大橋、彰化八卦山大佛、苗栗龍騰斷橋、新竹縣內灣吊橋、基隆港塔
cyl("6b747a", (0, 0, .06), .42, .12, .38, 12); cyl(WH, (0, 0, .48), .22, .76, .16, 20); cyl("2b2b33", (0, 0, .88), .21, .05, v=20); cyl(mat("ffe89a", .3, .9), (0, 0, .99), .13, .16, v=16); cyl("2b2b33", (0, 0, 1.12), .16, .12, .02, 16); box(WH, (-.3, .08, .22), (.26, .26, .24), .01); box("b83c2a", (-.3, .08, .37), (.32, .32, .08), .01); done("dongyong")
cyl(STONE, (0, 0, .05), .48, .1, v=16); cyl("8c4d2e", (0, 0, .62), .22, 1.1, .16, 16); cyl("c9a25e", (0, 0, .62), .24, .06, v=16); cyl("c9a25e", (0, 0, .95), .21, .06, v=16); cyl("d9c08a", (0, 0, 1.24), .24, .14, .19, 16); cyl("e85c2a", (0, 0, 1.38), .14, .14, .02, 12); done("sunshot")
box("6896b8", (0, 0, .03), (1.5, .52, .06), .005)
for x in (-.55, -.18, .18, .55): cyl(STONE, (x, 0, .14), .06, .22, .05, 8)
box("c9302c", (0, 0, .28), (1.42, .22, .05), .005)
for k in range(3):
    x0 = -.48 + k * .48; torus("c9302c", (x0, -.09, .28), .22, .018, (PI / 2, 0, 0), 20); torus("c9302c", (x0, .09, .28), .22, .018, (PI / 2, 0, 0), 20)
    for j in range(3): xx = x0 - .12 + j * .12; rod("c9302c", (xx, -.09, .28), (xx, -.09, .48 - abs(j - 1) * .04), .01, 4); rod("c9302c", (xx, .09, .28), (xx, .09, .48 - abs(j - 1) * .04), .01, 4)
done("xiluo")
cyl(STONE, (0, 0, .07), .48, .14, .44, 16); cyl("c96a4a", (0, 0, .2), .36, .14, .32, 16)
ball("3e3a38", (0, .02, .52), (.28, .22, .26), 16); ball("3e3a38", (0, -.02, .86), (.16, .15, .18), 16); ball("3e3a38", (0, -.02, 1.04), (.08, .08, .06), 10)
for s in (-1, 1): ball("3e3a38", (s * .22, -.08, .44), (.11, .13, .12), 10); ball("3e3a38", (s * .16, -.02, .85), (.03, .04, .06), 8)
box("c9a25e", (0, -.16, .52), (.16, .08, .12), .01); done("buddha")
for x, h in ((-.52, .68), (-.16, .82), (.22, .62), (.56, .5)):
    box("8f3a2a", (x, 0, h / 2), (.22, .26, h), .01); box("a84d3a", (x, 0, h + .02), (.24, .28, .06), .005)
box("8f3a2a", (-.34, 0, .72), (.28, .22, .12), .01); box("6d8c52", (0, 0, .03), (1.45, .5, .06), .005); done("longteng")
box("6896b8", (0, 0, .03), (1.45, .48, .06), .005)
for s in (-1, 1):
    for y in (-.13, .13): box("d8c4a8", (s * .52, y, .38), (.07, .07, .74), .006)
    box("d8c4a8", (s * .52, 0, .64), (.08, .34, .06), .006)
box("a67c52", (0, 0, .28), (1.06, .24, .04), .005)
for y in (-.13, .13):
    for k in range(7):
        t0 = -1 + k * (2 / 7); t1 = t0 + 2 / 7; rod("4a5a64", (t0 * .52, y, .28 + .42 * t0 * t0), (t1 * .52, y, .28 + .42 * t1 * t1), .012, 6)
done("neiwan")
box("5a7d95", (0, 0, .04), (1.2, .7, .08), .006); box("dfe4e8", (-.22, .05, .28), (.42, .38, .44), .01); box("1f5d96", (-.22, .05, .53), (.46, .42, .07), .01)
box("e8382f", (.34, -.04, .54), (.16, .16, .96), .01); box("dfe4e8", (.34, -.04, 1.06), (.22, .22, .12), .01); box("ffcb3d", (.34, -.04, 1.24), (.05, .05, .26), .005); done("keelung")
# 日本：熊本城、岡山城、東大寺、松本城、橫濱摩天輪、新宿東京都廳
hip("6a6e74", 0, 1.1, .9, .3, .36)
for z, w, h in ((.44, .74, .22), (.68, .56, .2), (.92, .4, .2)):
    box("262a30", (0, 0, z), (w, w * .8, h), .008); hip("3f4a56", z + h / 2, w + .18, w * .8 + .18, .12, .12)
cyl(GOLD, (-.14, 0, 1.22), .02, .1, v=8); cyl(GOLD, (.14, 0, 1.22), .02, .1, v=8); done("kumamoto")
hip("7f7b72", 0, 1.0, .85, .28, .3)
for z, w, h in ((.4, .68, .22), (.64, .52, .2), (.88, .36, .18)):
    box("1f2126", (0, 0, z), (w, w * .76, h), .008); hip("353b42", z + h / 2, w + .16, w * .76 + .16, .11, .11)
box(GOLD, (0, -.19, .88), (.1, .02, .06), 0); done("okayama")
box(STONE, (0, 0, .05), (1.3, .8, .1), .006); box("f0ead8", (0, 0, .38), (1.0, .58, .56), .01)
for k in range(5): box("7a4a2c", (-.36 + k * .18, -.295, .32), (.04, .02, .44), 0)
hip("4a4f55", .66, 1.22, .76, .2, .18); hip("4a4f55", .9, .92, .56, .22, .2); box(GOLD, (-.38, 0, 1.18), (.07, .07, .14), 0); box(GOLD, (.38, 0, 1.18), (.07, .07, .14), 0); done("nara")
box("487ca8", (0, 0, .03), (1.3, .85, .06), .005); hip("7b7d80", 0, .9, .72, .28, .3)
for z, w, h in ((.42, .62, .22), (.66, .46, .2), (.9, .32, .2)):
    box("f3f1ea", (0, 0, z), (w, w * .78, h * .55), .005); box("262a30", (0, 0, z + h * .28), (w + .02, w * .78 + .02, h * .45), .005); hip("3a424c", z + h / 2, w + .18, w * .78 + .18, .11, .11)
done("matsumoto")
box("5a8db8", (0, 0, .04), (1.1, .6, .08), .006)
for s in (-1, 1): rod(WH, (s * .38, 0, .08), (0, 0, .74), .03)
torus(WH, (0, 0, .74), .58, .024, (PI / 2, 0, 0), 32); torus(mat("4fe0d4", .3, .7), (0, 0, .74), .48, .016, (PI / 2, 0, 0), 28)
for k in range(10): a = k / 10 * 2 * PI; rod(WH, (0, 0, .74), (math.cos(a) * .58, 0, .74 + math.sin(a) * .58), .01, 4)
done("yokohama")
box("c9ced4", (0, 0, .38), (.76, .34, .76), .01)
for s in (-1, 1):
    box("d7dce0", (s * .23, 0, 1.06), (.26, .28, .66), .01); box("546e82", (s * .23, -.145, .82), (.18, .02, 1.08), 0); box("546e82", (s * .23, -.145, .82), (.04, .02, 1.12), 0); box("a6aeb5", (s * .23, 0, 1.44), (.22, .22, .12), .006)
done("shinjuku")
# 世界：阿格拉泰姬瑪哈陵、開羅金字塔、威尼斯鐘樓、阿姆斯特丹風車、多倫多 CN 塔、舊金山金門大橋
box("ebe5d8", (0, 0, .06), (1.25, .95, .12), .006); box("f5f0e6", (0, 0, .34), (.74, .64, .44), .01); ball("f7f3eb", (0, 0, .74), (.28, .28, .3), 20); cyl(GOLD, (0, 0, 1.06), .02, .16, .005, 8)
box("4a453f", (0, -.325, .28), (.22, .02, .32), .004)
for sx in (-1, 1):
    for sy in (-1, 1): cyl("f5f0e6", (sx * .52, sy * .38, .38), .045, .64, .035, 10); ball("f7f3eb", (sx * .52, sy * .38, .72), .055, 10)
done("taj")
box("e6c78a", (0, 0, .04), (1.4, .9, .08), .006)
for x, y, r, h in ((-.28, .05, .44, .78), (.34, -.08, .34, .62), (.06, .26, .22, .4)):
    cyl("d4a85a", (x, y, h / 2 + .06), r, h, .01, 4, rot=(0, 0, PI / 4), smooth=False)
done("cairo")
box("5a8db8", (0, 0, .04), (1.2, .7, .08), .006); box("c46244", (-.15, 0, .6), (.32, .32, 1.08), .01); box("e6ded0", (-.15, 0, 1.2), (.3, .3, .18), .01); cyl("5f9c86", (-.15, 0, 1.48), .22, .4, .01, 4, rot=(0, 0, PI / 4), smooth=False)
box("262a30", (.34, -.16, .12), (.48, .12, .08), .02); done("venice")
box("68a056", (0, 0, .04), (1.0, .8, .08), .006); cyl("8c5534", (0, 0, .52), .26, .92, .14, 16); cyl("3f4a56", (0, 0, 1.0), .17, .14, .04, 16)
for k in range(4):
    a = k * PI / 2 + .35; rod("f0ead8", (0, -.22, .74), (math.cos(a) * .56, -.22, .74 + math.sin(a) * .56), .02, 4); box("b87333", (math.cos(a) * .34, -.24, .74 + math.sin(a) * .34), (.46, .015, .14), .003, (0, a, 0))
done("amsterdam")
cyl(STONE, (0, 0, .05), .32, .1, v=16); cyl("e8edf0", (0, 0, .7), .1, 1.26, .045, 16); cyl("d9dee2", (0, 0, 1.22), .22, .12, .18, 20); cyl("546e82", (0, 0, 1.28), .2, .05, v=20); cyl("e8edf0", (0, 0, 1.56), .04, .56, .006, 10); done("toronto")
box("3a6e98", (0, 0, .03), (1.5, .5, .06), .005)
for x in (-.42, .42):
    for y in (-.13, .13): box("d43f2a", (x, y, .58), (.07, .07, 1.1), .005)
    for z in (.44, .78, 1.04): box("d43f2a", (x, 0, z), (.07, .32, .06), .004)
box("d43f2a", (0, 0, .32), (1.44, .22, .05), .005)
for y in (-.13, .13):
    for k in range(10):
        x0 = -.68 + k * .136; x1 = x0 + .136; d0 = abs(x0) / .42; d1 = abs(x1) / .42
        z0 = .34 + (.76 * (1 - d0 * d0) if d0 <= 1 else .76 * (1 - (d0 - 1)) ** 2); z1 = .34 + (.76 * (1 - d1 * d1) if d1 <= 1 else .76 * (1 - (d1 - 1)) ** 2)
        if k in (1, 2, 6, 7): rod("d43f2a", (x0, y, z0), (x1, y, z1), .012, 4)
        rod("d43f2a", (x0, y, .32), (x0, y, z0), .008, 4)
done("sf")

for nose in (True, False):  # 高鐵
    box("ffffff", (0, 0, .15), (.2, .56, .18), .05); box("f07a1e", (0, 0, .1), (.206, .5, .03), .003); box("27333a", (0, 0, .19), (.207, .4, .045), .006)
    if nose:
        ball("ffffff", (0, -.27, .13), (.1, .2, .09)); ball("27333a", (0, -.33, .175), (.06, .08, .035), 12)
    done("train" if nose else "wagon")
for x, y, z, r in ((0, 0, 0, .2), (.2, .02, -.03, .15), (-.2, 0, -.04, .14), (.07, .06, .08, .14)):
    ball(mat("ffffff", 1), (x, y, z), (r, r * .8, r * .7), 14)
done("cloud")

# ── 骰子：+Z=1、-Z=6、-Y=2、+Y=5、+X=3、-X=4（匯出後 1 朝上） ──
box(mat("fffdf7", .3), (0, 0, 0), (1, 1, 1), .13)
P = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (-1, 1), (1, -1), (1, 1)], 5: [(-1, -1), (-1, 1), (0, 0), (1, -1), (1, 1)], 6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}
for n, (ax, sg) in {1: (2, 1), 6: (2, -1), 2: (1, -1), 5: (1, 1), 3: (0, 1), 4: (0, -1)}.items():
    for a, b in P[n]:
        c = [a * .25, b * .25]; c.insert(ax, sg * .497); s = [.15 if n == 1 else .095] * 3; s[ax] = .012
        ball(mat("e8382f" if n in (1, 4) else "17282b", .4), tuple(c), tuple(s), 14)
done("die")

bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_apply=True, export_animations=False)
tri = sum(len(p.vertices) - 2 for o in bpy.data.objects for p in o.data.polygons)
print("WROTE", os.path.getsize(OUT) // 1024, "KB", len(bpy.data.objects), "objects", tri, "tris", sorted(o.name for o in bpy.data.objects))
