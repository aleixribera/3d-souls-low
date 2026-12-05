# CONTINUE: pass 450, the fight camera: wall-pinned blows seen, Corvel beach wall, calm in combat
Updated 2026-12-06 00:55 by pass 450 (Claude). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
- Wall-pinned crowd fights: no attacking foe starts a blow unseen (tools/crowd-camera.cjs, phases `pinned` and `tight`); open fights at least as good as main.
- Corvel's camera walk (tools/camera-walk.cjs --level=corvel) no longer hides the player at the beach wall (24,-60).
- Calm in combat (docs/combat-freeflow.md, Camera, "Calm in combat"; Aleix: "Camera when on combat still moves crazily sometimes"): zips, counters, vaults, takedowns, foes crossing or dying never jerk or spin the camera. Proof: camera motion logged per frame in recorded crowd fights (open and pinned), the worst moments fixed at their cause, and a fresh judge shown the worst remaining moments finds nothing jerky. Calm wins where it pulls against the wall-pinned work.
- After the camera work: rerun the pass-430 judge play once at 1x (`tools/judge-play.cjs`, tutorial and Corvel) and record its CLEAR verdict in the report and STATE (it decides S4's "Corvel is ready" popup).
- If pinned blows still fail after two tries: ship the best that passes, add the rest to BACKLOG as `Cut (pass 450): ...`.

## Rules (never break)
- Work in a worktree (`node tools/pass-worktree.cjs add 450`, then check out this branch), never the main checkout. Never release or tag.
- Files owned: js/game-view.js, js/camera-feel.js, the `camera` block of js/config.js and its checks in js/validate.js, camera tests in tests/suite.js, tools/crowd-camera.cjs, tools/camera-walk.cjs, docs/camera.md, Corvel's beach-wall corner in js/levels/corvel.js.
- PC browsers only through `node tools/browser-lock.cjs run 450 -- <cmd>`, headless; long or parallel runs on the laptop via `remote-test --pull .scratch/p450 "<cmd>"` (inline commands: .scratch is not synced; at most 4 browsers per job or it hits the memory cap).
- No numbers as rules in docs or briefs; `Call:` line in commits for taste calls. One review subagent on the final diff.
- Push: `git pull --rebase origin main` then `git push origin HEAD:main`.

## Done
- Boss whole in view (pushed to main, 238000f7): head, weapon and glow under the boss bar, locked or let go by hand, all bosses, desktop/phone/tall.
- On this branch (WIP, not on main):
  - js/game-view.js `tightFrame`: the frame model checks vertical framing too, and the foe flagged `turnNext` weighs as a striker.
  - js/levels/corvel.js: a low `boulders` rock at (25,-61) at the beach wall's end; camera walk there went hidden 4->1 (the remaining one is the gangway plank at 94.3,-44, another place), cut 2->0. Not yet confirmed jump-free after the last change (an older run with barrels showed jumps at 26.2,-61.5).
  - tests/suite.js: new in-page test "camera: backed against a wall, the foe whose turn is next, at his side, is turned into the frame before it swings (pass 450)". Its set-up assertion failed in the last laptop run (the side foe was already in frame): the set-up needs moving the foe further out, or the test reworked.
  - tools/crowd-camera.cjs: calm measure (per-step view turn and camera move, jerks, worst moments with context) in `res.calm`; the `CALM` bars are placeholders, calibrate from data.
- Measured (seeds 777+101, pinned+tight): main had 6 unseen pinned blows; this branch about 4. The market-corner Hauler (standing close in front of the camera, between camera and player) stays the hard case.
- Calm findings from the old dumps: the worst jerks come at hit-pause (Game.update returns before updateCamera while render still lerps prevPos->pos with alpha, so the drawn camera stop-starts), and from clearView pushing off ordinary foes taller than `clear.minHeight` while attacking or rolling.

## Next
1. Rebase on main; re-measure (passes 453/454 changed zips, counters, vaults):
   `remote-test --pull .scratch/p450 "mkdir -p .scratch/p450; CC_DUMP=.scratch/p450/c777.json node tools/crowd-camera.cjs --seed=777 > .scratch/p450/c777.txt 2>&1 & CC_DUMP=.scratch/p450/c101.json node tools/crowd-camera.cjs --only=pinned,tight --seed=101 > .scratch/p450/c101.txt 2>&1 & wait"`; same from an origin/main worktree for the base.
2. Fix the in-page turnNext test set-up; run `node tools/browser-lock.cjs run 450 -- node tests/solo-browser.cjs "camera"`.
3. Calm fixes in js/game-view.js / js/game.js render: keep the drawn camera from stop-starting during hit-pause (e.g. draw it at the settled pose while frozen); limit clearView's body push to bosses (halftone see-through handles ordinary foes); ease the duel swing when a crowd falls to one foe. Calibrate `CALM` in tools/crowd-camera.cjs from the data.
4. Market-corner Hauler: try a wider tight fov (`--cfg=camera.group.tight.fov=...`), else Cut to BACKLOG.
5. Clips of the worst remaining moments to a fresh judge; judge play at 1x; docs/camera.md sections (wall-pinned, beach rock, calm); review subagent; push to main; STATE line; delete this file and its index line.

## How to run and measure
- Crowd camera: `node tools/crowd-camera.cjs [--only=pinned,tight] [--seed=N] [--cfg=key=value]`, `CC_DUMP=<file>` dumps per-step rows; FAIL lines list unseen blows (foe, distance, camera distance, boom).
- Camera walk: `node tools/camera-walk.cjs --level=corvel --tag=<t>`; totals line counts hidden/cut/jump.
- In-page: `node tests/solo-browser.cjs "camera"` (through browser-lock on the PC).
- Judge play: `node tools/judge-play.cjs` (serve/act/stop), tutorial and Corvel, at 1x.
