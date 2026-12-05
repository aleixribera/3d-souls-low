# Hushfall: plan and progress (the Bell Warden's island)

The sheet is `docs/islands/hushfall/sheet.md` (the hook, the foes, the counts). This file is the build's log and its
fight-spot table, kept current by each pass on the island (PLAN S5, `docs/story/island-recipe.md`).

## How it is built

- The level: `js/levels/hushfall.js` (id `hushfall`), its foes `js/levels/hushfall-foes.js` (`HUSHFALL_FOES`, keyed by
  spot id, each foe a `kind` of the sheet standing in as one of Corvel's crew until foe behaviour is data).
- Behind `#dev`: Practice, Play a level, "Hushfall, block-out" (Story's frame, no save). Corvel's chart still sails to
  the stand-in room (`story-bell`) until the island is ready for players.
- Plan: `node tools/corvel-plan.cjs hushfall` (`docs/scorecard/now/hushfall-plan.jpg`, copied to
  `docs/islands/hushfall/blockout/`).
- The walk and a frame at the game camera of every place:
  `remote-test --pull docs/islands/hushfall/blockout env ARENA_FAST=8 node tools/island-walk.cjs hushfall`
  (or `node tools/browser-lock.cjs run <n> -- node tools/island-walk.cjs hushfall` here). It steers the player along
  the level's `spots` and ways, every metre walked, and fails on a gap, a wall across the way or a fall.
- Its invariants: `node tests/hushfall-blockout.cjs` (counts, the order, the checkpoints, the arena, the load cost).

## Fight spots

x east, z north, y the floor (a span's is its middle), r the clear radius. `shot`: a scene's stand point (9 m back toward
the way in, 4 m up), in the level's `spots`.

| # | spot | at | y | r | place | foes |
|---|---|---|---|---|---|---|
| 1 | shore | 2, 4 | 2 | 12 | the headland's pillar top; the start | Echo |
| 2 | gate | -18, 50 | 4 | 12 | the gate pillar | 2 Dogs |
| 3 | lantern | 18, 90 | 5 | 12 | the lantern pillar | Timekeeper, Echo |
| 4 | cells | -10, 130 | 6 | 12 | the novices' cells | 2 Echoes |
| 5 | long-bridge | 21, 153 | 6-7 | 6 | the long span, 13 m wide | 2 Dogs |
| 6 | belfry | 56, 180 | 7 | 18 | the Belfry Rock; checkpoint 1 on its way out (70.9, 172.3) | the Carillon |
| 7 | kitchen | 106, 154 | 8 | 12 | the kitchen pillar: the first fight of 3 | Timekeeper, 2 Echoes |
| 8 | hall | 142, 192 | 9 | 12 | the sleeping hall | Echo, Timekeeper |
| 9 | twin-bridges | 139, 214 | 9-11 | 8 | two 7 m spans side by side, the sea between | 2 Dogs, one each |
| 10 | scriptorium | 122, 236 | 11 | 12 | the scriptorium | Timekeeper, Echo |
| 11 | stair-1 | 74, 305 | 21 | 9 | ledge 1, after the long climbing span | Timekeeper |
| 12 | stair-2 | 76, 341 | 28 | 9 | ledge 2: the second fight of 3 | 2 Dogs, Echo |
| 13 | last-gate | 76, 375 | 35 | 9 | ledge 3; checkpoint 2 at the last stair's foot (60, 380) | Echo, Timekeeper |
| | warden | 64, 412 | 42 | 12 | the bell court, 32 x 24, four bell posts | the Bell Warden |

Zone ids are `hf-<spot>`. 25 foes in 13 fights (Hook Rock's block-out: 22).

## Log

- **Pass 371, the block-out.** The whole road, shore to court, in plain floors in the island's palette: eight pillar
  tops (uneven outlines from `blob`, each at its own angle), nine timber spans (flat pieces into each pillar and a ramp
  between, all turned along their line), three ledges up the tall pillar's face in switchbacks with the rock notched
  for each stair, the court. Bells are posts until they are level data. Measured:
  - walked shore to boss by `tools/island-walk.cjs`: about 690 m; every fight place, both checkpoints set, the
    Warden's entrance played, the result shown (`docs/islands/hushfall/blockout/hushfall-walk.txt`, every place's
    frame in `hushfall-places.jpg`);
  - walkable ground about 13,700 m² (Corvel's island 21,060): the pillar chain is narrow; the island grows in foes;
  - load: the level's script 3.3 ms a build against Corvel's 19.8 ms (same machine, 20 builds each).
  - The sea's shader takes 12 shores at most: the shore pillar's rock is the headland's, each ledge a column of its
    own, so the island sits at 12. (A first form notched each ledge's rock for its stair: the cleft's walls hid the
    player, camera-walk hidden 229, cut 10; columns: hidden 72, cut 0.)
  - The walk found the Warden's entrance putting the player under the court (its `then.at` on the court, taken from
    the stair 3 m below): the scene now only turns him to face the Warden.
  - **Open:** `camera-walk --level=hushfall` hidden 72, jump 2 (Corvel's bar: hidden 8): the camera meets the way's
    fire posts at the kitchen's and the scriptorium's span mouths (10 m ways, as wide as the span). Frames
    `docs/scorecard/now/camwalk-hushfall-*.jpg`. The next pass on the island widens those mouths or moves the posts.

- **Pass 388, the camera at the span mouths and noise as the island's rule.**
  - Camera: `camera-walk --level=hushfall` hidden 72 -> 7 (Corvel's bar 8). The way's fire posts stood inside the spans'
    width at their mouths (4.5 m out on a 10 m span, 3 m on a 7 m twin): each pillar's posts now stand 3 m back on the
    pillar, 6.5 m out; the twin bridges' one line across both landings, 2 m onto the scriptorium, outside both outer
    rails; the long bridge's 2 m onto the Belfry Rock. The 7 left are the bell stair's rock (2 steps each at two stairs).
    The walk had stopped finding a path at all: `tools/level-way.cjs` gave the start y 0, under the 2 m headland (now
    the floor under it).
  - Noise (`js/game-level.js` `noise`, level data `noise`, a fight's `hear` and `still`, checked in `js/validate.js`):
    a run, a dodge, a blow landed and a foe's cry as it notices you are heard (10, 8, 22, 30 m), each drawn as a faint
    ring as wide as it carries; a foe that hears wakes and comes, hunting 15 s past its leash. Prayer and sleep are
    `still` (stepping onto their ground wakes nobody); near them a push creeps at walking pace (14 m), running in takes
    the dash held. Temple Dogs hear 2.5 x: the shore fight's blows draw the gate's dogs over the span. Asleep foes lie
    (`slumber`) and see only at arm's length. Shared code moves only when a level has `noise` (Corvel, Boss Rush
    unchanged). Proof: `tests/hushfall-noise.cjs`; `tools/noise-clip.cjs` (the cells played twice: creeping, the first
    blow lands on a monk still at prayer; running in, they are up at 10 m), `docs/scorecard/now/noise-hushfall-cells.mp4`.
    A blind reader of the clip's sheet (`noise-hushfall-cells-sheet.jpg`): "Running is loud, sneaking isn't", the rings
    read as "how far the player's footsteps carry".
  - Found: a span's rail stubs run 2.5 m into each pillar; a walk leaving a span on a slant can catch on one (the noise
    clip routes 7 m in first). With friends (the lobby's simulation) noise wakes foes the same, but the rings and the
    alerts it causes are not sent to the browsers yet (they would ride the frame's events).

- **Pass 391, the bells, and two finds of 388.**
  - Bells (`js/game-level.js` `bells`, `CONFIG.bells`, view `js/bell-view.js`): a level's `bells` ([{ id, x, z }]), a fight's
    `bells` (the ones it fights beside: they hum only while it is not won), a foe's `toll` (s a toll downs it; Hushfall: all
    2 s, the Warden none), checked in `js/validate.js` with the fair rule. A bell hums a step per 2 blows landed within 6 m
    (3 steps; a step fades after 8 s quiet); full, its wrap glows and it shakes 1.1 s with its 6 m ring drawn (the tell, a
    heavy's 0.9 s or more), then tolls: a wave out to the ring in 0.5 s downs every grounded body inside it, the player
    0.8 s, foes their `toll`, no damage; a dash on the wave (it stays on a spot 0.17 s of the dash's 0.3 s i-frames), a
    jump or standing past the ring lets it by, and a walk from the bell's foot a reaction late gets out. The toll is a
    noise (`noise.toll` 60 m: the next pillar's fight hears it). 11 bells, each in a timber frame on two posts (the old 0.9 m
    posts). Proof: `tests/hushfall-bells.cjs`, `tests/fair-attacks.cjs`; `tools/bell-clip.cjs` (the cells, hum preset one
    step short, strikes to full, the shake, the toll floors both monks, the dash gets through):
    `docs/scorecard/now/bells-hushfall-cells.mp4`, `bells-cells-shake.jpg`, `bells-cells-down.jpg`.
  - Spans: each end has a landing 3 m wider each side, railed all round (a rail stands only where nothing at its height lies
    past it), so a walk leaving at a slant crosses onto the pillar. Measured (`tests/hushfall-blockout.cjs`, 30 and 50 degrees
    off the line from every mouth): 10 walks held before (the span's rail met the pillar's rim in a V), none after.
  - Online: Story with friends is real (PLAN S7, `startStory` in `js/lobby-host.js`; AGENTS rule 7 predates it). The
    server now sends noise rings and bell events in its frames; each browser draws them and runs the toll's wave on its
    own player; a downed foe's `down` rides the snapshot.
  - Walk: `tools/island-walk.cjs hushfall` all ok, 686 m. `camera-walk --level=hushfall` hidden 6 (was 7), jump 2 at the
    start (as since pass 371).
  - Open: a toll's knock-down shows as a flinch on a friend's body (player frames carry no `downFor`). The Timekeeper's beat
    filling the bells and a heavy blow tolling one (sheet) wait for the foes as behaviour data.

## Next

1. The foes as behaviour data (PLAN S5), replacing the stand-ins by kind.
2. The level tools (`camera-walk`, `glitch-sweep`, `fresh-play`, `story-curve`) reading this level, once pass 366's
   level-wide tools land; then `tests/way-finding.cjs` gets the island.
3. The Bell Warden's model to its 14,000-triangle budget (S4b), before the island ships.
