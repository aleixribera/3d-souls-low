# Stormhold: plan and progress (Mother Agathe's island)

STORY.md 11: a whaling village of steep-roofed houses on stilts, drying racks and a lighthouse, in an endless storm.
Arena: the flensing deck at the end of the pier. Crew: her sons, the whalers, enormous and well-mannered (the Rending
Brother the eldest). Tier 5. This file is the island's plan (pass 441) and its build log, kept current by each pass on
it (PLAN S5, `docs/story/island-recipe.md`).

## The one big idea: pass the storm

**The storm picks one body at a time, and a blow hands it on.** In every fight on Stormhold the storm marks one body:
a crown of crackling light over its head, a ring that drains. When the ring runs out, lightning falls on whoever
wears it, hard, and on anyone standing close. A landed blow passes the mark from the one who wears it to the one it
hits. The storm always marks a stranger first: every fight opens with the mark on you.

So every fight is a game of hot potato with the sky:
- **You wear it:** land a blow and it is his. Pick who: the bolt hurts whoever wears it and splashes those beside
  him, so the foe in the middle of a crowd is the best one to hand it to; the big son who would take three blows to
  stagger takes one bolt.
- **He wears it:** now his blow is the one that matters. A marked foe wants it gone, but only his red blows hand it back (a blue one, even landed, does not), and
  every blue you counter and every red you dodge keeps it on him. Your own blows on him do nothing to the mark: let
  him wear it out, and be out of his splash when it falls.
- **The clock never resets:** a mark passed late comes back late. Passing it never leaves less than a moment to
  answer, so it is always fair.

It changes play, not looks: freeflow's moves all get a second job. The zip hands the mark to a far foe in one blow;
the counter and the dodge keep it off you; the stun and the takedown don't pass it (only a landed blow does), so a
stunned marked foe is a bomb you walk away from. The question no other island asks: **who wears the storm, and how
do I make sure it isn't me when it falls?**

**Built around its boss.** Mother Agathe "holds on and never lets go", and at half the storm comes at her back and
lightning falls where you stand. Her island is the storm her family lives in: it falls on whoever it holds, and her
sons have learned to hand it on. Her arena keeps the rule: the storm marks you there too, and you can hand it to her.
The island also teaches her own storm move (a mark on the floor that follows you, holds, falls: step off it) through
the Storm Wife, so her second half is a fight the island set up. She is used as she is (model, moves).

**Not Mosshorn** (a chase: one hunter learns you between fights), **not Hook Rock** (a riot: foes fight each other),
**not Hushfall** (a silence: noise wakes foes), **not Frostgate** (the drill: ranks on a drummer's count), **not the
Wreck Throne** (nothing stays down: finish the fallen), **not Aurel** (what holds still turns to gold), **not Ember
Isle** (the ground burns where you stand still: a place hazard), **not Gust Strait** (gusts carry every body
downwind). Here nothing is about where you stand or how you arrive: the danger is a thing one body carries and a blow
hands on, and the player decides every few seconds who carries it. Corvel's Harpooner hooks you with a line; nothing
here does (the line was the first idea, cut for that reason).

## What it does that no island before it did

- **A foe idea:** the storm's mark as data (`js/storm-mark.js`): a level's `storm` (how long the storm waits, how long
  a mark lasts, how hard the bolt hits whoever wears it and those beside him, the least time a pass leaves), and each
  zone's `storm: true` to fight under it.
- **A place shape:** a horseshoe round a bay. You land under the lighthouse on one horn, climb to it, walk the stilt
  village round the bay's head and down the far arm, and from the far horn's harbour take the long pier out into the
  bay to the flensing deck in its middle. The deck is in view from every place, lit by the lighthouse. Direction:
  **round and then in** (Corvel across, Mosshorn down, Hook Rock up out of a pit, Hushfall out to sea in a line,
  Frostgate in to a square, the Wreck Throne up a spiral).
- **Light:** night in a storm. Blue-black sky, rain, slate sea, warm lamp windows, the whalers' yellow oilskins (her
  own), the lighthouse beam. Ground: wet boardwalk on stilts, black rock at the point.
- **How fights start:** with the mark already on you, the thunder counting.
- **A miniboss trick:** the Rending Brother, the eldest son, never lets go: he hugs you and holds on, so while he holds
  you no blow of yours lands and the mark cannot leave you. Make sure you are not wearing it near him, or get him to
  wear it.

## Foes (kinds by the design, counts by testing)

- **Flenser** (the crowd): the village's flensers in yellow oilskins and sou'westers with long flensing spades.
  Weak alone; walk in as a pack. Spade cut and a jab (blue), a low spade sweep (red: jump).
