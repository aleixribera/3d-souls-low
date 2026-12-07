// Moved from js/levels/guststrait-foes.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Gust Strait's fights (pass 432; docs/story/guststrait-progress.md): who stands at each of the island's fight spots.
// The level (js/levels/guststrait.js) owns where each spot is and its floor; this file owns who is there, keyed by spot
// id. Each entry: `why` (what they are doing there), `foes` ({ kind, at: [side, ahead] m from the spot's centre, ahead
// away from the way in, side to its left; `variant` a look }), `might` (the zone's, js/game-level.js).
// `kind` is the island's foe (js/data/guststrait-kinds.js GUSTSTRAIT_KINDS): clerk (the crowd), stilt (the Stiltman),
// kite (the Kite Runner, the mover), vane (the Weathervane, the miniboss).
// Call: crowds of clerks round one or two specials, more at once the further you go, the Weathervane alone at the
// middle. Override: a fresh-play where a fight drags on or the crowd hides the specials.
const GUSTSTRAIT_FOES = (() => {
  const C = { kind: 'clerk' }, St = { kind: 'stilt' }, K = { kind: 'kite' };
  const at = (f, dx, dz, variant) => ({ ...f, at: [dx, dz], ...(variant ? { variant } : {}) });
  return {
    // ---- the west half: the wind taught on clerks, one special at a time ----
    quay: { why: 'toll clerks stamping papers at the quay\'s toll booth', might: { damage: 0.8, health: 1 }, foes: [at(C, -3, 6), at(C, 3, 7, 'ink'), at(C, 0, 10)] },
    tollgate: { why: 'a Stiltman over the toll gate, clerks at the booth', foes: [at(St, 0, 9), at(C, -5, 5), at(C, 5, 5, 'ink'), at(C, -2, 12)] },
    'mill-1': { why: 'a Kite Runner riding the mill\'s wind, clerks at the sacks', foes: [at(K, 0, 8), at(C, -6, 4), at(C, 6, 5, 'ink'), at(C, 0, 3)] },
    'lock-1': { why: 'clerks and a Stiltman along the lock wall, the chamber either side', foes: [at(St, 0, 12), at(C, -3, 5), at(C, 3, 6, 'ink'), at(C, -2, 9), at(C, 3, 15, 'ink')] },
    weigh: { why: 'two Stiltmen at the scales, their clerks weighing', foes: [at(St, -5, 7), at(St, 5, 8), at(C, 0, 4), at(C, -4, 3, 'ink'), at(C, 2, 10)] },
    // ---- the miniboss ----
    vane: { why: 'the Weathervane, the customs captain, calls the wind on the square', might: { damage: 1, health: 1.4 }, foes: [{ kind: 'vane', at: [0, 8] }] },
    // ---- the east half: more at once, the specials together ----
    'mill-2': { why: 'two Kite Runners along the mill row, clerks between', foes: [at(K, -6, 10), at(K, 6, 12), at(C, 0, 5), at(C, -3, 7, 'ink'), at(C, 3, 15)] },
    'lock-2': { why: 'a Stiltman and a Kite Runner on the second lock wall', foes: [at(St, 0, 13), at(K, 2, 6), at(C, -3, 5), at(C, 3, 9, 'ink'), at(C, -2, 16)] },
    tollhouse: { why: 'the toll house\'s crowd: clerks everywhere, a Stiltman and a Runner', might: { damage: 1, health: 1.3 },
      foes: [at(St, 0, 12), at(K, -7, 8), at(C, -4, 4), at(C, 4, 4, 'ink'), at(C, 0, 7), at(C, -6, 13, 'ink'), at(C, 6, 14)] },
    gatewalk: { why: 'two Stiltmen hold the last boards before the great lock', might: { damage: 1.1, health: 1.4 },
      foes: [at(St, -4, 10), at(St, 4, 11), at(C, 0, 5), at(C, -3, 6, 'ink'), at(K, 3, 3)] },
  };
})();

late.register({ get GUSTSTRAIT_FOES() { return GUSTSTRAIT_FOES; } });
export { GUSTSTRAIT_FOES };
