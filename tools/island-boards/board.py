# blender -b --factory-startup -P tools/island-boards/board.py -- <mosshorn|hookrock> <key|lineup> <out.png> [scale]
# The key view and the figure line-up of an island's style board (docs/islands/<id>/). compose.py lays them out.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from lib import *

island, what, out = args()[:3]
pct = int(args()[3]) if len(args()) > 3 else 100
random.seed(7)

def mosshorn_key():
    sky('#0e2a3c', '#061018', 1.0, fog=('#2a6a70', 0.0022))
    INK['w'] = 0.08
    rock, rock2, moss = mat('#1e3a3a'), mat('#2a4a42'), mat('#3e7a46')
    R = 58
    # the sinkhole wall: a ring of tall rock blocks around a 58 m hollow, moss on the ledges
    for i in range(44):
        a = i / 44 * math.tau; r = R + random.uniform(0, 6); h = random.uniform(55, 72)
        if math.sin(a) < -0.8: continue   # the rim we stand on
        box((r * math.cos(a), r * math.sin(a), h / 2 - 8), (14, random.uniform(10, 16), h), rock if i % 3 else rock2,
            rot=(random.uniform(-4, 4), random.uniform(-4, 4), math.degrees(a)), ink=0.15)
        box(((r - 6) * math.cos(a), (r - 6) * math.sin(a), random.uniform(10, 45)), (4, 12, 1.2), moss, rot=(0, 0, math.degrees(a)), ink=0.08)
    # the rim where we stand (south), and the path down
    cyl((1.5, -45, 50), 0.8, 11, mat('#d8d0b8'), ink=0.08)                   # a cap jutting out over the void
    ball((1.5, -45, 55.2), 3.4, mat('#2a8a8a'), scale=(1, 1, 0.22), ink=0.1)
    for k in range(7):
        a = k / 7 * math.tau
        ball((1.5 + 2.3 * math.cos(a), -45 + 2.3 * math.sin(a), 55.7), 0.35, mat('#5af0e0', 7), scale=(1, 1, 0.4), ink=0)
    point((1.5, -45, 53), 300, '#5af0e0', 1)
    # the drowned floor and the temple
    cyl((0, 0, 0), R + 4, 0.4, mat('#0c3a40', 0.6))
    for k in range(5):
        box((0, 18 - k * 2.4, 0.6 + k * 1.1), (22 - k * 2.5, 3, 1.1), mat('#8a9a8a'), ink=0.06)
    for x in (-9, -4.5, 4.5, 9):
        cyl((x, 22, 6), 1.0, 12, mat('#9aaa96'), ink=0.08)
    box((0, 22, 12.6), (22, 3.5, 1.5), mat('#9aaa96'), ink=0.08, rot=(0, 6, 0))
    ball((0, 26, 13), 8, mat('#7a8a7a'), scale=(1, 1, 0.6))
    for p in [(-6, 10), (7, 6), (-12, -2), (12, 14)]:
        point((p[0], p[1], 3), 600, '#5af0e0', 2)
    # giant mushrooms on the walls and floor, spotted with glow
    caps = [('#5af0e0', '#2a8a8a'), ('#ff5ac8', '#8a2a72'), ('#c8ff5a', '#5a8a2a')]
    spots = [(-30, -20, 40, 7), (28, -28, 34, 6), (-38, 18, 30, 9), (35, 15, 46, 8), (-15, -35, 22, 5),
             (18, -40, 28, 5), (-26, 36, 18, 6), (40, -5, 18, 5), (-8, 40, 36, 7)]
    for i, (x, y, z, r) in enumerate(spots):
        glow, dark = caps[i % 3]
        cyl((x, y, z / 2), r * 0.18, z, mat('#d8d0b8'), r2=r * 0.12, ink=0.08)
        ball((x, y, z), r, mat(dark), scale=(1, 1, 0.35), ink=0.12)
        for k in range(6):
            a = k / 6 * math.tau + i
            ball((x + r * 0.6 * math.cos(a), y + r * 0.6 * math.sin(a), z + r * 0.25), r * 0.13, mat(glow, 7), scale=(1, 1, 0.4), ink=0)
        point((x, y, z - r * 0.5), r * 160, glow, r * 0.5)
    # root bridges spanning the hollow, sagging
    wood = mat('#5a3e2a')
    for (a, b, sag) in [((-50, -20, 44), (-30, -20, 40), 3), ((-30, -20, 40), (28, -28, 34), 6), ((35, 15, 46), (-8, 40, 36), 7),
                        ((-38, 18, 30), (-15, -35, 22), 5), ((18, -40, 28), (40, -5, 18), 4), ((-26, 36, 18), (12, 14, 5), 4)]:
        A, B = Vector(a), Vector(b); n = 8
        pts = [A.lerp(B, t / n) - Vector((0, 0, sag * math.sin(math.pi * t / n))) for t in range(n + 1)]
        for p, q in zip(pts, pts[1:]): rod(p, q, 0.9, wood, ink=0.1)
    # the hanging wreck: a ship lodged nose-down in a dead tree, mid-height
    cyl((-20, 8, 22), 3, 44, mat('#3a2e26'), r2=1.5, ink=0.12)
    rod((-20, 8, 36), (-8, 4, 44), 1.2, mat('#3a2e26'), r2=0.4, ink=0.1)
    rod((-20, 8, 32), (-32, 12, 40), 1.1, mat('#3a2e26'), r2=0.4, ink=0.1)
    hull = ball((-14, 4, 38), 8, mat('#6a4428'), scale=(0.45, 1, 0.4), rot=(-28, 12, 30), ink=0.12)
    box((-14, 4, 40.5), (6, 15, 0.5), mat('#a07850'), rot=(-28, 12, 30), ink=0.08)
    rod((-14, 4, 40), (-17, 0, 55), 0.35, mat('#6a4428'), ink=0.06)
    box((-15.5, 2, 49), (5, 0.2, 6), mat('#c8c0a0'), rot=(-10, 10, 30), ink=0.05)
    point((-14, 2, 44), 900, '#ffb43a', 2)
    # the Hunger, crossing a root mid-way down, amber eyes on us
    hunger((5, -24, 38), rot=195, s=1.0)
    rod((-30, -20, 38), (34, -28, 38), 1.0, wood, ink=0.1)
    # the player on the rim's lip, back to us
    player((2.2, -45.0, 55.95), rot=185, s=1.25)
    # moon from behind, cool rim
    sun((50, 0, 160), 2.4, '#9ad8ff')
    camera((6.5, -57, 67), (-4, -4, 18), lens=22)