- **Whaler** (a special, one of her sons): enormous and well-mannered: he bows before each heavy blow (the tell).
  Slow, planted, hard to stagger, an oar for a weapon: Oar Sweep (red, wide: dodge), Butt Jab (blue), Bow and Smash
  (red, a slam: dodge). Hand him the storm: the bolt does what three blows would.
- **Gull** (the mover): a lad of the village who runs the stilt-walks: darts side to side, springs across the
  boards. Hook-pole jab (blue), a running slide at the shins (red: jump). Marked, he is the fastest to hand it back.
- **Storm Wife** (a special): an old widow in black with a lantern on a long iron pole. She calls her mother's storm
  down where you stand: a mark on the boards that follows you, holds and falls (red: step off; the boss's own `bolt`).
  Close, a lantern-pole swing (blue).
- **The Rending Brother** (the miniboss, in the boatshed): the eldest son, bigger than his brothers, with a flensing
  hook. Never Lets Go: a hug that holds you (red: dodge it), a hook rend (blue), a bow and a stamp (red).
- **Mother Agathe** (the boss): as the game draws her now.

## The road (one way, no loops)

The shingle under the lighthouse -> up the rock stair to the lighthouse point -> down onto the west stilt-walk ->
the net-menders' walk -> the drying-rack square -> down to the try-works at the bay's head -> the chapel yard -> the
boatshed (the Rending Brother; a lantern) -> up onto the east stilt-walk -> the fish racks -> the net lofts -> the
harbour on the east horn (the biggest crowd; a lantern at the pier head) -> along the pier -> the flensing deck:
Mother Agathe.

Fights grow toward the boss: one flenser pack first to learn the mark; then a Storm Wife, then a son; mixed crowds
with every kind round the bay; the biggest crowd last, in the harbour. Foes in all: more than Confetti Key's, the island before it.

## Steps (pass 441, each pushed as it is done)

1. This plan.
2. Block-out and places, read from the game camera (`js/levels/stormhold.js`, `js/levels/stormhold-foes.js`).
3. Foes: `js/data/stormhold-kinds.js`, the storm's mark (`js/storm-mark.js`, `js/storm-mark-view.js`), Blender
   figures (`tools/blender/sh_*.py`).
4. The door: the last built tier-4 island's end sails here.
5. Playable: fresh-play shore to the boss's fall, camera walk and glitch sweep clean, a fresh reader.

## Fight spots

Zone ids are `sh-<spot>`; every fight is under the storm (`storm: true`). Who stands where: `js/levels/stormhold-foes.js`.

| Spot | At (x, z) | Floor y | Place | Foes |
|---|---|---|---|---|
| shingle | -76, -30 | 0 | the stones under the lighthouse | flenser pack |
| lighthouse | -72, 14 | 6 | the point | Storm Wife, flensers |
| stilts | -70, 54 | 4 | the west stilt-walk | whaler, flensers |
| nets | -68, 78 | 4 | the net-menders' walk | two gulls, flensers |
| racks | -58, 104 | 4 | the drying-rack square | whaler, Storm Wife, flensers |
| tryworks | -14, 116 | 2 | the try-works at the bay's head | two whalers, gull, flensers |
| chapel | 14, 134 | 2 | the chapel yard | two Storm Wives, gull, flensers |
| boatshed | 50, 130 | 2 | the boatshed (lantern out) | the Rending Brother, flensers |
| fishracks | 60, 84 | 4 | the east stilt-walk | whaler, Storm Wife, two gulls, flensers |
| lofts | 60, 68 | 4 | the net lofts | two whalers, Storm Wife, gull, flensers |
| harbour | 62, 28 | 3 | the east horn (lantern at the pier head) | every kind, the biggest crowd |
| deck | -8, 36 | 3 | the flensing deck, out along the pier | Mother Agathe |

## Log

- **Pass 441, the plan.** Three ideas weighed. A harpoon line that leashes you to its thrower (cut: Corvel's Harpooner
  already hooks you on a line, so a reader would call it Corvel's foe made an island). Lightning that falls where you
  stand (cut: Ember Isle's ground already answers where you stand, and the boss does it herself at half). The storm's
  mark, passed by a blow: chosen. Call: the mark passes only by a landed blow from its wearer, never by a stun or a
  takedown, so freeflow's quiet moves stay safe to use on a marked foe. Override: if a reader plays a fight and never
  notices who wears the mark, the crown is too quiet, or the bolt too soft to matter.
- **Pass 441, the block-out, foes and storm.** The village round its bay from the lighthouse point to the boatshed and
  back down the east arm to the pier: eleven fights, then the flensing deck out on the pier, sized wider than any
  parade ground so Agathe's storm has room to fall. Five kinds built in Blender (flenser, whaler, gull, Storm Wife, the
  Rending Brother) and the village pieces (stilt houses, drying racks, the lighthouse). Call: the mark waits a breath
  once a fight wakes, then lands on the player, and passing it never restarts its clock (it only tops it up to a short
  floor), so a pass is a choice made in time, not a way to stall; the bolt takes a large share of a foe's bar and a
  small share of a boss's, so handing it to the boss is a chip, not a win. Override: if the climb shows a fight where
  the player never gets to pass it before it falls on him, the first count is too short for that fight's size.
  Call: the Storm Wife's wind-up colours her iron pole, not her lamp (a glow slot has no lit material to colour; the
  page broke every frame until it moved, and bodykit now refuses a glow slot as an edgeTell).
- **Pass 441, the door.** The Wreck Throne's end went to Ember Isle (pass 437) while this pass ran, and Ember Isle's to
  Confetti Key (pass 440); Confetti Key's end, the last of tier 4, sails here now. Call: the crowd grew to stay above
  Confetti Key's, the island before it (the harbour the biggest, the chapel, fish racks and lofts one more each).
- **Pass 441, the first reader.** Given every earlier island's frames: not a reskin (PASS, narrowly: the night, rain,
  steep roofs and lighthouse are nobody else's) and the idea changes play (PASS: who to hand it to and when, every few
  seconds; no earlier rule steers a choice of target). Its biggest giveaway: every fight stood on the same stone
  flagstones as Ember Isle's village and Hushfall's shore, and fair-weather clouds over an endless storm. Call: the
  walks, yards and the deck are planks now (`ground: 'boards'`, a new surface of long boards side by side), the sky low
  black-blue cloud, and the crown and its floor ring thicker and brighter so the wearer reads in a crowd. Override: if
  the next reader still names the floor, the walks need real stilts under them (sea-dress `decks`, which takes rects).
