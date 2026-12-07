# Way-finding: how the Story's places show the way on (pass 283)

Aleix's note 12 (`docs/story/aleix-play-2026-12-04.md`): "It can be confusing to know which way to go, streets don't
really make 100% sense, and the player can get lost easily. DON'T JUST PLACE A GIANT ARROW. Investigate how games solve
these issues, but the city itself feels nice to navigate, good job." And note 13: "why is everything locked behind a
gate ... the enemies are the roadblocks", and after every scene "the player's orientation should be orientated to the
important thing, the objective, and a small glowing marker doesn't hurt."

## How acclaimed games lead the eye

The default answer is a compass, a waypoint or a glowing trail. The games below are the ones known for leading the
player without one, and each tool is named with where it comes from.

1. **A landmark seen from afar, kept in view.** The far goal stands over everything and the way bends round it, so the
   player always knows "toward that". Dark Souls' Anor Londo and Sen's Fortress seen from Firelink; Elden Ring's Erdtree
   and its castles on the skyline (Miyazaki's "if you see it, you can reach it"); Breath of the Wild's Hyrule Castle and
   towers; Journey's mountain, in sight from the first dune.
2. **Light and colour on the way on.** The way on is the lit or coloured thing in a darker or quieter frame. Half-Life 2
   lights the next door; The Last of Us and Uncharted put warm light, yellow paint or a lone lamp on the path; Mirror's
   Edge paints every way on red ("runner vision"); Dark Souls lights the bonfire and the fog gate; Inside and Limbo lead
   with the one bright patch.
3. **The way on is wider, busier and more finished than the dead ends.** The path has the carts, the people and the
   detail; a side alley is narrow, bare and dim. Assassin's Creed's main streets against its back lanes; Bloodborne's
   Yharnam, where the main way is the broad lit street and the side ways are narrow and dark; the "breadcrumb" of
   props in Half-Life 2 and The Last of Us (dropped crates, bodies, loot) along the route.
4. **Foes and sounds ahead.** Enemies stand where the player should go next and face the way they came; the noise of
   the next fight carries round the corner. Dark Souls' Undead Burg and Blighttown put the next foe in sight at each
   turn; Sekiro's sentries and their shouts; Half-Life 2's combine radio chatter round the corner; God of War (2018)
   lets Atreus and the enemies' barks pull the eye.
5. **Each place's first view is framed toward its exit.** A doorway or the top of a stair is placed so the first thing
   seen is the way out of the room, often across the room, past its fight. Valve's "framing" (Half-Life 2 commentary:
   every doorway composes the next goal); Dark Souls' Firelink to Undead Burg aqueduct; Journey's every dune crest.
6. **Gates only where the place explains them.** A Souls fog gate marks a boss; a shut portcullis has a lever on its far
   side (a shortcut you will open). Otherwise the roadblock is the enemy: Sekiro and Bloodborne let the player run past
   foes, who then chase. A barricade that rises from nothing and falls when the last foe dies reads as a level-editor
   wall.
7. **After a scene, the camera hands the player the goal.** Uncharted, The Last of Us and God of War (2018, one unbroken
   camera) end a scene with the camera gliding behind the player, who already faces what comes next; the cut back to
   play never spins the view.

What this game takes: 1 (his ship burning in the bay's mouth, in sight all the way, already there), 2 and 6 as one
mark (a pair of fire bowls at every way on, in place of the old barricades), 3 and 4 in props and foe placement, 5 in
the audit below, and 7 in the scene code. No arrow, no trail, no compass.

## What shipped (pass 283)

- **No gates or barricades** in Corvel or Gull Rock: each zone's foes are its roadblock (`gated[].gate` gone; a zone
  without one keeps its won state on a gate no wall, sight or camera meets, `zoneGateOf` in `js/terrain.js`). No "The
  barricade falls" / "The gate opens" notice, sound or splinters for them. A Story level is won when its boss is down,
  so a fight run past never holds the ship.
- **The way on lit**: every zone's `way` (the street out of it) carries a fire bowl on a post at each side of its
  mouth (`js/scene.js`, `CONFIG.rooms.way`): the one mark every way on has, so a lit pair reads as "on" from across the
  fight. Drawing only, no collision.
- **Ways at the mouths, in sight**: the rope walk's at the alley's mouth (was round its corner), the well square's at
  the lane's mouth, the church square's at the street's mouth, the loot yard's at the cliff road's head.
- **Props off the sight lines**: the fishers' crates off the slip's view up the quay; the quay's rack and nets against
  its houses; the church square's tall stall swapped for a low awning stall; the loot yard's rack off its way in.
- **The start faces the way**: Corvel's start moved along the slip to where the quay's whole length and its far end
  are in view.
- **Scenes end facing the goal**: every Story scene's `then.goal` turns the player to it, and a small warm glow stands
  there (`js/story-goal.js`) until they reach it or a fight wakes. The camera glides from the scene's last shot to the
  play camera (`js/story-cutscene.js`, `CONFIG.storyRun.glide`), never a cut. After the boss: Corvel's closing scene
  turns to your ship and her lit helm, then glides down behind you at the gangway's foot. A level won with no closing
  scene (Gull Rock) turns the camera to its helm or door and lights the glow there, no scene (pass 455).

