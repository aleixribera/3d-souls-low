# CONTINUE: pass 460, places pass 2: Confetti Key's houses and Aurel's z-fight and camera spot
Updated 2026-12-06 01:00 by pass 460 (parked: Aleix paused work for the night). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
- Confetti Key's streets read as a finished carnival town at the game camera (a fresh reader calls the houses finished
  places), next to Corvel, Gust Strait and Brassdeep; cel-shaded style.
- Aurel's glitch sweep shows no z-fight (fixed at the overlapping faces, not a depth hack), and its camera walk's one
  jump (step 2392, at 48.5, 3, 194: the Mint's mouth into the mint-bazaar street, against the wall) is fixed in the
  level geometry.
- Every floor, rail, lantern spot and fight space the same or better: each island's blockout test, camera walk and
  glitch sweep (`--level=<id>`) before and after, and a fresh-play.

## Rules (never break)
- Work in a git worktree off main (`node tools/pass-worktree.cjs add <n> origin/wip/pass-460`); never edit the main checkout. Never release or tag.
- In aurel.js / confettikey.js touch only places and geometry (other passes edit spawns, groups, lanterns, scenes).
- Browsers through `node tools/browser-lock.cjs run <n> -- <cmd>`, or the laptop (`remote-test --pull <dir> "<cmd>"`) when both PC slots are held. Headless only.
- No numbers as rules in docs; picked numbers get `Call:` lines in commits.
- Push: `git pull --rebase origin main`, `git push origin HEAD:main`; one review subagent on the final diff first.

## Done (on branch wip/pass-460, not on main)
- `js/levels/house-rows.js`: the house layout (fit / lineOf / around) shared by Aurel and Confetti Key (was inside aurel.js).
- `tools/bake-houses.cjs <aurel|confettikey> [--check]` replaces tools/aurel-houses.cjs; both blockout tests run its --check.
- Confetti Key: 132 baked houses (`js/levels/confettikey-houses.js`) fronting every walled square, street, arch and
  stair, standing on the water at the town's edge; `townLook.carnival` (validated in js/validate.js); js/town.js
  `carnivalFront`: painted fronts, cream bands, window surrounds, shutters, balconies, pennant strings, gable diamond
  windows and bargeboards; open sides painted too. Frames: `docs/islands/confettikey/places/ck-*.jpg` (shots.json there).
  tests/confettikey-blockout.cjs passes (houses front every square; bake current).
- js/scene.js: a turned wall is hidden piece by piece where houses stand over it (was all or nothing): removed Aurel's two
  big wall-against-house pairs and Confetti Key's bare wall blocks.
- Aurel layout: each house's eaves raised over every wall it backs onto (a lower house left the wall and its wallFront
  dressing drawn a few mm from its own front); rebaked. Aurel zfight 19 -> 16 pairs (docs/islands/aurel/zfight/).
- Before numbers: `docs/islands/aurel/zfight/*-before.txt`, `docs/islands/confettikey/places/*-before.txt`
  (Aurel: zfight 19, camera jump 1, walk clean; Confetti Key: zfight 2, camera walk clean, blocked 3).

## Next
1. Aurel's remaining 16 z-fight pairs (`docs/islands/aurel/zfight/zfight-after-eaves.txt`): nearly all a timber piece
   0.2 m wide (a shopFront corner post, face at gr+0.16) coplanar with a shop ground face or plinth (stone 8a8072) of the
   same street line, sharing an endpoint, at street fronts. Suspect: js/town.js dressTownStreets draws a wallFront
   (offsets 0.09 + k*0.012 from the wall face) over a stretch a house front covers (house front 0.04 behind the wall
   face), so wallFront ground lands on the house's posts' plane within 3 mm. Experiment to confirm: disable the
   wallFront line in dressTownStreets, run `node tools/glitch-sweep.cjs zfight --level=aurel --no-shots`; if the pairs go,
   fix `bare()`/`housed()` (sampling, height test, or skip walls the piecewise hiding in js/scene.js already hid).
   Two horizontal pairs at y 8.22 (5a5650 vs plaster) near the customs quay: two flat roofs on one plane; check.
2. Confetti Key z-fight before: a large `#ffffff/#ffffff` pair at 290,-4.2,104 (harbour land) and one wall corner;
   the land "under the stage steps" in confettikey.js lies inside the lower town land at the same top: likely the
   source. Re-sweep after.
