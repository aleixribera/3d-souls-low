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
  town. Checkpoints fill health. Laptop (`tools/isle-fps.cjs`): median 16.7 ms everywhere, but the wide views drop
  frames (over 20 ms: fort 45%, deck 19%, pier stair 14%, cliff 8%; the town's places under 1%).
- Pass 304's camera work (`wip/pass-304`) was not taken in: on Corvel's camera walk hidden 194 to 79 and cut 44 to 30,
  but it fails 5 Corvel in-page tests (the ambush's gate, arena camera, washing line, cutting, the Captain's run).

## Next (in order; one slice a pass, each proven in frames)

0. The wide views' dropped frames (fort, deck, pier stair): culling or draw distance for the far town, measured with
   `remote-test node tools/isle-fps.cjs` (goal: under 1% of frames over 20 ms at every place).
   Also take pass 309's bounds-first `fit` (js/levels/corvel.js) into this file's copy of the house kit: the old one
   costs every simulation's setup (309: 140 ms to 60 ms for Corvel).
1. Pass 311's foes in the spots (its file lands; check every spot's fight in frames and with the camera walk's `--fight`).
2. The landing view: the town on its hill must read from the beach (lower or thin the quay's warehouses, raise the town's
   silhouette, smoke columns); the beach's floor sand, not paving; wrecks on the shore.
3. The fort: dress its court (cannons, a gate, a broken wall to the sea, towers that read as a fort), now an empty yard.
4. Getting around: replace the sprint with something a newcomer gets at once (plan: hold to run, no stamina, a
   steady fast run out of fights; the dash stays a dodge) and travel between reached checkpoints (a signal fire at
   each, a menu of the ones lit). Ask nothing: Aleix gave the call.
5. Shortcuts back: a rope ferry or bridge from the pier to the quay, a gate from the church square down to the market.
6. Scene-start shots where they make sense: the elite's entrance (`CORVEL_FOES.elite.intro`), the fort's first view.
7. Swap: `corvel-isle` becomes `corvel` (tests in `tests/suite-corvel.js`, `tools/corvel-play.cjs` and the frames tool
   move to the new places), then judges on the frames.

## How to run and measure

- Data check: `node -e` with `server/headless.cjs` `engineContext()` and `validateData({ visual: false })` (see
  `.scratch/isle-check.cjs` in pass 310's commit message), or load the page with `#dev`.
- Frame rate on the Fedora laptop: `remote-test node tools/isle-fps.cjs` (median and p99 frame times per place).
- Camera walk: `node tools/browser-lock.cjs run <n> -- node tools/camera-walk.cjs --level=corvel-isle --no-shots`.
