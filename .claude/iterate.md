# Iterate: Combat Arena 3D

Model: opus, effort medium
Skill synced: dceef5a
Parts: judge (panel: `docs/scorecard/panel/`), review (weekly, from 2026-11-20), incidents (the game is played online).

## Vision and plan

- `VISION.md`, `PLAN.md`; `STORY.md` is the story: part one is what is in the game (every in-game text agrees with it),
  part two where it is going. The director writes it with Aleix; a pass moves a piece into part one when it ships.
- Two tracks at once (when `PLAN.md` says so): each pass in its own worktree, by `docs/two-tracks.md`.
- Stop point (Aleix, 2026-12-02, "Yes, items 1–6"): PLAN "Now" items 1 to 6 of the 2026-12-02 review done, the phone (item 4) as far as "awaiting Aleix on his iPhone" in STATE.md; the pass that reaches it writes the pause line.
- No per-release or per-model docs: the commit message holds the details, and the in-game changelog
  (`js/data/changelog.js`) is the one changelog. A model's notes are its `tools/blender/<name>.py` header.
- Third-party assets: logged in the header of the file that uses it.

## Build and test

AGENTS.md "Stack" (the Blender build) and "Run and test". A model's template is the closest finished figure (`rogue.py`
for hooded Hollowed, `knight.py` / `warden.py` for plate); its preview sheet is `tools/blender/out/previews/<stem>.png`;
register it in `tools/pack-baked.cjs` and `GAME_FILES`.

## See it working

- Serve: `python -m http.server 8123 --bind 127.0.0.1`, open
  `combat-arena-3d.html#dev`, then `MODELLAB.open('<modelId>')` (F9): front, back, side and silhouette.
- **Current frames:** `docs/scorecard/now/`. `node tools/now-frames.cjs [lobby|rush|crate]` retakes the lobby
  (desktop, phone), a Boss Rush fight and a crate roll; `node tools/scorecard-frames.cjs docs/scorecard/now fights`
  every boss fighting in Practice.
- **References for judges:** `.scratch/ref-clips` (never committed); the panel's lineup and prompt are
  `docs/scorecard/panel/` (`lineup.py`, `prompt.txt`).
- **Panel lineup (fixed since review 2026-12-02):** `.scratch/panel-2026-12-02/raw` (never committed): reference frames
  `r1.jpg`-`r4.jpg` (Sekiro, Stellar Blade, 854x480) and ours `o-giant.jpg`, `o-pillagerCaptain.jpg`, `o-varn.jpg`
  (Aldric); `key.txt` the last shuffle. Retake ours with `BOSS=<id> node tools/scorecard-frames.cjs docs/scorecard/now fights`
  and copy them over the `o-*` files; shuffle with `python docs/scorecard/panel/lineup.py <raw> <out> 5`; prompt `docs/scorecard/panel/prompt.txt`. Every Boss/Feel/Look panel uses this lineup
  (why: scores across reviews compared different frames, review 2026-12-02).
- **Boss judge:** `docs/bosses/system.md` section 6; after each round `node tools/boss-judge.cjs` (plot, `FLAT`).
  Before filming a boss's strips, `node tools/body-check.cjs <bossId>` clears every hit (why: "only the weapon
  travels" was the judges' giveaway in 6 of 10 rounds, one round each, and the key poses show it in a second, retro 130).

## Ship and release

- Commit to `main` and push; CI runs on the push.
- A release whenever a pass ships something players notice: `node tools/release.cjs` (AGENTS.md "Release") commits
  and tags; push with the line it prints, then check that the container workflow started.
- Don't wait on CI after your push; the next pass reads what players get with `node tools/live-check.cjs` (its `BROKEN` line is step 2's Broken).
- `.git/hooks/commit-msg` runs `node tools/commit-msg.cjs "$1"` (its header has the hook): a release subject only on
  the release files (why: pass 179's work went out titled "v7.229.0" from a stale COMMIT_EDITMSG, retro 180).

## Machine

The PC is CPU-starved with two tracks: a browser only through `node tools/browser-lock.cjs` (one across both tracks,
the game paused while open), tests at idle priority (`tests/low-priority.cjs`), and a retro reads
`node tools/browser-lock.cjs log` for where browser time went (why: rounds took 5 to 25 min in passes 160-169 and
nothing measured the wait, retro 170).

## Feedback

Aleix's messages to a pass, and `.claude/feedback.md` (append-only; each entry dated). Commit new entries in step 1.
Replays: `node tools/replays.cjs` in step 1 appends Aleix's new replay notes (pinned at moments of recorded
multiplayer runs) to `.claude/feedback.md` and prints the last week's run summaries (what downs players, which boss
attacks land most, picks, time per fight): read it when choosing balance or boss work.
