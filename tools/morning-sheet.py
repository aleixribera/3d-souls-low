# The morning sheet (pass 350): game frames tiled 3 across, each with a short plain caption under it.
#   python tools/morning-sheet.py <out.jpg> <frame.jpg> "<caption>" [<frame.jpg> "<caption>" ...]
# A frame may carry a crop as <path>@x,y,w,h (in its own pixels); every tile is 640x360.
import sys
from PIL import Image, ImageDraw, ImageFont

out, rest = sys.argv[1], sys.argv[2:]
pairs = list(zip(rest[0::2], rest[1::2]))
TW, TH, CAP, PAD, COLS = 640, 360, 44, 8, 3
rows = (len(pairs) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * TW + (COLS + 1) * PAD, rows * (TH + CAP) + (rows + 1) * PAD), (18, 16, 15))
try:
    font = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 21)
except OSError:
    font = ImageFont.load_default()
d = ImageDraw.Draw(sheet)
for i, (spec, caption) in enumerate(pairs):
    path, _, crop = spec.partition('@')
    im = Image.open(path).convert('RGB')
    if crop:
        x, y, w, h = map(int, crop.split(','))
        im = im.crop((x, y, x + w, y + h))
    im = im.resize((TW, TH), Image.LANCZOS)
    cx, cy = PAD + (i % COLS) * (TW + PAD), PAD + (i // COLS) * (TH + CAP + PAD)
    sheet.paste(im, (cx, cy))
    d.text((cx + 4, cy + TH + 9), caption, font=font, fill=(236, 228, 214))
sheet.save(out, quality=88)
print(out, sheet.size)
