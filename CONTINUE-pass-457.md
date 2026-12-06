# CONTINUE: pass 457, foes notice as people would and lanterns on the way (Aleix's notes 5 and 6, 2026-12-05 night)
Updated 2026-12-06 12:00 by pass 457 (parked: Aleix paused the loop). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
`docs/story/aleix-play-2026-12-05-night.md` notes 5 and 6. Note 5: on every island, no foe notices the player late, none
stands idle while a friend is hit, none appears out of nothing in view. Note 6: every lantern sits on the way, seen from
afar, and a fresh play lights each one without looking for it. Done when `node tools/foe-sense.cjs` (all 14 islands,
on the Fedora laptop) prints `all clean`, the in-page Corvel lantern tests pass, and lantern frames from the approach look right.

## Rules (never break)
- Work in branch `wip/pass-457` (worktree: `node tools/pass-worktree.cjs add 457 origin/wip/pass-457`). Never edit the main checkout.
- In level files touch only spawn, group and lantern entries; other passes own the rest. Pull and rebase on main before each push.
- No numbers as rules in docs; numbers picked in code get a `Call:` line in the commit message.
- Browsers: `node tools/browser-lock.cjs run 457 -- <cmd>`; many islands go to the laptop (`remote-test`). Headless only.
- Never release or tag. One review subagent on the final diff before pushing to main.

## Done (in this branch, not on main)
- `tools/foe-sense.js` (page recorder: late, idle, popped) hooked into `tools/fresh-play.cjs` (always on; `--pass-by` lights
  lanterns only when the walk passes one; `FOE_SENSE_DEAF=1` turns the new hearing off for a before reading).
  `tools/foe-sense.cjs` runs every island in parallel and prints a line each. Line in `.claude/checks.json`.
- Hearing for every Story level by default: `CONFIG.noise.story` (js/config.js), `noise.of(level)` in js/game-level.js
  (game.js, lobby-sim.js call it); default noise draws no rings (`shown`). `tests/foe-sense.cjs` (in run-all's NODE list) passes.
- A foe walking home turns on a player within `CONFIG.vision.close` and hunts `closeHunt` s (js/enemy.js RETURN).
- A foe stuck walking home is no longer teleported home in the player's sight: near him, where it stands becomes its post.
- Lanterns: catch as the player walks past within `CONFIG.lantern.pass` m (Game.passLantern, js/game.js; no rest, full
  health, checkpoint); unlit glow brighter and keeps a size on screen from afar (`CONFIG.lantern.far`, js/lantern-view.js).
  Moved onto the way: Aurel au-mint (stair foot), Hook Rock hr-laundry, Corvel cv-square, Gust Strait (lanternOut side 2).
- New in-page test in `tests/suite-corvel.js`: "Corvel: a lantern catches as he walks past it..." (NOT yet run).
- Recipe lines for both notes in `docs/story/island-recipe.md`.
- First sweep (before the RETURN, teleport, still and gap fixes): late 30, idle 6, popped 617; lanterns missed on
  Aurel, Corvel, Gust Strait, Hook Rock, Starspire (never reached). Deaf Frostgate: idle 2; with hearing: idle 0.
  Most "late" were foes walking home past the player (fixed); most "popped" were tool artifacts (fixed: scene gaps,
  burrows, blows throwing foes) and need a re-read.

## Next
0. (12:00, parked) The PC sweep never ran: the browser slots were held by a trial for 90 min and the lock gave up; then Aleix paused the loop. `tools/foe-sense.js` now records for each pop whether the foe was culled asleep or a scene's cast offstage and how far the player moved since the last sample (`wasAsleep`, `wasOffstage`, `playerMoved`): read those first. Suspected cause if `wasAsleep` with a big `playerMoved`: a zip crossing the cull edge (CONFIG.cull.enemyRange, Game.sleeps); fix idea: draw sleepers (posed once, not updated) out to a farther draw range. Earlier (morning) Rebased on main; the three Corvel lantern tests pass; Hook Rock clean (late 0, idle 0, popped 0, lanterns 2 of 2). Run the sweep on the laptop if the loop allows, else here in two halves: `PAR=1 node tools/browser-lock.cjs run 457 -- node tools/foe-sense.cjs <ids...>` each. Then `node tools/browser-lock.cjs run 457 -- node tools/lantern-frames.cjs` for the approach frames. `tools/lantern-frames.cjs` frames each lantern from where the walk first saw it (fresh-play records `from`).
1. (done) Run the in-page tests: `node tools/browser-lock.cjs run 457 -- node tests/solo-browser.cjs "Corvel: two lanterns|Corvel: a lantern catches|Corvel: the first lantern"`.
   Watch: "nothing refills health between fights" may now see the square's lantern catch if the player stands within its pass reach.
2. Rerun the sweep: `remote-test --timeout 95 --pull .scratch/sense node tools/foe-sense.cjs`. Read each island's
   `.scratch/sense/<id>/foe-sense-<id>.json` and `lanterns-<id>.json`; fix what is left (pops that remain are real:
   cull sleepers waking in view at ~30 m on Corvel, Stormhold, Ember Isle, Bell Brawl, Confetti Key; the Hunger's arrival
   is pass 456's). Starspire's play got stuck before ss-crown (pass 447's level).
3. Frames of each lantern from its approach (`tools/frames.cjs`), then the diff review, then push to main.

## How to run and measure
- Node: `node tests/foe-sense.cjs`, `node tests/hushfall-noise.cjs`, `node tests/<island>-blockout.cjs`.
- One island: `OUT=.scratch/x ARENA_VIEW=small node tools/browser-lock.cjs run 457 -- node tools/fresh-play.cjs --level=<id> --no-death --pass-by`
  (the end of its log: `foe sense: ...` and `lanterns lit on the way: k of n`).
- All islands: `node tools/foe-sense.cjs` (PAR=6 at once), best on the laptop via `remote-test`.
