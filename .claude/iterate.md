# Iterate: Combat Arena 3D

Model: opus, effort medium
Skill synced: 5e51705
Parts: judge ("Judges"), review (weekly and mid-week, "Reviews"), incidents (the game is played online).

## Vision and plan

- `VISION.md`, `PLAN.md` (two tracks since 2026-12-03). `STORY.md` is the Story track's to write (Aleix delegated
  the story to the loop, 2026-12-03): the old Story is a failed draft, and PLAN S1 rewrites it.
- Stop point: none (Aleix, 2026-12-03: "I will stop it when I want"; PLAN c76bca4). A track that runs out of items
  gets the mid-week review ("Reviews") and goes on with the plan it writes.
- One gate (Aleix, "Yes, gate it", PLAN 3278100): S5 waits until Aleix has played the Captain's level or 48 h after
  S4's popup; the S4 pass writes that time in `STATE.md`. Meanwhile Story takes S7 on that level, then S3's polish.
- No per-release or per-model docs: the commit message holds the details, and the in-game changelog
  (`js/data/changelog.js`) is the one changelog. A model's notes are its `tools/blender/<name>.py` header.
- Third-party assets: logged in the header of the file that uses it.

## Tracks (Aleix, 2026-12-03; this overrides the skill's one pass at a time)

- Two tracks: Story (S items) and Boss Rush (R items), each taking its own PLAN items in order. A track waits on the
  other only where an item says so (R5 waits on S4).
- **Story** may run several passes at once, each on separate files (a different item, or a split of one item whose
  files don't overlap; the brief names its files). **Rush** runs one pass at a time.
- **Every brief names its track** (`Track: Story` or `Track: Rush`) and, for a Story pass running beside others,
  the files it owns. A pass works only on its track's items; step 2 "Broken" still comes first on either track.
- Pass numbers are global, one counter for both tracks, so `STATE.md` and the pass log stay one sequence.
- **Each pass works in its own git worktree off `main`** (why: parallel passes in one folder lift each other's work):
  `node tools/pass-worktree.cjs add <n> [origin/wip/pass-<m>]` (ready to test, `server/node_modules` linked), works
  and tests there, commits on its branch, then `git pull --rebase origin main` and re-runs the tests its change
  covers if the rebase brought in changes to files they cover, and pushes with `git push origin HEAD:main`. A refused
  push: rebase again and retry. When done: `node tools/pass-worktree.cjs remove <n>`. Unfinished work: push the
  branch as `wip/pass-<n>` and list it in `STATE.md`.
- The main checkout is the loop chat's: a pass never edits it.
- **`STATE.md` with parallel passes:** "Now" holds one line per running pass (`Pass <n> (Story|Rush): <item>, pass
  1|2 of it, check: ...`) and one line per track's state. A pass edits only its own lines; on a rebase conflict it
  keeps everyone else's lines as they are on `main`.
- **A track's stop:** the pass that reaches its track's stop point, or finds its track out of items, writes
  `<Track> track stopped at <item> (pass <n>)` in "Now" (not the pause line: the other track goes on). The loop chat
  starts no more passes on that track and runs a mid-week review ("Reviews").
- **Releases from parallel passes:** `node tools/release.cjs` runs in the pass's worktree after its rebase. If the
  atomic push is refused (someone else pushed or took the version), delete the local tag (`git tag -d v<version>`),
  drop the release commit (`git reset --hard HEAD~1`), rebase, and run `release.cjs` again.

## Usage

No usage limit (Aleix, 2026-12-03: "remove the restrictions, I will stop it when I want"); only the pause line or a
track's stop ends passes.

## Reviews

- The weekly review is the scheduled task `souls-weekly-review` (`~/.claude/scheduled-tasks/souls-weekly-review`).
- **Mid-week** (Aleix, 2026-12-03: "the roblox game had mid-week reviews running when passes finished"): when a track
  reaches its stop or runs out of items, the loop chat runs that review at once, by its `SKILL.md`, after the running
  passes of that track finish; the next pass on that track takes the plan it writes.

## Judges (PLAN "How the work runs", 2026-12-03)

Why: in Swarm Survivors, still-frame judges passed a first minute 3 of 3 that Aleix quit after 10 seconds.
- **Aleix doesn't review live** (2026-12-03: "I am not going to be involved in the creation of the thing live, I will
  occasionally play the game myself at a random time ... and if I find something I will tell you"). Nothing waits on
  his word: a taste pick (looks, menus) is the loop's call, made by three fresh judges on frames or a clip sheet, shipped
  with a `Call:` line; feel and look in play are judged the same way on a 10-15 s clip, never on stills. What he finds
  when he plays comes in as his bugs (step 2) and outranks the plan.
- **Stills judge only what stills can:** text size and contrast, a boss or foe reading against its arena.
- **A check a judge decides:** three fresh judge subagents in one message, each ending `VERDICT: PASS` or
  `VERDICT: FAIL`; it passes on 2 of 3. Their verdicts go in the commit message.
- **Once per release:** one fresh reader plays a whole level or run at phone size (or watches its full clip) and
  names the single worst thing in it: the whole, not the feature. That worst thing is the next pass's first look on
  its track.
- **The full panel is the reviewer's,** once a week, with new references it picks (bright, bold cel-shaded action
  games, never One Piece's own games), asking "which would you rather play?", not likeness. Passes don't run it and
  don't keep a fixed lineup. The reviewer names its reference set here: (none yet).
- **Boss judge:** `docs/bosses/system.md` section 6 (its still checks only for what stills can show).
- Clips: record a real run headless through `node tools/browser-lock.cjs` to `docs/scorecard/now/`. Before a pass calls a
  clip's check met, `node tools/clip-sheet.cjs <clip.mp4>` and one fresh reader with only that sheet and the question it
  prints; the pass fixes what it names or lists it in the report (why: pass 208's shifting arena, met on a clip only it
  saw, Aleix found broken; a reader of its sheet named the camera crammed into the walls in 11 s, coach 210).

## Build and test

AGENTS.md "Stack" (the Blender build) and "Run and test". A model's template is the closest finished figure (`rogue.py`
for hooded Hollowed, `knight.py` / `warden.py` for plate); its preview sheet is `tools/blender/out/previews/<stem>.png`;
register it in `tools/pack-baked.cjs` and `GAME_FILES`.

## See it working

- Serve: `python -m http.server <port> --bind 127.0.0.1` from the pass's worktree (each pass its own port, e.g.
  `8100 + <n> % 100`), open `combat-arena-3d.html#dev`, then `MODELLAB.open('<modelId>')` (F9): front, back, side
  and silhouette.