def hookrock_key():
    sky('#2a6ad0', '#dcecf8', 1.0)
    INK['w'] = 0.06
    lime, lime2, navy, rockc = mat('#f4f0e6'), mat('#dcd6c8'), mat('#1e2a52'), mat('#8a8478')
    # the sea stack, and a storm sea round its foot
    cyl((0, 0, 26.5), 24, 63, rockc, r2=19.5, seg=28, ink=0.14)
    cyl((0, 0, -0.5), 400, 1, mat('#2a5a6a'), ink=0)
    for i in range(60):
        a = random.uniform(0, math.tau); r = random.uniform(30, 200)
        box((r * math.cos(a), r * math.sin(a), 0.2), (random.uniform(3, 9), 0.6, 0.3), mat('#ffffff'), rot=(0, 0, random.uniform(0, 180)), ink=0)
    # whitewashed galleries spiralling up the stack: cell blocks with dark barred windows, navy railings
    turns = 3.2; n = 64
    for k in range(n):
        t = k / n; a = t * turns * math.tau + 1.2; z = 4 + t * 54; r = 25.5 - t * 4.5
        c, s_ = math.cos(a), math.sin(a)
        box((r * c, r * s_, z), (3.2, 7.2, 0.6), lime2, rot=(0, 0, math.degrees(a)), ink=0.05)       # walkway
        box(((r - 2.8) * c, (r - 2.8) * s_, z + 2.6), (2.6, 7.4, 5.2), lime if k % 2 else lime2, rot=(0, 0, math.degrees(a)), ink=0.06)
        box(((r - 1.45) * c, (r - 1.45) * s_, z + 2.3), (0.1, 1.2, 1.8), mat('#14141c'), rot=(0, 0, math.degrees(a)), ink=0)
        box(((r + 1.6) * c, (r + 1.6) * s_, z + 0.9), (0.2, 7.0, 0.15), navy, rot=(0, 0, math.degrees(a)), ink=0.02)
        if k % 7 == 3:   # a convict's stripes flapping on a line in the gale
            box(((r + 0.6) * c, (r + 0.6) * s_, z + 2.4), (0.05, 2.4, 0.9), mat('#e8642a'), rot=(0, 0, math.degrees(a) + 20), ink=0.02)
    # the summit: the yard's wall and the lighthouse
    cyl((0, 0, 59), 20.5, 2, lime2, seg=40, ink=0.1)
    for i in range(40):
        a = i / 40 * math.tau
        box((20 * math.cos(a), 20 * math.sin(a), 60.6), (1.0, 3.3, 1.2), lime, rot=(0, 0, math.degrees(a)), ink=0.05)
    cyl((-10, 6, 74), 3.2, 24, lime, r2=2.6, ink=0.1)
    for z in (66, 72, 78): cyl((-10, 6, z), 3.25, 1.2, navy, r2=3.1, ink=0)
    cyl((-10, 6, 87.5), 2.4, 3, mat('#ffd860', 6), ink=0.08); cyl((-10, 6, 90), 3, 1.2, navy, r2=0.5)
    # Big Bertil, leaning over the yard wall to look down at us: helm, coat, the cage hand reaching
    b = bertil((11.5, -13.5, 59.5), rot=40, s=1.0)
    b.rotation_euler[0] = math.radians(22)
    # the riot on the galleries
    def on_gallery(t, off=0.0):
        a = t * turns * math.tau + 1.2; r = 25.5 - t * 4.5 + off
        return (r * math.cos(a), r * math.sin(a), 4.3 + t * 54)
    chain_pair(on_gallery(0.81, 0.3), rot=150); turnkey(on_gallery(0.83, 0.3), rot=200)
    player(on_gallery(0.765, 0.4), rot=120)
    sun((40, 10, 30), 2.2, '#fff6e0')
    camera((27, -33, 67), (6, -8, 58), lens=24)

