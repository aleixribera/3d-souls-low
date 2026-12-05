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

## How to run and measure
- Bake: `node tools/bake-houses.cjs confettikey` / `aurel` (after any layout or place change); `--check` in tests.
- Frames: `node tools/browser-lock.cjs run <n> -- node tools/frames.cjs docs/islands/confettikey/places/shots.json --out <dir>`.
- Sweeps: `node tools/glitch-sweep.cjs walk zfight --level=<id> --no-shots` (pairs with triangles in .scratch/glitch-sweep.json);
  `ARENA_VIEW=small node tools/camera-walk.cjs --level=<id>`.
- Tests: `node tests/confettikey-blockout.cjs`, `node tests/aurel-blockout.cjs`.
