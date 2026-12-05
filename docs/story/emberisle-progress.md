# Ember Isle: plan and progress (the Kindling Tree's island)

The volcano (STORY.md villain 9): hot springs at its foot, a village of fire-walkers on its slope, fern terraces
winding up to the crater, where a burning banyan older than anyone on the sea stands rooted. Built by pass 437 from
nothing (PLAN "Now" 3, S5; `docs/story/island-recipe.md`). This file is the plan, the build's log and the fight-spot
table. Tier 4 (STORY "The order": "the floor starts to fight").

## The one big idea: the ground answers stillness

**The Kindling Tree's roots run under the whole island, and they feel where you stand.** Stand still in a fight and
the ground under you warms: a ring glows round your feet and grows brighter. Step out of it early and it cools. Let it
fill and it is lit for good: the ring shakes and turns red (the tell, as long as any red blow's), then a root of fire
bursts up through it, hurting and throwing every body inside, the player and the foes alike, and leaving the ground
there burning for a while. The fire-walkers are the island's people: fire is home to them, they walk the burning
ground untouched and stand where you cannot. The hot springs are the one ground the roots never reach.

It changes how the island plays, not how it looks:
- **A fight is fought on the move.** The freeflow verbs (zip, dodge, vault) become how you keep your footing, not
  only how you reach a foe. Standing to trade blows is what gets you burned.
- **Your heat is a weapon.** Let the ground fill under you while a crowd closes in, then zip out to a far foe: the
  root bursts among the ones who followed you in. It hurts every body that is not a fire-walker, so it is a trap you
  set, as Hades' traps hurt foes too (VISION).
- **The burning ground reshapes each fight.** Every burst leaves fire on the floor that fire-walkers cross and you
  go round, so the place shrinks and splits as the fight goes on, and the springs become the ground worth holding.

The other islands' ideas don't touch it:
- **Not Mosshorn's chase** (a hunter that learns you): nothing hunts you here; the ground answers where you stand.
- **Not Hook Rock's riot** (foes fight each other): no foe turns on another; you aim the island's fire at them.
- **Not Hushfall's silence** (noise wakes foes, so you creep and stand still): its opposite. On Hushfall stillness
  is safety; here it is what burns you.
- **Not Gust Strait's wind** (pass 432: gusts move every body, foes thrown into the canals): the wind moves bodies
  across the place; here the place stays put and burns where a body stays put. Nothing is thrown by the island; the
  fight is about where you stop, not where you are pushed.
- **Not Frostgate's drill** (pass 431: ranks march and strike on a drummer's count): the drill times the foes; here
  nothing about the foes is timed by the island, the ground times you.
- **Not the Wreck Throne's rising crew** (pass 436: nothing stays down unless finished): that island keeps foes
  coming back; this one keeps you moving. Its threat is the bodies; this one's is the floor.
- **Aurel (433)** was being built beside this one; its plan was not on main when this was written.

**Built around its boss.** The Kindling Tree never walks: it reaches you through the floor (its `burrow`, the roots
running under you). The whole island is that reach grown out from the crater: its people learned to walk on it, and
its foes live in it. The boss fight is the idea at full size: the tree's own heaving roots on top of the burning
ground, in the widest arena of the game so far, the crater round it. At its uprooting it comes for you and the floor
burns wherever it has walked. Its model and moves stay as they are (a Bosses pass may rework it).

**Call:** the ground's heat builds only while a fight is awake near you, never on a walk, at a lantern or in a scene:
the island burns stillness in a fight, it doesn't punish a player reading the place. Override: a reader who says the
walks feel safe and dull next to the fights; then the walks get vents of their own.

## What this island does first

- **The floor fights:** the ground itself is a foe that answers where you stand; no island before has a place that
  reacts to the player's own position.
- **A trap the player sets:** the burst hurts foes too, so standing still is sometimes the right call, for a moment.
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
5. The fern terraces (north): switchbacks up through giant ferns, sprites darting between the fronds.
6. The Firekeeper's pool (north-west): her shrine round the great spring; the miniboss, then a lantern.
7. The lava field (west): a basalt causeway over black cooling lava, sprites and walkers on it.
8. The ash stair (south-west, high): the last climb to the rim, the hardest fight; a lantern right before the boss.
9. The caldera: the Kindling Tree.

## Fight spots

Who fights where is `js/levels/emberisle-foes.js` (counts there, picked by playing the walk; none here). Each place's
idea, in the order you walk:

| Spot | Who | What it asks |
|---|---|---|
| beach | a small walker crowd | learn the ring: the first time the ground lights under you |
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
