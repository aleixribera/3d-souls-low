# Goal 1: the open world's foundation slice

> Done and merged (v7.333 on). Kept as a record. Its step 6 ("stop and wait for his yes or no") no longer applies:
> nothing waits on Aleix (`PLAN.md`, What keeps the work going).

Paste the block below as a `/goal`. It is sized for 15 to 25 hours of work. Expect it to run as 2 or 3 sessions: when
a session ends, start the next one with the same goal, and it picks up from `docs/open-world/progress.md`.

---

Build the first playable slice of the Open World mode in aleixribera/3d-souls-low, from scratch in the typed core. Read
`docs/open-world/PLAN.md` first. Its decisions bind, and Aleix's quotes in it bind like `VISION.md`. Then read
`AGENTS.md`.

**What the slice is.** Open World becomes a mode on the title menu. It holds:
- **Islands:** one streamed sea. **Two island recipes** generate **three islands** from seeds. A tiny placeholder start
  sits at sea. Each island draws a few modifiers from a pool; build the pool small but real, about 6 to 10.
- **Sailing:** the player sails between the islands on a simple ship, then walks and fights on them.
- **Modular foes:** one shared humanoid skeleton. The parts are body, outfit, armour and weapon, made with Blender
  scripts and baked to packs. A weapon decides the moveset, and traits decide the behaviour; start with about 4
  traits. Foes are generated from the archetype → region variant → seed layers. Nothing stores a finished copy, and a
  validator checks all data at load.
- **Crowd combat:** in the style of Shadow of War's mechanics, using the salvaged `src/sim/combat` rules and
  `src/sim/crowd.ts` after a review. The same keys as today: `src/systems/input/binds.ts`.
- **One captain who remembers:** he has a name, a strength and a weakness. When he and the player meet again, he
  remembers how their last fight ended: scarred, stronger, taunting. His memory lives in a save.
- **Progression hooks only:** experience and a level number. Data shapes ready for the three trees and for gear made of
  parts. Leave the rest for goal 3.

**Rules.**
- Nothing from `src/game/` (Story, Boss Rush, old JS) leaks in. Salvage only the list in PLAN.md, each piece reviewed
  and rewritten where it falls short.
- The simulation runs in a Worker at a fixed 1/60 s step. It is deterministic given its seed and has no DOM or Three.
  Rendering only reads it. Design for the scale in PLAN.md: a 16 km sea, 50+ islands, about 300 foes simulated
  near the player and thousands as records far away.
- Mechanics and feel only: no names, characters, art, music or story from Shadow of War or One Piece.
- Keep Story, Boss Rush and Practice green in CI, but don't polish them.

**Measure first.** Before the world exists, build `tools/bench/ow-bench.cjs`. It runs headless, seeded, in under 2
minutes, and writes JSON:
- **Generation:** time to generate each island, and the islands and foes per km².
- **Density:** the most seconds of walking at a run between things worth stopping for, along the generated paths. The
  target is 30 to 60 s, but don't over-tune it.
- **Bot fights:** a crowd fight and the captain fight played by the test bot, with wins and fight time.
- **Sim cost:** ms per sim step with 300 active foes.

Add an `--only ow` mode to `tools/perf-bench.cjs` for frame time and load time on the Fedora laptop. Save baselines,
and say in each commit when a number moves and why.

**Done when all of these hold:**
1. Open World starts from the menu. The player can sail to all three islands and fight on each, and the console is
   clean.
2. A new island is a new seed or recipe file with no code change. Changing one part, trait or recipe reaches every foe
   or island that uses it; a test proves this.
3. ow-bench passes: 300 active foes simulated within the step budget, and the density check met on all three islands.
4. 60 fps on Normal on the Fedora laptop (1% lows 57+), sailing and in the biggest fight, with every load under 3 s.
5. `npm run typecheck`, the Node group, and the smoke tests are green.
6. A short build note for Aleix in `docs/open-world/progress.md`: what to try in 10 minutes, and frames of each island.
   Then stop and wait for his yes or no on the feel.

**Working style.** Work on a throwaway branch (`ow/goal-1`). Keep `docs/open-world/progress.md` current, so a fresh
session can continue: what is done, what is next, and the bench numbers. Run only the tests that cover a change. When a
check falls short, find out why before retrying. When it's done, distill the real wins into a small reviewable PR to
main. Don't merge the throwaway branch.
