# CLAUDE.md

Read `AGENTS.md` (the engineering guide), `VISION.md` and `PLAN.md` first. The Open World plan is in `docs/open-world/PLAN.md`.

## Agents do everything themselves

Aleix does nothing by hand (Aleix, 2026-12-07: "I don't do anything manually, all claude agents should do everything by
themselves following what I asked"). An agent carries its work all the way through on its own: it commits, pushes,
opens the PR, gets CI green, merges the PR into main itself, and releases when the work calls for one.
It never hands Aleix a step to do: no "merge this", "run this", "paste this" or "check that".

- **When to ask Aleix:** only for what is his to give: a yes or no on feel and look after playing a build, or a choice
  that changes his goals.
  Otherwise, choose the best option, act on it, and say what was chosen.
- **What to wait for:** a merge waits only for green CI. Work that depends on another agent's PR waits for that PR to
  merge or builds on its branch. It never waits on Aleix.
