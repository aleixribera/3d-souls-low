# Hollis, the Gilded Governor

**Pass 439, a new model and Aurel on him** (PLAN S4b): pass 293's figure was boxes (its judge: flat saturated blocks, the
face a white blob under the turban), so he is sculpted again on `tools/blender/toon_rig.py`, the King's Blade's method
(signed distance fields per colour area, smoothed, decimated; 13.7k triangles): a gaunt governor, a gold mask grown over
the face with a smile too wide and embers in black hollows, a curled gold moustache, a smaller wound turban with a gold
band, a teal jewel and plume, a fan of eleven rounded gold leaves behind his head, an indigo kaftan open on gilded ribs,
bell sleeves with gilt cuffs, a gilt pauldron with the sun, long gold claws on his left hand, curled gold slippers and a
broad kilij swelling near its point. Aurel's rule (`docs/story/aurel-progress.md`: what holds still turns to gold) is on
him: the gilt has climbed him from the feet, his kaftan gold to an uneven line at the knees. The mantle (and the
`bars-1` gap it caused) is gone; the skirts move as cloth (`skirt`). The flask era's punish (the Salute at someone
drinking) is replaced by **Hold Still**: stand still before him (`when: 'still'`, `CONFIG.ai.reactions.still`) and he
points the kilij level at you and sights down it, glides in with a level cut at your neck, and its line hangs and cuts again. Frames:
`docs/bosses/hollis-439/`. Figure judge vs GG Strive: FAIL 3/3 in each of three rounds (last: flat fan spikes, slab pauldrons,
stiff rest pose; BACKLOG). bars-1: Hold Still and Courtesy pass; the Judgement's blade was raised over his head after its tell
hid behind it. Rush: fight 0 36/48, fight 6 15/48 (main 39 and 17), bot numbers left.

**Pass 293, the boss rework** (Aleix, 2026-12-04: "make them scary like the old elden ring bosses"): the Regent's figure
redrawn as STORY.md 7's governor who wanted to be gold and got it, from the world card (`docs/story/world/07-hollis.png`):
the card's white turban, teal plume and jewel, curled moustache, gold kaftan, teal sash and scimitar kept, executed as a
boss: his face a gold mask grown over the skin with a smile too wide and two black hollows with embers in them, his
kaftan open to gilded ribs, the left hand drawn out into long gold claws, a gilt pauldron bearing the sun on the right,
and behind his head a fan of eleven gold-leaf blades, the shape that reads from 20 m (his cuts are gold leaf; so is his
crown). Boss id `hollis` and model id `regentHollis` stay (saves, network); the bones and the weapon bone's frame are the
old ones, so every attack, pose and hitbox holds. Final sheet: `hollis-final.jpg` (`node tools/boss-final.cjs`), clip
`hollis-final.mp4` (a Rush fight, `OPENING=hollis node tools/rush-clip.cjs`). Blind judge (sheet beside the old
Regent, Elden Ring demigods as the bar): new 5/10, old 2/10; its gap: flat saturated blue-and-gold blocks, and the face
reads as a white blob under the turban (BACKLOG). Rush (ONLY=hollis rush-curve, 12 fights): 12/12 in 60 s, in band.

The ninth boss through the system (`system.md`; PLAN item 6, the roster in the order players meet them). Data:
`js/data/bosses/hollis.js` (boss id `hollis`, model `regentHollis`); model: `tools/blender/hollis.py`. Status: pass 143,
the audit, a new string, a parry, the body check, the cel tells and in-between keys, one `bars-1` round (below); awaiting
Aleix's fight.

## Moveset audit (pass 143): restyle, plus a string, a parry and the body check

Against the system's bars (`system.md` section 0), with Aleix's word that some bosses need a rework, not a restyle:
- **8 to 12 attacks of his own: meets.** 11 moves made for him in pass 44 (his own `hollis*` key poses, no move sources,
  Morgott's moves gone, no other boss's names): the Courtesy (answered with an X when hungry), the Salute (sooner at
  someone drinking), Taking Your Measure, the Long Table, the Judgement, the Turning Cloak, Largesse; hungry, the Gilt
  Cracks, Called Home, Ravenous and the Feast.
