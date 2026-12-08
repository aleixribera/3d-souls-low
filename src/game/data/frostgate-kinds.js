// Moved from js/data/frostgate-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
// ============================================================================
// Frostgate's own foes (pass 431; docs/story/frostgate-progress.md "Foes"): the navy's drill as foes (js/drill.js).
//   Marine      the crowd foe: a navy coat, white cross-belts, a round shield and a cutlass. In his rank his shield
//               turns blows on the line's front and he strikes only on the call, with the rank's volley in turn: the
//               Present (cutlasses thrust together: counter) and the Shield Rush (the line runs in behind its shields:
//               dodge or vault). His rank broken (its drummer down) he is a weak loose foe: Cutlass Cut (counter).
//   Drummer     a rank's caller: a boy sailor with a snare drum, who keeps behind his line beating its count. Weak, quick
//               to fall, hard to reach. Drumstick (counter).
//   Skater      the mover, on the frozen harbour and moat: a marine on blades who darts side to side in long fast
//               zig-zags (`moves.approach: dart`, `flank`). Blade Pass (counter), the Ice Slide (feet first along the
//               ice: jump it or dodge).
//   Drum Major  the miniboss: a giant with a bass drum on his chest and a long mace, the caller of the ravelin's rank;
//               its beat quickens as he weakens (`drill.quicken`). Mace Swing (counter), Double Beat (counter the
//               second), the Drum Stomp (the ground rings round him: jump or dodge).
// Every attack signals blue (counter it) or red (dodge or jump it). None backs off (VISION note 12).
{
  // ---- the figures (tools/blender/fg_*.py on tools/blender/frostgate_kit.py, packed in js/baked/frostgate-foes.js) ----
  const flat = (tex, tint, decay = 0, o = {}) => ({ tex, tint, decay, ...o });
  const parts = (prefix, bonesOf) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const anim = { attackMul: 1, idle: { breathRate: 1.0, breath: 0.02, headDrift: 0.04, sway: 0.015, twitch: 0.03 },
    walk: { twist: 0.1, roll: 0.03, headNod: 0.04, elbow: 0.25, drag: 0 }, flinch: { head: 1, chest: 1, arms: 0.6 }, death: { buckle: 1, slump: 1 } };
  const soft = { chest: 0.2, neck: 0.1, armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1, legL: 0.12, legR: 0.12, kneeL: 0.1, kneeR: 0.1 };
  // The navy in a low winter sun (the King's Blade's colours: night navy, old blood red, brass), a warm rim off the snow.
  const SUN = { rim: 1.1, rimColor: 0xffe8c8 };
  const NAVY = { coat: flat('ashSoot', 0x24348a, 0.12), red: flat('rottenCloth', 0xb02020, 0.1, { lift: 0.2 }), belt: flat('abbeyLinen', 0xf4f4ee, 0.05, { lift: 0.3 }),
    brass: { tex: 'bellBronze', tint: 0xe8b850, decay: 0.2, rim: 0.4 }, skin: flat('paleSkin', 0xf0b890, 0.15, { lift: 0.2 }), eye: { tex: 'abbeyLinen', tint: 0xffffff, decay: 0 },
    dark: flat('ashSoot', 0x101014, 0.1), trousers: flat('ashSoot', 0x161a30, 0.1), boots: flat('ashSoot', 0x141214, 0), hat: flat('ashSoot', 0x14161e, 0.05, { rim: 0.3 }),
    steel: { tex: 'abbeyLinen', tint: 0xc8d0dc, decay: 0, rim: 0.8 }, wood: flat('paviseWood', 0x8a5a30, 0.3) };
  const BODY = { shoulderX: 0.3, torsoW: 0.2, torsoD: 0.15, armR: 0.055, legR: 0.07, headR: 0.13, handR: 0.055, footLen: 0.26 };
  MODEL_DEFS.fgMarine = { ...SUN, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: BODY, limbs: { armL: { len: 1.05 }, armR: { len: 1.05 } },
    posture: { armL: [-0.5, 0, -0.1], elbowL: [-1.2, 0, 0], armR: [-0.2, 0, 0.12], elbowR: [-0.5, 0, 0] },
    materials: { ...NAVY, shield: flat('ashSoot', 0x2a48b8, 0.15, { rim: 0.4 }), plume: flat('rottenCloth', 0xd02a20, 0.05, { lift: 0.3 }) }, body: nobody,
    parts: parts('fgmarine:', { armL: ['coat'], armR: ['coat'], chest: ['belt', 'brass', 'coat', 'red'], elbowL: ['belt', 'brass', 'coat', 'red', 'shield', 'skin'], elbowR: ['coat', 'red', 'skin'],
      head: ['brass', 'dark', 'eye', 'hat', 'plume', 'skin'], kneeL: ['boots'], kneeR: ['boots'], legL: ['trousers'], legR: ['trousers'], neck: ['skin'], spin: ['coat'], weapon: ['brass', 'steel'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.44, take: 0.6, width: 0.12 }, weapon: null, eyes: null, edgeTell: { slot: 'steel', size: 0.4, along: 0.8 },
    guardArm: { armL: [-0.85, 0, -0.12], elbowL: [-0.9, 0, 0] }, shieldTell: { bone: 'elbowL', at: [0, -0.2, 0.12] }, anim };
  MODEL_DEFS.fgDrummer = { ...SUN, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: { ...BODY, shoulderX: 0.27, headR: 0.145 }, limbs: { armL: { len: 1.0 }, armR: { len: 1.0 } },
    posture: { armL: [-0.6, 0, -0.25], elbowL: [-1.3, 0, 0], armR: [-0.6, 0, 0.25], elbowR: [-1.3, 0, 0], head: [-0.08, 0, 0] },
    materials: { ...NAVY, cap: flat('abbeyLinen', 0xf4f4ee, 0.05, { lift: 0.3 }), drum: flat('rottenCloth', 0xc8241c, 0.05, { lift: 0.4 }) }, body: nobody,
    parts: parts('fgdrum:', { armL: ['coat'], armR: ['coat'], chest: ['belt', 'brass', 'coat', 'red'], elbowL: ['coat', 'red', 'skin', 'wood'], elbowR: ['coat', 'red', 'skin'],
      head: ['cap', 'dark', 'eye', 'hat', 'skin'], kneeL: ['boots'], kneeR: ['boots'], legL: ['trousers'], legR: ['trousers'], neck: ['skin'], spin: ['belt', 'coat', 'drum'], weapon: ['wood'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.44, take: 0.6, width: 0.12 }, weapon: null, eyes: null, edgeTell: { slot: 'wood', size: 0.3, along: 0.9 }, anim };
  MODEL_DEFS.fgSkater = { ...SUN, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: { ...BODY, shoulderX: 0.28 }, limbs: { armL: { len: 1.05 }, armR: { len: 1.05 } },
    posture: { chest: [0.25, 0, 0], head: [-0.2, 0, 0], armL: [0.3, 0, -0.5], elbowL: [-0.4, 0, 0], armR: [-0.5, 0, 0.3], elbowR: [-0.6, 0, 0] },
    materials: { ...NAVY, knit: flat('rottenCloth', 0x2a3a9a, 0.1), scarf: flat('rottenCloth', 0xd02a20, 0.05, { lift: 0.3 }) }, body: nobody,
    parts: parts('fgskate:', { armL: ['coat'], armR: ['coat'], chest: ['belt', 'brass', 'coat', 'red', 'scarf'], elbowL: ['coat', 'red', 'skin'], elbowR: ['coat', 'red', 'skin'],
      head: ['belt', 'dark', 'eye', 'knit', 'skin'], kneeL: ['boots', 'steel'], kneeR: ['boots', 'steel'], legL: ['trousers'], legR: ['trousers'], neck: ['skin'], spin: ['coat'], weapon: ['brass', 'steel'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.44, take: 0.6, width: 0.12 }, weapon: null, eyes: null, edgeTell: { slot: 'steel', size: 0.4, along: 0.8 }, anim };
  MODEL_DEFS.fgDrumMajor = { ...SUN, faction: 'ashen', budget: 'boss', fit: 1.0, proportions: { ...BODY, shoulderX: 0.4, torsoW: 0.3, torsoD: 0.24, armR: 0.08, legR: 0.1 },
    limbs: { armL: { len: 1.15 }, armR: { len: 1.15 } },
    posture: { armL: [-0.35, 0, -0.35], elbowL: [-1.0, 0, 0], armR: [-0.15, 0, 0.2], elbowR: [-0.6, 0, 0] },
    materials: { ...NAVY, drum: flat('rottenCloth', 0xc8241c, 0.05, { lift: 0.4 }), gold: { tex: 'bellBronze', tint: 0xf2c860, decay: 0.15, rim: 0.5 },
      fur: flat('ashSoot', 0x0e0e14, 0.05, { rim: 0.4 }), hair: flat('ashSoot', 0x4a2a14, 0.1) }, body: nobody,
    parts: parts('fgmajor:', { armL: ['coat'], armR: ['coat'], chest: ['belt', 'brass', 'coat', 'drum', 'gold', 'red'], elbowL: ['coat', 'red', 'skin'], elbowR: ['coat', 'red', 'skin'],
      head: ['dark', 'eye', 'fur', 'gold', 'hair', 'skin'], kneeL: ['boots'], kneeR: ['boots'], legL: ['trousers'], legR: ['trousers'], neck: ['skin'], spin: ['coat'], weapon: ['dark', 'gold'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.44, take: 0.6, width: 0.2 }, weapon: null, eyes: null, edgeTell: { slot: 'gold', size: 0.6, along: 1 }, anim };

  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const foe = { flinchTime: 0.3, staggerTime: 1.2, parriedTime: 1.5, noRepeat: 1 };

  const MARINE = { ...foe, id: 'fgMarine', model: 'fgMarine', name: 'Marine', crowdFoe: true,
    description: 'A marine of the King\'s navy, in step with his rank. Get round its shields, answer its call, or take down its drummer.',
    scale: 1.4, bulk: 1.05, radius: 0.6, bodyRadius: 0.95, front: 0.9, lean: 0.9, reel: 1.0, color: 0x1a2a78, weapon: 'club', idle: 'still',
    hp: 120, poise: 18, speed: 3.4, turnRate: 4, trackRate: 3, approach: 0.4, kite: 0, cooldown: [1.4, 2.4],
    // the shield wall: a blow on his front is turned while his rank stands (js/drill.js holds); the stun breaks it
    guard: { arc: 1.1, damageMul: 0.15, knockMul: 0.2, lowerReach: 0.4, breakers: [] },
    drill: { role: 'rank', volleys: ['mrPresent', 'mrRush'] },
    moves: { approach: { style: 'walk' }, pack: { weight: 0.4 } },
    attacks: [
      { id: 'mrCut', signal: 'blue', name: 'Cutlass Cut', anim: 'sweep', pose: 'hollowSwing', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.6, active: 0.12, follow: 0.16 }], recovery: 0.7, damage: 6, poise: 15, knock: 3, lunge: 1.4, range: 1.9, box: { w: 1.6, h: 1.0, d: 1.5, fwd: 1.0, y: 1.0 } },
      // the call's volleys, ordered by the rank's caller (when: 'volley'): one tell for the whole line
      { id: 'mrPresent', signal: 'blue', name: 'Present.', anim: 'stab', pose: 'enemyStab', when: 'volley', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.55, active: 0.12, follow: 0.16 }], recovery: 0.8, damage: 7, poise: 15, knock: 3, lunge: 3.0, range: 5.0, box: { w: 1.0, h: 1.0, d: 2.0, fwd: 1.1, y: 1.0 } },
      { id: 'mrRush', signal: 'red', name: 'Shield Rush', anim: 'bash', pose: 'doorCharge', when: 'volley', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 },
        dash: { speed: 8, from: 0.45 }, hits: [{ startup: 0.75, active: 0.16, follow: 0.2 }], recovery: 1.0,
        damage: 8, poise: 30, knock: 7, lunge: 2.5, range: 6.5, box: { w: 1.4, h: 1.6, d: 1.4, fwd: 0.9, y: 0.9 } },
    ] };
  const DRUMMER = { ...foe, id: 'fgDrummer', model: 'fgDrummer', name: 'Drummer', crowdFoe: true,
    description: 'A boy sailor beating his rank\'s count. Down him and the rank falls apart.',
    scale: 1.15, bulk: 0.9, radius: 0.45, bodyRadius: 0.62, front: 0.25, lean: 0.3, color: 0x8a1818, weapon: 'club', idle: 'twitch',
    hp: 70, poise: 10, speed: 3.8, turnRate: 6, trackRate: 3.4, approach: 0.5, kite: 0, cooldown: [1.2, 2.0],
    drill: { role: 'caller' },
    attacks: [
      { id: 'dmStick', signal: 'blue', name: 'Drumstick', anim: 'stab', pose: 'enemyStab', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.1, follow: 0.12 }], recovery: 0.6, damage: 4, poise: 10, knock: 2, lunge: 1.4, range: 1.6, box: { w: 0.9, h: 1.0, d: 1.4, fwd: 0.9, y: 0.9 } },
    ] };
  const SKATER = { ...foe, id: 'fgSkater', model: 'fgSkater', name: 'Skater', crowdFoe: true,
    description: 'A marine on blades, across the ice side to side. Counter his pass; jump or dodge his slide.',
    scale: 1.35, bulk: 0.95, radius: 0.5, bodyRadius: 0.7, front: 0.3, lean: 0.45, color: 0x2a3a90, weapon: 'club', idle: 'twitch',
    hp: 150, poise: 30, speed: 4.2, turnRate: 6, trackRate: 3.4, approach: 0.5, kite: 0, cooldown: [1.2, 2.0],
    // the mover: long fast zig-zags across the ice, working round to your side
    moves: { approach: { style: 'dart', speed: 10, time: 0.35, rest: [0.3, 0.7], side: 0.9 }, flank: { at: Math.PI / 2, weight: 0.6 } },
    attacks: [
      { id: 'skPass', signal: 'blue', name: 'Blade Pass', anim: 'sweep', pose: 'hollowSwing', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.12, follow: 0.16 }], recovery: 0.7, damage: 9, poise: 18, knock: 3, lunge: 2.4, range: 3.0, box: { w: 1.6, h: 1.0, d: 1.6, fwd: 1.0, y: 1.0 } },
      // low along the ice, feet first: jump it (a low box) or dodge
      { id: 'skSlide', signal: 'red', name: 'Ice Slide', anim: 'sweep', pose: 'doorCharge', noParry: true, rollOnly: true, tracking: { rate: 2.6, commit: 0.5 }, minRange: 3, chance: 0.7,
        dash: { speed: 11, from: 0.45 }, hits: [{ startup: 0.7, active: 0.2, follow: 0.25 }], recovery: 1.0,
        damage: 10, poise: 30, knock: 6, lunge: 3, range: 8, box: { w: 1.4, h: 0.5, d: 1.6, fwd: 0.9, y: 0.25 } },
    ] };
  const MAJOR = { ...foe, id: 'fgDrumMajor', model: 'fgDrumMajor', name: 'the Drum Major', duel: true,
    description: 'The giant who beats the fort\'s drill. His rank marches to him, quicker as he weakens. Jump his stomp; counter his mace.',
    scale: 1.7, bulk: 1.5, radius: 0.85, bodyRadius: 1.3, front: 0.8, lean: 0.9, reel: 1.0, color: 0x1a2a78, weapon: 'club', idle: 'still', flinchTime: 0, staggerTime: 1.4,
    hp: 520, poise: 180, speed: 2.4, turnRate: 2.6, trackRate: 1.8, approach: 0.5, kite: 0, cooldown: [1.3, 2.0], stun: { time: 1.4 },
    drill: { role: 'caller', quicken: 0.5 },
    attacks: [
      { id: 'mjSwing', signal: 'blue', name: 'Mace Swing', anim: 'sweep', pose: 'anchorSwing', tracking: { rate: 2.2, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 0.7, active: 0.16, follow: 0.2 }], recovery: 1.0, damage: 16, poise: 40, knock: 6, lunge: 1.0, range: 3.2, box: { w: 3.0, h: 1.4, d: 2.6, fwd: 1.4, y: 1.0 } },
      { id: 'mjDouble', signal: 'blue', name: 'Double Beat', anim: 'sweep', pose: 'carTwo', tracking: { rate: 2.4, commit: 0.7 }, markers: glint(1), chance: 0.8,
        hits: [{ startup: 0.6, active: 0.14, follow: 0.1 }, { startup: 0.45, active: 0.14, follow: 0.2 }], recovery: 1.0, damage: 14, poise: 30, knock: 5, lunge: 1.2, range: 3.0,
        box: { w: 2.6, h: 1.6, d: 2.4, fwd: 1.4, y: 1.1 } },
      // the drum struck with the mace's butt: the ground rings round him (low and wide: jump it, or dodge out)
      { id: 'mjStomp', signal: 'red', name: 'Drum Stomp', anim: 'overhead', pose: 'anchorDrop', noParry: true, tracking: { rate: 1.6, commit: 0.4 }, chance: 0.8,
        hits: [{ startup: 1.0, active: 0.2, follow: 0.3, box: { w: 7.0, h: 0.6, d: 7.0, fwd: 0, y: 0.3 }, impact: { ring: 3.5, crack: 0.6, dust: 12, shake: 0.06 } }], recovery: 1.4,
        damage: 20, poise: 45, knock: 7, lunge: 0, range: 3.4, box: { w: 7.0, h: 0.6, d: 7.0, fwd: 0, y: 0.3 } },
    ] };
  for (const d of [MARINE, DRUMMER, SKATER, MAJOR]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

