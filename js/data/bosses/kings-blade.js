'use strict';
// ============================================================================
// The King's Blade, the navy's finest swordsman, the boss of Frostgate (STORY.md 5; docs/bosses/kings-blade.md)
// ============================================================================
// The rival: sword and round shield, and he fights as the player once did. He waits behind the shield and answers. His
// patience is On Guard: the shield high, the sword laid level over its rim. A blow into its front is turned and answered at
// once (a hit's `counter`, js/enemy.js takeHit); a stun (E, a heavy blow on a boss) breaks the stance and he is open; wait it
// out and the sword comes over the rim. Every Finishing Blow that leaves him standing, he kneels, the sword planted
// point-down in the ice, his head bowed (`brokenPose`): not yet beaten, but he has seen you.
// Past half (`emberWorn`, Hard Frost) the rime takes his shield, the guard is gone and he comes at you: the Salute (the
// navy's sword salute, then the blade driven into the ice and the frost running out), Frostgate Holds (the salute held:
// three blows landed through it and he kneels, open), Count of Three, the Ice Leap and the Rime Shield. Running the Ice
// (pass 434) is the island's own in both phases: he skims the frozen parade ground on his boots, the blade low across
// your shins (red: jump it or dodge it).
//
// Every wind-up is its own. On Guard (shield high, sword over the rim); the Riposte (the shield drawn back); Parade Drill
// (the sword wound back at the right hip behind the shield); the Long Lunge (drawn back at the shoulder, point at you);
// Boarding Rush (shoulder down behind the shield); Icebreaker (the shield a roof, the sword laid back under it); Running
// the Ice (sunk low on the back leg, the sword trailed low behind). Hard Frost: the Salute (the hilt at his chin, the blade
// straight up before his mask); Frostgate Holds (the same, held); Count of Three (hunched behind the shield, the sword
// cocked over it); the Ice Leap (sunk low to spring, the sword trailed low behind, point back, higher); the Rime Shield
// (the shield flung out wide). A blow the shield strikes is told on the shield (`tell`).
// Blade angles are a `pitch` (0 level ahead, -1.57 straight up, positive dips the point) and the shield's a `face` (the
// left forearm's angle: -1.57 the shield faced straight ahead, 0 faced at the floor), both worked out into the bone
// angles by the loop after the poses. Attack ids are the old fight's (saves, replays and tests name them).

