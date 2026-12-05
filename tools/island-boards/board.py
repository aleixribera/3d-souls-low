# blender -b --factory-startup -P tools/island-boards/board.py -- <mosshorn|hookrock|hushfall> <key|lineup> <out.png> [scale]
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
    for (a, b, sag) in [] if what == 'key' else [((-50, -20, 44), (-30, -20, 40), 3), ((-30, -20, 40), (28, -28, 34), 6), ((35, 15, 46), (-8, 40, 36), 7),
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
    # the fight: a great cap 30 m down, two of the Antlered Crew, and the Hunger watching from the root above
    F = Vector((0, -24, 30))
    cyl((F.x, F.y + 2, 15), 1.6, 30, mat('#d8d0b8'), r2=1.1, ink=0.1)
    ball((F.x, F.y + 2, 29.4), 10, mat('#1e6a6a'), scale=(1, 1, 0.12), ink=0.12)
    for k in range(10):
        a = k / 10 * math.tau
        ball((F.x + 7.2 * math.cos(a), F.y + 2 + 7.2 * math.sin(a), 30.45), 0.6, mat('#5af0e0', 7), scale=(1, 1, 0.35), ink=0)
    for k in range(5):
        a = k / 5 * math.tau + 0.4
        ball((F.x + 3.4 * math.cos(a), F.y + 2 + 3.4 * math.sin(a), 30.6), 0.45, mat('#5af0e0', 7), scale=(1, 1, 0.35), ink=0)
    point((F.x, F.y - 1, 33), 500, '#5af0e0', 3)
    point((F.x + 2, F.y + 6, 32.5), 300, '#ff5ac8', 1)
    stagman((F.x - 1.6, F.y + 4.2, 30.55), rot=-15, s=1.2)
    capman((F.x + 3.0, F.y + 6.4, 30.55), rot=25, s=1.0)
    player((F.x + 0.2, F.y - 1.0, 30.55), rot=180)
    box((F.x + 2, F.y + 24, 24), (16, 10, 8), mat('#1e3a3a'), ink=0.1)      # a dark ledge past the cap
    hunger((F.x + 0.3, F.y + 22.5, 28.0), rot=8, s=1.0)
    point((F.x + 0.3, F.y + 18, 31), 260, '#ffb43a', 1.5)
    for i in range(70):                                       # drifting spores
        ball((F.x + random.uniform(-12, 12), F.y + random.uniform(-4, 22), random.uniform(30.5, 44)), 0.05,
             mat(random.choice(['#5af0e0', '#ff5ac8', '#c8ff5a']), 8), ink=0, seg=6)
    sun((50, 0, 160), 1.4, '#9ad8ff')
    game_camera((F.x + 1.2, F.y - 7.8, 34.4), (F.x + 0.4, F.y + 4, 31.9))

def hookrock_key():
    sky('#8a949e', '#3a424c', 0.9)
    INK['w'] = 0.05
    lime, lime2, navy, rockc = mat('#c4c4bc'), mat('#a2a49e'), mat('#3a4664'), mat('#5a5c5a')   # navy: Bertil's slate (pass 367)
    wet = mat('#7a7e7c', bands=(0.3, 0.7), lo=0.35, mid=0.7)
    cyl((0, 0, 26.5), 24, 63, rockc, r2=19.5, seg=40, ink=0.14)
    cyl((0, 0, -0.5), 400, 1, mat('#1a3038'), ink=0)
    # the galleries below (seen past the terrace's edge)
    turns = 3.2; n = 64
    for k in range(n):
        t = k / n; a_ = t * turns * math.tau + 1.2; z = 4 + t * 46; r = 25.5 - t * 4.5
        c, s_ = math.cos(a_), math.sin(a_)
        box((r * c, r * s_, z), (3.2, 7.2, 0.6), lime2, rot=(0, 0, math.degrees(a_)), ink=0.05)
        box(((r - 2.8) * c, (r - 2.8) * s_, z + 2.6), (2.6, 7.4, 5.2), lime if k % 2 else lime2, rot=(0, 0, math.degrees(a_)), ink=0.06)
        box(((r - 1.45) * c, (r - 1.45) * s_, z + 2.3), (0.1, 1.2, 1.8), mat('#0c0c10'), rot=(0, 0, math.degrees(a_)), ink=0)
    # the yard's wall on the summit and the lighthouse, lit
    cyl((0, 0, 59), 20.5, 2, lime2, seg=48, ink=0.1)
    for i in range(48):
        a_ = i / 48 * math.tau
        box((20 * math.cos(a_), 20 * math.sin(a_), 60.6), (1.0, 2.8, 1.2), lime, rot=(0, 0, math.degrees(a_)), ink=0.05)
    cyl((-10, 6, 74), 3.2, 24, lime, r2=2.6, ink=0.1)
    for z in (66, 72, 78): cyl((-10, 6, z), 3.25, 1.2, navy, r2=3.1, ink=0)
    cyl((-10, 6, 87.5), 2.4, 3, mat('#ffd860', 9), ink=0.08); cyl((-10, 6, 90), 3, 1.2, navy, r2=0.5)
    # the terrace: a wet flagged ledge on the stack's side, 5 m under the yard wall, cell doors behind
    a0 = math.radians(-60); C = Vector((math.cos(a0), math.sin(a0), 0)); T = Vector((-math.sin(a0), math.cos(a0), 0))
    def at(r, t, z=54.0): return tuple(C * r + T * t + Vector((0, 0, z)))
    box(at(26.5, 0, 53.6), (12, 16, 0.8), wet, rot=(0, 0, -60), ink=0.06)
    for t in (-6, -2, 2, 6):
        box(at(21.0, t, 56.5), (1.2, 3.2, 5.0), lime, rot=(0, 0, -60), ink=0.05)
        box(at(21.7, t + 2, 55.6), (0.2, 1.2, 2.2), mat('#0c0c10'), rot=(0, 0, -60), ink=0)
        cyl(at(21.9, t + 0.9, 57.2), 0.12, 0.3, mat('#ffd860', 8), ink=0.02); point(at(22.6, t + 0.9, 57.2), 120, '#ffc860', 0.2)
    box(at(32.4, 0, 54.5), (0.3, 16, 1.0), navy, rot=(0, 0, -60), ink=0.03)
    for t in range(-7, 8, 2): rod(at(32.4, t, 54.0), at(32.4, t, 55.0), 0.06, navy, ink=0.01)
    # the riot: a Chain Gang and a Turnkey, turning on you
    chain_pair(at(24.6, -1.8, 54.0), rot=30 + 25, s=1.25)
    turnkey(at(24.0, 3.6, 54.0), rot=30 - 20, s=1.0)
    bolter(at(21.9, -5.6, 56.2), rot=30 + 60, s=1.0)                 # the Bolter clinging to the cell wall, about to drop
    player(at(29.4, 0.2, 54.0), rot=210)
    # Big Bertil leaning over the yard wall above them, helm tipped down at you, the cage hand coming over
    b = bertil(at(17.8, 1.0, 59.5), rot=30, s=1.0, lamp=True)
    b.rotation_euler[0] = math.radians(26)
    point(at(19.5, 0.5, 63), 200, '#ffd860', 1)
    rain(at(28, 0, 52.0), 500, 9, 14)
    sun((60, 10, 20), 1.1, '#b8c4d4')
    game_camera(at(36.4, 0.8, 57.6), at(23.0, 0.6, 56.4))

def hushfall_key():
    # dawn in a white sea fog; a line of basalt pillars stepping out to sea, timber bridges between; the fight on a
    # pillar top under a wrapped bell; the Bell Warden on the last and highest pillar, his bell catching the sun
    sky('#eebf86', '#e6ebe8', 1.1)   # no volume: it ate the sky; the fog is in the far pillars' pale values
    INK['w'] = 0.06
    basalt, basalt2, deck, wood = mat('#2e3238'), mat('#3e444a'), mat('#9a6a3a'), mat('#5a3a22')
    cyl((0, 0, -0.5), 500, 1, mat('#6a8e94'), ink=0)
    pillars = [(0, 0, 30, 12), (-34, 40, 32, 9), (24, 52, 36, 8), (-18, 66, 40, 8), (6, 86, 45, 11), (-44, -4, 22, 7), (44, 14, 26, 6), (-56, 84, 30, 8), (52, 90, 34, 7)]
    for i, (x, y, z, r) in enumerate(pillars):
        far = min(1.0, max(0.0, (y - 20) / 75))   # fog: farther pillars paler
        cyl((x, y, z / 2), r, z, mat(['#2e3238', '#4e565c', '#7a8488', '#9aa4a6'][int(far * 3)]), seg=7, r2=r * 0.9, ink=0.12 * (1 - far * 0.6))
        if i: cyl((x, y, z + 0.3), r * 0.92, 0.6, deck, seg=7, ink=0.05)
        if i in (1, 3):
            box((x, y + 2, z + 3), (6, 5, 5), mat('#d8d0c0'), ink=0.06)
            cyl((x, y + 2, z + 7), 6.5, 2.5, mat('#8a2018'), seg=4, r2=0.5, rot=(0, 0, 45), ink=0.06)   # a temple roof
    def bridge(a, b, sag):
        A, B = Vector(a), Vector(b); n = 12
        pts = [A.lerp(B, t / n) - Vector((0, 0, sag * math.sin(math.pi * t / n))) for t in range(n + 1)]
        for p, q in zip(pts, pts[1:]): rod(p, q, 0.5, deck, ink=0.04)
        for sx in (-1, 1):
            off = (B - A).cross(Vector((0, 0, 1))).normalized() * 3 * sx
            for p, q in zip(pts, pts[1:]): rod(p + off + Vector((0, 0, 1.4)), q + off + Vector((0, 0, 1.4)), 0.06, mat('#c8a870'), ink=0)
    bridge((-6, 10, 30.2), (-30, 33, 32.2), 4); bridge((-26, 42, 32.2), (17, 50, 36.2), 5)
    bridge((20, 58, 36.2), (-12, 63, 40.2), 4); bridge((-14, 72, 40.2), (1, 77, 45.2), 2)
    # the bell court on the last pillar, and the Bell Warden there, his bell lit by the sun breaking through
    bell_warden((6, 88, 45.6), rot=0, s=1.0, woken=True)
    point((6, 84, 51), 3000, '#ffd890', 4)
    # the fight pillar: flagstones, a wrapped bell on its post, the Timekeeper and an Echo novice
    F = Vector((0, -2, 30.0))
    cyl((F.x, F.y + 2, F.z + 0.25), 11.4, 0.5, mat('#b8ae98'), seg=7, ink=0.05)
    for sx in (-1, 1): box((F.x + 5.5 + sx * 1.6, F.y + 9, F.z + 2.6), (0.4, 0.4, 5), wood, ink=0.04)
    box((F.x + 5.5, F.y + 9, F.z + 5.1), (3.8, 0.45, 0.45), wood, ink=0.04)
    cyl((F.x + 5.5, F.y + 9, F.z + 3.6), 1.0, 1.7, mat('#c89a3a'), r2=0.6, ink=0.06)
    for k in range(4): torus((F.x + 5.5, F.y + 9, F.z + 3.0 + k * 0.4), 0.95 - k * 0.09, 0.08, mat('#efe6cc'), ink=0.01)
    for k in range(6): box((F.x + 4.2 + k * 0.5, F.y + 9.1, F.z + 4.4), (0.12, 0.02, 0.7), mat('#efe6cc'), ink=0.01)
    timekeeper((F.x - 1.8, F.y + 4.4, F.z + 0.5), rot=-10, s=1.0)
    echo_novice((F.x + 2.4, F.y + 5.6, F.z + 0.5), rot=20, s=1.0)
    player((F.x + 0.2, F.y - 1.0, F.z + 0.5), rot=180)
    sun((70, 0, 175), 2.2, '#ffd8a0')
    sun((40, 0, 20), 0.5, '#b8c8d8')
    game_camera((F.x + 1.2, F.y - 7.8, F.z + 4.9), (F.x + 0.4, F.y + 4, F.z + 2.4))

def lineup():
    INK['w'] = 0.035
    sky('#ffffff', '#ffffff', 0.0)
    sun((50, 0, 30), 4.0, '#ffffff')
    ground = None
    if island == 'mosshorn':
        player((-8.2, 0, 0), rot=10); stagman((-6.4, 0, 0), rot=15, s=1.2); barrelback((-3.6, 0, 0), rot=20, s=1.25)
        capman((-0.2, 0, 0), rot=10); yearling((3.2, 0, 0), rot=-90); hunger((8.6, 0, 0), rot=-70)
        camera((1.0, -40, 3.0), (1.0, 0, 3.0), lens=50, ortho=21.5)
    elif island == 'hushfall':
        player((-8.6, 0, 0), rot=10); echo_novice((-6.6, 0, 0), rot=10); timekeeper((-4.0, 0, 0), rot=10)
        temple_dog((-0.9, 0, 0), rot=60); carillon((2.6, 0, 0), rot=15); bell_warden((7.6, 0, 0), rot=15)
        camera((0.0, -40, 3.0), (0.0, 0, 3.0), lens=50, ortho=21.5)
    else:
        player((-8.2, 0, 0), rot=10); chain_pair((-5.6, 0, 0), rot=10, s=1.25); turnkey((-2.4, 0, 0), rot=15)
        bolter((-0.2, 0, 0), rot=15); trusty((2.6, 0, 0), rot=10); bertil((7.8, 0, 0), rot=15)
        camera((0.6, -40, 3.0), (0.6, 0, 3.0), lens=50, ortho=21.5)

reset()
KEYS = {'mosshorn': mosshorn_key, 'hookrock': hookrock_key, 'hushfall': hushfall_key}
lineup() if what == 'lineup' else KEYS[island]()
W, H = (1600, 900) if what == 'key' else (1800, 640)
render(out, W * pct // 100, H * pct // 100, transparent=(what == 'lineup'))