Measured by `node tools/way-sight.cjs`: from where the player first stands in each zone, is either bowl of its way on
in sight through the walls, houses, floors and props as the game has them.

## The audit: from each zone's entrance, is the way on in view?

Entrance: the level's start, or the first spot of the zone's ground reached from the way before. "Off the facing": the
angle between the way on and where the player looks walking in (the game camera shows about 35 degrees either side).

### Gull Rock

| Zone | Entrance to way on | Before (gates) | Now | Off the facing | What leads the eye |
|---|---|---|---|---|---|
| Beach | your hut to the dune track | in sight | 2 of 2 bowls | 10 deg | the Torchboys at the rowboat; the dune's lit mouth |
| Village | dune foot to the cliff path | in sight | 2 of 2 | 22 deg | the rack, the well; the path's bowls in the green's corner |
| Headland | top of the cliff path to the steps | in sight | 1 of 2 | 19 deg | the lookout, Corvel burning; the steps' bowls |
| Slip | foot of the steps to the jetty | in sight | 2 of 2 | 29 deg | Hob, between you and your boat; her mast |

### Corvel

| Zone | Entrance to way on | Before (pass 282) | Now | Off the facing | What leads the eye |
|---|---|---|---|---|---|
| Fish quay | the slip to the market | hidden (crates, the quay's houses) | 2 of 2 | 1 deg | the quay straight ahead, the market's smoke at its end |
| Market | quay's end to the stepped street | 1 of 2 | 1 of 2 | 19 deg | the stalls; the street up between houses, lit |
| Rope walk | stair head to the alley | hidden (round the alley's corner) | 2 of 2 | 0 deg | the straight walk, the Rat's balcony, the alley's bowls |
| Alley | the alley's mouth to its stair | 1 of 2 | 1 of 2 | 2 deg | the Torchboys barring it, the stair up |
| Well square | alley stair head to the lane | hidden (round the lane's corner) | 2 of 2 | 75 deg | the Rat on the lane's steps; the bowls to the right |
| Church square | turning stair head to the street | hidden (a tall stall) | 2 of 2 | 31 deg | the bell tower; the street's bowls |
| Loot yard | the street's end to the cliff road | hidden (a rack) | 2 of 2 | 31 deg | the carts; the road's head lit |
| Cutting | the bend to the harbour stair | in sight | 2 of 2 | 7 deg | the outcrops, his rearguard; the stair head |
| Wharf | the stair's foot to the gangway | in sight | 2 of 2 | 69 deg | Brann (his scene turns you to him); after him, your ship's lit helm |

## For the level pass (after pass 278's camera list): what needs the streets moved

These need geometry, which this pass does not touch (pass 278 owns the camera; the level pass after it widens streets):

1. **Well square: the stair arrives facing away from the lane** (75 deg off). Turn the alley stair's head so it lands
   facing east, or open the lane's mouth into the square's north-east so it sits in front of the arriving player.
2. **Market: the stepped street's mouth is half hidden** by the house on its west side (`wall@76,26`): pull that
   house's corner back a metre, or widen the stepped street's foot into a small square.
3. **Alley: its stair's mouth is half hidden** by the alley's own bend (`wall@38,57`): soften the bend or set the
   stair's foot a step east.
4. **Headland: the steps' mouth is half hidden** by the cliff path's rock (`wall@80,33`).
5. **Wider ways on than dead ends**: the rope walk's east end past the stepped street (x 82-87), the lane's east end
   past the long stair (x 86-88) and the cooper's yard beyond the ambush read as ways on: narrow them or close them
   with a house, so the lit way is the widest opening.
6. **The quay's bend at the slip**: the slip-to-quay corner (`wall@38,-40`) hides the quay from the slip's west end.
   The start now stands east of it; a level pass can open the corner so the whole slip sees up the quay.
7. **The way from the church square** is at its east corner, 31 deg off the stair head: a wider street mouth there, or
   the square's west side stepped in, frames it.

## Not done here, and why

- **Sound ahead** (the next fight heard round the corner, a crackle at the bowls): the audio has no looping positional
  emitter for a level's fixed things; worth one when the level pass places the ways for good.
- **Dead ends made quieter**: the dead ends above are open street ends, not props; quieting them is the level pass's
  geometry (item 5).
- **The fresh reader's check is not met yet.** A fresh reader shown the 13 entrance frames
  (`docs/scorecard/now/way-*.jpg`, `node tools/way-frames.cjs`) called 7 of 13 clear: the corridors and the quay,
  beach, jetty and wharf read; the open squares (Gull Rock's village and headland, the market, the well square, the
  church square, the loot yard) read UNSURE or LOST. Two causes are the camera (pass 278): at the well square and the
  church square the entering camera sits against a wall. The rest is the squares' shape (items 1-7 above). The bowls
  are also small at 30-45 m in daylight; a taller mark (a flag on a pole over each way on) is the next thing to try,
  once the camera no longer clips through a tall one (a 2.2 m post put the flame at the camera's height).
