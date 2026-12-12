# Plan

The order of work under `VISION.md`. **Open World was deleted by Aleix on 2026-12-12** (its own plan and the paused
backlog below are a record; nothing may reintroduce it or use its systems as a reference).

## Now — the engine migration (Aleix, 2026-12-12)

Move the game from the legacy one-file JavaScript setup to the Vite + TypeScript core, in playable steps.

- **Baseline first (non-negotiable):** Story's current combat and movement is the baseline — same timings, feel,
  behaviour. Record it before changing anything, and check the port against the record. Gap found by scout
  2026-12-09: `tools/sim-replay-hash.cjs` never records the player. Filling that: `tools/player-baseline.cjs` +
  `docs/migration/player-baseline.json` (queued job 1).
- **Step 1 — the rest of the player state machine and combat into `src/sim`** (old code keeps input and rendering
  glue; Story, Boss Rush and Practice all keep working). Every slice must leave `node tools/sim-replay-hash.cjs`
  unchanged; last migrated slice: a6711976. Scout-ranked slices (2026-12-09):
  1. state names/groups → `src/sim/player/states.ts` — **queued**
  2. parry/counter timing → `src/sim/combat/counter.ts` — **queued**
  3. input buffer rules → `src/sim/player/buffer.ts` — **queued**
  4. resolve order → `src/sim/combat/resolve.ts` — **queued**
  5. finisher sequence timing → `src/sim/combat/finisher.ts`
  6. player physics → `src/sim/player/physics.ts`
  7. `takeHit` damage/knockback sequence → sim
  8. the machine itself → `src/sim/player/machine.ts`
  9. ability mods as typed tuning
- **Step 2** — `src/sim` in a Web Worker, fixed timestep; the renderer interpolates, never waits on the sim.
- **Step 3** — `src/world` streams levels, models and assets as the player moves (test level ≥ 4x current size, no
  hitches across chunk borders).
- **Step 4** — delete the legacy code paths once nothing uses them.

**Done when:** all three modes run on the new core, the sim runs in the worker, streaming works on the test level,
Story combat matches the recorded baseline, tests and the build pass, and the live build is published.

Status notes after each step go to `docs/migration/`.

## Record — the old modes' backlog (paused before 2026-12-12)

Done: P, P1, S1-S3, S4a, S4c, S7, R1-R5, S6 (v7.328), Auto-lanterns, Music 1/level+boss + crossfades (v7.321),
Linear Story + no scorecard (v7.321), Enemy draw 200 m + Miniboss bar + Slow-drip regen + Boss blue/red signs +
Lantern kneel (v7.320), Corvel CLEAR + SoW HUD (v7.323), Windup/squash/hitstop/slowmo audio + Camera slider
(v7.330-331). Kept as a record only; worked on if a test bed breaks.

### Balance targets (Aleix, 2026-11-21)

- **Rush median fight reached:** a new player 4-6; skilled with no good kit 12-15; skilled with two or more
  legendaries 25-30, under 5% past 40. Difficulty depends only on how far the run has got, never on team size.
- **Fights:** a boss 45-90 s, a pair under 2 min. A full-health player falls to 3-4 clean boss hits early, 2 late.
- **Attacking pays:** a counter about 2-3x a light hit; counters and Finishing Blows about a third of a skilled
  player's damage. Rarities: a common +10-15% felt over a fight, a rare noticed every fight, a legendary takes over
  when it fires. Card odds 3% legendary; crates 70/25/5; starter set 6/4/2.
- **Windows stay** (dash 0.3 s, deflect about 0.35 s).

### Quality bar

- **Boss:** our boss frames hold up beside a reference game's on readability and spectacle.
- **Feel:** Aleix's, as he plays (anime action, sharp poses, weight on hits, counters landing clean).
- **Speed:** P1's check met on the Fedora laptop: locked 60 fps, 1% lows 57+, the whole game.
