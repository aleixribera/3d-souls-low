# Mosshorn: build log and fight-spot table

Island 2, the Antlered Hunger's sinkhole (PLAN S5, `docs/story/island-recipe.md`). Sheet: `docs/islands/mosshorn/sheet.md`.

## Pass 369: the block-out (recipe step 2)

- Level `js/levels/mosshorn.js` (new, nothing taken from Corvel), foes `js/levels/mosshorn-foes.js` (stand-ins).
  The geometry, spots, chase legs and scene stands are `MOSSHORN_PLAN`; the level is `MOSSHORN`.
- Shape: a hole 152 m across, centred on (0, 0). Eight shelves along its wall (rim y 48 down to the grotto y 3),
  joined by turned stairs that meet each shelf edge to edge; the wreck's deck out over the hole; the fen (y 0) round
  the temple's north side; the nave (y 1.2, 52 x 26 m) in the middle of the floor, open to the hole above. Its south
  half is black water (the harbour's sea at y -0.7). One road, every point lower than the last: 666 m rim to nave,
  13,400 m² walkable (Corvel ~21,000).
- Reached as the campaign reaches islands: Corvel's chart, Mosshorn, Set sail. **#dev only**: without `#dev` the
  door still goes to the stand-in room (`story-hunger`) until the foes are real.
- Stand-in foes: Crew -> Harpooner, Barrelback -> Pillager Brute (`doorBrute`), Capman -> Bowman, Yearling -> First
  Mate Odo. Boss: `antlered` (today's moves; its new moveset is a later step).
- The wreck's 20 m drop is a 38 m root stair (`root-slide`) until the miniboss pass builds the set piece.

### Fight spots

Bearing: degrees clockwise from north, from the hole's centre; r: metres out.

| # | Spot | Where (bearing, r) | y | Clear radius | Place | Foes (stand-ins) |
|---|---|---|---|---|---|---|
| 1 | `rim` | -40, 62 | 48 | 12 | the rim landing | Crew |
| 2 | `hat-hill` | 0, 61 | 44 | 12 | Hat Hill, a bulge 6 m into the hole | Crew + Capman |
| 3 | `caps-a` | 44, 61 | 38 | 11 | cap bridges | Barrelback |
| 4 | `caps-b` | 86, 61 | 34 | 11 | cap bridges, lower | 2 Crew |
| 5 | `wreck` | 122, 46 | 30 | 7 x 11 deck | the Hanging Wreck | **Yearling** (miniboss) |
| | checkpoint 1 | 170, 64 | 12 | | the crash site | |
| 6 | `root-stair` | 201, 64 | 6-12 | 8 (16 m stair) | on the Root Stair | Barrelback |
| 7 | `hollow` | 219, 60 | 6 | 11 | the root hollow | Crew + Barrelback |
| 8 | `grotto` | 254, 61 | 3 | 10 | the glow grotto | Capman |
| 9 | `fen` | -78, 35 | 0 | 14 | the Spore Fen, west | Crew |
| 10 | `fen-centre` | -8, 34 | 0 | 14 | the fen, north of the temple | Crew, Capman, Barrelback |
| 11 | `fen-pools` | 48, 36 | 0 | 12 | the fen pools, east | 2 Barrelbacks |
| 12 | `temple-steps` | (40, -2) | 0 | 12 | before the temple's east door | 2 Crew |
| | checkpoint 2 | (35, 0) | 0 | | the temple door | |
| 13 | `mh-hunger` | (-14, 0) | 1.2 | 52 x 26 nave | the flooded nave | **the Antlered Hunger** |

19 foes in 12 fights (Corvel 15 in 9): six of 1, five of 2, one of 3.

### The chase and the scene stands

`MOSSHORN_PLAN.CHASE` (4 legs: glimpse, caps-charge, slide-run, fen-stalk; each where the Hunger shows, its run and the
hiding places, boulders standing in) and `MOSSHORN_PLAN.SHOTS` (8 stands: opening, glimpse, wreck, drop, drag,
lights-out, temple-door, antlers). Nothing reads them yet but the walk tool and the test.

### Load cost (recipe step 2)

Measured on PC-ALEIX, `node tests/mosshorn-blockout.cjs` (it asserts the first and bounds the second):
- the level file's own code, which every simulation runs: **0.8 ms** (Corvel's: 20 ms, its house fitting);
  `engineContext()` 195 ms before the level, 204 ms after (noise);
- its terrain, built only when the level is played: 9.5 ms (Corvel 3 ms): its long curved walls are many 0.5 m
  pieces. Under the test's 40 ms bound; a later pass can coarsen the wall arcs if it matters.

### Proof

- `node tests/mosshorn-blockout.cjs`: data valid; more foes and fights than Corvel; the road on a floor every metre,
  never rising; no floor over another; spots on floors inside their triggers; load cost.
- `node tests/way-finding.cjs`: Mosshorn added (no gates, every zone a way, scenes end on a goal, won by the boss).
- `node tools/corvel-plan.cjs mosshorn`: the plan, `docs/islands/mosshorn/blockout/plan.jpg`.
- `node tools/mosshorn-walk.cjs` (laptop: `remote-test --pull docs/islands/mosshorn/blockout node tools/mosshorn-walk.cjs`):
  Corvel's chart to Mosshorn, every place and scene stand at the game camera, the road walked by the stick from rim to
  nave, the Hunger's fall and the result. Frames and `mosshorn-walk.txt` in `docs/islands/mosshorn/blockout/`
  (`sheet.jpg` all of them; `camwalk-mosshorn-*.jpg` camera-walk's flagged steps). Each fight is framed as the walk
  wakes it: frames taken by teleporting ahead came out black below the wreck. The scene-stand frames
  (`mosshorn-shot-*`) still mostly show the nave from the player: the stands are data; the scene pass glides to them.

### Left for the next steps

- The level tools read any level since pass 366: Mosshorn gives them its `walk` (`MOSSHORN_PLAN.WALK`, the same way
  down `tools/mosshorn-walk.cjs` walks). `camera-walk --level=mosshorn` ran in this pass on the laptop: 579 m walked,
  stuck 0, hidden 0, cut 0, jump 2, stair 3 (its bar fails on jump and stair: step 7, the camera's pass, takes them).
  It needed one fix: it read the route's floor at y 30 and 40, under Mosshorn's rim (48): it now takes the walk's y; `glitch-sweep`,
  `story-curve` and `fresh-play --level=mosshorn` belong to the steps that bring real foes and the camera work.
- The real foes (step 3, once foe behaviour is data), the Yearling and the drop (step 4), the Hunger's new moveset
  and the chase's behaviour (step 5), glow-cap light and dressing, music (its own pass).

## Pass 389: the chase (the island's big idea, step 1 of 2)

- Engine: `js/story-chase.js`, any Story level's `story.chase` (checked in `js/validate.js`, tuning `CONFIG.chase`).
  Between fights the boss hunts you in legs: it shows and holds (the tell), walks its way, hunts you (pass 374's
  stalk-then-rush, in m/s: 5.4 walking, 13 charging, from 9 m), lowers its head 0.75 s and charges in a line past
  where you stood. You get away by running (open 12 m on it, or a charge that misses), hiding (a glow-capped nook
  against the wall: it sniffs there and goes), rolling or jumping through a charge. Caught: knocked down for 30% of
  your bar, nothing learned. Each way you got away flashes a lime print where you stood.
- The boss's zone waits unseen and still until the legs are run, or you walk into the nave (which ends a leg still
  running). In the nave the antlers scene (`mh-antlers`) goes up its antlers and lights one glow-cap per way it saw
  you get away, one every 0.9 s, the line saying which ("It remembers how you got away: you ran and you hid."); it
  starts the fight knowing those moves (ran: Thicket Charge; hid: Canopy Drop; rolled: Moss Rake; jumped: Hat Rack).
  A save carries the legs run and the habits seen (`chase`, an optional field: old saves read as before).
- Mosshorn's four legs (`MOSSHORN_PLAN.CHASE`): the glimpse from the rim (seen, not fought), the caps charge after the
  cap bridges (2 charges, 3 nooks), the slide run after the wreck (2 charges, 3 nooks), the fen stalk after the fen's
  first fight (1 charge; then it wades in at the temple door).
- Proof: `node tests/mosshorn-chase.cjs` (each escape on Mosshorn's floors, caught, the boss held and fed, the reveal,
  the save, a broken chase refused); `tools/mosshorn-chase-clip.cjs` (laptop: `remote-test --pull
  docs/islands/mosshorn/chase node tools/mosshorn-chase-clip.cjs`): the caps leg run away from and hidden from, then
  the antlers scene, in `docs/islands/mosshorn/chase/` (`chase.mp4`, `chase-sheet.jpg`). A blind reader of the sheet
  named the rule ("between fights a big antlered stag hunts you ... you outrun it or you hide") and the caps ("a tally
  of how you escaped"), medium confidence; its confusion: nothing on screen says the stag can't be fought there.
- Left (step 2): the Hunger's leg charges are drawn with its upright Thicket Charge (four-legged attacks are cut to
  BACKLOG); the takes are filmed from a camera over the hole (the game camera stays behind the player and would show
  one body); the lime prints don't stay on the ground; the slide run and fen stalk are untested in the page.

## Pass 394: the chase, step 2 of 2

- It can't be fought in a leg, and the screen says so: a blow within `CONFIG.chase.glance` m of it sparks off it with a
  guard's clang (`chaseGlance`), and the first one says "It can't be hurt here."; the first leg that charges says
  "Run, or hide in the glowing caps." as it shows (the chase's `told.warn`, `told.glance`, each once a visit, 40
  characters at most in `js/validate.js`). It was never in `Game.enemies`, so nothing locks on it.
- Each escape leaves a lime ring on the floor where you got away, kept for the visit (the newest `CONFIG.chase.prints`).
- Played as a player would: `tools/mosshorn-chase-legs.cjs` (laptop: `remote-test --pull docs/islands/mosshorn/chase
  node tools/mosshorn-chase-legs.cjs 10`) plays each charging leg in the real page with the real body, 10 tries a
  way, each with its own reaction time (0.3-0.6 s) and dash distance: run (away along the way, dash out of each
  charge), hide (nearest nook not behind it), flee (run, never dash), late (react at 1-1.6 s), fight (walk up and
  swing). Result in `docs/islands/mosshorn/chase/chase-legs.txt`. The slide run was a dead end: it showed between the
  wreck's deck and the way on, and a player who didn't dash was caught 6 of 6 and no nook could be reached. It now
  waits until you are off the deck toward the slide (`trigger`) and comes behind you: run, hide and flee all 10/10.
- The clip (`tools/mosshorn-chase-clip.cjs`) is now the game's own camera, with a fight take first (swing, glance,
  dash, knocked down).
- Cut (pass 394): Mosshorn's own foe kinds as data (step 5's stand-ins stay; the sheet and pass 374's move blocks wait).

## Pass 396: Mosshorn's own foes, and the chase's small fixes

- The chase (the loop's calls): a leg may hunt at its own pace (`hunt`, m/s; the caps' stair 6.3, the slide 5.1), so a
  careless runner (reacts late, stops to look back, never dashes) is caught about 1 in 3 and an attentive one or a hider
  never (measured, 10 runs a way: careless caught caps 4/10, slide 4/10, fen 8/10, 16/30 in all; run and hide got
  away 10/10 on every leg): `tools/mosshorn-chase-legs.cjs` gains `careless` (exit 1 outside 15-55% over the three legs). The sword is
  sheathed while a leg hunts you (`player.sheathed`, drawn in `js/player-pose.js`; a blow draws it). In a nook "Hidden.
  Stay still." shows and that nook's caps light white-cyan (`chaseHidden`). Its notices hold `CONFIG.chase.told` s (5).
- The foes (`js/data/mosshorn-kinds.js`, placed by `js/levels/mosshorn-foes.js`; stand-ins gone), each its own Blender
  figure (`tools/blender/mh_*.py` on `hookrock_kit.py`, `js/baked/mosshorn-foes.js`, `tests/mosshorn-foe-figures.cjs`):
  - **Crew** (8): stag-skull mask under an antler crown lit lime, red coat in rags, two boathooks. Stalks in, pairs take
    opposite sides (`pack`). Tine Sweep and Fling are `learns` attacks: escaped once, the next comes with a follow-up
    (the sweep swept back high; a feint hook, then the fling). Snap is the deflect.
  - **Barrelback** (6, the mover): a crab in a rum cask, pink glowing barnacles, a great coral claw. `sidestep` only, 6
    m/s. Great Snap (deflect), Claw Clamp (roll only, a seize), Burrow (a `burrow` hit: the ring of the heave chases you).
  - **Capman** (5): a glow-cap 3 m across that never steps (`still`) and stands as a cap until you come within 5 m.
    Root Burst (a bolt with `look: 'root'`: a cyan crack under you, then a root, `js/storm-rend.js`), Cap Slam (roll out
    of the ring), Spore Puff (a cone). The grotto has two (alone, one never touched the test bot): 20 foes in 12 fights.
  - **the Yearling** (miniboss): the Hunger's calf on four legs, moss mane, young antlers with pink glow-caps. Snuffle
    and Snap, Tine Sweep, Ravening (deflect the third). Story-curve CLIMB: 0.73 of the boss's toll, between the foes'
    (0.14-0.35) and the boss's.
- Checked: three blind judges told the four apart 3/3 and called them finished 2/3 (one failed the Capman's cap as a
  flat disc); the glitch sweep's fights have no foe pressed into the player (the Barrelback's and the Capman's bodies
  widened); `tools/mosshorn-walk.cjs` walks rim to nave, every fight wakes, the Hunger falls.
