// Moved from js/data/bosses/bell-warden.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from '../enemies.js';
import { MODEL_DEFS } from '../models.js';
import { ATTACK_POSES } from '../attack-poses.js';
import { followOn } from '../pose-library.js';
// ============================================================================
// The Bell Warden (v7.43.0 figure; his own fight since pass 68), the boss of Level 4, js/levels/the-tower.js (STORY.md)
// ============================================================================
// The bronze monk of Hushfall (STORY.md 4), keeper of the tower bell. He rings when struck: every blow you land on him
// fills his bronze with a hum (the def's `resonance`), and when it is full he gives it back as one toll all round him
// (`when: 'resonant'`). Two or three blows and away: the fight teaches patience. Pass 320 (the second rework) gave him a
// monk's moves no other boss has: the striker swung like a temple bell's hanging log, an open palm, a bow that becomes a
// fall, a kneeling sweep along the floor, a glide without a step; woken, a toll driven into the stones whose echo comes
// back IN (a ring that closes), three uneven strokes, and the bow from the air (docs/bosses/bell-warden.md).
// He holds the haft in both hands (the model's `grip`, Rig.holdHaft): each key pose says where it points,
// `haft: [pitch, yaw, roll]` in his chest's heading (pitch 0 level ahead, -1.57 straight up, positive dips it; yaw + to his left).

