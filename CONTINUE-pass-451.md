# CONTINUE: Speed P1 (pass 451): locked 60 fps and fast loads on the laptop, every screen
Updated 2026-12-06 13:10 by pass 451 (parked: Aleix paused the loop). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
PLAN P1 (docs/speed.md) on the Fedora laptop: the tour (now every island too) passes on every screen: loads under 3 s,
no stutter past the machine's floor, 1% lows held; the look unchanged (the shots tool's limits). Worst first: Corvel
(walk over budget since pass 426's crowds, load over 3 s), Gull Rock's first frame in play, then the islands, menus.

## Rules (never break)
- Branch `wip/pass-451`; work in a worktree (`node tools/pass-worktree.cjs add 451 origin/wip/pass-451`), never the main checkout. Never release or tag.
- Laptop only through `remote-test`. A display there: `remote-test ... -- /home/aleix/laptop-test/headless-display -- bash tools/perf-headed.sh ...`
  (full path: Git Bash turns `~` into this PC's home). NEVER start gnome-shell or anything on /run/user/1000/bus there,
  never a login or password: a headless gnome-shell on his bus broke Aleix's desktop login (2026-12-06).
- No numbers as rules in docs; tuning lives in CONFIG. Keep the look; crowd sizes are design, make them cheap.
- Push only proven work: `git pull --rebase origin main`, `git push origin HEAD:main`. Commit STATE lines alone (a
  `git push origin HEAD:main` pushes every local commit: the WIP commits once went to main by mistake and were held back).

## Done
- On branch, not on main (all measured on the laptop in headless-display unless noted):
  - Menus' first key (`js/audio.js` unlockSoon, `js/music.js` prepare) and the loading screen's settle hold
    (`CONFIG.loading.settle`, `js/game-menus.js`, `js/validate.js`).
  - `js/sea-dress.js` shoreField built edge by edge, Float64 (review fix): byte-identical on every harbour
    (`node tests/shore-field.cjs`, in run-all's NODE list); 1.3 s of Corvel's load on battery, 576 -> 101 ms on this PC.
  - `js/game.js` settleSleep(): far unaware foes hidden before the world's first step. Corvel's opening and first-move
    wait drew all 58 foes (1300+ draw calls) for ~10 s: now ~500 calls. This was most of Corvel's missed frames.
  - `js/visuals.js` warmUp draws every mesh unculled once (uploads under the loading screen).
  - `combat-arena-3d.html` `#loading.show` opacity 0.999: an opaque screen let the compositor skip the canvas; the
    first frames after the lift were 100-465 ms, now at most ~60 ms in 3 of 3 runs (Gull Rock, Corvel).
  - Tools: the tour plays every island; `--loadprof`; gpuparts draw calls, post variants, overdraw (the overdraw number
    read 48x: suspect, not trusted); `s.slowest` per screen; `tools/perf-headed.sh` keeps a given display.
- Review subagent on the diff: FOUND 1 (shore Float32 rounding), fixed and re-tested.
- Before (main 07fd75a6, `base451b`): over-25 frames / 1% low: menus 1/40.3, gull-rock 1/43.8 (123 ms first frame),
  corvel 36/26.2 (load 4358 ms), captain 2/52.5, frostgate 4/38.7, brassdeep 4/39.4, bellbrawl 2, stormhold 3,
  confettikey 3; others 0-1. Baseline misses: Corvel, Frostgate, Brassdeep.
- After (branch, `p451c`, stopped at the pause before rush and shots): menus 1/38.3, gull-rock 2/43.7 (89 ms),
  corvel 1/54.5 (load ~1.9 s), captain 0/56, story-giant 1, bell 1, hunger 1 (168 ms once), hookrock 0, mosshorn 0,
  hushfall 0, wreckthrone 0, confettikey 1, starspire 0, frostgate 0, brassdeep 2/49.1, bellbrawl 0, stormhold 0,
  emberisle 1. Earlier full run `p451b`: rush 1/55.6 (load 1.3 s), aurel 1, guststrait 0.
- The laptop was noisy all morning (Aleix's login: localsearch indexing, gnome-software).

## Next
State 2026-12-06 13:10 (all on `wip/pass-451`, nothing on main): the fixes below are measured and the look matches
main (shots against main's own, `--baseline /home/aleix/p451-mainshots`, saved from main 6ab7ea96 on the laptop with
`--only shots --save-baseline --baseline /home/aleix/p451-mainshots`; every shot within limits, Corvel's far deck foe
hidden from the first frame is the one difference). Node tests touching the change pass; the review found nothing
blocking (its two small points fixed or checked: audio hidden-tab suspend, riot tests hookrock-blockout and
stormhold-storm pass).
Three full laptop runs (`p451d`, `p451e`, `p451f`, `.scratch/perf/` on the laptop worktree) are not green by the gate:
each misses only on single 33-50 ms frames at random times (main thread idle, no new program or texture, different
screens each run) or a 1% low of 54-56.5 against 57 where the stretch is 17.1-17.3 ms frames plus one or two of 20-25.
Aleix was logged in and active on the laptop during these runs (his session composites on the same GPU).
1. Decide with Main/Aleix: merge as is (game-side stutter gone; what is left is at the machine's noise), or get a
   clean run first: rerun the full command below with Aleix's session idle or logged out (`loginctl list-sessions`
   on the laptop shows it), then merge if green.
2. To merge: `git pull --rebase origin main`, the node tests (shore-field, corvel-placement, story-four, experience,
   foe-hold-ground, startup, hookrock-blockout, stormhold-storm), `git push origin HEAD:main`, docs/speed.md's Pass 451
   section is written (add the final table), STATE line "P1 laptop: met ...", delete this file and its index line,
   delete `wip/pass-451`, remove `/home/aleix/p451-mainshots` on the laptop.

## How to run and measure
- Tour: `remote-test --timeout 60 --pull .scratch/perf -- /home/aleix/laptop-test/headless-display -- bash tools/perf-headed.sh --label <name> --only tour --quality normal --spikes --loadprof`
  (`--screens corvel,gull-rock,...`, `--gputrace`, `--gpuparts S --unlocked`, `--still 1.5`).
- Full run with the look check: `remote-test --timeout 60 -- /home/aleix/laptop-test/headless-display -- bash tools/perf-headed.sh --label <name> --only tour,shots --quality normal --spikes --loadprof --baseline /home/aleix/p451-mainshots` (about 13 min), then `scp uni-laptop:/home/aleix/remote-tests/pass-451-511c4ba8/.scratch/perf/<name>.json .scratch/perf/` (`--pull` was broken). docs/perf/baseline is out of date (main fails it too).
- First key: `remote-test -- bash tools/bench/first-key.sh --runs 3`.
