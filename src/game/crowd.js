// Moved from js/crowd.js by tools/migrate/to-modules.mjs.
import { isInFront } from './helpers.js';
import { CONFIG } from './config.js';
import { late } from './late.js';
import { Crowd } from '../sim/index.ts';
// ============================================================================
// 6b. Crowds
// ============================================================================
// Every enemy may attack: each chooses its own attacks (Enemy.chooseAttack). The crowd keeps a fight both
// readable and surrounding (numbers in CONFIG.ai):
//   - while others are mid-attack (wind-up, strike or recovery), an enemy's cooldown takes 1 + `busyCooldown` x their
//     number times as long, and its chance rolls (not shots; close attacks strike at once anyway) are multiplied by
//     `busyMul` for each;
//   - no enemy starts an attack within `gap` s of another one starting;
//   - enemies that take `turns` (Boss Rush's pairs, CONFIG.endless.pairTurns) start nothing while another of them winds up
//     or strikes: one blow is told at a time, and the other's turn comes in its recovery;
//   - the enemies fighting the player (those that can reach them) get places spread evenly all round the player,
//     in the order they already stand so that nobody has to cross; Enemy.holdVelocity circles toward them.
//   - attack turns (pass 273, Aleix's note 7, docs/story/aleix-play-2026-12-04.md; a Story level, or any level with
//     `turns`; CONFIG.turns over the level's own): a foe needs the turn to start an attack. At most `fighters` foes of
//     a player's group are engaged (the lead, its strongest, first; the rest wait further out, `reserve` m, and step in
//     as one falls). The turn goes to one engaged foe at a time (`at` turns at once per player), the player can see,
//     next to the one who struck last, `gap` s after the last blow ended; one that doesn't start within `hold` s lets
//     it pass. Archers shoot on their own turn: one shot or arrow in flight per player, `archerGap` s apart. Bosses
//     never wait, and while one is on its attack the others do. A foe with `turns: false` breaks the rule (its tell
//     is its long wind-up, js/validate.js). Each player's group is its own, so every player has their own turns.
// Runs once per step, before the enemies update (spread, per player's group in co-op and the lobby).
// The crowd is src/sim/crowd.ts (Crowd), one per simulation; this is its host: the level being played, its rules, the AI
// tuning and what a player sees.
const crowd = new Crowd({
  // forLevel: a tool's arena fight as that level's (tools/fight-turns.cjs)
  level: () => typeof late.Game !== 'undefined' && late.Game.kind === 'level' ? late.Game.level : null,
  // CONFIG.turns with the level's own `turns` over it; Boss Rush keeps its balance (tools/rush-curve.cjs)
  rulesFor: L => L && (L.story || L.turns) ? { ...CONFIG.turns, ...(L.turns || {}), feint: { ...CONFIG.turns.feint, ...((L.turns && L.turns.feint) || {}) } } : null,
  ai: () => CONFIG.ai,
  // the local player through the play camera, anyone else by their facing
  sees(p, e) {
    if (typeof late.Game !== 'undefined' && p === late.Game.player && late.Game.cam && typeof late.camera !== 'undefined' && late.Game.inView) return !!late.Game.inView(e);
    return isInFront(p, e.x, e.z);
  },
});

late.register({ get crowd() { return crowd; } });
export { crowd };
