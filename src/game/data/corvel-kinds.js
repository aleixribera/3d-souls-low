// Moved from js/data/corvel-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
import { ATTACK_POSES } from './attack-poses.js';
// ============================================================================
// Corvel's foes for freeflow (pass 413; docs/story/corvel-foes-freeflow.md; docs/combat-freeflow.md "Corvel's foes,
// reworked", Aleix 2026-12-05: "Make sure the enemies in Corvel get reworked too, especially the door shield, I hate that
// enemy"). Two new kinds, each its own Blender figure (tools/blender/cv_*.py on tools/blender/hookrock_kit.py, packed in
// js/baked/corvel-kinds.js). Placed in Corvel's fights (js/levels/corvel-foes.js) by pass 426.
//   Dock Thug       the island's crowd foe: one of Brann's dock hands turned looter, met five and ten at a time. Stocky,
//                   a head under the Harpooner, a striped jersey and a belaying pin. Down in four strikes; a small hit; waits his turn.
//                   Pin Swing and Pin Jab (blue: counter), Tackle (red: dodge it, or vault him as he comes).
//   Anchor Hauler   the door Brute's replacement: a giant swinging a ship's anchor, no shield, his front open. Crowd blows
//                   don't stagger him; the stun does at once, a counter puts him down, a vault to his back leaves him
//                   turning slowly while you strike. Anchor Swing and Shoulder Barge (blue: counter; the barge bowls over
//                   his own crew in the way), Anchor Sweep (red, low: jump it), Drop Anchor (red: dodge or vault; the
//                   flukes bite the planks and he stands there hauling it free, 2.2 s, the fight's big opening).
// Signals: until freeflow's signal fields land (pass 408), blue is the current parry glint (`markers`) and red is
// `noParry` (with `rollOnly` where a jump won't clear it). Pace: a crowd blow's wind-up 0.5-0.75 s, the Hauler's
// 0.7-1.2 s; nothing under 0.45 s (tests/corvel-kinds.cjs).
{
  const flat = (tex, tint, decay = 0) => ({ tex, tint, decay });
  const parts = (prefix, bonesOf) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const anim = { attackMul: 1, idle: { breathRate: 1.5, breath: 0.03, headDrift: 0.12, sway: 0.04, twitch: 0.15 },
    walk: { twist: 0.2, roll: 0.08, headNod: 0.07, elbow: 0.45, drag: 0 }, flinch: { head: 1, chest: 1, arms: 1 }, death: { buckle: 1, slump: 1 } };
  const soft = { chest: 0.3, neck: 0.1, armL: 0.15, armR: 0.15, elbowL: 0.12, elbowR: 0.12, legL: 0.15, legR: 0.15, kneeL: 0.12, kneeR: 0.12 };
  // Brann's own fills, as his crew's (js/data/corvel-crew.js CREW): his red, his gold, his black, flat
  const RED = { tex: 'abbeyLinen', tint: 0xd8402a, decay: 0 }, GOLD = { tex: 'wornGilt', tint: 0xf2c45a, decay: 0 };
  const EYE = flat('archerCanvas', 0xffffff), DARK = { tex: 'ashSoot', tint: 0x1a100c, decay: 0.2 }, TEETH = flat('abbeyLinen', 0xf0e8d0);
  const BOOTS = flat('ashSoot', 0x1a120e);

  // ---- the figures (postures as tools/blender/cv_*.py POST) ---------------------------------------------------------
  MODEL_DEFS.cvThug = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.33, torsoW: 0.24, torsoD: 0.2, armR: 0.07, legR: 0.11, headR: 0.15, handR: 0.07, footLen: 0.3 },
    posture: { chest: [0.22, 0, 0], neck: [0.05, 0, 0], head: [-0.22, 0, 0], armL: [-0.75, 0, -0.35], armR: [-0.35, 0, 0.3], elbowL: [-1.35, 0, 0], elbowR: [-1.0, 0, 0],
      legL: [-0.35, 0, 0.16], legR: [-0.1, 0, -0.16], kneeL: [0.45, 0, 0], kneeR: [0.3, 0, 0] },
    materials: { skin: { tex: 'paleSkin', tint: 0xd89068, decay: 0.15 }, eye: EYE, dark: DARK, teeth: TEETH, stubble: flat('ashSoot', 0x3a2418, 0.1),
      cap: flat('ashSoot', 0x1c2029), red: RED, stripe: flat('abbeyLinen', 0xf4ecd8), canvas: flat('crackedLeather', 0x9a8058, 0.15), sash: GOLD,
      boots: BOOTS, wood: flat('paviseWood', 0xa86a34, 0.15), rope: flat('crackedLeather', 0x5a3418, 0.15) },
    body: nobody,
    parts: parts('cvthug:', { head: ['skin', 'eye', 'dark', 'teeth', 'stubble', 'cap'], neck: ['skin'], chest: ['red', 'stripe'], spin: ['canvas', 'sash'],
      armL: ['red', 'stripe'], armR: ['red', 'stripe'], elbowL: ['red', 'skin'], elbowR: ['red', 'skin'], legL: ['canvas'], legR: ['canvas'],
      kneeL: ['canvas', 'boots'], kneeR: ['canvas', 'boots'], weapon: ['wood', 'rope'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'wood', size: 0.5, along: 0.9 }, anim,
    // a crowd of them isn't one copied model: a placement's `variant` picks a look (js/bodykit.js resolveVariant)
    looks: {
      navy: { stripe: flat('abbeyLinen', 0x24305a), cap: flat('abbeyLinen', 0xc8301c), skin: { tex: 'paleSkin', tint: 0x9a5e3c, decay: 0.15 }, canvas: flat('crackedLeather', 0x6a5a48, 0.15) },
      faded: { red: flat('abbeyLinen', 0xe8dcc0, 0.2), stripe: flat('abbeyLinen', 0xc8301c), cap: flat('crackedLeather', 0x6a4a2a, 0.1), stubble: flat('ashSoot', 0x8a4a20, 0.1) },
    },
  };
  MODEL_DEFS.cvHauler = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.5, torsoW: 0.38, torsoD: 0.3, armR: 0.13, legR: 0.16, headR: 0.15, handR: 0.12, footLen: 0.36 },
    limbs: { armL: { len: 1.12 }, armR: { len: 1.12 } },
    posture: { chest: [0.3, 0, 0], neck: [0.1, 0, 0], head: [-0.35, 0, 0], armL: [-0.15, 0, -0.18], armR: [-0.3, 0, 0.3], elbowL: [-0.35, 0, 0], elbowR: [-0.3, 0, 0],
      legL: [-0.2, 0, 0.12], legR: [0.05, 0, -0.12], kneeL: [0.3, 0, 0], kneeR: [0.15, 0, 0] },
    materials: { skin: { tex: 'paleSkin', tint: 0xb87850, decay: 0.15 }, eye: EYE, dark: DARK, teeth: TEETH, beard: { tex: 'margitFur', tint: 0xe8782a, decay: 0.05, value: 1.2 },
      red: RED, brass: { tex: 'wornGilt', tint: 0xf2b040, decay: 0, rim: 0.4 }, iron: { tex: 'ashSoot', tint: 0x4a505c, decay: 0.05, steel: true, rim: 0.7 },
      apron: flat('crackedLeather', 0x16181c, 0.1), trousers: flat('abbeyLinen', 0x8a1c14, 0.15), sash: GOLD, boots: BOOTS, stock: flat('abbeyLinen', 0xc8301c, 0.1) },
    body: nobody,
    parts: parts('cvhaul:', { head: ['skin', 'eye', 'dark', 'teeth', 'red', 'beard', 'brass'], neck: ['skin'], chest: ['skin', 'iron'], spin: ['trousers', 'apron', 'brass', 'sash'],
      armL: ['skin'], armR: ['skin'], elbowL: ['skin', 'iron'], elbowR: ['skin', 'iron'], legL: ['trousers'], legR: ['trousers'],
      kneeL: ['trousers', 'boots'], kneeR: ['trousers', 'boots'], weapon: ['iron', 'stock'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.8, along: 0.95 },
    anim: { ...anim, idle: { ...anim.idle, sway: 0.03, twitch: 0.05 }, walk: { ...anim.walk, twist: 0.12, roll: 0.12, elbow: 0.2 } },
  };

  // ---- their wind-ups and blows (added to each figure's posture) -----------------------------------------------------
  const E4 = { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' };
  // The Hauler's anchor hangs down his right forearm's line, so the arm's angle is the anchor's.
  // Anchor Sweep: coiled low to his right, the anchor trailing behind (the tell), then swung flat through your shins.
  const coil = { crouch: 0.32, lean: 0.12, spin: [0, -0.9, 0], chest: [0.1, -0.35, 0], neck: [0, 0.3, 0], armR: [0.35, 0, 1.0], elbowR: [-0.15, 0, 0], armL: [-0.6, 0, -0.5], elbowL: [-0.4, 0, 0] };
  const flung = { crouch: 0.36, lean: 0.25, spin: [0, 0.95, 0], chest: [0.2, 0.45, 0], neck: [0, -0.3, 0], armR: [-0.75, 0, -0.95], elbowR: [-0.05, 0, 0], armL: [0.2, 0, -0.4], elbowL: [-0.3, 0, 0] };
  ATTACK_POSES.anchorSweep = { ease: { ...E4, active: 'linear' }, lag: { weapon: 0.08 }, hits: [{ windup: coil, strike: flung, follow: { ...flung, spin: [0, 1.15, 0] } }] };
  // Drop Anchor: hoisted high over his head in both fists (the tell), then brought down flukes-first into the planks and
  // held there: he hauls it free through the long recovery.
  const hoist = { crouch: 0.1, lean: -0.25, chest: [-0.3, 0, 0], neck: [-0.15, 0, 0], armR: [-2.9, 0, 0.25], elbowR: [-0.45, 0, 0], armL: [-2.7, 0, -0.35], elbowL: [-0.6, 0, 0] };
  const planted = { crouch: 0.34, lean: 0.25, chest: [0.12, 0, 0], neck: [-0.1, 0, 0], armR: [-1.05, 0, 0.05], elbowR: [-0.05, 0, 0], armL: [-0.95, 0, -0.1], elbowL: [-0.1, 0, 0] };
  ATTACK_POSES.anchorDrop = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: hoist, strike: planted, follow: { ...planted, lean: 0.3, crouch: 0.38 } }] };
  // Anchor Swing: the anchor brought round from his right at your side, waist high.
  const back = { crouch: 0.15, spin: [0, -0.7, 0], chest: [0, -0.3, 0], armR: [-0.9, 0, 1.1], elbowR: [-0.5, 0, 0], armL: [-0.4, 0, -0.3] };
  const across = { crouch: 0.2, lean: 0.2, spin: [0, 0.7, 0], chest: [0.1, 0.35, 0], armR: [-1.3, 0, -0.8], elbowR: [-0.1, 0, 0], armL: [-0.2, 0, -0.3] };
  ATTACK_POSES.anchorSwing = { ease: E4, lag: { weapon: 0.06 }, hits: [{ windup: back, strike: across }] };

  // ---- the foes ---------------------------------------------------------------------------------------------------
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  // (pass 426) `crowdFoe`: the Story's floor on a foe's bar and poise (CONFIG.storyRun.foes minHp, minPoise) skips him
  const THUG = { id: 'cvThug', model: 'cvThug', name: 'Dock Thug', noRepeat: 1, crowdFoe: true,
    description: 'One of Brann\'s dock hands turned looter. Quick to beat; counter his swing, dodge his tackle.',
    scale: 1.4, bulk: 1.05, radius: 0.52, bodyRadius: 0.74, front: 0.3, lean: 0.35, color: 0xd8402a, weapon: 'club', idle: 'twitch',
    hp: 120, poise: 18, speed: 3.6,   // (pass 426) 45 to 120: the player's strikes do 42-56, so four of them (Aleix's note 3), not one
    turnRate: 5, trackRate: 3, approach: 0.4, kite: 0, cooldown: [1.4, 2.6],
    flinchTime: 0.3, staggerTime: 1.2, parriedTime: 1.5,
    // a pack: thugs fighting together spread round you instead of queueing on one side
    moves: { approach: { style: 'walk' }, pack: { weight: 0.4 } },
    attacks: [
      { id: 'thugSwing', signal: 'blue', name: 'Pin Swing', anim: 'sweep', pose: 'hollowSwing', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.6, active: 0.12, follow: 0.16 }], recovery: 0.7, damage: 6, poise: 15, knock: 3, lunge: 1.4, range: 1.8, box: { w: 1.6, h: 1.0, d: 1.5, fwd: 1.0, y: 1.0 } },
      { id: 'thugJab', signal: 'blue', name: 'Pin Jab', anim: 'stab', pose: 'enemyStab', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0), chance: 0.8,
        hits: [{ startup: 0.5, active: 0.1, follow: 0.12 }], recovery: 0.6, damage: 5, poise: 12, knock: 2, lunge: 1.6, range: 1.8, box: { w: 0.9, h: 1.0, d: 1.6, fwd: 1.0, y: 1.0 } },
      // red: he runs at you shoulder first from a few metres; dodge it, or vault him as he comes
      { id: 'thugTackle', signal: 'red', name: 'Tackle', anim: 'bash', pose: 'doorCharge', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 3, chance: 0.45,
        dash: { speed: 8, from: 0.4 }, hits: [{ startup: 0.75, active: 0.16, follow: 0.2 }], recovery: 0.9,
        damage: 7, poise: 30, knock: 8, lunge: 2.5, range: 7, box: { w: 1.2, h: 1.6, d: 1.4, fwd: 0.9, y: 0.9 } },
    ] };
  const HAULER = { id: 'cvHauler', model: 'cvHauler', name: 'Anchor Hauler', noRepeat: 1,
    description: 'A giant of Brann\'s crew with a ship\'s anchor. Jump the sweep, dodge the drop and strike while he hauls it free.',
    // slow to turn (turnRate): a vault to his back leaves him a long moment turning while you strike; crowd blows don't
    // stagger him (poise, flinchTime 0), a counter does (parriedTime)
    scale: 1.6, bulk: 1.5, radius: 0.64, bodyRadius: 0.95, front: 0.35, lean: 0.4, reel: 0.8, color: 0xe8782a, weapon: 'club', idle: 'still',
    hp: 150, poise: 200, speed: 2.3,   // (pass 426, judges 0/3 'still standing after two and a half minutes') 240 to 150: one opening, a counter or the stuck anchor, nearly ends him
    turnRate: 1.8, trackRate: 1.2, approach: 0.4, kite: 0, cooldown: [1.3, 2.0],
    flinchTime: 0, staggerTime: 1.6, parriedTime: 2.6, stun: { time: 1.6 },   // (pass 426) the stun staggers him at once
    moves: { approach: { style: 'stalk', speed: 0.8, burst: 1.4 } },
    attacks: [
      { id: 'haulSwing', signal: 'blue', name: 'Anchor Swing', anim: 'sweep', pose: 'anchorSwing', tracking: { rate: 2.2, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 0.75, active: 0.16, follow: 0.2 }], recovery: 0.9, damage: 16, poise: 40, knock: 6, lunge: 1.0, range: 3.0, box: { w: 3.0, h: 1.4, d: 2.6, fwd: 1.4, y: 1.0 } },
      // blue, from afar: shoulder first; anything of his own crew in the way is bowled over
      { id: 'haulBarge', signal: 'blue', name: 'Shoulder Barge', anim: 'bash', pose: 'doorCharge', tracking: { rate: 2.0, commit: 0.5 }, markers: glint(0), minRange: 4, chance: 0.8,
        dash: { speed: 8, from: 0.45 }, trample: { damage: 20, knock: 12, poise: 200, reach: 0.8 },
        hits: [{ startup: 0.9, active: 0.16, follow: 0.25 }], recovery: 1.0, damage: 18, poise: 50, knock: 10, lunge: 3, range: 9, box: { w: 1.7, h: 2.0, d: 1.6, fwd: 1.2, y: 1.1 } },
      // red, low: jump it (it clears a jump: low box)
      { id: 'haulSweep', signal: 'red', name: 'Anchor Sweep', anim: 'sweep', pose: 'anchorSweep', noParry: true, tracking: { rate: 1.8, commit: 0.55 }, chance: 0.9,
        // shin high (top 0.5 m; y is the box's middle): a jump's feet clear it for about 0.4 s, the blow live 0.18 s of that
        hits: [{ startup: 1.0, active: 0.18, follow: 0.2 }], recovery: 1.2, damage: 20, poise: 45, knock: 6, lunge: 0.5, range: 3.4, box: { w: 5.0, h: 0.5, d: 3.4, fwd: 1.5, y: 0.25 } },
      // red: dodge or vault; the flukes bite the planks and he hauls them free (the long recovery: the big opening)
      { id: 'haulDrop', signal: 'red', name: 'Drop Anchor', anim: 'overhead', pose: 'anchorDrop', noParry: true, rollOnly: true, tracking: { rate: 1.8, commit: 0.5 }, chance: 0.8,
        hits: [{ startup: 1.2, active: 0.14, follow: 0.4 }], recovery: 2.2, damage: 30, heavy: true, poise: 60, knock: 7, lunge: 1.0, range: 3.2,
        box: { w: 1.8, h: 2.2, d: 2.8, fwd: 1.8, y: 0.9 }, impact: { ring: 2.2, crack: 1.2, dust: 14, shake: 0.08 } },
    ] };
  for (const d of [THUG, HAULER]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