// ---- his figure: built in Blender (tools/blender/bellwarden.py), one piece per bone ------------------------------------------
// Pass 376 (PLAN S4b, the third build: passes 290-332 tweaked one figure to 5/10 and 18,832 triangles): rebuilt from
// Hushfall's sheet in big blocks, each its own value: a pale bronze death-mask of a skull in the black mouth of the great
// bell, ringed in gold, crowned with nine iron nails; massive bare verdigris shoulders and arms bound in gold; a long
// rust-red robe crossed by gold rope under a red bead mala, a heavy gold belt; the skirt's panels over black hakama to
// gold ankle bands; the bell in a timber frame hung with prayer strips; the striker banded gold and black, its log cream
// bronze (the `bell` slot, his reach and his tell). Wrapped silent (`muffle`) until he wakes; then the cracks in his face,
// his bell and his striker light (`toll`). 11,842 triangles (tests/bellwarden-mesh.cjs).
MODEL_DEFS.bellWarden = {
  extends: 'ironKnight', faction: 'ironbound', budget: 'boss', fit: 1.0, limbSides: 8, rim: 0.45,
  stature: { legs: 1.4, arms: 1.15, shoulders: 1.25, waist: 0.82, head: 1.05, hem: 0.3, thighs: 1.15, neck: 0.11 },   // (pass 328) towering: long legs on the shared skeleton (judges 317, 320: "short squat legs")
  proportions: { shoulderX: 0.37, torsoW: 0.3, torsoD: 0.24, armR: 0.1, legR: 0.12, headR: 0.12, handR: 0.08, footLen: 0.3 },
  posture: { chest: [0.3, 0, 0], neck: [0.12, 0, 0], head: [-0.26, 0, 0], elbowL: [-0.35, 0, 0], elbowR: [-0.4, 0, 0] },   // (pass 290, 320 harder) hunched under his bell, the head thrust forward and up at you
  materials: {
    // (pass 376) the sheet's blocks, each its own value: a pale mask in the bell's black mouth, olive verdigris skin, a
    // rust-red robe, gold rope and bands, black hakama, a cream striker head
    skin: { tex: 'paleSkin', tint: 0x62a088, decay: 0.5, size: 512 },   // verdigris, a mid blue-green (judges 376: the dark bronze sank him into one dark lump)
    mask: { tex: 'bone', tint: 0xe4f2ff, decay: 0.4, size: 512 },     // the death-mask, bone-pale (bronze read gold in the dusk): the brightest thing on him
    robe: { tex: 'rottenCloth', tint: 0xd0462a, decay: 0.45, double: true, rim: 0 },   // rust-red (the sheet's #8a2018, lit); pass 381: rim 0.2 drew white streaks down its folds
    dark: { tex: 'ashSoot', tint: 0x221c20, decay: 0.8 },   // the hakama and the striker's black bands
    gold: { tex: 'bellBronze', tint: 0xf2c060, decay: 0.3, steel: true },   // gold rope, belt, bands, the bell's rim
    wood: { tex: 'paviseWood', tint: 0x7a5232, decay: 0.6 },
    bronze: { tex: 'bellBronze', tint: 0xc8a050, decay: 0.45, size: 512, double: true },   // the great bell on his back, matte gold (pass 381: steel read as chrome)
    bell: { tex: 'bone', tint: 0xc4d4e8, decay: 0.3, size: 512 },     // the striker's log, matte pale bronze: his reach (pass 381: steel read it as a gold mallet; pass 405: cream read warm yellow in the dusk, now a cool pale)
    muffle: { tex: 'abbeyLinen', tint: 0xa4a6a8, decay: 0.7, double: true, rim: 0.1 },
    paper: { tex: 'archerCanvas', tint: 0xf2ead2, decay: 0.3, double: true, rim: 0.1 },   // the prayer strips, and his fangs
    beads: { tex: 'bone', tint: 0xff6a48, decay: 0.25 },   // coral beads down the robe's V on his bare chest (pass 381: wood grain sank them to a dark lump)
    iron: { tex: 'dentedSteel', tint: 0x5a5650, decay: 0.8 },
    void: { glow: 0x000000, double: true },   // his sockets and mouth, and the bell's throat behind his head: unlit black (pass 405: lit, the dusk turned it brown)
    toll: { glow: 0xb8ffd0 },
    eye: { glow: 0xd8ffe8 },
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  bones: { loinF: { parent: 'spin', at: [0.0, -0.02, 0.2] }, loinB: { parent: 'spin', at: [0.0, -0.02, -0.2] },
    frame: { parent: 'chest', at: [0, 0.5, -0.3], widen: 'chest' } },   // (pass 405) the bell's frame on his back, hung plumb (anim.hang): his lean no longer tilts it
  // (pass 376) one piece per bone and slot, built in tools/blender/bellwarden.py (tests/bellwarden-mesh.cjs)
  parts: Object.entries({
    head: ['mask', 'void', 'paper', 'iron', 'toll'], neck: ['skin'],
    chest: ['skin', 'robe', 'robe.1', 'gold', 'gold.1', 'gold.2', 'beads', 'wood', 'bronze', 'void', 'muffle', 'paper', 'toll'], spin: ['robe', 'gold'],
    loinF: ['robe', 'gold'], loinB: ['robe'],
    armL: ['skin', 'gold'], armR: ['skin', 'gold'],
    elbowL: ['skin', 'gold'], elbowR: ['skin', 'gold'],
    legL: ['robe'], legR: ['robe'],
    kneeL: ['robe', 'gold', 'skin'], kneeR: ['robe', 'gold', 'skin'],
    weapon: ['dark', 'gold', 'bell', 'iron', 'muffle', 'toll'],
  }).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `bell:${bone}__${s}`, bone: bone === 'chest' && ['wood', 'bronze', 'gold.1', 'void', 'muffle', 'paper', 'toll'].includes(s) ? 'frame' : bone,   // (pass 405) the bell and its frame ride the plumb `frame` bone
    slot: s.split('.')[0], tile: 0.42,
    ...(bone === 'weapon' ? { weapon: true } : {}) }))),
  // (pass 123) his joints bend as one body: waist, neck, shoulders, elbows, hips, knees, the loincloths
  softJoints: { chest: 0.18, neck: 0.08, armL: 0.14, armR: 0.14, elbowL: 0.11, elbowR: 0.11, legL: 0.15, legR: 0.15, kneeL: 0.11, kneeR: 0.11, loinF: 0.12, loinB: 0.12 },
  edgeTell: { slot: 'bell', size: 0.6, along: 0.9 },   // (pass 123) his wind-ups glow on the bell's lip, not over his hands, haft and body
  weapon: null,            // the bell maul is part of the figure (the `weapon: true` pieces above)
  hidden: ['toll'],        // the lit crack: shown by the woken phase's `reveal`
  grip: { span: [-0.5, 0.75], rest: [0.5, -0.45, 3.14] },   // at rest the bell hangs low ahead of his right foot, its lip off the floor
  weaponRest: 0.5,
  weaponGlow: 0x34404c,   // (pass 405, judges 381: "the striker warm yellow in the dusk") the striker's pale log keeps a cool light of its own
  weaponFloor: { at: 1.2, r: 0.2 },   // (pass 239) the maul's bell comes down on the stones and rests there, never through them (the Upswing's scoop sank it ~1.9 m)
  // The hum (pass 68): a pale light at his breast that swells with his `resonance` (Enemy.pose).
  hum: { bone: 'chest', at: [0, 0.4, 0.22], color: 0xb8ffd0, size: 1.5 },
  eyes: { color: 0xd8fff0, size: 0.05, spread: 0.062, at: [0, 0.15, 0.215], halo: 0.6 },   // (pass 320) two cold lights that read from 8 m (a flare washed his whole face white in the wind-ups)
  tells: { palm: { bone: 'elbowL', at: [0, -0.34, 0], size: 0.5 } },   // (pass 320) the Hushing Palm's tell sits on his raised hand
  anim: {
    idle: { breathRate: 0.9, breath: 0.014, headDrift: 0.03, sway: 0.01, twitch: 0 }, walk: { twist: 0.07, roll: 0.03, headNod: 0.03, elbow: 0.25, drag: 0 },
    flinch: { head: 0.4, chest: 0.4, arms: 0.4 }, death: { buckle: 1, slump: 0.7 },
    hang: [{ bone: 'frame', k: 60, damp: 12, gain: 0.0008, level: 0.8 }],   // (pass 405) turns with his torso, most of his lean taken out: the frame stays near upright
    cloth: [{ bone: 'loinF', gain: 0.1, k: 70, damp: 6, flutter: 0.03 }, { bone: 'loinB', gain: 0.14, k: 60, damp: 5.5, flutter: 0.04 }],
  },
};

