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
| 2 | gate | -18, 50 | 6 | 12 | the gate pillar | 2 Dogs |
| 3 | lantern | 18, 90 | 4 | 12 | the lantern pillar | Timekeeper, Echo |
| 4 | cells | -10, 130 | 9 | 12 | the novices' cells | 2 Echoes |
| 5 | long-bridge | 21, 153 | 9-7 | 6 | the long span, 13 m wide | 2 Dogs |
| 6 | belfry | 56, 180 | 7 | 18 | the Belfry Rock; checkpoint 1 on its way out (70.9, 172.3) | the Carillon |
| 7 | kitchen | 106, 154 | 10 | 12 | the kitchen pillar: the first fight of 3 | Timekeeper, 2 Echoes |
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

- **Pass 395, Hushfall's own foes.** The stand-ins are gone: four kinds (`js/data/hushfall-kinds.js`), each its own
  Blender figure (`tools/blender/hf_*.py` on `hookrock_kit.py`, `js/baked/hushfall-foes.js`), placed by kind (`KIND` in
  `js/levels/hushfall.js`); 25 foes in 13 fights.
  - The Echo (novice, 2.4 m, white mouthless face, staff): stalks in (`moves.approach: stalk`); Staff Pair, Hushing Palm,
    Staff Vault. The Timekeeper (stooped old monk, red wooden-fish drum): keeps a `beat` (a tock each 0.8 s, quicker as he
    weakens) that is heard (noise 7 m) and fills the nearest bell (14 m, 18 tocks to full: about 14 s of a fight beside
    him); his guard is up only on the tock (`beat.guard`, two turned blows earn the Answering Rap); none at prayer.
    Drumroll, the Long Rest. The Temple Dogs (bronze lion-dogs, gold manes): `circle` + `pack` (opposite sides) + `pounce`;
    Snap, Pounce, Pinning Bite (holds 1 s). The Carillon (miniboss, five bells in a frame on his back, mallet): the heavy
    whose Bell Strike tolls the bell it lands by (a hit's `bell: 'toll'`, at most once per bell each 20 s,
    `CONFIG.bells.strike`): the Belfry Rock gets one great bell. Toll Ring, Two Strikes, Bronze Palm. All `kite: 0`.
  - Proof: `tests/hushfall-foes.cjs` (the beat fills a bell, guard on the tock only, none at prayer, the strike tolls,
    no stand-ins, 25+), `tests/hushfall-foe-figures.cjs` (budgets, outward faces, the builds apart), bells, noise,
    blockout, fair-attacks, foe-moves green. Frames `docs/scorecard/now/hushfall-foes-*.jpg` (`tools/hushfall-foe-frames.cjs`).
    Judges (blind, 3): told apart 3/3, finished 3/3; their polish: the two robed monks part by colour more than outline
    in a crowd, the Dog's green flat, the Carillon's mallet a plain block.
  - `story-curve CLIMB`: the Belfry 0.8 of the boss (was 1.03 with 820 hp), stair-1 raised (might 1.3/1.5); still flagged:
    the second half easier than the first (the Dogs' fights are the hardest).
  - Found: a model whose `posture` names no `chest` let its chest drift (the Echo folded double in idle); the Echo's
    posture now names it. Hook Rock's `hrTurnkey` has the same gap (BACKLOG).
  - Open: the Echo's replay of your last string, the Carillon's bells cut off one by one, the Dogs' Pincer.

- **Pass 402, the fights finished.**
  - The Echo gives back your last string: blows within 1.2 s are one string, and 0.35-5 s after it he answers
    with the same shape (one, two or three lights, a heavy, a lunge for a dash), once (`mimic` on the kind, `when: 'mimic'`).
  - The Carillon's bells come off his back: a heavy from behind (outside 1.75 rad of his front) cuts the bell on
    that side; its move is gone, the bell drops and rolls (`js/bell-view.js`), he rests 15% less per cut
    (`backBells`). Call: the sheet's version, bells off his back, not the island's bell ropes.
  - The Dogs' Pincer: with a packmate 2.3 rad round you, both leap at once (`when: 'pincer'`, a cue to itself).
  - Clips: `docs/scorecard/now/hushfall-{echo,bells,pincer}.mp4` (`tools/hushfall-ideas-clip.cjs`).
  - Curve (`CLIMB=1 story-curve --level=hushfall 16`): first half 33% lost, second half 41%, boss 155%; checks ok.
    The Warden: might damage 0.78, health 2.0, pace 1.3, rest 2.0, chain 2.0 (the zone cap is 2.0); 3.4 tries at
    48 trials, 5.3 at 16; band 3-6 now read from `story.tries`.
  - Models: the mallet an iron head with bronze faces, five bells in their own slots, the Carillon's head and feet,
    the Timekeeper's straw hat, tabi and drum, the Echo's feet, the dog's legs patina. Judges: apart 3/3, finished
    0/3; recheck fixed the mallet, bells and drum; still open (BACKLOG): feet hidden under the robes, the
    Carillon's robe and torso read as a block-out, the dog's mane a smooth ring and its green like paint.
  - glitch-sweep fights 0; island-walk shore to Warden 679 m, result shows.

- **Pass 405, the finish (pass 2 of "Hushfall's fights finished").**
  - Robes end above the ankle over shins and feet: the Echo bare shins and sandals, the Timekeeper white leggings and
    tabi, the Carillon bare verdigris legs (`skirt.to` raised to each hem). The Carillon's skirt: ridged and grooved
    folds, a wrap panel crossing the front, a gold hem band; a sternum, collarbones and obliques on his torso; ink bands
    round his upper arms. The dog's mane: rings of separate carved curls with dark hollows (`deep`), gilt bronze, not fur;
    its body a deeper worn verdigris.
  - The Bell Warden: the bell's throat lined to the lip and drawn unlit black (`void` a `glow` slot, now `double`); the
    striker head a cool pale with its own light (`weaponGlow`); the bell and frame on a `frame` bone that turns with his
    torso and keeps a fifth of his lean (`anim.hang` `level`, `widen: 'chest'` keeps the stature's width).
  - Judges (`hf-foes-405`, `hf-warden-405`, three fresh, game camera, Corvel crew and Bertil as reference): foes 2/3
    finished, Warden 2/3 finished. Polish named: the Echo's near-blank face, the dog's simple face, the Warden's mitt hands.
  - Rush curve, Warden alone 24 trials: 21/24, taken 69, win 40 s, the same as main. Boss framing alone: 0 hidden in 5
    of 7 desktop runs; main also fails 1 run in 2 (10/60), the bot's fight varies.
  - glitch-sweep fights 0. camera-walk hidden 6 (as since pass 371, the place's walls). fresh-play stalls after hf-hall:
    cut to BACKLOG. Frames: `docs/islands/hushfall/final/`.

- **Pass 415, for players.** Hook Rock's yard door (`hr-door`) sails to Hushfall (`tools/island-door.cjs --from=hookrock
  --door=hr-door`: the next island loads in the Story, saved there, its opening plays, console clean).
  - The fresh-play stall: the bot counted the sleeping hall's foes (`slumber`, `ES.DORMANT`) awake, so a fight "woke" at the
    landing 150 m off. fresh-play now reads asleep as the game does, and 407's poke strikes a sleeper too. The level's own
    wake data: the twin bridges' Dogs hear at 1 (`dogHear`), not 2.5: they heard the kitchen's cries two pillars back and
    ran in through the hall, a fight of 7 every run. Rails carry Corvel's `railGuard: 3`: the Dogs' Pinning Bite threw the
    player over the hall's rail into the sea twice in one run.
  - Camera: the stairs' rails at 0.6 m (were 0.9): the rail at each stair's foot hid the player's chest as he turned onto
    it (`camera-walk --level=hushfall` hidden 6 -> 0, desktop and phone).
  - Proof: fresh-play shore to the Warden's fall, no stuck, no fall, console clean (`docs/islands/hushfall/final/`,
    `sheet.jpg`); glitch-sweep zfight 1 (bar 3), walk 0, fights overlap 0-5 by run (all the Carillon parried: the parried
    press, after freeflow); player contrast 33+ at five places (`player-contrast-check.cjs hf only=hf-...`).
  - Reader (Gull Rock, Corvel, Mosshorn beside it): not a reskin, not too dark; worst: flat terraces where the board has
    sea pillars and rope bridges, the bell frames all alike (BACKLOG). The bot wins few fights (most settled at 90 s): after freeflow.

- **Pass 423, the places: sea pillars, rope bridges, a bell frame per place** (the reader of 415: "flat terraces where
  the board has sea pillars and rope bridges", "every bell frame alike").
  - The sea sits far under the road (`harbour.sea.y` -1.6 -> -16): every top stands on its own basalt column (darker,
    the board's wet basalt), the court about 58 m over the water. The tops rise and fall pillar to pillar (gate 6,
    lantern 4, cells 9, Belfry 7, kitchen 10, hall 9; spans climb six times and drop three), where they stepped up.
    Sea stacks (`harbour.stacks`, drawn by `js/sea-dress.js`) stand out of the sea round the road, some over it.
  - The spans are rope bridges (`harbour.bridges`, `ropeBridges` in `js/sea-dress.js`): their pieces `unseen` (the
    collision is the rooms' own, unchanged), planks laid across with gaps, a beam under each side, a rope rail on
    posts along every rail, and a hand cable sagging from a tall post at each corner with hangers to the deck. The old
    pieces were slabs over a stepped wedge, a causeway. No tall posts where the climbing span lands on ledge 1 (the walk
    turns there: camera-walk hidden 6 -> 0); the posts stand 0.8 m out and 2.6 m tall (at the edge and 3.4 m the
    twin bridges' cut the view, 4).
  - Pillar rims a kerb (0.5 m, the guard over it unchanged): the 0.9 m wall hid the drop from the game camera.
  - Each place's bells hang in a frame of their own (`frame` on a bell, `CONFIG.bells.frames`, `js/bell-view.js`):
    the shore's braced driftwood beam and sea-green bell, the gate's red torii, the lantern pillar's paper lanterns, the
    cells' red-roofed shrine, the Belfry's stone piers and great bell, the kitchen's smoke-black A-frame, the sleeping
    hall's tall posts hung with prayer strips, the scriptorium's two-roofed tower, ledge 1's black iron arch, the last
    gate's black and gold with a sun disc. Their posts are drawn by the frame (`unseenPillars` on the room); the
    collision is the same two posts. A bell cut off the Carillon now falls all the way to the sea.
  - Proof: `tests/hushfall-blockout.cjs` (the sea under every top, spans up and down, every span a rope bridge, a frame
    per place); camera-walk 0 desktop and phone; frames `docs/islands/hushfall/places-423/`.
  - Falls now die under the sea (`killY` under a harbour's sea, `js/terrain.js`): at -10 a body hung in the air over it.
  - glitch-sweep: zfight 1 (bar 3), walk 0; fights overlap 25 against main's 54 the same day (the freeflow fights,
    not the places). fresh-play: to the Warden's fall, nothing stuck, console clean; 3 falls a run, as main's own run.
  - Reader (sheet `docs/scorecard/now/camera-hushfall-423-sheet.jpg` with the board, Mosshorn and Hook Rock beside it):
    the frames tell the places apart, no reskin, not dark; FAIL as the board: the tops still read as flat parade
    grounds with Hook Rock's tiled floor and no drop seen, the far pillars pale placeholders, no red-roofed huts.
    Pass 2 of the item starts there.
- **Pass 427, the places 2 of 2: rock tops, basalt columns, the red-roofed huts** (423's reader: flat parade grounds,
  Hook Rock's tiled floor, far pillars pale placeholders, no huts).
  - The tops are the island's own ground: weathered pale rock with broad mottling and cracks, no joints (`ground:
    'basalt'`, a new surface kind and `rock` pattern in `CONFIG.VISUALS.surfaces`), on every pillar, ledge and the court.
  - A top's rim is a broken line of boulders (`'rock'` sides at a low `rockHeight`, `js/scene.js` buildRockFaces), the
    sea seen through the gaps; `rockGuard` (new, `js/terrain.js`) stands the same unseen guard over it as over a rail,
    and the rim stands inside the outline as a rail does (`low` for the camera and sight). Low hexagonal column heads
    of dark basalt break the floor in a band inside the rim (`harbour.columns.crowns`), none at a landing or a post.
  - Every rock is a cluster of basalt columns (`harbour.columns`, `js/sea-dress.js` basaltLand): prisms of uneven width
    and depth with a crease down each face, tops stepping down under the rim, a dark wet foot; stacks have a few
    columns standing over their tops. Only a column's exposed sides are drawn (two sides in one plane z-fought).
    The column faces keep their own dark stone to the top: blending them to the pale cap lit the tall faces white,
    which was most of "pale placeholders". The far island domes are gone; a far ring of stacks fades into the fog
    (`fogDensity` 0.0042 to 0.0032).
  - The red-roofed huts are a Blender model (`tools/blender/hf_hut.py`, `js/baked/hushfall-places.js`,
    `tests/hf-hut-mesh.cjs`): whitewash on a stone step, dark posts, a sagging rust-red roof curling at the tips. Placed by
    `harbour.pieces` (a generic list of baked models, `pieceColors` per slot): on the cells (two), the kitchen, the hall
    and the scriptorium, each on the rim as far as it can from posts, bells and the walk between the spans, its back over
    the drop (with a gap behind it the fresh-play bot stuck: "no path"), its collision a square unseen pillar the size of
    its square stone step; and on a third of the stacks near the road.
  - Frames: `docs/islands/hushfall/places-427/` (`before/`, `e/` the final set, `sheet.jpg`); shots from the level's own
    spots (`shots-*.json`).
  - glitch-sweep: zfight 1 (bar 3), walk 0, fell/stuck/rail/post 0; fights overlap 70, all parried foes (the freeflow
    fights, not the places). The camera passes over a guarded rock rim as a low solid (it counts only rails at their
    drawn height, js/game-view.js boomFit); the camera walk stays clean with it.
  - fresh-play (laptop): to the Warden's fall, rank C, 2 deaths, 1 fall off a span (main's baseline the same day: rank
    D, 11 deaths, 1 fall). Two runs before it failed: once the bot stuck by the hall hut ("no path", the huts then moved
    flush on the rim), once it looped on a Timekeeper behind the scriptorium's bell frame until the run's turns ran out.
  - Reader (sheet with the board): huts PASS, not dark PASS; FAIL on the tops (read as sand fields ringed by stones),
    the drop (no cliff into a teal sea seen from the fight) and the far ring (fades to beige). Cut (pass 427), BACKLOG:
    the next try is narrower tops or a fight edge in view, and a cooler, thinner haze.

## Next

2. The level tools (`camera-walk`, `glitch-sweep`, `fresh-play`, `story-curve`) reading this level, once pass 366's
   level-wide tools land; then `tests/way-finding.cjs` gets the island.
3. The Bell Warden's model to its 14,000-triangle budget (S4b), before the island ships.
