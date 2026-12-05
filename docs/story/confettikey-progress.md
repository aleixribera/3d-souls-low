# Confetti Key: plan and progress (Oswin's island)

STORY.md 10: the carnival town of floats, stilt-walkers and paper giants, the parade that never ends; Oswin, the
Carnival King, crowned himself again on its parade stage. Tier 4 (STORY "The order": "falls rise; the floor starts to
fight"). This file is the island's plan (pass 440) and its build log, kept current by each pass on it (PLAN S5,
`docs/story/island-recipe.md`).

## The big idea: the parade passes

**Every fight on Confetti Key is a procession on its way to the king's stage, and it does not stop for you.** When you
reach a square, a parade is already crossing it toward the far arch. Its paraders march on at their own pace; one
fights you only while you are on him, and walks back into step once you leave. Whoever reaches the arch is gone, on to
the stage, and **stands beside Oswin when you get there**: the king's band is everyone you let through.

So every fight asks a question no other island asks: **who do I stop before he's gone?** The player can't hold a door
and let the crowd come; he chases into the column, picks the ones he never wants to meet again (the stilt-walker, the
paper giant), and lets the small fry dance past if he must. The cost is paid at the end, in the boss's fight, which
is as crowded as the player made it. Zip, the stun and the takedown become the tools for reaching the head of a
column before it reaches the arch.

**Built around its boss.** Oswin is the parade king: "a marching band that plays his entrance every time" (STORY).
His band is made of the paraders the player failed to stop, so his fight is the island's ledger. Oswin himself is
used as he is (model and moves, `js/data/bosses/oswin.js`): the stamps that crack the floor, the walls of fireworks.

