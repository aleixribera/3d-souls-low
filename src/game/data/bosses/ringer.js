// Moved from js/data/bosses/ringer.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from '../enemies.js';
import { MODEL_DEFS } from '../models.js';
import { ATTACK_POSES } from '../attack-poses.js';
// ============================================================================
// The Ringer of Thrale (v7.42.0; her own since pass 42), the boss of Level 9, js/levels/night-gaol.js (STORY.md 10e)
// ============================================================================
// The bellwright's daughter who rang Thrale's bell without leave, the night the Seven came, and was shut in the great
// ring of the Night Gaol for it, in a scold's bridle, the bell's clapper chained to her wrist. The gaolers are long dead
// and her chain is long broken, but she does not know it: she fights inside the circle her chain let her reach (the
// `chained` phase's `tether`, drawn on the floor by js/tether.js) and calls across it to anyone who stands off (a knell
// along the floor: jump it). At half her strength she steps over the line for the first time (`overTheLine`), and
// rings the hours as she was taught: counted knells, a peal of blows, a leap out of the ring.
//
// Every wind-up is her own. The clapper hangs down her back (the hour struck), trails low at her left (change ringing),
// hangs between her feet (the rising toll), lies along her right side (the drive), stands upright before her bowed face
// (the call), is lifted while her knee comes up (the stamp), slung over her shoulder (the leap), held like a staff
// (the peal); she kneels for the tailors and flings her arms wide when she crosses the line. Clapper angles below: the
// shaft's `pitch` (0 level ahead, -1.57 straight up, positive dips the ball) is about armR.x + elbowR.x + weapon.x +
// chest.x + lean - 0.08; the poses give the pitch, and the loop after them works out the weapon angle.

// ---- her figure: built in Blender (tools/blender/ringer.py, pass 298), one piece per bone ------------------------------
// The champion of Bellbrawl: her head shut inside the ring's cracked bronze bell, its hanger loops risen into horns (the
// right snapped short), one eye slit, her bared teeth under its lip, black hair spilling out beneath; a fighter's body,
// bound and scarred, the ring's red-and-white rope over her shoulder, a bell shard chained on as her left pauldron; a
// champion's belt with a bronze bell plate, a red waist cloth, wide indigo trousers bound at the shins; fetters at wrists
// and ankles, the broken chain trailing from the left; the clapper of the ring's bell on its chain at her right.
MODEL_DEFS.ringerOfThrale = {
  extends: 'ironKnight', faction: 'ironbound', budget: 'boss', fit: 1.0, limbSides: 8, rim: 0.5,
  proportions: { shoulderX: 0.38, torsoW: 0.25, torsoD: 0.19, armR: 0.075, legR: 0.095, headR: 0.13, handR: 0.07, footLen: 0.32 },
  posture: { chest: [0.16, 0, 0], neck: [0.06, 0, 0], head: [-0.1, 0, 0], elbowL: [-0.45, 0, 0], elbowR: [-0.3, 0, 0], armL: [-0.15, 0, 0.12] },   // hunched forward, the bell's slit on you, the free fist half raised
  materials: {
    skin: { tex: 'paleSkin', tint: 0xa8653e, decay: 0 }, scar: { tex: 'paleSkin', tint: 0xf0b8a8, decay: 0 },
    dark: { tex: 'ashSoot', tint: 0x050303, decay: 0 }, hair: { tex: 'ashSoot', tint: 0x141016, decay: 0 }, teeth: { tex: 'abbeyLinen', tint: 0xf0e8d0, decay: 0 },
    iron: { tex: 'ashSoot', tint: 0x2a2a30, decay: 0, rim: 0.4 },
    bronze: { tex: 'ashSoot', tint: 0x7a5420, decay: 0, rim: 0.7 },   // the ring's bell: old dark bronze, so the ember eyes in its slit are the brightest thing on her (pass 298's judge: a bright bell read as a traffic cone)
    struck: { tex: 'abbeyLinen', tint: 0xf4f0e4, decay: 0, rim: 1.0, steel: true },   // the ball, worn bright where it struck
    wrap: { tex: 'abbeyLinen', tint: 0xe8e0cc, decay: 0 },
    rope: { tex: 'abbeyLinen', tint: 0xd82a1e, decay: 0 }, ropew: { tex: 'abbeyLinen', tint: 0xf4f0e6, decay: 0 },
    sash: { tex: 'abbeyLinen', tint: 0xc0201a, decay: 0, double: true },
    cloth: { tex: 'oathLinen', tint: 0x2a3480, decay: 0, double: true },
    belt: { tex: 'crackedLeather', tint: 0x3a2214, decay: 0 },
    eye: { glow: 0xffd070 },
  },
  bones: {
    loinF: { parent: 'spin', at: [0, -0.02, 0.2] }, loinB: { parent: 'spin', at: [0, -0.02, -0.2] },
    chainL: { parent: 'elbowL', at: [0.07, -0.22, 0] },   // the broken chain, from her left fetter: it hangs plumb from there
  },
  softJoints: { chest: 0.2, armL: 0.1, armR: 0.1, elbowL: 0.08, elbowR: 0.08 },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  parts: Object.entries({
    head: ['bronze', 'iron', 'dark', 'skin', 'teeth', 'hair'], chest: ['skin', 'wrap', 'scar', 'rope', 'ropew', 'iron'], spin: ['cloth', 'belt', 'bronze'],
    loinF: ['sash'], loinB: ['sash', 'belt'],
    armL: ['skin', 'bronze'], armR: ['skin', 'scar'], elbowL: ['skin', 'wrap', 'iron'], elbowR: ['skin', 'wrap', 'iron'], chainL: ['iron'],
    legL: ['cloth'], legR: ['cloth'], kneeL: ['cloth', 'skin', 'wrap', 'iron'], kneeR: ['cloth', 'skin', 'wrap', 'iron'],
    weapon: ['iron', 'struck', 'iron.1', 'wrap'],
  }).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `ringer:${bone}__${s}`, bone, slot: s.split('.')[0], tile: 0.42,
    ...(bone === 'weapon' ? { weapon: true } : {}) }))),
  weapon: null,          // the clapper is part of the figure (the `weapon: true` pieces above)
  weaponRest: 0.8,       // at rest the ball hangs before her feet (js/registries.js `sway`)
  // (pass 142, docs/bosses/system.md 4) the wind-up's tell sits on what strikes, never over her body: the ball's bright band
  // (the clapper runs -0.26 to 1.47 m along the weapon bone, the band at 1.07), or the fettered foot she stamps with (a
  // hit's `tell`; the ankle 0.37 m below the knee). A heavy's halo grows there instead of washing her whole figure.
  edgeTell: { slot: 'struck', size: 0.55, along: 0.77 },
  tells: { footL: { bone: 'kneeL', at: [0, -0.37, 0.06], size: 0.65 }, footR: { bone: 'kneeR', at: [0, -0.37, 0.06], size: 0.65 } },
  tellsGrow: true,
  eyes: { color: 0xffd070, size: 0.026, spread: 0.055, at: [0, 0.145, 0.13] },   // two embers in the bell's slit
  anim: {
    idle: { breathRate: 0.7, breath: 0.03, headDrift: 0.05, sway: 0.03, twitch: 0 }, walk: { twist: 0.14, roll: 0.09, headNod: 0.05, elbow: 0.25, drag: 0.08 },
    flinch: { head: 0.5, chest: 0.4, arms: 0.35 }, death: { buckle: 1, slump: 1 },
    cloth: [{ bone: 'loinF', gain: 0.16, k: 50, damp: 4.6, flutter: 0.06 }, { bone: 'loinB', gain: 0.2, k: 44, damp: 4.2, flutter: 0.07 }],
    hang: [{ bone: 'chainL', k: 22, damp: 2.2, gain: 0.04 }],
  },
};

