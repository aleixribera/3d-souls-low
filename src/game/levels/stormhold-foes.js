// Moved from js/levels/stormhold-foes.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Stormhold's fights (pass 441; docs/story/stormhold-progress.md): who stands at each spot. The level
// (js/levels/stormhold.js) owns where each place is, its floor, the lanterns and the storm; this file owns who is there,
// keyed by spot id. Each entry: `why` (what they are doing there), `foes` ({ kind, at: [side, ahead] m from the spot's
// centre, ahead away from the way in }), `might` (the zone's, js/game-level.js).
// `kind`: flenser (the crowd), whaler (a son, the heavy), gull (the mover), wife (the Storm Wife), brother (the
// miniboss), each its own built foe (js/data/stormhold-kinds.js). The fights grow toward the deck: the storm first on a
// pack alone, then a widow's storm on top of it, then her sons, then every kind at once round the bay; the harbour last.
const STORMHOLD_FOES = (() => {
  const F = { kind: 'flenser' }, W = { kind: 'whaler' }, G = { kind: 'gull' }, Wf = { kind: 'wife' };
  const at = (f, s, a) => ({ ...f, at: [s, a] });
  return {
    // ---- the west horn: the storm's rule taught ----
    shingle: { why: 'three flensers on the stones meet the stranger the storm has marked', foes: [at(F, -3, 3), at(F, 3, 4), at(F, 0, 7), at(F, -5, 8)] },
    lighthouse: { why: 'a Storm Wife at the lighthouse calls the sky down while her flensers close', foes: [at(Wf, 0, 9), at(F, -4, 3), at(F, 4, 3), at(F, 0, 5), at(F, 5, 7)] },
    stilts: { why: 'one of her sons blocks the stilt-walk with the flensers behind him', foes: [at(W, 0, 6), at(F, -4, 3), at(F, 4, 4), at(F, -2, 9), at(F, 3, 9)] },
    nets: { why: 'the gulls run the net-menders\' walk, the menders with them', foes: [at(G, -4, 7), at(G, 4, 8), at(F, -3, 2), at(F, 3, 3), at(F, 0, 6)] },
    racks: { why: 'a son and a widow among the drying racks, the square full of flensers', foes: [at(W, -3, 8), at(Wf, 4, 11), at(F, -4, 3), at(F, 3, 3), at(F, 0, 5)] },
    // ---- the bay's head ----
    tryworks: { why: 'two sons tend the boiling pots; a gull and three flensers feed them', foes: [at(W, -4, 7), at(W, 4, 8), at(G, 0, 10), at(F, -3, 2), at(F, 3, 3), at(F, 0, 5)] },
    chapel: { why: 'the widows pray in the chapel yard; the village stands round them', foes: [at(Wf, -5, 10), at(Wf, 5, 10), at(G, 0, 7), at(F, -3, 2), at(F, 3, 3), at(F, 0, 4), at(F, -6, 5)] },
    // ---- the miniboss ----
    boatshed: { why: 'the Rending Brother in his boatshed, his flensers at the slip', might: { damage: 1, health: 1 },
      foes: [{ kind: 'brother', at: [0, 8] }, at(F, -5, 3), at(F, 5, 4), at(F, 0, 13)] },
    // ---- the east arm: every kind at once ----
    fishracks: { why: 'the fish racks: a son, a widow and two gulls among the flensers', foes: [at(W, 0, 8), at(Wf, -5, 10), at(G, -4, 5), at(G, 4, 6), at(F, -2, 2), at(F, 3, 2), at(F, 0, 4)] },
    lofts: { why: 'the net lofts: two sons hold the walk, the village behind them', foes: [at(W, -3, 5), at(W, 3, 6), at(Wf, 0, 8), at(G, -5, 3), at(F, -2, 1), at(F, 2, 1), at(F, 5, 3), at(F, -5, 6)] },
    harbour: { why: 'the whole village at the harbour, between you and her pier',
      foes: [at(W, -5, 8), at(W, 5, 9), at(Wf, 0, 13), at(Wf, -7, 12), at(G, -6, 4), at(G, 6, 5), at(F, -2, 2), at(F, 2, 3), at(F, 0, 6), at(F, -4, 1), at(F, 4, 1), at(F, 3, 7)] },
  };
})();

late.register({ get STORMHOLD_FOES() { return STORMHOLD_FOES; } });
export { STORMHOLD_FOES };
