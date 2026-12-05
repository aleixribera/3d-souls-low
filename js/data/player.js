'use strict';
// ============================================================================
// 2. Data: player, items, enemies, levels
// ============================================================================
// Everything here is referenced by id (never by list position) and checked at load by validateData().
//
// Attack format, shared by the player and every enemy:
//   id, anim (a name in ANIMS), hits: [{ startup, active }] (one per strike), recovery,
//   damage, poise, knock, lunge, box: hit volume in the attacker's frame
//     (w side, h up, d forward, centred `fwd` ahead and `y` up).
//   Optional: hitstop (default scales with damage), range (enemy AI: start the attack
//   within this distance), riposte: { damage, poise } multipliers
//   after a parry, air: jump-attack landing data (the active phase lasts until touchdown).
//   Four-phase animation (js/attack-anim.js): a hit may add `follow` (s of follow-through after the active phase, no
//   hitbox); `pose` (an ATTACK_POSES id, js/data/attack-poses.js) draws it from key poses; markers: [{ at: 'windup' |
//   'active' | 'follow' | 'recovery', t: 0..1 through that phase, hit?: index, event: 'sound' | 'shake' | 'glint', ... }].

// Items used from the inventory (an `action` key; PS.USE_ITEM while used): none since pass 409 (freeflow, Aleix: "Let's
// make it no magic"): the flask went; health comes back by fighting (CONFIG.rally) and at lanterns.
const ITEMS = {};

