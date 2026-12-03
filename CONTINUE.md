# CONTINUE: style boards for Combat Arena 3D's pirate-world look (5 directions + comparison sheet)
Updated 2026-12-03 by Claude (style-boards agent). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
Aleix picks the look of the whole game (pirate/islands world, VISION.md "The world") from style boards made from the
real engine. Done: five boards and one comparison sheet as 1920x1080 JPGs in `docs/style/` on the pushed branch
`style-boards` (never main). Each board: a wide frame at the game camera (player vs the crew on a dock), a close frame
(player, Pillager Captain, a crew member: shading and ink on bodies), a hit landing drawn the way the style draws
hits, presentation as HTML over a game frame (title screen, HUD in a fight, the Captain's villain intro card), a
palette strip, the style's name + one line + one line naming what it learned from, its measured cost on Normal, and
a note that the set is a block-out. Direction 1 = today's look C pushed into the pirate world; 4 others clearly
different. Every board looked at by the agent as a harsh art director and fixed.

## Rules (never break)
- Browsers only headless, only through `node tools/browser-lock.cjs run style-boards -- <cmd>` (or take/release);
  at most one slot; game paused while shooting; close the browser after each round. Never ARENA_SOFTWARE_GL=1.
  Node tools at idle priority (`require('../tests/low-priority.cjs')`).
- Nothing on Aleix's screen (no headed browser, no windows, no sound).
- Never change what players get: the test level and style patches are injected by the tool only (not in GAME_FILES).
- Never edit VISION.md, PLAN.md, STATE.md, BACKLOG.md, SCORECARD.md, .claude/. Never push to main.
- Cel shading + baked light only; 60 fps on Normal on integrated graphics; never below 100% render scale.
- One Piece's spirit, never its look/characters/symbols/games. No copying any game's names, characters or looks.
- Aleix's UI bans (C:\Users\Aleix\.claude\CLAUDE.md "Preferences"): no centered hero, icon-card grids, decorative
  gradients, pill badges/buttons, cream/off-white backgrounds, italic accent words in headlines, numbered 01/02
  labels, decorative monospace labels, no eyebrow or subhead text over/under a title.

## Done
- The five directions (docs/style/pirate/directions.md: nine candidates, five kept): Bright and Bold (baseline, look C),
  Trade Wind, Sakuga, Ink and Tone, Pop Print. Data: tools/style-boards/directions.cjs.
- Test scene: js/levels/style-harbour.js (not in GAME_FILES; the tool adds it to the page) + tools/style-boards/harbour-dress.js
  (sea, pier, ship, rowboat, islands, clouds, hit marks). Style-lab extensions for the boards only:
  tools/style-boards/style-lab-patch.cjs. Shots: tools/style-boards/shots.js. Screens: tools/style-boards/ui.cjs.
- Driver tools/style-boards.cjs (frames, ui, cost, boards, all). Round 1 of boards rendered and reviewed; round-2 fixes
  applied in the data (Trade Wind moved away from look C, Sakuga intro band, Ink and Tone impact and intro panels,
  Pop burst position, Bold title veil).

## Next
1. Wait for/redo the cost run (`... style-boards.cjs cost`), which writes docs/style/cost/<host>.json.
2. Re-render all (`... style-boards.cjs all`), review every board again, fix, repeat.
3. Try the laptop's integrated GPU for cost: `remote-test --pull docs/style/cost -- node tools/style-boards.cjs cost`
   (it was unreachable on 2026-12-03); then `... style-boards.cjs boards` to put its numbers on the boards.
4. Commit tools, level and docs/style outputs on branch worktree-agent-aa6a778989f6fd6c9, push as `style-boards`.

## How to run and measure
- The worktree has no node_modules: `export NODE_PATH="C:/Users/Aleix/Documents/CLAUDE/3d-souls-low/node_modules;C:/Users/Aleix/Documents/CLAUDE/3d-souls-low/server/node_modules"`
- `node tools/browser-lock.cjs run style-boards -- node tools/style-boards.cjs <frames|ui|cost|boards|all> [ids]`
- Outputs: docs/style/pirate/<id>/*.jpg (frames, ui-*.jpg screens), docs/style/board-<n>-<id>.jpg, docs/style/compare.jpg,
  docs/style/cost/<host>.json.
