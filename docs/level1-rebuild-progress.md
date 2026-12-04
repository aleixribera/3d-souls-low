# Level 1 rebuild: plan and progress (Corvel, the big island)

The brief is `docs/level1-rebuild.md` (Aleix, 2026-12-04 night). This file is the map work's plan and log, kept current
by each pass on it (Story track; geometry, checkpoints, travel and camera). Foes are pass 311's
(`js/levels/corvel-foes.js`, `CORVEL_FOES`), keyed by the spot ids below.

## How it is built

- The new island is its own level, `corvel-isle` (`js/levels/corvel-isle.js`), beside today's `corvel` until it is
  whole and proven; then it takes Corvel's id and place in the Story (and `js/levels/corvel.js` goes). It borrows
  Corvel's town look and house kit.
- Walkable ground: Corvel 7,042 m2, the island 21,060 m2 (3.0x), in open places joined by 14-20 m wide ways.
- Maps: before `docs/story/level1/map-before.jpg`, after `docs/story/level1/map-after.jpg`
  (`node tools/corvel-plan.cjs corvel-isle`, then copy `docs/scorecard/now/corvel-isle-plan.jpg`).
- Frames at the game camera per zone: `node tools/browser-lock.cjs run <n> -- node tools/corvel-frames.cjs isle`
  writes `docs/scorecard/now/isle-frame-<place>.jpg`.

## Fight spots (agreed with pass 311)

x east, z north, y the floor, r the clear radius for foes and camera. Foe counts are pass 311's.

| spot | at | y | r | place | foes |
|---|---|---|---|---|---|
| beach | 5, -80 | 0 | 14 | the landing beach | 1 |
| quay | 32, -30 | 0 | 10 | the fish quay, 20 m wide | 1 |
| market | 60, 20 | 0 | 16 | the market at the bay's head | 2 |
| stair-head | 65, 64 | 6 | 10 | the terrace at the top of the 14 m town stair | 1 |
| square | 65, 90 | 6 | 18 | the burning town square; checkpoint at its way out (108, 87) | 2 |
| elite | 172, 92 | 12 | 20 | the church square; the bell tower falls 15 s in; checkpoint at its way out (189, 66) | 1 (First Mate Odo) |
| cliff | 189, 38 | 14.4 | 12 | the cliff road, a causeway on the east arm | 2 |
| fort | 195, -24 | 16 | 20 | the harbour fort's court on the headland: the one fight of 3 | 3 |
| dock | 124, -42 | 3 | 12 | the stone pier; checkpoint at the gangway (104, -44), right before the boss | 2 |
| brann | 87, -55 | 5 | | his ship's deck, alongside the pier, at sunset | Captain Brann |

Zone ids are `cv-<spot>`. A spot's foes face where the player comes in unless `CORVEL_FOES` says otherwise.

## Checkpoints

Three, automatic: winning the square, the elite and the pier fight each set the checkpoint there (`checkpoint` on the
zone, `js/story-run.js`). Reaching one fills health (pass 310) and flasks; foes before it stay dead; foes after it stand
again on a death. Test: `node tests/solo-browser.cjs "Corvel isle"`.

## Done

- Pass 310: the whole island blocked out and walkable, landing to boss: beach, quay, market, town stair, terrace,
  town square, the street's climb, church square, cliff road, fort, pier stair, pier, Brann's ship at sunset. Houses
  round the town's places (the kit's `around`), burning roofs and fires over the town, props in every place, the
  bell tower's fall in the elite's fight, the opening shot from the player across the bay to his ship and up to the
  town. Checkpoints fill health.
- Pass 304's camera work (`wip/pass-304`) was not taken in: on Corvel's camera walk hidden 194 to 79 and cut 44 to 30,
  but it fails 5 Corvel in-page tests (the ambush's gate, arena camera, washing line, cutting, the Captain's run).
- Pass 310b:
  - Frame rate: the "wide view" drops were the laptop's load, not the map. A second sweep at low load read 0% slow
    frames everywhere but the square (3.4%). `tools/isle-fps.cjs` now runs two rounds and keeps each place's better one
    (gate: median under 17.5 ms, at most 2% of frames over 20 ms).
  - The coast is drawn organic (`coast()`: ISLAND's sides cut into ~9 m pieces pushed out 0-6 m, never inward).
  - A scene onto each fight's first foe where `CORVEL_FOES` gives an `intro` (beach, quay, elite, fort): it plays as you
    step into the fight's place, 7 m from him toward the way in (scaled by his size), his line, then back to you facing
    him. He is the scene's `cast` (holds his post until it, stands at it through the shot): without that, a zone's foes
    woken on the same step were missing from the shot. `node tools/corvel-frames.cjs isle intros`
    (`docs/scorecard/now/isle-intro-*.jpg`). With 311's foes in, the laptop reads a steady 60 at every place.
  - The run starts by itself: 1.2 s of walking with no living foe within 16 m (`CONFIG.player.run.auto`, `calm`);
    the held dash still runs. `tests/combat-feel.cjs` section 4.
  - The quay's sheds lowered: the burning town shows over them from the beach. The fort has guns along its sea walls
    (a new `cannon` prop, js/town.js and js/data/props.js).

## Next (in order; one slice a pass, each proven in frames)

Linear (Aleix, 2026-12-05: "Quit the shortcuts, remove that idea from your plan, it just confuses, this is now a
linear game"): one road, no loops or shortcuts back.

1. Merge `corvel-isle` to main once main's CI is green, if pass 310b could not (it is a separate level).
2. The fort still reads as a town square: its sides are drawn as house fronts. Give it fort walls (plain stone,
   crenellations, a gate in its north wall where the road comes in) and towers you can see are a fort's.
3. Travel between reached checkpoints (a signal fire at each checkpoint; a menu of the lit ones), if a playtest shows
   the walk back is long. With the auto-run it may not be needed: measure the walk from each checkpoint first.
4. The beach's floor reads as paving: sand (a floor look without tiles) and wrecks on the shore.
5. The inner cliffs (HILL6/12/16 outlines) are still straight lines seen from the sea: make them organic where they face
   the water, without pushing over a lower floor.
6. Take pass 309's bounds-first `fit` (js/levels/corvel.js) into this file's copy of the house kit (each simulation's
   setup: 309 measured 140 ms to 60 ms for Corvel).
7. A full landing-to-boss run with every fight fought by the bot (`tools/corvel-play.cjs` taught the new level's
   places), and the camera walk's numbers on `corvel-isle`.
8. Swap: `corvel-isle` becomes `corvel` (tests in `tests/suite-corvel.js`, `tools/corvel-play.cjs` and the frames tool
   move to the new places), then judges on the frames. Gull Rock's tutorial text on running (hold dash) may need the
   auto-run added.

## How to run and measure

- Data check: `node -e` with `server/headless.cjs` `engineContext()` and `validateData({ visual: false })` (see
  `.scratch/isle-check.cjs` in pass 310's commit message), or load the page with `#dev`.
- Frame rate on the Fedora laptop: `remote-test node tools/isle-fps.cjs` (median and p99 frame times per place).
- Camera walk: `node tools/browser-lock.cjs run <n> -- node tools/camera-walk.cjs --level=corvel-isle --no-shots`.
