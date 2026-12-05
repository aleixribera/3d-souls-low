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
