// Moved from js/levels/emberisle-foes.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Ember Isle's fights (pass 437; docs/story/emberisle-progress.md): who stands at each of the island's fight spots, keyed
// by spot id. The level (js/levels/emberisle.js) owns where each spot is and its floor; this file owns who is there.
// Each entry: `why` (what they are doing there), `foes` ({ kind, at: [side, ahead] m from the spot's centre, ahead away
// from the way in, side to its left }), `might` (the zone's, js/game-level.js). Kinds: walker (the Fire-walker crowd),
// sprite (the Ember Sprite, the mover), bearer (the Coal Bearer, the special), keeper (the Firekeeper, the miniboss), each
// in js/data/emberisle-kinds.js. Crowds of walkers round a few specials, growing toward the tree (freeflow; VISION: a
// trend, no fixed counts).
const EMBERISLE_FOES = (() => {
  const W = { kind: 'walker' }, S = { kind: 'sprite' }, B = { kind: 'bearer' };
  const at = (f, side, ahead) => ({ ...f, at: [side, ahead] });
  const ring = (f, n, r, ahead = 0, from = 0) => Array.from({ length: n }, (_, i) => { const a = from + i * 2 * Math.PI / n; return at(f, Math.round(Math.sin(a) * r * 10) / 10, Math.round((ahead + Math.cos(a) * r) * 10) / 10); });
  return {
    beach: { why: 'fire-walkers drag their boats up the black sand', foes: [...ring(W, 4, 4, 5)] },
    springs: { why: 'walkers bathing in the hot pools, sprites over the steam', foes: [...ring(W, 4, 5, 3, 0.4), at(S, -6, 8), at(S, 6, 9)] },
    coalwalk: { why: 'the village lane: walkers stride it to meet you, a Bearer behind', foes: [...ring(W, 5, 4, 6), at(B, 0, 13)] },
    village: { why: 'the fire pit: the village turns out, two Bearers among them', foes: [...ring(W, 6, 6, 3), at(B, -5, 9), at(B, 6, 8), at(S, 0, 12)] },
    'ferns-1': { why: 'sprites dart through the giant ferns, walkers cutting fronds', foes: [...ring(S, 3, 5, 4), ...ring(W, 4, 4, 7, 0.8)] },
    'ferns-2': { why: 'the upper terrace: a Bearer tends the fern fires', foes: [...ring(W, 5, 5, 4), at(B, 0, 9), ...ring(S, 2, 6, 6, 1.5)] },
    pool: { why: 'the Firekeeper at her great spring, her acolytes round it', might: { damage: 0.8, health: 1 }, foes: [{ kind: 'keeper', at: [0, 9] }, ...ring(W, 3, 8, 9, 0.5)] },
    lava: { why: 'the causeway over the cooling lava: sprites off the flow, walkers on it', foes: [...ring(S, 4, 5, 4), ...ring(W, 5, 5, 8, 0.6), at(B, 0, 14)] },
    ash: { why: 'the last climb: the whole village between you and the tree', foes: [...ring(W, 7, 6, 4), at(B, -6, 9), at(B, 6, 9), ...ring(S, 3, 7, 6, 1.0)] },
  };
})();

late.register({ get EMBERISLE_FOES() { return EMBERISLE_FOES; } });
export { EMBERISLE_FOES };
