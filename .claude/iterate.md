# Iterate: Combat Arena 3D

Model: opus, effort medium
Skill synced: ff7c056
Parts: judge ("Judges"), review (weekly and mid-week, "Reviews"), incidents (the game is played online).

## Vision and plan

- `VISION.md`, `PLAN.md` (two tracks since 2026-12-03). `STORY.md` is the Story track's to write (Aleix delegated
  the story to the loop, 2026-12-03): the old Story is a failed draft, and PLAN S1 rewrites it.

## Tracks (Aleix, 2026-12-03; this overrides the skill's one pass at a time)

- Two tracks: Story (S items) and Boss Rush (R items), each taking its own PLAN items in order. A track waits on the
  other only where an item says so (R5 waits on S4).
- **Story** may run several passes at once, each on separate files (a different item, or a split of one item whose
  files don't overlap; the brief names its files). **Rush** runs one pass at a time.
- **More at once, and a Speed track** (Aleix, 2026-12-04: "Run more passes at the same time if you want, as long as it
  makes sense and they won't trip over each other, also, the laptop is open for testing! Make things load fast, 0
  stutters in the entire game, menus, etc, and locked 60 fps on the laptop."): passes past PLAN's four run when their
  files don't overlap; a third track, Speed (`Track: Speed`, one pass at a time), owns load time, stutters and fps,
  measured on the Fedora laptop (`remote-test`), never the look. Browsers past this PC's two go to the laptop.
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
- **Releases:** `node tools/release.cjs` in the worktree after its rebase. A refused atomic push: `git tag -d
  v<version>`, `git reset --hard HEAD~1`, rebase, run it again.

## Reviews

- The weekly review is the scheduled task `souls-weekly-review` (`~/.claude/scheduled-tasks/souls-weekly-review`).
- **Mid-week** (Aleix, 2026-12-03): a track at its stop or out of items gets that review at once, after its running
  passes finish; its next pass takes the plan it writes.

## Judges (PLAN "How the work runs", 2026-12-03)

- PLAN "Nothing waits on Aleix" and "Judges" hold the rules; this section says how they run here. A taste pick ships
  with a `Call:` line; what Aleix finds when he plays is step 2's bug and outranks the plan.
- **A check a judge decides** runs on `node tools/judge-round.cjs`: `start` freezes the bar before round 1, `prompt`
  gives three fresh judges (one message) the same words, `tally` turns their reports (2 of 3, a BLOCKING gap fails)
  into the commit's verdict line, each blocking gap with its fix. Not met: the same pass fixes them and `recheck` has
  one fresh judge look at only those, twice at most, then it ships and open gaps go to `BACKLOG.md`; a new full round
  or pass only for a rebuild (Aleix: judges' redos cost whole passes). Judge the cheapest form first (block-out, one
  attack). A changed bar restarts with `--new-bar` and a `Call:` line (why: votes flipped on the same gaps, coach 245).
- **In play only:** a judge fails only what a player notices at the game's camera, never a side strip, close-up or
  the model lab (mantles failed side views). Weapons on the game-camera clip. `judge-round.cjs` prompts carry it.
- **Once per finished item:** one fresh reader plays a whole level or run at phone size (or watches its full clip) and
  names the single worst thing in it: the whole, not the feature. That worst thing is the next pass's first look on
  its track; on a stopped track it goes to `BACKLOG.md` and starts no pass (why: stopped Rush's passes 219-227
  each fixed one find and drew a new one, coach 230).
- **Boss judge:** `docs/bosses/system.md` section 6 (its still checks only for what stills can show).
- Clips: record a real run headless to `docs/scorecard/now/`. Before a pass calls a clip's check met,
  `node tools/clip-sheet.cjs <clip.mp4>` and one fresh reader with only that sheet and the question it prints; the pass
  fixes what it names or lists it in the report. The once-per-item reader of a whole level or run adds `--look
  docs/style/board-1-boardc.jpg` (why: on v7.275.0's Corvel run, Aleix's build, it named 3 of his 10 notes where the
  plain question named 1, and passes 250-252 met Corvel with no whole-run reader at all, coach 265).
- Figures: before one is shown or met, `node tools/figure-sheet.cjs <render> <reference>` (a shipped game's
  finished figure) and three judges on its question, failing only what reads at the game's camera (why: a judge of
  pass 221's rejected block-out named Aleix's reasons, coach 225).

## Fast passes (PLAN "Fast passes", coach 249)

- Scripted plays and fights run at `ARENA_FAST=8` while working (any tool on `tests/browser.cjs`: `ARENA_FAST=8 node
  tools/browser-lock.cjs run <n> -- node tools/corvel-play.cjs desktop --fight=<zone>`): the game and the script's clock go 8x with
  no dropped step (Corvel whole: 12.3 min at 1x, 1.3 at 8x, all ok). The once-per-item run a judge sees and any
  frame-rate reading stay at 1x.
- At an item's end, one message starts everything slow together, each once: the diff review (its prompt carries
  `git diff -W origin/main...HEAD`, so it reads little else), the judges or reader, and the 1x play in the background
  (why: 17 diff reviews took 4 min each with 15-51 reads, alone after the judges, coach 249).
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