// ---- his figure: built in Blender, tools/blender/kings_blade.py, packed as js/baked/kings-blade.js -----------------------
// One piece per bone. Pass 434 (S4b): a broad duellist in a winter greatcoat to the ankle, a dark fur mantle round his
// shoulders, a gunmetal duelling mask with black sockets and lit ice-blue slits, a tall bicorne with a white plume, a
// gunmetal cuirass and a great layered pauldron on the shield shoulder, a gold epaulette on the other, a long torn red
// cape, a long sword with a swept gold hilt and a big round shield with a gold seven-pointed star. Frostgate's rime
// (`frost`) grows over the shield, the pauldron and the bicorne in his second phase.
{
  const PST = { spin: [0, -0.1, 0.03], chest: [0.03, 0.16, -0.04], neck: [0.04, 0, 0], head: [0.02, -0.06, 0.04], armR: [-0.12, 0, 0], elbowR: [-0.25, 0, 0],
    armL: [-0.05, 0, 0], elbowL: [-1.45, 0, 0], weapon: [0, 0, 0], legL: [-0.1, 0, 0.04], kneeL: [0.2, 0, 0], legR: [0.02, 0, -0.03] };   // upright; the shield carried before him at the hip; (pass 452) his weight on the right leg, hips and shoulders turned against each other: not a doll's stance
  const flat = (tint, decay = 0) => ({ tex: 'abbeyLinen', tint, decay });
  const bonesOf = {
    head: ['mask', 'skin', 'eye', 'dark', 'hair', 'trim', 'hat', 'gold', 'plume', 'frost'], neck: ['dark'],
    chest: ['coat', 'trim', 'fur', 'steel', 'gold', 'frost'], spin: ['coat', 'trim', 'trousers'],
    armL: ['coat'], armR: ['coat'], elbowL: ['coat', 'steel', 'boots', 'shield', 'gold', 'back', 'frost'], elbowR: ['coat', 'trim', 'boots'],
    legL: ['trousers'], legR: ['trousers'], kneeL: ['boots', 'steel'], kneeR: ['boots', 'steel'],
    weapon: ['blade', 'gold', 'grip'],
  };
  MODEL_DEFS.kingsBlade = {
    extends: 'hollowBase', faction: 'frostgate', budget: 'boss', fit: 1.0, limbSides: 8, rim: 0.5,
    limbs: {},   // both arms the rig's own length: the figure is built with both elbows at 1.25 (hollowBase's long left arm is not his)
    proportions: { shoulderX: 0.31, torsoW: 0.22, torsoD: 0.16, armR: 0.065, legR: 0.085, headR: 0.15, handR: 0.06, footLen: 0.32 },
    posture: PST,
    stature: { legs: 1.25, arms: 1.05, head: 1.1, hem: 0.6, neck: 0.05 },   // (pass 452) long legs and a neck (judges 442: a doll's body, no neck)
    materials: {
      skin: { tex: 'paleSkin', tint: 0xd8a090, decay: 0.15 },   // (pass 452) his own jaw under the half mask
      mask: { tex: 'abbeyLinen', tint: 0x8a96aa, value: 0.6, decay: 0, rim: 0.25 },   // a gunmetal duelling mask, black sockets round the lit slits (pass 434; pass 291's pale mask read as a blank); (pass 442) plain and even, a value step down (in cel the tint is the hue, the texture the value) with a low rim, so its bands show the brow, nose and jaw (rogueSteel's mottling and a pale rim read to the figure judges as a blank or crude face)
      eye: { glow: 0xc8f6ff },   // ice-blue light in the mask's slits
      dark: { tex: 'ashSoot', tint: 0x14141c, decay: 0.2 },
      hair: { tex: 'ashSoot', tint: 0x15131a, decay: 0 }, hat: { tex: 'ashSoot', tint: 0x16161c, decay: 0, rim: 0.3 },
      plume: { tex: 'abbeyLinen', tint: 0xf2f6ff, decay: 0, rim: 0.5 },
      steel: { tex: 'rogueSteel', tint: 0x9aa6bc, decay: 0, rim: 0.8 },   // cuirass, pauldron, vambrace, knee cops: (pass 434) gunmetal, so the blade stays the brightest thing on him
      fur: { tex: 'margitFur', tint: 0x5a606c, decay: 0.1 },   // (pass 434) the winter fur mantle round his shoulders
      coat: { tex: 'rogueHood', tint: 0x3450c8, decay: 0.15 },   // navy (pass 434: ashSoot drew him all black, duelistVelvet purple, pass 291's bright blue a toy soldier); (pass 442) a step lighter, so the coat's folds read in the dusk arenas
      trim: { tex: 'rottenCloth', tint: 0x8a1818, decay: 0.1 },   // collar, cuff, sash and the torn cape: an old blood red
      gold: { tex: 'abbeyLinen', tint: 0xd8b04a, decay: 0.1, rim: 0.5 },   // (pass 291) brass gone dull with salt, still clear yellow (pass 269: worn gilt went orange-red in the warm light)
      trousers: { tex: 'ashSoot', tint: 0x161a2e, decay: 0.1 }, boots: { tex: 'ashSoot', tint: 0x1a1818, decay: 0 },
      shield: { tex: 'ashSoot', tint: 0x2a3f9a, decay: 0.2, rim: 0.4 },   // (pass 291) the night navy of his coat, a step lighter, scarred
      back: { tex: 'paviseWood', tint: 0x5a4a3e, decay: 0.2 },
      blade: { tex: 'abbeyLinen', tint: 0xf0f4ff, decay: 0, rim: 1.2, steel: true },   // bright steel, the brightest thing on him (pass 269's first judge: dented steel read as a dark line)
      grip: { tex: 'crackedLeather', tint: 0x2a1810, decay: 0.2 },
      frost: { tex: 'abbeyLinen', tint: 0x9cd4f4, decay: 0, rim: 0.6 },   // Frostgate's rime, shown by his second phase's `reveal` (pass 434: lit ice, not a glow: the glow whitened him)
    },
    body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
    bones: {},   // no loincloths (the base's loin bones)
    parts: Object.entries(bonesOf).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `kingsBlade:${bone}__${s}`, bone, slot: s, tile: 0.42,
      ...(bone === 'weapon' ? { weapon: true } : {}) }))),
    weapon: null,          // the sword is part of the figure (the `weapon: true` pieces above)
    weaponRest: 1.15,      // at rest its point is low before him (the `sway` idle)
    hidden: ['frost'],     // the rime: shown by his second phase's `reveal`
    guardArm: { armL: [-0.85, 0, -0.12], elbowL: [-0.78, 0, 0] },   // guarding: the shield high before his chest, faced at you
    shieldTell: { bone: 'elbowL', at: [0, -0.43, 0] },   // a shield blow's wind-up glows on the shield's face, not the sword
    // (pass 152, docs/bosses/system.md 4) a sword blow's wind-up tell sits on the blade's edge, and a heavy grows it there
    // instead of washing the whole body orange.
    edgeTell: { slot: 'blade', size: 0.42, along: 0.85 },
    softJoints: { chest: 0.3, neck: 0.08, armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1, legL: 0.16, legR: 0.16, kneeL: 0.12, kneeR: 0.12 },
    skirt: { from: 0.9, to: 0.3, take: 0.6, width: 0.12 },   // the coat's skirts move as cloth over his thighs
    eyes: null,
    anim: {
      idle: { breathRate: 0.8, breath: 0.012, headDrift: 0.02, sway: 0.006, twitch: 0 }, walk: { twist: 0.05, roll: 0.03, headNod: 0.02, elbow: 0.08, drag: 0 },
      flinch: { head: 0.3, chest: 0.3, arms: 0.2 }, death: { buckle: 0.8, slump: 0.9 }, cloth: [],
    },
  };

  // ---- key poses (js/data/attack-poses.js format) -----------------------------------------------------------------------
  const swing = { windup: 'inOutCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' };
  const stance = { crouch: 0.14, legL: [-0.4, 0, 0], legR: [0.32, 0, 0] };

  // The Oath Guard: the shield high, its left shoulder to you, the sword laid level over the rim; held. If nothing comes,
  // the sword goes over the rim at you.
  const oath = { ...stance, crouch: 0.16, lean: 0.05, spin: [0, -0.12, 0], chest: [0, -0.1, 0], head: [0.05, 0.35, 0],
    armL: [-0.85, 0, -0.1], face: -1.62, armR: [-1.35, 0, 0.5], elbowR: [-0.6, 0, 0], pitch: 0.04 };
  const overRim = { crouch: 0.26, lean: 0.3, legL: [-0.9, 0, 0], kneeL: [0.5, 0, 0], legR: [0.55, 0, 0], spin: [0, -0.05, 0], head: [0.05, 0.2, 0],
    armL: [-0.7, 0, -0.1], face: -1.5, armR: [-1.55, 0, 0.3], elbowR: [-0.05, 0, 0], pitch: -0.6 };
  ATTACK_POSES.kbOath = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.06 },
    hits: [{ windup: oath, strike: overRim, follow: { ...overRim, lean: 0.35 } }] };

  // The Answer: the blow turned, the shield drawn back and driven into you; then the sword, high and down across.
  const drawShield = { ...stance, crouch: 0.2, spin: [0, 0.35, 0], chest: [0, 0.1, 0], head: [0, -0.3, 0],
    armL: [-0.3, 0, 0.3], face: -1.2, armR: [-0.7, 0, -0.3], elbowR: [-0.3, 0, 0], pitch: 0.4 };
  const bash = { crouch: 0.22, lean: 0.25, legL: [-0.8, 0, 0], kneeL: [0.4, 0, 0], legR: [0.5, 0, 0], spin: [0, -0.5, 0], chest: [0.05, -0.1, 0], head: [0, 0.4, 0],
    armL: [-1.3, 0, -0.25], face: -1.58, armR: [-0.8, 0, -0.4], elbowR: [-0.3, 0, 0], pitch: 0.5 };
  const highR = { ...stance, crouch: 0.16, lean: -0.05, spin: [0, -0.6, 0], chest: [-0.1, -0.2, 0], head: [0, 0.45, 0],
    armL: [-0.9, 0, -0.1], face: -1.5, armR: [-2.25, 0, -0.5], elbowR: [-1.0, 0, 0], pitch: -2.4 };
  const downL = { crouch: 0.28, lean: 0.35, legL: [-0.7, 0, 0], legR: [0.45, 0, 0], spin: [0, 0.55, 0], chest: [0.25, 0.3, 0], head: [0, -0.3, 0],
    armL: [-0.45, 0, 0.25], face: -1.25, armR: [-0.85, 0, 0.6], elbowR: [0, 0, 0], pitch: 0.75 };
  ATTACK_POSES.kbAnswer = { ease: swing, lag: { weapon: 0.08, armR: 0.04 },
    hits: [{ windup: drawShield, strike: bash, follow: bash }, { windup: highR, strike: downL, follow: { ...downL, spin: [0, 0.7, 0] } }] };

  // Keeping the River: the sword wound back at the right hip, the shield before it; across at the waist, then back up
  // from low on its left to high on its right, a step in; the shield driven after it.
  const wound = { ...stance, crouch: 0.2, spin: [0, -0.9, 0], chest: [0, -0.3, 0], head: [0, 0.75, 0],
    armL: [-0.8, 0, -0.1], face: -1.55, armR: [-1.1, 0, -1.0], elbowR: [-0.3, 0, 0], pitch: 0.15 };
  const across = { crouch: 0.22, lean: 0.15, legL: [-0.55, 0, 0], legR: [0.4, 0, 0], spin: [0, 0.8, 0], chest: [0.05, 0.3, 0], head: [0, -0.55, 0],
    armL: [-0.5, 0, 0.4], face: -1.2, armR: [-1.4, 0, 0.75], elbowR: [0, 0, 0], pitch: 0.1 };
  const lowL = { ...across, crouch: 0.3, spin: [0, 0.9, 0], armR: [-0.6, 0, 0.7], pitch: 0.9 };
  const rising = { crouch: 0.12, lean: -0.05, legL: [-0.5, 0, 0], legR: [0.35, 0, 0], spin: [0, -0.7, 0], chest: [-0.1, -0.3, 0], head: [0, 0.5, 0],
    armL: [-0.8, 0, 0], face: -1.55, armR: [-2.3, 0, -0.6], elbowR: [-0.2, 0, 0], pitch: -1.7 };
  const risen = { ...rising, armR: [-2.5, 0, -0.7], pitch: -2.0 };
  const shove = { crouch: 0.22, lean: 0.3, legL: [-0.85, 0, 0], kneeL: [0.4, 0, 0], legR: [0.55, 0, 0], spin: [0, -0.45, 0], head: [0, 0.35, 0],
    armL: [-1.35, 0, -0.2], face: -1.6, armR: [-1.8, 0, -0.5], elbowR: [-0.2, 0, 0], pitch: -0.8 };
  ATTACK_POSES.kbRiver = { ease: swing, lag: { weapon: 0.08, armR: 0.05 }, hits: [
    { windup: wound, strike: across, follow: { ...across, spin: [0, 1.0, 0] } },
    { windup: lowL, strike: rising, follow: risen },
    { windup: { ...risen, spin: [0, 0.3, 0], armL: [-0.3, 0, 0.35], face: -1.2 }, strike: shove, follow: shove }] };

  // The King's Reach: drawn back at the shoulder, the point at you over the shield; a long lunge.
  const drawn = { ...stance, crouch: 0.26, legL: [-0.5, 0, 0], legR: [0.45, 0, 0], spin: [0, -0.45, 0], chest: [0, -0.2, 0], head: [0, 0.45, 0],
    armL: [-0.9, 0, 0.1], face: -1.6, armR: [-0.55, 0, 0], elbowR: [-1.5, 0, 0], pitch: 0.0 };
  const lunge = { crouch: 0.35, lean: 0.4, legL: [-1.1, 0, 0], kneeL: [0.8, 0, 0], legR: [0.75, 0, 0], spin: [0, 0.05, 0], chest: [0.15, 0.05, 0], head: [0, -0.1, 0],
    armL: [-0.2, 0, 0.5], face: -0.6, armR: [-1.55, 0, 0], elbowR: [0, 0, 0], pitch: -0.3 };
  ATTACK_POSES.kbReach = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.05 },
    hits: [{ windup: drawn, strike: lunge, follow: { ...lunge, lean: 0.45 } }] };

  // The Shield Wall: its shoulder down behind the shield, a run, the shield first; then a cut over it.
  const wall = { crouch: 0.3, lean: 0.35, legL: [-0.6, 0, 0], legR: [0.5, 0, 0], spin: [0, -0.6, 0], chest: [0.1, -0.1, 0], head: [-0.1, 0.45, 0],
    armL: [-1.0, 0, -0.2], face: -1.6, armR: [-0.3, 0, -0.3], elbowR: [-0.3, 0, 0], pitch: 0.45 };
  const rammed = { ...wall, crouch: 0.25, lean: 0.45, legL: [-0.9, 0, 0], kneeL: [0.4, 0, 0], legR: [0.6, 0, 0], spin: [0, -0.7, 0], armL: [-1.3, 0, -0.25], face: -1.6 };
  ATTACK_POSES.kbWall = { ease: swing, lag: { weapon: 0.08 },
    hits: [{ windup: wall, strike: rammed, follow: rammed }, { windup: highR, strike: downL, follow: { ...downL, spin: [0, 0.7, 0] } }] };

  // The Crown's Weight: the shield held up flat over its head like a roof, the sword laid back beneath it; the shield
  // swept away to its side as the sword comes straight down out from under it.
  const high = { crouch: 0.14, lean: -0.08, legL: [-0.5, 0, 0], legR: [0.35, 0, 0], chest: [-0.15, 0.1, 0], head: [-0.15, 0, 0],
    armL: [-2.7, 0, -0.3], face: -3.0, armR: [-2.6, 0, -0.3], elbowR: [-1.6, 0, 0], pitch: -3.35 };
  const down = { crouch: 0.36, lean: 0.5, legL: [-0.85, 0, 0], kneeL: [0.35, 0, 0], legR: [0.55, 0, 0], chest: [0.35, -0.1, 0], head: [0.1, 0, 0],
    armL: [-0.3, 0, 0.75], face: -0.9, armR: [-1.05, 0, -0.05], elbowR: [0, 0, 0], pitch: 0.2 };   // (pass 269) at his size 0.6 sank the blade 0.18 m into the ice
  ATTACK_POSES.kbCrown = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.1 },
    hits: [{ windup: high, strike: down, follow: { ...down, crouch: 0.35, lean: 0.5 } }] };

  // Gives Ground: struck, it springs back with a parting cut, then comes again with the reach.
  const recoil = { crouch: 0.3, lean: -0.2, legL: [-0.2, 0, 0], legR: [0.6, 0, 0], kneeR: [0.4, 0, 0], spin: [0, -0.6, 0], head: [0, 0.5, 0],
    armL: [-0.9, 0, -0.1], face: -1.6, armR: [-1.2, 0, -0.8], elbowR: [-0.3, 0, 0], pitch: 0.2 };
  const parting = { crouch: 0.2, lean: 0.05, legL: [-0.4, 0, 0], legR: [0.4, 0, 0], spin: [0, 0.6, 0], chest: [0, 0.25, 0], head: [0, -0.4, 0],
    armL: [-0.7, 0, 0.2], face: -1.4, armR: [-1.3, 0, 0.7], elbowR: [0, 0, 0], pitch: 0.2 };
  ATTACK_POSES.kbGround = { ease: swing, lag: { weapon: 0.08 },
    hits: [{ windup: recoil, strike: parting, follow: parting }, { windup: drawn, strike: lunge, follow: { ...lunge, lean: 0.45 } }] };

  // The Turn: you are behind it; a look over its left shoulder, and the sword comes round.
  const turn = { crouch: 0.25, lean: 0.1, legL: [-0.3, 0, 0], legR: [0.4, 0, 0], spin: [0, -1.5, 0], chest: [0.05, -0.5, 0], neck: [0, 0.3, 0], head: [0, 0.4, 0],
    armL: [-0.6, 0, 0.8], face: -1.0, armR: [-1.4, 0, -1.1], elbowR: [0, 0, 0], pitch: 0.2 };
  ATTACK_POSES.kbTurn = { ease: swing, lag: { weapon: 0.1 }, hits: [{
    windup: { crouch: 0.2, spin: [0, 0.9, 0], chest: [0, 0.3, 0], neck: [0, -0.5, 0], head: [0, -0.9, 0],
              armL: [-0.5, 0, 0.3], face: -1.3, armR: [-1.0, 0, 0.6], elbowR: [-1.2, 0, 0], pitch: 0.1 },
    strike: turn, follow: { ...turn, spin: [0, -1.75, 0] } }] };

  // The Shield's Rim: you are at its shield side; the shield is drawn across it and swung out, rim first.
  const rimIn = { ...stance, crouch: 0.2, spin: [0, -0.5, 0], head: [0, 0.6, 0], armL: [-0.7, 0, -0.55], face: -1.4, armR: [-0.4, 0, -0.3], pitch: 0.35 };
  const rimOut = { crouch: 0.22, lean: 0.15, legL: [-0.3, 0, 0.15], legR: [0.4, 0, 0], spin: [0, 0.6, 0], head: [0, 0.4, 0],
    armL: [-1.0, 0, 1.1], face: -1.3, armR: [-0.4, 0, -0.3], pitch: 0.35 };
  ATTACK_POSES.kbRim = { ease: swing, hits: [{ windup: rimIn, strike: rimOut, follow: rimOut }] };

  // ---- Ember-Worn ----
  const driven = { crouch: 0.42, lean: 0.45,   // (pass 269) crouch 0.5 and pitch 1.5 buried half the blade at his size
    legL: [-1.1, 0, 0], kneeL: [1.2, 0, 0], legR: [0.4, 0, 0], kneeR: [1.3, 0, 0], chest: [0.3, 0, 0], head: [0.25, 0, 0],
    armL: [-0.3, 0, 0.5], face: -0.4, armR: [-1.1, 0, 0.1], elbowR: [-0.2, 0, 0], pitch: 0.8 };   // (pass 434) at 1.2 scale 1.25 buried 0.77 m of the blade
  // (pass 434) The Salute: the navy's sword salute, not a torch: upright, chest out, the hilt at his chin and the blade
  // straight up before his mask; then driven point-down into the parade ground's ice.
  const salute = { crouch: 0.02, lean: -0.06, legL: [-0.08, 0, 0], legR: [0.08, 0, 0], chest: [-0.14, 0, 0], neck: [0, 0, 0], head: [0.06, 0, 0],
    armL: [-0.12, 0, 0.22], face: -0.3, armR: [-1.5, 0, 0.42], elbowR: [-1.55, 0, 0], pitch: -1.57 };
  ATTACK_POSES.kbTorch = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.06 },
    hits: [{ windup: salute, strike: driven, follow: driven }] };
  // Frostgate Holds: the salute held; driven down, and the frost runs out across the ice twice.
  ATTACK_POSES.kbCorvel = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.06 },
    hits: [{ windup: { ...salute, lean: -0.1, armR: [-1.62, 0, 0.38] }, strike: driven, follow: driven },   // (pass 434) the salute, held
      { windup: { ...driven, head: [0.5, 0, 0] }, strike: { ...driven, head: [-0.35, 0, 0], chest: [0.1, 0, 0] }, follow: { ...driven, head: [-0.35, 0, 0], chest: [0.1, 0, 0] } }] };

  // The Hunger's Cuts: the Oath Guard gone hungry. Hunched behind the burning shield, the sword cocked over it; the shield
  // driven into you, the blade straight over its rim after it, then the sword raised high over the shield and down across.
  const hunch = { crouch: 0.34, lean: 0.4, legL: [-0.6, 0, 0], legR: [0.5, 0, 0], chest: [0.25, 0, 0], neck: [-0.15, 0, 0], head: [-0.2, 0, 0] };
  const brace = { ...hunch, spin: [0, 0.35, 0], head: [-0.2, -0.3, 0], armL: [-0.35, 0, 0.3], face: -1.2,
    armR: [-1.7, 0, -0.2], elbowR: [-1.35, 0, 0], pitch: 0.05 };
  const driveIn = { ...hunch, crouch: 0.3, lean: 0.5, legL: [-0.95, 0, 0], kneeL: [0.45, 0, 0], legR: [0.6, 0, 0], spin: [0, -0.35, 0], head: [-0.2, 0.3, 0],
    armL: [-1.4, 0, -0.2], face: -1.6, armR: [-1.7, 0, -0.2], elbowR: [-1.4, 0, 0], pitch: 0.0 };
  const overBrand = { ...driveIn, crouch: 0.36, lean: 0.64, spin: [0, 0.05, 0], chest: [0.35, 0, 0], armL: [-1.1, 0, -0.15], face: -1.55, armR: [-1.6, 0, 0.2], elbowR: [-0.05, 0, 0], pitch: -0.15 };
  const overShield = { ...hunch, crouch: 0.26, lean: 0.2, spin: [0, -0.5, 0], chest: [0.1, -0.15, 0], head: [-0.1, 0.4, 0],
    armL: [-1.05, 0, -0.15], face: -1.6, armR: [-2.4, 0, -0.4], elbowR: [-0.6, 0, 0], pitch: -2.2 };
  const downAcross = { ...hunch, crouch: 0.42, lean: 0.5, legL: [-0.85, 0, 0], kneeL: [0.4, 0, 0], spin: [0, 0.5, 0], chest: [0.35, 0.2, 0], head: [-0.1, -0.3, 0],
    armL: [-0.6, 0, 0.6], face: -1.1, armR: [-0.85, 0, 0.5], elbowR: [0, 0, 0], pitch: 0.85 };
  ATTACK_POSES.kbHunger = { ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.08, armR: 0.05 },
    hits: [{ windup: brace, strike: driveIn, follow: driveIn }, { windup: driveIn, strike: overBrand, follow: { ...overBrand, lean: 0.7 } },
      { windup: overShield, strike: downAcross, follow: { ...downAcross, spin: [0, 0.7, 0] } }] };

  // The Ember Leaps (pass 152: its own wind-up; it was the Crown's Weight's roof, which is parried, and this was not):
  // sunk low to spring, the burning shield forward, the sword trailed low behind it, point back; a leap, and the sword
  // brought over and down where you were (parry it as it lands).
  const spring = { crouch: 0.55, lean: 0.4, legL: [-1.05, 0, 0], kneeL: [0.95, 0, 0], legR: [0.55, 0, 0], kneeR: [0.75, 0, 0],
    spin: [0, -0.45, 0], chest: [0.3, -0.2, 0], head: [-0.35, 0.35, 0], armL: [-0.95, 0, -0.2], face: -1.5,
    armR: [0.55, 0, -0.45], elbowR: [-0.15, 0, 0], pitch: 2.35 };
  const landed = { ...down, crouch: 0.42, lean: 0.55, spin: [0, 0.3, 0], chest: [0.4, 0.1, 0], pitch: 0.0 };
  ATTACK_POSES.kbLeap = { ease: { windup: 'inOutCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.06 },
    hits: [{ windup: spring, strike: landed, follow: { ...landed, crouch: 0.46, lean: 0.62 } }] };

  // The Shield Burns: you are at its shield side; the burning shield flung out wide at you, then slammed flat into the ice.
  const shieldUp = { crouch: 0.22, lean: 0.05, legL: [-0.35, 0, 0.12], legR: [0.35, 0, 0], spin: [0, 0.7, 0], chest: [-0.1, 0.25, 0], head: [0, 0.45, 0],
    armL: [-1.3, 0, 1.35], face: -1.5, armR: [-0.4, 0, -0.3], pitch: 0.45 };   // flung out wide at arm's length on its shield side, not overhead
  const slammed = { crouch: 0.45, lean: 0.45, legL: [-0.9, 0, 0], kneeL: [0.8, 0, 0], legR: [0.5, 0, 0], kneeR: [0.8, 0, 0], spin: [0, 0.3, 0], chest: [0.3, 0.1, 0],
    armL: [-0.7, 0, 0.3], face: 0, armR: [-0.3, 0, -0.4], pitch: 0.1 };   // (pass 269) the sword held clear of the ice as the shield slams
  // (pass 152) first the burning shield swung across into you, rim first (parry it), then raised and slammed flat.
  const swungAcross = { crouch: 0.28, lean: 0.25, legL: [-0.6, 0, 0], legR: [0.45, 0, 0], spin: [0, -0.55, 0], chest: [0.15, -0.3, 0], head: [0, 0.3, 0],
    armL: [-1.25, 0, -0.45], face: -1.55, armR: [-0.4, 0, -0.5], pitch: 0.45 };
  const reared = { crouch: 0.16, lean: -0.15, spin: [0, -0.1, 0], chest: [-0.25, 0, 0], head: [-0.1, 0.2, 0],
    armL: [-2.6, 0, 0.3], face: -2.9, armR: [-0.4, 0, -0.4], pitch: 0.8 };
  ATTACK_POSES.kbShieldBurns = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' },
    hits: [{ windup: shieldUp, strike: swungAcross, follow: { ...swungAcross, spin: [0, -0.75, 0] } }, { windup: reared, strike: slammed, follow: slammed }] };

  // (pass 434) Running the Ice: Frostgate's own. Sunk low on his back leg like a skater, the sword trailed low behind
  // him, point back; he kicks off and skims the parade ground's ice, the blade swept low across at the shins. Red:
  // no counter turns it; jump it or dodge it.
  const push = { crouch: 0.5, lean: 0.42, legL: [-0.85, 0, 0], kneeL: [0.9, 0, 0], legR: [0.85, 0, 0.12], kneeR: [0.35, 0, 0],
    spin: [0, -0.7, 0], chest: [0.2, -0.2, 0], head: [0, 0.6, 0], armL: [-0.9, 0, -0.1], face: -1.55, armR: [0.45, 0, -0.5], elbowR: [-0.15, 0, 0], pitch: -3.45 };   // point back and low, written past -pi so the swing goes over the top, never through the ice
  const skim = { crouch: 0.46, lean: 0.35, legL: [-0.5, 0, 0.25], kneeL: [0.6, 0, 0], legR: [0.4, 0, -0.1], kneeR: [0.5, 0, 0],
    spin: [0, 0.8, 0], chest: [0.15, 0.35, 0], head: [0, -0.5, 0], armL: [-0.5, 0, 0.5], face: -1.2, armR: [-0.95, 0, 0.9], elbowR: [0, 0, 0], pitch: 0.3 };
  ATTACK_POSES.kbSkate = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.08, armR: 0.04 },
    hits: [{ windup: push, strike: skim, follow: { ...skim, spin: [0, 1.05, 0], lean: 0.3 } }] };

  // The refusal (every Finishing Blow): one knee down, the sword planted point-down in the ice before it, both hands on
  // the pommel, the shield let down at its side, its head bowed: as the champion knelt at Corvel, and kneels at the end.
  const refusal = { kneel: 1, lean: 0.12, chest: [0.12, 0, 0], neck: [0.25, 0, 0], head: [0.45, 0, 0],
    armR: [-0.75, 0, 0.3], elbowR: [-0.55, 0, 0], pitch: 1.57, armL: [-0.2, 0, 0.35], face: 0.1 };

  // Every `pitch` above becomes the weapon bone's angle and every `face` the left forearm's, past the posture (PST).
  const x = (q, b) => (q[b] ? q[b][0] : 0);
  const convert = q => {
    if (!q || !('pitch' in q || 'face' in q)) return q;
    const { pitch, face, ...rest } = q;
    if (rest.crouch) rest.crouch *= 0.6;   // a champion's stance: lower than it stands, never squatting
    const body = x(rest, 'chest') + (rest.lean || 0) + PST.chest[0];
    if (pitch != null) rest.weapon = [pitch - x(rest, 'armR') - x(rest, 'elbowR') - body - PST.armR[0] - PST.elbowR[0], 0, 0];
    if (face != null) rest.elbowL = [face - x(rest, 'armL') - body - PST.armL[0] - PST.elbowL[0], 0, 0];
    return rest;
  };
  // (pass 152, tools/body-check.cjs; as the Kindling Tree's) every follow-through carries a fifth again of the blow's lean,
  // bend and turn past the strike, where the pose written does not already go further; a blow that neither drops nor
  // leans settles through its follow. Done on the written poses, before the blade's `pitch` is worked into bone angles;
  // then in-between keys from each hit's own poses (all `rel`).
  const get = (q, ch, i) => (i == null ? q[ch] || 0 : (q[ch] || [0, 0, 0])[i]);
  const carry = h => {
    const F = { ...h.follow };
    for (const [ch, i] of [['lean'], ['chest', 0], ['chest', 1], ['spin', 1]]) {
      const d = get(h.strike, ch, i) - get(h.windup, ch, i), want = get(h.strike, ch, i) + 0.2 * d;
      if (Math.abs(d) < 0.05 || (get(F, ch, i) - want) * Math.sign(d) >= 0) continue;
      if (i == null) F[ch] = want; else { const v = [...(F[ch] || [0, 0, 0])]; v[i] = want; F[ch] = v; }
    }
    if (get(F, 'crouch') <= get(h.strike, 'crouch') + 0.02 && Math.abs(get(h.strike, 'lean') - get(h.windup, 'lean')) < 0.1) F.crouch = get(h.strike, 'crouch') + 0.08;
    return { ...h, follow: F };
  };
  const BODY = ['spin', 'chest'], LIMB = ['armR', 'elbowR', 'armL'];
  const toward = (a, b, k, names) => Object.fromEntries(names.filter(n => a[n] && b[n])
    .map(n => [n, a[n].map((v, i) => Math.max(-0.45, Math.min(0.45, k * (b[n][i] - v))))]));
  const inBetween = h => ({
    windup: [{ t: 0.8, rel: true, crouch: 0.02, ...toward(h.strike, h.windup, 0.08, [...BODY, ...LIMB]) }],
    active: [{ t: 0.6, rel: true, crouch: 0.03, lean: 0.03, ...toward(h.windup, h.strike, 0.3, BODY), ...toward(h.windup, h.strike, -0.2, LIMB) }],
    follow: [{ t: 0.5, rel: true, crouch: 0.04, lean: 0.05, ...toward(h.strike, h.follow, 0.3, [...BODY, ...LIMB]) }],
  });
  for (const [id, P] of Object.entries(ATTACK_POSES)) if (id.startsWith('kb')) {
    P.hits = P.hits.map(carry);
    for (const h of P.hits) for (const k of ['windup', 'strike', 'follow']) h[k] = convert(h[k]);
    P.hits = P.hits.map(h => ({ ...h, via: { ...inBetween(h), ...(h.via || {}) } }));
  }
  var KINGS_BLADE_REFUSAL = convert(refusal);   // (the boss below)
}

