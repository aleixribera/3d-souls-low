# CONTINUE: Speed P1 (pass 451): menus' first key and a level's first sight on the laptop
Updated 2026-12-06 00:50 by pass 451 (loop pass, parked on Aleix's pause). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
PLAN P1 (docs/speed.md): on the Fedora laptop tour, the menus show no frame over 25 ms from the first key (the sound's
start), and a level's first frames in play show no long frame (its "first sight" lands under the loading screen); no
other screen worse; the look unchanged.

## Rules (never break)
- Branch `wip/pass-451`; work in a worktree (`node tools/pass-worktree.cjs add <n> origin/wip/pass-451`), never the main checkout. Never release or tag.
- All bench and browser work on the laptop (`remote-test --pull .scratch/perf -- ...`); headless or the laptop's own screen; no sound (bench settings set volume 0).
- No numbers as rules in docs; tuning lives in CONFIG.
- Push to main only once proven: `git pull --rebase origin main`, `git push origin HEAD:main`.

## Done
- `js/music.js` `music.prepare()`: the title track loads at page load on slot 1, which opens the browser's audio output early; slot elements are wired into Web Audio at first `start()`. Proven: `tools/bench/first-key.sh` (fresh browser per run) shows the first AudioContext 42-52 ms before, 2-4 ms after. `node tools/music-check.cjs` passed on the laptop with it (title through the graph, every island track).
- `js/audio.js` `unlockSoon()` (gesture listeners): context made and resumed in the handler (Safari needs the gesture there; review finding), graph built just after the next frame. Last probe: before 1/1/1 frames over 25 ms; now 1/0/0 (one 33 ms frame, run 1). Menus in the tour: 0 over 25 in two full tours with the previous variant; 2 over 25 in one run of the current variant (not yet looked into).
- `js/game-menus.js` + `js/config.js` `loading.settle` + check in `js/validate.js`: the loading screen stays until a few frames in a row are on time (capped). NOT measured yet.
- Tools: `tools/perf-bench.cjs` records loading-screen frames (`tour.loadFrames`), `--still S` (start standing), gpuparts CPU ms per variant and foe-distance sets; `tools/bench/first-key.cjs/.sh` probe.
- Findings in `docs/speed.md` "Pass 451": 424's long first frame did not reproduce; Gull Rock's first 0.3 s in play had 83/100/67 ms (screen lifts two frames after the build); Corvel's walk is over budget again since pass 426's crowds (58 foes alive vs 16): 61-87 frames over 25 ms, load 2.8-4.5 s, GPU-bound at the limit.
- Node group: 120/121, the failure is `vesper` (Starspire zone spawns vesper, another pass's).

## Next
1. Measure the settle hold: `remote-test --pull .scratch/perf -- bash -c 'for i in 1 2 3; do bash tools/perf-headed.sh --label s2-$i --only tour --screens gull-rock,corvel --quality normal; done'`; read `tour.loadFrames` and the first stutters per screen (`.scratch/perf/s2-*.json`). Keep it if Gull Rock's first frames in play drop and loads stay under 3 s; otherwise revert those three files' settle edits.
2. Re-run `bash tools/bench/first-key.sh --runs 3` and one menus tour (`--screens menus`) to see whether the current menus variant holds 0 over 25; look at `.scratch/perf/m451-1.json` menus stutters (2 frames) first.
3. One review subagent on the final diff, fill the docs/speed.md table, push to main, delete this file and its index line.
4. Corvel's crowds (GPU share ~1.6 ms at the start view, load) is the next P1 item for its own pass.

## How to run and measure
- First key: `remote-test -- bash tools/bench/first-key.sh --runs 3` (before = `--sync`, `--noprep`, now).
- Tour: `remote-test --pull .scratch/perf -- bash tools/perf-headed.sh --label <name> --only tour --screens <list> --quality normal` (add `--gputrace`, `--spikes`, `--programs`, `--still 1.5`, `--gpuparts S --unlocked`).
- Music: `remote-test -- node tools/music-check.cjs`.
