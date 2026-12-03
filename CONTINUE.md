# CONTINUE: iterate pass 270, Corvel pass 2 (Story track, item S4), paused before release
Updated 2026-12-03 23:30 by Claude (pass 270 agent). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
Corvel (js/levels/corvel.js) stops reading as "a reskin of the other level" (Aleix): an uneven well square, dressed
market and loot-yard fights, shop fronts on the streets, an L-shaped stone quay plus plank wharf and pier for Captain
Brann (still in the open), dressed walls, and the story save storing the won zones only at checkpoints (a reload
matches a death). Done = judges pass (tools/judge-round.cjs), the whole-run clip reader passes or its rest is in
BACKLOG.md, tests pass, released with `node tools/release.cjs` and pushed to main, STATE.md updated
(`State: pass 270, item S4 Corvel pass 2 met`).

## Rules (never break)
- Keep the two checkpoints (alley, cutting), every foe's `why`, and the fight sizes.
- Don't touch the files of passes 267 (menu scenes), 268 (glitch sweep, js/scene.js, js/levels/gull-rock.js), 269 (King's Blade).
- At most two browsers at once: wrap every browser command in `node tools/browser-lock.cjs run 270 -- <cmd>`.
- Pre-push hook: while main's CI is red, only "Fix red CI" commits and no tags.
- In STATE.md edit only the Corvel line and "S4 left" (file cap 8000 chars). BACKLOG.md cap 10,000 chars.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Done (branch wip/pass-270)
- Save fix in js/story-run.js plus test in tests/suite-story-run.js (failed before, passes after).
- Corvel pass 2: js/levels/corvel.js, js/town.js (shopFront, wallFront, new prop looks, nets as strands),
  js/data/props.js, js/validate.js, tests/suite-corvel.js, tools/corvel-frames.cjs, BACKLOG.md.
- Judges (bar 91105827bc): round 1 SQUARES 1/3 RESKIN 3/3; recheck 1 fixed 4/4: MET. Diff review: 4 finds, all fixed.
- Whole play: 1x desktop and 1x phone all ok; ARENA_FAST=8 desktop ok, the 8x phone barrel walk overshoots (passes at 1x).
- Whole-run clip reader (corvel-run-sheet.jpg vs docs/style/board-1-boardc.jpg): FAIL. Finds: (1) camera ~24 s at a
  flat bright-green wall by the alley; (2) loud primary wall colours vs the board's pastels; (3) Torchboys small and
  doll-like; (4) a red figure in mid-air above the ship, the fire-floor cracks read as a broken texture; (5) the run ends
  aimed at the sail, white boxes on the dock look unfinished.
- Toward (1)+(2): the plaster and shop-ground palettes in corvel.js `townLook` are now low-chroma (last commit). The
  first recheck (before the last palette change) still said FAIL: whole walls of pure blue/yellow, a yellow slab in the
  wharf frame foreground. The newest frames (docs/scorecard/now/corvel-frame-*.jpg) are NOT yet looked at or judged.
- Coordinator note (glitch sweep, pass 268, v7.288.0, now on main): Corvel has 14 z-fighting surface pairs, one spot
  where the camera brushes a wall top, Torchboy contact at two fights (recheck after d28c55cf). Tool:
  `node tools/glitch-sweep.cjs`. Fix the cheap ones, rest to BACKLOG; don't let them delay the release.

## Next
1. Look at the newest frames. If walls still read as loud blocks, find what paints them (the look C grading in the
   renderer saturates colours; js/town.js houseLook / townLookMat). The yellow slab in corvel-frame-wharf.jpg's
   right foreground: identify it.
2. One fresh reader rechecks only gaps (1)+(2) on the frames (the second and last recheck allowed). Put the rest
   (Torchboy size, mid-air figure, fire-floor texture, ending shot, dock boxes, anything still failing) in BACKLOG.md.
3. `git pull --rebase origin main` (gets glitch-sweep); rerun `node tests/solo-browser.cjs "Corvel|Story frame"` and
   `node .scratch/v.cjs`-style data validation (`npm run test:node` covers it); fix cheap glitch-sweep finds.
4. `node tools/release.cjs "<title>" "<players' line>" "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`,
   then `git push origin HEAD:main` and `git push --atomic origin HEAD:main v<version>`.
5. STATE.md commit `State: pass 270, item S4 Corvel pass 2 met`; push. Delete this file and its index line.

## How to run and measure
- Work in a worktree: `node tools/pass-worktree.cjs add 270` (or `git worktree add` on branch wip/pass-270).
- Frames: `node tools/browser-lock.cjs run 270 -- node tools/corvel-frames.cjs` (writes docs/scorecard/now/corvel-frame-<place>.jpg; `town` arg for Burning Town).
- Tests: `node tools/browser-lock.cjs run 270 -- node tests/solo-browser.cjs "Corvel|Story frame"` (18 tests).
- Judges: `node tools/judge-round.cjs start|prompt|tally|recheck`; clip sheet: `node tools/clip-sheet.cjs --look docs/style/board-1-boardc.jpg`.
- Whole run: tools/corvel-play.cjs (ARENA_FAST=8 for speed).
