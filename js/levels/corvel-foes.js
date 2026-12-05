'use strict';
// ============================================================================
// Corvel's fights (pass 311; docs/level1-rebuild.md): who fights at each of the island's named fight spots. The level
// (js/levels/corvel.js, pass 310's map) owns where each spot is, its floor and the checkpoints; this file owns who stands
// there. Keyed by spot id. Each entry: `why` (what they are doing there), `foes` ({ enemy, at: [dx, dz] m from the
// spot's centre in its own frame, across the way in and deeper away from it (pass 364), yaw? (else facing the way in),
// variant? (a look, MODEL_DEFS[model].looks), hidden?, behavior? }), `might` (the zone's might, js/game-level.js), and
// `intro` ({ line }: the first foe's shout when the scene from you to him plays; the shot frames that foe).
// (pass 426, freeflow: docs/combat-freeflow.md "Corvel's foes, reworked", docs/story/corvel-foes-freeflow.md) Crowds to
// flow through: Brann's dock hands (the Dock Thug, the island's crowd foe, quick to beat, a small hit) round a few
// specials (the Harpooner's reach, the Anchor Hauler's weight, the Powder Monkey's feet, Odo once). The door Brute went
// (Aleix: "the door shield, I hate that enemy"); the Hauler stands where he stood. Each special is met first with thugs
// round it before two of them share a fight, and the crowds grow toward the dock and Brann. The special comes first in
// each list: the fight's scene frames him. Counts and might picked by play (pass 426's Call lines).
const CORVEL_FOES = (() => {
  const H = 'harpooner', A = 'cvHauler', P = 'powderMonkey', T = 'cvThug';
  // a thug at [across, deep], in one of his three looks so a crowd isn't one copied model
  const LOOKS = [undefined, 'navy', 'faded'];
  const thugs = (...spots) => spots.map(([a, d], i) => ({ enemy: T, at: [a, d], ...(LOOKS[i % 3] ? { variant: LOOKS[i % 3] } : {}) }));
  return {
    // ---- the first stretch: each special met with dock hands round him ----
    beach: { why: 'Brann\'s dock hands and a Harpooner looting the boats drawn up on the sand', intro: { line: 'Brann\'s harpoon says you stop right there!' },
      might: { damage: 0.85 }, foes: [{ enemy: H, at: [0, 6] }, ...thugs([-3, 2], [3, 2.5], [-5, 4.5], [5, 5])] },
    quay: { why: 'an Anchor Hauler and his gang breaking open the fish quay\'s stores', intro: { line: 'Drop anchor, lads! Right on him!' },
      might: { damage: 1 }, foes: [{ enemy: A, at: [0, 5] }, ...thugs([-3, 1.5], [3, 2], [-4.5, 4], [4.5, 4.5])] },
    market: { why: 'a Harpooner, a Hauler and their gang loading the market\'s stalls onto a cart',
      might: { damage: 0.85 }, foes: [{ enemy: A, at: [3.5, 6.5] }, { enemy: H, at: [-4.5, 6.5] }, ...thugs([-1, 2], [1.5, 2.5], [-6.5, 3], [6.5, 3.5])] },
    // (pass 386, note 9) The Powder Monkey first met at the stair's head: the open top where his darting reads.
    'stair-head': { why: 'the fort\'s powder boy and the dock hands at the top of the town stair', intro: { line: 'Can\'t catch me!' },
      might: { damage: 1 }, foes: [{ enemy: P, at: [0, 4] }, ...thugs([-3, 1.5], [3, 1.5], [-4, 4], [4, 4])] },
    square: { why: 'two Harpooners and their gang driving the townsfolk out of the burning square',
      might: { damage: 0.9 }, foes: [{ enemy: H, at: [-4, 7] }, { enemy: H, at: [4, 7] }, ...thugs([-1.5, 2.5], [3, 2.5], [0, 1.5], [-7, 4], [7, 4])] },
    // ---- the elite ----
    // (pass 327) Odo rallies his crew (his `rally`, every crew foe of the fight in range): "All Hands!" (pass 426: thugs too).
    elite: { why: 'First Mate Odo, a harpooner and his dock hands strip the church of its plate', intro: { line: 'You\'ll not reach the Captain past me.' },
      might: { damage: 0.85 }, foes: [{ enemy: 'firstMate', at: [1, 6] }, { enemy: H, at: [-5, 4] }, ...thugs([-2.5, 2], [3.5, 2], [6, 4.5], [-1, 3])] },
    // ---- the last stretch: the specials together, the crowds growing ----
    cliff: { why: 'two Haulers and their gang barring the cliff road', intro: { line: 'Heave! Over the edge with him!' },
      might: { damage: 1 }, foes: [{ enemy: A, at: [-1.5, 5.5] }, { enemy: A, at: [2.5, 6.5] }, ...thugs([-4.5, 1.5], [3, 1.5], [5, 3], [-4.5, 3.5])] },
    // (pass 386) the powder boy darts round while the big ones hold your front
    fort: { why: 'the fort\'s gun crews turned out to stop you, their powder boy with them', intro: { line: 'Up, lads! Nobody bothers the Captain!' },
      might: { damage: 0.8 }, foes: [{ enemy: A, at: [0, 6] }, { enemy: H, at: [-6, 5] }, { enemy: P, at: [6, 4] },
        ...thugs([-3, 2], [3, 2], [-2.5, 4.5], [-6, 1.5], [6, 1.5], [2, 4.5])] },
    dock: { why: 'the last of Brann\'s crew on the pier to his ship', intro: { line: 'Cast off the lines! Hold him on the pier!' },
      might: { damage: 0.8 }, foes: [{ enemy: A, at: [0, 6] }, { enemy: H, at: [-3, 7.5] }, { enemy: P, at: [3, 7.5] },
        ...thugs([-4.5, 1.5], [4.5, 1.5], [-4, 3.5], [4, 3.5], [4, 6], [-4, 6])] },
  };
})();