- Left: the fen stalk catches careless runners 8 in 10 (its pace, not the others'), the Capman's cap shading, the
  grotto/wreck/fen-centre fight frames drawn black, the Crew's crown tips lighting as it learns (`js/finale.js` marks are bosses' only), the Barrelback's flip after
  two deflects and its cask roll, the Spore Puff's blur, the Yearling eating the deck's lights, the wreck's drop.

## Pass 400: Mosshorn for players (recipe step 9)

- **Reachable without `#dev`** (its own commit, on `wip/pass-400` until Mosshorn's track is on main: without it
  `tests/music-islands.cjs` fails): Corvel's chart sails every player to `mosshorn` (`js/levels/corvel.js`); the old stand-in
  room `story-hunger` stays defined only so a save made in it still loads. The save format is unchanged (no bump).
  `tests/mosshorn-blockout.cjs` holds it; `.scratch`-free proof: a page with no `#dev`, Corvel won, its helm, the chart's
  Mosshorn, Set sail, Mosshorn's opening (`docs/islands/mosshorn/final/mosshorn-00..03-*.jpg`).
- **The fen stalk:** it caught 8 of 10 careless runners because the level's `walk` ran from the fen's west fight straight
  to its centre across the temple plinth's north-west corner: the scripted runner pressed into the plinth and crept along
  it (pace 4.6, 4.0, 3.6 all caught 6-8 of 10). The walk now goes round the corner (`P(-50, 36)`), and the leg hunts at its
  own pace (`hunt: 4.6`). `tools/mosshorn-chase-legs.cjs 10`: careless caught caps 4/10, slide 4/10, fen 2/10, **10/30
  (33%)**; run and hide got away 10/10 on every leg; blows glanced 4.
