# CONTINUE: Speed P1 (pass 451): locked 60 fps and fast loads on the laptop, every screen
Updated 2026-12-06 11:20 by pass 451 (loop pass, resumed). If this was updated in the last hour, someone may be on it: ask before taking over.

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
- Menus' first key (`js/audio.js` unlockSoon, `js/music.js` prepare) and the loading screen's settle hold
  (`CONFIG.loading.settle`, `js/game-menus.js`, `js/validate.js`): in the worktree, uncommitted on top of main, not yet
  measured on the tour.
- `js/sea-dress.js` shoreField built edge by edge: byte-identical (`node tests/shore-field.cjs`, in run-all's NODE list),
  Corvel's 576 -> 101 ms on this PC (1.3 s of its load on the laptop on battery).
- `tools/perf-bench.cjs`: the tour plays every Story island after Corvel (`--screens islands` or an island id);
  `--loadprof` profiles each level's load (`tour.loadProf`). `tools/perf-headed.sh` keeps a display it is given.
- Baseline, main 07fd75a6 on AC in headless-display (`base451b`, log only; the run died at guststrait when the laptop
  went offline): over-25 frames / 1% low: blank 1/53.7, menus 1/40.3, gull-rock 1/43.8 (123 ms first frame),
  corvel 36/26.2 (load 4358 ms), captain 2/52.5, story-giant 1, bell 0, hunger 0, hookrock 0, mosshorn 0, hushfall 0,
  wreckthrone 0, confettikey 3, starspire 0, frostgate 4/38.7, brassdeep 4/39.4, bellbrawl 2 (66 ms), stormhold 3,
  emberisle 0; guststrait, aurel, rush not reached. Island loads 1.15-2.1 s.
- Headless Vulkan `--gpuparts 14` on Corvel's start view: GPU 14.5 ms a frame; scene hidden 4.3 (the post); the level's
  119 lit meshes ~6 ms (5.3 of it shading); foes ~0 at the start (asleep).

## Next
1. When the laptop answers (`ssh uni-laptop uptime`): the branch's full tour, same command as the baseline with
   `--label p451a`, then compare per screen; take the menus/settle and shore results to main (one review subagent).
2. Corvel's walk: find where its frames over 25 ms are (`--spikes`, `--gputrace`) and cut GPU cost without a look change.
3. Corvel's load: what is left after the shore field (`--loadprof`): program compiles in warmUp, baked light.
4. Gust Strait's load frames ran 33 ms; frostgate, brassdeep, stormhold a few over 25 ms: look at their spikes.

## How to run and measure
- Tour: `remote-test --timeout 60 --pull .scratch/perf -- /home/aleix/laptop-test/headless-display -- bash tools/perf-headed.sh --label <name> --only tour --quality normal --spikes --loadprof`
  (`--screens corvel,gull-rock,...`, `--gputrace`, `--gpuparts S --unlocked`, `--still 1.5`).
- Baseline worktree: `.claude/worktrees/pass-451-base` (origin/main 07fd75a6 with the new tools copied in).
- First key: `remote-test -- bash tools/bench/first-key.sh --runs 3`.
