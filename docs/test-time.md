# Test time (PLAN "Tests stay short")

Targets: CI under 8 min, the node group under 60 s, any one check a pass runs under 2 min; waits count.

## Pass 368: where the time went, and what changed

| What | Before | After | How |
|---|---|---|---|
| CI, push to verdict | 9.7 min (run 47498105901); median 10.3, max 18.1 over 25 runs | 8.4 min of jobs, 11.9 push to verdict (3.5 queued behind the run before; run 47507202881, green), on a slow day: suites summed 3632 s against 3588 before | below |
| In-page shards, longest | 512 s, shortest 201 s (same run); 377 s predicted on fresh weights | 425 s, shortest 287 s (same run); 331 s predicted | min-max cut of consecutive tests on weights from 5 green runs (64 tests had none) |
| Edge install, each browser job | 22-35 s | 0 s | skipped when the runner image has it |
| Node group on CI | 1m31s on one 4-core runner | 37 s and 51 s, one runner each (same run) | two halves on two runners (`run-all --slice k/n`) |
| Node group, laptop | 86 s whole | 40 s and 52 s a half | same slices; serially 254 s on this PC (textures 33, bot 19, weekly 17, calling 14, revive 14) |
| `solo-browser` one filtered test, this PC | 8-12 s with a free slot; 55 s queued behind another pass's back-to-back holds | same start; waits in order | `browser-lock` queues first come, first served, polls 1 s |
| `feel-compare` one run, laptop | 29 s | 27 s with `NOFILM=1` | its 29 min in pass 282 was 36 runs, not one slow run |

What makes the slowest shard slow: a few long single tests under SwiftShader (median seconds on CI): the lightning
audit 149, Ultra fights with Hale 131 and the Kindling Tree 134, the foe halftone 115, story four 84. The old midpoint
rule put two of them in one shard (kindlingTree + halftone: 512 s in that run). Splitting them further would change
what they check (one continuous fight, one flash sequence); the min-max cut balances around them instead.

CI waits: a main push waits for the run in progress (shared `ci-main` group, newest pending wins) and then its own, so
push to verdict is up to two runs; a pending run replaced by a newer push is cancelled and its commit's verdict comes
from the newer run. Releases have their own group and are never replaced (`ci.yaml`). The fix is the shorter run itself:
with runs under 8 min the worst verdict is under 16 min. Passes don't wait on CI (`.claude/iterate.md`).

