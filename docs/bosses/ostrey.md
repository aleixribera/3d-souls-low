# Old Ostrey, the Harbourmaster

**Pass 317 (the second rework; pass 292's look judged 3/10, "reads as a uniformed NPC"):** a drowned harbourmaster
under a black oilskin cowl, a skull-pale face with two embers for eyes, and a ship's anchor for a bar; his moveset
rebuilt around the lantern as a lure and the anchor's weight. Result for Aleix: `ostrey-final.jpg` here (desktop
left, phone width right; the old look small in the corner). Blind judge, same sheet, old against new: new 6/10, old
3/10; its giveaway: a stocky, short-legged body that reads squat rather than towering (BACKLOG).

Data: `js/data/bosses/ostrey.js` (boss id `ostrey`, model `oldOstrey`); model: `tools/blender/ostrey.py`.

## Idea

The porter who let the Seven through, the night they carried the Ember out (STORY.md, part one, chapter 7). They paid his
toll with a coal of the Ember, and it has burned in his lantern since; he keeps the gate the harder for having opened it
once. **Fighting him is about watching the wrong hand:** the lantern draws your eye, sways, waits; the anchor comes
from the dark. He bars the way low, drops the gate and makes you wait for it, rakes back whoever steps in after a slam,
pins the greedy to the boards and takes his toll, and punishes standing off with coals and a charge. Hurt past bearing,
he opens the lantern.

## Silhouette

(Pass 317) A hunched giant (about 5 m, drawn 2.4x) in a sea-black greatcoat under a ragged two-tier oilskin capelet;
a deep black cowl, peaked and slumped back, its peak jutting over a skull-pale face, two embers burning under it and a
lank grey beard hanging to his chest. The toll chain across his chest hung with big padlocks, and three more chains of
padlocks swinging off his belt. A ship's anchor in his right fist, carried upright beside his head (a ring, and two
great arms curving back to barbed flukes); a dented iron plate with a horn on that shoulder only; the caged lantern,
its star lit, hanging from his left. From 20 m: the cowl's point, the anchor's crown over his head, the lit lantern.

## Moveset (13 attacks)

| Attack | Tell (his own pose) | Answer | Punishes |
| --- | --- | --- | --- |
| The Lure | side-on, the lantern held out ahead and swayed, the anchor low behind his heel; held as long as he likes | parry the rise, not the light | swinging into the wait |
| Bar the Way | crouched, the anchor trailing at his right, the lantern lifted high | parry, or roll through it | standing in front |
| The Gate Drop | upright, the anchor raised plumb overhead, the lantern drawn in; held | parry on its fall | rolling early |
| Slam, then Rake | the anchor raised, slammed; then his weight sinks over the planted shank | parry the slam, roll the rake | stepping in after the slam |
| The Toll (grab) | reared back, the anchor swung up behind his head, the lantern raised | roll it | greed in front of him |
| Shoulder the Gate | head down, both arms forward, the anchor across his chest | step aside or roll | backing off from the Gate Drop |
| Lantern Coals | the lantern swung low and back past his hip | block, sidestep | standing off |
| Lantern Coal | the same, sooner, one coal | sidestep | drinking at range |
| Butt of the Bar | a look over his right shoulder | parry or roll | standing behind |
| The Lantern Opened (opener) | the lantern held up overhead, his face turned up to it | roll, then jump or roll the ring | standing near at the change |
| The Lantern Flail | the lantern let out at arm's length, his body wound round | leave its circle; mind the fires it spills | hugging his sides |
| The Ember's Breath | the lantern drawn in to his chest, his head bowed over it | get to his side or back | standing before him |
| The Burning Drop | a deep crouch, the anchor plumb and the lantern swung back; the leap | roll, then the ring | keeping your distance |

Pass 317 cut the Bar Drive, Three Knocks, the Lantern Swing, Low, Then High and Ember Rain: thrusts, triple chops,
two-height sweeps and coal fans every other boss has a version of. Strings: the Lure can run into Slam, then Rake; Bar
the Way into the Toll; the Coals into Shoulder the Gate; the Gate Drop breaks into Shoulder the Gate if you back off.
Timing varies on purpose: the Lure's hold (0.35-1.3 s), the Gate Drop's (0.4-1.1 s), the Rake's still second beat.

## Signature moments

- **The porter:** the Lure (the light held out and swayed, the anchor from the dark) and the Toll (pinned under the
  shank, the lantern lowered to your face). The Gate Drop, held; back off and it becomes Shoulder the Gate.
- **The lantern opened:** the Lantern Opened, the fire out of the Seven's coal; the Flail, whirled round him, leaving
  fire on the boards; the Ember's Breath across his front.

## Phase two

At 55 % he opens the lantern: he burns, comes sooner and closer, and the fire moves come. The anchor's moves stay.

## Effects

Iron on iron and coals from his lantern (`BOSS_FX.ostrey`, element steel); fire once the lantern is open (`burn` glow
slots drawn only while he burns). The wind-up's tell sits on the anchor's crown (`edgeTell`, slot `barHead`); a lantern
blow (`tell: 'lantern'`) glows at the lantern instead. The Flail's fires: `fire` on its first hit (`CONFIG.groundFire`).

## Animation

Key poses per hit (`ostrey*` in the data file), in-between keys all `rel`: his hips or chest lead, the anchor or lantern
trails a beat behind, and after a blow into the floor his weight sinks on (`barDown`, `sinkOn`). The Lure's wind-up
sways the light out and back; the Rake straightens his back before the anchor scrapes in; the Flail rises to let the
lantern round and drops into the backhand. `node tools/body-check.cjs ostrey`: 23 hits, 0 flagged.