def lineup():
    INK['w'] = 0.035
    sky('#ffffff', '#ffffff', 0.0)
    sun((50, 0, 30), 4.0, '#ffffff')
    ground = None
    if island == 'mosshorn':
        player((-6.2, 0, 0), rot=10); stagman((-4.3, 0, 0), rot=15); barrelback((-1.6, 0, 0), rot=20)
        yearling((2.6, 0, 0), rot=-90); hunger((9.6, 0, 0), rot=-90)
        camera((2.0, -40, 3.0), (2.0, 0, 3.0), lens=50, ortho=19.5)
    else:
        player((-6.4, 0, 0), rot=10); chain_pair((-4.0, 0, 0), rot=10); turnkey((-1.2, 0, 0), rot=15)
        trusty((1.8, 0, 0), rot=10); bertil((7.6, 0, 0), rot=15)
        camera((1.4, -40, 3.0), (1.4, 0, 3.0), lens=50, ortho=19.5)

reset()
{'key': {'mosshorn': mosshorn_key, 'hookrock': hookrock_key}.get(island), 'lineup': lineup}[what]() if what == 'lineup' else \
    {'mosshorn': mosshorn_key, 'hookrock': hookrock_key}[island]()
W, H = (1600, 900) if what == 'key' else (1800, 640)
render(out, W * pct // 100, H * pct // 100, transparent=(what == 'lineup'))