3. Aurel camera jump (step 2392, 48.5, 3, 194): rerun `node tools/camera-walk.cjs --level=aurel --at=2380,2392,2400 --tag=after`
   (the raised houses may have changed it); if still there, run the mint-bazaar street further into the Mint
   (`street(..., { in })` in aurel.js) or widen its mouth; rebake houses (`node tools/bake-houses.cjs aurel`).
4. After: both islands' camera walk, glitch sweep (walk zfight fights), `CLIMB=1 node tools/story-curve.cjs 8 --level=<id>`
   unchanged, `node tools/fresh-play.cjs --level=<id>` (ARENA_FAST=8), the blockout tests, `npm run test:node`.
5. A fresh reader on Confetti Key's frames beside Corvel's (docs/scorecard/now/corvel-*.jpg): "finished places?".
6. One review subagent on `git diff -W origin/main...HEAD`; update docs/story/confettikey-progress.md and
   aurel-progress.md logs; STATE line; push to main; delete this file and the index line.

## Findings (Haiku worker, 2026-12-06; not fixed yet)
- Aurel zfight 16 (baseline). Experiments, each a full sweep, all reverted:
  - wallFront line (town.js dressTownStreets, `bare` stretches) disabled: 16 -> 7. So 9 pairs come from wallFront.
  - wallFront shop depth g0 0.09 -> 0.25: 16 -> 17 (same pairs). Depth alone is not the cause.
  - shopFront plinth (M.stone, town.js ~656) removed: 16 -> 14 (the two 8a8072 pairs at y 0.4 go).
  - plinth height 0.4 -> 0.37: still 16 (the pairs move with it). Plinth top is coplanar with something else at its top.
  - Remaining 7 pairs are timber (6a4a2a/5a3a24) vs plaster/e0c890 etc. at y 6-18: upper house framing, not wallFront.
  - Two 5a5650 (roof) pairs at y 8.22 near (-28,41.6) and (-30.8,56.7); plus one at (62.9,13.8,250).
- Confetti Key zfight is now 22 pairs, not 2 (the 132 carnival houses added pairs). Largest: #ffffff/#ffffff 1596 m2 at
  290,-4.2,104 (harbour edge, lower-town land outline ends at x=290); 2e1a3a/e8c050 at 33.96,7,5 (28.7 m2).
- Pass 492 progress: removed the duplicate land box under the stage steps and notched the lower-town outline at the
  stage's foot. Sweep after both: still 22 pairs; the 290,-4.2,104 pair is 1182 m2 (was 1596). Its owners are not yet
  identified: the lower-town and stage outlines do not account for it alone. Other open pairs: 8a8072/3a2a24 at
  -19.5,1.4,11.8 (11.6 m2); 8a8072/4a2a3a at 27,1.4,-3 (10.6 m2); c8e0dc/4a2a3a at 150,4,112 (7.8 m2).
- Aurel: still 16 pairs (see zfight-after-eaves.txt); no geometry change made in pass 492 yet.
- Pass 492 blockout: `node tests/confettikey-blockout.cjs` ok; `node tests/aurel-blockout.cjs` ok (both after the edits).
- Camera jump (step 2392) and the two blockout tests were not re-run after the rebake; blockout tests pass as of this note.
- Verified: `node tests/aurel-blockout.cjs` ok; `node tests/confettikey-blockout.cjs` ok; `npm run test:node` 126/126
  (node group over its 60 s budget: 2m08s, see .scratch/test-logs/summary.txt).

## Pass 492 later (2026-12-07, Haiku worker): verified state
- js/sea-dress.js shapedLand: weed strip offset 0.04 -> 0.06, coping top at y1 - 0.10. Confetti Key sweep: the
  #ffffff/#ffffff pair at 290,-4.2,104 (1596 m2) is gone; a new #ffffff/#ffffff pair appears at -23.03,0.92,-10.83
  (40.6 m2, 54 tris): the coping top (y1 + 0.02 = 0.92) on a second wall top at the same height. Open: which two wall
  tops overlap there (likely two land outlines at top 0.9). Pairs total 21 (was 22).
