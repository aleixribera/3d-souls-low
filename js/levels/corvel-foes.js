'use strict';
// ============================================================================
// Corvel's fights (pass 311; docs/level1-rebuild.md): who fights at each of the island's named fight spots. The level
// (js/levels/corvel.js, pass 310's map) owns where each spot is, its floor and the checkpoints; this file owns who stands
// there. Keyed by spot id. Each entry: `why` (what they are doing there), `foes` ({ enemy, at: [dx, dz] m from the
// spot's centre in its own frame, across the way in and deeper away from it (pass 364), yaw? (else facing the way in), hidden?, behavior? }), `might` (the zone's might, js/game-level.js), and
// `intro` ({ line }: the first foe's shout when the scene from you to him plays; the shot frames that foe).
// The shape (Aleix, 2026-12-04): the two types across five fights of 1 or 2, the elite, the two types again in three
// bigger fights (the one fight of 3 among them), then Brann. Fights of 1 and of 2 at about equal count (3 and 4), one of 3.
// Foes take turns (the level's `turns: { at: 1 }`, js/crowd.js): one swing at a time, the others circling.
// Might (pass 329, `LEVEL=corvel CLIMB=1 node tools/story-curve.cjs 16`): a new player falls in 6-25% of the fights of 2
// and 3 (1.1-1.3 tries), each under ~100 s (health 0.75-0.85 there); the duels (rest 0.4-0.6) still take a tenth of Brann's toll.
// (pass 349) The duels sat on that tenth (8-12% against his 105%, two failing by turns as the bot's luck went): now more
// health and damage, rest .6 (a shorter rest let the bot punish more and lost it less), 13-24%, rising to Odo's 54%.
const CORVEL_FOES = (() => {
  const H = 'harpooner', B = 'doorBrute', P = 'powderMonkey';   // (pass 386) and the Powder Monkey, the mover (note 9)
  return {
    // ---- the first stretch: the two types, one or two at a time ----
    beach: { why: 'a Harpooner at the boats drawn up on the sand', intro: { line: 'Brann\'s harpoon says you stop right there!' },
      might: { damage: 2, rest: 0.6, health: 1.4 }, foes: [{ enemy: H, at: [0, 3] }] },
    quay: { why: 'a Brute breaking open the fish quay\'s stores with a door off its shed', intro: { line: 'Another door to knock down!' },
      might: { damage: 2, rest: 0.3, pace: 1.3, health: 1.6 }, foes: [{ enemy: B, at: [0, 3] }] },
    market: { why: 'a Harpooner and a Brute loading the market\'s stalls onto a cart',
      might: { damage: 0.9, health: 0.8 }, foes: [{ enemy: H, at: [-2.5, 4] }, { enemy: B, at: [2.5, 5] }] },
    // (pass 386, note 9) The Powder Monkey first met alone, at the stair's head: the open top where his darting reads.
    'stair-head': { why: 'the fort\'s powder boy, sent down for more, darting about the top of the town stair', intro: { line: 'Can\'t catch me!' },
      might: { damage: 1.4, rest: 0.6, health: 1.2 }, foes: [{ enemy: P, at: [0, 3] }] },
    square: { why: 'a Harpooner driving the townsfolk out of the burning square',
      might: { damage: 2, rest: 0.6, health: 1.6 }, foes: [{ enemy: H, at: [0, 4] }] },
    // ---- the elite ----
    // (pass 327) Odo fights beside a Harpooner, whom he rallies (his `rally`): the fight of 2 the square gave up.
    elite: { why: 'First Mate Odo and his harpooner strip the church of its plate', intro: { line: 'You\'ll not reach the Captain past me.' },
      might: { damage: 1.0, health: 0.85 }, foes: [{ enemy: 'firstMate', at: [1, 4] }, { enemy: H, at: [-4.5, 2] }] },
    // ---- the last stretch: the two types again, more of them in each ----
    cliff: { why: 'two Brutes barring the cliff road with their doors',
      might: { damage: 1.1, health: 0.8 }, foes: [{ enemy: B, at: [-2.8, 2] }, { enemy: B, at: [2.8, 3.5] }] },
    // (pass 386) the Powder Monkey in for a Harpooner: while the Brute's door holds your front, he darts round to your side.
    fort: { why: 'the fort\'s gunners turned out to stop you: a Brute, a Harpooner and their powder boy', intro: { line: 'Up, lads! Nobody bothers the Captain!' },
      might: { damage: 0.8, health: 0.75 }, foes: [{ enemy: B, at: [0, 3] }, { enemy: H, at: [-4.5, 1] }, { enemy: P, at: [4.5, 1] }] },
    dock: { why: 'a Harpooner and a Brute on the pier to his ship',
      might: { damage: 1.1, health: 0.8 }, foes: [{ enemy: H, at: [-2.5, 2] }, { enemy: B, at: [2.5, 3] }] },
  };
})();
