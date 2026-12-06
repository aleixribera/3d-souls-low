# CONTINUE: pass 450, the fight camera: wall-pinned blows seen, Corvel beach wall, calm in combat
Updated 2026-12-06 12:00 by pass 450 (Claude), parked on Aleix's pause. If this was updated in the last hour, someone may be on it: ask before taking over.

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
(Parked 2026-12-06 ~12:00 on Aleix's pause. Branch wip/pass-450, rebased on main a68f7a67. Nothing below is on main.)
- Measured seed 777 before this morning's last changes (`.scratch/p450/` is not in git; rerun to get numbers): main vs last night's WIP + the hit-pause fix. The hit-pause fix alone removed every stop-start at a hit-pause (worst move jerk in the Dock Thugs' fight 0.48 -> 0.12 m/step, quay-rail fight turn jerk 1.9 -> 0.31 deg/step). Last night's tightFrame WIP (vertical frame, turnNext) lost ground (tight blind 1 -> 4, crowd all-in-frame 0.85 -> 0.35): taken out, its in-page test dropped. The market-corner Hauler: Cut to BACKLOG (two passes) when shipping.
- In this commit (all unmeasured together, in-page tests not yet run):
  - js/game.js, js/boss-battle.js: the camera updates through hit-pause (online already did).
  - js/game-view.js clearView: only a boss's body swings the camera; unlocked wall swing at `CONFIG.camera.clear.fightRate` in a fight (Call: 0.9 rad/s, half of `rate`, untested).
  - js/game-view.js boomFit `thin` + `fightThin()`: in a fight or lock, a solid the boom's line passes clean through in under `CONFIG.camera.boom.thin` m (Call: 1.2, untested) is ignored (soft and hard fit), so a crane leg no longer cuts the camera 2.5-3.8 m in a step. A review subagent found an earlier version (easing the hard snap) flawed; this version replaced it and has not been reviewed.
  - tests/suite.js: hit-pause camera test, tall-foe test (420's big-body test now marks its body a boss), thin-post test.
  - tools/crowd-camera.cjs: calm measure (`res.calm`, CALM bars still placeholders, first `settle` steps skipped), `--film=<phase>,...` to record tight/pinned/thugs phases with `--clip`.
  - js/levels/corvel.js: last night's beach-wall rock (camera-walk hidden 4->1 there); not re-confirmed.
1. `node tools/browser-lock.cjs run 450 -- node tests/solo-browser.cjs camera`; fix failures.
2. `CC_DUMP=.scratch/p450/b2.json node tools/browser-lock.cjs run 450 -- node tools/crowd-camera.cjs --seed=777 --clip=450 --film=thugs,quay-wall-fight,market-corner-fight,quay-rail-pinned,market-wall-pinned`; compare with a main run (a worktree of origin/main needs a `server/node_modules` junction to the main checkout's). Calm wins over the pinned-blow counts but no new unseen blows.
3. `node tools/camera-walk.cjs --level=corvel` (no regression in hidden/cut/jump; the beach rock).
4. Strips of the worst remaining moments from the clips to a fresh judge (nothing jerky); calibrate CALM.
5. Judge play at 1x (`tools/judge-play.cjs`, tutorial into Corvel; verdicts TUTORIAL, VERBS, CLEAR, FUN as pass 430); its CLEAR verdict goes in the report and STATE (it decides S4's "Corvel is ready" popup).
6. docs/camera.md section "Pass 450: calm in combat"; one review subagent on the final diff; BACKLOG: replace the "Open (pass 278, 421, 429, camera)" lines with a Cut (pass 450) line (BACKLOG is at its cap: cut as you add); push to main; STATE line; delete this file and its index line; delete wip/pass-450.

## How to run and measure
- Crowd camera: `node tools/crowd-camera.cjs [--only=pinned,tight] [--seed=N] [--cfg=key=value]`, `CC_DUMP=<file>` dumps per-step rows; FAIL lines list unseen blows (foe, distance, camera distance, boom).
- Camera walk: `node tools/camera-walk.cjs --level=corvel --tag=<t>`; totals line counts hidden/cut/jump.
- In-page: `node tests/solo-browser.cjs "camera"` (through browser-lock on the PC).
- Judge play: `node tools/judge-play.cjs` (serve/act/stop), tutorial and Corvel, at 1x.