const PLAYER_DEF = {
  name: 'Knight', radius: 0.36,
  look: { scale: 1.0, drawScale: 0.92, bulk: 1.0, color: 0xb59a5a, weapon: 'sword', weaponColor: 0xb8bcc4, model: 'youngPirate',
          visual: { skin: 0x8a867c, skinMetal: 0.15, roughness: 0.7 } },   // helmed knight
  stats: { maxHp: 120 },
  inventory: [],
  // The moveset since the player rework (pass 85, PLAN.md "First, urgent"): no attack costs anything. Pass 173 (PLAN
  // "Last", attacking pays): every blow deals 1.9x what it did (a light about 1% of a boss's bar, was 0.5%), the counter
  // 2.75x a light (was 2.25x), and the Finishing Blow came down to about 8% of a bar (CONFIG.finisher.damage). Poses borrowed from the enemies' (enemyStab, enemySpin, enemyThrust) and the string's are stand-ins until
  // the moves get their own key poses (track A, PLAN.md item 3c).
  moveset: {
    ground: { light: 'light', heavy: 'heavy', stun: 'stun' },   // input action -> attack id (the stun: E; its takedown, Player.pressAttack)
    air: { light: 'jumpLight', heavy: 'jumpHeavy' },
    dash: { light: 'dashLight', heavy: 'dashHeavy' },  // an attack pressed in a dash (CONFIG.player.dashAttackFrom)
    counter: { light: 'counter' },   // pressed while a riposte is open (a perfect dodge, an opening deflect)
    // `mark` (pass 202, PLAN R1): the shape each blow draws across the foe as it lands (js/hit-marks.js).
    attacks: {
      // Four-phase (js/attack-anim.js): wind-up, strike (hitbox on), follow-through, recovery. `poseScale` (pass 182, PLAN
      // Now 5a, the judges' "upright and idle"): the player's key poses pushed deeper, lower and further than an enemy's.
      // Hit-pause (pass 282, note 18, after Sekiro: every hit lands with weight): the string's back at v7.108.0's
      // 0.07 / 0.07 / 0.08 and the thrust 0.09 (they had come down to 0.06-0.08; a judge read the hits as light).
      // The light string: diagonal -> backhand -> overhead -> thrust (`next`: the attack a press during this one chains
      // into). A heavy pressed at any point of it is that point's own finisher instead of a charged heavy.
      // (pass 425, the combo's judges: "white flashes bury him") the plain cuts carry no glint star: their lit blade
      // (ANIM_SETTINGS.bladeLit) is the steel's light; the star is kept for the finishers, so they read heavier
      light: { id: 'light', combo: { from: 0, reach: 'any' },  mark: { kind: 'slash', tilt: 0.6 },  poseScale: 1.3, flow: true, anim: 'sweep', pose: 'playerDiagonal', hits: [{ startup: 0.34, active: 0.1, follow: 0.14 }], recovery: 0.42,
               next: { light: 'light2', heavy: 'finisher1' },
               markers: [{ at: 'windup', t: 0.7, event: 'sound', sound: 'swingLight', vel: 0.55 }],
               damage: 42, poise: 22, knock: 3, lunge: 2.4, hitstop: 0.07, riposte: { damage: 2.4 },
               box: { w: 2.0, h: 1.6, d: 1.9, fwd: 1.25, y: 1.1 } },
      light2: { id: 'light2', combo: { from: 0, reach: 'near' },  mark: { kind: 'slash', tilt: -0.6 },  poseScale: 1.3, flow: true, anim: 'sweep', pose: 'playerBackhand', hits: [{ startup: 0.3, active: 0.1, follow: 0.14 }], recovery: 0.46,
                next: { light: 'light3', heavy: 'finisher2' },
                markers: [{ at: 'windup', t: 0.65, event: 'sound', sound: 'swingLight', vel: 0.55 }],
                damage: 42, poise: 22, knock: 3, lunge: 2.2, hitstop: 0.07, riposte: { damage: 2.4 },
                box: { w: 2.0, h: 1.6, d: 1.9, fwd: 1.25, y: 1.1 } },
      light3: { id: 'light3', combo: { from: 0, reach: 'any' },  mark: { kind: 'smash' },  poseScale: 1.3, flow: true, anim: 'overhead', pose: 'lightOverhead', hits: [{ startup: 0.38, active: 0.11, follow: 0.16 }], recovery: 0.52,
                next: { light: 'light4', heavy: 'finisher3' },
                markers: [{ at: 'windup', t: 0.75, event: 'sound', sound: 'swingLight', vel: 0.65 }],
                damage: 46, poise: 22, knock: 3, lunge: 2.6, hitstop: 0.08, riposte: { damage: 2.4 },
                box: { w: 1.4, h: 2.2, d: 2.2, fwd: 1.35, y: 1.2 } },
      light4: { id: 'light4', combo: { from: 3, reach: 'any' },  mark: { kind: 'pierce' },  poseScale: 1.2, flow: true, stringEnd: true, anim: 'stab', pose: 'playerLunge', hits: [{ startup: 0.4, active: 0.11, follow: 0.16 }], recovery: 0.66,
                next: { heavy: 'finisher4' },
                markers: [{ at: 'windup', t: 0.7, event: 'sound', sound: 'swingLight', vel: 0.75 }],
                damage: 56, poise: 26, knock: 4, lunge: 3.4, hitstop: 0.09, riposte: { damage: 2.4 },
                box: { w: 1.2, h: 1.6, d: 2.8, fwd: 1.6, y: 1.1 } },
      // Finishers: the heavy at each point of the string, each its own move, bigger the later it comes.
      finisher1: { id: 'finisher1', combo: { from: 0, finisher: true },  mark: { kind: 'arc' },  poseScale: 1.15, anim: 'sweep', pose: 'playerSpin', feel: 'heavy', hits: [{ startup: 0.4, active: 0.13, follow: 0.14 }], recovery: 0.56,
                   markers: [{ at: 'windup', t: 0.7, event: 'sound', sound: 'swingHeavy', vel: 0.7 }, { at: 'active', t: 0, event: 'glint' }],
                   damage: 72, poise: 40, knock: 5, lunge: 2.4, hitstop: 0.1, riposte: { damage: 2 },
                   box: { w: 3.4, h: 1.8, d: 3.0, fwd: 0.6, y: 1.1 } },
      finisher2: { id: 'finisher2', combo: { from: 4, finisher: true },  mark: { kind: 'pierce' },  poseScale: 1.15, anim: 'stab', pose: 'enemyThrust', feel: 'heavy', hits: [{ startup: 0.42, active: 0.13, follow: 0.16 }], recovery: 0.6,
                   markers: [{ at: 'windup', t: 0.7, event: 'sound', sound: 'swingHeavy', vel: 0.75 }, { at: 'active', t: 0, event: 'glint' }],
                   damage: 84, poise: 46, knock: 6, lunge: 6.5, hitstop: 0.11, riposte: { damage: 2 },
                   box: { w: 1.2, h: 1.8, d: 3.4, fwd: 1.9, y: 1.1 } },
      finisher3: { id: 'finisher3', combo: { from: 8, finisher: true },  mark: { kind: 'smash' },  poseScale: 1.15, anim: 'overhead', pose: 'heavyOverhead', feel: 'heavy', hits: [{ startup: 0.48, active: 0.14, follow: 0.2 }], recovery: 0.64,
                   markers: [{ at: 'windup', t: 0.75, event: 'sound', sound: 'swingHeavy', vel: 0.85 }, { at: 'active', t: 0, event: 'glint' }],
                   damage: 100, poise: 56, knock: 7, lunge: 3.4, hitstop: 0.13, riposte: { damage: 2 },
                   box: { w: 1.3, h: 2.6, d: 2.8, fwd: 1.55, y: 1.3 } },
      finisher4: { id: 'finisher4', combo: { from: 12, finisher: true },  mark: { kind: 'arc' },  poseScale: 1.15, anim: 'sweep', pose: 'playerSpin', feel: 'heavy', hits: [{ startup: 0.52, active: 0.17, follow: 0.2 }], recovery: 0.72,
                   markers: [{ at: 'windup', t: 0.75, event: 'sound', sound: 'swingHeavy', vel: 1 }, { at: 'active', t: 0, event: 'glint' }],
                   damage: 124, poise: 70, knock: 9, lunge: 3, hitstop: 0.16, riposte: { damage: 2 },
                   box: { w: 3.8, h: 2.2, d: 3.6, fwd: 0.7, y: 1.2 } },
      // The freeflow combo's own moves (pass 420, docs/combat-freeflow.md "Combo"): `combo` opts an attack into the combo's
      // picks (Player.flowPick): `from` the combo count it comes in at, `reach` near (the foe close), far (a zip longer than
      // CONFIG.combo.far: the move carries the distance) or any, and `finisher` the ones the combo throws in by itself.
      // `hop` (drawn only, js/player-pose.js): m the body leaves the deck, up through the wind-up, down by `land` of the strike.
      kick: { id: 'kick', combo: { from: 3, reach: 'near' }, flow: true, mark: { kind: 'smash' }, poseScale: 1.15, anim: 'stab', pose: 'playerKick', hits: [{ startup: 0.24, active: 0.09, follow: 0.12 }], recovery: 0.36,
              markers: [{ at: 'windup', t: 0.6, event: 'sound', sound: 'swingLight', vel: 0.5 }],
              damage: 36, poise: 30, knock: 6, lunge: 2.0, hitstop: 0.08, riposte: { damage: 2.4 },
              box: { w: 1.6, h: 1.4, d: 2.0, fwd: 1.2, y: 0.9 } },
      risingCut: { id: 'risingCut', combo: { from: 7, reach: 'near' }, flow: true, mark: { kind: 'slash', tilt: 1.3 }, poseScale: 1.2, anim: 'overhead', pose: 'playerRising', hits: [{ startup: 0.3, active: 0.1, follow: 0.16 }], recovery: 0.44,
                   markers: [{ at: 'windup', t: 0.7, event: 'sound', sound: 'swingLight', vel: 0.7 }, { at: 'active', t: 0, event: 'glint' }],
                   damage: 50, poise: 30, knock: 3, lunge: 2.4, hitstop: 0.09, riposte: { damage: 2.4 },
                   box: { w: 1.6, h: 2.4, d: 2.0, fwd: 1.3, y: 1.2 } },
      leapCut: { id: 'leapCut', combo: { from: 2, reach: 'far' }, flow: true, mark: { kind: 'smash' }, poseScale: 1.15, hop: { h: 0.85, land: 0.8 }, anim: 'overhead', pose: 'playerLeap', hits: [{ startup: 0.36, active: 0.11, follow: 0.18 }], recovery: 0.46,
                 markers: [{ at: 'windup', t: 0.6, event: 'sound', sound: 'swingHeavy', vel: 0.6 }, { at: 'active', t: 0, event: 'glint' }],
                 damage: 52, poise: 34, knock: 4, lunge: 2.6, hitstop: 0.1, riposte: { damage: 2.4 },
                 box: { w: 1.5, h: 2.4, d: 2.3, fwd: 1.35, y: 1.0 } },
      slideCut: { id: 'slideCut', combo: { from: 7, reach: 'far' }, flow: true, mark: { kind: 'slash', tilt: 0.1 }, poseScale: 1.1, anim: 'sweep', pose: 'playerSlide', hits: [{ startup: 0.3, active: 0.1, follow: 0.16 }], recovery: 0.46,
                  markers: [{ at: 'windup', t: 0.5, event: 'sound', sound: 'swingLight', vel: 0.7 }, { at: 'active', t: 0, event: 'glint' }],
                  damage: 48, poise: 34, knock: 3, lunge: 3.0, hitstop: 0.09, riposte: { damage: 2.4 },
                  box: { w: 2.2, h: 1.4, d: 2.0, fwd: 1.2, y: 0.6 } },
      // The top finisher: up and a whole turn in the air, the blade through everyone close, down low.
      leapSpin: { id: 'leapSpin', combo: { from: 16, finisher: true }, mark: { kind: 'arc' }, poseScale: 1.1, feel: 'heavy', hop: { h: 1.0, land: 0.95 }, anim: 'sweep', pose: 'playerLeapSpin', hits: [{ startup: 0.34, active: 0.22, follow: 0.2 }], recovery: 0.6,
                  markers: [{ at: 'windup', t: 0.7, event: 'sound', sound: 'swingHeavy', vel: 1 }, { at: 'active', t: 0, event: 'glint' }],
                  damage: 130, poise: 70, knock: 8, lunge: 2.2, hitstop: 0.15, riposte: { damage: 2 },
                  box: { w: 4.0, h: 2.4, d: 3.8, fwd: 0.5, y: 1.1 } },
      // The stun (E, pass 420; docs/combat-freeflow.md "Inputs"): a quick pommel strike that reels any foe but a boss open
      // (`stun`: through a raised shield and an armoured swing, Enemy.stunned) for CONFIG.combo.stun.time; little damage.
      // Pressed with the combo at CONFIG.combo.takedown it is the takedown instead (Player.pressAttack).
      // (pass 425) no mark of its own: the gold line down the body hid the hammer; the ring of stars shows it (js/hit-marks.js)
      stun: { id: 'stun', stun: true, feel: 'heavy', poseScale: 1.15, anim: 'stab', pose: 'playerStun', hits: [{ startup: 0.16, active: 0.09, follow: 0.12 }], recovery: 0.3,
              markers: [{ at: 'windup', t: 0.5, event: 'sound', sound: 'swingLight', vel: 0.45 }],
              damage: 12, poise: 0, knock: 1.5, lunge: 2.2, hitstop: 0.1,
              box: { w: 1.8, h: 1.8, d: 1.9, fwd: 1.1, y: 1.1 } },
      // Heavy: hold the button to stop at `charge.at` of the wind-up, coiling for up to `hold` s; up to `mul` x damage and
      // `postureMul` x posture (a full charge is a skill move).
      heavy: { id: 'heavy', mark: { kind: 'smash', tilt: 0.12 },  poseScale: 1.15, anim: 'overhead', pose: 'heavyOverhead', hits: [{ startup: 0.56, active: 0.14, follow: 0.22 }], recovery: 0.6,
               charge: { action: 'heavy', at: 0.7, hold: 0.8, mul: 1.7, postureMul: 3, hitstopMul: 1.4 },
               markers: [{ at: 'windup', t: 0.8, event: 'sound', sound: 'swingHeavy', vel: 0.8 }, { at: 'active', t: 0, event: 'glint' }],
               damage: 80, poise: 52, knock: 7, lunge: 3.2, hitstop: 0.12, riposte: { damage: 2.6, poise: 2.5 },
               box: { w: 1.1, h: 2.6, d: 2.7, fwd: 1.55, y: 1.3 } },
      // Dash attacks: out of a dash, the momentum carried into a thrust (light) or a driving lunge (heavy).
      dashLight: { id: 'dashLight', mark: { kind: 'pierce' },  poseScale: 1.3, anim: 'stab', pose: 'enemyStab', hits: [{ startup: 0.2, active: 0.1, follow: 0.12 }], recovery: 0.45,
                   next: { light: 'light2', heavy: 'finisher2' },
                   markers: [{ at: 'windup', t: 0.5, event: 'sound', sound: 'swingLight', vel: 0.7 }, { at: 'active', t: 0, event: 'glint' }],
                   damage: 46, poise: 30, knock: 4, lunge: 6, hitstop: 0.08, riposte: { damage: 2.4 },
                   box: { w: 1.3, h: 1.6, d: 2.8, fwd: 1.5, y: 1.1 } },
      dashHeavy: { id: 'dashHeavy', mark: { kind: 'pierce' },  anim: 'stab', pose: 'enemyThrust', feel: 'heavy', hits: [{ startup: 0.32, active: 0.13, follow: 0.16 }], recovery: 0.62,
                   markers: [{ at: 'windup', t: 0.6, event: 'sound', sound: 'swingHeavy', vel: 0.85 }, { at: 'active', t: 0, event: 'glint' }],
                   damage: 76, poise: 50, knock: 7, lunge: 8, hitstop: 0.12, riposte: { damage: 2 },
                   box: { w: 1.3, h: 1.8, d: 3.4, fwd: 1.8, y: 1.1 } },
      // The counter (pass 88; its own signature moves since pass 95): the riposte a perfect dodge or an opening deflect
      // allows. Light: a flash step, a low draw cut that carries the body through or past the foe (`flashStep`) and
      // holds there while the cut opens behind it (`cut`). Heavy: a rising cut in a wide arc from the ground up, held
      // high. Plain numbers as a light's and a heavy's, so a counter claimed without its riposte is worth no more than those.
      // flashStep: { past: m beyond the foe's far side (with `side`: beyond level with its middle), side: m clear of its flank
      // the step passes (pass 312; none: straight through it), min/max: m in all, range/cone: the foe it aims for, brake: m/s^2
      // of the skid after, exit: the most m/s it leaves the step with }. cut: { kind: 'line' | 'arc', open: s after the blow its line opens } (js/counter-fx.js).
      counter: { id: 'counter', mark: { kind: 'slash', tilt: -0.35 },  anim: 'sweep', pose: 'counterFlash', hits: [{ startup: 0.1, active: 0.14, follow: 0.26 }], recovery: 0.3,
                 next: { light: 'light2', heavy: 'finisher2' },
                 markers: [{ at: 'active', t: 0, event: 'sound', sound: 'counterFlash', vel: 1 }, { at: 'active', t: 0.5, event: 'glint' }],
                 damage: 42, poise: 24, knock: 3, lunge: 0, hitstop: 0.12, riposte: { damage: 2.75 },
                 flashStep: { past: 0.2, side: 0.3, min: 2, max: 5.5, range: 6, cone: 0.7, brake: 60, exit: 4 }, cut: { kind: 'line', open: 0.32 },
                 box: { w: 1.8, h: 1.8, d: 2.8, fwd: 0.5, y: 1.1 } },
      // The Finishing Blow (pass 100, js/finisher.js): the counter that lands on a guard cracked twice. No hitbox: the
      // damage is its own (CONFIG.finisher.damage), dealt as the active phase opens. Wind-up: time stops for the foe and
      // the player flash-steps through it (CONFIG.finisher.steps); active: every cut opens at once; follow and recovery:
      // the held pose. About 1.2 s in all. Its look: js/finisher-fx.js (pass 103).
      finisher: { id: 'finisher', anim: 'sweep', pose: 'finisherStrike', hits: [{ startup: 0.5, active: 0.08, follow: 0.2 }], recovery: 0.28,
                  markers: [{ at: 'windup', t: 0, event: 'sound', sound: 'counterFlash', vel: 1 }, { at: 'active', t: 0, event: 'glint' },
                            { at: 'active', t: 0, event: 'sound', sound: 'hitFlesh', vel: 1 }],
                  damage: 0, poise: 0, knock: 0, lunge: 0, box: { w: 0.6, h: 0.6, d: 1.6, fwd: 1.0, y: 1.1 } },
      // Jump attacks: wind-up in the air, the hitbox opens while descending and lasts until landing
      // plus impactTime. `recovery` is the landing recovery (shortened by hitRecoveryMul on a hit).
      jumpLight: { id: 'jumpLight', mark: { kind: 'smash' },  anim: 'overhead', hits: [{ startup: 0.12, active: Infinity }], recovery: 0.36,
                   damage: 54, poise: 34, knock: 3.5, lunge: 0, hitstop: 0.09, riposte: { damage: 2.4 },   // pass 308: 1.4x with the ground blows (was 38)
                   box: { w: 1.5, h: 2.0, d: 1.8, fwd: 0.9, y: 0.1 },
                   air: { impactTime: 0.08, hitRecoveryMul: 0.85, hop: 3.2, fx: { ring: 1.6, crack: 0.75, dust: 6, shake: 0.05 } } },
      // v4.2.1 balance (was damage 52, poise 60, posture 24, cost 42, recovery 0.7, hitstop 0.15, box 2.2 x 2.6): between a
      // tapped heavy and a full charge, a tighter landing zone, a longer landing to punish a miss that a hit no longer
      // shortens. Jump heavies now fill stagger and guard meters as heavy hits (v7.3).
      jumpHeavy: { id: 'jumpHeavy', mark: { kind: 'smash' },  anim: 'overhead', feel: 'heavy', hits: [{ startup: 0.3, active: Infinity }], recovery: 0.7,
                   damage: 133, poise: 70, knock: 7, lunge: 0, hitstop: 0.13, riposte: { damage: 2.6, poise: 2.5 },   // pass 308: 1.4x (was 95)
                   box: { w: 1.7, h: 2.4, d: 2.1, fwd: 1.1, y: 0.0 },
                   air: { impactTime: 0.1, hitRecoveryMul: 1, hop: 3.8, fx: { ring: 3.2, crack: 1.7, dust: 14, shake: 0.11 } } },
    },
  },
};
