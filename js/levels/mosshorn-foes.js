'use strict';
// ============================================================================
// Mosshorn's fights (pass 369, the block-out; docs/islands/mosshorn/sheet.md, docs/story/mosshorn-progress.md): who
// stands at each of the sinkhole's fight spots (js/levels/mosshorn.js owns where each spot is, its floor and the
// checkpoints). Keyed by spot id, as js/levels/corvel-foes.js: `why`, `foes` ({ enemy, at: [dx, dz] m from the spot }),
// `might`.
// STAND-INS: existing foe types put where the island's own go, until foe behaviour is data (PLAN S5) and the real ones
// are built (recipe step 3). The sheet's kind each one stands in for:
//   Crew        the Antlered Crew (learns your escapes)        -> Harpooner (two hooks, close in)
//   Barrelback  the sideways crab in its cask (the mover)      -> Pillager Brute (big, slow; stands where it will)
//   Capman      the rooted glow-cap (never takes a step)       -> Roof Rat (fights from range)
//   Yearling    the miniboss on the wreck                      -> First Mate Odo
// Fights (the sheet's table): six of 1, five of 2, one of 3; 19 foes (Corvel 15).
const MOSSHORN_FOES = (() => {
  const CREW = 'harpooner', BARREL = 'doorBrute', CAP = 'roofRat', YEARLING = 'firstMate';
  const m1 = { damage: 1.6, rest: 0.6, health: 1.3 }, m2 = { damage: 1.0, health: 0.85 }, m3 = { damage: 0.8, health: 0.75 };
  return {
    rim: { why: 'a crewman drops from a root as you look down the hole', might: m1, foes: [{ enemy: CREW, at: [0, 3] }] },
    'hat-hill': { why: 'a crewman, and a Capman standing as one cap among many', might: m2,
      foes: [{ enemy: CREW, at: [-3, 3] }, { enemy: CAP, at: [4, 7] }] },
    'caps-a': { why: 'a Barrelback scuttling round you on a bouncing cap', might: m1, foes: [{ enemy: BARREL, at: [0, 4] }] },
    'caps-b': { why: 'two crewmen drop together, one each side', might: m2, foes: [{ enemy: CREW, at: [-4, 3] }, { enemy: CREW, at: [4, 3] }] },
    wreck: { why: 'the Yearling on the wreck\'s tilted deck, eating its lanterns', might: { damage: 1.0, health: 1.1 },
      foes: [{ enemy: YEARLING, at: [0, 0] }] },
    'root-stair': { why: 'a Barrelback rolls down the stair in its cask, then unrolls', might: m1, foes: [{ enemy: BARREL, at: [0, 2] }] },
    hollow: { why: 'a crewman and a Barrelback where the Hunger took one of theirs', might: m2,
      foes: [{ enemy: CREW, at: [-3, 3] }, { enemy: BARREL, at: [3, 5] }] },
    grotto: { why: 'a Capman alone in a room of caps: find which one', might: m1, foes: [{ enemy: CAP, at: [0, 5] }] },
    fen: { why: 'a crewman knee-deep in the fen, in the rain', might: m1, foes: [{ enemy: CREW, at: [0, 3] }] },
    'fen-centre': { why: 'the one fight of three, as the lights go out', might: m3,
      foes: [{ enemy: CREW, at: [-4, 3] }, { enemy: CAP, at: [0, 4] }, { enemy: BARREL, at: [4, 4] }] },
    'fen-pools': { why: 'two Barrelbacks burst from the mud', might: m2, foes: [{ enemy: BARREL, at: [-4, 3] }, { enemy: BARREL, at: [4, 4] }] },
    'temple-steps': { why: 'two crewmen on the temple steps', might: m2, foes: [{ enemy: CREW, at: [-3, -3] }, { enemy: CREW, at: [-3, 3] }] },
  };
})();
