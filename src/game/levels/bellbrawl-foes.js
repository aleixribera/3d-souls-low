// Moved from js/levels/bellbrawl-foes.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Bellbrawl's fights (pass 444; docs/story/bellbrawl-progress.md): who stands in each ring. The level
// (js/levels/bellbrawl.js) owns where each ring is, its floor, the lanterns and the ropes; this file owns who is there,
// keyed by spot id. Each entry: `why` (what they are doing there), `foes` ({ kind, at: [side, ahead] m from the spot's
// centre, ahead away from the way in }), `might` (the zone's, js/game-level.js).
// `kind`: challenger (the crowd), kicker (the mover), heavy (the special), cannonball (the miniboss), each its own built
// foe (js/data/bellbrawl-kinds.js). The bouts grow toward the champion: the ropes taught on a few challengers, then the
// kicker, then the heavyweight, then every kind at once across the raft, the challengers' junk the biggest crowd.
const BELLBRAWL_FOES = (() => {
  const C = { kind: 'challenger' }, K = { kind: 'kicker' }, H = { kind: 'heavy' };
  const at = (f, s, a) => ({ ...f, at: [s, a] });
  return {
    // ---- the jetty and the quay: the ropes taught ----
    weighin: { why: 'three challengers at the weigh-in, waiting for anyone off a boat', foes: [at(C, -3, 3), at(C, 3, 4), at(C, 0, 7)] },
    street: { why: 'a street bout under the lantern strings, roped between the stalls', foes: [at(C, -3, 4), at(C, 3, 5), at(C, 0, 9), at(C, -2, 11), at(C, 2, 13)] },
    // ---- onto the raft ----
    tea: { why: 'two kickers dance the tea barge\'s ring, the challengers round them', foes: [at(K, -4, 6), at(K, 4, 7), at(C, -2, 2), at(C, 3, 3), at(C, 0, 10)] },
    kitchen: { why: 'the cooks\' bout on the cook boat between the stoves', foes: [at(K, 0, 8), at(C, -4, 3), at(C, 4, 3), at(C, -2, 6), at(C, 3, 7)] },
    dice: { why: 'a heavyweight holds the gambling junk\'s ring, the punters fighting for him', foes: [at(H, 0, 6), at(C, -4, 3), at(C, 4, 4), at(C, -3, 7), at(C, 4, 8)] },
    twins: { why: 'two junks lashed into one long ring: a heavyweight and a kicker', foes: [at(H, -3, 9), at(K, 4, 7), at(C, -4, 2), at(C, 3, 3), at(C, 0, 5), at(C, -5, 10), at(C, 5, 10), at(C, 2, 8)] },
    // ---- the miniboss ----
    barrel: { why: 'the Cannonball on his round raft, his seconds at the ropes', might: { damage: 1, health: 1 },
      foes: [{ kind: 'cannonball', at: [0, 7] }, at(C, -5, 3), at(C, 5, 3), at(C, -4, 10), at(C, 4, 10)] },
    // ---- the far raft: every kind at once ----
    drum: { why: 'the drum boat\'s bow, a triangle ring: two kickers and a heavyweight', foes: [at(K, -3, 5), at(K, 3, 5), at(H, 0, 11), at(C, -2, 2), at(C, 2, 2), at(C, 0, 8), at(C, 0, 14), at(C, -2, 5)] },
    market: { why: 'the market raft\'s L: two heavyweights between the stalls', foes: [at(H, -3, 8), at(H, 5, 12), at(K, 2, 5), at(C, -3, 2), at(C, 3, 2), at(C, 0, 5), at(C, -5, 5), at(C, 6, 8)] },
    bridge: { why: 'a bout on the lantern bridge: three kickers and a crowd', foes: [at(K, -5, 9), at(K, 5, 10), at(K, 0, 14), at(C, -3, 2), at(C, 3, 2), at(C, 0, 5), at(C, -4, 6), at(C, 4, 6), at(C, 0, 15), at(C, 5, 4)] },
    line: { why: 'the challengers\' junk: everyone waiting their turn at the champion',
      foes: [at(H, -4, 10), at(H, 4, 11), at(K, -6, 6), at(K, 6, 6), at(C, -2, 2), at(C, 2, 2), at(C, 0, 5), at(C, -4, 3), at(C, 4, 3), at(C, -2, 8), at(C, 2, 8), at(C, 0, 14)] },
  };
})();

late.register({ get BELLBRAWL_FOES() { return BELLBRAWL_FOES; } });
export { BELLBRAWL_FOES };
