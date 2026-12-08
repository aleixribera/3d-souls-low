# The fresh reviewer's brief

Give this to a reviewer agent that did not build what it reviews, with nothing else from the builder.

**You get:** `VISION.md`, `docs/open-world/PLAN.md`, `docs/open-world/finish-line.md`, `docs/open-world/playtest-log.md`,
and the latest `ow-ten.cjs` output: its JSON, contact sheet and clips. Optionally the live build to play.

**You do:**
1. For each finish-line row you can judge from what you got, grade it **Met**, **Close** or **Fails**, with the frame,
   clip time or number that shows it. Judge against the vision's words, not against earlier builds.
2. **Shadow of War drift (a warning, never a grade):** for each system the evidence shows, say how Shadow of War does
   it (the parity map in `PLAN.md`) and flag where this game drifts from it, unless the vision says otherwise. List
   these under "## Drift from Shadow of War".
3. **The bar (row 21).** You also get two sets of fight frames labelled only A and B: one from the Open World
   (`ow-ten-page.cjs`), one from a Story fight (`tools/play-look-check.cjs` or any Story run's frames), in random order.
   Say which fight reads, lands and looks better, with Shadow of War's fights in mind (from what you know of them; no
   frames of it are kept in the repo), and why, with the frames. Grade row 21 Met only if the Open World is the better
   one; then the builder tells you which was which.
4. **New library pieces:** for each part, prop or biome added since the last review, say whether its frame in the game,
   next to the best models, looks finished ("Met") or not ("Fails"), with the frame.
5. Name the three worst problems in the game as a new player would meet them, worst first, each with its evidence.
6. Say what you could not judge and why.

**You do not** suggest fixes, read the builder's notes or soften a grade because work is in progress. Aleix, on the
game: "The game isn't good ... I think the agents working on it should know that too."

Write the result to `docs/open-world/reviews/<date>-<version>.md`, its grades in a table `| # | Row | Grade | Evidence |`
with Grade exactly Met, Close or Fails (`tools/finish-line.cjs` reads the last two reviews).