// ---- key poses (js/data/attack-poses.js format) -------------------------------------------------------------------------
{
  // The ball struck down on the stones before her (the end of most of her blows).
  const struck = { crouch: 0.34, lean: 0.52, legL: [-0.72, 0, 0], legR: [0.5, 0, 0], chest: [0.45, 0, 0], neck: [0.15, 0, 0], head: [0.05, 0, 0],
    armR: [-1.15, 0, 0.05], elbowR: [-0.05, 0, 0], pitch: 0.15, armL: [-1.0, 0, -0.2], elbowL: [-0.5, 0, 0] };
  const deeper = { ...struck, crouch: 0.36, lean: 0.56, chest: [0.5, 0, 0] };

  // The Hour Struck: the clapper lifted until the ball hangs down her back, her head bowed under the weight; held; brought
  // over and down.
  const hourUp = { crouch: 0.1, lean: -0.25, legL: [-0.35, 0, 0], legR: [0.3, 0, 0], chest: [-0.3, 0, 0], neck: [0.1, 0, 0], head: [0.25, 0, 0],
    armR: [-2.9, 0, -0.15], elbowR: [-0.9, 0, 0], pitch: -3.6, armL: [-2.7, 0, 0.15], elbowL: [-1.0, 0, 0] };
  const fall = { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' };
  ATTACK_POSES.ringerHourStruck = { ease: fall, lag: { weapon: 0.1 }, hits: [{ windup: hourUp, strike: struck, follow: deeper }] };
  // ... and in the second phase the ball lifted a hand's width and struck again where it lies: the knell spreads.
  const lift = { ...deeper, crouch: 0.3, lean: 0.4, armR: [-1.4, 0, 0.05], pitch: 0.4 };
  ATTACK_POSES.ringerHourStruck2 = { ease: fall, lag: { weapon: 0.1 }, hits: [{ windup: hourUp, strike: struck, follow: deeper },
    { windup: lift, strike: deeper, follow: { ...deeper, crouch: 0.38 } }] };

  // Change Ringing: the clapper trailing low at her left (a backhand at the knees), then raised over her right shoulder
  // and brought across at head height.
  ATTACK_POSES.ringerChangeRinging = { ease: { windup: 'inOutCubic', active: 'linear', follow: 'outCubic', recovery: 'inOutSine' },
    lag: { weapon: 0.08, armR: 0.05, elbowR: 0.06 }, hits: [
    { windup: { crouch: 0.28, lean: 0.12, legL: [-0.25, 0, 0], legR: [0.35, 0, 0], spin: [0, 1.0, 0], chest: [0.15, 0.4, 0], neck: [0, -0.25, 0], head: [0.1, -0.5, 0],
                armR: [-0.5, 0, 0.75], elbowR: [-0.4, 0, 0], pitch: 0.7, armL: [0.3, 0, 0.3], elbowL: [-0.6, 0, 0] },
      strike: { crouch: 0.32, lean: 0.25, legL: [-0.6, 0, 0], legR: [0.45, 0, 0], spin: [0, -1.1, 0], chest: [0.2, -0.4, 0], neck: [0, 0.2, 0], head: [0.05, 0.4, 0],
                armR: [-0.6, 0, -0.9], elbowR: [0, 0, 0], pitch: 0.6, armL: [-0.6, 0, 0.2], elbowL: [-0.5, 0, 0] },
      follow: { crouch: 0.3, lean: 0.25, legL: [-0.62, 0, 0], legR: [0.46, 0, 0], spin: [0, -1.3, 0], chest: [0.22, -0.45, 0], neck: [0, 0.25, 0], head: [0.05, 0.45, 0],
                armR: [-0.6, 0, -1.05], elbowR: [0, 0, 0], pitch: 0.6, armL: [-0.6, 0, 0.2], elbowL: [-0.5, 0, 0] } },
    { windup: { crouch: 0.15, lean: 0, legL: [-0.4, 0, 0], legR: [0.35, 0, 0], spin: [0, -1.3, 0], chest: [-0.15, -0.4, 0], neck: [0, 0.3, 0], head: [0, 0.5, 0],
                armR: [-2.5, 0, -0.6], elbowR: [-0.8, 0, 0], pitch: -2.6, armL: [-1.5, 0, 0.4], elbowL: [-1.2, 0, 0] },
      strike: { crouch: 0.2, lean: 0.15, legL: [-0.5, 0, 0], legR: [0.4, 0, 0], spin: [0, 0.9, 0], chest: [0.1, 0.4, 0], neck: [0, -0.25, 0], head: [0, -0.4, 0],
                armR: [-1.6, 0, 0.6], elbowR: [0, 0, 0], pitch: -0.1, armL: [-0.7, 0, 0.3], elbowL: [-0.5, 0, 0] },
      follow: { crouch: 0.2, lean: 0.15, legL: [-0.5, 0, 0], legR: [0.4, 0, 0], spin: [0, 1.15, 0], chest: [0.1, 0.45, 0], neck: [0, -0.3, 0], head: [0, -0.5, 0],
                armR: [-1.5, 0, 0.8], elbowR: [0, 0, 0], pitch: -0.1, armL: [-0.65, 0, 0.3], elbowL: [-0.5, 0, 0] } },
  ] };

  // The Rising Toll: stooped low, the clapper hanging between her feet, her eyes up at you; heaved up and over.
  const rose = { crouch: 0.08, lean: -0.25, legL: [-0.55, 0, 0], legR: [0.3, 0, 0], chest: [-0.35, 0, 0], neck: [-0.15, 0, 0], head: [-0.2, 0, 0],
    armR: [-2.7, 0, 0], elbowR: [-0.2, 0, 0], pitch: -1.9, armL: [-2.5, 0, 0.1], elbowL: [-0.6, 0, 0] };
  ATTACK_POSES.ringerRisingToll = { ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.12 }, hits: [{
    windup: { crouch: 0.38, lean: 0.55, legL: [-0.45, 0, 0], legR: [0.45, 0, 0], chest: [0.35, 0, 0], neck: [0.1, 0, 0], head: [-0.3, 0, 0],
              armR: [-0.25, 0, 0.12], elbowR: [-0.1, 0, 0], pitch: 0.2, armL: [-0.35, 0, -0.12], elbowL: [-0.25, 0, 0] },
    strike: rose, follow: { ...rose, lean: -0.32, chest: [-0.45, 0, 0], armR: [-2.85, 0, 0], armL: [-2.6, 0, 0.1] } }] };   // (pass 142) the heave carries her on back

  // The Clapper Drive: side-on, the shaft along her right side like a ram, her left hand guiding it; a short jab, then the
  // whole body behind the ball.
  const side = { spin: [0, -0.7, 0], chest: [0, -0.3, 0], neck: [0, 0.35, 0], head: [0, 0.35, 0] };
  ATTACK_POSES.ringerClapperDrive = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.1, armR: 0.06, elbowR: 0.08 }, hits: [
    { windup: { ...side, crouch: 0.22, legL: [-0.4, 0, 0], legR: [0.4, 0, 0], armR: [0.45, 0, -0.15], elbowR: [-1.5, 0, 0], pitch: 0.05, armL: [-0.9, 0, -0.55], elbowL: [-1.0, 0, 0] },
      strike: { ...side, spin: [0, -0.4, 0], crouch: 0.24, lean: 0.12, legL: [-0.5, 0, 0], legR: [0.4, 0, 0], armR: [-0.7, 0, 0], elbowR: [-0.6, 0, 0], pitch: 0, armL: [-1.2, 0, -0.4], elbowL: [-0.4, 0, 0] },
      follow: { ...side, spin: [0, -0.5, 0], crouch: 0.24, lean: 0.1, legL: [-0.48, 0, 0], legR: [0.4, 0, 0], armR: [-0.4, 0, 0], elbowR: [-1.0, 0, 0], pitch: 0, armL: [-1.1, 0, -0.45], elbowL: [-0.6, 0, 0] } },
    { windup: { ...side, spin: [0, -0.85, 0], crouch: 0.3, legL: [-0.45, 0, 0], legR: [0.45, 0, 0], armR: [0.6, 0, -0.15], elbowR: [-1.6, 0, 0], pitch: 0.05, armL: [-0.8, 0, -0.6], elbowL: [-1.1, 0, 0] },
      strike: { crouch: 0.3, lean: 0.45, legL: [-0.9, 0, 0], legR: [0.55, 0, 0], spin: [0, 0.3, 0], chest: [0.35, 0.2, 0], neck: [0.1, -0.15, 0], head: [0.05, -0.2, 0],
                armR: [-1.4, 0, 0.1], elbowR: [0, 0, 0], pitch: 0.05, armL: [-1.4, 0, -0.2], elbowL: [-0.1, 0, 0] },
      follow: { crouch: 0.32, lean: 0.5, legL: [-0.92, 0, 0], legR: [0.56, 0, 0], spin: [0, 0.35, 0], chest: [0.4, 0.22, 0], neck: [0.12, -0.15, 0], head: [0.05, -0.2, 0],
                armR: [-1.38, 0, 0.1], elbowR: [0, 0, 0], pitch: 0.08, armL: [-1.38, 0, -0.2], elbowL: [-0.1, 0, 0] } },
  ] };

  // The Fetter Stamp: the clapper held upright before her, her left knee drawn up high, eyes on the floor; the fettered
  // foot stamped down and a ring runs out along the stones. In the second phase the right foot follows.
  const stampUp = (L) => ({ crouch: 0.05, lean: -0.1, [L ? 'legL' : 'legR']: [-1.45, 0, 0], [L ? 'kneeL' : 'kneeR']: [1.4, 0, 0], [L ? 'legR' : 'legL']: [0.05, 0, 0],
    chest: [-0.15, 0, 0], head: [0.2, 0, 0], armR: [-1.0, 0, 0.05], elbowR: [-1.5, 0, 0], pitch: -1.45, armL: [-0.9, 0, -0.2], elbowL: [-1.4, 0, 0] });
  const stampDown = (L) => ({ crouch: 0.3, lean: 0.2, [L ? 'legL' : 'legR']: [-0.35, 0, 0], [L ? 'kneeL' : 'kneeR']: [0.25, 0, 0], [L ? 'legR' : 'legL']: [0.3, 0, 0],
    chest: [0.2, 0, 0], head: [0.25, 0, 0], armR: [-0.85, 0, 0.05], elbowR: [-1.2, 0, 0], pitch: -1.2, armL: [-0.8, 0, -0.2], elbowL: [-1.2, 0, 0] });
  const stamp = { windup: 'outCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' };
  // (pass 142) the foot comes down on you (parry the fetter), her weight goes on down after it, then the ring breaks out
  // of the stones: a second, short hit of her settling onto the stamped foot.
  const stamped = L => ({ ...stampDown(L), crouch: 0.32, lean: 0.27, chest: [0.27, 0, 0] });
  const settle = L => ({ windup: { ...stampDown(L), crouch: 0.24, lean: 0.16 }, strike: { ...stampDown(L), crouch: 0.36, lean: 0.28, chest: [0.28, 0, 0] },
    follow: { ...stampDown(L), crouch: 0.38, lean: 0.32, chest: [0.32, 0, 0] } });
  ATTACK_POSES.ringerFetterStamp = { ease: stamp, hits: [{ windup: stampUp(true), strike: stampDown(true), follow: stamped(true) }, settle(true)] };
  ATTACK_POSES.ringerFetterStamp2 = { ease: stamp, hits: [{ windup: stampUp(true), strike: stampDown(true), follow: stamped(true) }, settle(true),
    { windup: stampUp(false), strike: stampDown(false), follow: { ...stamped(false), crouch: 0.34 } }] };

  // The Backstroke: behind her, a look over her right shoulder, the clapper raised before her left; swung back round.
  ATTACK_POSES.ringerBackstroke = { ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.1 }, hits: [{
    windup: { crouch: 0.15, spin: [0, 0.5, 0], chest: [0.05, 0.3, 0], neck: [0, -0.5, 0], head: [0.05, -1.0, 0],
              armR: [-1.4, 0, 0.6], elbowR: [-1.2, 0, 0], pitch: -1.3, armL: [-1.0, 0, -0.3], elbowL: [-1.1, 0, 0] },
    strike: { crouch: 0.25, lean: -0.15, legL: [-0.2, 0, 0], legR: [0.55, 0, 0], spin: [0, -1.2, 0], chest: [0.1, -0.5, 0], neck: [0, -0.4, 0], head: [0.05, -0.7, 0],
              armR: [0.7, 0, -0.6], elbowR: [-0.1, 0, 0], pitch: 0.45, armL: [-0.6, 0, 0.2], elbowL: [-0.4, 0, 0] },
    follow: { crouch: 0.26, lean: -0.15, legL: [-0.22, 0, 0], legR: [0.57, 0, 0], spin: [0, -1.35, 0], chest: [0.12, -0.55, 0], neck: [0, -0.4, 0], head: [0.05, -0.7, 0],
              armR: [0.75, 0, -0.65], elbowR: [-0.1, 0, 0], pitch: 0.45, armL: [-0.6, 0, 0.2], elbowL: [-0.4, 0, 0] } }] };

  // Calling Across the Ring: the clapper stood upright before her bowed face, as if listening to it; then struck down on
  // the floor. The knell runs out along the stones past the edge of her circle.
  const call = { windup: { crouch: 0.12, lean: 0.1, legL: [-0.3, 0, 0], legR: [0.3, 0, 0], chest: [0.15, 0, 0], neck: [0.3, 0, 0], head: [0.45, 0, 0],
    armR: [-0.75, 0, 0.25], elbowR: [-1.7, 0, 0], pitch: -1.5, armL: [-0.85, 0, -0.25], elbowL: [-1.6, 0, 0] },
    strike: { ...struck, crouch: 0.4, lean: 0.55, armR: [-0.6, 0, 0.05], elbowR: [0, 0, 0], pitch: 0.15, armL: [-0.7, 0, -0.1], elbowL: [-0.2, 0, 0] } };
  ATTACK_POSES.ringerCallAcross = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' },
    hits: [{ ...call, follow: { ...call.strike, crouch: 0.44, lean: 0.62, chest: [0.55, 0, 0], head: [0.15, 0, 0] } }] };   // (pass 142) bowed on over the floor she struck

  // ---- over the line (second phase) ----
  // Over the Line: the clapper raised high in her right hand, her left arm flung wide, her face lifted to the bell that
  // is not there; brought down, and the great knell runs out to the walls.
  const wide = { crouch: 0, lean: -0.3, legL: [-0.2, 0, 0.12], legR: [0.2, 0, -0.12], chest: [-0.4, 0, 0], neck: [-0.3, 0, 0], head: [-0.55, 0, 0],
    armR: [-3.0, 0, -0.3], elbowR: [-0.3, 0, 0], pitch: -3.4, armL: [-0.2, 0, 1.4], elbowL: [-0.1, 0, 0] };
  ATTACK_POSES.ringerOverTheLine = { ease: fall, hits: [{ windup: wide, strike: { ...struck, crouch: 0.42, lean: 0.6 }, follow: { ...deeper, crouch: 0.44, lean: 0.64, chest: [0.56, 0, 0] } },
    // (pass 142) the ball lifted off the stones and struck again where it lies: the great knell
    { windup: { ...deeper, crouch: 0.34, lean: 0.46, chest: [0.4, 0, 0], armR: [-1.45, 0, 0.05], pitch: 0.42 }, strike: { ...deeper, crouch: 0.46, lean: 0.62 },
      follow: { ...deeper, crouch: 0.48, lean: 0.66, chest: [0.58, 0, 0] } }] };

  // The Nine Tailors: she kneels and counts them out, the clapper lifted upright and struck down; three knells at a
  // steady pace, then the fourth lifted over her head, heavier, wider.
  const knelt = { crouch: 0.5, lean: 0.2, legL: [-1.25, 0, 0], kneeL: [1.35, 0, 0], legR: [0.35, 0, 0], kneeR: [1.55, 0, 0], neck: [0.25, 0, 0], head: [0.3, 0, 0] };
  const tellUp = { ...knelt, chest: [0, 0, 0], armR: [-1.3, 0, 0.2], elbowR: [-1.3, 0, 0], pitch: -1.4, armL: [-1.2, 0, -0.2], elbowL: [-1.4, 0, 0] };
  const tellDown = { ...knelt, lean: 0.35, chest: [0.3, 0, 0], armR: [-0.7, 0, 0.1], elbowR: [-0.2, 0, 0], pitch: 0.27, armL: [-0.7, 0, -0.1], elbowL: [-0.4, 0, 0] };
  const tellHigh = { ...knelt, lean: 0, chest: [-0.3, 0, 0], neck: [-0.1, 0, 0], head: [-0.3, 0, 0], armR: [-2.8, 0, -0.1], elbowR: [-0.4, 0, 0], pitch: -3.0,
    armL: [-2.6, 0, 0.1], elbowL: [-0.8, 0, 0] };
  const knell = up => ({ windup: up, strike: tellDown, follow: { ...tellDown, lean: 0.43, chest: [0.38, 0, 0], pitch: 0.3 } });
  ATTACK_POSES.ringerNineTailors = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'linear', recovery: 'inOutCubic' },
    hits: [knell(tellUp), knell(tellUp), knell(tellUp), { ...knell(tellHigh), strike: { ...tellDown, lean: 0.45, chest: [0.4, 0, 0], pitch: 0.12 },
      follow: { ...tellDown, lean: 0.52, chest: [0.48, 0, 0], pitch: 0.16 } }] };   // (pass 142) each knell bows her on past the blow

  // The Peal: the clapper held across her like a staff, both fists wide on the shaft; four quick blows, over her left
  // shoulder and her right in turn, the last struck into the floor.
  const pealUp = L => ({ crouch: 0.12, spin: [0, L ? 0.5 : -0.6, 0], chest: [-0.1, L ? 0.25 : -0.3, 0], head: [0, L ? -0.3 : 0.35, 0],
    armR: [-2.3, 0, L ? 0.5 : -0.8], elbowR: [L ? -1.0 : -0.6, 0, 0], pitch: -2.2, armL: [-1.8 - (L ? 0 : 0.1), 0, L ? 0.2 : 0.5], elbowL: [L ? -1.2 : -1.0, 0, 0] });
  const pealDown = L => ({ crouch: 0.22, lean: 0.25, legL: [-0.45, 0, 0], legR: [0.35, 0, 0], spin: [0, L ? -0.5 : 0.5, 0], chest: [0.2, L ? -0.3 : 0.3, 0], head: [0, L ? 0.3 : -0.3, 0],
    armR: [-0.9, 0, L ? -0.5 : 0.4], elbowR: [-0.2, 0, 0], pitch: 0.7, armL: [-1.0, 0, L ? -0.1 : 0.3], elbowL: [-0.5, 0, 0] });
  const peal = L => ({ windup: pealUp(L), strike: pealDown(L),   // (pass 142) the blow turns her on past it
    follow: { ...pealDown(L), crouch: 0.24, spin: [0, L ? -0.66 : 0.66, 0], chest: [0.24, L ? -0.4 : 0.4, 0] } });
  ATTACK_POSES.ringerPeal = { ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.08 },
    hits: [peal(true), peal(false), peal(true), { windup: { ...pealUp(false), crouch: 0.05, lean: -0.15 }, strike: struck, follow: deeper }] };

  // Out of the Ring: down in a crouch, the clapper slung over her right shoulder, the ball at her back; she leaps and
  // brings it down where she lands.
  ATTACK_POSES.ringerOutOfTheRing = { ease: { windup: 'inOutCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [
    // (pass 142) coiled upright and turned from you, so the whole body comes over with the ball
    { windup: { crouch: 0.45, lean: 0.05, legL: [-0.6, 0, 0], legR: [0.5, 0, 0], spin: [0, -0.35, 0], chest: [0, -0.3, 0], neck: [0, 0.1, 0], head: [-0.2, 0.2, 0],
                armR: [-2.6, 0, -0.3], elbowR: [-1.6, 0, 0], pitch: -3.4, armL: [-1.6, 0, 0.2], elbowL: [-1.4, 0, 0] },
      strike: struck, follow: deeper },
    // ... the ball lifted a hand's width off the stones and struck again: the knell
    { windup: { ...deeper, crouch: 0.3, lean: 0.42, chest: [0.38, 0, 0], armR: [-1.45, 0, 0.05], pitch: 0.4 }, strike: { ...deeper, crouch: 0.42, lean: 0.58 },
      follow: { ...deeper, crouch: 0.44, lean: 0.6, chest: [0.55, 0, 0] } }] };
  // Every clapper angle above is a `pitch`, the way the shaft points; here it becomes the weapon bone's angle.
  for (const [id, P] of Object.entries(ATTACK_POSES)) if (id.startsWith('ringer')) for (const h of P.hits) for (const k of ['windup', 'strike', 'follow']) {
    const q = h[k]; if (!q || !('pitch' in q)) continue;
    const { pitch, ...rest } = q, x = b => (rest[b] ? rest[b][0] : 0);
    h[k] = { ...rest, weapon: [pitch + 0.08 - x('armR') - x('elbowR') - x('chest') - (rest.lean || 0), 0, 0] };
  }
  // In-between keys (pass 142, docs/bosses/system.md 3; `via`, js/attack-anim.js), every one `rel`, from each hit's own key
  // poses (as the castellans', pass 139): a last hand's breadth of wind before the blow; her hips and chest lead while the
  // clapper and her arms trail a beat behind and then whip through (the ball's weight); her weight sinks on after it.
  // `toward(a, b, k)`: k of the way from pose a to pose b, per channel, each at most 0.45 rad.
  const BODY = ['spin', 'chest'], LIMB = ['armR', 'elbowR', 'armL', 'elbowL', 'weapon', 'legL', 'legR', 'kneeL', 'kneeR'];
  const toward = (a, b, k, names) => Object.fromEntries(names.filter(n => a[n] && b[n])
    .map(n => [n, a[n].map((v, i) => Math.max(-0.45, Math.min(0.45, k * (b[n][i] - v))))]));
  const inBetween = h => ({
    windup: [{ t: 0.8, rel: true, crouch: 0.02, ...toward(h.strike, h.windup, 0.08, [...BODY, ...LIMB]) }],
    active: [{ t: 0.6, rel: true, crouch: 0.04, lean: 0.03, ...toward(h.windup, h.strike, 0.3, BODY), ...toward(h.windup, h.strike, -0.25, LIMB) }],
    follow: [{ t: 0.5, rel: true, crouch: 0.05, lean: 0.06, ...toward(h.strike, h.follow, 0.3, [...BODY, ...LIMB]) }],
  });
  // (pass 142, the bars-1 round) every wind-up gets to its own pose fast and then gathers: from the slow inOutSine start
  // her moves all looked like the clapper at rest for their first third, so four strips shared one wind-up.
  for (const [id, P] of Object.entries(ATTACK_POSES)) if (/^ringer[A-Z]/.test(id)) {
    P.ease = { ...P.ease, windup: 'outCubic' };
    P.hits = P.hits.map(h => ({ ...h, via: { ...inBetween(h), ...(h.via || {}) } }));
  }
}