// ---- key poses (js/data/attack-poses.js format) -------------------------------------------------------------------------
// Pass 320 (the boss rework, second pass: Aleix, "rework the bosses attacks heavily", "different better attacks that fit"):
// a monk's moves, none of them another boss's. He fights like the temple's own bell is struck: the striker drawn back
// level and swung through like the hanging log of a temple bell (the Striking Log), a monk's open palm (the Hushing Palm),
// a bow that becomes the whole weight of him and his bell thrown down (the Bow), a kneeling offering that sweeps the
// floor (jump it), and an eerie upright glide across the floor without a step. Woken: the striker driven into the stones
// and the toll's echo coming BACK off the tower walls (a ring that closes in), three strokes of the bell in an uneven
// rhythm, and the Bow from the air. The sweeps, backhands, chops, the bull charge and the scoop are gone (every boss has
// them). The resonance (blows fill his bronze, he answers) is his rule and stays.
{
  const heavy = { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' };   // a weight that gathers, then falls
  const ram = { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' };     // a log let go: it shoots out
  const sinkOn = [{ t: 0.25, rel: true, crouch: 0.06, lean: 0.04, kneeL: [0.15, 0, 0], kneeR: [0.1, 0, 0], armR: [-0.08, 0, 0], armL: [-0.08, 0, 0] }];

  // The Striking Log: the striker drawn back level along his right side, his weight on his back foot, like the log that
  // hangs before a temple bell; it swings out and back before him (the hold: as long as he likes), then is rammed
  // straight out at you. Parry it. A thrust, not a swing: the danger is its length (4.6 m), not its width.
  const drawn = { crouch: 0.26, lean: -0.08, legL: [-0.55, 0, 0], kneeL: [0.15, 0, 0], legR: [0.5, 0, 0], kneeR: [0.25, 0, 0], spin: [0, -0.55, 0], chest: [0.12, -0.3, 0], neck: [0, 0.35, 0], head: [0, 0.45, 0],
    armR: [0.45, 0, -0.25], elbowR: [-1.45, 0, 0], armL: [-0.35, 0, 0.35], elbowL: [-1.55, 0, 0], haft: [0.04, 0.12, 3.14] };
  const rammed = { crouch: 0.3, lean: 0.45, legL: [-1.0, 0, 0], kneeL: [0.45, 0, 0], legR: [0.8, 0, 0], kneeR: [0.1, 0, 0], spin: [0, 0.15, 0], chest: [0.25, 0.1, 0], neck: [-0.15, -0.1, 0], head: [-0.2, -0.1, 0],
    armR: [-1.45, 0, -0.1], elbowR: [-0.05, 0, 0], armL: [-1.4, 0, 0.12], elbowL: [-0.1, 0, 0], haft: [0.06, 0, 3.14] };
  const sway = [{ t: 0.3, rel: true, spin: [0, 0.22, 0], lean: 0.08, armR: [-0.45, 0, 0], elbowR: [0.4, 0, 0], armL: [-0.35, 0, 0], elbowL: [0.4, 0, 0] },
    { t: 0.6, rel: true, spin: [0, -0.04, 0], lean: -0.02, armR: [0.08, 0, 0], armL: [0.05, 0, 0] },
    { t: 0.85, rel: true, crouch: 0.03, spin: [0, -0.12, 0], chest: [-0.05, -0.08, 0], armR: [0.15, 0, 0] }];
  const shootOut = [{ t: 0.3, rel: true, lean: -0.15, spin: [0, -0.2, 0], armR: [0.5, 0, 0], elbowR: [-0.6, 0, 0], armL: [0.5, 0, 0], elbowL: [-0.6, 0, 0] }];
  ATTACK_POSES.wardenLog = { ease: ram, lag: { weapon: 0.04 },
    hits: [{ windup: drawn, strike: rammed, follow: { ...rammed, crouch: 0.34, lean: 0.5 }, via: { windup: sway, active: shootOut, follow: sinkOn } }] };

  // The Hushing Palm: his left palm raised flat before his face (hush), the striker let hang low behind him in his right;
  // then the open palm driven into you, his whole weight behind it. A push that sends you far. Parry it.
  const hush = { crouch: 0.2, lean: 0.02, legL: [-0.4, 0, 0], legR: [0.45, 0, 0], spin: [0, -0.35, 0], chest: [0.08, -0.25, 0], neck: [-0.1, 0.2, 0], head: [0.15, 0.2, 0],
    armL: [-1.55, 0, 0.35], elbowL: [-1.45, 0, 0], armR: [0.25, 0, -0.3], elbowR: [-0.3, 0, 0], haft: [1.0, -0.6, 3.14], grip: false };
  const palmed = { crouch: 0.28, lean: 0.42, legL: [-1.0, 0, 0], kneeL: [0.45, 0, 0], legR: [0.75, 0, 0], spin: [0, 0.4, 0], chest: [0.22, 0.35, 0], neck: [-0.1, -0.2, 0], head: [-0.15, -0.25, 0],
    armL: [-1.5, 0, -0.05], elbowL: [-0.05, 0, 0], armR: [0.35, 0, -0.35], elbowR: [-0.2, 0, 0], haft: [1.1, -0.7, 3.14], grip: false };
  ATTACK_POSES.wardenPalm = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.08 },
    hits: [{ windup: hush, strike: palmed, follow: followOn(hush, palmed), via: { active: [{ t: 0.35, rel: true, spin: [0, -0.2, 0], armL: [0.3, 0, 0], elbowL: [-0.5, 0, 0] }] } }] };

  // The Bow: upright, the striker stood before his face in both fists like hands in prayer; he straightens, head tipped
  // back (a breath), then bows lower and lower (the hold creeps) until the bow becomes the fall: his whole body and the
  // bell on his back thrown down on you, the striker slammed flat ahead. Roll it.
  const prayer = { crouch: 0.06, lean: 0.0, legL: [-0.08, 0, -0.05], legR: [0.06, 0, 0.05], chest: [0.05, 0, 0], neck: [0, 0, 0], head: [-0.05, 0, 0],
    armR: [-1.15, 0, 0.4], elbowR: [-1.5, 0, 0], armL: [-1.15, 0, -0.4], elbowL: [-1.5, 0, 0], haft: [-1.5, 0, 3.14] };
  const bowed = { ...prayer, crouch: 0.14, lean: 0.18, chest: [0.6, 0, 0], neck: [0.3, 0, 0], head: [0.4, 0, 0], armR: [-1.4, 0, 0.4], armL: [-1.4, 0, -0.4], haft: [-1.25, 0, 3.14] };
  const thrown = { crouch: 0.36, lean: 0.7, legL: [-1.15, 0, 0], kneeL: [0.75, 0, 0], legR: [0.7, 0, 0], kneeR: [0.45, 0, 0], chest: [0.75, 0, 0], neck: [0.0, 0, 0], head: [-0.35, 0, 0],
    armR: [-1.75, 0, 0.05], elbowR: [-0.05, 0, 0], armL: [-1.75, 0, -0.05], elbowL: [-0.05, 0, 0], haft: [1.3, 0, 3.14] };
  const prostrate = { ...thrown, crouch: 0.44, lean: 0.74, kneeL: [0.95, 0, 0], kneeR: [0.6, 0, 0], chest: [0.82, 0, 0], armR: [-1.95, 0, 0.05], armL: [-1.95, 0, -0.05], haft: [1.18, 0, 3.14] };
  // he rears up out of the bow at the last (the body carries the fall: tools/body-check.cjs)
  const reared = { ...prayer, crouch: 0.08, lean: -0.16, chest: [-0.28, 0, 0], neck: [-0.1, 0, 0], head: [-0.3, 0, 0], armR: [-2.3, 0, 0.35], elbowR: [-0.9, 0, 0], armL: [-2.3, 0, -0.35], elbowL: [-0.9, 0, 0], haft: [-1.75, 0, 3.14] };
  const breath = [{ t: 0.3, ...bowed, crouch: 0.1, chest: [0.45, 0, 0] }, { t: 0.72, ...bowed, chest: [0.7, 0, 0], head: [0.5, 0, 0] }];
  const throwDown = [{ t: 0.3, rel: true, lean: -0.08, chest: [-0.2, 0, 0], head: [-0.2, 0, 0], armR: [-0.6, 0, 0], armL: [-0.6, 0, 0], haft: [-0.9, 0, 0] }];
  ATTACK_POSES.wardenBow = { ease: heavy, lag: { weapon: 0.1 },
    hits: [{ windup: reared, strike: thrown, follow: prostrate, via: { windup: breath, active: throwDown, follow: sinkOn } }] };

  // The Kneeling Sweep: down on his right knee, the striker laid low out at his right like an offering, his face turned up
  // at you; still. Then swept round flat across the stones at your ankles. Jump it, or roll.
  const kneel = { crouch: 0.55, lean: 0.15, legL: [-1.1, 0, 0], kneeL: [0.45, 0, 0], legR: [0.45, 0, 0], kneeR: [1.6, 0, 0], spin: [0, -0.6, 0], chest: [0.15, -0.45, 0], neck: [-0.1, 0.35, 0], head: [-0.2, 0.5, 0],
    armR: [-0.55, 0, -0.55], elbowR: [-0.3, 0, 0], armL: [-0.75, 0, -0.25], elbowL: [-0.9, 0, 0], haft: [0.7, -1.55, 3.14] };
  const swept = { ...kneel, spin: [0, 0.75, 0], chest: [0.22, 0.5, 0], neck: [-0.1, -0.25, 0], head: [-0.2, -0.3, 0],
    armR: [-1.2, 0, 0.75], elbowR: [-0.1, 0, 0], armL: [-0.95, 0, 0.45], elbowL: [-0.4, 0, 0], haft: [0.72, 1.4, 3.14] };
  ATTACK_POSES.wardenKneel = { ease: { windup: 'inOutCubic', active: 'inOutSine', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.1 },
    hits: [{ windup: kneel, strike: swept, follow: { ...swept, spin: [0, 0.95, 0], haft: [0.72, 1.75, 3.14] }, via: {
      windup: [{ t: 0.4, ...kneel, crouch: 0.35, kneeR: [0.9, 0, 0] }],
      active: [{ t: 0.45, rel: true, spin: [0, -0.4, 0], chest: [0, -0.2, 0], haft: [0, -0.55, 0] }] } }] };

  // The Silent Glide: hands in prayer, the striker upright before him, his face level and still; he glides across the
  // stones at you without a step, then the striker falls forward from upright onto you. Parry it.
  const glidePrayer = { ...prayer, lean: -0.1, chest: [-0.12, 0, 0] };
  const glideDown = { crouch: 0.26, lean: 0.45, legL: [-0.7, 0, 0], kneeL: [0.25, 0, 0], legR: [0.5, 0, 0], chest: [0.55, 0, 0], neck: [-0.1, 0, 0], head: [-0.25, 0, 0],
    armR: [-1.65, 0, 0.1], elbowR: [-0.2, 0, 0], armL: [-1.55, 0, -0.1], elbowL: [-0.3, 0, 0], haft: [0.55, 0, 3.14] };
  ATTACK_POSES.wardenGlide = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.08 },
    hits: [{ windup: glidePrayer, strike: glideDown, follow: followOn(glidePrayer, glideDown) }] };

  // The Answering Toll: he reaches the striker up and back over his head against the great bell on his back, head bowed
  // under it, and shakes; then flings his arms wide, his head back, and every bell on him rings at once.
  const hugged = { crouch: 0.32, lean: 0.12, legL: [-0.3, 0, -0.18], legR: [0.25, 0, 0.18], chest: [0.3, 0, 0], neck: [0.25, 0, 0], head: [0.4, 0, 0],
    armR: [-2.6, 0, 0.25], elbowR: [-1.1, 0, 0], haft: [-2.2, 0.05, 3.14], armL: [-2.4, 0, -0.25], elbowL: [-1.2, 0, 0] };
  const flung = { crouch: 0.12, lean: -0.38, legL: [-0.2, 0, -0.32], legR: [0.15, 0, 0.32], chest: [-0.55, 0, 0], neck: [-0.2, 0, 0], head: [-0.4, 0, 0],
    armR: [-1.4, 0, -1.25], elbowR: [-0.1, 0, 0], haft: [-0.35, -1.45, 3.14], grip: false, armL: [-1.4, 0, 1.25], elbowL: [-0.1, 0, 0] };
  ATTACK_POSES.wardenAnswer = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.05 },
    hits: [{ windup: hugged, strike: flung, follow: followOn(hugged, flung) }, { windup: { ...hugged, crouch: 0.28 }, strike: flung, follow: followOn(hugged, flung) }] };

  // ---- woken (second phase) ----
  // The Waking (the phase opener): the striker swung out wide on his right, his head turned to it; hauled up and round
  // into his own bell, and the toll breaks out of him.
  const wide = { crouch: 0.2, lean: 0, legL: [-0.4, 0, -0.1], legR: [0.35, 0, 0.1], spin: [0, -0.6, 0], chest: [-0.1, -0.35, 0], neck: [0, -0.4, 0], head: [0, -0.6, 0.15],
    armR: [-1.5, 0, -1.3], elbowR: [-0.2, 0, 0], haft: [-0.25, -1.75, 3.14], grip: false, armL: [-0.4, 0, -0.2], elbowL: [-0.6, 0, 0] };
  const rung = { crouch: 0.3, lean: -0.08, legL: [-0.45, 0, -0.15], legR: [0.4, 0, 0.15], spin: [0, 0.35, 0], chest: [-0.05, 0.3, 0], neck: [0, 0.2, 0.2], head: [0.05, 0.25, 0.35],
    armR: [-2.1, 0, 0.75], elbowR: [-1.0, 0, 0], haft: [-1.0, 1.15, 3.14], armL: [-1.2, 0, 0.6], elbowL: [-1.3, 0, 0] };
  ATTACK_POSES.wardenWaking = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.1 },
    hits: [{ windup: wide, strike: rung, follow: followOn(wide, rung, { crouch: 0.36, head: [0.15, 0.3, 0.4] }) }] };

  // The Echo: the striker lifted level across above his head in both fists, his face turned up; driven straight down
  // into the stones before his feet. The toll runs out along the floor, and a beat later its echo comes BACK in off the
  // tower walls. Jump each ring, or roll it: whoever ran out from the first meets the second.
  const barAloft = { crouch: 0.12, lean: -0.12, legL: [-0.3, 0, -0.2], legR: [0.25, 0, 0.2], chest: [-0.3, 0, 0], neck: [-0.15, 0, 0], head: [-0.35, 0, 0],
    armR: [-2.9, 0, 0.55], elbowR: [-0.45, 0, 0], armL: [-2.9, 0, -0.55], elbowL: [-0.45, 0, 0], haft: [-0.2, 1.57, 3.14], grip: false };
  const planted = { crouch: 0.48, lean: 0.3, legL: [-0.6, 0, -0.25], kneeL: [0.6, 0, 0], legR: [0.5, 0, 0.25], kneeR: [0.6, 0, 0], chest: [0.45, 0, 0], neck: [-0.2, 0, 0], head: [-0.3, 0, 0],
    armR: [-1.0, 0, 0.3], elbowR: [-0.3, 0, 0], armL: [-1.0, 0, -0.3], elbowL: [-0.3, 0, 0], haft: [1.45, 0, 3.14] };
  const listening = { ...planted, crouch: 0.4, lean: 0.12, chest: [0.15, 0, 0], neck: [-0.25, 0.35, 0], head: [-0.25, 0.45, 0.15] };   // his head turned, listening for it to come back
  ATTACK_POSES.wardenEcho = { ease: heavy, lag: { weapon: 0.06 },
    hits: [{ windup: barAloft, strike: planted, follow: planted, via: { windup: [{ t: 0.55, rel: true, crouch: 0.05, chest: [-0.1, 0, 0], armR: [-0.1, 0, 0], armL: [-0.1, 0, 0] }], follow: sinkOn } },
      { windup: listening, strike: { ...planted, crouch: 0.5, lean: 0.36, chest: [0.55, 0, 0] }, follow: { ...planted, crouch: 0.54, lean: 0.42, chest: [0.62, 0, 0] } }] };

  // The Hundred and Eight (a temple bell's strokes): drawn back and rammed, drawn back and held (uneven: short or long),
  // rammed again; then the bow, and the fall. Parry, parry, roll.
  const redrawn = { ...drawn, crouch: 0.3, spin: [0, -0.45, 0] };
  ATTACK_POSES.wardenStrokes = { ease: { ...ram, active: 'outCubic' }, lag: { weapon: 0.04 },
    hits: [{ windup: drawn, strike: rammed, follow: followOn(drawn, rammed), via: { windup: sway.slice(2), active: shootOut } },
      { windup: redrawn, strike: rammed, follow: followOn(redrawn, rammed), via: { active: shootOut } },
      { windup: reared, strike: thrown, follow: prostrate, via: { windup: breath.slice(1), follow: sinkOn } }] };

  // The Bow from Above: crouched deep in prayer, the striker upright before his face; he leaps, and lands in the Bow's
  // fall, his whole bronze and his bell thrown down on you. Roll it.
  const coiled = { ...prayer, crouch: 0.55, lean: 0.3, legL: [-0.85, 0, 0], kneeL: [0.7, 0, 0], legR: [0.5, 0, 0], kneeR: [0.6, 0, 0], chest: [0.35, 0, 0], neck: [-0.2, 0, 0], head: [-0.3, 0, 0] };
  const aloft = { ...prayer, crouch: 0.1, lean: -0.2, legL: [-1.0, 0, 0], kneeL: [1.1, 0, 0], legR: [-0.2, 0, 0], kneeR: [1.2, 0, 0], chest: [-0.2, 0, 0], head: [-0.25, 0, 0], armR: [-2.6, 0, 0.3], armL: [-2.6, 0, -0.3], elbowR: [-0.6, 0, 0], elbowL: [-0.6, 0, 0], haft: [-1.85, 0, 3.14] };
  ATTACK_POSES.wardenFall = { ease: heavy, lag: { weapon: 0.1 },
    hits: [{ windup: aloft, strike: thrown, follow: prostrate, via: { windup: [{ t: 0.3, ...coiled }, { t: 0.5, ...coiled, crouch: 0.5 }], active: throwDown, follow: sinkOn } }] };
}

