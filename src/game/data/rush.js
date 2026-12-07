// Moved from js/data/rush.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Endless Boss Rush (pass 65, PLAN.md track B item 5): bosses' Boss Rush health shares, and the modifiers later fights
// carry. The draw and its rules (Crowned every few, two at once, how many modifiers) are CONFIG.endless; the server
// draws each fight (js/lobby-sim.js `calling`): every fight from every boss (Aleix, 2026-11-21: "just random bosses
// always, not easier artificially"; the warm-up's own five easier bosses at part health opened every run alike).
// ============================================================================
// `health`: a boss's share of its own health in every Boss Rush fight, for the few the skilled test bot alone falls to
// far more than the rest at the same pace (tools/rush-curve.cjs bosses and runs, pass 73). Story and Practice keep it whole.
// `modifiers`: each has an `id`, the `name` shown under the boss's bar, the fight `from` which it may be
// drawn, and what it changes on the fight's bosses. None adds damage or health: only their speed.
//   pace:  their whole pace (CONFIG.pace): recoveries, rests, follow-ups, wind-ups past the base, times this.
//   rest:  the rests between their attacks run this many times faster.
//   chain: their follow-ups come as if their pace were this many times higher (longer strings).
// `arenas` (PLAN R5, pass 500): a boss's own island boss arena, the level it is fought on in Boss Rush (alone and online)
// and in Practice. A boss not listed fights on the sea wharf (ARENA, js/levels/arena.js). Each named level must be an arena
// layout on ARENA's bounds (js/validate.js), so the rush curve and the combat bounds are the same everywhere.
const RUSH = {
  health: { bellWarden: 0.85, oswin: 0.85, ostrey: 0.85, varn: 0.9 },
  arenas: { pillagerCaptain: 'corvel-boss-arena', bellWarden: 'hushfall-boss-arena', ostrey: 'guststrait-boss-arena',
    kindlingTree: 'emberisle-boss-arena', oswin: 'confettikey-boss-arena', hollis: 'aurel-boss-arena', giant: 'hookrock-boss-arena',
    antlered: 'mosshorn-boss-arena', hale: 'brassdeep-boss-arena', varn: 'wreckthrone-boss-arena',
    ringer: 'bellbrawl-boss-arena', kingsBlade: 'frostgate-boss-arena', vesper: 'starspire-boss-arena', agathe: 'stormhold-boss-arena' },
  modifiers: [
    { id: 'quickened', name: 'Faster', from: 4, pace: 1.12 },
    { id: 'restless', name: 'Fewer pauses', from: 4, rest: 1.5 },
    { id: 'unbroken', name: 'Longer combos', from: 6, chain: 1.8 },
  ],
};
const RUSH_MODIFIER_BY_ID = Object.fromEntries(RUSH.modifiers.map(m => [m.id, m]));
// A duel's arena (PLAN R5, pass 500): a test enemy's room (`arena`), else a boss's own boss arena (RUSH.arenas), else the
// sea wharf. Practice (js/game-menus.js `startFight`) and the lobby's simulation (js/lobby-sim.js `start`) both use it, so an
// online browser builds the same level the server simulates. Returns a level copy with the enemy's starts on it.
function duelArena(d) {
  const named = d.arena || (Object.hasOwn(RUSH.arenas, d.id) ? RUSH.arenas[d.id] : null);
  const L = named && late.ALL_LEVELS.find(l => l.id === named);
  return L ? { ...L, fullTracking: late.ARENA.fullTracking, playerStart: d.playerStart || L.playerStart, enemyStart: d.enemyStart || L.enemyStart } : late.ARENA;
}

late.register({ get RUSH() { return RUSH; }, get RUSH_MODIFIER_BY_ID() { return RUSH_MODIFIER_BY_ID; }, get duelArena() { return duelArena; }, set duelArena(v) { duelArena = v; } });
export { RUSH, RUSH_MODIFIER_BY_ID, duelArena };
