// Moved from js/levels/hushfall-foes.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Hushfall's fights (pass 371, the block-out; docs/islands/hushfall/sheet.md): who stands at each of the island's fight
// spots. The level (js/levels/hushfall.js) owns where each spot is, its floor and the checkpoints; this file owns who is
// there, keyed by spot id. Each entry: `why` (what they are doing there), `start` (how the fight starts, the island's
// silence rule: 'prayer' kneeling with their backs to the way in, 'asleep', 'chase' coming at you, 'open' already up),
// `foes` ({ kind, at: [side, ahead] m from the spot's centre, ahead away from the way in, side to its left }), `might`
// (the zone's, js/game-level.js; pass 402 set them so the fights climb toward the Warden: CLIMB=1 node tools/story-curve.cjs
// --level=hushfall, docs/story/hushfall-progress.md).
// `dogHear` (optional): the Dogs' hearing in this fight, in place of the island's 2.5 (pass 415).
// `kind` is the sheet's foe: Echo, Timekeeper, Dog (the Temple Dogs, always two), Carillon (the miniboss), each its own
// built foe since pass 395 (js/data/hushfall-kinds.js; js/levels/hushfall.js KIND); Corvel's crew stood in before.
// Counts (VISION: each island more foes than the one before): 25 foes in 13 fights, against Hook Rock's 22.
const HUSHFALL_FOES = (() => {
  const E = { kind: 'echo' }, T = { kind: 'timekeeper' }, D = { kind: 'dog' };
  const at = (f, dx, dz) => ({ ...f, at: [dx, dz] });
  return {
    // ---- out along the pillars, low over the sea ----
    shore: { why: 'an Echo at prayer by the first wrapped bell', start: 'prayer', might: { damage: 1.8, health: 2.0 }, foes: [at(E, 0, 4)] },
    gate: { why: 'two Temple Dogs keep the gate pillar; they hear the shore fight', start: 'chase', foes: [at(D, -3, 5), at(D, 3, 6)] },
    lantern: { why: 'a Timekeeper keeps the beat for the lanterns, an Echo watching', start: 'open', might: { damage: 1.3, health: 1.6 }, foes: [at(T, 0, 6), at(E, -5, 3)] },
    cells: { why: 'two novices at prayer outside their cells', start: 'prayer', foes: [at(E, -3, 4), at(E, 3, 5)] },
    'long-bridge': { why: 'two Temple Dogs run the long bridge at you', start: 'chase', foes: [at(D, -2.5, 6), at(D, 2.5, 8)] },
    // ---- the miniboss ----
    belfry: { why: 'the Carillon rings the Belfry Rock\'s five bells', start: 'open', might: { damage: 1.0, health: 1.6 }, foes: [{ kind: 'carillon', at: [0, 6] }] },
    // ---- the second stretch: more of them at once ----
    kitchen: { why: 'a Timekeeper and two Echoes at the kitchen fires', start: 'open', foes: [at(T, 0, 7), at(E, -5, 4), at(E, 5, 4)] },
    hall: { why: 'an Echo and a Timekeeper asleep in the sleeping hall', start: 'asleep', might: { damage: 1.2, health: 1.6 }, foes: [at(E, -3, 3), at(T, 4, 6)] },
    // (pass 415) `dogHear` 1, not the Dogs' 2.5: at 2.5 they heard the kitchen's fight two pillars back (a cry 75 m off)
    // and ran in through the sleeping hall, a fight of 7 every time (fresh-play); now they hear the hall next door, no further.
    'twin-bridges': { why: 'two Temple Dogs, one on each bridge', start: 'chase', dogHear: 1, might: { damage: 1.1, health: 1.5 }, foes: [at(D, -6, 4), at(D, 6, 4)] },
    scriptorium: { why: 'a Timekeeper and an Echo copying the rule of silence', start: 'prayer', might: { damage: 1.4, health: 2.0 }, foes: [at(T, 2, 6), at(E, -4, 3)] },
    // ---- the bell stair, straight up ----
    'stair-1': { why: 'a Timekeeper beats the climb\'s time on the first ledge', start: 'open', might: { damage: 2.0, health: 2.0 }, foes: [at(T, 0, 2)] },
    'stair-2': { why: 'two Temple Dogs and an Echo on the narrow ledge', start: 'chase', foes: [at(D, -4, 1), at(D, 4, 2), at(E, 0, -2)] },
    'last-gate': { why: 'an Echo and a Timekeeper at prayer at the last gate', start: 'prayer', might: { damage: 1.4, health: 1.9 }, foes: [at(E, -3, 3), at(T, 3, 4)] },
  };
})();

late.register({ get HUSHFALL_FOES() { return HUSHFALL_FOES; } });
export { HUSHFALL_FOES };