- **The black frames** were the capture tool, not the game's light: `tools/mosshorn-foe-frames.cjs` stood the player 10 m
  back from the Yearling, off the wreck's deck over the hole; `world.floorY` gave -Infinity, and every frame after it (the
  grotto, fen-centre) drew nothing. It steps toward the foe until it finds a floor; `tools/frames.cjs` fails such a shot
  instead of poisoning the rest. Every fight frames lit (`docs/scorecard/now/mosshorn-foes-fight-*.jpg`).
- **The climb** (`CLIMB=1 node tools/story-curve.cjs 8 --level=mosshorn`): the second half was easier (18% a fight against
  30%, the Yearling's 79% above). Later fights take bigger `might` (`js/levels/mosshorn-foes.js`, data only): first half
  30%, second 32%, no fight under a tenth of the boss's; the boss 131%, **tries 4.0**. A level's band is now data:
  `story.tries: [3, 6]` (PLAN S5; validated), which story-curve holds it to (1-3 without one). CHECKS: ok.
- **fresh-play** (`--level=mosshorn`, laptop): rim to the Hunger's fall, **stuck 0**, no fight settled by script, console
  clean, checkpoints mh-wreck and mh-temple-steps, the forced death keeps the fights before won; 4 deaths (2 at the boss),
  rank C, 1033 s. Its bot kept its distance from a lone Capman (it never steps) and the grotto and fen-centre fights were
  settled after 150 s; fresh-play now walks the floor's path up to a foe that never steps.
- **The glitch sweep** (`walk zfight fights --level=mosshorn`): walk inside 0, close 0, stuck 0, fell 0; figures pressed
  into the player 36 (the Hunger 27 in its recovery, a parried Capman 6, a parried Barrelback 3). The Hunger leans 1.4 m in a
  Story fight (`lean`, pass 398's rule: Rush keeps none), the Capman and Barrelback reel 0.5 and 1.0 m when parried (`reel`):
  `--zone` reruns: grotto 0, fen-pools 0, the Hunger 13 (all in its parried reel; a boss's `reel` would reach Rush, left).
- Left: `camera-walk --level=mosshorn` hidden 0, cut 0, jump 0, **stair 4** (two steps each on the root slide and the Root Stair,
  jerk 0.14-0.15 m a step: the boom closing in as the shelf above comes behind the camera); `glitch-sweep zfight` 8 coplanar pairs of 1 m² or more (bar 3,
  white merged pieces on the shelves); a fresh reader called it **not a reskin** of Gull Rock and Corvel, and its worst find
  is that it is too dark and all one blue: the player a black shape on a dark floor (`player-contrast-check` next).
