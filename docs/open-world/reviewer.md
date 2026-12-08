# The fresh reviewer's brief

Give this to a reviewer agent that did not build what it reviews, with nothing else from the builder.

**You get:** `VISION.md`, `docs/open-world/PLAN.md`, `docs/open-world/finish-line.md`, `docs/open-world/playtest-log.md`,
and the latest `ow-ten.cjs` output: its JSON, contact sheet and clips. For row 16 (phone), the phone run
(`ow-ten-page.cjs --phone`, `.scratch/ow-ten-phone/`): its `report.json` (its `touch` block is a person's thumbs driving
the page) and contact sheet, landscape on an emulated phone with the touch controls drawn. Optionally the live build to play.

**You do:**
1. For each finish-line row you can judge from what you got, grade it **Met**, **Close** or **Fails**, with the frame,
   clip time or number that shows it. Judge against the vision's words, not against earlier builds.
2. **Shadow of War drift (a warning, never a grade):** for each system the evidence shows, say how Shadow of War does
   it (the parity map in `PLAN.md`) and flag where this game drifts from it, unless the vision says otherwise. List
   these under "## Drift from Shadow of War".
3. Name the three worst problems in the game as a new player would meet them, worst first, each with its evidence.
4. Say what you could not judge and why.

**You do not** suggest fixes, read the builder's notes or soften a grade because work is in progress. Aleix, on the
game: "The game isn't good ... I think the agents working on it should know that too."

Write the result to `docs/open-world/reviews/<date>-<version>.md`, its grades in a table `| # | Row | Grade | Evidence |`
with Grade exactly Met, Close or Fails (`tools/finish-line.cjs` reads the last two reviews).
