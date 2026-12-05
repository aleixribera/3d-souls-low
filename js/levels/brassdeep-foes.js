'use strict';
// ============================================================================
// Brassdeep's fights (pass 446; docs/story/brassdeep-progress.md): who stands at each spot, and who is on whose line.
// The level (js/levels/brassdeep.js) owns where each place is, its floor, the lanterns and the air line's clock; this
// file owns who is there, keyed by spot id. Each entry: `why` (what they are doing there), `foes` ({ kind, at: [side,
// ahead] m from the spot's centre, ahead away from the way in, line: the word of the air line it shares }), `might`.
// `kind`: mudlark (the crowd), bellhead (the heavy), tender (the mover), craneman (from far), ironlung (the miniboss),
// each its own built foe (js/data/brassdeep-kinds.js). The fights grow toward the great bell: one pair alone to teach
// the line, then two lines at once, then a heavy tied to a mover, then a crane hand far off as somebody's partner, then
// every kind at once; the causeway last and biggest.
const BRASSDEEP_FOES = (() => {
  const M = 'mudlark', B = 'bellhead', T = 'tender', C = 'craneman';
  const f = (kind, s, a, line) => ({ kind, at: [s, a], line });
  return {
    // ---- the rafts: the line taught ----
    landing: { why: 'two mudlarks on one hose at the landing: strike one, then the other', foes: [f(M, -2.5, 4, 'a'), f(M, 2.5, 5, 'a')] },
    pumps: { why: 'two pairs at the town pumps, their hoses crossing', foes: [f(M, -5, 4, 'a'), f(M, 4, 8, 'a'), f(M, 5, 3, 'b'), f(M, -4, 9, 'b')] },
    roofs: { why: 'a Bellhead on the drowned roof, his Tender running his line', foes: [f(B, 0, 7, 'a'), f(T, -5, 3, 'a'), f(M, 5, 3, 'b'), f(M, 3, 9, 'b')] },
    belfry: { why: 'a crane hand on the belfry gallery\'s far side, his mudlark at the stair head', foes: [f(C, 0, 10, 'a'), f(M, -3, 2, 'a'), f(M, 4, 4, 'b'), f(M, -5, 7, 'b'), f(T, 4, 8, 'c'), f(M, 0, 5, 'c')] },
    market: { why: 'the floating market: a Bellhead and his Tender, the stallholders paired', foes: [f(B, 0, 8, 'a'), f(T, 6, 4, 'a'), f(M, -5, 3, 'b'), f(M, -7, 9, 'b'), f(M, 4, 2, 'c'), f(M, 6, 8, 'c')] },
    // ---- the miniboss: every hose on the barge runs to his pump ----
    cranes: { why: 'Old Ironlung on the crane barge, every hose of his crew run to his pump', might: { damage: 1, health: 1 },
      foes: [f('ironlung', 0, 9, 'a'), f(M, -6, 3, 'a'), f(M, 6, 4, 'a'), f(M, -8, 12, 'a'), f(M, 7, 11, 'a')] },
    // ---- the drowned city and the yard: every kind at once ----
    dome: { why: 'the dome\'s drum: a Bellhead and Tender, a crane hand and three pairs', foes: [f(B, 0, 7, 'a'), f(T, -6, 4, 'a'), f(C, 6, 11, 'b'), f(M, 4, 2, 'b'),
      f(M, -4, 2, 'c'), f(M, -3, 10, 'c'), f(M, 7, 5, 'd'), f(M, -8, 8, 'd')] },
    hulls: { why: 'the salvage yard: two crane hands on one line, far apart; the yard crew between', foes: [f(C, -10, 10, 'a'), f(C, 10, 11, 'a'), f(B, 0, 8, 'b'), f(T, 4, 3, 'b'),
      f(M, -4, 3, 'c'), f(M, -6, 7, 'c'), f(M, 6, 6, 'd'), f(M, 2, 12, 'd')] },
    ropewalk: { why: 'the ropewalk, where the hoses are laid out: the tenders run it in pairs', foes: [f(T, -4, 6, 'a'), f(T, 4, 10, 'a'), f(M, -3, 2, 'b'), f(M, 5, 3, 'b'),
      f(M, -5, 12, 'c'), f(M, 0, 15, 'c'), f(B, 2, 8, 'd'), f(M, -1, 4, 'd')] },
    bells: { why: 'the bell rafts: two Bellheads up from their bells, their tenders on the frames', foes: [f(B, -5, 8, 'a'), f(T, 6, 3, 'a'), f(B, 5, 10, 'b'), f(T, -6, 4, 'b'),
      f(C, 0, 13, 'c'), f(M, 0, 3, 'c'), f(M, -3, 6, 'd'), f(M, 3, 6, 'd')] },
    gantry: { why: 'the great crane\'s pier: crane hands at both ends, the crew between', foes: [f(C, -3, 14, 'a'), f(M, 3, 3, 'a'), f(C, 4, 16, 'b'), f(M, -3, 4, 'b'),
      f(T, 0, 8, 'c'), f(M, 2, 11, 'c'), f(M, -2, 6, 'd'), f(M, 3, 7, 'd'), f(M, -3, 12, 'e'), f(M, 1, 15, 'e')] },
    // ---- the last: the whole salvage crew between you and the great bell ----
    causeway: { why: 'the whole town on the causeway, between you and the great bell', foes: [f(B, -4, 9, 'a'), f(T, 5, 4, 'a'), f(B, 5, 12, 'b'), f(T, -6, 5, 'b'),
      f(C, 0, 16, 'c'), f(M, -2, 2, 'c'), f(M, 2, 3, 'd'), f(M, -7, 9, 'd'), f(M, 7, 8, 'e'), f(M, 0, 7, 'e'), f(M, -4, 14, 'f'), f(M, 4, 15, 'f'),
      f(T, -8, 12, 'g'), f(M, 8, 13, 'g')] },
  };
})();
