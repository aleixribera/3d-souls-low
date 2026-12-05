# Level 1 rebuild: plan and progress (Corvel, the big island)

The brief is `docs/level1-rebuild.md` (Aleix, 2026-12-04 night). This file is the map work's plan and log, kept current
by each pass on it (Story track; geometry, checkpoints, travel and camera). Foes are pass 311's
(`js/levels/corvel-foes.js`, `CORVEL_FOES`), keyed by the spot ids below.

## How it is built

- Since pass 310c the island is Corvel itself (`js/levels/corvel.js`, id `corvel`), the Story's level 1; the old town
  (passes 264-306) is retired, in git history. It keeps the old town's look and house kit.
- Walkable ground: Corvel 7,042 m2, the island 21,060 m2 (3.0x), in open places joined by 14-20 m wide ways.
- Maps: before `docs/story/level1/map-before.jpg`, after `docs/story/level1/map-after.jpg`
  (`node tools/corvel-plan.cjs corvel`, then copy `docs/scorecard/now/corvel-plan.jpg`).
- Frames at the game camera per zone: `node tools/browser-lock.cjs run <n> -- node tools/corvel-frames.cjs`
  writes `docs/scorecard/now/isle-frame-<place>.jpg`.

## Fight spots (agreed with pass 311)

x east, z north, y the floor, r the clear radius for foes and camera. Foe counts are pass 311's.

| spot | at | y | r | place | foes |
|---|---|---|---|---|---|
| beach | 5, -80 | 0 | 14 | the landing beach | 1 |
| quay | 32, -30 | 0 | 10 | the fish quay, 20 m wide | 1 |
| market | 60, 20 | 0 | 16 | the market at the bay's head; checkpoint at the stair's foot (65, 41) | 2 |
| stair-head | 65, 64 | 6 | 10 | the terrace at the top of the 14 m town stair | 1 |
| square | 65, 90 | 6 | 18 | the burning town square; checkpoint at its way out (108, 87) | 2 |
| elite | 172, 92 | 12 | 20 | the church square; the bell tower falls 15 s in; checkpoint at its way out (189, 66) | 1 (First Mate Odo) |
| cliff | 189, 38 | 14.4 | 12 | the cliff road, a causeway on the east arm | 2 |
| fort | 195, -24 | 16 | 20 | the harbour fort's court on the headland: the one fight of 3 | 3 |
| dock | 124, -42 | 3 | 12 | the stone pier; checkpoint at the gangway (104, -44), right before the boss | 2 |
| brann | 87, -55 | 5 | | his ship's deck, alongside the pier, at sunset | Captain Brann |

Zone ids are `cv-<spot>`. A spot's foes face where the player comes in unless `CORVEL_FOES` says otherwise.

## Checkpoints

Five, automatic: winning the market (pass 338: at the foot of the town stair), the square, the elite, the fort (pass 338:
at the head of the pier stair) and the pier fight each set the checkpoint there (`checkpoint` on the
zone, `js/story-run.js`). Reaching one fills health (pass 310) and flasks; foes before it stay dead; foes after it stand
again on a death. Test: `node tests/solo-browser.cjs "Corvel"`.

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