// ---- the boss -----------------------------------------------------------------------------------------------------------
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const RING = (from, to, width, time) => ({ w: 1, h: 0.6, d: 1, fwd: 0, y: 0.3, ground: true, ring: { from, to, width, time } });
  const THRUST = { w: 1.2, h: 1.4, d: 4.4, fwd: 2.6, y: 1.3 };
  const CUT = { w: 3.4, h: 2.2, d: 3.0, fwd: 1.7, y: 1.2 };
  const WAIST = { w: 4.6, h: 1.2, d: 3.2, fwd: 1.6, y: 1.1 };
  const CHOP = { w: 1.6, h: 3.0, d: 4.0, fwd: 2.2, y: 1.2 };
  const SHIELD = { w: 1.8, h: 2.0, d: 1.8, fwd: 1.2, y: 1.1 };
  const BLADE = {
    id: 'kingsBlade', model: 'kingsBlade', name: 'The King\'s Blade',
    frameTop: 1.22,   // (pass 381) its drawn figure's top over its height: the lock camera keeps it under the boss bar (CONFIG.lock.top)
    description: "The navy's finest swordsman, the King's Blade of Frostgate: a head over you, and your match. Sword and round shield, and he fights as you fight: he waits behind the shield and answers. A blow into his guard is turned and answered; a heavy blow breaks it open. At half his strength the frost takes his shield and he drops his guard to come at you. Strike him while he holds his salute, and he goes down on one knee.",
    scale: 1.2, bulk: 1.0, radius: 0.66, color: 0x2f5ad8, weapon: 'sword', idle: 'sway',   // (pass 434) a big man, 2.3 m to the mask: still a man's shape (the duel), no longer slim (pass 269: the player's size; 291: 1.05)
    visual: { skin: 0xffb486, roughness: 0.75, rim: 0.8 },
    hp: 3000,   // v7.65.0: a skilled player alone beats it in about a minute (tools/bot-fights.cjs, BOTS=1 CLEAN=1)
    poise: 200, speed: 3.1, turnRate: 4.0, trackRate: 2.0, approach: 0.7, kite: 0.1,
    cooldown: [1.98, 3.74], flinchTime: 0, staggerTime: 1.4, parriedTime: 1.8, deathFade: 6, noRepeat: 2,
    brokenPose: KINGS_BLADE_REFUSAL,   // every Finishing Blow is the refusal at Corvel: knelt, the sword planted, head bowed
    // The round shield, as the player holds it: frontal blows while it is not attacking glance off (0.35 of the damage)
    // and fill its guard; a heavy far more. Flank it or punish what it swings. Gone once the Ember shows.
    guard: { arc: 0.9, damageMul: 0.35, knockMul: 0.3, lowerReach: 1.0, breakers: ['heavy', 'jumpHeavy'] },
    defaultPhases: ['blade', 'emberWorn'],
    phases: {
      blade: { hp: 3000,
        attacks: ['oathGuard', 'theAnswer', 'keepingRiver', 'kingsReach', 'shieldWall', 'crownsWeight', 'givesGround', 'theTurn', 'rimStrike', 'skateCut', 'reachPunish'] },
      // Past half the frost takes his shield (Frostgate's rime grows over it, `reveal`) and he drops his guard to come at you.
      emberWorn: { at: 0.5, name: 'The King\'s Blade, Hard Frost', reveal: ['frost'], revealBurst: { color: 0xa8e4ff, count: 44, speed: 6 }, opener: 'torchTaken', guard: null,
        cooldown: [1.32, 2.86], approach: 0.85, kite: 0.05, speed: 3.4, trackRate: 2.3,
        attacks: ['torchTaken', 'corvel', 'hungerCuts', 'emberLeap', 'shieldBurns', 'skateCut', 'kingsReach', 'crownsWeight', 'keepingRiver', 'theTurn', 'reachPunish'] },
    },
    attacks: [
      // ---- the blade --------------------------------------------------------------------------------------------------
      // The Oath Guard: the shield high, the sword over its rim; it waits. Strike its front and it turns the blow and
      // answers; a heavy blow breaks the stance open; wait, or circle, and the sword comes over the rim (parry it).
      { id: 'oathGuard', signal: 'blue', name: 'On Guard', anim: 'thrust', pose: 'kbOath', tracking: { rate: 3.2, commit: 0.85 }, markers: glint(0), chance: 1.3,
        hits: [{ startup: 1.9, active: 0.14, follow: 0.3, hold: { at: 0.75, time: [0.4, 1.4], chance: 0.6 }, counter: { answer: 'theAnswer', from: 0.12 } }], recovery: 1.6,
        damage: 32, poise: 50, knock: 7, lunge: 2.0, range: 4.6, box: THRUST },
      // The Answer: only ever a blow turned on the Oath Guard; the shield into you, then the sword down across.
      { id: 'theAnswer', signal: 'blue', name: 'The Riposte', anim: 'sweep', pose: 'kbAnswer', tracking: { rate: 3.4, commit: 0.75 }, markers: glint(1), chance: 0,
        hits: [{ startup: 0.42, active: 0.12, follow: 0.42, damage: 16, box: SHIELD, tell: 'shield' }, { startup: 0.5, active: 0.14, follow: 0.25 }], recovery: 1.6,
        damage: 30, poise: 55, knock: 8, lunge: 1.4, range: 4, box: CUT },
      // Keeping the River: across at the waist; a step and up from low; the shield driven after it.
      { id: 'keepingRiver', signal: 'blue', name: 'Parade Drill', anim: 'sweep', pose: 'kbRiver', tracking: { rate: 2.8, commit: 0.65 }, markers: glint(0, 1), chance: 0.9,
        hits: [{ startup: 0.95, active: 0.16, follow: 0.42, hold: { at: 0.7, time: [0.35, 0.9], chance: 0.5, creep: 0.3 } },   // (pass 291) the drill's first cut held, the blade creeping back: a delayed swing
               { startup: 0.45, active: 0.14, follow: 0.45, step: { from: 0.2, speed: 3, side: 0 }, box: CUT },
               { startup: 0.45, active: 0.12, follow: 0.2, damage: 14, box: SHIELD, tell: 'shield' }], recovery: 1.8,
        followUps: [{ attack: 'theTurn', if: 'behind', chance: 0.36 }],
        damage: 26, poise: 45, knock: 6, lunge: 1.2, range: 3.8, box: WAIST },
      // The King's Reach: drawn back at the shoulder, held; a long lunge.
      { id: 'kingsReach', signal: 'blue', name: 'The Long Lunge', anim: 'thrust', pose: 'kbReach', tracking: { rate: 3.0, commit: 0.75 }, markers: glint(0), chance: 0.7,
        hits: [{ startup: 1.15, active: 0.14, follow: 0.3, hold: { at: 0.6, time: [0.3, 1.1], chance: 0.55 } }], recovery: 1.8,
        followUps: [{ attack: 'keepingRiver', if: 'near', chance: 0.3 }],   // (pass 291) a lunge that lands close runs on into the drill
        damage: 36, poise: 55, knock: 8, lunge: 5.0, range: 6.5, box: THRUST },
      // The Shield Wall: from off, a run behind the shield, the shield first (roll it: it cannot be parried); a cut over it
      // (parry it; pass 152, the whole attack was unparriable).
      { id: 'shieldWall', signal: 'blue', name: 'Boarding Rush', anim: 'bash', pose: 'kbWall', tracking: { rate: 3.0, commit: 0.45 }, chance: 0.5, minRange: 4.5, dash: { speed: 10, from: 0.45 }, markers: glint(1),
        hits: [{ startup: 0.95, active: 0.14, follow: 0.45, noParry: true, box: SHIELD, tell: 'shield' }, { startup: 0.55, active: 0.14, follow: 0.25, damage: 28, box: CUT }], recovery: 1.9,
        damage: 24, heavy: true, poise: 70, knock: 10, lunge: 0, range: 11, box: SHIELD },
      // The Crown's Weight: the shield a roof over its head, the sword laid back under it, held; straight down.
      { id: 'crownsWeight', signal: 'blue', name: 'Icebreaker', anim: 'chop', pose: 'kbCrown', tracking: { rate: 2.2, commit: 0.6 }, markers: glint(0), chance: 0.6,
        hits: [{ startup: 1.3, active: 0.14, follow: 0.35, hold: { at: 0.6, time: [0.3, 1.0], chance: 0.5 }, impact: { ring: 1.8, crack: 1.0, dust: 10, shake: 0.08 } }], recovery: 2.1,
        followUps: [{ attack: 'keepingRiver', if: 'near', chance: 0.18 }],
        damage: 42, heavy: true, poise: 70, knock: 8, lunge: 1.0, range: 4.0, box: CHOP },
      // Gives Ground: struck, it springs back with a parting cut, then comes again with the reach.
      { id: 'givesGround', signal: 'blue', name: 'Give Ground', anim: 'sweep', pose: 'kbGround', when: 'struck', tracking: { rate: 3.0, commit: 0.7 }, markers: glint(1), chance: 0.8,
        hits: [{ startup: 0.45, active: 0.14, follow: 0.45, leap: { from: 0.15, max: 6, back: 4.5 }, box: CUT },
               { startup: 0.75, active: 0.14, follow: 0.3, damage: 34, box: THRUST }], recovery: 1.8,
        damage: 22, poise: 45, knock: 6, lunge: 5.0, range: 3.4, box: CUT },
      // The Turn: behind it, a look over its shoulder; the sword comes round.
      { id: 'theTurn', signal: 'blue', name: 'About Turn', anim: 'sweep', pose: 'kbTurn', when: 'behind', tracking: { rate: 1, commit: 0.3 }, chance: 4,
        hits: [{ startup: 0.6, active: 0.16, follow: 0.3 }], recovery: 1.4,
        damage: 26, poise: 40, knock: 8, lunge: 0, range: 3.4, box: { w: 4.6, h: 1.8, d: 4.6, fwd: -0.6, y: 1.1 } },
      // The Shield's Rim: at its shield side, the shield swung out at you, rim first.
      { id: 'rimStrike', signal: 'blue', name: 'Rim Strike', anim: 'bash', pose: 'kbRim', when: 'flank', tracking: { rate: 4, commit: 0.5 }, chance: 2,
        hits: [{ startup: 0.5, active: 0.14, follow: 0.2, tell: 'shield' }], recovery: 1.4,
        damage: 18, heavy: true, poise: 60, knock: 9, lunge: 0.6, range: 2.8, box: { w: 2.6, h: 1.8, d: 2.4, fwd: 0.8, y: 1.1 } },
      // (pass 434) Running the Ice: from off, sunk low and the sword trailed behind; he kicks off and skims the ice at
      // you, the blade low across your shins. Red: jump it or dodge it. Frostgate's ice under a navy duellist's boots.
      { id: 'skateCut', signal: 'red', name: 'Running the Ice', anim: 'sweep', pose: 'kbSkate', noParry: true, tracking: { rate: 2.6, commit: 0.5 }, chance: 0.8, minRange: 4,
        dash: { speed: 11, from: 0.3 },
        hits: [{ startup: 1.0, active: 0.3, follow: 0.4 }], recovery: 1.7,
        followUps: [{ attack: 'theTurn', if: 'behind', chance: 0.5 }],
        damage: 30, poise: 50, knock: 8, lunge: 0, range: 9, box: { w: 4.0, h: 0.8, d: 2.6, fwd: 1.4, y: 0.4 } },
      // Drinking where it can see you: the reach, sooner and longer.
      { id: 'reachPunish', signal: 'blue', name: 'The Long Lunge', anim: 'thrust', pose: 'kbReach', when: 'healing', tracking: { rate: 3.4, commit: 0.8 }, markers: glint(0), chance: 3,
        hits: [{ startup: 0.7, active: 0.16, follow: 0.35 }], recovery: 1.6,
        damage: 32, poise: 55, knock: 8, lunge: 6.0, range: 7.5, box: THRUST },
      // ---- Ember-Worn ---------------------------------------------------------------------------------------------------
      // The Salute (the phase opener): the sword salute, then driven into the ice; the frost runs out from it.
      // It cannot be hurt through it (as every boss's change).
      { id: 'torchTaken', signal: 'red', name: 'The Salute', anim: 'chop', pose: 'kbTorch', noParry: true, rollOnly: true, invulnerable: true, tracking: { rate: 1.6, commit: 0.5 }, chance: 0.1,
        hits: [{ startup: 1.6, active: 0.5, follow: 0.4, box: RING(0.6, 8, 1.4, 0.5), impact: { ring: 4.0, crack: 1.8, dust: 18, shake: 0.16 } }], recovery: 2.2,
        damage: 30, poise: 50, knock: 9, lunge: 0, range: 7, box: RING(0.6, 8, 1.4, 0.5) },
      // Frostgate Holds: the salute held; three blows landed through it and he kneels, open.
      // Otherwise it is driven down, and the fire runs out across the ice twice: roll each.
      { id: 'corvel', signal: 'red', name: 'Frostgate Holds', anim: 'chop', pose: 'kbCorvel', noParry: true, rollOnly: true, tracking: { rate: 1.6, commit: 0.4 }, chance: 0.35,
        hits: [{ startup: 2.4, active: 0.5, follow: 0.6, falter: { hits: 3 }, box: RING(0.6, 7, 1.4, 0.5), impact: { ring: 4.0, crack: 1.8, dust: 18, shake: 0.16 } },
               { startup: 0.7, active: 0.5, follow: 0.4, damage: 26, box: RING(0.6, 11, 1.6, 0.7) }], recovery: 2.4,
        damage: 34, heavy: true, poise: 60, knock: 9, lunge: 0, range: 9, box: RING(0.6, 7, 1.4, 0.5) },
      // The Hunger's Cuts: the burning shield driven in, the blade over its rim, then raised over the shield and down across.
      { id: 'hungerCuts', signal: 'blue', name: 'Count of Three', anim: 'sweep', pose: 'kbHunger', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0, 1, 2), chance: 0.9,
        hits: [{ startup: 0.72, active: 0.12, follow: 0.38, damage: 16, box: SHIELD, tell: 'shield', step: { from: 0.3, speed: 4, side: 0 } },
               { startup: 0.3, active: 0.12, follow: 0.42, box: THRUST },
               { startup: 0.6, active: 0.14, follow: 0.25, damage: 32, box: CHOP, step: { from: 0.2, speed: 3, side: 0 }, hold: { at: 0.7, time: [0.25, 0.7], chance: 0.5, creep: 0.2 } }], recovery: 2.1,   // (pass 291) the third count held: wait for it
        damage: 22, poise: 35, knock: 5, lunge: 1.0, range: 3.6, box: { w: 4.0, h: 1.6, d: 3.0, fwd: 1.6, y: 1.0 } },
      // The Ember Leaps: sunk low to spring, a leap from far off, and down where you were, in fire. Parried as it lands
      // (pass 152): the King's sword, not the fire (the fire is its impact).
      { id: 'emberLeap', signal: 'blue', name: 'Ice Leap', anim: 'chop', pose: 'kbLeap', tracking: { rate: 2.6, commit: 0.6 }, chance: 0.5, minRange: 5, markers: glint(0),
        hits: [{ startup: 1.2, active: 0.16, follow: 0.4, leap: { from: 0.35, max: 11, short: 1.2 }, impact: { ring: 3.0, crack: 1.6, dust: 16, shake: 0.14 } }], recovery: 2.4,
        damage: 44, heavy: true, poise: 80, knock: 10, lunge: 0, range: 12, box: { w: 2.6, h: 2.6, d: 3.0, fwd: 1.0, y: 1.0 } },
      // The Shield Burns: at its shield side, the burning shield flung out wide and swung across into you (parry it); then
      // raised and slammed into the ice, the fire running out round it (roll it). Two blows since pass 152; it was the slam alone.
      { id: 'shieldBurns', signal: 'blue', name: 'Rime Shield', anim: 'stomp', pose: 'kbShieldBurns', when: 'flank', tracking: { rate: 1, commit: 0.4 }, chance: 1.5, markers: glint(0),
        hits: [{ startup: 0.8, active: 0.14, follow: 0.25, damage: 18, tell: 'shield', box: { w: 3.0, h: 1.8, d: 2.6, fwd: 0.9, y: 1.1 } },
               { startup: 0.55, active: 0.35, follow: 0.3, noParry: true, tell: 'shield', box: RING(0.4, 4, 1.2, 0.35), impact: { ring: 2.4, crack: 1.2, dust: 12, shake: 0.1 } }], recovery: 1.9,
        damage: 26, heavy: true, poise: 60, knock: 9, lunge: 0, range: 3.5, box: RING(0.4, 4, 1.2, 0.35) },
    ],
  };
  ENEMY_DEFS.push(BLADE); ENEMY_BY_ID[BLADE.id] = BLADE;
}
