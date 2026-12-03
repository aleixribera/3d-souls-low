# The world sheet's cards (PLAN S4a): one image per character with its one-line description, from the renders
# `blender -b --factory-startup -P tools/blender/toon_figures.py` writes (tools/blender/out/world/cast.json).
#   python tools/world_cards.py   -> docs/story/world/<nn>-<name>.png, and two check sheets beside the renders:
#     game-distance.png  every figure at its in-game scale (the player ~150 px tall), for "does it read at the camera?"
#     hands.png          the close-ups of every hand that holds something, for the weapon check
# Sky and plank colours are the "Bright and Bold" board's (tools/style-boards/directions.cjs, boardc).
import json, os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tools/blender/out/world'); OUT = os.path.join(ROOT, 'docs/story/world')
cast = json.load(open(os.path.join(SRC, 'cast.json')))
SKY = ((0x8e, 0xc4, 0xf0), (0xbf, 0xdc, 0xf4))

def font(size, bold=False):
    for f in (('georgiab.ttf' if bold else 'arial.ttf'), 'DejaVuSans.ttf'):
        try: return ImageFont.truetype(f, size)
        except OSError: pass
    return ImageFont.load_default()

def wrap(d, text, f, width):
    out, line = [], ''
    for w in text.split():
        t = (line + ' ' + w).strip()
        if d.textlength(t, font=f) > width and line: out.append(line); line = w
        else: line = t
    return out + [line]

def sky(W, H):
    im = Image.new('RGB', (W, H)); top, bot = SKY
    for y in range(H): im.paste(tuple(int(a + (b - a) * y / H) for a, b in zip(top, bot)), (0, y, W, y + 1))
    return im

def trim(im):
    box = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox(); return im.crop(box)

os.makedirs(OUT, exist_ok=True)
for name, c in cast.items():
    fg = Image.open(os.path.join(SRC, f'{name}-look.png')).convert('RGBA')
    W, H = fg.size; band = 150; card = sky(W, H + band); card.paste(fg, (0, 0), fg)
    d = ImageDraw.Draw(card); d.rectangle((0, H, W, H + band), fill=(24, 22, 26))
    title, _, rest = c['line'].partition(': ')
    d.text((28, H + 18), title, font=font(38 if len(title) < 34 else 32, True), fill=(0xd9, 0xb5, 0x6b))
    for k, l in enumerate(wrap(d, rest[:1].upper() + rest[1:], font(24), W - 56)[:3]):
        d.text((28, H + 70 + k * 30), l, font=font(24), fill=(236, 232, 224))
    f = os.path.join(OUT, f"{c['n']:02d}-{name}.png"); card.save(f, optimize=True); print(f)

# every figure at the game's scale, standing in a row (the player is the yardstick)
figs = []
for name, c in sorted(cast.items(), key=lambda kv: kv[1]['n']):
    im = trim(Image.open(os.path.join(SRC, f'{name}-look.png')).convert('RGBA'))
    hpx = int(150 * c['h'] / 1.55); figs.append((name, im.resize((max(1, int(im.width * hpx / im.height)), hpx), Image.LANCZOS)))
rows = [figs[:8], figs[8:]]; Hrow = max(i.height for _, i in figs) + 30
sheet = sky(max(sum(i.width + 24 for _, i in r) for r in rows) + 24, Hrow * 2)
d = ImageDraw.Draw(sheet)
for ri, r in enumerate(rows):
    x = 24
    for name, im in r:
        sheet.paste(im, (x, (ri + 1) * Hrow - 26 - im.height), im); d.text((x, (ri + 1) * Hrow - 22), name, font=font(14), fill=(20, 20, 30)); x += im.width + 24
sheet.save(os.path.join(SRC, 'game-distance.png')); print(os.path.join(SRC, 'game-distance.png'))

hands = [(n, f) for n in cast for f in sorted(os.listdir(SRC)) if f.startswith(n + '-hand')]
tiles = [Image.open(os.path.join(SRC, f)).convert('RGBA').resize((300, 300)) for _, f in hands]
cols = 6; sheet = sky(cols * 300, ((len(tiles) + cols - 1) // cols) * 320); d = ImageDraw.Draw(sheet)
for i, ((n, f), t) in enumerate(zip(hands, tiles)):
    x, y = (i % cols) * 300, (i // cols) * 320; sheet.paste(t, (x, y), t); d.text((x + 6, y + 302), f[:-4], font=font(14), fill=(20, 20, 30))
sheet.save(os.path.join(SRC, 'hands.png')); print(os.path.join(SRC, 'hands.png'))
