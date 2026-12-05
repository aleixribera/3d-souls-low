# Hook Rock: build log

The island's sheet: `docs/islands/hookrock/sheet.md`. The recipe: `docs/story/island-recipe.md`.

## Step 2, the block-out (pass 370)

`js/levels/hookrock.js` (places, ramps, land, spots, views, walk, scenes) and `js/levels/hookrock-foes.js` (who stands
in each spot, their kind and riot side). Behind #dev: Test grounds lists every `blockout` level; the chart's Hook Rock
is still the stand-in room until the island is built.

Foes are stand-ins until foe behaviour is data (PLAN S5): Chain Gang as the Door Brute, Bolter as the Roof Rat, Turnkey
as the Empty Sentinel, Hound as the Gargoyle, the Trusty as First Mate Odo (`HOOKROCK_KINDS`). They don't riot yet.

### Fight spots

| # | Spot | At (x, z) | y | Place | Foes (kinds) | Checkpoint |
|---|---|---|---|---|---|---|
| 1 | cells | 0, -80 | 0 | Deep Cells | Bolter | |
| 2 | flood | 66, -82 | 0 | Flood Hall | Chain Gang v Turnkey | |
| 3 | stair | 78, -34 | 10 | Seaward Stair head | Hound | |
| 4 | gallery | 78, -4 | 10 | Gallery One | Hound v Bolter | |
| 5 | gallery-end | 76, 32 | 10 | Gallery One, far end | Turnkey | |
| 6 | laundry | 70, 70 | 10 | Laundry (miniboss) | the Trusty | top of the Laundry Stair (47, 74) |
| 7 | mess | 2, 80 | 18 | Mess Hall | Chain Gang v Turnkey | |
| 8 | kitchens | -48, 74 | 18 | Kitchens | Bolter v Hound | |
| 9 | gale | -64, 12 | 26 | Gale Walls | Turnkey v 2 Bolters | |
| 10 | bend | -60, -34 | 26 | Gale Walls, the bend | Chain Gang v Hound | |
| 11 | wall-walk | -14, -50 | 34 | Wall Walk | Bolter | |
| 12 | light-foot | 10, -50 | 34 | Lighthouse Foot | Turnkey and Hound | |
| 13 | landing | 4, -8 | 42 | Landing | Bolter v Turnkey | lamp room (0, 15), y 48 |
| | hr-bertil | 2, 46 | 52 | the Yard, 40 x 28 m | Big Bertil | |

Arenas beside the others: Corvel's deck 14 x 44 m; Hook Rock's yard 40 x 28 m; the sheets' Hushfall court 24 x 20 m and
Mosshorn nave 52 x 26 m.

### Plan judge (recipe step 2)

One fresh judge on `hookrock-plan.jpg` with the recipe's plan prompt: PASS, no bare box, no row of the same rooms, the
way winds. Its worst find: the east run (fights 3-6) is a long, near-straight strip of like segments, and the central
plateau is unused but for the summit stair. Next look pass: bend Gallery One, and use the plateau (Bertil's hand).

### Load (recipe step 2)

`node tests/hookrock-blockout.cjs` (this PC, 2026-12-05): the level file's work at load 0.12 ms against Corvel's 7.2 ms;
its terrain build 4.8 ms against Corvel's 3.6 ms (shaped floors), held within twice Corvel's.

### The walk

`camera-walk --level=hookrock --clip=hookrock-walk` on the laptop (2026-12-05): the game's own movement walked the
`route` from the cell to the yard, 652 m, no point unreached, no stuck; `docs/scorecard/now/camera-hookrock-walk.mp4`
(94 s). Seen in it: on the lamp and yard stairs, walled both sides and 12 m wide, the camera sits low and close on the
player's back. Without the clip (`--no-shots`, merged with pass 366's tools): 652 m in 94 s, stuck 0, hidden 0, cut 0,
jump 6 -> 2 once a laundry pole left the walk line; the 2 left are at your cell door as the opening scene hands back
(Corvel's walk: hidden 8, cut 10). The camera pass widens them or opens their walls to rails. (The laptop's ffmpeg has no libx264: the clip
was encoded on this PC from its frames.)

### How to see it

