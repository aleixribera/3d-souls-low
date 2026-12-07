# CONTINUE: the iterate loop on 3d-souls-low; parked passes resumed, Batman parity first
Updated 2026-12-06 11:58 by Claude (the Loop chat). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
The game's development loop (the `iterate` skill; this project's loop file is `.claude/iterate.md`) runs passes that
build PLAN.md "Now" in order. First: **Batman parity** (`docs/combat-freeflow.md`, "Batman parity" and Camera) and
Aleix's play notes of v7.309.0 (`docs/story/aleix-play-2026-12-05-night.md`), bugs first. Beside it: every S5 island
fully built (places, foes, boss model, music, scenes, door). Done means each item's own check passes, as PLAN says.

## Rules (never break)
- **Paused by Aleix, 2026-12-06 11:40** (064e2fef): "reset to Neon Main/Loop + Haiku workers". Nothing runs until Aleix's
  own message to the loop removes the pause line from STATE.md. The running passes (450, 451, 453, 454, 455, 456,
  457, 461) were told to park on `wip/pass-<n>` with a CONTINUE-pass-<n>.md; resume each from its branch.
- VISION.md (Aleix's words) wins; PLAN and the loop file win over the skill.
- Aleix paused work on 2026-12-06 ~01:15: "Pause work for today, resume when I wake up and boot the pc (around 10AM)".
  Resume from about 10:00 when the PC is on (a scheduled task, `resume-3d-souls-loop`, wakes the Loop at 10:15).
- **Usage stop** (`.claude/iterate.md`): before starting any pass, read plan usage; at 95% or more start none of the
  loop's own, park running ones, tell Main in one line, and run only passes Aleix asks for. It was 84% at 00:45.
- Passes work in their own worktrees (`node tools/pass-worktree.cjs add <n> [origin/wip/pass-<n>]`), never edit the
  main checkout, never release or tag. Only the Loop releases (`node tools/release.cjs`, on green CI).
- Briefs carry no numbers (relations and feel); passes pick numbers by testing with `Call:` lines.
- Headless only on Aleix's PC; browsers through `node tools/browser-lock.cjs` (two slots), Blender through the same
  tool with `BROWSER_LOCK=<repo>/.scratch/blender.lock BROWSER_SLOTS=2`; extra browser work on the laptop (`remote-test`).
- Message Main (`Main` in the 3d-souls-low sidebar section) only at milestones or for a decision.
- Leave the untracked `.scratch_edit151.py` and `docs/story/islands-sheet.jpg` alone. No downloads without Aleix's OK
  (exception: the video below, which Aleix sent to be watched).

## Done
- Resumed 2026-12-06 10:15 (Aleix: "Resume"); v7.310.0 cut. Running again: 456, 450, 453, 454, 455, 457, and 461 (the video
  applied to the figure kit, carrying 452's branch). Still parked: 447, 443, 451, 459, 460 (islands, music, speed),
  started as usage allows.
- v7.309.0 live (freeflow combat; nine islands after Corvel). On main since: held keys survive scenes, the stun
  reworked and boss fights heal by fighting (458), the three-counter finisher cut, the boss kept whole in view (450),
  Ember Isle, Bellbrawl, Brassdeep playable, Oswin's model, Stormhold.
- v7.310.0 was being cut when the pause came; check `git tag` and `node tools/live-check.cjs`. If it isn't tagged,
  release it on the newest green main commit: Aleix asked to play the latest fixes.

## Next
1. Read each parked pass's `wip/pass-<n>` branch and its CONTINUE.md, and restart each as a pass from its branch
   (same number, `pass-worktree.cjs add <n> origin/wip/pass-<n>`), in this order:
   - 456: the game-wide foe spin bug (note 0; tell Main in one line when its cause is fixed), Hook Rock's riot damage,
     the hidden sword, Mosshorn's miniboss and the Hunger's leaves.
   - 450: camera: boss in view (pushed), calm in combat, wall-pinned leftovers; then the judge replay of the tutorial
     and Corvel (CLEAR decides S4's "Corvel is ready" popup).
   - 453: combat parity: counter as long as the blue sign and instant, shorter zip, any foe in reach is a target,
     teach E, mechanics revision, the overlap of a reeling foe with the player; retire docs/combat-rework.md.
   - 454: Arkham movement (the held-key fix already pushed).
   - 455: cut cutscenes that don't earn their place.
   - 457: foe detection, groups, spawns; lanterns on every island.
   - 452: the figure kit's bodies (Oswin's judge fails on the body); the nine remaining boss models wait on it.
   - 447 Starspire, 443 music for the new islands, 451 speed (Corvel's first sight, menu audio), 459 and 460 places.
2. New pass: watch https://www.youtube.com/watch?v=Egd30KnU6O4 ("Stop Asking AI for Whole Characters", sent by
   Aleix, use the `watch` skill) and apply what helps the Blender character pipeline (`tools/blender/figure_kit.py`,
   `docs/bosses/figure-method.md`); coordinate with pass 452's kit work.
3. Small follow-ups found while parking: `combat-arena-3d.html` lists the baked models twice (pass 433), so they
   load twice; Ember Isle's `lancerOfAsh` is over the foe triangle budget; Corvel's crowds put its walk over the
   speed budget again (pass 451); the input-schemes smoke failed once more on CI; check it after pass 449's fix.
4. Music (pass 443, `tools/music/CONTINUE.md` on `wip/pass-443`): most island and boss tracks still to make. ACE-Step
   runs about twice as slow while Aleix's apps hold GPU memory, so schedule it when the PC is free of his use.
5. Release when fixes Aleix asked for land on green CI (some batching is fine).

## How to run and measure
AGENTS.md "Run and test" and "Release"; `.claude/iterate.md`. CI: `gh run list --branch main --workflow ci.yaml`.
Locks: `node tools/browser-lock.cjs status`. Live version: `node tools/live-check.cjs`.