- js/town.js shopFront plinth: offset gr+0.07 -> gr+0.075, so its back (gr+0.005) no longer shares the posts' back
  (gr). Aurel sweep: the 8a8072/6a4a2a and 8a8072/5a3a24 pairs at y 0.4 (-3.68,0.4,47.5 and -25.28,0.4,61.02) are gone;
  two 8a8072 pairs at y 3.4 (67.53,3.4,160.54 and 59.53,3.4,192.99) are listed. Aurel total still 16.
- Aurel pairs now: 6a4a2a/e0c890 37.8,6,155.5; 5a3a24/e4d0b0 66.4,11,183.3; 5a3a24/d8c8a8 -19.2,6,126.6; 6a4a2a/d8c8a8
  -9.9,6,153.5; 6a4a2a/e0c89c 98.2,14,248.1; 6a4a2a/c8b490 28.8,6,183.8; the rest are timber vs plaster at y 14 and
  18, roof 5a5650 at y 8.22 (-28.3,41.6; -30.8,56.7), and 5a3a24/f0e4d0 at 62.9,13.8,250.2. These are vertical planes
  (x or z constant) at house sides: upper framing against plaster, not the shop fronts.
- Aurel camera walk step 2392: still a jump (jerk 0.061, turn 0.07). Extending the mint-bazaar street `in: 6` changed
  nothing (reverted). The cause is not the street mouth; check the walls and house eaves around 48.5,3,194.
- Blockout tests: both ok (aurel 44 foes / 149 houses; confettikey 62 foes / 132 houses).
- Not done: Confetti Key frames (docs/islands/confettikey/places), test:node, fresh-play, rebake beyond the no-op check.

## Pass 510 (Haiku worker, 2026-12-07): measured, partly fixed
- Fixed: `tools/bake-houses.cjs` failed for both islands (`AUREL_BACKDROP` redeclared: the engine context had already
  loaded aurel.js). The level source now runs inside a function scope. Commit e6eb592f. Output unchanged: both
  `--check` current; `tests/aurel-blockout.cjs`, `tests/confettikey-blockout.cjs`, `tests/startup.cjs` pass.
- Aurel sweep (`glitch-sweep.cjs zfight walk --level=aurel`): zfight 16, walk clean. Leads: timber vs plaster at house
  sides y 6-18 (see above), 5a5650 roof pairs at y 8.22.
- Confetti Key sweep: zfight 21, walk blocked 3 (same as before). Camera walk: 0 jumps.
- Aurel camera walk, step 2391 (48.5,3,194; the walk shows it at 2391-2392): one jump, jerk 0.061, turn 0.07, boom 1
  with no blocker (`by` empty). So it is not a wall hit. The trace (`--trace=2388,2393`) shows the camera's speed
  across the walk dropping as its boom eases (boomS 0.81 -> 0.67) while the player passes the west end of a mint
  rim wall piece: x 50..60, z 193.3..197.5, y 3..11 (a room-edge solid, from terrain.js, not a literal in aurel.js).
  The jump is at the moment the camera's speed change crosses the threshold. Not yet fixed: the cause is probably that
  rim end (a corner the camera ray swings past), but a geometry edit there is unverified. Next: find which place
  edge yields that solid (mint rim at its south-east, y 3) and try ending it before x 50 or turning the rim into the
  mint-bazaar mouth, then re-walk 2380-2400 and the full walk.
- Not done: all z-fight pairs (Aurel 16, Confetti Key 21), frames re-capture, fresh-play, test:node, story-curve.

## How to run and measure
- Bake: `node tools/bake-houses.cjs confettikey` / `aurel` (after any layout or place change); `--check` in tests.
- Frames: `node tools/browser-lock.cjs run <n> -- node tools/frames.cjs docs/islands/confettikey/places/shots.json --out <dir>`.
- Sweeps: `node tools/glitch-sweep.cjs walk zfight --level=<id> --no-shots` (pairs with triangles in .scratch/glitch-sweep.json);
  `ARENA_VIEW=small node tools/camera-walk.cjs --level=<id>`.
- Tests: `node tests/confettikey-blockout.cjs`, `node tests/aurel-blockout.cjs`.

