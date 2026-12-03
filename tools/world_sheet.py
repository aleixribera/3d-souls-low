# Lays out the world block-outs (tools/blender/world_blockouts.py) as one sheet per subject:
#   python tools/world_sheet.py            -> docs/story/world/blockouts/<nn>-<subject>.png
# Each sheet: the subject's title, then its 2-3 directions side by side, each with its letter, height and one line.
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
man = json.load(open(os.path.join(ROOT, 'tools/blender/out/world/manifest.json')))
out = os.path.join(ROOT, 'docs/story/world/blockouts'); os.makedirs(out, exist_ok=True)

def font(size, bold=False):
    for f in (('arialbd.ttf' if bold else 'arial.ttf'), 'DejaVuSans.ttf'):
        try: return ImageFont.truetype(f, size)
        except OSError: pass
    return ImageFont.load_default()

def wrap(d, text, f, width):
    lines, line = [], ''
    for w in text.split():
        t = (line + ' ' + w).strip()
        if d.textlength(t, font=f) > width and line: lines.append(line); line = w
        else: line = t
    return lines + [line]

only = set(sys.argv[1:])
for n, (subject, info) in enumerate(man.items()):
    if only and subject not in only: continue
    ims = [Image.open(os.path.join(ROOT, d['file'])).convert('RGB') for d in info['dirs']]
    w, h = ims[0].size; pad = 12; cap = 74; top = 46
    sheet = Image.new('RGB', (pad + len(ims) * (w + pad), top + h + cap + pad), (24, 24, 26))
    d = ImageDraw.Draw(sheet); ft, fl, fs = font(22, True), font(18, True), font(13)
    d.text((pad, 12), info['title'], font=ft, fill=(240, 240, 240))
    note = 'grey figure: 1.75 m, for scale' if subject != 'player' else ''
    if note: d.text((sheet.width - pad - d.textlength(note, font=fs), 18), note, font=fs, fill=(170, 170, 170))
    for i, (im, dd) in enumerate(zip(ims, info['dirs'])):
        x = pad + i * (w + pad); sheet.paste(im, (x, top))
        d.text((x + 8, top + 6), dd['dir'], font=font(26, True), fill=(255, 255, 255))
        d.text((x + w - 60, top + 10), f"{dd['h']:.1f} m", font=fs, fill=(230, 230, 230))
        for k, line in enumerate(wrap(d, dd['label'], fs, w - 4)[:4]):
            d.text((x + 2, top + h + 6 + k * 16), line, font=fs, fill=(215, 215, 215))
    f = os.path.join(out, f'{n:02d}-{subject}.png'); sheet.save(f, optimize=True); print(f)