- **Pass 441, playable.** fresh-play (`docs/islands/stormhold/play/`): shore to Mother Agathe's fall, nothing stuck,
  console clean. The first runs looped on the west horn: the bolts on the player took more than every foe's blow
  together (a new player lands a blow inside the mark's clock only a third of the time, and the sky marks him again
  and again). Calls: the bolt on its wearer is a sting, not the killer (a small share of his bar; the reward is
  handing it on, a large share of a foe's); a marked foe hands it back only with a red blow (`back: 'red'`: a blue one
  you take or turn keeps it on him), so passing it is a choice that sticks; a longer clock and a longer quiet between
  marks; the middle lantern at the try-works (the bay's head, the middle of the road), the last at the pier head.
  Agathe on the deck: `might` picked by `CLIMB=1 ONLY=agathe MIGHT=... story-curve 16` until a new player takes tries
  inside the tier-5 guide. Override: if a person never sees the sky mark a foe (never lands a blow in time), the clock
  is too short; if the island plays as if the storm were not there, the sting is too small.
  The climb (`story-curve`, arena fights) does not run island rules, so it never sees the storm: fresh-play is its
  measure.
- **Pass 441, sweep** (laptop, `docs/islands/stormhold/sweep/`): camera walk every count at its bar (the point's rock
  notched clear of both stairs; it had put the camera inside it 16 times). glitch-sweep: walk inside 0 and close 0 (the
  try-stair wider and the racks' way-posts out at its rails), zfight 1 (bar 3), fell/stuck/rail/post 0, console clean.
  Fights overlap 10, 64, 20 across three runs (the bot's fights vary), nearly all a parried foe's lunge into the player
  (the freeflow fights; other islands shipped 0-70): every Stormhold kind reels when parried (`reel`), the bigger ones
  with a wider kept body. Override: if a person sees a parried flenser or wife sink into him, raise its body, not its reel.
- **Pass 517, open places closed.** Re-ran the sweep on the current build: zfight 0 (bar 3; the pass-441 run had 1, a
  coplanar pair of the BufferGeometry under the deck), walk desktop and phone inside 0, close 0, blocked 0; overlap 0,
  foeInside 0, fell/stuck/rail/post 0, console clean. Camera walk every count at its bar: 4017 steps, stuck 0, camera
  jerk p99 0.005 m/step, jump 0, cut 0. The places needed no geometry change this pass; the sweep records in
  `docs/islands/stormhold/sweep/` and the blockout frames (14 of 14) were recaptured to match. Checks: blockout, storm,
  rush-boss-arena, startup, all pass. Not done: a fresh fresh-play run (the play frames are from pass 441) and any
  visual or prop upgrade to the landmarks; the open-places flag in STATE.md is the owner's to clear.