- **Current frames:** `docs/scorecard/now/`. `node tools/now-frames.cjs [lobby|rush|crate]` retakes the lobby
  (desktop, phone), a Boss Rush fight and a crate roll; `node tools/scorecard-frames.cjs docs/scorecard/now fights`
  every boss fighting in Practice. Story frames and storyboards: `docs/story/`.

## Ship and release

- A release (AGENTS.md "Release") whenever a pass ships something players notice.
- Don't wait on CI after your push; the next pass reads what players get with `node tools/live-check.cjs` (its `BROKEN` line is step 2's Broken).

## Machine

The PC is CPU-starved: a browser only through `node tools/browser-lock.cjs` (one at a time across all passes, the
game paused while open), tests at idle priority (`tests/low-priority.cjs`). Parallel Story passes share that lock, so
a pass does its code work first and takes the browser once, for its proof round. This project's own checks are named
for the pass log in `.claude/checks.json`; a new test runner or check tool gets a line there (why: 30 passes logged
only "test" and "diff review", coach 195).

## Feedback

Aleix's messages to a pass, and `.claude/feedback.md` (append-only; each entry dated). Commit new entries in step 1.
Replays: `node tools/replays.cjs` in step 1 appends Aleix's new replay notes (pinned at moments of recorded
multiplayer runs) to `.claude/feedback.md` and prints the last week's run summaries (what downs players, which boss
attacks land most, picks, time per fight): read it when choosing balance or boss work.
