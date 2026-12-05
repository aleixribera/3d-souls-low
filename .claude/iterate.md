# Iterate: Combat Arena 3D

Model: opus, effort medium
Skill synced: 4bde8a2
Parts: judge ("Judges"), review (weekly and mid-week, "Reviews"), incidents (the game is played online).

## Vision and plan

- `VISION.md`, `PLAN.md` (two tracks since 2026-12-03). `STORY.md` is the Story track's to write (Aleix delegated
  the story to the loop, 2026-12-03): the old Story is a failed draft, and PLAN S1 rewrites it.

## Tracks (Aleix, 2026-12-03; this overrides the skill's one pass at a time)

- Two tracks: Story (S items) and Boss Rush (R items), each taking its own PLAN items in order. A track waits on the
  other only where an item says so (R5 waits on S4).
- **Story** may run several passes at once, each on separate files (a different item, or a split of one item whose
  files don't overlap; the brief names its files). **Rush** runs one pass at a time.
- **Level 1 perfect first** (Aleix, 2026-12-04: "unless we get a perfect level 1, we don't build anything else for the
  story mode"): Story passes work only on the Captain's island (Gull Rock, Corvel) and the systems in it; no S4b boss
  models, no new islands, until he calls level 1 done.
- **Level 1 rebuild and combat rework** (Aleix, 2026-12-04 night: "spend all night (and tomorrow too, until I tell you
  to stop basically) working on this"): first in line for Story and Combat, over PLAN's other items; the brief is
  `docs/level1-rebuild.md`. Tracks: `Story` (Corvel layout; foes; tutorial), `Combat`, `Bosses`.
- **The boss rework** (Aleix, 2026-12-04: "ALL BOSSES REWORKED. Following the older scarier \"boss\" style, like the
  elden ring bosses, with today's improvements"; one agent per boss, overriding "Level 1 perfect first" for bosses):
  `Track: Bosses`, each pass owns one boss's files. Blender: `BROWSER_LOCK=<main checkout>/.scratch/blender.lock
  BROWSER_SLOTS=2 node tools/browser-lock.cjs run <n> -- blender -b ...` (two at once on this PC).
- **Browsers past the PC's two go to the laptop** (why: 132 min of browser-lock waits in one hour, 2026-12-04):
  both slots held (`node tools/browser-lock.cjs status`), run it there: `remote-test --pull <out dir> <cmd>` (6 slots).
- **One warm browser per pass** (Aleix, 2026-12-05: "browser checks themselves need to be optimized and faster"):
  a browser round starts `node tools/warm-browser.cjs start <n>` and ends with its `stop`; frames go in one list to
  `tools/frames.cjs` (AGENTS.md "Run and test"; pass 377: an in-page filter 5.0 to 0.8 s, 10 frames 138 to 12 s).
- **More at once, and a Speed track** (Aleix, 2026-12-04: "Run more passes at the same time if you want, as long as it
  makes sense and they won't trip over each other, also, the laptop is open for testing! Make things load fast, 0
  stutters in the entire game, menus, etc, and locked 60 fps on the laptop."): passes past PLAN's four run when their
  files don't overlap; a third track, Speed (`Track: Speed`, one pass at a time), owns load time, stutters and fps,
  measured on the Fedora laptop (`remote-test`), never the look. Browsers past this PC's two go to the laptop.
- **Music, a pass of its own** (Aleix, 2026-12-05: "make it a separate subagent, don't overload one subagent with the
  entire island"): once an island's pass lands (a Story level built, or one rebuilt so its mood changed), the loop
  starts a separate pass, `Track: Music`, never the island's own. It makes that island's own track, and a boss track
  when the boss deserves one, with `tools/music/make-music.py` (ACE-Step on this PC's GPU, about 3 min a track; a
  caption drawn from the island's look, boss and mood, added to `tools/music/tracks.json`), names them in
  `js/data/music.js` (`levels`, `bossLevels`), and proves them with `node tools/music-check.cjs`. Met when
  `node tests/music-islands.cjs` passes (it fails while a built island the Story reaches has no track of its own).
- **Island passes** (PLAN S5) follow `docs/story/island-recipe.md`, step by step; a lesson that would save the next
  island goes there (why: Corvel's 60 passes relearned tools, judges and fails, pass 365).
- **Every brief names its track** (`Track: Story` or `Track: Rush`) and, for a Story pass running beside others,
  the files it owns. A pass works only on its track's items; step 2 "Broken" still comes first on either track.
- **Each pass works in its own git worktree off `main`** (why: parallel passes in one folder lift each other's work):
  `node tools/pass-worktree.cjs add <n> [origin/wip/pass-<m>]`, commits there, `git pull --rebase origin main` (re-runs
  its tests only if the rebase touched what they cover), `git push origin HEAD:main`; refused: rebase and retry. When done: `node tools/pass-worktree.cjs remove <n>`. Unfinished work: push the
  branch as `wip/pass-<n>` and list it in `STATE.md`.
- The main checkout is the loop chat's: a pass never edits it.
- **`STATE.md` "Now":** one line per running pass (`Pass <n> (Story|Rush): <item>, pass 1|2 of it, check: ...`) and
  per track. A pass edits only its own lines and keeps the others as `main` has them.
- **A track's stop:** the pass that reaches its track's stop point, or finds its track out of items, writes
  `<Track> track stopped at <item> (pass <n>)` in "Now" (not the pause line: the other track goes on). The loop chat
  starts no more passes on that track and runs a mid-week review ("Reviews").
- **Releases:** a pass never releases or tags; it pushes code only. The loop chat (or one release subagent it picks)
  merges the work and runs `node tools/release.cjs` on a commit with green CI, ~3 min to players
  (`docs/container-updates.md`) (why: passes tagged on red CI, 11 of 14 releases failed, Aleix 2026-12-05).

## Reviews

- Main runs the reviews: when the plan or a track is done, `SendMessage` Main (`local_ecab58a5-b56c-4dc4-a4da-4ad3f0d43b6a`).
  An incident: `SendMessage` Main "Incident: read STATE.md". After a line in `LESSONS.md`, run `python keeper_gate.py`.
- **Mid-week** (Aleix, 2026-12-03): a track at its stop or out of items gets that review at once, after its running
  passes finish; its next pass takes the plan it writes.

## Judges (the skill's `judge.md`; PLAN "Nothing waits on Aleix")

- A step's three judges run on `node tools/judge-round.cjs`: `start` freezes the bar, `prompt` gives the words (in
  play only), `tally` writes the verdict line (2 of 3, a BLOCKING gap fails), `recheck` the gaps; a changed bar
  `--new-bar` with a `Call:` line (why: votes flipped on the same gaps, coach 245).
- The whole reader runs here once per finished item, not per release (one ships most passes): a real run recorded
  headless to `docs/scorecard/now/`, `node tools/clip-sheet.cjs <clip.mp4> --look docs/style/board-1-boardc.jpg`, one
  fresh reader. Its worst find is the next pass's first look on its track; on a stopped track it goes to `BACKLOG.md`
  (why: stopped Rush's passes 219-227 each fixed one find and drew a new one, coach 230).
- Boss judge: `docs/bosses/system.md` section 6. A figure's blind judge: `node tools/figure-sheet.cjs <render>
  <reference>` (a shipped game's finished figure).

## Fast passes (PLAN "Fast passes", coach 249)

- Scripted plays and fights run at `ARENA_FAST=8` while working (any tool on `tests/browser.cjs`: `ARENA_FAST=8 node
  tools/browser-lock.cjs run <n> -- node tools/corvel-play.cjs desktop --fight=<zone>`): the game and the script's clock go 8x with
  no dropped step (Corvel whole: 12.3 min at 1x, 1.3 at 8x, all ok). The once-per-item run a judge sees and any
  frame-rate reading stay at 1x.
- At an item's end the diff review gets `git diff -W origin/main...HEAD`, and the 1x play runs in the background beside it and the judges or reader.
- Browser: two slots across all passes (`node tools/browser-lock.cjs`), `run` per command. `take` only around a script that needs several browsers in a row, never
  across thinking (why: 13 takes held a slot 135 min, median 3.9, while passes waited 75 min for one, coach 249).

## Build and test

AGENTS.md "Stack" (the Blender build) and "Run and test". A model's template is the closest finished figure (`rogue.py`
for hooded Hollowed, `knight.py` / `warden.py` for plate); its preview sheet is `tools/blender/out/previews/<stem>.png`;
register it in `tools/pack-baked.cjs` and `GAME_FILES`. New check tools get a line in `.claude/checks.json`.

## See it working

- Serve the worktree on port `8100 + <n> % 100`, open `combat-arena-3d.html#dev`; `MODELLAB.open('<modelId>')` (F9)
  is the builder's view of a model.
- **Current frames:** `docs/scorecard/now/`. `node tools/now-frames.cjs [lobby|rush|crate]` retakes the lobby
  (desktop, phone), a Boss Rush fight and a crate roll; `node tools/scorecard-frames.cjs docs/scorecard/now fights`
  every boss fighting in Practice. Story frames and storyboards: `docs/story/`.

## Ship and release

- A release (AGENTS.md "Release") whenever a pass ships something players notice.
- Don't wait on CI after your push. While main's CI is red two runs running, the hook (`tools/pre-push.cjs`) refuses every
  code push and release tag but the fix, pushed alone with its subject starting `Fix red CI`; the rest waits on
  `wip/pass-<n>` (why: v7.258-v7.260 and v7.272-v7.278 shipped on red and never reached players, coaches 240 and 260).

## Feedback

Aleix's messages to a pass, and `.claude/feedback.md` (append-only; each entry dated). Commit new entries in step 1.
Replays: `node tools/replays.cjs` in step 1 appends Aleix's new replay notes (pinned at moments of recorded
multiplayer runs) to `.claude/feedback.md` and prints the last week's run summaries (what downs players, which boss
attacks land most, picks, time per fight): read it when choosing balance or boss work.
