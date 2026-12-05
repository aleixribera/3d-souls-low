# python tools/island-boards/compose.py <mosshorn|hookrock> <renders dir> <out dir>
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
    name='Mosshorn', bg='#0b1a20', ink='#e8f4ee', dim='#8ab0a8',
    palette=[('#061018', 'night canopy'), ('#1e3a3a', 'sinkhole rock'), ('#3e7a46', 'moss'), ('#5af0e0', 'glow-cap'),
             ('#ff5ac8', 'spore bloom'), ('#c8ff5a', 'lime cap'), ('#4a3426', 'stag hide'), ('#ece2c8', 'bone'),
             ('#ffb43a', 'the Hunger\'s eyes'), ('#a8402e', 'lost crew\'s coats')],
    figs=[(-7.0, 'You 1.55 m'), (-5.0, 'Antlered Crew 2.3 m'), (-1.8, 'Barrelback 2.6 m'), (2.4, 'The Yearling 2.8 m'),
          (8.6, 'The Antlered Hunger 5 m')], camx=2.0,
    # route: (x, y) in a 0..1 square, depth m below the rim, label, foes, kind
    route=[(0.50, 0.97, 0, 'Rim landing', 1, 'fight'), (0.30, 0.90, 4, 'Hat Hill', 2, 'fight'),
           (0.20, 0.70, 14, 'Cap bridges', 1, 'fight'), (0.42, 0.60, 22, 'Cap bridges', 2, 'fight'),
           (0.52, 0.62, 24, 'Checkpoint 1', 0, 'cp'),
           (0.60, 0.44, 20, 'The Hanging Wreck (elite)', 1, 'elite'), (0.55, 0.40, 42, 'Wreck falls: Checkpoint 2', 0, 'cp'),
           (0.78, 0.30, 46, 'Root Stair', 1, 'fight'), (0.84, 0.52, 52, 'Root hollow', 2, 'fight'),
           (0.74, 0.72, 58, 'Spore Fen', 1, 'fight'), (0.52, 0.80, 60, 'Spore Fen', 3, 'fight'),
           (0.30, 0.62, 60, 'Fen pools', 2, 'fight'), (0.34, 0.40, 60, 'Temple steps', 2, 'fight'),
           (0.42, 0.33, 60, 'Checkpoint 3', 0, 'cp'), (0.50, 0.22, 61, 'The flooded nave: the Hunger', 0, 'boss')],
    sets=[(0.62, 0.86, 'It crosses below you'), (0.47, 0.52, 'Wreck drops 20 m'), (0.86, 0.40, 'It drags a crewman off'),
          (0.20, 0.50, 'Lights go out'),],
    shape='hole'),
  'hookrock': dict(
    name='Hook Rock', bg='#1c2028', ink='#e8eaee', dim='#8a929e',
    palette=[('#3a424c', 'storm at noon'), ('#8a949e', 'cloud break'), ('#c4c4bc', 'wet whitewash'), ('#7a7e7c', 'wet flagstones'),
             ('#1a3038', 'black sea'), ('#1e2a52', 'warders\' navy'), ('#e8642a', 'convict stripes'), ('#ffd860', 'lamp'),
             ('#2a2c30', 'iron'), ('#e6d2c0', 'Bertil\'s hands')],
    figs=[(-7.0, 'You 1.55 m'), (-4.2, 'Chain Gang (two) 2.3 m'), (-0.9, 'Turnkey 2.4 m'), (2.0, 'The Trusty 2.9 m'),
          (7.8, 'Big Bertil 5 m')], camx=1.6,
    route=[(0.50, 0.92, 0, 'Deep Cells (your cell)', 1, 'fight'), (0.80, 0.78, 2, 'Flood Hall: riot', 2, 'fight'),
           (0.93, 0.50, 8, 'Seaward Stair', 1, 'fight'), (0.86, 0.26, 12, 'Checkpoint 1', 0, 'cp'),
           (0.66, 0.10, 16, 'Gallery One', 2, 'fight'), (0.34, 0.10, 20, 'Gallery One', 1, 'fight'),
           (0.14, 0.30, 24, 'Laundry Gallery (elite)', 1, 'elite'), (0.10, 0.52, 26, 'Checkpoint 2', 0, 'cp'),
           (0.20, 0.74, 30, 'Mess Hall: riot', 2, 'fight'), (0.40, 0.84, 34, 'Mess Hall', 1, 'fight'),
           (0.66, 0.78, 38, 'Gale Walls', 3, 'fight'), (0.78, 0.56, 42, 'Gale Walls', 2, 'fight'),
           (0.72, 0.34, 47, 'Wall walk', 1, 'fight'), (0.56, 0.26, 51, 'Lighthouse stair', 2, 'fight'),
           (0.40, 0.30, 54, 'Lighthouse stair', 2, 'fight'), (0.36, 0.44, 56, 'Checkpoint 3: lamp room', 0, 'cp'),
           (0.50, 0.50, 60, 'The yard: Big Bertil', 0, 'boss')],
    sets=[(0.97, 0.38, 'Hand sweeps the stair'), (0.06, 0.40, 'Roof torn off'), (0.86, 0.66, 'Hand sweeps the walls'),
          (0.66, 0.92, 'His hand drops you in')],
    shape='stack'),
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
    sil_band = Image.new('RGB', (W, lh), '#cfd6d4' if key == 'mosshorn' else '#b8bcc4'); sil_band.paste(sil, (0, 0), sil)
    im.paste(sil_band, (0, 720))
    col_band = Image.new('RGB', (W, lh), '#7aa8a0' if key == 'mosshorn' else '#4a525e'); col_band.paste(lu, (0, 0), lu)
    im.paste(col_band, (0, 720 + lh))
    d = ImageDraw.Draw(im)
    for x, label in D['figs']:
        px = int((x - D['camx']) / 20.5 * W + W / 2)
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
        d.rectangle([P(0.42, 0.14), P(0.58, 0.28)], fill='#7a8a7a', outline=D['ink'], width=3)   # the temple
        d.text(P(0.43, 0.15), 'temple', font=font(20), fill='#0b1a20')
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
            d.polygon([(p[0], p[1] - 20), (p[0] + 17, p[1]), (p[0], p[1] + 20), (p[0] - 17, p[1])], fill='#5af0e0' if key == 'mosshorn' else '#2a6ad0', outline='#000000')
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
    d.text((L, top - 52), 'Side view: ' + ('down into the sinkhole' if key == 'mosshorn' else 'up round the sea stack'), font=font(28, True), fill=D['ink'])
    d.rectangle([L, top, R_, bot], outline=D['ink'], width=2)
    seg = [math.dist(a, b) for a, b in zip(pts, pts[1:])]; tot = sum(seg); acc = [0]
    for s_ in seg: acc.append(acc[-1] + s_)
    mx = max(r[2] for r in D['route']) or 1
    def Y(depth): return (top + 12 + (bot - top - 24) * depth / mx) if key == 'mosshorn' else (bot - 12 - (bot - top - 24) * depth / mx)
    prof = [(L + (R_ - L) * a / tot, Y(r[2])) for a, r in zip(acc, D['route'])]
    d.line(prof, fill='#f2c45a', width=6)
    for (x, y), r in zip(prof, D['route']):
        c = {'cp': '#5af0e0' if key == 'mosshorn' else '#2a6ad0', 'boss': '#d23a2a', 'elite': '#ff5ac8'}.get(r[5], '#ffffff')
        d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=c, outline='#000000', width=2)
    d.text((R_ - 140 if key == 'mosshorn' else L + 12, top + 8), f'{mx} m {"down" if key == "mosshorn" else "up"}', font=font(20), fill=D['dim'])
    im.save(out, quality=90); print('wrote', out)

if __name__ == '__main__':
    key, rdir, odir = sys.argv[1:4]; D = ISLANDS[key]; os.makedirs(odir, exist_ok=True)
    level_map(key, D, os.path.join(odir, 'map.jpg'))
    if os.path.exists(os.path.join(rdir, f'{key}-lineup.png')): board(key, D, rdir, os.path.join(odir, 'style-board.jpg'))