// ---- the boss -----------------------------------------------------------------------------------------------------------
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  // The toll all round him: a disc `r` m out on every side of him, too tall to jump. Roll it, or be out of reach.
  const BURST = r => ({ w: 2 * r, h: 2.4, d: 2 * r, fwd: 0, y: 1.2, round: true });   // a disc round him (pass 93)
  const LOG = { w: 1.6, h: 1.8, d: 4.6, fwd: 2.6, y: 1.2 };          // long and narrow: a thrust
  const PALM = { w: 2.4, h: 2.2, d: 2.4, fwd: 1.5, y: 1.3 };
  const BOW = { w: 3.4, h: 3.0, d: 4.2, fwd: 2.6, y: 1.0 };          // the striker and the bell on his back, thrown down
  const KNEEL = { w: 6.0, h: 0.9, d: 4.0, fwd: 1.6, y: 0.45, ground: true };   // along the stones: anyone in the air is clear
  const GLIDE = { w: 2.0, h: 3.0, d: 3.6, fwd: 2.0, y: 1.2 };
  const RING = (from, to, time) => ({ w: 1, h: 0.6, d: 1, fwd: 0, y: 0.3, ground: true, ring: { from, to, width: 1.4, time } });
  const TOLL = { ring: 3.4, crack: 2.0, dust: 18, shake: 0.16 };   // the bow's fall into the floor
  const tollSound = vel => ({ at: 'windup', t: 0, event: 'sound', sound: 'bellToll', vel });

  // ---- silent: the bell wrapped ----------------------------------------------------------------------------------------------
  // The Striking Log: drawn back level, swung out and back as long as he likes, then rammed straight out. Parry it.
  const log = { id: 'wardenLog', signal: 'blue', name: 'The Striking Log', anim: 'thrust', pose: 'wardenLog', tracking: { rate: 2.0, commit: 0.6 }, markers: glint(0),
    hits: [{ startup: 1.2, active: 0.16, follow: 0.35, hold: { at: 0.6, time: [0.2, 1.1], chance: 0.7, creep: 0.15 } }], recovery: 1.3,
    followUps: [{ attack: 'wardenPalm', if: 'near', chance: 0.3 }],
    damage: 30, heavy: true, poise: 60, knock: 10, lunge: 1.6, range: 4.6, box: LOG };
  // The Hushing Palm: the left palm raised flat before his face; driven into you. Sends you far. Parry it.
  const palm = { id: 'wardenPalm', signal: 'blue', name: 'The Hushing Palm', anim: 'shove', pose: 'wardenPalm', tracking: { rate: 2.0, commit: 0.65 }, markers: glint(0), shove: true, chance: 0.5,
    hits: [{ startup: 1.0, active: 0.16, follow: 0.3, tell: 'palm', hold: { at: 0.5, time: [0.15, 0.6], chance: 0.5 } }], recovery: 1.0,
    followUps: [{ attack: 'wardenBow', if: 'near', chance: 0.25 }],
    damage: 16, poise: 40, knock: 28, lunge: 2.2, range: 2.8, box: PALM };
  // The Bow: hands in prayer, a breath, then bowing lower and lower; the bow becomes the fall. Roll it.
  const bow = { id: 'wardenBow', signal: 'red', name: 'The Bow', anim: 'chop', pose: 'wardenBow', noParry: true, rollOnly: true, tracking: { rate: 1.8, commit: 0.55 }, chance: 0.45,
    hits: [{ startup: 1.6, active: 0.18, follow: 0.6, hold: { at: 0.7, time: [0.3, 0.9], chance: 0.6, creep: 0.2 }, impact: TOLL }], recovery: 1.6,
    damage: 56, heavy: true, poise: 90, knock: 9, lunge: 1.4, range: 3.6, box: BOW };
  // The Kneeling Sweep: down on one knee, the striker laid low at his right; swept across the stones. Jump it, or roll.
  const kneelSweep = { id: 'wardenKneel', signal: 'red', name: 'The Kneeling Sweep', anim: 'sweep', pose: 'wardenKneel', noParry: true, tracking: { rate: 2.2, commit: 0.6 }, chance: 0.4,
    hits: [{ startup: 1.15, active: 0.2, follow: 0.35 }], recovery: 1.35,
    damage: 26, poise: 50, knock: 6, lunge: 0.5, range: 3.8, box: KNEEL };
  // The Silent Glide: hands in prayer, he glides at you without a step; the striker falls forward. Parry it.
  const glide = { id: 'wardenGlide', signal: 'blue', name: 'The Silent Glide', anim: 'thrust', pose: 'wardenGlide', tracking: { rate: 2.2, commit: 0.5 }, markers: glint(0), minRange: 5, dash: { speed: 9, from: 0.45 },
    hits: [{ startup: 1.25, active: 0.16, follow: 0.35 }], recovery: 1.3, damage: 30, heavy: true, poise: 60, knock: 9, lunge: 2, range: 12, box: GLIDE };
  // The Answering Toll: never chosen; it is his answer once his bronze is full (`resonance`). Roll it, or be out of reach.
  const answer = { id: 'wardenAnswer', signal: 'red', name: 'The Answering Toll', anim: 'stomp', pose: 'wardenAnswer', when: 'resonant', noParry: true, rollOnly: true, tracking: { rate: 1.2, commit: 0.4 }, chance: 60,
    markers: [tollSound(0.5)],
    hits: [{ startup: 1.05, active: 0.2, follow: 0.62, box: BURST(3.6), impact: { ring: 4.2, crack: 0, dust: 10, shake: 0.14 } }], recovery: 1.7,
    damage: 34, heavy: true, poise: 60, knock: 14, lunge: 0, range: 3.6, box: BURST(3.6) };
  // Drinking where he can see it: the glide, sooner.
  const glidePunish = { ...JSON.parse(JSON.stringify(glide)), id: 'wardenGlidePunish', signal: 'blue', when: 'healing', minRange: 0, chance: 3,
    hits: [{ startup: 0.8, active: 0.16, follow: 0.3 }], tracking: { rate: 3, commit: 0.6 } };

  // ---- woken: the bell unwrapped -------------------------------------------------------------------------------------------
  // The Waking (the phase opener): the toll breaks out of him (roll it, or be out of reach). He cannot be hurt through it.
  const waking = { id: 'wardenWaking', signal: 'red', name: 'The Waking', anim: 'stomp', pose: 'wardenWaking', noParry: true, rollOnly: true, invulnerable: true, tracking: { rate: 1.4, commit: 0.5 }, chance: 0.1,
    markers: [tollSound(0.35)],
    hits: [{ startup: 1.5, active: 0.2, follow: 0.8, box: BURST(4.4), impact: { ring: 5.2, crack: 0, dust: 16, shake: 0.2 } }], recovery: 1.9,
    damage: 30, poise: 50, knock: 14, lunge: 0, range: 3.0, box: BURST(4.4) };
  // The Echo: the striker held level over his head, driven into the stones: the toll runs out along the floor, and its
  // echo comes back in. Jump each ring, or roll it.
  const echo = { id: 'wardenEcho', signal: 'red', name: 'The Echo', anim: 'stomp', pose: 'wardenEcho', noParry: true, tracking: { rate: 1.6, commit: 0.5 }, chance: 0.35,
    markers: [tollSound(0.45)],
    hits: [{ startup: 1.3, active: 0.3, follow: 0.45, box: RING(1.2, 9, 0.3), impact: { ring: 3.0, crack: 1.6, dust: 14, shake: 0.14 } },
           { startup: 0.6, active: 0.36, follow: 0.5, damage: 24, box: RING(9.5, 1.0, 0.36) }], recovery: 1.6,
    damage: 28, poise: 50, knock: 8, lunge: 0, range: 7, box: RING(1.2, 9, 0.3) };
  // The Hundred and Eight: rammed, drawn back and held (short or long), rammed; then the bow and the fall. Parry, parry, roll.
  const strokes = { id: 'wardenStrokes', signal: 'blue', name: 'The Hundred and Eight', anim: 'thrust', pose: 'wardenStrokes', tracking: { rate: 2.4, commit: 0.65 }, markers: glint(0, 1), chance: 0.5,
    hits: [{ startup: 1.0, active: 0.14, follow: 0.2, box: LOG },
           { startup: 0.6, active: 0.14, follow: 0.2, box: LOG, hold: { at: 0.45, time: [0.1, 0.7], chance: 0.7 } },
           { startup: 1.0, active: 0.18, follow: 0.5, noParry: true, damage: 50, box: BOW, hold: { at: 0.6, time: [0.2, 0.6], chance: 0.4, creep: 0.2 }, impact: TOLL }],
    recovery: 1.5, damage: 26, poise: 50, knock: 7, lunge: 1.2, range: 4.4, box: LOG };
  // The Bow from Above: crouched in prayer; a leap, and down in the Bow's fall. Roll it.
  const fall = { id: 'wardenFall', signal: 'red', name: 'The Bow from Above', anim: 'overhead', pose: 'wardenFall', tracking: { rate: 2.4, commit: 0.45 }, rollOnly: true, noParry: true, minRange: 4, chance: 0.45,
    hits: [{ startup: 1.2, active: 0.16, follow: 0.5, leap: { from: 0.5, max: 14, short: 1.0 }, impact: { ring: 3.6, crack: 2.0, dust: 18, shake: 0.16 } }], recovery: 1.5,
    damage: 52, heavy: true, poise: 90, knock: 9, lunge: 0, range: 14, box: BOW };
  // Woken, his answer rings twice.
  const answerTwice = { ...JSON.parse(JSON.stringify(answer)), id: 'wardenAnswerTwice', signal: 'red', name: 'The Answering Peal',
    hits: [{ startup: 0.95, active: 0.2, follow: 0.42, box: BURST(3.6), impact: { ring: 4.2, crack: 0, dust: 10, shake: 0.14 } },
           { startup: 0.85, active: 0.2, follow: 0.62, box: BURST(4.0), impact: { ring: 4.8, crack: 0, dust: 10, shake: 0.14 } }] };

  // His bronze hums under your blows: `light` a blow, `heavy` one of the `breakers`; after `delay` s with none it fades at
  // `decay` a second. Full (`max`), his `when: 'resonant'` answer is due; for `rest` s after it starts blows do not fill it.
  const RESONANCE = { max: 6, light: 1, heavy: 2, breakers: ['heavy', 'jumpHeavy'], delay: 1.2, decay: 3, rest: 5 };

  const WARDEN = {
    id: 'bellWarden', model: 'bellWarden', name: 'Bell Warden',
    description: 'A bronze monk who keeps the tower bell, and it rings when you strike him. Land too many blows and he gives the ringing back as a toll all round him: strike two or three times, then step away. Parry his striker and his palm; roll his bow, and jump his kneeling sweep. Woken, the toll he strikes into the floor comes back.',
    scale: 2.5, bulk: 1.15, radius: 1.05, lean: 1.3,   // (pass 328: bulk 1.3 -> 1.15 with the long legs)
      // (pass 398) lean: his arms and striker stand 0.9-1.7 m past his body in the exchange (tools/glitch-sweep.cjs --zone=hf-warden,
      // `figure past body`): the rolling player pressed into him. A Story fight's only (js/enemy.js bodyAhead): Rush stays as tuned
    frameTop: 1.55,   // (pass 381) his bell's frame stands 1.54x his height: the lock camera keeps it under the boss bar (CONFIG.lock.top)
      // (pass 320) drawn 2.5x: he towers (judge: squat at 2.2)
    color: 0x3a4a40, weapon: 'bell', idle: 'sway',
    visual: { skin: 0x4a5a50, skinMetal: 0.35, metal: 0.35, roughness: 0.55, rim: 0.8 },   // blackened verdigris bronze
    hp: 2600, poise: 220, speed: 1.9, turnRate: 2.6, trackRate: 1.2, approach: 0.6, kite: 0.15,
    cooldown: [1.34, 2.69], flinchTime: 0, staggerTime: 1.5, parriedTime: 2.0,
    // As a Finishing Blow's cuts open (js/finisher.js): hunched over and stunned, the striker propped on the floor ahead of him.
    brokenPose: { crouch: 0.3, lean: 0.25, chest: [0.3, 0, 0], neck: [0.2, 0, 0], head: [0.3, 0, 0], armR: [-1.15, 0, 0.1], elbowR: [-0.3, 0, 0], armL: [-0.3, 0, 0.25], elbowL: [-0.5, 0, 0] },
    defaultPhases: ['silent', 'woken'],
    phases: {
      silent: { hp: 2600, resonance: RESONANCE,
        attacks: ['wardenLog', 'wardenPalm', 'wardenBow', 'wardenKneel', 'wardenGlide', 'wardenAnswer', 'wardenGlidePunish'] },
      // At half his strength he rings himself awake: the wraps fall from the bell, its crack lights, and his bronze fills faster.
      woken: { at: 0.5, name: 'The Bell Warden, Woken', opener: 'wardenWaking', conceal: ['muffle'], reveal: ['toll'],
        revealBurst: { color: 0xb8ffd0, count: 40, speed: 6 },
        resonance: { ...RESONANCE, max: 4, decay: 2.5 },
        cooldown: [1.1, 2.2], approach: 0.75, kite: 0.05, speed: 2.1, trackRate: 1.5,
        attacks: ['wardenWaking', 'wardenLog', 'wardenPalm', 'wardenBow', 'wardenKneel', 'wardenEcho', 'wardenStrokes', 'wardenFall',
                  'wardenAnswerTwice', 'wardenGlidePunish'] },
    },
    attacks: [log, palm, bow, kneelSweep, glide, answer, glidePunish, waking, echo, strokes, fall, answerTwice],
  };
  ENEMY_DEFS.push(WARDEN); ENEMY_BY_ID[WARDEN.id] = WARDEN;
}

