# CONTINUE: Batman parity, movement (pass 454): Arkham context moves (vault low cover, climb ledges) and their proof
Updated 2026-12-06 11:45 by pass 454 (parked on Aleix's pause). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
docs/combat-freeflow.md "Batman parity", movement part: running, turning, stopping, vaulting low cover, climbing and
dropping off ledges, dodge and vault over foes move like Arkham's, triggered by running at them (no extra key).
Done when a recorded run across Corvel, shown to a blind judge with descriptions of Arkham's movement (no footage),
draws no "moves differently" find, and the level checks below stay clean.

## Rules (never break)
- AGENTS.md rules (content is data, validate.js checks new fields, CONFIG tuning, no per-frame allocation in drawing).
- Locomotion only in js/player.js and js/states.js; combat functions there belong to the combat pass. Camera files
  (js/game-view.js, js/camera-feel.js) belong to the camera pass: camera needs go in a report's Next.
- Levels (js/levels/*) belong to island passes. Numbers picked get `Call:` lines in the commit; no numbers as rules in docs.
- Browsers: `node tools/browser-lock.cjs run <pass> -- <cmd>` on the PC, or `remote-test` on the laptop. Headless only.
- Push to main with `git pull --rebase origin main` then `git push origin HEAD:main`; never release or tag.

## Done
- On main (1cdc1331): a key or stick held through a scene, menu or pause moves the player at once (input.clear keeps
  held keys; a lost focus clears all). In-page test 'held through' failed before, passes after.
- On branch wip/pass-454 (not on main yet):
  - PS.CLIMB state; Player.climbCheck/climbProbe/climbStep (js/player.js): pushing into low cover vaults it (square
    on, nothing overhead, room to land, our floor beyond), into a ledge with a terrain floor on top climbs it.
    CONFIG.player.climb; ANIM_SETTINGS.climb hand-keyed vault and climb poses (js/data/animations.js, climbPose in
    js/player-pose.js); validate.js checks; `noClimb` prop flag (awningStall); 'climb' plus climbLen/climbUp in the
    net pose (js/net-protocol.js, js/net-view.js) so teammates draw it.
  - Review (6 finds) all fixed: stale fall peak, run kept through a vault, perks tick in it, peers' drawing, zero
    times refused, probe asked once a push.
  - Tests: in-page "running into low cover" (vault, high wall stops, ledge climb, drop off) and 'held through' pass;
    `node tests/multiplayer.cjs`, `node tests/lobby-host.cjs`, validateData pass.
  - Tools: `node tools/climb-spots.cjs <level> [step]` (where vaults/climbs are; Corvel ~114 vault spots, 0 ledges in
    any level), `node tools/move-sheet.cjs <dir> [vault,climb,drop,stop,turn]` (frames at the game camera; VAULT=x,z,yaw).

## Next
Since the resume (2026-12-06), all on wip/pass-454, rebased on main a68f7a67:
- Checked: in-page 'held through|running into low cover' pass; tests/input-schemes-browser.cjs passes; npm run test:node
  125/126 (network-load failed once under the parallel run, passes alone twice). camera-walk on Corvel: hidden 4, cut 2,
  jump 1, jerk max 1.17, exactly pass 421's numbers on main (beach wall at the start): not this branch. glitch-sweep walk
  on Corvel: close 2 at 16.6,-61.2; the walk only places the body and moves the camera (no Player.update), so not this branch.
- Added: plant-and-pivot on a reversal at a run (CONFIG.player.pivot, Player.update IDLE/WALK, brake pose held in
  js/player-pose.js); tools/move-trace.cjs (start, stop, turns, dodge in numbers); tests/move-momentum.cjs (fails before
  the pivot, passes after); move-sheet gets a `start` row and the clean vault spot 25,-40.5 facing +x by default.
- Review (FOUND: 3), all fixed: a scene's placement mid-move ends the move; head room over a climb's start and a vault;
  CONFIG.player.pivot checked in validate.js.
- Found: no level has a climbable ledge even with a reach of 3.2 m (every raised floor is behind stairs, walls or rails),
  and bodies cannot stand on solids (props), so climbing onto crates needs an engine change: BACKLOG candidate.
1. Browser round (was queued behind a PC hold, then the pause): `node tools/browser-lock.cjs run 454 -- bash -c "node tests/solo-browser.cjs 'held through|running into low cover|Corvel'; ARENA_FAST=8 node tools/fresh-play.cjs --level=corvel --no-death; node tools/move-sheet.cjs .scratch/moves"`.
2. Look at .scratch/moves/move-sheet.jpg (vault, climb, drop, start, stop, turn); squash onto main with Call lines
   (climb: vaultMax, depth, climbMax, dwell, times; pivot: speed, angle, spin, done), `git pull --rebase origin main`, `git push origin HEAD:main`.
3. Blind judge: docs/judges/arkham-movement.md, the move sheet and `node tools/move-trace.cjs` output; fix its worst gap, repeat.
4. Report Next for others: camera during a climb pulls in close (camera pass 450); levels need ledges for climbs (island passes).

## How to run and measure
- Worktree: `node tools/pass-worktree.cjs add 454 origin/wip/pass-454`.
- In-page: `node tools/browser-lock.cjs run 454 -- node tests/solo-browser.cjs "held through|running into low cover"`.
- Spots: `node tools/climb-spots.cjs corvel 0.5`. Frames: `node tools/browser-lock.cjs run 454 -- node tools/move-sheet.cjs .scratch/moves`.
