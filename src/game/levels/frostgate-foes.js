// Moved from js/levels/frostgate-foes.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Frostgate's fights (pass 431; docs/story/frostgate-progress.md): who stands at each of the island's fight spots. The
// level (js/levels/frostgate.js) owns where each spot is, its floor and the checkpoints; this file owns who is there,
// keyed by spot id. Each entry: `why` (what they are doing there), `foes` ({ kind, at: [side, ahead] m from the spot's
// centre, ahead away from the way in, side to its left; `rank`: the rank it marches in, which its drummer calls}),
// `might` (the zone's, js/game-level.js), `drill` (this fight's own beat over the island's, js/drill.js).
// Kinds (js/data/frostgate-kinds.js): marine (the crowd), drummer (a rank's caller), skater (the mover, on the ice),
// major (the Drum Major, the miniboss, his rank's caller). The fights grow toward the boss: one rank alone first, to
// learn it; a rank with loose foes; two ranks crossing; a rank on a walk too narrow to go round; the biggest crowd last.
const FROSTGATE_FOES = (() => {
  const M = { kind: 'marine' }, D = { kind: 'drummer' }, K = { kind: 'skater' };
  const at = (f, dx, dz, rank) => ({ ...f, at: [dx, dz], ...(rank ? { rank } : {}) });
  // A rank of n marines across the way at `ahead` m, `gap` m apart, centred on `side`; its drummer `back` m behind it.
  const rank = (name, n, ahead, side = 0, gap = 2.8, back = 3.5) => [
    ...Array.from({ length: n }, (_, i) => at(M, side + (i - (n - 1) / 2) * gap, ahead, name)), at(D, side, ahead + back, name)];
  return {
    // ---- the frozen harbour ----
    landing: { why: 'a rank drilling on the ice by your boat, its drummer behind', might: { damage: 0.9, health: 1.1 }, foes: rank('a', 3, 8) },
    lanes: { why: 'Skaters on the lanes between the locked ships, marines loose with them', foes: [at(K, -6, 6), at(K, 6, 10), at(M, -2, 12), at(M, 3, 14)] },
    // ---- the frigate and the quay ----
    frigate: { why: 'a rank across the frigate\'s deck, its drummer behind it at the far rail', foes: [...rank('a', 3, 4.5, 0, 2.8, 3.5), at(M, 0, 10)] },
    quay: { why: 'two ranks crossing on the quay under the walls', might: { damage: 1.0, health: 1.3 }, foes: [...rank('a', 3, 7, -5), ...rank('b', 3, 11, 5)] },
    // ---- the miniboss ----
    ravelin: { why: 'the Drum Major beats the ravelin\'s rank in', might: { damage: 1.0, health: 1.4 }, drill: { beat: 0.65 },
      foes: [...rank('a', 4, 8, 0, 3.6).slice(0, 4), { kind: 'major', at: [0, 13], rank: 'a' }] },
    // ---- under and on the walls ----
    moat: { why: 'Skaters in the frozen moat, marines loose on the ice', foes: [at(K, -6, 6), at(K, 0, 12), at(K, 6, 8), at(M, -3, 16), at(M, 4, 17)] },
    rampart: { why: 'a rank filling the wall walk: answer its count or vault it', might: { damage: 1.1, health: 1.4 }, foes: [...rank('a', 3, 9), at(M, -2, 16), at(M, 2, 17)] },
    bastion: { why: 'two ranks on the bastion\'s point', might: { damage: 1.1, health: 1.4 }, foes: [...rank('a', 3, 6, -5), ...rank('b', 3, 10, 5)] },
    // ---- the yard, before him ----
    yard: { why: 'the barracks turned out: two ranks and the loose men', might: { damage: 1.15, health: 1.5 },
      foes: [...rank('a', 4, 7, -4), ...rank('b', 3, 12, 6), at(M, -10, 4), at(M, 10, 5)] },
  };
})();

late.register({ get FROSTGATE_FOES() { return FROSTGATE_FOES; } });
export { FROSTGATE_FOES };
