# CLAUDE.md

Read `AGENTS.md` (the engineering guide), `VISION.md` and `PLAN.md` first. The Open World plan is in `docs/open-world/PLAN.md`.

## Shadow of War first

The goal is a game as close to Middle-earth: Shadow of War as possible, in a One Piece style and world (Aleix,
2026-12-08: "the goal is to make this game as close to Shadow of War with a One Piece style and world"). Before
designing any system, check how Shadow of War does it and follow that, unless `VISION.md` says otherwise; mechanics
only, never its names, characters, art or story. Content is never standalone: bosses, captains, islands and loot are
drawn procedurally from one shared library of parts, moves, abilities, traits and sizes (Aleix: "bosses just grab some
to be a cool new boss, without needing to write a new one"). The map from its systems to ours is
`docs/open-world/PLAN.md`, "Shadow of War parity".

## Quality before breadth

Feel, look, camera and beating the old combat come before anything wide: until they pass, no new rings, bosses,
captain ranks or systems. `node tools/finish-line.cjs` prints the freeze and the next pass to take; one pass at a time,
and a release with feel, look or camera work shows before and after screenshots in its PR (`docs/open-world/PLAN.md`,
"Quality before breadth").

## Agents do everything themselves

Aleix does nothing by hand (Aleix, 2026-12-07: "I don't do anything manually, all claude agents should do everything by
themselves following what I asked"). An agent carries its work all the way through on its own: it commits, pushes,
opens the PR, gets CI green, merges the PR into main itself, and releases when the work calls for one.
It never hands Aleix a step to do: no "merge this", "run this", "paste this" or "check that".

- **When to ask Aleix:** only for a choice that changes his goals. Feel and look are judged by the bench and a fresh
  reviewer (`docs/open-world/PLAN.md`); Aleix plays when he wants, and his notes steer the next pass. A playable build is
  never a stopping point. Otherwise, choose the best option, act on it, and say what was chosen.
- **What to wait for:** a merge waits only for green CI. Work that depends on another agent's PR waits for that PR to
  merge or builds on its branch. It never waits on Aleix.
- **Never stop between passes:** each pass ends by picking and starting the next, until every row of
  `docs/open-world/finish-line.md` is Met; then the bar rises and work goes on (`docs/open-world/PLAN.md`).
