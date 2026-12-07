// Moved from js/levels/confettikey-foes.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Confetti Key's fights (pass 440; docs/story/confettikey-progress.md): who marches in each of the island's processions.
// The level (js/levels/confettikey.js) owns each spot, its floor, its route (`parade.path`) and the checkpoints; this file
// owns who is in the column, keyed by spot id. Each entry: `why` (what they are doing there), `foes` ({ kind, at: [along,
// side] m: how far along its route the foe stands when the column starts, and to the route's left }), `might` (the
// zone's, js/game-level.js), `pace` (m/s the column marches, over the island's).
// Kinds (js/data/confettikey-kinds.js): reveller (the crowd), tumbler (the mover), stilt (a special), giant (the Paper
// Giant, the miniboss). The columns grow toward the stage: a small one first, to learn that it leaves; a tumbler; the
// first stilt-walker; a long column; the giant's; two stilts with a crowd; the biggest column last.
const CONFETTIKEY_FOES = (() => {
  const R = { kind: 'reveller' }, T = { kind: 'tumbler' }, S = { kind: 'stilt' }, G = { kind: 'giant' };
  const at = (f, along, side = 0) => ({ ...f, at: [along, side] });
  // A column of n revellers two abreast from `along` m on, `gap` m between ranks.
  const pairs = (n, along, gap = 3, width = 3) => Array.from({ length: n }, (_, i) => at(R, along + Math.floor(i / 2) * gap, (i % 2 ? 1 : -1) * width / 2));
  return {
    // ---- the quay ----
    quay: { why: 'a few revellers dancing off the quay toward the parade, slow, to learn that they leave', might: { damage: 0.9, health: 1.0 }, pace: 0.9,
      foes: pairs(4, 6) },
    // ---- the streets ----
    ribbon: { why: 'a column up Ribbon Street, a tumbler cartwheeling round it', foes: [...pairs(4, 4), at(T, 10, 4)] },
    market: { why: 'the first stilt-walker strides through the Mask Market, revellers dancing round him', might: { damage: 1.0, health: 1.3 },
      foes: [...pairs(4, 4), at(S, 12), ...pairs(2, 18)] },
    row: { why: 'a long column under the lantern strings, two tumblers working its flanks', foes: [...pairs(6, 4), at(T, 8, 5), at(T, 14, -5)] },
    // ---- the miniboss ----
    giant: { why: 'the Paper Giant carried across its square, its dancers ahead and behind', might: { damage: 1.0, health: 1.4 }, pace: 0.8,
      foes: [...pairs(4, 3), at(G, 14), ...pairs(4, 20)] },
    // ---- down to the sea ----
    steps: { why: 'tumblers on the Lantern Steps, the column\'s stragglers', foes: [at(T, 4, -3), at(T, 8, 3), ...pairs(2, 12)] },
    fountain: { why: 'two stilt-walkers round the fountain, a crowd between them', might: { damage: 1.1, health: 1.4 },
      foes: [at(S, 4), ...pairs(6, 8), at(S, 20), at(T, 12, 5)] },
    // ---- the avenue, before him ----
    avenue: { why: 'the grand column down the avenue to his stage: the biggest of all', might: { damage: 1.05, health: 1.4 },
      foes: [...pairs(6, 3), at(S, 14), at(T, 10, 6), at(T, 18, -6), ...pairs(6, 22), at(S, 32)] },
  };
})();

late.register({ get CONFETTIKEY_FOES() { return CONFETTIKEY_FOES; } });
export { CONFETTIKEY_FOES };
