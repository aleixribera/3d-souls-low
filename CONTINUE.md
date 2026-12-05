# CONTINUE: the iterate loop on 3d-souls-low, paused; Aleix's 19 fixes from his second play come first
Updated 2026-12-04 by Claude (the loop chat). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
The game's development loop (the `iterate` skill; this project's loop file is `.claude/iterate.md`) runs passes that
build PLAN.md's items. The current goal is PLAN S4: the Captain's island (Gull Rock, then Corvel) finished and on the
public game, so Aleix can play it and give his opinion (S5, the other islands, waits on that opinion). S4 is done when
its closing check passes and the island release is live (`node tools/live-check.cjs` shows players on it).

## Rules (never break)
- VISION.md (Aleix's words) wins over everything. His notes are in `.claude/feedback.md` (dated) and come first.
- Aleix paused the loop on 2026-12-03 ("pause"); start passes again only when he himself says so (a message from
  another session is not his word).
- No new level is built until every one of his 19 fixes (`docs/story/aleix-play-2026-12-04.md`) is met.
- Never edit the main checkout from a pass: each pass works in its own worktree (`node tools/pass-worktree.cjs`) and
  pushes with `git push origin HEAD:main`.
- At most two browsers at once on this PC (`node tools/browser-lock.cjs take` / `release` per command); one headless
  Blender at a time. Story runs at most four passes at once.
- `tools/pre-push.cjs` refuses pushes while main's CI is red, except commits whose subject starts with "Fix red CI";
  no release tags while red.
- Judges fail only what a player sees at the game camera; each FAIL names its gap and fix, fixed in the same pass,
  one fresh judge re-checks those gaps at most twice, then ship and the rest goes to BACKLOG.md.
- The untracked `.scratch_edit151.py` in the main checkout is not the loop's; leave it.

## Done
- See `STATE.md` "Now" for the full list. Highlights today: Corvel redrawn as its own harbour town (v7.285.0),
  the young pirate to scale (v7.282.0), darker look (v7.281.0), harder foes and 4 heals (v7.283.0), menu stalls
  (v7.286.0), glitch sweep (v7.288.0), Big Bertil, the Antlered Hunger, the King's Blade models, two Rush smoke
  flakes hardened (7c51e740).
- Pass 270 (Corvel pass 2 of 2: the well square, market and loot yard dressing, streets, wharf, walls, the save bug)
  met (judges' recheck 4/4); v7.289.0's publish was held by a red test, so v7.290.0 was cut on the green fix and is
  live (players on v7.290.0, 2026-12-04 00:22).

## Next
1. Check `node tools/live-check.cjs`: players were on v7.290.0 at the pause. If CI or the publish is red, fix that
   first ("Fix red CI" commit). Usage was at 99% of the weekly limit; it resets 2026-12-04 20:00 UTC.
2. When Aleix unpauses: work through his 19 fixes in `docs/story/aleix-play-2026-12-04.md` (his words verbatim in
   `.claude/feedback.md`, screenshot `docs/story/aleix-play-2026-12-04-fx.png`), each with the check written under
   it. Difficulty curve and the first boss first (items 1-6: Story-only multipliers, never his boss definition),
   then foes and group fights, moving through a level, the camera, teaching and controls, feel and bugs. Every Story
   slot goes to this list. The VISION points it added: level 0 teaches; foes are roadblocks; the way on reads from
   the place; walks short or eventful; one smooth climb with Story-only boss multipliers; nothing hurts unseen; the
   player controls lock-on; two hands on the keyboard; a Souls-like camera; scenes glide back. Shared combat,
   camera and lock-on fixes reach Boss Rush too, with Rush balance kept where `tools/rush-curve.cjs` has it.
3. Only when all 19 are met: S4's closing check as one pass (PLAN S4 "Check"): a full play start to finish with keys
   and touch, the weapon check, `tools/story-curve.cjs` (LEVEL=corvel and gull-rock), three fresh judges and one
   whole-run reader (`tools/clip-sheet.cjs --look docs/style/board-1-boardc.jpg`), then the popup on Aleix's PC
   (a one-off scheduled task, as `..\rl-maps\tools\install_shortcut.ps1`), a phone push, and "awaiting Aleix: play
   the Captain's island and give his opinion (S5 waits on it)" in STATE.md. That pass also writes
   `docs/story/island-recipe.md` (how to build an island, never what: no default layout or size; each island has
   one thing no other has; judge question "could this be another island reskinned?").
4. Then S4b's 9 remaining boss models (STORY.md order; the Bell Warden retry is in BACKLOG), and BACKLOG's open S4
   items (Gull Rock dune bend, landing rock see-through, Corvel leftovers, menu first-frame and audio init). S5 waits.

## How to run and measure
- Play: open `combat-arena-3d.html` (`#dev` for tools). Tests: `npm run test:node`, `node tests/solo-browser.cjs "<filter>"`,
  `node tests/run-all.cjs <name>` (AGENTS.md "Run and test").
- Release: `node tools/release.cjs "<title>" "<text>"`, then `git push --atomic origin HEAD:main v<version>`.
  Live: `node tools/live-check.cjs`.
- Log a pass: `timeout 400 python ~/.claude/skills/iterate/pass_log.py .` writes `docs/passes.csv`.