// ---- the boss -----------------------------------------------------------------------------------------------------------
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  // A knell: a ring along the floor from `from` to `to` m in `time` s, `width` m thick. It runs out slowly enough to be
  // seen coming and jumped (its band passes in under 0.2 s, inside a roll's i-frames too); a hit's `active` lasts as
  // long as its ring, and js/ring-waves.js draws it where the hitbox is.
  const RING = (from, to, width, time) => ({ w: 1, h: 0.6, d: 1, fwd: 0, y: 0.3, ground: true, ring: { from, to, width, time } });
  const knell = (from, to, width, time, extra = {}) => ({ active: time, box: RING(from, to, width, time), ...extra });
  const STAMP = { w: 1.6, h: 1.0, d: 2.0, fwd: 1.0, y: 0.5 };   // (pass 142) the fettered foot coming down before her
  const RINGER = {
    id: 'ringer', model: 'ringerOfThrale', name: 'The Ringer',
    frameTop: 1.25,   // (pass 381) its drawn figure's top over its height: the lock camera keeps it under the boss bar (CONFIG.lock.top)
    description: "Bellbrawl's champion, chained inside the ring for ringing its bell without leave; now she wears the bell. Her chain broke long ago and she hasn't noticed: she keeps to its circle and calls across it. Jump the knell along the floor.",
    scale: 2.0, bulk: 1.15, radius: 0.7, color: 0x8a8478, weapon: 'club', idle: 'sway',
    visual: { skin: 0xb0a8a0, roughness: 0.75, rim: 0.9 },
    hp: 3000, poise: 220, speed: 2.6, turnRate: 3.2, trackRate: 1.8, approach: 0.55, kite: 0.1,
    cooldown: [1.7, 3.4], flinchTime: 0, staggerTime: 1.5, parriedTime: 1.9, deathFade: 6,
    defaultPhases: ['chained', 'tolling'],
    phases: {
      // Chained: she cannot leave the circle her chain let her reach (8.5 m round where she stands).
      chained: { hp: 3000, tether: 8.5,
        attacks: ['strikeHour', 'changeRinging', 'risingToll', 'clapperDrive', 'fetterStamp', 'backstroke', 'callAcross', 'callPunish'] },
      // Past half her strength she steps over the line, and rings the hours.
      tolling: { at: 0.5, name: 'The Ringer, Over the Ropes', opener: 'overTheLine', cooldown: [1.19, 2.55], approach: 0.75, kite: 0.05, speed: 3.0, trackRate: 2.1,
        attacks: ['strikeHour2', 'changeRinging', 'risingToll', 'clapperDrive', 'fetterStamp2', 'backstroke', 'callAcross', 'callPunish',
                  'overTheLine', 'nineTailors', 'peal', 'outOfTheRing'] },
    },
    attacks: [
      // ---- chained ------------------------------------------------------------------------------------------------------
      // The Hour Struck: the ball hung down her back, held, brought over onto you. Step aside, not back.
      { id: 'strikeHour', signal: 'blue', name: 'The Hour Struck', anim: 'chop', pose: 'ringerHourStruck', tracking: { rate: 2.0, commit: 0.6 }, markers: glint(0),
        hits: [{ startup: 1.45, active: 0.14, follow: 0.5, hold: { at: 0.6, time: [0.35, 1.0], chance: 0.6 } }], recovery: 2.38,
        damage: 44, heavy: true, poise: 75, knock: 8, lunge: 1.2, range: 4.0, box: { w: 1.8, h: 3.2, d: 4.4, fwd: 2.5, y: 1.2 },
        impact: { ring: 2.6, crack: 1.4, dust: 14, shake: 0.12 } },
      // Change Ringing: low at the knees from her left (jump it or roll it), then high across from her right.
      { id: 'changeRinging', signal: 'blue', name: 'Change Ringing', anim: 'sweep', pose: 'ringerChangeRinging', tracking: { rate: 2.6, commit: 0.6 }, markers: glint(0, 1),
        hits: [{ startup: 0.95, active: 0.16, follow: 0.47, box: { w: 6.5, h: 0.9, d: 3.6, fwd: 1.6, y: 0.45 } },
               { startup: 0.6, active: 0.16, follow: 0.35, box: { w: 6.5, h: 1.2, d: 3.6, fwd: 1.6, y: 1.9 } }], recovery: 1.7,
        followUps: [{ attack: 'backstroke', if: 'behind', chance: 0.35 }],
        damage: 28, poise: 45, knock: 6, lunge: 1.4, range: 3.8, box: { w: 6.5, h: 0.9, d: 3.6, fwd: 1.6, y: 0.45 } },
      // The Rising Toll: from between her feet, up and over. Late: roll at the last moment.
      { id: 'risingToll', signal: 'blue', name: 'The Rising Toll', anim: 'overhead', pose: 'ringerRisingToll', tracking: { rate: 2.8, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 1.15, active: 0.14, follow: 0.4 }], recovery: 1.87,
        damage: 36, heavy: true, poise: 60, knock: 9, lunge: 1.6, range: 3.6, box: { w: 1.8, h: 3.4, d: 3.4, fwd: 1.9, y: 1.5 } },
      // The Clapper Drive: a short jab to draw you in, then the long drive.
      { id: 'clapperDrive', signal: 'blue', name: 'The Clapper Drive', anim: 'thrust', pose: 'ringerClapperDrive', tracking: { rate: 3.0, commit: 0.7 }, markers: glint(0, 1),
        hits: [{ startup: 0.8, active: 0.1, follow: 0.47, box: { w: 1.0, h: 1.4, d: 2.8, fwd: 1.9, y: 1.2 } },
               { startup: 0.55, active: 0.14, follow: 0.35, hold: { at: 0.6, time: [0.2, 0.6], chance: 0.45 } }], recovery: 1.7,
        damage: 28, poise: 45, knock: 7, lunge: 3.0, range: 4.4, box: { w: 1.2, h: 1.4, d: 4.4, fwd: 2.7, y: 1.2 } },
      // The Fetter Stamp: the knee up, the fettered foot stamped down on you (parry the fetter, pass 142); a ring runs out of
      // the stones after it (jump or roll it). It flows on into the rising toll or the hour struck.
      { id: 'fetterStamp', signal: 'blue', name: 'The Fetter Stamp', anim: 'stomp', pose: 'ringerFetterStamp', tracking: { rate: 1.8, commit: 0.5 }, chance: 0.45, markers: glint(0),
        hits: [{ tell: 'footL', startup: 0.95, active: 0.12, follow: 0.3, box: STAMP, impact: { ring: 1.6, crack: 1.2, dust: 8, shake: 0.08 } },
               { tell: 'footL', startup: 0.48, follow: 0.2, noParry: true, ...knell(0.8, 5.5, 1.4, 0.45), impact: { ring: 2.6, crack: 0, dust: 12, shake: 0.1 } }], recovery: 1.2,
        followUps: [{ attack: 'risingToll', if: 'near', chance: 0.29 }, { attack: 'strikeHour', if: 'any', chance: 0.18 }],
        damage: 22, poise: 35, knock: 6, lunge: 0.4, range: 2.8, box: STAMP },
      // Behind her: a look over her shoulder and the clapper swung back round. Parry it (pass 142).
      { id: 'backstroke', signal: 'blue', name: 'The Backstroke', anim: 'sweep', pose: 'ringerBackstroke', markers: glint(0), when: 'behind', tracking: { rate: 1, commit: 0.3 }, chance: 4,
        hits: [{ startup: 0.7, active: 0.14, follow: 0.3 }], recovery: 1.53,
        damage: 24, poise: 40, knock: 8, lunge: 0, range: 3.4, box: { w: 3.6, h: 2.0, d: 3.0, fwd: -1.5, y: 1.0 } },
      // Calling Across the Ring: from inside her circle, to you standing off: the clapper listened to, then struck on the
      // floor. The knell runs out to 20 m. Jump it (or roll through it); a shield does not stop it.
      { id: 'callAcross', signal: 'red', name: 'Calling Across the Ring', anim: 'chop', pose: 'ringerCallAcross', noParry: true, rollOnly: true, tracking: { rate: 2.0, commit: 0.8 },
        minRange: 6, chance: 0.5,
        hits: [{ startup: 1.5, follow: 0.4, hold: { at: 0.7, time: [0.2, 0.7], chance: 0.5 }, ...knell(1, 20, 1.4, 1.5), impact: { ring: 3.0, crack: 1.0, dust: 12, shake: 0.1 } }],
        recovery: 2.04, damage: 24, poise: 30, knock: 5, lunge: 0, range: 20, box: RING(1, 20, 1.4, 1.5) },
      // Drinking where she can see it: the same call, sooner.
      { id: 'callPunish', signal: 'red', name: 'Calling Across the Ring', anim: 'chop', pose: 'ringerCallAcross', noParry: true, rollOnly: true, when: 'healing', tracking: { rate: 2.6, commit: 0.8 },
        minRange: 4, chance: 3,
        hits: [{ startup: 0.95, follow: 0.4, ...knell(1, 20, 1.4, 1.5), impact: { ring: 3.0, crack: 1.0, dust: 12, shake: 0.1 } }],
        recovery: 1.7, damage: 26, poise: 30, knock: 5, lunge: 0, range: 20, box: RING(1, 20, 1.4, 1.5) },
      // ---- over the line ------------------------------------------------------------------------------------------------
      // The Hour Struck twice: the ball struck again where it lies, and a knell runs out from it.
      { id: 'strikeHour2', signal: 'blue', name: 'The Hour Struck', anim: 'chop', pose: 'ringerHourStruck2', tracking: { rate: 2.2, commit: 0.6 }, markers: glint(0),
        hits: [{ startup: 1.35, active: 0.14, follow: 0.6, hold: { at: 0.6, time: [0.3, 0.9], chance: 0.55 }, impact: { ring: 2.6, crack: 1.4, dust: 14, shake: 0.12 } },
               { startup: 0.45, follow: 0.45, noParry: true, ...knell(1, 10, 1.5, 0.7), impact: { ring: 3.4, crack: 0, dust: 12, shake: 0.1 } }], recovery: 2.21,
        damage: 44, heavy: true, poise: 75, knock: 8, lunge: 1.2, range: 4.0, box: { w: 1.8, h: 3.2, d: 4.4, fwd: 2.5, y: 1.2 } },
      // Two Fetters: the left foot stamped on you (parry it) and its ring, then the right, wider (jump it).
      { id: 'fetterStamp2', signal: 'blue', name: 'The Fetter Stamp', anim: 'stomp', pose: 'ringerFetterStamp2', tracking: { rate: 1.8, commit: 0.5 }, chance: 0.45, markers: glint(0),
        hits: [{ tell: 'footL', startup: 0.9, active: 0.12, follow: 0.3, box: STAMP, impact: { ring: 1.6, crack: 1.2, dust: 8, shake: 0.08 } },
               { tell: 'footL', startup: 0.48, follow: 0.3, noParry: true, ...knell(0.8, 5.5, 1.4, 0.45), impact: { ring: 2.6, crack: 0, dust: 12, shake: 0.1 } },
               { tell: 'footR', startup: 0.65, follow: 0.3, noParry: true, ...knell(1, 9, 1.6, 0.6), impact: { ring: 4.0, crack: 1.8, dust: 18, shake: 0.14 } }], recovery: 1.5,
        followUps: [{ attack: 'risingToll', if: 'near', chance: 0.29 }, { attack: 'peal', if: 'any', chance: 0.15 }],
        damage: 24, poise: 40, knock: 7, lunge: 0.4, range: 2.8, box: STAMP },
      // Over the Line (the phase opener): the clapper raised high, her arm flung wide, her face lifted; brought down on
      // the floor where her circle ends (parry the ball, pass 142), and the great knell runs out to the walls (jump it).
      { id: 'overTheLine', signal: 'blue', name: 'Over the Ropes', anim: 'chop', pose: 'ringerOverTheLine', markers: glint(0), tracking: { rate: 1.6, commit: 0.6 }, chance: 0.1,
        hits: [{ startup: 1.6, active: 0.16, follow: 0.7, box: { w: 3.2, h: 2.4, d: 3.6, fwd: 1.4, y: 1.0 }, impact: { ring: 3.6, crack: 1.8, dust: 20, shake: 0.18 } },
               { startup: 0.35, follow: 0.5, noParry: true, ...knell(1, 22, 1.6, 1.6), impact: { ring: 5.0, crack: 0, dust: 14, shake: 0.12 } }],
        recovery: 2.72, damage: 40, heavy: true, poise: 70, knock: 9, lunge: 0.6, range: 3.6, box: { w: 3.2, h: 2.4, d: 3.6, fwd: 1.4, y: 1.0 } },
      // The Nine Tailors: knelt, she counts them out: three knells at a steady pace, then a fourth, heavier and wider.
      // Jump each on the beat; her body is open between them.
      { id: 'nineTailors', signal: 'red', name: 'The Nine Tailors', anim: 'chop', pose: 'ringerNineTailors', noParry: true, rollOnly: true, tracking: { rate: 1.2, commit: 0.4 }, chance: 0.3,
        hits: [{ startup: 1.4, follow: 0.4, ...knell(1, 12, 1.2, 0.9), impact: { ring: 2.4, crack: 0.8, dust: 8, shake: 0.06 } },
               { startup: 0.5, follow: 0.4, ...knell(1, 12, 1.2, 0.9), impact: { ring: 2.4, crack: 0, dust: 8, shake: 0.06 } },
               { startup: 0.5, follow: 0.4, ...knell(1, 12, 1.2, 0.9), impact: { ring: 2.4, crack: 0, dust: 8, shake: 0.06 } },
               { startup: 0.95, follow: 0.5, ...knell(1, 20, 1.6, 1.4), impact: { ring: 4.4, crack: 1.6, dust: 18, shake: 0.14 } }],
        recovery: 2.72, damage: 20, poise: 30, knock: 5, lunge: 0, range: 12, box: RING(1, 12, 1.2, 0.9) },
      // The Peal: four quick blows from the shoulders, left, right, left, the last into the floor with a short knell.
      { id: 'peal', signal: 'blue', name: 'The Peal', anim: 'chop', pose: 'ringerPeal', tracking: { rate: 3.0, commit: 0.65 }, markers: glint(0, 1, 2),
        hits: [{ startup: 0.75, active: 0.12, follow: 0.43 }, { startup: 0.38, active: 0.12, follow: 0.43 }, { startup: 0.38, active: 0.12, follow: 0.43 },
               { startup: 0.65, follow: 0.4, noParry: true, ...knell(0.8, 6, 1.4, 0.45), impact: { ring: 2.8, crack: 1.2, dust: 12, shake: 0.1 } }],
        recovery: 2.04, damage: 24, poise: 35, knock: 5, lunge: 1.6, range: 3.6, box: { w: 2.4, h: 2.6, d: 3.6, fwd: 1.9, y: 1.2 } },
      // Out of the Ring: a crouch, the clapper over her shoulder; a leap, and it comes down where she lands (parry it, pass
      // 142), a knell after (jump it).
      { id: 'outOfTheRing', signal: 'blue', name: 'Out of the Ring', anim: 'chop', pose: 'ringerOutOfTheRing', markers: glint(0), tracking: { rate: 2.4, commit: 0.5 }, minRange: 5, chance: 0.35,
        hits: [{ startup: 1.4, active: 0.14, follow: 0.65, leap: { from: 0.45, max: 13, short: 1.4 }, impact: { ring: 4.6, crack: 2.2, dust: 22, shake: 0.18 } },
               { startup: 0.35, follow: 0.5, noParry: true, ...knell(1, 9, 1.5, 0.55), impact: { ring: 3.6, crack: 0, dust: 10, shake: 0.1 } }],
        recovery: 2.89, damage: 46, heavy: true, poise: 85, knock: 10, lunge: 0, range: 13, box: { w: 2.4, h: 2.8, d: 4.4, fwd: 2.4, y: 1.0 } },
    ],
  };
  ENEMY_DEFS.push(RINGER); ENEMY_BY_ID[RINGER.id] = RINGER;
}

