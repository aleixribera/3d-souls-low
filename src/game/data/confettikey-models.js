// Moved from js/data/confettikey-models.js by tools/migrate/to-modules.mjs.
import { MODEL_DEFS } from './models.js';
// ============================================================================
// Confetti Key's foe figures (pass 440; docs/story/confettikey-progress.md "Foes"): Oswin's islanders in his firework
// palette at a carnival dusk, built in Blender (tools/blender/ck_*.py on tools/blender/confettikey_kit.py) and packed in
// js/baked/confettikey-foes.js. Each kind has its own dominant colour so they read apart at the game camera:
//   ckReveller  the crowd foe: a masked dancer in big magenta and yellow diamonds on cyan, a white ruff, a black-and-gold
//               half mask with pink plumes, a ribbon baton (the weapon).
//   ckTumbler   the mover: a lean acrobat in red-and-white stripes, a lime-and-yellow belled jester cap, crouched to
//               spring, a wooden slapstick (the weapon).
//   ckStilt     a special: a thin man on stilts, cyan-and-white striped trousers to wooden pegs, a purple tailcoat, a tall
//               striped top hat, a long pole with streamers (the weapon). `stature.legs` makes the stilts real: the
//               trousers stretch with the longer legs, the pegs keep their shape below the ankle (js/bodykit.js statureOf).
//   ckGiant     the miniboss: the Paper Giant, a papier-mache parade giant of a jolly king: a huge painted head under a
//               gold paper crown, a wide cone skirt in magenta and yellow panels to just above the floor (its carrier's
//               boots under the hem), limp cyan sleeves, big flat paper hands, a gilt sunburst sceptre (the weapon).
// Their ENEMY_DEFS (moves, scale) are in js/data/confettikey-kinds.js. Checked by tests/confettikey-foe-figures.cjs.
{
  const flat = (tex, tint, decay = 0, o = {}) => ({ tex, tint, decay, ...o });
  const parts = (prefix, bonesOf) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const anim = { attackMul: 1, idle: { breathRate: 1.0, breath: 0.02, headDrift: 0.04, sway: 0.015, twitch: 0.03 },
    walk: { twist: 0.1, roll: 0.03, headNod: 0.04, elbow: 0.25, drag: 0 }, flinch: { head: 1, chest: 1, arms: 0.6 }, death: { buckle: 1, slump: 1 } };
  const soft = { chest: 0.2, neck: 0.1, armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1, legL: 0.12, legR: 0.12, kneeL: 0.1, kneeR: 0.1 };
  // A carnival dusk: a warm pink rim off the lanterns and the magenta sky.
  const DUSK = { rim: 1.1, rimColor: 0xffc0d8 };
  // Oswin's firework palette (js/data/bosses/oswin.js): magenta 0xc8146a, gold, pink 0xff3ca0, yellow 0xffd040, cyan 0x40d8ff, lime 0xa0ff60.
  const CARNIVAL = {
    skin: flat('paleSkin', 0xf0b890, 0.15, { lift: 0.2 }), eye: { tex: 'abbeyLinen', tint: 0xffffff, decay: 0 }, dark: flat('ashSoot', 0x101014, 0.1),
    magenta: flat('rottenCloth', 0xc8146a, 0.05, { lift: 0.25 }), pink: flat('abbeyLinen', 0xff3ca0, 0.05, { lift: 0.2 }),
    yellow: flat('abbeyLinen', 0xffd040, 0.05, { lift: 0.2 }), cyan: flat('abbeyLinen', 0x40d8ff, 0.05, { lift: 0.2 }),
    lime: flat('abbeyLinen', 0xa0ff60, 0.05, { lift: 0.2 }), white: flat('abbeyLinen', 0xf6f2ea, 0.05, { lift: 0.3 }),
    red: flat('rottenCloth', 0xd01c28, 0.05, { lift: 0.25 }), purple: flat('ashSoot', 0x5a1c90, 0.05, { rim: 0.4 }),
    gold: { tex: 'bellBronze', tint: 0xf2c860, decay: 0.15, rim: 0.5 }, wood: flat('paviseWood', 0x9a6230, 0.2),
    mask: flat('ashSoot', 0x141018, 0.05, { rim: 0.4 }), boots: flat('ashSoot', 0x141214, 0),
  };
  const BODY = { shoulderX: 0.27, torsoW: 0.19, torsoD: 0.14, armR: 0.055, legR: 0.07, headR: 0.13, handR: 0.055, footLen: 0.26 };

  MODEL_DEFS.ckReveller = { ...DUSK, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: BODY, limbs: { armL: { len: 1.0 }, armR: { len: 1.0 } },
    posture: { head: [-0.05, 0, 0.08], armL: [-0.35, 0, 0.75], elbowL: [-0.7, 0, 0], armR: [-0.45, 0, -0.2], elbowR: [-0.8, 0, 0], legL: [0, 0, 0.06], legR: [0, 0, -0.06] },
    materials: CARNIVAL, body: nobody,
    parts: parts('ckrev:', { armL: ['yellow'], armR: ['cyan'], chest: ['cyan', 'magenta', 'white', 'yellow'], elbowL: ['white', 'yellow'], elbowR: ['cyan', 'white'],
      head: ['dark', 'eye', 'gold', 'mask', 'pink', 'skin'], kneeL: ['cyan', 'gold', 'mask'], kneeR: ['gold', 'magenta', 'mask'], legL: ['cyan'], legR: ['magenta'],
      neck: ['skin'], spin: ['cyan', 'gold', 'magenta', 'yellow'], weapon: ['cyan', 'gold', 'lime', 'pink'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'gold', size: 0.35, along: 0.9 }, anim };
  MODEL_DEFS.ckTumbler = { ...DUSK, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: { ...BODY, shoulderX: 0.26, torsoW: 0.17 }, limbs: { armL: { len: 1.05 }, armR: { len: 1.05 } },
    posture: { chest: [0.3, 0, 0], neck: [0.05, 0, 0], head: [-0.3, 0, 0], armL: [-0.7, 0, 0.45], armR: [-0.5, 0, -0.35], elbowL: [-0.6, 0, 0], elbowR: [-1.0, 0, 0],
      legL: [-0.55, 0, 0.18], legR: [0.05, 0, -0.18], kneeL: [0.8, 0, 0], kneeR: [0.6, 0, 0] },
    materials: CARNIVAL, body: nobody,
    parts: parts('cktumb:', { armL: ['red', 'skin', 'white'], armR: ['red', 'skin', 'white'], chest: ['red', 'white'], elbowL: ['skin'], elbowR: ['skin'],
      head: ['dark', 'eye', 'gold', 'lime', 'skin', 'yellow'], kneeL: ['gold', 'lime', 'red', 'white'], kneeR: ['gold', 'lime', 'red', 'white'], legL: ['red', 'white'], legR: ['red', 'white'],
      neck: ['skin'], spin: ['gold', 'red', 'white'], weapon: ['red', 'wood'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'wood', size: 0.35, along: 0.9 }, anim };
  MODEL_DEFS.ckStilt = { ...DUSK, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: { ...BODY, shoulderX: 0.23, torsoW: 0.15, torsoD: 0.12, headR: 0.12 },
    limbs: { armL: { len: 1.05 }, armR: { len: 1.05 } }, stature: { legs: 1.45, hem: 0.3 },
    posture: { head: [-0.06, 0, 0], armL: [-0.15, 0, 0.12], elbowL: [-0.45, 0, 0], armR: [-0.55, 0, -0.12], elbowR: [-0.35, 0, 0] },
    materials: CARNIVAL, body: nobody,
    parts: parts('ckstilt:', { armL: ['purple'], armR: ['purple'], chest: ['gold', 'purple', 'white', 'yellow'], elbowL: ['purple', 'white'], elbowR: ['purple', 'white'],
      head: ['dark', 'eye', 'gold', 'magenta', 'purple', 'red', 'white'], kneeL: ['cyan', 'white', 'wood'], kneeR: ['cyan', 'white', 'wood'], legL: ['cyan', 'white'], legR: ['cyan', 'white'],
      neck: ['white'], spin: ['purple'], weapon: ['cyan', 'gold', 'lime', 'pink', 'wood', 'yellow'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.44, take: 0.6, width: 0.1 }, weapon: null, eyes: null, edgeTell: { slot: 'gold', size: 0.4, along: 1 }, anim };
  MODEL_DEFS.ckGiant = { ...DUSK, faction: 'ashen', budget: 'boss', fit: 1.0, proportions: { ...BODY, shoulderX: 0.42, torsoW: 0.36, torsoD: 0.3, armR: 0.11, legR: 0.1, headR: 0.34 },
    limbs: { armL: { len: 1.2 }, armR: { len: 1.2 } },
    posture: { armL: [-0.1, 0, 0.32], elbowL: [-0.25, 0, 0], armR: [-0.35, 0, -0.3], elbowR: [-0.55, 0, 0] },
    materials: { ...CARNIVAL, skin: flat('abbeyLinen', 0xf8d0b0, 0.1, { lift: 0.25 }) },   // painted paper, not skin
    body: nobody,
    parts: parts('ckgiant:', { armL: ['cyan', 'gold'], armR: ['cyan', 'gold'], chest: ['magenta', 'white'], elbowL: ['cyan', 'skin', 'white'], elbowR: ['cyan', 'skin', 'white'],
      head: ['cyan', 'dark', 'eye', 'gold', 'magenta', 'pink', 'skin', 'white', 'wood'], kneeL: ['boots'], kneeR: ['boots'], spin: ['gold', 'magenta', 'yellow'],
      weapon: ['gold', 'pink', 'yellow'] }),
    // the cone skirt is one rigid shell on the hips (no `skirt`): a papier-mache frame does not bend with the carrier's legs
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'gold', size: 0.7, along: 1 }, anim };
}

