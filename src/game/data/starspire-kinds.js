// Moved from js/data/starspire-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
// ============================================================================
// Starspire's own foes (pass 447; docs/story/starspire-progress.md "Foes"): Gemini's reflections, figures of mirror-glass
// solid only in a lamp's light (`glass`, js/lamp-light.js). Out of every light a blow rings off them; their own blows
// still come, so a blue one is still countered (it reels) and a red one still dodged.
//   Glassling    the crowd: a glass figure in a night-blue cloak, a blade of glass grown from its hand. Glass Cut
//                (counter), Shatter Lunge (dodge).
//   Flicker      the mover: thin and quick, darting side to side in zig-zags and working round to your flank
//                (`moves.approach: dart`, `flank`): catch it in the beam's edge. Flick (counter), Glass Dash (dodge).
//   Sentinel     a statue among the place's statues until you come near (`moves.hide: still`); tall, tough, slow: worked
//                down over several sweeps of the light. Sweep (counter), Shard Stomp (a ring round it: dodge out).
//   Lamplighter  the miniboss: a giant reflection carrying the old lamp on a pole, its light before it
//                (`glass.carry`): solid only to a blow from inside its own beam, where its blows come from; its lamp
//                lights any reflection it swings over. Lamp Swing (counter), Pole Slam (dodge), Flare (dodge).
// Every attack signals blue (counter it) or red (dodge it). None backs off (VISION note 12).
{
  // ---- the figures (tools/blender/ss_*.py on tools/blender/starspire_kit.py, packed in js/baked/starspire-foes.js) ----
  const flat = (tex, tint, decay = 0, o = {}) => ({ tex, tint, decay, ...o });
  const parts = (prefix, bonesOf) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const anim = { attackMul: 1, idle: { breathRate: 0.8, breath: 0.015, headDrift: 0.05, sway: 0.02, twitch: 0.02 },
    walk: { twist: 0.1, roll: 0.03, headNod: 0.03, elbow: 0.2, drag: 0 }, flinch: { head: 1, chest: 1, arms: 0.6 }, death: { buckle: 1, slump: 1 } };
  const soft = { chest: 0.2, neck: 0.1, armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1, legL: 0.12, legR: 0.12, kneeL: 0.1, kneeR: 0.1 };
  // The stolen night: pale blue-silver glass, deep indigo cloaks, a silver mask, Gemini's gold; a cold rim off the cloud.
  const NIGHT = { rim: 1.2, rimColor: 0xc8d8ff };
  const GLASS = { glass: { tex: 'astralSilver', tint: 0xa8c0f0, decay: 0.05, rim: 0.9 }, shard: { tex: 'astralSilver', tint: 0xe0ecff, decay: 0, rim: 1.0, lift: 0.25 },
    cloak: flat('midnightCloth', 0x1c1c58, 0.1, { double: true, rim: 0.5 }), mask: { tex: 'astralSilver', tint: 0xf2f4ff, decay: 0, rim: 0.6, lift: 0.2 },
    dark: flat('ashSoot', 0x06060c, 0), gold: { tex: 'astralSilver', tint: 0xffd47a, decay: 0.1, rim: 0.6 } };
  const BODY = { shoulderX: 0.3, torsoW: 0.2, torsoD: 0.15, armR: 0.055, legR: 0.07, headR: 0.13, handR: 0.055, footLen: 0.26 };
  const figure = (prefix, bones, o = {}) => ({ ...NIGHT, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: BODY, materials: GLASS, body: nobody,
    parts: parts(prefix, bones), softJoints: soft, skirt: { from: 0.95, to: 0.44, take: 0.6, width: 0.14 }, weapon: null, eyes: null,
    edgeTell: { slot: 'shard', size: 0.45, along: 0.85 }, anim, ...o });
  const B = { armL: ['glass'], armR: ['glass'], chest: ['cloak', 'glass', 'gold', 'shard'], elbowL: ['glass'], elbowR: ['glass'], head: ['cloak', 'dark', 'gold', 'mask'],
    kneeL: ['glass'], kneeR: ['glass'], legL: ['glass'], legR: ['glass'], neck: ['glass'], spin: ['cloak'], weapon: ['gold', 'shard'] };
  MODEL_DEFS.ssGlassling = figure('ssglass:', B, { limbs: { armL: { len: 1.0 }, armR: { len: 1.0 } },
    posture: { armL: [-0.25, 0, -0.25], elbowL: [-0.7, 0, 0], armR: [-0.3, 0, 0.12], elbowR: [-0.6, 0, 0] } });
  MODEL_DEFS.ssFlicker = figure('ssflick:', { ...B, elbowL: ['glass', 'shard'] }, { proportions: { ...BODY, shoulderX: 0.27 }, limbs: { armL: { len: 1.05 }, armR: { len: 1.05 } },
    posture: { chest: [0.3, 0, 0], head: [-0.25, 0, 0], armL: [0.35, 0, -0.55], elbowL: [-0.4, 0, 0], armR: [-0.6, 0, 0.35], elbowR: [-0.5, 0, 0] } });
  MODEL_DEFS.ssSentinel = figure('sssent:', { ...B, head: [...B.head, 'shard'] }, { proportions: { ...BODY, shoulderX: 0.4, torsoW: 0.28, torsoD: 0.22, armR: 0.08, legR: 0.1 },
    limbs: { armL: { len: 1.12 }, armR: { len: 1.12 } }, posture: { armL: [-0.2, 0, -0.2], elbowL: [-0.5, 0, 0], armR: [-0.45, 0, 0.1], elbowR: [-0.4, 0, 0] },
    skirt: { from: 0.95, to: 0.44, take: 0.6, width: 0.2 } });
  MODEL_DEFS.ssLamplighter = figure('sslamp:', { ...B, head: [...B.head, 'shard'], weapon: ['dark', 'gold', 'lamp'] }, { budget: 'boss',
    proportions: { ...BODY, shoulderX: 0.42, torsoW: 0.3, torsoD: 0.24, armR: 0.08, legR: 0.1 }, limbs: { armL: { len: 1.15 }, armR: { len: 1.15 } },
    posture: { chest: [0.15, 0, 0], head: [-0.1, 0, 0], armL: [-0.3, 0, -0.3], elbowL: [-0.8, 0, 0], armR: [-0.7, 0, 0.15], elbowR: [-0.5, 0, 0] },
    materials: { ...GLASS, lamp: { glow: 0xffe0a0 } }, edgeTell: { slot: 'gold', size: 0.6, along: 1 }, skirt: { from: 0.95, to: 0.44, take: 0.6, width: 0.2 } });

  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const foe = { flinchTime: 0.3, staggerTime: 1.2, parriedTime: 1.5, noRepeat: 1, glass: true };

  const GLASSLING = { ...foe, id: 'ssGlassling', model: 'ssGlassling', name: 'Glassling', crowdFoe: true,
    description: 'One of Gemini\'s reflections, mirror-glass in the stolen night. Only the light makes it real: strike it in the beam.',
    scale: 1.35, bulk: 1.0, radius: 0.55, bodyRadius: 0.85, front: 0.5, lean: 0.7, reel: 1.0, color: 0x8aa8e8, weapon: 'club', idle: 'still',
    hp: 70, poise: 16, speed: 3.6, turnRate: 4.5, trackRate: 3.2, approach: 0.45, kite: 0, cooldown: [1.3, 2.3],
    moves: { approach: { style: 'walk' }, pack: { weight: 0.5 } },
    attacks: [
      { id: 'glCut', signal: 'blue', name: 'Glass Cut', anim: 'sweep', pose: 'hollowSwing', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.6, active: 0.12, follow: 0.16 }], recovery: 0.7, damage: 7, poise: 15, knock: 3, lunge: 1.5, range: 2.0, box: { w: 1.6, h: 1.0, d: 1.5, fwd: 1.0, y: 1.0 } },
      { id: 'glLunge', signal: 'red', name: 'Shatter Lunge', anim: 'stab', pose: 'enemyStab', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 2.5, chance: 0.6,
        dash: { speed: 9, from: 0.45 }, hits: [{ startup: 0.75, active: 0.16, follow: 0.2 }], recovery: 1.0,
        damage: 9, poise: 28, knock: 6, lunge: 3, range: 6, box: { w: 1.2, h: 1.2, d: 1.6, fwd: 1.0, y: 1.0 } },
    ] };
  const FLICKER = { ...foe, id: 'ssFlicker', model: 'ssFlicker', name: 'Flicker', crowdFoe: true,
    description: 'A quick reflection that never stands in one place. Catch it as the light sweeps over it.',
    scale: 1.3, bulk: 0.85, radius: 0.45, bodyRadius: 0.65, front: 0.3, lean: 0.45, color: 0xa8c0f0, weapon: 'club', idle: 'twitch',
    hp: 80, poise: 22, speed: 4.4, turnRate: 6, trackRate: 3.6, approach: 0.5, kite: 0, cooldown: [1.1, 1.9],
    // the mover: fast zig-zags side to side, working round to your flank
    moves: { approach: { style: 'dart', speed: 10, time: 0.3, rest: [0.3, 0.7], side: 0.9 }, flank: { at: Math.PI / 2, weight: 0.6 } },
    attacks: [
      { id: 'flFlick', signal: 'blue', name: 'Flick', anim: 'stab', pose: 'enemyStab', tracking: { rate: 3.4, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.1, follow: 0.14 }], recovery: 0.65, damage: 7, poise: 14, knock: 2, lunge: 1.4, range: 2.8,   // (pass 447) a shorter lunge: parried, it stood inside the player (glitch sweep)
        box: { w: 1.0, h: 1.0, d: 1.8, fwd: 1.0, y: 1.0 } },
      { id: 'flDash', signal: 'red', name: 'Glass Dash', anim: 'sweep', pose: 'doorCharge', noParry: true, rollOnly: true, tracking: { rate: 2.6, commit: 0.5 }, minRange: 3, chance: 0.7,
        dash: { speed: 11, from: 0.45 }, hits: [{ startup: 0.7, active: 0.18, follow: 0.22 }], recovery: 1.0,
        damage: 9, poise: 26, knock: 6, lunge: 3, range: 8, box: { w: 1.4, h: 1.2, d: 1.6, fwd: 0.9, y: 0.9 } },
    ] };
  const SENTINEL = { ...foe, id: 'ssSentinel', model: 'ssSentinel', name: 'Sentinel', crowdFoe: true,
    description: 'A statue of glass that wakes when you come near. Tall and slow: wear it down each time the light passes.',
    scale: 1.9, bulk: 1.4, radius: 0.8, bodyRadius: 1.2, front: 0.8, lean: 0.9, reel: 1.0, color: 0x8aa8e8, weapon: 'club', idle: 'still', flinchTime: 0, staggerTime: 1.3,
    hp: 220, poise: 90, speed: 2.6, turnRate: 2.6, trackRate: 2.0, approach: 0.5, kite: 0, cooldown: [1.5, 2.4], stun: { time: 1.3 },
    moves: { approach: { style: 'walk' }, hide: { as: 'still', near: 6 } },
    attacks: [
      { id: 'snSweep', signal: 'blue', name: 'Sweep', anim: 'sweep', pose: 'anchorSwing', tracking: { rate: 2.2, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 0.8, active: 0.16, follow: 0.2 }], recovery: 1.0, damage: 14, poise: 36, knock: 6, lunge: 1.0, range: 3.4, box: { w: 3.2, h: 1.4, d: 2.6, fwd: 1.4, y: 1.0 } },
      // the greatsword driven into the floor: shards burst up round it (low and wide: dodge out)
      { id: 'snStomp', signal: 'red', name: 'Shard Stomp', anim: 'overhead', pose: 'anchorDrop', noParry: true, tracking: { rate: 1.6, commit: 0.4 }, chance: 0.7,
        hits: [{ startup: 1.0, active: 0.2, follow: 0.3, box: { w: 6.5, h: 0.8, d: 6.5, fwd: 0, y: 0.4 }, impact: { ring: 3.2, crack: 0.6, dust: 10, shake: 0.05 } }], recovery: 1.4,
        damage: 18, poise: 40, knock: 7, lunge: 0, range: 3.2, box: { w: 6.5, h: 0.8, d: 6.5, fwd: 0, y: 0.4 } },
    ] };
  const LAMPLIGHTER = { ...foe, id: 'ssLamplighter', model: 'ssLamplighter', name: 'the Lamplighter', duel: true,
    description: 'A giant reflection carrying the old lamp. It is real only inside its own light: face it where its blows come from.',
    scale: 1.9, bulk: 1.5, radius: 0.85, bodyRadius: 1.3, front: 0.8, lean: 0.9, reel: 1.0, color: 0x8aa8e8, weapon: 'club', idle: 'still', flinchTime: 0, staggerTime: 1.4,
    hp: 400, poise: 170, speed: 2.5, turnRate: 2.4, trackRate: 1.8, approach: 0.5, kite: 0, cooldown: [1.3, 2.0], stun: { time: 1.4 },
    glass: { carry: { width: 1.0, reach: 12, y: 3.0 } },
    attacks: [
      { id: 'llSwing', signal: 'blue', name: 'Lamp Swing', anim: 'sweep', pose: 'anchorSwing', tracking: { rate: 2.2, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 0.75, active: 0.16, follow: 0.2 }], recovery: 1.0, damage: 15, poise: 40, knock: 6, lunge: 1.0, range: 3.4, box: { w: 3.0, h: 1.4, d: 2.8, fwd: 1.5, y: 1.0 } },
      { id: 'llSlam', signal: 'red', name: 'Pole Slam', anim: 'overhead', pose: 'anchorDrop', noParry: true, tracking: { rate: 1.8, commit: 0.45 }, chance: 0.8,
        hits: [{ startup: 0.95, active: 0.18, follow: 0.3, impact: { ring: 2.6, crack: 0.5, dust: 10, shake: 0.05 } }], recovery: 1.3,
        damage: 18, poise: 45, knock: 7, lunge: 1.2, range: 3.8, box: { w: 1.8, h: 1.6, d: 3.4, fwd: 1.8, y: 0.8 } },
      // the lamp thrust out ahead: its light bursts down the beam (long and narrow: dodge aside)
      { id: 'llFlare', signal: 'red', name: 'Flare', anim: 'stab', pose: 'enemyStab', noParry: true, rollOnly: true, tracking: { rate: 1.6, commit: 0.4 }, minRange: 3, chance: 0.6,
        hits: [{ startup: 0.9, active: 0.2, follow: 0.25 }], recovery: 1.2,
        damage: 16, poise: 40, knock: 6, lunge: 0.6, range: 8, box: { w: 2.0, h: 2.0, d: 7.0, fwd: 4.0, y: 1.0 } },
    ] };
  for (const d of [GLASSLING, FLICKER, SENTINEL, LAMPLIGHTER]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

