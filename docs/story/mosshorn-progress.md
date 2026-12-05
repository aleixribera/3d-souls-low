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
