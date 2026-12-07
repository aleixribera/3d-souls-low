// Moved from js/levels/mosshorn-foes.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Mosshorn's fights (pass 369, the block-out; docs/islands/mosshorn/sheet.md, docs/story/mosshorn-progress.md): who
// stands at each of the sinkhole's fight spots (js/levels/mosshorn.js owns where each spot is, its floor and the
// checkpoints). Keyed by spot id, as js/levels/corvel-foes.js: `why`, `foes` ({ enemy, at: [dx, dz] m from the spot }),
// `might`.
// (pass 396) The island's own foes (js/data/mosshorn-kinds.js), each its own figure, in place of pass 369's stand-ins
// (Harpooner, Pillager Brute, Roof Rat, First Mate Odo):
//   Crew        the Antlered Crew (learns your escapes)        mhCrew
//   Barrelback  the sideways crab in its cask (the mover)      mhBarrelback
//   Capman      the rooted glow-cap (never takes a step)       mhCapman
//   Yearling    the miniboss on the wreck                      mhYearling
// Fights (the sheet's table): five of 1, six of 2, one of 3; 20 foes (Corvel 15; pass 396 doubled the grotto's Capman).
const MOSSHORN_FOES = (() => {
  const CREW = 'mhCrew', BARREL = 'mhBarrelback', CAP = 'mhCapman', YEARLING = 'mhYearling';
  const m1 = { damage: 1.6, rest: 0.6, health: 1.3 }, m2 = { damage: 1.0, health: 0.85 };
  // (pass 400, story-curve CLIMB) Below the wreck the way grows harder (it was 18% of a bar a fight against 30% above,
  // the Yearling's 79% among them): the fights after it hit harder (`late*`), and the caps' lone Barrelback (13%, under a
  // tenth of the boss's toll) bites as a lone foe should.
  const capsA = { damage: 2.0, rest: 0.6, health: 1.4 }, late1 = { damage: 2.0, rest: 0.5, health: 1.6 };
  const late2 = { damage: 1.9, health: 1.1 }, late2b = { damage: 1.5, health: 1.0 }, late3 = { damage: 1.4, health: 0.9 };
  return {
    rim: { why: 'a crewman drops from a root as you look down the hole', might: m1, foes: [{ enemy: CREW, at: [0, 3] }] },
    'hat-hill': { why: 'a crewman, and a Capman standing as one cap among many', might: m2,
      foes: [{ enemy: CREW, at: [-3, 3] }, { enemy: CAP, at: [4, 7] }] },
    'caps-a': { why: 'a Barrelback scuttling round you on a bouncing cap', might: capsA, foes: [{ enemy: BARREL, at: [0, 4] }] },
    'caps-b': { why: 'two crewmen drop together, one each side', might: m2, foes: [{ enemy: CREW, at: [-4, 3] }, { enemy: CREW, at: [4, 3] }] },
    wreck: { why: 'the Yearling on the wreck\'s tilted deck, eating its lanterns', might: { damage: 1.0, health: 1.1 },
      foes: [{ enemy: YEARLING, at: [0, 0] }] },
    'root-stair': { why: 'a Barrelback rolls down the stair in its cask, then unrolls', might: late1, foes: [{ enemy: BARREL, at: [0, 2] }] },
    hollow: { why: 'a crewman and a Barrelback where the Hunger took one of theirs', might: late2,
      foes: [{ enemy: CREW, at: [-3, 3] }, { enemy: BARREL, at: [3, 5] }] },
    // (pass 396) two Capmen: alone, one never touched the test bot (story-curve CLIMB: 0% of a bar, under a tenth of the boss's)
    grotto: { why: 'two Capmen in a room of caps: find which ones', might: late2b, foes: [{ enemy: CAP, at: [-3, 5] }, { enemy: CAP, at: [4, 2] }] },
    fen: { why: 'a crewman knee-deep in the fen, in the rain', might: late1, foes: [{ enemy: CREW, at: [0, 3] }] },
    'fen-centre': { why: 'the one fight of three, as the lights go out', might: late3,
      foes: [{ enemy: CREW, at: [-4, 3] }, { enemy: CAP, at: [0, 4] }, { enemy: BARREL, at: [4, 4] }] },
    'fen-pools': { why: 'two Barrelbacks burst from the mud', might: late2, foes: [{ enemy: BARREL, at: [-4, 3] }, { enemy: BARREL, at: [4, 4] }] },
    'temple-steps': { why: 'two crewmen on the temple steps', might: late2b, foes: [{ enemy: CREW, at: [-3, -3] }, { enemy: CREW, at: [-3, 3] }] },
  };
})();

late.register({ get MOSSHORN_FOES() { return MOSSHORN_FOES; } });
export { MOSSHORN_FOES };