- **3 or 4 combos: one short in his first phase, fixed in pass 143.** Across the fight there were four strings (Taking
  Your Measure, the Courtesy answered, Ravenous, Called Home), but three of them are hungry only: gracious, every move but
  Taking Your Measure was one cut and its gilt echo. Pass 143 adds **the Pavane**, three measures and the bow's hanging
  line, with a branch (back off after it and the Salute's thrust answers; get behind him and the Turning Cloak does).
- **One or two signature moments a phase: meets.** Gracious: the gilt echo itself (every cut hangs in gold leaf and
  cuts again where it hangs; parry the man, step out of the gilt) and Largesse (gold leaf closing round you where you
  stand off). Hungry: the Gilt Cracks, and Called Home, the hanging line drawn home to him through you.
- **A real phase two: meets.** Past the worst of his hurt the gilt cracks: the echoes hang as embers, a new rule (a
  line called home cuts through the space between it and him), four new moves (the Gilt Cracks, Called Home, Ravenous,
  the Feast) and the Courtesy answered as an X.
- **`noParry` on a quarter at most: missed in phase two, fixed in pass 143.** Gracious 2 of 8 (the Long Table at the
  knees, Largesse); hungry 4 of 12 (those two, the Gilt Cracks, the Feast). The Feast's blade driven into the floor is
  the sword's own blow: now parried, its gilt still stepped out of. Now 2 of 9 and 3 of 13.
- **Every wind-up his own: meets on paper.** The bow with the sword low at his right (the Courtesy), the blade upright
  before his face (the Salute), wound back level at his hip (Measure), a deep coil with the point on the floor (the Long
  Table), both hands high behind his head (the Judgement), the look over his shoulder (the Turning Cloak), the hand
  drawn to his breast (Largesse), the hand offered palm down with the sword trailing behind him (the Pavane); hungry,
  the mask clutched, hunched and looking up, the sword point-down in both hands, the open hand held out. The `bars-1`
  round decides it.
- **The body check: missed, fixed in pass 143.** `node tools/body-check.cjs hollis`: 11 of 30 hits flagged (Ravenous's
  cuts and the Feast stopped dead on the strike, Largesse's gesture carried no weight, Called Home's leap and pull
  ended where they struck). Now 0 of 34.

So he keeps his moves, gains the Pavane, and the Feast is parried; then the look, the animation and the judge.

## Idea

The steward the hunger left to keep Aurel fed when it went over the mountains (STORY.md, part one, chapter 10): gilded,
gracious, cruel. Aurel lays its faces in gold leaf, and so did he, and the gilt remembers what he does with it.
**Fighting him is about the line a cut leaves:** parry the man, step out of the gilt, and know which cut will come
again; past half his strength the gilt cracks and the lines come home to him through you.

## Silhouette

(pass 293) A tall, gaunt governor (1.9x, about 4 m to the plume) in a swelling white turban with a teal jewel and plume,
a fan of gold-leaf blades standing behind his head, a gold kaftan open to gilded ribs, bell sleeves, a teal sash with
long tails, a narrow gilt train torn at the hem, white trousers and curled gold slippers; a broad gilt kilij, curved
and swelling near its point. From 20 m: the fan round his head, the turban and plume, the curved blade.

## Moveset (13 attacks, 14 entries; 5 strings)

| Attack | Tell (his own pose) | Answer | Punishes |
| --- | --- | --- | --- |
| The Courtesy | a bow, the sword low at his right; held | parry the rising cut, step out of its line | rolling early into the echo |
| The Salute | heels together, the blade upright before his face; held | parry the thrust, sidestep its echo | backing straight off |
| Taking Your Measure | the sword wound back level at his hip, eyes over his shoulder | parry, parry, step out | keeping just out of reach |
| The Pavane | his left hand offered palm down, the sword trailing behind his hip | parry three, step out of the bow's line | rolling after the first |
| The Long Table | a deep coil, the point on the floor behind his heel | jump or roll each sweep | standing close |
| The Judgement | both hands high, the blade raised over his head; held | parry on its fall, step out of the echo | rolling early |
| The Turning Cloak | a look over his shoulder | parry or roll | standing behind |
| Largesse | the sword stood on its point, his hand drawn to his breast | leave the gold before his fingers curl | standing off |
| The Gilt Cracks (opener) | the mask clutched in his left hand, doubled over | roll the burst | standing near at the change |
| Hold Still | his sword arm thrust straight out, the kilij level at you, his head bowed to sight down it, his claws held up by his face | parry the glide, step out of its line | standing still |
| Called Home | his open hand held out, palm up, the blade high behind | parry, then get out of the line sideways | standing in line with him |
| Ravenous | hunched low, looking up, the point scraping the floor | parry four, step out | rolling once |
| The Feast | the sword raised point-down in both hands; the leap | parry the blade, leave the gilt round him | keeping your distance |

Strings, every one broken by a counter (PLAN item 3): Taking Your Measure, the Pavane, the Courtesy answered, Ravenous and
Called Home; every cut that hangs is a beat after its own.

## Signature moments

- **Gracious:** the gilt echo, every cut again where it hung; Largesse closing round you.
- **Hungry:** the Gilt Cracks; Called Home, the line drawn through you back to him.

## Phase two

At 55 % the gilt cracks: embers instead of gold, sooner and closer, his lines called home through you, Ravenous, the Feast,
and the Courtesy answered as an X.

## Effects

Gold leaf and the light off it, fire once the gilt cracks (`BOSS_FX.hollis`; the hanging cuts drawn by `js/gilt-echo.js`).
The wind-up's tell sits on the Sword of State's edge near its point (`edgeTell`, pass 143, banded as steel in cel); a
heavy's halo grows there and his gilt keeps its colour. The swing's ribbon is a thin arc at the edge, its head smeared on
the last frames.

## Animation

Key poses per hit (`hollis*` in the data file, blade angles as `pitch`), and in-between keys (pass 143, all `rel`, from
each hit's own poses as the Ringer's): a last hand's breadth of wind, his hips and chest lead while the blade trails and
whips through, his weight goes on after it. Every wind-up reaches its pose fast and then gathers (`outCubic`). Strips
(`STYLE=cel`): `docs/scorecard/now/hollis-*.jpg`; clip `hollis-cel.mp4`.

`bars-1` round (pass 143, 7 strips blind, three of his beside four bosses' already through): every wind-up his own and
told red, but its biggest problem was his: the crimson mantle stood out behind him as a board and covered his body
through the Pavane's turn and bow. A long cloak strip now takes `plumb` (`anim.cloth`, js/animator.js: that share of the
body's forward bend taken back off it, so it hangs down a bowed back) with a lower outward `max` and half the sideways
swing; the Pavane winds only part way round before the turn (rechecked). Left: from the side camera the mantle still
fills the frame for a beat after his first cut, while his back is turned (`BACKLOG.md`).
