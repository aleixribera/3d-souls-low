'use strict';
// ============================================================================
// The Wreck Throne's fights (pass 436; docs/story/wreckthrone-progress.md): who stands on each wreck. The level
// (js/levels/wreckthrone.js) owns where each deck is, its floor, the lanterns and how fast its crew mends; this file owns
// who is there, keyed by spot id. Each entry: `why` (what they are doing there), `foes` ({ kind, at: [side, ahead] m from
// the deck's centre, ahead toward her bow (the way on), side to port }), `might` (the zone's, js/game-level.js), `rise`
// (optional: 'slow', 'mid' or 'fast', in place of the climb's own).
// `kind`: Deckhand (the crowd), Topman (the mover), Elder (the walking frame), Surgeon (the miniboss), each its own built
// foe (js/data/wreckthrone-kinds.js). The fights grow toward the throne: more of them at once the higher you climb.
const WRECKTHRONE_FOES = (() => {
  const D = { kind: 'deckhand' }, T = { kind: 'topman' }, E = { kind: 'elder' };
  const at = (f, s, a) => ({ ...f, at: [s, a] });
  return {
    // ---- the outer wrecks, low in the surf: the crew teaches its rule ----
    surf: { why: 'two old deckhands keep the surf wreck; the first you drop gets up again', foes: [at(D, -2, 4), at(D, 2, 6)] },
    aground: { why: 'three deckhands board you as you come over her rail', foes: [at(D, -3, 2), at(D, 3, 3), at(D, 0, 7)] },
    galley: { why: 'a topman swings down among the galley crew', foes: [at(T, 0, 8), at(D, -3, 2), at(D, 3, 4)] },
    hold: { why: 'the Elder on his frame stands over his crew in the hold', foes: [at(E, 0, 7), at(D, -4, 3), at(D, 4, 3)] },
    // ---- the miniboss ----
    sickbay: { why: 'the Ship\'s Surgeon raises whoever falls in his sickbay', might: { damage: 1, health: 1 },
      foes: [{ kind: 'surgeon', at: [0, 9] }, at(D, -4, 3), at(D, 4, 4), at(D, 0, 14)] },
    // ---- up the stack: more of them at once, mending quicker ----
    gundeck: { why: 'two topmen run the gun deck, the crew behind them', foes: [at(T, -3, 7), at(T, 3, 9), at(D, -4, 2), at(D, 4, 3)] },
    chapel: { why: 'two Elders at their prayers among the crew', foes: [at(E, -3, 6), at(E, 3, 8), at(D, 0, 2), at(D, -5, 10)] },
    sterncastle: { why: 'the stern castle\'s watch: a crowd with a topman over them', foes: [at(T, 0, 10), at(D, -4, 2), at(D, 4, 3), at(D, -2, 6), at(D, 3, 7)] },
    mastyard: { why: 'the mast yard\'s crew under an Elder and a topman', foes: [at(E, 0, 9), at(T, -4, 6), at(D, 3, 2), at(D, -3, 2), at(D, 4, 6)] },
    crown: { why: 'the King\'s guard: all he has left, at the last gangplank', foes: [at(E, -3, 8), at(T, 3, 9), at(T, -4, 4), at(D, 4, 2), at(D, 0, 5), at(D, -2, 11)] },
  };
})();