**Not Mosshorn** (a hunter chases you between fights: here you chase them), **not Hook Rock** (a riot: foes fight
each other first: here they ignore each other and you), **not Hushfall** (a silence: how you arrive decides who
wakes: here everyone is awake, loud and leaving), **not Frostgate** (the drill: a formation marches at you and
strikes on a count: here the column marches away from you and strikes no count), **not the Wreck Throne** (nothing
stays down: the fight refills: here the fight empties itself, and the cost is carried forward), **not Ember Isle or
Aurel** (the ground punishes standing still: here the ground is safe, the clock is the parade's), **not Gust Strait**
(the wind moves bodies: here the foes move themselves, on a route).

## What it does that no island before it did

- **A foe idea:** a fight that leaves. A zone's `parade` (`js/parade.js`): its route, its pace, how near you must be
  for a parader to break step; a foe that reaches the route's end is gone, and the boss zone's `band` places fill
  with them, in the order they passed.
- **A way to move:** the column itself: the player cuts across a moving crowd to reach its head; the Tumbler is the
  mover, cartwheeling side to side through the column.
- **A place shape:** **along**: one long parade route through a town of narrow coloured streets and squares, each
  square crossed by its own procession to its own arch. Level, gently falling to the sea, never a climb. Light: a
  carnival dusk, a magenta and orange sky, strings of lanterns. Ground: cobbles strewn with confetti.
- **A miniboss trick:** the Paper Giant, a papier-mache king carried in the biggest procession: it does not come
  for you at all; it marches, swatting whatever stands in its way, and if it reaches its arch it is on the stage.
- **How fights start:** in motion, already crossing the square in front of you, heading away.

## Foes (kinds by the design, counts by testing)

- **Reveller** (the crowd): a masked dancer in a harlequin suit with a ribbon baton; dances round you (`circle`), a
  quick twirl cut (blue), a spinning kick (red).
- **Tumbler** (the mover): an acrobat in stripes and a belled cap; cartwheels side to side (`dart`, `flank`), springs
  in from afar (`pounce`), a quick jab (blue), a flying handspring kick (red).
- **Stilt-walker** (a special): a tall man on stilts under long striped trousers, a pole with streamers; slow, long
  reach: the pole sweep (blue), the stilt stamp from above (red).
- **The Paper Giant** (the miniboss): a giant effigy of a jolly king on a carrier's shoulders; marches through, its
  swinging arms (blue), the spin (red: get out).
- **Oswin** (the boss): as the game draws him now; his band, the passers, beside him.

## The road (one way, no loops)

The quay where the floats are built -> Ribbon Street -> the Mask Market -> the canal bridge -> the Giant's Square
(the miniboss; a lantern after) -> the Lantern Steps -> the Fountain Plaza -> the Grand Avenue (the biggest
procession; a lantern right before the stage) -> the parade stage on the sea wall: Oswin.

Fights grow toward the boss: a small procession first, to learn that it leaves; then a column with a tumbler; a
stilt-walker in the market; two processions crossing; the giant; the biggest column last. Foes in all: more than
Frostgate's, the counts picked by play (`Call:` lines).

## Steps (pass 440, each pushed as it is done)

1. This plan.
2. Block-out and places, read from the game camera (`js/levels/confettikey.js`, `js/levels/confettikey-foes.js`).
3. Foes: `js/data/confettikey-kinds.js`, the parade (`js/parade.js`), Blender figures (`tools/blender/ck_*.py`).
4. The door: an earlier island's end sails here (the last built island whose door still sails home).
5. Playable: fresh-play shore to the boss's fall, camera walk and glitch sweep clean, a fresh reader.

## How it is built

- The level `js/levels/confettikey.js` (id `confettikey`), its columns `js/levels/confettikey-foes.js`
  (`CONFETTIKEY_FOES`, keyed by spot id, each foe placed `along` its route and to its side), the foes
  `js/data/confettikey-kinds.js`, their figures `js/data/confettikey-models.js` (Blender: `tools/blender/ck_*.py` on
  `confettikey_kit.py`, packed by `node tools/pack-baked.cjs confettikey-foes`).
- The rule: `js/parade.js` (a zone's `parade: { path, pace, near }`, a def's `parade: { near }`, a stage member's
  `band: true`); the show: `js/parade-view.js` (confetti and a word when one gets through).
- Behind `#dev`: Practice, Play a level, "Confetti Key". Ember Isle's far rim sails here.
- Plan: `node tools/corvel-plan.cjs confettikey`; walk: `remote-test --pull docs/islands/confettikey/blockout env
  ARENA_FAST=8 node tools/island-walk.cjs confettikey --out=docs/islands/confettikey/blockout`.
- Tests: `tests/confettikey-blockout.cjs`, `tests/confettikey-parade.cjs`, `tests/confettikey-foe-figures.cjs`.

## Fight spots

x east, z north, y the floor. Route: from where its column starts to the end of its arch (m). Counts are the block-out's.

| # | spot | at | y | place | route | column |
|---|---|---|---|---|---|---|
| 1 | quay | 2, 2 | 1 | the quay | 50 m, east arch | 4 revellers (slow) |
| 2 | ribbon | 3, 48 | 2.5 | Ribbon Street | 47 m, west arch | 4 revellers, a tumbler |
| 3 | market | 10, 90 | 2.5 | the Mask Market | 52 m, east arch | 6 revellers, a stilt-walker |
| 4 | row | 44, 121 | 2.5 | Lantern Row | 45 m, north arch | 6 revellers, 2 tumblers |
| 5 | giant | 100, 126 | 2.5 | the Giant's Square (lantern after) | 61 m, north arch | 8 revellers, the Paper Giant |
| 6 | steps | 161, 124 | 1 | foot of the Lantern Steps | 38 m, south arch | 2 revellers, 2 tumblers |
| 7 | fountain | 184, 134 | 1 | the Fountain Plaza | 75 m round the basin, south arch | 6 revellers, 2 stilt-walkers, a tumbler |
| 8 | avenue | 246, 126 | 1 | the Grand Avenue (lantern after) | 69 m, east arch | 12 revellers, 2 stilt-walkers, 2 tumblers |
| 9 | oswin | 252, 74 | 2.5 | the parade stage, 2300 m2 | | Oswin, 8 band places (the passers, biggest first) |

## Log

- **Pass 440, the plan.** The parade chosen over two others: fireworks the foes light and the player kicks back (a
  hazard with a second use, and Ember Isle's ground already burns), and masks that swap who is who (a shell game:
  a look more than a question, and hard to read at the game camera). Call: the parade, because it is the boss's own
  band made into the island's crowds, and its question (who to stop before he's gone) is one no earlier island asks.
  Override: if a reader finds the paraders read as "foes that run away", the leaving needs a louder show (the arch,
  the cheer, the band filling on the stage).
- **Pass 440, playable.** Built in one pass: the block-out, the four foes (Blender figures), the parade rule
  (js/parade.js), the door from Ember Isle, Oswin's stage with its band. Calls, each measured:
  - Oswin's might (story-curve, the bot): health 1.6 never won; 0.75/1.0 won 63%; 0.85/1.3 42%; **0.95/1.45 17% of
    24, about 6 tries** with no band.
  - The band: at the zone's might a band of 2 already took the bot to no wins in 12. Call: **band places at
    damage 0.5, health 0.4** (story-curve BAND=8: 1 win in 24, about 24 tries; BAND=0: 4 in 24). Letting the whole
    island through costs the fight, never closes it, and each bandsman cut down on the stage leaves the band for good
    (parade.fell), so every try at Oswin is shorter than the last. Override: if players feel the band never matters,
    raise the band's might before adding places.
  - The fresh-play bot let 8 through (most of the avenue's column) and died 18 times at Oswin before the recourse
    and the lighter band; re-run after both.
  - A fresh reader (frames of every earlier island): **not a reskin**; the columns read, but the arches and the band's
    link to who got through did not. Answered: arches are now a mouth in the square's colours and a dark passage the
    column files into; Oswin's entrance starts half way up his steps, after his band has stepped onto the stage.
    Still open, its giveaway: the streets are coloured walls; Corvel's house kit (houses fronting the squares) would
    make it a town.
