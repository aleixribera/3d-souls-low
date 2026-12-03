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
- Read VISION.md, PLAN.md, js/style-lab.js, js/data/styles.js, tools/story-looks.cjs, tools/style-cost.cjs.

## Next
1. Brainstorm 8 directions, pick 5 (write them into tools/style-boards.cjs DIRECTIONS).
2. Test scene: js/levels/style-harbour.js (rooms layout: dock, quay, houses) injected only by the tool; sea + ship
   block-out built in-page by the tool.
3. tools/style-boards.cjs: per direction shoot wide/close/hit frames, HTML presentation, palette, cost; compose boards.
4. Comparison sheet; art-director review; fix; push branch `style-boards`.

## How to run and measure
- `node tools/browser-lock.cjs run style-boards -- node tools/style-boards.cjs [direction ids|all] [--cost]`
- Outputs: docs/style/<id>/*.jpg (single frames), docs/style/<id>.jpg (boards), docs/style/compare.jpg.
