# Ember Isle: plan and progress (the Kindling Tree's island)

The volcano (STORY.md villain 9): hot springs at its foot, a village of fire-walkers on its slope, fern terraces
winding up to the crater, where a burning banyan older than anyone on the sea stands rooted. Built by pass 437 from
nothing (PLAN "Now" 3, S5; `docs/story/island-recipe.md`). This file is the plan, the build's log and the fight-spot
table. Tier 4 (STORY "The order": "the floor starts to fight").

## The one big idea: the mountain breathes

(Pass 437 first built "the ground answers stillness"; Aurel (pass 433) landed first with "what holds still turns to
gold", the same rule, so this island changed to one that comes from the volcano. Call below.)

**The volcano is alive and keeps a slow beat.** Lava channels run down the slope across every place on the road, a
strip of glowing crust you can always see. While a fight is awake, on each beat the mountain rumbles and one channel
through the fight floods: the crust turns red and shakes down its whole length (the tell, as long as any red blow's),
then lava bursts up it, hurting and throwing every body in it, the player and the foes alike, and the channel stays
burning for a while, a river of fire cut through the fight. The next beat floods another channel, the one that has
waited longest, so the fight's ground is cut a different way each time. The fire-walkers are the island's people: fire
is home to them, they cross a burning channel untouched. The hot springs are the one ground no flood reaches.

It changes how the island plays, not how it looks:
- **The fight's ground changes under it.** Every beat a river of fire splits the place, so the crowd you were fighting
  is suddenly across a channel, or cut in two, or trapped against the rail with you. Where you fight matters more than
  whom; you read the crust before the beat and pick your side.
- **The flood is a weapon.** It hurts every body that is not a fire-walker: pull a Bearer or the Firekeeper's guards
  onto the red crust and get off before it bursts, as Hades' traps hurt foes too (VISION). Knocking a foe into a
  channel as it floods is the island's best blow.
- **The fire-walkers use it.** They cross a burning channel you must go round or vault, so a flood is their road and
  your wall; the Firekeeper is fed standing in it, and beaten in the springs.

The other islands' ideas don't touch it:
- **Not Aurel's gilt** (pass 433: what holds still turns to gold): stillness changes nothing here. A player who never
  stops is flooded the same as one who stands; where the channel runs is all that counts.
- **Not Mosshorn's chase** (a hunter that learns you): nothing hunts you; the mountain floods on its own beat.
- **Not Hook Rock's riot** (foes fight each other): no foe turns on another; you aim the island's fire at them.
- **Not Hushfall's silence** (noise wakes foes): the floods don't listen to you at all.
- **Not Gust Strait's wind** (pass 432: gusts throw bodies into the canals): the wind moves bodies across a place
  that stays put; here nothing is pushed, the place itself changes shape.
- **Not Frostgate's drill** (pass 431: ranks march and strike on a drummer's count): the drill times the foes' blows;
  here the foes fight as they like and the beat belongs to the ground, cutting the arena for both sides.
- **Not the Wreck Throne's rising crew** (pass 436: nothing stays down unless finished): its threat is the bodies;
  this one's is the floor.

**Built around its boss.** The Kindling Tree never walks: it reaches you through the floor (its `burrow`, the roots
running under you). The island is the mountain the tree grew from, its fire rising through the slope in channels as
the roots rise through the caldera. Its model and moves stay as they are (a Bosses pass may rework it); the caldera has
no channels of its own, the tree's roots are its floods.

**Call:** the island's idea is the mountain's beat, lava flooding a channel through each fight in turn, not stillness:
Aurel landed "what holds still turns to gold" first, and VISION keeps one idea an island. Override: an island already
built on floods or a timed arena that changes shape; then this one goes back to its channels' other half, fire-walkers
herding you into them.

**Call:** the mountain floods only while a fight is awake near you, never on a walk, at a lantern or in a scene, and
only channels near that fight: the island cuts fights, it doesn't punish a player reading the place. Override: a
reader who says the walks feel safe and dull next to the fights; then the walks get floods of their own.

**Call:** a few channels a place, across its long axis, and a beat slow enough that one river is cooling as the next
glows: a fight sees each channel flood, and a flood never comes from nowhere. Tuned by the fresh-play, not pinned.

## What this island does first

- **The arena changes shape:** a river of fire splits each fight a different way on every beat; no island before has
  a place whose ground changes under the fight.
- **A trap the player springs:** the flood hurts foes too, so luring a crowd onto the red crust is the island's play.
- **Foes immune to the place:** the fire-walkers stand on the burning ground; you go round, they go through.
- **Safe ground you fight for:** the springs. A miniboss whose strength is the fire under him and who is beaten in the
  water.
- **Around and up a cone:** the road spirals round the volcano, the crater always above you, from a black-sand beach
  to the rim. Hushfall climbs straight up a pillar chain out at sea; this climbs round a mountain, the sea falling away
  on every side in turn.
- **Light:** a hot hazy afternoon under the volcano's ash plume, warm gold light, black rock, vivid green ferns and
  turquoise springs, steam everywhere, ember sparks in the air. (Hushfall dawn fog, Mosshorn dark green, Hook Rock wet
  slate, Corvel a burning sunset, Gust Strait a cold windy noon.)
- **Arena:** the caldera, the widest of the game so far: the tree in the middle on its knot of roots, the rim round
  it. (Hushfall's bell court is cramped; Hook Rock's yard mid-sized.)

## Foes (each fights its own way; behaviour as data)

Every attack signals blue (counter) or red (dodge or jump); freeflow's verbs on all of them: zip, counter, dodge,
stun, combo, takedown.
- **Fire-walker**, the crowd: one of the villagers, ash-white paint on dark skin, bare feet, a long coal rake. Quick
  to beat, met in crowds, fire-proof: they walk across the burning ground to reach you and herd you off the springs.
  Rake Swing and Rake Jab (blue), Coal Kick (red, low: jump it).
- **Ember Sprite**, the mover: a burning leaf off the tree, small and very fast, darting side to side and round your
  flank. Little health; its threat is where it goes. Its dive (red) plants itself in the ground where you stand: that
  ground is lit at once, so a sprite you don't shake off makes your footing burn.
- **Coal Bearer**, the special: a big fire-walker with a yoke of two coal pans across his shoulders. Slow, tough, his
  yoke swings wide (blue). He spills his pans (red): a wide carpet of burning coals in front of him, so every Bearer
  in a fight eats the ground away. A stun or a vault to his back opens him.
- **The Firekeeper**, the miniboss: the village's elder, a towering woman with a burning censer on a chain and the
  springs' pool at her feet. She swings the censer round her (red), and where it lands the ground lights. On burning
  ground the fire feeds her: her guard holds and her wounds close. Lead her into the spring and the water puts her out:
  her guard breaks and she is open. Her idea is the island's turned round: the fire you must get her out of.

## The road

One road spiralling round the cone, each place at its own angle and height, the sea below on a different side at
each turn. More foes than Hushfall (the islands grow as a trend), most of them fire-walker crowds round a few
specials, growing toward the boss; numbers picked by testing and written below.

1. The black-sand beach (south): the landing, a first small crowd, steaming surf.
2. The hot springs (south-east): pools in the rock, the first place to see the springs as safe ground.
3. The coal walk (east): the village lane, a long strip of embers the walkers stride and you go round.
4. The village square (north-east): stone huts up the slope above it, barrels by the spring; the first Coal Bearers.
5. The fern terraces (north): switchbacks up through giant ferns, sprites darting between the fronds; a lantern
   after them (the road's middle).
6. The Firekeeper's pool (north-west): her shrine round the great spring; the miniboss.
7. The lava field (west): a basalt causeway over black cooling lava, sprites and walkers on it.
8. The ash stair (south-west, high): the last climb to the rim, the hardest fight; a lantern right before the boss.
9. The caldera: the Kindling Tree.

## Fight spots

Who fights where is `js/levels/emberisle-foes.js` (counts there, picked by playing the walk; none here). Each place's
idea, in the order you walk:

| Spot | Who | What it asks |
|---|---|---|
| beach | a small walker crowd | learn the beat: the first channel floods through the landing fight |
| springs | walkers and the first sprites | the two springs: ground worth holding, the sprites pull you off it |
| coalwalk | a walker crowd and a Bearer | a long lane; his spills eat it, you go round |
| village | the biggest crowd yet, two Bearers, a sprite | a small spring by the huts, the square burning round it |
| ferns-1 | sprites first, then walkers | the terrace grown over; sprites darting, their dives lighting the ground |
| ferns-2 | walkers, a Bearer, sprites | the second terrace, everything at once on a smaller floor |
| pool | the Firekeeper and a few walkers | the great spring at the middle: lead her into it |
| lava | the most sprites, walkers, a Bearer | the causeway, narrow, fire on both sides |
| ash | the biggest fight, two Bearers | the last climb; a small spring by the rim, a lantern after |
| caldera | the Kindling Tree | the widest arena; its roots come through the floor you stand on |

**Call:** the springs sit where a fight needs an answer (the springs place, the village, the pool, the ash stair) and
nowhere else; the beach, the coal walk, the terraces and the lava field have none, so standing ground there is earned
by moving. Override: a fresh-play that dies again and again in one of those places with nowhere to breathe.

**Call:** the door. The Wreck Throne (tier 4, pass 436) said its end sails home until a later island takes it; Ember
Isle takes it (`wt-to-corvel` now sails here), and its own rim door sails on to Confetti Key
(pass 440 took it). Override: the Story's order changes, or a tier 4 island lands that belongs between them.

## Log

- **Pass 437, the plan** (this file).
- **Pass 437, the block-out:** the cone as nine wedges of rock stepping up a spiral, nine places and the caldera,
  trails with a ramp between each, springs as turquoise pools (`heat.springs`). The rule built as an engine module
  (`js/ground-heat.js`, drawn by `js/ground-heat-view.js`), run alone in `Game.update` and with friends in the
  lobby's simulation (the server lights the vents, each browser burns its own player). Stone huts on the slope above
  the coal walk and the village, palms on the black sand, the terraces grassed over, basalt boulders on the lava and
  ash. Walked shore to the tree's fall (`tools/island-walk.cjs`), frames in `docs/islands/emberisle/blockout/`.
- **Pass 437, the foes:** four Blender figures (`tools/blender/ei_*.py`, `js/baked/emberisle-foes.js`), worn by
  `js/data/emberisle-models.js` with the island's own blows (the Sprite runs on the Temple Dog's frame and keeps its
  snap and pounce). Tests: `tests/emberisle-blockout.cjs`, `tests/emberisle-foe-figures.cjs`, `tests/emberisle-heat.cjs`.
- **Pass 437, the door:** the Wreck Throne's end sails here (Call above).
- **Pass 437, holding a body:** a leak probe ran bodies from every floor every way; the caldera's rim opened whole
  edges past the stair's width, a spring poked past the ash stair's edge, and rounded trail pieces left slivers between
  them. Now the rim is a lip of rail the engine opens only where the stair meets it, the pieces meet exactly, and
  `tests/emberisle-blockout.cjs` runs a body off every floor at a walk and a roll (it fails on the old level).
- **Pass 437, the idea changed:** Aurel (pass 433) landed "what holds still turns to gold" first, so the ground no
  longer answers stillness: the mountain breathes, lava flooding a channel through each fight on its beat (Calls
  above). The engine module kept its vents, bursts, burning ground, springs and the foes' own fire; the warming ring
  became the channels' crust.
- **Pass 437, playable with the flood:** fresh-play shore to the tree's fall (2 deaths, both lanterns lit; the tree's
  fight settled by the script past its time), camera walk clean, glitch sweep: nothing fell, left the floors or stuck;
  its figure overlaps are the Kindling Tree's (not this island's to change) and a few left on the Bearer's yoke and the
  walker's parried rake. A fresh reader: not a reskin, the flood changes fights; the crust read as stray light, so it
  is now a hard black strip with lava cracks. Frames: `docs/islands/emberisle/final/`, `docs/islands/emberisle/flood/`.

**Call:** the crowds' might softer than one island's few foes and the tree's a little over its own (the story curve's
climb: the tree within its guide). Its checks still find the first fights light next to the tree: fine tuning for a
later pass, as the brief asked. Override: a fresh-play that walks the first half without a scratch.
