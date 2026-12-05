# CONTINUE: Batman parity, movement (pass 454): Arkham context moves (vault low cover, climb ledges) and their proof
Updated 2026-12-06 00:50 by pass 454 (parked on Aleix's pause). If this was updated in the last hour, someone may be on it: ask before taking over.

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
1. Rerun (it was cut by the pause): `node tests/input-schemes-browser.cjs`, then the level checks on Corvel and Aurel:
   `node tools/camera-walk.cjs --level=corvel`, `node tools/glitch-sweep.cjs walk --level=corvel --no-shots` (same for
   aurel) and `ARENA_FAST=8 node tools/fresh-play.cjs --level=corvel --no-death`. Fix anything the vault causes.
2. The move sheet's vault frame put the camera in front of the player at (25.5,-3); try VAULT=25,-40.5,1.57 for a
   clean frame at the game camera; check the vault and climb poses look finished there.
3. Squash wip/pass-454 onto main with Call lines: vaultMax, depth, climbMax, dwell, times picked by test.
4. Blind judge: the move sheet plus a written description of Arkham's movement; its worst gap is the next job.
5. Report Next for others: the camera pulls in close during a climb and can end in front during a vault (camera pass);
   no level has climbable ledges or much low cover on its running lines (island passes; the engine reads them generically).

## How to run and measure
- Worktree: `node tools/pass-worktree.cjs add 454 origin/wip/pass-454`.
- In-page: `node tools/browser-lock.cjs run 454 -- node tests/solo-browser.cjs "held through|running into low cover"`.
- Spots: `node tools/climb-spots.cjs corvel 0.5`. Frames: `node tools/browser-lock.cjs run 454 -- node tools/move-sheet.cjs .scratch/moves`.
