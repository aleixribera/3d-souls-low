# python tools/island-boards/compose.py <mosshorn|hookrock|hushfall> <renders dir> <out dir>
# Lays out an island's style board (key view, palette, silhouettes, colour line-up) and draws its level map
# (top-down route and side profile) from the data below. Renders come from board.py.
import sys, os, math
from PIL import Image, ImageDraw, ImageFont

FONT = 'C:/Windows/Fonts/georgia.ttf'; FONTB = 'C:/Windows/Fonts/georgiab.ttf'
def font(n, b=False):
    try: return ImageFont.truetype(FONTB if b else FONT, n)
    except OSError: return ImageFont.truetype('C:/Windows/Fonts/arial.ttf', n)

ISLANDS = {
  'mosshorn': dict(
    name='Mosshorn', bg='#0b1a20', ink='#e8f4ee', dim='#8ab0a8', cp='#5af0e0', sil='#cfd6d4', band='#7aa8a0',
    side='Side view: down into the sinkhole', down=True,
    # colours from the game's Hunger (docs/islands/mosshorn/boss/, pass 367): rust hide, yellow eyes, lime moss
    palette=[('#061018', 'night canopy'), ('#1e3a3a', 'sinkhole rock'), ('#5af0e0', 'glow-cap'), ('#ff5ac8', 'spore bloom'),
             ('#7a3418', 'the Hunger\'s rust hide'), ('#2a1c18', 'its black quills'), ('#eadcc0', 'bone'),
             ('#ffd400', 'its yellow eyes'), ('#6ad03a', 'moss on its tines'), ('#a8402e', 'lost crew\'s coats')],
    figs=[(-8.2, 'You 1.55 m'), (-6.4, 'Crew 2.3 m'), (-3.6, 'Barrelback 2.6 m'), (-0.2, 'Capman 2.8 m'),
          (3.2, 'Yearling 2.8 m'), (8.6, 'The Antlered Hunger 5 m')], camx=1.0, ortho=21.5,
    # route: (x, y) in a 0..1 square, depth m below the rim, label, foes, kind
    route=[(0.50, 0.97, 0, 'Rim landing: Crew', 1, 'fight'), (0.22, 0.88, 4, 'Hat Hill: Crew + Capman', 2, 'fight'),
           (0.08, 0.62, 14, 'Cap bridges: Barrelback', 1, 'fight'), (0.14, 0.34, 22, 'Cap bridges: 2 Crew', 2, 'fight'),
           (0.34, 0.12, 20, 'The Hanging Wreck: Yearling', 1, 'elite'), (0.40, 0.24, 42, 'Wreck falls: Checkpoint 1', 0, 'cp'),
           (0.62, 0.10, 46, 'Root Stair: Barrelback', 1, 'fight'), (0.86, 0.26, 52, 'Root hollow: Crew + Barrelback', 2, 'fight'),
           (0.92, 0.52, 55, 'Glow grotto: Capman', 1, 'fight'),
           (0.80, 0.76, 58, 'Spore Fen: Crew', 1, 'fight'), (0.58, 0.80, 60, 'Spore Fen: Crew, Capman, Barrelback', 3, 'fight'),
           (0.34, 0.70, 60, 'Fen pools: 2 Barrelbacks', 2, 'fight'), (0.28, 0.48, 60, 'Temple steps: 2 Crew', 2, 'fight'),
           (0.36, 0.40, 60, 'Checkpoint 2', 0, 'cp'), (0.52, 0.46, 61, 'The flooded nave: the Hunger', 0, 'boss')],
    sets=[(0.62, 0.96, 'It crosses below you'), (0.44, 0.17, 'Wreck drops 20 m'), (0.96, 0.36, 'It drags a crewman off'),
          (0.68, 0.70, 'Lights go out')],
    arena='Arena: the flooded nave, 52 x 26 m, long, pillared, knee-deep', shape='hole'),
  'hookrock': dict(
    name='Hook Rock', bg='#1c2028', ink='#e8eaee', dim='#8a929e', cp='#ffd860', sil='#b8bcc4', band='#4a525e',
    side='Side view: up round the sea stack', down=False,
    # Bertil as pass 358's model draws him (docs/islands/hookrock/boss/, pass 367): slate, rust, fur, lamp orange
    palette=[('#3a424c', 'storm at noon'), ('#c4c4bc', 'wet whitewash'), ('#7a7e7c', 'wet flagstones'), ('#1a3038', 'black sea'),
             ('#3c4456', 'his slate, warders too'), ('#a8442a', 'his rust leathers'), ('#8a6a48', 'his fur hump'),
             ('#ff8a2a', 'his eyes, the lamps'), ('#f4f0e6', 'convict stripes'), ('#24262c', 'iron, stripes')],
    figs=[(-8.2, 'You 1.55 m'), (-5.6, 'Chain Gang (two) 2.3 m'), (-2.4, 'Turnkey 2.4 m'), (-0.2, 'Bolter 2.3 m'),
          (2.6, 'The Trusty 2.9 m'), (7.8, 'Big Bertil 5 m')], camx=0.6, ortho=21.5,
    route=[(0.50, 0.92, 0, 'Deep Cells: Bolter', 1, 'fight'), (0.80, 0.78, 2, 'Flood Hall riot: Chain Gang v Turnkey', 2, 'fight'),
           (0.93, 0.50, 8, 'Seaward Stair: Turnkey', 1, 'fight'),
           (0.80, 0.18, 16, 'Gallery One riot: Bolter v Chain Gang', 2, 'fight'), (0.50, 0.08, 20, 'Gallery One: Bolter', 1, 'fight'),
           (0.20, 0.18, 24, 'Laundry Gallery: the Trusty', 1, 'elite'), (0.10, 0.40, 26, 'Checkpoint 1', 0, 'cp'),
           (0.14, 0.62, 30, 'Mess Hall riot: Chain Gang v Turnkey', 2, 'fight'), (0.30, 0.80, 34, 'Mess Hall: Chain Gang', 1, 'fight'),
           (0.56, 0.86, 38, 'Gale Walls riot: Turnkey v 2 Bolters', 3, 'fight'), (0.76, 0.66, 42, 'Gale Walls riot: Bolter v Turnkey', 2, 'fight'),
           (0.74, 0.40, 47, 'Wall walk: Bolter', 1, 'fight'), (0.58, 0.28, 51, 'Lighthouse stair: 2 Turnkeys', 2, 'fight'),
           (0.36, 0.30, 54, 'Lighthouse riot: Chain Gang v Bolter', 2, 'fight'), (0.32, 0.46, 56, 'Checkpoint 2: lamp room', 0, 'cp'),
           (0.52, 0.52, 60, 'The yard: Big Bertil', 0, 'boss')],
    sets=[(0.97, 0.36, 'Hand sweeps the stair'), (0.06, 0.24, 'Roof torn off'), (0.88, 0.80, 'Hand sweeps the walls'),
          (0.62, 0.96, 'His hand drops you in')],
    arena='Arena: the yard, 36 x 28 m, lopsided, the lighthouse biting in', shape='stack'),
  'hushfall': dict(
    name='Hushfall', bg='#20262a', ink='#f2eee6', dim='#9aa6a8', cp='#e8b860', sil='#dfe4e2', band='#8a9ea2',
    side='Side view: low over the sea, pillar by pillar, then up one wall', down=False,
    # the Bell Warden as the game draws him (docs/islands/hushfall/boss/, pass 367)
    palette=[('#e6ebe8', 'sea fog'), ('#eebf86', 'dawn'), ('#2e3238', 'wet basalt'), ('#9a6a3a', 'bridge timber'),
             ('#8a2018', 'monks\' rust robes'), ('#4e5a2a', 'verdigris skin'), ('#c89a3a', 'bell bronze'),
             ('#e8b860', 'gold rope'), ('#d8ffe8', 'cold eyes, woken bells'), ('#4a8a6a', 'temple-dog bronze')],
    figs=[(-8.6, 'You 1.55 m'), (-6.6, 'Echo 2.4 m'), (-4.0, 'Timekeeper 2.6 m'), (-0.9, 'Temple Dog 2.3 m'),
          (2.6, 'The Carillon 3.2 m'), (7.6, 'The Bell Warden 4.4 m')], camx=0.0, ortho=21.5,
    # height m above the sea
    route=[(0.50, 0.95, 4, 'Shore stair: Echo', 1, 'fight'), (0.30, 0.86, 8, 'Gate pillar: 2 Temple Dogs', 2, 'fight'),
           (0.16, 0.70, 10, 'Lantern pillar: Timekeeper + Echo', 2, 'fight'), (0.32, 0.56, 12, 'Novices\' cells: Timekeeper', 1, 'fight'),
           (0.56, 0.62, 6, 'Long bridge: 2 Temple Dogs (a chase)', 2, 'fight'),
           (0.78, 0.52, 14, 'The Belfry Rock: the Carillon', 1, 'elite'), (0.84, 0.40, 14, 'Checkpoint 1', 0, 'cp'),
           (0.70, 0.30, 12, 'Kitchen pillar: Timekeeper + 2 Echoes', 3, 'fight'), (0.48, 0.34, 10, 'Sleeping hall: Echo (asleep)', 1, 'fight'),
           (0.28, 0.30, 8, 'Twin bridges: 2 Temple Dogs', 2, 'fight'), (0.18, 0.16, 30, 'Scriptorium: Timekeeper + Echo', 2, 'fight'),
           (0.38, 0.10, 46, 'Bell stair: Timekeeper', 1, 'fight'), (0.56, 0.12, 56, 'Last gate: Echo + Temple Dog', 2, 'fight'),
           (0.66, 0.14, 58, 'Checkpoint 2', 0, 'cp'), (0.80, 0.10, 60, 'The bell court: the Bell Warden', 0, 'boss')],
    sets=[(0.40, 0.98, 'Fog parts: the court far out'), (0.70, 0.70, 'A bridge drops behind you'),
          (0.88, 0.60, 'His bells fall in the sea'), (0.22, 0.38, 'A bell rolls down the bridge'), (0.76, 0.04, 'Sun breaks the fog')],
    arena='Arena: the bell court, 24 x 20 m, the smallest, open on the sea', shape='pillars'),
}