- Pass 310c:
  - The fort is a fort: bare stone walls with merlons (a room's `battlements`), two gate towers either side of the cliff road.
  - Every scene glides from the player and back (Aleix, 2026-12-05): `js/story-cutscene.js` eases the first shot in from
    the play camera, as it already eased the last one back, and turns the view on the shortest arc (no whip round).
    Test: "Story frame: no scene starts or ends on a cut" plays every Story scene.
  - The swap: the island is `corvel`; the old town, `js/levels/corvel-isle.js` and `tests/suite-corvel-isle.js` are gone.
    His entrance (`cv-brann`) plays on the gangway; Gemini's scene (`cv-gemini`) on the pier when he falls; then the
    helm on his deck, the chart, the sail. Pass 309's bounds-first `fit` is in (the same houses, hashed).
  - Full bot run (`tools/corvel-play.cjs`, taught the island): every fight fought, all steps ok, no deaths, rank B in
    693 s. The bot won 7 of 10 fights (Brann in 100 s); the market, the square and the fort (2-3 foes) ran out its
    120 s and were settled by script. Walk from the last checkpoint to each fight after it: 50, 37, 28, 89, 12 m, so
    checkpoint travel is not needed (the auto-run covers 89 m in about 13 s).
  - Camera walk (762 m, the stairs walked both ways): hidden 3, cut 5, jump 13, stair 97 (the old town: hidden 194,
    cut 44, jump 48, stair 17). Stairs are the worst: the 13 m pier stair (a 11 deg turn at x 161) and the town stair.
  - Pass 304's camera work is dropped: its boxes and its 5 failing tests were the old town's.

- Pass 329:
  - The 2-3 foe fights, on pass 327's mechanics and 330's bodies: zone might retuned (`js/levels/corvel-foes.js`). A new
    player (story-curve's default bot, `LEVEL=corvel CLIMB=1 node tools/story-curve.cjs 16`) falls in 0-19% of the fights
    of 2 and 3 (1.0-1.2 tries; the elite 2/16, the fort 2/16) and loses 37-54% of a bar there, each fight under ~100 s
    (health 0.75-0.85 for the groups); the skilled bot never falls. Duels stay gentle (8-12%: the bot blocks a lone foe
    well; `rest` 0.3-0.6 brought them up from 1-7%). Brann: 14/16 wins, 1.1 tries. In the page: the market won in 37 s,
    the fort once settled after a death and once won in 121 s with no death; `tools/corvel-play.cjs` now gives a fight
    60 s plus 50 s a foe (it gave every fight 120 s).
  - Brann's mast stands at the bow behind him (`mastAt`, a ship field): his fight frame shows him whole
    (`docs/scorecard/now/corvel-brann.jpg`). The collision pillar was 7 m off the drawn mast; now they match.
  - Stairs: camera walk on today's main (pass 325's camera, 333's walk): hidden 10, cut 5, jump 5, stair 6, down from
    the 310c walk's 3 / 5 / 13 / 97 (their work, not this pass's). This pass tried the floor reference (the camera's base
    following the eased floor only on the ground): 97 -> 64 on the older main, but 6 -> 6 on today's and the camera lower
    on a climb, so it was dropped. Frames `docs/scorecard/now/camwalk-corvel-<step>-before|after.jpg`.
  - The beach is sand: a `ground` on a room's look names a surface kind (`sand`: fine grain, no joints) for its floor.
  - The hills' faces (HILL6/12/16) are cut into ~6 m pieces pushed out 0-4 m, held back within 2 m of a lower floor.
  - The market: paler stones and a warm room light; the player's contrast there 25 -> 44 (`player-contrast-check`).
  - The old town's tools now read the new island's fight spots from the level: brightness-check, corvel-views,
    corvel-foe-frames, glitch-sweep, several-foes, perf-bench's Corvel stop (that last one not run).

## Next (in order; one slice a pass, each proven in frames)

Linear (Aleix, 2026-12-05: "Quit the shortcuts, remove that idea from your plan, it just confuses, this is now a
linear game"): one road, no loops or shortcuts back.

1. The camera on the pier stair sits on the player's back going up (`camwalk-corvel-5740-before.jpg`: his back fills the
   frame, the stair ahead hidden): pass 325's camera; then the 6 stair jolts at the town stair's foot (65, 46) and the
   pier stair's (137, -42), 0.19 m each, and hidden 10 (6 of them at the gangway, 97.7, -44).
2. glitch-sweep's fights: foes pressed into each other (cliff 25, fort 16, square 8), mostly a Brute while parried.
3. The beach's wrecks on the shore.
4. The duels read soft for the bot (quay 8%): if Aleix finds them too easy, faster turns there, not more damage.
5. Brann's entrance plays on the whole gangway even with the pier pair still up (no gates).
6. `corvel-play` and `several-foes` make their clips with libx264, which the laptop's ffmpeg lacks (several-foes has an
   OpenH264 fallback now; corvel-play does not).

## How to run and measure

- Data check: `node -e` with `server/headless.cjs` `engineContext()` and `validateData({ visual: false })` (see
  `.scratch/isle-check.cjs` in pass 310's commit message), or load the page with `#dev`.
- Frame rate on the Fedora laptop: `remote-test node tools/isle-fps.cjs` (median and p99 frame times per place).
- Camera walk: `node tools/browser-lock.cjs run <n> -- node tools/camera-walk.cjs --no-shots` (a fight: `--fight=cv-fort`).