## Pass 496 (Haiku worker, 2026-12-07): findings, not fixed
- Tried sinking four timber/plaster backs into the wall in js/town.js (shopFront corner posts depth 0.22 at gr+0.05,
  desertFront screen depth 0.8 and sill depth 0.26, buildHouse door-frame posts depth 0.26). Result: Aurel zfight
  16 -> 17 (the 7.84 m2 corner-post pair at 37.8,6,155.5 went; new pairs appeared at 0e0b0a/timber -2.84,7.65,28.86 and
  -15.63,7.65,24.49 and 8a8072/6a4a2a 72.0,3.4,165.9). Confetti Key zfight 21 -> 23 (buildHouse is shared with it).
  Reverted: no net gain, so the edits are not committed.
- Confetti Key sweep now (current, reverted tree): 23 pairs; largest #ffffff/#ffffff 40.6 m2 at -23.03,0.92,-10.83;
  2e1a3a/e8c050 28.7 m2 at 33.96,7,5; 6a6470/e8c8d0 4.9 m2 at -26.02,1.9,4; 2e1a3a/8a8072 4.3 m2 at 34.29,1,-3.
  (Measured on the edited tree; the revert itself was not re-swept.)
- Aurel sweep (edited tree): 17 pairs. Lead pairs: 5a3a24/e4d0b0 66.41,11,183.26 (6.6 m2); 6a4a2a/e0c89c 98.2,14,248.06.
- Blockout tests on the edited tree: both ok (aurel 44 foes / 149 houses; confettikey 62 foes / 132 houses).
- Not done: camera step 2392, frames re-capture, bake after layout change, test:node, fresh-play.
- Next idea: the 0e0b0a dark pieces at x=-2.84 and x=-15.6 (y 6-7.8) meet timber on the same plane; check which
  piece's back is at gr. Do the shared buildHouse door frame only for Aurel (desert look) to avoid Confetti Key.

## Pass 515 (Haiku, confettikey/aurel zfight) — partial

Measured (ARENA_VIEW=small, glitch-sweep zfight --no-shots):
- Aurel zfight: 16 -> 12. Confetti Key zfight: 21 -> 14. Neither is 0 yet.
- Aurel camera walk (`tools/camera-walk.cjs --level=aurel`): jump 1 -> 0 (step 2391 at 48.5,3,194). Fix: mint outline corner 4 pulled in by 0.92 (`pull` in js/levels/aurel.js). 0.82 broke validation (wall cut into st-mint-bazaar-a); 0.92 passes.
- js/town.js shopFront corner posts depth 0.16 -> 0.10.
- Reverted/no effect: desertFront screen depth gr+0.37 (no change vs gr+0.35).
- aurel-houses.js rebaked after the layout change; `bake-houses --check` passes for both levels.

Open:
- Aurel: timber 6a4a2a/5a3a24 vs plaster upper storeys (y 14, 18); 8a8072 vs timber at y 3.4; roof 5a5650 vs d8b88a at 8.22.
- Confetti Key: 2e1a3a vs e8c050 at 33.96,7,5 (28.7 m2, largest; quay-arch passage vs carnival house face); 2e1a3a vs 8a8072 at 34.29,1,-3.

### Pass 515, second pass (partial)
- Confetti Key zfight 14 -> 11. quay-arch's north/south passage walls (z 5 and -3) no longer coincide with houses: arch rooms are flagged `arch: true` and their footprint is padded 0.3 m when the house layout is run (js/levels/confettikey.js `boxes`). Moving the arch walls by 0.1 m did nothing (houses sit flush to the rect), so it was reverted.
- Remaining Confetti Key pairs: 6a6470 quay wall vs house e8c8d0 at -26.02,1.9,4 (4.9 m2) and vs f0dcc0 at -16.01,1.9,16.02 (quay sheds, same flush-to-edge cause); 2e1a3a passage vs 3a2a24 at 193.66,1,94 (fountain-arch); e07aa8 vs c8146a at 9,10.5,28; d86a9a vs e8c8d0 at 134.01,3.4,119.99.
- Aurel zfight still 12 (not touched this pass): the pairs are house-against-house at y 14 and y 18 (timber 6a4a2a/5a3a24 vs plaster) and 8a8072 vs timber at y 3.4, from house spacing in js/levels/aurel.js `around(...)` (not yet padded like Confetti Key's arches).
- Verified: aurel-blockout, confettikey-blockout, startup, bake-houses --check (both), camera-walk jump 0 (both levels).
- Frames: docs/islands/confettikey/places (10 of 10) recaptured via `node tools/frames.cjs docs/islands/confettikey/places/shots.json --out docs/islands/confettikey/places` under browser-lock 515.