The lightning audit (the slowest shard's top test, 190 s in run 47507202881) does not spend it on its 210 drawn
frames: cutting 90 of them took it from 194 to 187 s under SwiftShader on the laptop, so the change was dropped. Its time
is Saltgrave's first frames at Ultra (building and compiling); that is the next place to look.

Not done, next candidates: the node group as a whole on one machine (254 s serial: `textures` part 2 holds all three
256 px bakes, so its parts are uneven); the halftone test's 115 s (its `settle` draws until the
ease rests, up to 4 s real time each, at software-GL frame times); `story-curve` (pass 366's): tune on a few seeds at
`ARENA_FAST=8` and confirm once at full with `tools/pool.py`.

## Pass 377: browser checks (Aleix, 2026-12-05: "browser checks themselves need to be optimized and faster")

What a browser check paid before its work: Edge's start (0.3 s) and the game's page (8.5 s in a fresh browser, 3.7 s
in one that had loaded it before: the GPU process and code caches stay warm across pages), then the level. A frames
look at ten places was ten tools or ten runs: ten browsers, ten page loads, ten level loads.

| What | Before | After | How |
|---|---|---|---|
| One filtered in-page run (`solo-browser "Menus: the title and Story menu"`, this PC) | 5.0 s | 0.8 s; 5.7 s right after a code change | the warm browser's test page, already loaded; reloaded in the background after each run and for changed code |
| 10 frames of Corvel (`tools/bench/corvel-10-shots.json`, this PC, 1280x720) | 137.5 s as 10 one-shot runs; 20.6 s as one cold batch | 11.8 s (warm page, one level load); 19.0 s right after a code change (the page reloads first) | `tools/frames.cjs`: a list of shots in one page session, in the warm frames page |
| Fresh-play (laptop, load 24 from other passes) | 578 s | 475 s | the warm browser saves its start and page load; the rest is the walk and fights on the test clock (noise at this load is large) |
| Camera-walk Corvel `--no-shots` (this PC) | 7.0-10.0 min (lock log, passes 345-361) | 12.0 min warm at full size; 11.7 min warm and `ARENA_VIEW=small` (beside two other passes) | no gain: the walk is bound by its own steps on the test clock, not by the browser or its pixels |
| Laptop parallel throughput (`tools/laptop-browsers.cjs`, load 6-24 from other passes) | 3 remote-test slots | 6 slots, laptop lock 6 | page-load checks per min 15.5 / 22.4 / 26.5 / 27.7 / 27.0 / 27.4 at 1/2/3/4/6/8 browsers; a level and 10 frames per min 2.7 / 4.8 / 3.7 / 5.8 / 6.8 / 7.7 |

What changed:
- `tools/warm-browser.cjs start <pass>` (11 s with a free slot): one Edge per pass, its two pages loaded and frozen
  between commands (idle it still takes about 3 s of CPU per 10 s across its processes), holding one browser-lock slot in the pass's name (a `browser-lock run <pass>` rides it). Stops on
  `stop`, after 5 idle minutes, or with its process (the slot goes stale in a minute).
- `tests/browser.cjs`: a plain headless launch connects to the warm browser when one is up for the checkout, so every
  tool on it (camera-walk, fresh-play, glitch-sweep and the rest) skips the browser's start and loads warm, unchanged.
- `tools/frames.cjs`: frames as a list, one page session; `size: small` for frames a script reads.
- `ARENA_VIEW=small`: half the pixel ratio for any tool on `tests/browser.cjs`, for runs nobody judges by eye.
- The laptop: game checks per minute stop rising past 4 browsers when the work is page loads and keep rising slowly to
  8 when it draws a level; 6 slots (`remote-test`, and `browser-lock` there, one lock for every workspace in
  `~/.cache/arena-browser-lock`) keeps a check under 2.5x its time alone.

Not done: the long checks (camera-walk, fresh-play) are bound by their own walk on the test clock, not by the browser;
their next cut is in the tools themselves (pass 366's files): fewer steps checked, or `ARENA_FAST` where the clock allows.
A tool connecting to the warm browser still loads its own page (3.7 s warm against 8.5 s cold); only `solo-browser` and
`frames.cjs` use the preloaded pages.

## Pass 390: CI under 8 min, and the walking tools

Re-measured after the clean slate (passes 373, 385): CI was already 6.3-7.4 min of jobs on its green runs
(47514318938, 47513955545, 47516807789: 6.9), with checkout 17-27 s of every job and the node jobs 68-82 s for 38-47 s
of tests.

| What | Before | After | How |
|---|---|---|---|
| CI, push to verdict | 6.9 min of jobs (47516807789); 8.6 two runs earlier | 6.0 / 7.0 / 7.2 min push to verdict, 6.0 / 5.9 / 5.9 of jobs, three green in a row (47518040618, 47518477112, 47518977791; the last two queued 63 and 80 s behind the run before) | below |
| Checkout, each job | 17-27 s | 2-3 s | sparse checkout with `filter: blob:none`: no `docs/scorecard/`, videos, `docs/` pictures or `design/` webp (about 370 of the tree's 505 MB; no test reads them) |
| Node jobs (2) | 68-82 s for 38-47 s of tests | 46-73 s for 38-52 s of tests | the checkout; `textures` in 3 parts dealt by cost (`tests/textures.cjs`: its 256 px bakes are ~40 of its 64 px ones; every n-th definition had put two in one part) |
| In-page shards, longest | 413 s (shortest 226) | 351-357 s | weights from the 5 newest green runs (`tools/shard-weights.cjs`) |
| `camera-walk` Corvel, `--no-shots` | 676 s laptop (12.0 min, pass 377) | 134 s laptop under load 9; 50 s this PC (walk 37 s) | below |
| `fresh-play` level 1 | 329 s laptop | 209-259 s laptop (frames 141 s to 39-44 s; the rest is the sim, load 9-11) | below |

The slowest in-page tests stay as they were: the Ultra fights (Hale 108-156 s, the Kindling Tree 134-173 s) and the
foe halftone (124-171 s) are each one continuous fight or ease, and with ten shards the longest shard holds one of them
plus about three minutes of others. The lightning audit left with Saltgrave in the clean slate.

**camera-walk.** Its time was not the walk: 6683 steps of game took 676 s because each step's ten probes (the
camera-to-chest line, nine near-plane rays, two more per foe in a fight) went to three's `intersectObjects` over every
level mesh, and three walks every triangle of a mesh whose box the ray's line crosses; Corvel's merged meshes hold most
of its triangles and contain the camera. Now a probe hands three only the meshes whose world box its segment (not its
line) crosses, and a mesh over 1000 triangles is tested through a 2 m grid of its world-space triangles
(Moller-Trumbore, two-sided as the walk draws them). A triangle the segment cannot reach is never the nearest hit, so
the answer is the same, and one probe in 50 is also cast by three on every mesh: any difference fails the walk.
Corvel before and after: `totals {"hidden":7,"cut":10,"jump":5,"stair":4}`, the same runs of finds at the same steps,
`FAIL: over the bar` both times (the walk still fails on what it caught); 66762 probes, 1335 checked, 0 differ.
Walking faster than real time was never the limit: the walk already runs on the test clock as fast as a step computes.
Fewer samples were not needed and would have lost finds (a cut or snap lasts one to three steps).

**fresh-play.** 2.75 ms of every game step went to frames (Game.render every 3rd step: 141 s of the 329 s run), most of
it the GPU draw. Now, while the run walks and fights, Game.render and the draw's own hooks still run every 3rd step
(camera glides, HUD, the goal's glow, the indoor blend), and one frame in five goes to the GPU (`--draw-every=<n>`, 1 as
before); every shot, scene and warm-up is drawn: 1.0 ms a step. The bot's fights are not the same from run to run
(two runs of one build already part within 5 s), so the check is the findings: the same 20 checks ok, the same fights
reached in order, the same checkpoints, the forced death's respawn, console clean.

Not done: the grid probe is still 1.3 ms a probe on the laptop (a 6 m line crosses up to 27 cells of dense merged
meshes); a cell walk along the segment would cut it further if the walk grows.
