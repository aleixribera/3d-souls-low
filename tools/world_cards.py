# The picked look of each character as one image with its one-line description (PLAN S4a), from the colour renders
# `blender -b --factory-startup -P tools/blender/world_figures.py -- --look player,captain` writes:
#   python tools/world_cards.py   -> docs/story/world/<nn>-<subject>.png
# Sky and plank colours are the "Bright and Bold" board's (tools/style-boards/directions.cjs, boardc).
import json, os, re
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tools/blender/out/world'); OUT = os.path.join(ROOT, 'docs/story/world')
fig = open(os.path.join(ROOT, 'tools/blender/world_figures.py'), encoding='utf-8').read()
order = re.findall(r"^  \('(\w+)', '", fig, re.M)
picks = dict(re.findall(r"^  '(\w+)': \('([ABC])'", fig, re.M))
lines = dict(re.findall(r"^  '(\w+)': \('[ABC]', [\"'](.+?)[\"'],\s*$", fig, re.M))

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

for n, subject in enumerate(order):
    if subject not in picks: continue
    fg = Image.open(os.path.join(SRC, f'{subject}-{picks[subject]}-look.png')).convert('RGBA')
    W, H = fg.size; band = 150
    card = Image.new('RGB', (W, H + band))
    top, bot = (0x8e, 0xc4, 0xf0), (0xbf, 0xdc, 0xf4)        # sky to haze
    for y in range(H):
        t = y / H; card.paste(tuple(int(a + (b - a) * t) for a, b in zip(top, bot)), (0, y, W, y + 1))
    card.paste(fg, (0, 0), fg)
    d = ImageDraw.Draw(card); d.rectangle((0, H, W, H + band), fill=(24, 22, 26))
    title, _, rest = lines[subject].partition(': ')
    d.text((28, H + 18), title, font=font(40, True), fill=(0xd9, 0xb5, 0x6b))
    for k, l in enumerate(wrap(d, rest[:1].upper() + rest[1:], font(24), W - 56)[:3]):
        d.text((28, H + 74 + k * 30), l, font=font(24), fill=(236, 232, 224))
    f = os.path.join(OUT, f'{n:02d}-{subject}.png'); card.save(f, optimize=True); print(f)
