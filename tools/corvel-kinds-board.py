# The Anchor Hauler's storyboard (pass 413; docs/story/corvel-foes-freeflow.md): the frames tools/corvel-kinds-frames.cjs
# takes in Corvel's market (docs/story/foes/hauler-board/board-<n>.jpg), each cropped to the fight, captioned with what
# happens and which key answers it, tiled 2 across into docs/story/foes/hauler-board.jpg for the judges.
#   python tools/corvel-kinds-board.py
import os, sys
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'docs', 'story', 'foes', 'hauler-board')
OUT = os.path.join(ROOT, 'docs', 'story', 'foes', 'hauler-board.jpg')
CAPS = [
    ('1', 'A crowd fight: the Anchor Hauler comes in among the dock thugs. No shield: his front is open.'),
    ('2', 'RED sign: he coils the anchor low behind him (Anchor Sweep). Jump it (Space).'),
    ('3', 'The sweep passes under the jump, and bowls over any thug it meets.'),
    ('4', 'RED sign: he hoists the anchor overhead (Drop Anchor). Dodge (Shift), or dodge toward him to vault over.'),
    ('5', 'The flukes bite the planks: 2.2 s while he hauls it free. Strike him, front or back.'),
    ('6', 'BLUE sign: Shoulder Barge, a thug in his way. Counter it (L): the barge has already knocked the thug down.'),
    ('7', 'Countered, he reels open for 2.6 s. The stun (E) staggers him the same way at any time.'),
]
W, H = 640, 360
font = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 19) if sys.platform == 'win32' else ImageFont.load_default()
bold = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 22) if sys.platform == 'win32' else font
def wrap(d, text, width):
    lines, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=font) > width and cur: lines.append(cur); cur = w
        else: cur = t
    return lines + [cur]
tiles = []
for n, cap in CAPS:
    src = os.path.join(ROOT, 'docs', 'scorecard', 'now', 'corvel-kinds-crowd.jpg') if n == '1' else os.path.join(SRC, f'board-{n}.jpg')   # the crowd frame frames the first cell best
    im = Image.open(src).convert('RGB')
    w, h = im.size; im = im.crop((int(w * 0.12), int(h * 0.06), int(w * 0.88), int(h * 0.06) + int(w * 0.76 * 9 / 16))).resize((W, H))
    t = Image.new('RGB', (W, H + 78), (24, 20, 18)); t.paste(im, (0, 0)); d = ImageDraw.Draw(t)
    d.text((10, 8), n, font=bold, fill=(255, 255, 255), stroke_width=3, stroke_fill=(0, 0, 0))
    for i, line in enumerate(wrap(d, cap, W - 20)[:3]): d.text((10, H + 6 + i * 23), line, font=font, fill=(240, 232, 216))
    tiles.append(t)
# the 8th cell: how to read the signs (the game's glows still have today's colours until freeflow's signal pass)
t = Image.new('RGB', (W, H + 78), (24, 20, 18)); d = ImageDraw.Draw(t)
note = ("How to read it: BLUE = counter it (L). RED = it cannot be countered: dodge (Shift) or jump (Space); dodge toward a foe "
        "to vault over him. The wind-up glows on the anchor show the colour. The Hauler carries no shield: every hit lands on him.")
for i, line in enumerate(wrap(d, note, W - 40)): d.text((20, 30 + i * 25), line, font=font, fill=(240, 232, 216))
tiles.append(t)
cols = 2; rows = (len(tiles) + 1) // 2
sheet = Image.new('RGB', (cols * W + (cols + 1) * 8, rows * (H + 78) + (rows + 1) * 8), (10, 10, 10))
for i, t in enumerate(tiles): sheet.paste(t, (8 + (i % cols) * (W + 8), 8 + (i // cols) * (H + 86)))
sheet.save(OUT, quality=86)
print('wrote', OUT)
