// Moved from js/levels/starspire-foes.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Starspire's fights (pass 447; docs/story/starspire-progress.md): who stands at each of the island's fight spots. The
// level (js/levels/starspire.js) owns where each spot is, its floor, its lamps and the checkpoints; this file owns who is
// there, keyed by spot id. Each entry: `why` (what they are doing there), `foes` ({ kind, at: [side, ahead] m from the
// spot's centre, ahead away from the way in, side to its left }), `might` (the zone's, js/game-level.js).
// Kinds (js/data/starspire-kinds.js): glass (the Glassling, the crowd), flicker (the mover), sentinel (a statue that
// wakes), lamp (the Lamplighter, the miniboss, carrying his own light). The fights grow toward Gemini: a few glasslings
// under one slow lamp first, to learn it; movers; statues; the breach's crowd; the miniboss; two lamps crossing; the
// biggest crowd last.
const STARSPIRE_FOES = (() => {
  const G = { kind: 'glass' }, F = { kind: 'flicker' }, S = { kind: 'sentinel' };
  const at = (f, dx, dz) => ({ ...f, at: [dx, dz] });
  // n of a kind in an arc across the way at `ahead` m, `gap` m apart, centred on `side`
  const line = (f, n, ahead, side = 0, gap = 3.2) => Array.from({ length: n }, (_, i) => at(f, side + (i - (n - 1) / 2) * gap, ahead + Math.abs(i - (n - 1) / 2) * 0.8));
  return {
    // ---- the foot, under the cloud ----
    jetty: { why: 'reflections waiting on the jetty under the harbour lamp', might: { damage: 0.9, health: 1.0 }, foes: line(G, 4, 8) },
    shrine: { why: 'glass at the shrine steps, two quick ones among them', might: { damage: 0.95, health: 1.1 }, foes: [...line(G, 4, 7), at(F, -7, 11), at(F, 7, 12)] },
    cloudstair: { why: 'Flickers darting on the landing in the mist', foes: [at(F, -5, 5), at(F, 5, 7), at(G, 0, 11), ...line(G, 3, 8)] },
    ledge: { why: 'a statue on the ledge, glass before it', might: { damage: 1.0, health: 1.2 }, foes: [at(S, 2, 14), ...line(G, 4, 6, 0, 2.6)] },   // (pass 447) one statue: two on the narrow ledge killed every fresh run
    // ---- above the cloud ----
    breach: { why: 'the reflections out over the cloud, the lamp turning three beams', might: { damage: 1.0, health: 1.1 }, foes: [...line(G, 4, 7), at(F, -9, 10), at(F, 9, 10)] },   // (pass 447) lighter: the end of the first stretch, no rest before it
    orrery: { why: 'the Lamplighter in the observatory court, his glass in the dark round him', might: { damage: 1.0, health: 1.3 },
      foes: [{ kind: 'lamp', at: [0, 12] }, at(G, -7, 8), at(G, 7, 8), at(G, -9, 14), at(G, 9, 14)] },
    bridge: { why: 'Flickers on the star bridge, the lamp swinging along it', might: { damage: 1.05, health: 1.15 }, foes: [at(F, -2, 5), at(F, 2, 10), at(F, -2, 15), at(G, 0, 12), at(G, -2, 16)] },
    garden: { why: 'the prism garden\'s statues, and the glass that tends them', might: { damage: 1.0, health: 0.85 }, foes: [at(S, -6, 10), ...line(G, 4, 7), at(F, 0, 14)] },
    ring: { why: 'the lamp ring: two lamps crossing, a crowd between them', might: { damage: 1.1, health: 0.85 }, foes: [...line(G, 5, 6), ...line(F, 2, 11, 0, 8), at(S, -5, 15), at(S, 5, 16)] },
    flank: { why: 'quick ones on the spire\'s flank under a quick narrow lamp', might: { damage: 1.1, health: 1.4 }, foes: [at(F, -4, 5), at(F, 4, 7), at(F, 0, 10), ...line(G, 3, 9), at(S, -7, 6)] },
    // ---- the crown, before her ----
    crown: { why: 'the crown before the gallery: every reflection left between two lamps', might: { damage: 1.15, health: 1.05 },
      foes: [...line(G, 6, 6), ...line(G, 5, 11, 0, 3.4), at(F, -10, 9), at(F, 10, 9), at(S, -5, 15), at(S, 5, 15), at(G, -4, 18), at(G, 4, 18)] },
  };
})();

late.register({ get STARSPIRE_FOES() { return STARSPIRE_FOES; } });
export { STARSPIRE_FOES };
