// Moved from js/levels/aurel-foes.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Aurel's fights (pass 433; docs/story/aurel-progress.md): who stands at each of the island's fight spots. The level
// (js/levels/aurel.js) owns where each spot is, its floor and the checkpoints; this file owns who is there, keyed by spot
// id. Each entry: `why` (what they are doing there), `foes` ({ kind, at: [side, ahead] m from the spot's centre, ahead
// away from the way in, side to its left; `variant` a look }), `might` (the zone's, js/game-level.js).
// `kind` is the plan's foe (js/data/aurel-kinds.js through KIND in js/levels/aurel.js): hireling (the crowd), guard,
// dancer (the mover), merchant (at range), mint (the miniboss). Counts are play's to set: a crowd round a few specials
// that grows toward the palace (VISION: each island bigger than the last as a trend).
const AUREL_FOES = (() => {
  const H = { kind: 'hireling' }, G = { kind: 'guard' }, D = { kind: 'dancer' }, M = { kind: 'merchant' };
  const at = (f, side, ahead, o = {}) => ({ ...f, at: [side, ahead], ...o });
  return {
    // ---- the port: the crowd, then one special at a time ----
    quay: { why: 'Hirelings loading the Governor\'s gold onto his barge', foes: [at(H, -4, 6), at(H, 3, 8), at(H, 0, 11, { variant: 'red' })] },
    customs: { why: 'the customs man throws coin from his booth, Hirelings at the gate', foes: [at(M, 0, 8), at(H, -5, 4), at(H, 4, 6, { variant: 'red' }), at(H, 0, 8)] },
    souk: { why: 'a Gilt Dancer among the spice stalls, two Hirelings with her', foes: [at(D, 0, 8), at(H, -5, 5), at(H, 5, 5, { variant: 'red' })] },
    square: { why: 'a Gilded Guard stands among the gilded citizens of the square', foes: [at(G, 0, 12), at(H, -6, 6), at(H, 6, 6, { variant: 'red' }), at(H, 0, 4)] },
    // ---- the miniboss ----
    mint: { why: 'the Mint-Master stamps coin in his yard, his Hirelings round him', might: { damage: 1.0, health: 1.3 },
      foes: [{ kind: 'mint', at: [0, 10] }, at(H, -7, 6), at(H, 7, 6, { variant: 'red' }), at(H, -4, 12), at(H, 4, 13, { variant: 'red' })] },
    // ---- the city: more at once ----
    bazaar: { why: 'two Coin Merchants in the covered bazaar, Hirelings between them', foes: [at(M, -5, 7), at(M, 5, 8), at(H, -3, 5), at(H, 3, 6, { variant: 'red' }), at(H, 0, 9)] },
    alley: { why: 'two Gilt Dancers in the narrow way to the caravan court', foes: [at(D, -2, 6), at(D, 2, 9)] },
    caravan: { why: 'a Gilded Guard at the caravan court\'s fountain, a Dancer and Hirelings', foes: [at(G, 0, 12), at(D, -6, 8), at(H, 5, 5), at(H, -3, 4, { variant: 'red' }), at(H, 6, 10)] },
    landing: { why: 'two Gilded Guards hold the landing of the dome stair', foes: [at(G, -3, 5), at(G, 3, 7)] },
    terrace: { why: 'the Governor\'s household on the terrace of domes', might: { damage: 1.1, health: 1.2 },
      foes: [at(G, 0, 13), at(D, -7, 8), at(M, 7, 14), at(H, -4, 5), at(H, 4, 5, { variant: 'red' }), at(H, -8, 12), at(H, 8, 9, { variant: 'red' })] },
    gate: { why: 'a Gilded Guard and Hirelings at the palace gate', foes: [at(G, 0, 7), at(H, -4, 4), at(H, 4, 4, { variant: 'red' }), at(H, 0, 10)] },
  };
})();

late.register({ get AUREL_FOES() { return AUREL_FOES; } });
export { AUREL_FOES };
