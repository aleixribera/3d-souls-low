# The migration baseline

What Story mode's player side does **today**, on the record, before any of it moves into the typed core. The
non-negotiable: the port keeps the same timings, feel and behaviour — and the record is what "same" is checked
against. `tools/sim-replay-hash.cjs` already guards the foes and the bot's body; this records the player.

## Running it

- `node tools/player-baseline.cjs` — runs the five scenarios headless and writes
  `docs/migration/player-baseline.json` (the first run; re-running re-records deliberately).
- `node tools/player-baseline.cjs --verify` — re-runs and compares sample by sample; exits non-zero on any
  drift, printing the scenario and sample it found it in. About a second and a half, no browser.

The engine is `server/headless.cjs`'s (the same factory the lobbies run), one fresh simulation per scenario on a
fixed seed. The player is a lobby bot whose brain and hands are replaced by the script: the same `Controls` a
bot's hands are (presses on their own clock, `CONFIG.input.buffer` to age them), driven by timed patterns
instead of a personality. Every tick the running simulation is read — nothing here re-derives a rule.

## The five patterns

| Scenario | Foes | What it drives |
| --- | --- | --- |
| `movement` | hollow | walking in on a full push, the run (dash held), dash taps, a jump, walking back off, standing; it ends in a death. |
| `light-combo` | hollow ×2 | the light string (`light` → `light2` → …), a dash attack, a jump attack. |
| `counter-parry` | harpooner + three crew | reaction play: a parry timed off each wind-up (parryable exactly as `src/sim/combat/signs.ts` reads it), a dash on red blows, the counter strike the moment a riposte opens. |
| `finisher-chain` | harpooner + three crew | landing blows to fill Might, the light–light–heavy chain into the finishers, the stun press on a staggered foe, the Finishing Blow (`execute`) on a full meter. |
| `taking-hits` | hollow ×3 | standing in for blows, a death, the respawn, walking back in. |

## What the trace holds

One sample every 0.1 s per scenario: the player's state and `stateTime`, health, combo, whether Might is full,
position, the attack under way with its phase, the riposte flag, the window's largest single step (metres —
knockback and locomotion), every foe's state/`stateTime`/health/current attack/`hitIndex`, and the events that
fell inside the window:

- `in` a press (named action, after `actionName`), `st` a player state change with its lag from the last press
  within the buffer (`null` when no press is near) — the input-to-motion timings,
- `ph` an attack's phase change (`startup`/`active`/`follow`/`recovery`), `hb` a hitbox opening (the `stateTime`
  it opened at), `rip` a counter opening,
- `dealt` / `took` health moved by the player, `es` a foe's state change, `spawn` a body arriving (a respawn).

Across the five runs the player reaches 13 of its states: idle, walk, jump, fall, roll, attack, jumpAttack, land,
block, hurt, dead, held and execute.

## What it does not cover

- **The view and its clocks**: camera, poses, HUD, music, sfx, hitstop *framing* — the sim alone, at a fixed step.
- **States no pattern reaches**: parry, rest, useItem, stagger (as the player's own state), climb/vault — the
  arena has no ledges, no bonfire and no items, and the script never eats a big enough hit.
- **Kit play**: the ability number keys and their powers, the Might Blast, locks and camera-relative pushes —
  the bots' held guard is what a body gets; a human's input devices are not in the loop at all.
- **One kind of fight**: the arena against these foes on one seed. Boss phase changes, grips beyond what this
  crew produces, Story's levels and its set pieces, and the network frame path are the sim-replay hash's and
  the browser tests' business.
- **Enemy AI beyond what the script provokes**: the foes run their real rules, but only what these five
  patterns draw out of them is on the record.

Judgement calls worth knowing: the press→motion lag pairs a press with the next state change inside
`CONFIG.input.buffer` in simulation time, while the hands' own clock stops through hit-pauses; the scripted
parries read a wind-up's hit data directly instead of importing the sign rules (a script heuristic, not a
second implementation); the scripted brain is held in place across a respawn (`spawnBot` would otherwise swap
in a fresh bot and quietly change the pattern mid-scenario).