def palette_panel(D, W, H):
    im = Image.new('RGB', (W, H), D['bg']); d = ImageDraw.Draw(im)
    d.text((36, 26), D['name'], font=font(54, True), fill=D['ink'])
    n = len(D['palette']); rows = (n + 1) // 2; top = 120; sh = (H - top - 30) // rows; sw = (W - 36 * 3) // 2
    for i, (c, label) in enumerate(D['palette']):
        x = 36 + (i % 2) * (sw + 36); y = top + (i // 2) * sh
        d.rectangle([x, y, x + sw, y + sh - 46], fill=c, outline=D['ink'], width=3)
        d.text((x, y + sh - 40), f'{label}  {c}', font=font(20), fill=D['ink'])
    return im

def board(key, D, rdir, out):
    kv = Image.open(os.path.join(rdir, f'{key}-key.png')).convert('RGB').resize((1280, 720), Image.LANCZOS)
    lu = Image.open(os.path.join(rdir, f'{key}-lineup.png')).convert('RGBA')
    W = 1920; scale = W / lu.width; lu = lu.resize((W, int(lu.height * scale)), Image.LANCZOS)
    alpha = lu.split()[3]
    bbox = alpha.getbbox(); top = max(0, bbox[1] - 20); lu = lu.crop((0, top, W, lu.height)); alpha = alpha.crop((0, top, W, alpha.height))
    sil = Image.new('RGBA', lu.size, (0, 0, 0, 0)); sil.paste(Image.new('RGBA', lu.size, '#0a0a10'), (0, 0), alpha)
    lh = lu.height; H = 720 + lh + lh + 70
    im = Image.new('RGB', (W, H), D['bg'])
    im.paste(kv, (0, 0)); im.paste(palette_panel(D, 640, 720), (1280, 0))
    sil_band = Image.new('RGB', (W, lh), D['sil']); sil_band.paste(sil, (0, 0), sil)
    im.paste(sil_band, (0, 720))
    col_band = Image.new('RGB', (W, lh), D['band']); col_band.paste(lu, (0, 0), lu)
    im.paste(col_band, (0, 720 + lh))
    d = ImageDraw.Draw(im)
    for x, label in D['figs']:
        px = int((x - D['camx']) / D['ortho'] * W + W / 2)
        tw = d.textlength(label, font=font(24))
        d.text((px - tw / 2, 720 + 2 * lh + 18), label, font=font(24), fill=D['ink'])
    im.save(out, quality=90); print('wrote', out)

def level_map(key, D, out):
    W, H = 1600, 1290; im = Image.new('RGB', (W, H), D['bg']); d = ImageDraw.Draw(im)
    S = 860; ox, oy = 80, 110
    def P(x, y): return (ox + x * S, oy + y * S)
    d.text((60, 30), f'{D["name"]}: the route', font=font(46, True), fill=D['ink'])
    cx, cy = P(0.5, 0.5)
    if D['shape'] == 'hole':
        d.ellipse([P(0.0, 0.0), P(1.0, 1.0)], fill='#16323a', outline=D['ink'], width=4)       # the rim
        for r, c in ((0.42, '#123038'), (0.3, '#0f2a30'), (0.18, '#0c4048')):
            d.ellipse([P(0.5 - r, 0.5 - r), P(0.5 + r, 0.5 + r)], fill=c)
        d.rectangle([P(0.42, 0.40), P(0.62, 0.56)], fill='#7a8a7a', outline=D['ink'], width=3)   # the temple, at the bottom
        d.text(P(0.45, 0.50), 'temple', font=font(20), fill='#0b1a20')
    elif D['shape'] == 'pillars':
        d.rectangle([P(-0.04, -0.04), P(1.04, 1.04)], fill='#4a6a72')                          # sea under fog
        d.polygon([P(0.3, 1.04), P(0.7, 1.04), P(0.62, 0.97), P(0.38, 0.97)], fill='#5a5048', outline=D['ink'])   # the shore
        import random as _r; _r.seed(3)
        for x, y, *_ in D['route']:                                                            # a basalt pillar under each place
            r = 0.05 + _r.random() * 0.03
            d.polygon([(P(x, y)[0] + r * S * math.cos(k / 7 * math.tau + 0.3), P(x, y)[1] + r * S * math.sin(k / 7 * math.tau + 0.3)) for k in range(7)],
                      fill='#2e3238', outline=D['ink'])
    else:
        d.ellipse([P(-0.04, -0.04), P(1.04, 1.04)], fill='#2a5a6a')                             # sea
        d.ellipse([P(0.03, 0.03), P(0.97, 0.97)], fill='#8a8478', outline=D['ink'], width=4)    # the stack's foot
        for r in (0.4, 0.33, 0.26):
            d.ellipse([P(0.5 - r, 0.5 - r), P(0.5 + r, 0.5 + r)], outline='#f4f0e6', width=10)   # gallery rings
        d.ellipse([P(0.36, 0.36), P(0.64, 0.64)], fill='#f4f0e6', outline=D['ink'], width=4)    # the yard
        d.ellipse([P(0.26, 0.4), P(0.33, 0.47)], fill='#ffd860', outline=D['ink'], width=3)    # lighthouse
    pts = [P(x, y) for x, y, *_ in D['route']]
    for a, b in zip(pts, pts[1:]): d.line([a, b], fill='#000000', width=14); d.line([a, b], fill='#f2c45a', width=8)
    n = 0
    for (x, y, depth, label, foes, kind), p in zip(D['route'], pts):
        if kind == 'cp':
            d.polygon([(p[0], p[1] - 20), (p[0] + 17, p[1]), (p[0], p[1] + 20), (p[0] - 17, p[1])], fill=D['cp'], outline='#000000')
        elif kind == 'boss':
            d.ellipse([p[0] - 30, p[1] - 30, p[0] + 30, p[1] + 30], fill='#d23a2a', outline='#000000', width=4)
            d.text((p[0] - 9, p[1] - 17), 'B', font=font(30, True), fill='#ffffff')
        else:
            n += 1; r = 16 + 6 * foes
            d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill='#ff5ac8' if kind == 'elite' else '#ffffff', outline='#000000', width=3)
            t = str(n); tw = d.textlength(t, font=font(24, True)); d.text((p[0] - tw / 2, p[1] - 14), t, font=font(24, True), fill='#000000')
    for x, y, label in D['sets']:
        p = P(x, y); d.text((p[0] - 8, p[1] - 22), '!', font=font(40, True), fill='#ff5a2a')
    # the legend, in route order
    lx, ly = 1000, 120; n = 0
    for x, y, depth, label, foes, kind in D['route']:
        if kind == 'fight' or kind == 'elite':
            n += 1; tag = f'{n}. {label}: {foes} foe{"s" if foes > 1 else ""}' + (' (elite)' if kind == 'elite' else '')
        elif kind == 'cp': tag = f'   {label}'
        else: tag = f'   {label}'
        d.text((lx, ly), tag.replace(' (elite) (elite)', ' (elite)').replace(' (elite): 1 foe (elite)', ' (elite)'), font=font(22), fill=D['ink'] if kind != 'cp' else D['dim'])
        ly += 34
    ly += 14
    d.text((lx, ly), 'Set pieces (!):', font=font(22, True), fill=D['ink']); ly += 32
    for x, y, label in D['sets']: d.text((lx, ly), '- ' + label, font=font(22), fill=D['ink']); ly += 30
    fights = sum(1 for r in D['route'] if r[5] in ('fight', 'elite')); foes = sum(r[4] for r in D['route'])
    ly += 14; d.text((lx, ly), f'{fights} fights, {foes} foes (Corvel: 9 fights, 15 foes)', font=font(22, True), fill=D['ink'])
    # side profile: height along the route
    top, bot, L, R_ = 1090, 1260, 60, 1540
    d.text((L, top - 52), D['side'], font=font(28, True), fill=D['ink'])
    d.rectangle([L, top, R_, bot], outline=D['ink'], width=2)
    seg = [math.dist(a, b) for a, b in zip(pts, pts[1:])]; tot = sum(seg); acc = [0]
    for s_ in seg: acc.append(acc[-1] + s_)
    mx = max(r[2] for r in D['route']) or 1
    def Y(depth): return (top + 12 + (bot - top - 24) * depth / mx) if D['down'] else (bot - 12 - (bot - top - 24) * depth / mx)
    prof = [(L + (R_ - L) * a / tot, Y(r[2])) for a, r in zip(acc, D['route'])]
    d.line(prof, fill='#f2c45a', width=6)
    for (x, y), r in zip(prof, D['route']):
        c = {'cp': D['cp'], 'boss': '#d23a2a', 'elite': '#ff5ac8'}.get(r[5], '#ffffff')
        d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=c, outline='#000000', width=2)
    d.text((R_ - 140 if D['down'] else L + 12, top + 8), f'{mx} m {"down" if D["down"] else "up"}', font=font(20), fill=D['dim'])
    im.save(out, quality=90); print('wrote', out)

if __name__ == '__main__':
    key, rdir, odir = sys.argv[1:4]; D = ISLANDS[key]; os.makedirs(odir, exist_ok=True)
    level_map(key, D, os.path.join(odir, 'map.jpg'))
    if os.path.exists(os.path.join(rdir, f'{key}-lineup.png')): board(key, D, rdir, os.path.join(odir, 'style-board.jpg'))