- Plan: `node tools/corvel-plan.cjs hookrock` -> `docs/scorecard/now/hookrock-plan.jpg`.
- Frames at each place, top and side: `node tools/level-frames.cjs hookrock` (or `remote-test --pull docs/scorecard/now ...`).
- The walk: `node tools/camera-walk.cjs --level=hookrock [--clip=hookrock-walk]` walks the level's `walk` (tools/level-way.cjs).
- Play: open `combat-arena-3d.html#dev`, Test grounds, "Hook Rock, block-out".

### Next (the sheet's "Build first")

The riot rule as data on a spot; the four kinds as behaviour data; the hand sweeps and the torn roof; the Trusty;
Bertil's new moveset; storm light and rain; the island added to the tools that still read only Corvel (pass 366).

## Step 3, its own foes (pass 380, 1 of 2)

Five Blender figures (`tools/blender/hr_*.py` on `tools/blender/hookrock_kit.py`, packed in `js/baked/hookrock-foes.js`),
worn by `js/data/hookrock-kinds.js` and placed in every fight in place of the stand-ins (`HOOKROCK_KINDS[kind].enemy`):
Bolter 2,885 triangles (crouched, arms to the knees, two shivs), Turnkey 2,936 (gaunt, stovepipe, key, lamp, apron),
Chain Gang 5,856 (two bodies on one skeleton: two enemies' budget), Hound 2,964 (four legs, `gait: 'four'`, cage
muzzle), the Trusty 4,011 (a boss's budget: the miniboss; his doll in a cage on a chain). Simple attacks with tells
each (no riot yet). Checks: `node tests/hookrock-foe-figures.cjs`; frames `node tools/hookrock-foe-frames.cjs`
(`docs/scorecard/now/hookrock-foes-*.jpg`). Each sculpt's stance preview: `tools/blender/out/previews/hr_*-stance.png`.

Judges (3 blind, lineup + fights beside Bertil): told apart 1/3, finished 0/3. Their gaps, for pass 2:
- The Chain Gang reads as two separate slim striped men, "the same kind twice"; with the Bolter, three striped humans
  told apart by stripes, not build. Make the gang one mass: bigger, wider, hunched together, the chain and ball huge.
- All five small, dark and low in detail next to Bertil's layered props and saturated colour: bigger heads and faces,
  bolder colour blocks (the warders' rust and slate brighter), layered props (keys, lamps, cuffs) that read at 10 m.
- Glitch sweep (`walk fights --level=hookrock`): the walk is clean (desktop and phone: inside 0, close 0, blocked 0),
  but the fights show 134 frames where a foe's figure presses into the player in contact (gap under -0.35 m; worst
  -1.17 m). Mostly the Hound (its long body reaches past its round body radius), the Bolter in hr-gale, the Trusty in
  hr-laundry. Pass 2: give each kind a body radius (or a stop distance) that fits its figure, then re-run the sweep.

## Step 3, its foes, pass 2 (pass 383)

- The Chain Gang is one hunched mass now: a fused striped back under one iron-strapped wooden yoke with a brass padlock,
  two heads thrust out under it (a black beard, a red wool cap), two huge outer arms with cuffs, four short black legs, a
  spiked ball (5,908 triangles, two bodies' budget).
- The Bolter is bare to the waist, all ribs and long arms, a red rag bandana and the torn shirt knotted at his middle,
  broad bright shivs: told from the striped gang and the Trusty by build and skin, not stripes.
- The Turnkey wears Bertil's card blue (a light cloth: in cel the texture sets the value), a chunkier lit key, a lamp
  twice the size, a bigger ring of manacles. The Trusty: bigger head, a big blue cap and badge, a blue neckerchief, a
  broad belt and buckle, a bigger cage. The Hound: a broad red collar with long iron spikes, a pale muzzle, warmer fur.
- All five bigger (scale Bolter 1.6, Turnkey 1.55, Chain Gang 1.75, Hound 1.6, Trusty 1.85) with a cold moon rim
  (`rim` 1.6, `rimColor`) and lit props (`lift`) so they read at night at 10 m.
- Bodies fit the figures: `bodyRadius`, `front` (what each carries ahead always) and `lean` (its run and blows).
  `glitch-sweep fights --level=hookrock` (laptop): pressed-in frames 142 -> 55 -> 20 -> 0, foes inside each other 0.
- Judges (3 blind, bar `hookrock-foes-383`): told apart 3/3 (met), finished next to Bertil 0/3; one recheck: 1 of 11
  gaps fixed (the Turnkey no longer navy on navy). Still open, BACKLOG `Cut (pass 383)`: the Hound reads as a brown
  upright block head-on (no dog head, collar or muzzle at 10 m); the Turnkey and Bolter thin next to Bertil, the key a
  pole; the Bolter's shivs don't read; the Chain Gang's ball lost by the bodies.

## The riot (pass 387, 1 of 1)

The island's big idea as data: `js/riot.js` (the engine names no level). A gated zone opts in with `riot` (true, or
`{ start, near, notice, brawl, floor, harm }` over `CONFIG.riot`), each of its foes with `side`; a foe's def says whom it
goes for with `moves.riot.prey` (`nearest`, `weakest`, `strongest`). `js/levels/hookrock.js` makes every fight of two
sides a riot (7 of 13: flood, gallery, mess, kitchens, gale, bend, landing; the Lighthouse Foot's pair hunt together).
- The player within 22 m on its floor starts it; the sides fight each other (blows at 0.4, never below 0.35 of a bar).
- Strike one first: he turns on you, the other keeps hitting him. Stand within 6 m for 1.6 s: both come.
- A foe's swing, drop or ball meets any body of the other side, and the one it meets turns on the striker.
- Moves (`js/data/hookrock-kinds.js`): Bolter darts and flanks, goes for whoever is losing; Turnkey stalks, takes the
  biggest; Chain Gang a heavy stalk, the nearest; Hound circles to your back, the nearest; the Trusty stalks by his doll.
- Checks: in-page `Riot:` (2 tests), `node tools/riot-clip.cjs` (`docs/scorecard/now/riot-fight.mp4`, sheet and frames):
  the Turnkey struck first, the Chain Gang finished him. Blind judge (sheet only): "two warring factions ... the player
  a third party in their riot", medium; its fix: show whom each foe targets once the player joins (BACKLOG).
- Not yet: riots online (the lobby's Story fights fight the players as before); the Turnkey's cell door, the Hound's pin.
- Sweep (`glitch-sweep fights --level=hookrock`, laptop): overlap 24 and foe figures inside each other 20, against 2 and
  0 on main before it (overlap is over its bar on main too). The player's: mostly striking a parried Chain Gang in the
  flood (16); the foes': riot swings whose figures pass into the other side's body. Rush curve unchanged (36/45, same
  per boss); fair-attacks, foe-moves, blockout, foe-figures, way-finding, rush-flow, in-page Riot/hr/Corvel 20/20 green.
- Next: hold riot foes' figures apart (a swing ends at the prey's figure, not inside it) and the parried-foe press.

## Clean sweeps (pass 397)

- **Parried reels** (`reel`, m, an opt-in foe field, js/enemy.js `reelOut`): while parried, a foe's body keeps that much
  further ahead (on top of `front` and `lean`), grown in over `CONFIG.player.ahead.ramp`; a blow on its figure there
  still lands (js/combat.js `Hitbox.overlaps`), so the opening the parry gave is not pushed out of reach (in-page
  `Reel:`: it failed 380 -> 380 at 3.46 m without that, passes with it). Bolter 0.6, Chain Gang 0.75, Hound 0.5: their
  reels reached 0.56, 0.7 and 0.5 m past their bodies.
- `glitch-sweep fights --level=hookrock` (laptop; the bot's fights vary run to run): main before it overlap 2 (Chain
  Gang parried) and foes inside 1 (Bolter and Turnkey at the landing, bodies 0.15 m inside each other); after,
  no parried foe pressed in (see STATE for the last run's counts).
- **The camera on the lamp and yard stairs:** the walk now finds no tight spot there (boom full, hidden 0, cut 0;
  pass 343's stair boom). Its two `jump` steps at the cell door were the walk's own: the level's result opening
  (the walk skips the fights) held the world one step, read as the camera stopping dead. `tools/camera-walk.cjs`
  closes it as it does a scene. `camera-walk --level=hookrock`: jump 2 -> 0, every count at its bar.
- **Whom each rioter is after:** once you join a riot (strike one, or walk in), a red "!" stands over each foe after
  you; one still on a rival has none (`riot.onPlayer`, js/foe-kit-fx.js; explained once by its mark line).
  `docs/scorecard/now/riot-fight-3.jpg`.

## The fights finished (pass 401)

- **The looks** (BACKLOG `Cut (pass 383)`): the Hound's head bigger and thrust out ahead of its chest, ears pricked, a
  pale steel cage muzzle with thick bars and a pale chest blaze, so head-on it is a dog's face, not a brown block; the
  Bolter burly (shoulders 0.27 -> 0.32, roped arms, big fists) with broad long shivs; the Turnkey in a full greatcoat
  with padded shoulders and a short cape, a brass band on his stovepipe, a rust belt, and a brass key with a big ring
  bow and stepped teeth; the Chain Gang's ball round, smooth and steel, hung out wide of the bodies.
- Judges (3 blind, bar `hookrock-foes-401`): told apart 3/3; finished 0/3 in round 1 (the Hound's cage, the key "a club
  or oar", the ball "a lumpy blob"); one recheck: 4 of 5 gaps FIXED, the last (the Turnkey's coat plain from behind)
  called POLISH, not blocking. Frames: `docs/scorecard/now/hookrock-foes-*.jpg`.
- **The miniboss's own idea** (the sheet's "Favourite"): below half his bar the Trusty holds his doll's cage up and
  screams for Bertil (1.5 s), and Bertil's blow falls out of the storm on the spot marked under you (a `bolt`; roll
  off the mark). Data only (`trustyCall`, `hpBelow: 0.5`). Clip: `docs/scorecard/now/hookrock-trusty.mp4` and stills.
- Tried and backed out: the Laundry as a riot against the Trusty (two convicts on him). The convicts never landed a
  blow on him in `tools/riot-clip.cjs .scratch/trusty hr-laundry 40`, and fattening the bodies' spacing (leans 1.0)
  for the sweep stopped the flood riot's blows too (in-page `Riot:` 1 blow in 12 s): a foe's reach to a rival stops at
  the rival's body, not its figure. BACKLOG.
- **Bertil in his yard:** `might` { damage 1.4, health 1.8, pace 1.35, rest 0.7 } (was damage 0.7: he fell at the
  first try 15 times in 16). `CLIMB=1 node tools/story-curve.cjs 16 --level=hookrock`: tries 4.0 (the 3-6 band of a
  late island), the climb's foes 1-36% each, the Trusty 0.34 of Bertil's toll. Below damage 1.4 the tries stayed under
  2 at any health or pace (damage 0.75-1.1 with health 1.7-2.5: tries 1.2-1.5), so his blows sit at the Story cap of a
  third (median); the climb's "4-5 blows" check fails with it, and four lone fights (cells, stair, gallery-end,
  wall-walk) stay under a tenth of his toll.
- `tools/island-walk.cjs hookrock` (laptop, `ARENA_FAST=8`): every fight walked in, settled and out, both checkpoints
  set; it fails on the way to the yard, the player falling at (0.9, -6.6) y 40.4 off the landing (no level change in
  this pass), so the walk never reached Bertil. Next pass on the island.
- `glitch-sweep fights --level=hookrock` (laptop): main before this pass overlap 11, foes inside 10; after, overlap 5
  (the Turnkey parried and staggered: his key and bow reach 1.0-1.3 m past his body) and foes inside 1. With leans 1.0
  it read 0 and 0, but that spacing stopped the riots' blows (above). Open: the Turnkey's reach, without wider bodies.

## The fights finished, pass 2 (pass 403)

- **The walk falls off the landing:** pass 401's own entrance scene (`hr-bertil-in`) starts at the yard stair's foot
  (y 48) and sets the player at (0, 30) in the yard (y 52); its placement looked for a floor only a step above him, so
  he stood under the yard and fell through the island (the walk's fall: first below the floor at 0.9, 39.8, `fall`). A
  scene's `then.at` may now name its floor, `[x, z, y]` (js/story-cutscene.js placeThen, validate.js); the yard's is
  `[0, 30, 52]`. `tests/hookrock-blockout.cjs` sets every trigger scene of Hook Rock and Corvel going from each corner of
  its trigger and checks he lands on the top floor (fails before). `tools/island-walk.cjs hookrock` (8x): all ok, the
  boss in his arena, the result shown; it now prints where a fall first began.
- **Riot blows reach a wide rival** (pass 398's Torchboy idea): a foe's blow on a foe of another side reaches past the
  rival's wider body (bodyRadius over radius) and what it leans toward the striker (js/riot.js `reach`, an `extra` on
  Hitbox.overlaps). The striker's own lean is not added: it holds the player off too, so its blows already reach past it.
  In-page `Riot: a blow has the same spare reach ...`: each Turnkey and Chain Gang blow has the same spare reach on the
  rival as on the player, both held where separatePair holds them (catches a short or a long reach).
- **Wider bodies:** leans Turnkey 0.9 -> 1.0, Hound 0.6 -> 1.0, Bolter 0.65 -> 0.8; the Trusty stays 0.5 (at 1.0 his
  Shove Off, 2.56 m, would miss a player held 2.61 m off; he fights alone). Parried reels: the Trusty 0.8 (none before:
  his cage arm swung 1.1 m into the player's blow, 19 frames in one sweep), the Chain Gang 0.75 -> 0.95. The Flood riot in 12 s: Chain Gang 1 blow,
  Turnkey 6 (main 1 and 5).
- **Bertil's blows against the climb** (`LEVEL=<id> story-curve 24`, same mode for all): Brann tries 1.3, blows median
  20%; the Hunger 1.7, 23%; Bertil 4.0, 33% (2 blows from one-from-death). It climbs, and Bertil sits in the plan's
  3-6 band for a late island; 401 found lower damage drops him under 2 tries (here damage 1.15, health 2.2: 2.0). Not
  tuned. The Hunger under its 2-4 band is Mosshorn's.

## Ready for players, and the stall (pass 407)

- **The door:** Mosshorn's nave door (`mh-out`) sails on to Hook Rock for every player; the island leaves Test grounds'
  block-outs ("Hook Rock"). `node tools/island-door.cjs --from=mosshorn --door=mh-out`: Mosshorn won, the player walks
  into the door, Hook Rock loads in the Story, saved there, its opening plays, console clean (`docs/islands/hookrock/final/door-*`).
- **The riot's fling** (js/foe-moves.js `arc`): a darting or circling foe aims at a point on an arc round its target,
  and in a riot it was given the distance less the prey's pad (js/riot.js `pad`), so each step pulled it in by the pad
  (25-40 m/s); body separation pushed the pair apart and both slid along the Gale Walls, the Turnkey off the sea side, the
  Bolters onto the next floor. The arc now runs on the true distance, and never faster than the move itself.
  `.scratch`-style probe (moves per step of hr-gale's three): 179 steps over 0.15 m before, none over 0.3 m after.
- **Walk-home** (js/enemy.js RETURN, `CONFIG.enemy.returnGiveUp` 4 s): a foe walking home that gets no nearer for 4 s
  (it walks straight: another floor or a wall between) is set back at home, so a fight is never left unwinnable.
- **fresh-play's bot** walks to a live foe away from its post (it stood at an empty post for 11,800 s), joins a riot
  whose foes are busy with each other (riot.prey) as it already walked up to `still` foes, strikes a foe that only a blow
  wakes (Hushfall's at prayer: 10,000 s at hf-shore's post), and counts a fight only within 40 m (Hushfall's hall woke
  240 m off at the start and held it 150 s). Flood, kitchens and gale riots were settled by script at 150 s; now none.
  Hushfall's fresh-play now reaches the Warden's fall (all ok, 2948 s; its leash churn and 5 settled fights are its own).
- **Rail guards** (data, as Corvel's pass 386): Hook Rock's rails stand over drops, and bodies went over the 1.1 m
  rail (fresh-play fell off Bertil's yard at -10, 51.8): `railGuard: 3` on every room and stair rail.
- `fresh-play --level=hookrock`: stuck 0, no fight settled, no fall, Bertil falls, console clean (`docs/islands/hookrock/final/fresh-play.txt`).
  `camera-walk --level=hookrock` (laptop): 652 m, hidden/cut/jump/stair 0.
- Boss tries at 64 fights (`tools/story-curve.cjs 64 --level=<id>`), not tuned (freeflow replaces it): Brann 1.1, the
  Hunger 1.5, Bertil 3.0. Pass 400's 4.0 for the Hunger was 8 fights' noise.
