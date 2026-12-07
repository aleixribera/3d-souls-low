// Moved from js/data/attack-poses.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// Key poses for attacks (read by js/attack-anim.js). An attack opts in with `pose: '<id>'`; without it the legacy
// ANIMS function (js/registries.js) still drives it.
//
// Each entry: hits: [{ windup, strike, follow? }] (one per strike of the attack), ease?: { windup, active, follow,
// recovery } (names in EASE, js/attack-anim.js), lag?: { bone: fraction } (overrides POSE_SETTINGS.lag).
// A pose is { bone: [x, y, z] } in radians ADDED to the resting pose, plus two body shapes: crouch (m the hips drop,
// knees bend, feet stay planted) and lean (rad the torso tips forward at the hips).
// The body moves guard -> windup (end of wind-up) -> strike (end of the active phase) -> follow (end of follow-through)
// -> guard (end of recovery); a combo's next wind-up starts from the previous hit's follow pose.
// Bones: tip (whole body at the feet), spin (hips), chest, neck, head, armL, armR, elbowL, elbowR, legL, legR, kneeL,
// kneeR, weapon. The weapon arm is armR. +x tips forward, +y on spin turns the body toward its left (the swing side).
const POSE_SETTINGS = {
  ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  // Overlapping action: each joint starts its move this fraction of the phase later than the feet, so motion runs
  // legs -> hips -> spine -> shoulder -> elbow -> blade. All joints still arrive together at the end of the phase.
  lag: { tip: 0, legL: 0, legR: 0, kneeL: 0, kneeR: 0, crouch: 0, lean: 0.03, spin: 0.05, chest: 0.1, neck: 0.14, head: 0.17,
         armL: 0.12, armR: 0.14, elbowL: 0.18, elbowR: 0.2, weapon: 0.26 },
  glintTime: 0.12,   // s a `glint` marker's flash lasts on either side of its moment
};

const ATTACK_POSES = {
  // Execution (v5.2): sinks low with the blade drawn back at the hip, point forward; drives the whole body into a
  // straight thrust at a kneeling chest; holds there, leaning on the hilt; then a wrench back as it rips free.
  executeThrust: {
    ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inBack' },
    lag: { weapon: 0.12, armR: 0.08, elbowR: 0.1 },
    hits: [{
      windup: { crouch: 0.32, lean: 0.05, legL: [-0.55, 0, 0], kneeL: [0.5, 0, 0], legR: [0.5, 0, 0], kneeR: [0.45, 0, 0],
                spin: [0, -0.85, 0], chest: [-0.12, -0.45, 0], neck: [0, 0.4, 0], head: [0.1, 0.45, 0],
                armR: [0.35, 0, -0.1], elbowR: [-1.6, 0, 0], weapon: [1.3, 0, 0], armL: [-0.9, 0, 0.35], elbowL: [-0.8, 0, 0] },
      strike: { crouch: 0.26, lean: 0.24, legL: [-0.95, 0, 0], kneeL: [0.7, 0, 0], legR: [0.65, 0, 0], kneeR: [0.2, 0, 0],
                spin: [0, 0.35, 0], chest: [0.08, 0.3, 0], neck: [0.05, -0.2, 0], head: [0, -0.25, 0],
                armR: [-1.5, 0, 0.12], elbowR: [0, 0, 0], weapon: [1.0, 0, 0], armL: [-1.15, 0, -0.35], elbowL: [-0.5, 0, 0] },
      follow: { crouch: 0.28, lean: 0.28, legL: [-0.98, 0, 0], kneeL: [0.75, 0, 0], legR: [0.68, 0, 0], kneeR: [0.22, 0, 0],
                spin: [0, 0.4, 0], chest: [0.12, 0.32, 0], neck: [0.1, -0.2, 0], head: [0.08, -0.25, 0],
                armR: [-1.48, 0, 0.12], elbowR: [-0.05, 0, 0], weapon: [1.02, 0, 0], armL: [-1.25, 0, -0.4], elbowL: [-0.35, 0, 0] },
    }],
  },
  // Light attack 1: a rising-shoulder diagonal, high on the weapon side down across the body.
  lightDiagonal: {
    hits: [{
      windup: { crouch: 0.1, legL: [-0.18, 0, 0], legR: [0.14, 0, 0], spin: [0, -0.6, 0.04], chest: [-0.18, -0.45, 0.1],
                neck: [-0.05, 0.3, 0], head: [0, 0.3, 0], armR: [-1.7, 0, -0.55], elbowR: [-0.7, 0, 0], weapon: [-0.55, 0, 0.35],
                armL: [-0.35, 0, 0.25], elbowL: [-0.4, 0, 0] },
      strike: { crouch: 0.17, lean: 0.16, legL: [-0.42, 0, 0], legR: [0.3, 0, 0], spin: [0, 0.55, -0.03], chest: [0.28, 0.5, -0.12],
                neck: [0.1, -0.25, 0], head: [0.05, -0.3, 0], armR: [-0.95, 0, 0.65], elbowR: [0.1, 0, 0], weapon: [0.65, 0, -0.25],
                armL: [0.25, 0, -0.25], elbowL: [-0.2, 0, 0] },
      follow: { crouch: 0.14, lean: 0.12, legL: [-0.36, 0, 0], legR: [0.26, 0, 0], spin: [0, 0.75, -0.05], chest: [0.3, 0.68, -0.14],
                neck: [0.1, -0.3, 0], head: [0.05, -0.35, 0], armR: [-0.55, 0, 0.85], elbowR: [0.2, 0, 0], weapon: [0.95, 0, -0.35],
                armL: [0.35, 0, -0.3], elbowL: [-0.1, 0, 0] },
    }],
  },
  // Light attack 2: a flat backhand, from across the body out to the weapon side (the reverse of the first cut).
  lightBackhand: {
    hits: [{
      windup: { crouch: 0.12, legL: [0.12, 0, 0], legR: [-0.2, 0, 0], spin: [0, 0.7, 0], chest: [-0.08, 0.55, -0.06],
                neck: [0, -0.3, 0], head: [0, -0.25, 0], armR: [-1.45, 0, 1.05], elbowR: [-0.85, 0, 0], weapon: [0.2, 0, 0.9],
                armL: [-0.2, 0, -0.2], elbowL: [-0.5, 0, 0] },
      strike: { crouch: 0.16, lean: 0.1, legL: [-0.35, 0, 0], legR: [0.25, 0, 0], spin: [0, -0.55, 0.03], chest: [0.15, -0.5, 0.08],
                neck: [0.05, 0.25, 0], head: [0, 0.3, 0], armR: [-1.45, 0, -0.7], elbowR: [0, 0, 0], weapon: [0.3, 0, -0.4],
                armL: [0.25, 0, 0.3], elbowL: [-0.25, 0, 0] },
      follow: { crouch: 0.13, lean: 0.08, legL: [-0.3, 0, 0], legR: [0.22, 0, 0], spin: [0, -0.75, 0.05], chest: [0.16, -0.65, 0.1],
                neck: [0.05, 0.3, 0], head: [0, 0.35, 0], armR: [-1.2, 0, -1.0], elbowR: [0.1, 0, 0], weapon: [0.55, 0, -0.55],
                armL: [0.3, 0, 0.35], elbowL: [-0.15, 0, 0] },
    }],
  },
  // Light attack 3 (combo finisher): both hands up, the hips sunk and the shoulders coiled back over the rear leg (pass 182,
  // the judge: "an upright T-pose, no coil"), then straight down with the body.
  lightOverhead: {
    hits: [{
      windup: { crouch: 0.14, lean: -0.08, legL: [-0.3, 0, 0], kneeL: [0.15, 0, 0], legR: [0.3, 0, 0], kneeR: [0.3, 0, 0],
                spin: [0, -0.5, 0], chest: [-0.3, -0.35, 0], neck: [-0.1, 0.3, 0], head: [-0.05, 0.35, 0],
                armR: [-2.5, 0, -0.35], elbowR: [-0.5, 0, 0], weapon: [-0.5, 0, 0], armL: [-2.2, 0, 0.1], elbowL: [-0.9, 0, 0] },
      // (pass 378, the blind judge: the overhead's blade fell hidden in front of him, the body folded over it) the cut
      // comes down off his right shoulder and stops with the arms out and the blade forward at his right, the chest only
      // a little over it, so the camera behind him sees the blade (its share seen at the blow 36% -> 90%)
      // (pass 425, the combo's judges: "the cuts look alike") it ends deepest of the plain cuts: hips sunk into a long split
      // stance, front knee bent over the foot, the blade driven down to the deck at his right
      strike: { crouch: 0.36, lean: 0.18, legL: [-0.8, 0, 0], kneeL: [0.7, 0, 0], legR: [0.6, 0, 0], kneeR: [0.25, 0, 0], spin: [0, 0.1, 0], chest: [0.2, 0.05, 0],
                neck: [0.1, 0, 0], head: [0.1, 0, 0], armR: [-1.05, 0, -0.4], elbowR: [0, 0, 0], weapon: [0.35, 0, 0],
                armL: [-0.5, 0, -0.2], elbowL: [-0.2, 0, 0] },
      follow: { crouch: 0.38, lean: 0.22, legL: [-0.82, 0, 0], kneeL: [0.72, 0, 0], legR: [0.62, 0, 0], kneeR: [0.26, 0, 0], spin: [0, 0.12, 0], chest: [0.3, 0.05, 0],
                neck: [0.12, 0, 0], head: [0.12, 0, 0], armR: [-0.8, 0, -0.35], elbowR: [0.15, 0, 0], weapon: [0.6, 0, 0],
                armL: [-0.25, 0, -0.2], elbowL: [-0.1, 0, 0] },
    }],
  },
  // ---- Enemies ----
  // Hollow Soldier, sword swing: hips and shoulders twist far away from the target (the main tell) while the head stays
  // on you, then unwind into a flat cut that carries well past.
  hollowSwing: {
    hits: [{
      windup: { crouch: 0.13, legL: [-0.22, 0, 0], legR: [0.16, 0, 0], spin: [0, -0.8, 0.05], chest: [-0.16, -0.55, 0.1],
                neck: [0, 0.4, 0], head: [0, 0.45, 0], armR: [-1.5, 0, -0.95], elbowR: [-0.65, 0, 0], weapon: [-0.4, 0, 0.55],
                armL: [-0.45, 0, 0.45], elbowL: [-0.5, 0, 0] },
      strike: { crouch: 0.17, lean: 0.15, legL: [-0.42, 0, 0], legR: [0.3, 0, 0], spin: [0, 0.6, -0.03], chest: [0.2, 0.55, -0.1],
                neck: [0.05, -0.3, 0], head: [0, -0.35, 0], armR: [-1.4, 0, 0.7], elbowR: [0, 0, 0], weapon: [0.4, 0, -0.3],
                armL: [0.3, 0, -0.3], elbowL: [-0.2, 0, 0] },
      follow: { crouch: 0.19, lean: 0.2, legL: [-0.44, 0, 0], legR: [0.32, 0, 0], spin: [0, 0.9, -0.06], chest: [0.3, 0.8, -0.15],
                neck: [0.08, -0.35, 0], head: [0.05, -0.4, 0], armR: [-1.0, 0, 1.05], elbowR: [0.15, 0, 0], weapon: [0.75, 0, -0.45],
                armL: [0.35, 0, -0.35], elbowL: [-0.1, 0, 0] },
    }],
  },
  // Hollow Soldier, overhead: the whole body arches back with the sword high behind the head and holds there, then
  // chops down so hard the blade ends in the floor and the body is left bent over it.
  hollowOverhead: {
    ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutSine' },
    hits: [{
      windup: { crouch: 0.12, lean: -0.28, legL: [-0.3, 0, 0], legR: [0.28, 0, 0], spin: [0, -0.3, 0], chest: [-0.6, -0.2, 0.05],
                neck: [-0.15, 0.1, 0], head: [0.1, 0.1, 0], armR: [-3.0, 0, -0.25], elbowR: [-0.8, 0, 0], weapon: [-0.55, 0, 0],
                armL: [-2.6, 0, 0.45], elbowL: [-0.75, 0, 0] },
      strike: { crouch: 0.24, lean: 0.3, legL: [-0.55, 0, 0], legR: [0.4, 0, 0], spin: [0, 0.12, 0], chest: [0.38, 0.08, 0],
                neck: [0.15, 0, 0], head: [0.05, 0, 0], armR: [-0.75, 0, 0.1], elbowR: [0.05, 0, 0], weapon: [0.8, 0, 0],
                armL: [-0.6, 0, -0.2], elbowL: [-0.15, 0, 0] },
      follow: { crouch: 0.28, lean: 0.36, legL: [-0.6, 0, 0], legR: [0.42, 0, 0], spin: [0, 0.15, 0.06], chest: [0.45, 0.1, 0.05],
                neck: [0.2, 0, 0], head: [0.1, 0, 0], armR: [-0.55, 0, 0.12], elbowR: [0.1, 0, 0], weapon: [0.95, 0, 0],
                armL: [-0.45, 0, -0.2], elbowL: [-0.05, 0, 0] },
    }],
  },
  // Generic enemy archetypes, shared by many attacks (a boss scales them up with the attack's poseScale).
  // One-handed thrust: the weapon drawn back at the hip, the body coiled away, then a long step and a straight stab.
  enemyStab: {
    hits: [{
      windup: { crouch: 0.12, legR: [0.2, 0, 0], spin: [0, -0.75, 0], chest: [-0.1, -0.4, 0], neck: [0, 0.3, 0], head: [0, 0.35, 0],
                armR: [-0.6, 0, -0.2], elbowR: [-1.4, 0, 0], weapon: [1.0, 0, 0], armL: [-0.5, 0, 0.3], elbowL: [-0.6, 0, 0] },
      strike: { crouch: 0.2, lean: 0.3, legL: [-0.65, 0, 0], legR: [0.4, 0, 0], spin: [0, 0.5, 0], chest: [0.3, 0.35, 0],
                neck: [0.1, -0.2, 0], head: [0.05, -0.25, 0], armR: [-1.15, 0, 0.1], elbowR: [0, 0, 0], weapon: [1.05, 0, 0],
                armL: [0.3, 0, -0.3], elbowL: [-0.2, 0, 0] },
      follow: { crouch: 0.22, lean: 0.34, legL: [-0.68, 0, 0], legR: [0.42, 0, 0], spin: [0, 0.6, 0], chest: [0.34, 0.4, 0],
                neck: [0.1, -0.25, 0], head: [0.05, -0.3, 0], armR: [-1.2, 0, 0.15], elbowR: [0.05, 0, 0], weapon: [1.1, 0, 0],
                armL: [0.35, 0, -0.35], elbowL: [-0.1, 0, 0] },
    }],
  },
  // Two-handed spear lunge: low and twisted back with the shaft level, then the whole body driven along it.
  enemyThrust: {
    ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
    hits: [{
      windup: { crouch: 0.2, legL: [-0.15, 0, 0], legR: [0.3, 0, 0], spin: [0, -0.8, 0], chest: [-0.15, -0.45, 0], neck: [0, 0.35, 0],
                head: [0, 0.4, 0], armR: [-0.6, 0, -0.15], elbowR: [-1.2, 0, 0], weapon: [1.05, 0, 0], armL: [-0.8, 0, 0.2], elbowL: [-0.9, 0, 0] },
      strike: { crouch: 0.26, lean: 0.38, legL: [-0.8, 0, 0], legR: [0.5, 0, 0], spin: [0, 0.45, 0], chest: [0.35, 0.35, 0],
                neck: [0.12, -0.2, 0], head: [0.05, -0.25, 0], armR: [-1.2, 0, 0.1], elbowR: [0, 0, 0], weapon: [1.05, 0, 0],
                armL: [-1.1, 0, -0.1], elbowL: [-0.2, 0, 0] },
      follow: { crouch: 0.28, lean: 0.42, legL: [-0.82, 0, 0], legR: [0.52, 0, 0], spin: [0, 0.55, 0], chest: [0.4, 0.4, 0],
                neck: [0.12, -0.25, 0], head: [0.05, -0.3, 0], armR: [-1.15, 0, 0.12], elbowR: [0.05, 0, 0], weapon: [1.1, 0, 0],
                armL: [-1.0, 0, -0.1], elbowL: [-0.1, 0, 0] },
    }],
  },
  // Shield bash: the shield side turned away and drawn in, then the whole weight thrown behind it.
  enemyBash: {
    hits: [{
      windup: { crouch: 0.14, legR: [-0.2, 0, 0], legL: [0.15, 0, 0], spin: [0, 0.65, 0], chest: [-0.1, 0.3, 0], neck: [0, -0.25, 0],
                head: [0, -0.3, 0], armL: [-1.1, 0, -0.4], elbowL: [-0.9, 0, 0], armR: [-0.3, 0, 0.3] },
      strike: { crouch: 0.18, lean: 0.3, legL: [-0.55, 0, 0], legR: [0.38, 0, 0], spin: [0, -0.55, 0], chest: [0.22, -0.4, 0],
                neck: [0.08, 0.2, 0], head: [0, 0.25, 0], armL: [-1.4, 0, 0.2], elbowL: [0, 0, 0], armR: [0.2, 0, -0.2] },
      follow: { crouch: 0.2, lean: 0.34, legL: [-0.58, 0, 0], legR: [0.4, 0, 0], spin: [0, -0.68, 0], chest: [0.26, -0.48, 0],
                neck: [0.08, 0.25, 0], head: [0, 0.3, 0], armL: [-1.3, 0, 0.3], elbowL: [0.05, 0, 0], armR: [0.25, 0, -0.25] },
    }],
  },
  // A full turn with the weapon held out wide (the y of `spin` goes past a whole turn; recovery takes the short way).
  enemySpin: {
    ease: { windup: 'inOutCubic', active: 'linear', follow: 'outCubic', recovery: 'inOutSine' },
    lag: { weapon: 0.04, armR: 0.03, elbowR: 0.04, chest: 0.02, neck: 0.03, head: 0.03 },
    hits: [{
      windup: { crouch: 0.2, spin: [0, -1.2, 0], chest: [-0.05, -0.4, 0], head: [0, 0.6, 0], armR: [0.05, 0, -1.25], weapon: [0.9, 0, 0],
                armL: [-0.3, 0, 0.6] },
      strike: { crouch: 0.22, spin: [0, 5.2, 0], chest: [0.05, 0.25, 0], head: [0, -0.1, 0], armR: [0.05, 0, -1.3], weapon: [0.9, 0, 0],
                armL: [-0.3, 0, 0.6] },
      follow: { crouch: 0.24, lean: 0.12, spin: [0, 5.7, 0], chest: [0.12, 0.45, 0], head: [0, -0.2, 0], armR: [-0.2, 0, -0.9],
                weapon: [1.0, 0, 0], armL: [-0.2, 0, 0.4] },
    }],
  },
  // Two-handed push: arms gathered in, crouched, then driven out with a step.
  enemyShove: {
    hits: [{
      windup: { crouch: 0.22, lean: -0.1, legR: [0.2, 0, 0], chest: [-0.25, 0, 0], neck: [-0.1, 0, 0], armR: [-0.7, 0, 0.35],
                armL: [-0.7, 0, -0.35], elbowR: [-1.1, 0, 0], elbowL: [-1.1, 0, 0] },
      strike: { crouch: 0.16, lean: 0.36, legL: [-0.6, 0, 0], legR: [0.4, 0, 0], chest: [0.3, 0, 0], neck: [0.12, 0, 0],
                armR: [-1.5, 0, 0.05], armL: [-1.5, 0, -0.05], elbowR: [0, 0, 0], elbowL: [0, 0, 0] },
      follow: { crouch: 0.18, lean: 0.4, legL: [-0.64, 0, 0], legR: [0.42, 0, 0], chest: [0.34, 0, 0], neck: [0.12, 0, 0],
                armR: [-1.45, 0, 0.05], armL: [-1.45, 0, -0.05], elbowR: [0.05, 0, 0], elbowL: [0.05, 0, 0] },
    }],
  },
  // Front kick: the knee chambers high, then the leg snaps straight out while the body leans back.
  enemyKick: {
    hits: [{
      windup: { lean: -0.12, legR: [-0.6, 0, 0], kneeR: [1.3, 0, 0], chest: [-0.12, 0, 0], armL: [-0.5, 0, 0.3], armR: [-0.3, 0, -0.3] },
      strike: { lean: -0.25, legR: [-1.45, 0, 0], kneeR: [0.05, 0, 0], chest: [-0.15, 0, 0], armL: [-0.3, 0, 0.5], armR: [-0.1, 0, -0.5] },
      follow: { lean: -0.2, legR: [-1.1, 0, 0], kneeR: [0.5, 0, 0], chest: [-0.1, 0, 0], armL: [-0.3, 0, 0.45], armR: [-0.1, 0, -0.45] },
    }],
  },
  // Bow: side-on, the bow arm level and the string drawn to the cheek; the release snaps the hand open.
  enemyDraw: {
    hits: [{
      windup: { spin: [0, 0.35, 0], head: [0, 0.3, 0], armR: [-1.15, 0, 0], weapon: [-0.5, 0, 0], armL: [-1.3, 0, -0.75], elbowL: [-1.3, 0, 0] },
      strike: { spin: [0, 0.35, 0], head: [0, 0.3, 0], armR: [-1.15, 0, 0], weapon: [-0.5, 0, 0], armL: [-0.9, 0, -0.25], elbowL: [-0.3, 0, 0] },
      follow: { spin: [0, 0.3, 0], head: [0, 0.25, 0], armR: [-1.05, 0, 0], weapon: [-0.45, 0, 0], armL: [-0.8, 0, -0.15], elbowL: [-0.2, 0, 0] },
    }],
  },
  // Stomp: one leg lifted high (the long, visible tell), arms up for balance, then brought down with the whole weight.
  enemyStomp: {
    ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' },
    hits: [{
      windup: { lean: -0.15, legL: [-1.3, 0, 0], kneeL: [1.4, 0, 0], chest: [-0.3, 0, 0], neck: [-0.15, 0, 0], armR: [-1.2, 0, -0.6],
                armL: [-1.0, 0, 0.6], elbowR: [-0.5, 0, 0], elbowL: [-0.5, 0, 0] },
      strike: { crouch: 0.25, lean: 0.3, legL: [-0.25, 0, 0], kneeL: [0.1, 0, 0], chest: [0.4, 0, 0], neck: [0.2, 0, 0],
                armR: [-0.4, 0, -0.3], armL: [-0.4, 0, 0.3], elbowR: [-0.2, 0, 0], elbowL: [-0.2, 0, 0] },
      follow: { crouch: 0.3, lean: 0.34, legL: [-0.3, 0, 0], kneeL: [0.15, 0, 0], chest: [0.45, 0, 0], neck: [0.22, 0, 0],
                armR: [-0.3, 0, -0.35], armL: [-0.3, 0, 0.35], elbowR: [-0.1, 0, 0], elbowL: [-0.1, 0, 0] },
    }],
  },
  // Heavy: a deep two-handed overhead, the whole body arched back, then driven down into a low, planted finish.
  // `charge` is added on top of the wind-up while the button is held (coiling further: lower, more arched, twisted).
  heavyOverhead: {
    ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' },
    hits: [{
      windup: { crouch: 0.14, lean: -0.2, legL: [-0.25, 0, 0], legR: [0.25, 0, 0], spin: [0, -0.35, 0], chest: [-0.5, -0.25, 0.05],
                neck: [-0.25, 0.1, 0], head: [-0.15, 0.15, 0], armR: [-2.9, 0, -0.3], elbowR: [-0.7, 0, 0], weapon: [-0.5, 0, 0],
                armL: [-2.5, 0, 0.4], elbowL: [-0.7, 0, 0] },
      strike: { crouch: 0.25, lean: 0.3, legL: [-0.58, 0, 0], legR: [0.42, 0, 0], spin: [0, 0.15, 0], chest: [0.4, 0.1, 0],
                neck: [0.15, 0, 0], head: [0.06, 0, 0], armR: [-0.75, 0, 0.1], elbowR: [0.05, 0, 0], weapon: [0.8, 0, 0],
                armL: [-0.6, 0, -0.2], elbowL: [-0.15, 0, 0] },
      follow: { crouch: 0.28, lean: 0.34, legL: [-0.62, 0, 0], legR: [0.44, 0, 0], spin: [0, 0.18, 0], chest: [0.46, 0.1, 0],
                neck: [0.2, 0, 0], head: [0.1, 0, 0], armR: [-0.55, 0, 0.1], elbowR: [0.1, 0, 0], weapon: [0.95, 0, 0],
                armL: [-0.45, 0, -0.2], elbowL: [-0.05, 0, 0] },
    }],
    charge: { crouch: 0.1, lean: -0.12, spin: [0, -0.3, 0], chest: [-0.2, -0.25, 0], armR: [-0.25, 0, -0.15], armL: [-0.2, 0, 0.1],
              head: [0.1, 0.1, 0] },
  },
  // The light counter, a flash step (pass 95): sunk low with the blade drawn across to the off hip, the eyes on the foe;
  // the body flies forward as the blade sweeps out flat to the weapon side; held there, low and still, while the cut
  // opens behind; then it rises.
  counterFlash: {
    ease: { windup: 'outCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' },
    lag: { weapon: 0.1, armR: 0.06, elbowR: 0.08 },
    hits: [{
      windup: { crouch: 0.3, lean: 0.22, legL: [-0.6, 0, 0], kneeL: [0.55, 0, 0], legR: [0.45, 0, 0], kneeR: [0.55, 0, 0],
                spin: [0, 0.6, 0], chest: [0.12, 0.45, 0.05], neck: [0, -0.45, 0], head: [0.05, -0.5, 0],
                armR: [-0.7, 0, 1.15], elbowR: [-1.1, 0, 0], weapon: [1.0, 0, 0.5], armL: [-0.55, 0, -0.35], elbowL: [-1.1, 0, 0] },
      strike: { crouch: 0.34, lean: 0.48, legL: [-1.05, 0, 0], kneeL: [0.45, 0, 0], legR: [0.85, 0, 0], kneeR: [0.2, 0, 0],
                spin: [0, -0.75, 0.04], chest: [0.18, -0.55, 0.1], neck: [0, 0.45, 0], head: [0, 0.5, 0],
                armR: [-1.45, 0, -1.35], elbowR: [0.05, 0, 0], weapon: [0.35, 0, -0.45], armL: [0.55, 0, 0.55], elbowL: [-0.3, 0, 0] },
      follow: { crouch: 0.38, lean: 0.42, legL: [-1.1, 0, 0], kneeL: [0.55, 0, 0], legR: [0.9, 0, 0], kneeR: [0.25, 0, 0],
                spin: [0, -0.85, 0.05], chest: [0.2, -0.6, 0.12], neck: [0, 0.5, 0], head: [0.04, 0.55, 0],
                armR: [-1.25, 0, -1.5], elbowR: [0.08, 0, 0], weapon: [0.55, 0, -0.55], armL: [0.6, 0, 0.6], elbowL: [-0.25, 0, 0] },
    }],
  },
  // The Finishing Blow (pass 103): through the flash steps the body flies low, leaning far in, the blade trailing back
  // along the weapon side; as every cut opens it lands past the foe in its deepest stance, turned away, the sword arm
  // flung out flat and the blade's point down and back, the head turned to look over the shoulder; held there, still,
  // then it rises.
  finisherStrike: {
    ease: { windup: 'outCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' },
    lag: { weapon: 0.1, armR: 0.06, elbowR: 0.08 },
    hits: [{
      windup: { crouch: 0.32, lean: 0.55, legL: [-0.95, 0, 0], kneeL: [0.6, 0, 0], legR: [0.75, 0, 0], kneeR: [0.85, 0, 0],
                spin: [0, 0.3, 0], chest: [0.15, 0.2, 0], neck: [-0.15, -0.1, 0], head: [-0.3, -0.15, 0],
                armR: [1.0, 0.2, -0.5], elbowR: [-0.2, 0, 0], weapon: [1.25, 0, 0], armL: [-0.6, 0, 0.4], elbowL: [-0.9, 0, 0] },
      strike: { crouch: 0.44, lean: 0.3, legL: [-1.25, 0, 0], kneeL: [0.55, 0, 0], legR: [1.0, 0, 0], kneeR: [0.2, 0, 0],
                spin: [0, -0.95, 0.06], chest: [0.12, -0.6, 0.12], neck: [0, 0.55, 0], head: [0.05, 0.65, 0],
                armR: [-1.1, 0, -1.6], elbowR: [0.05, 0, 0], weapon: [1.05, 0, -0.35], armL: [0.55, 0, 0.7], elbowL: [-0.35, 0, 0] },
      follow: { crouch: 0.46, lean: 0.28, legL: [-1.28, 0, 0], kneeL: [0.6, 0, 0], legR: [1.02, 0, 0], kneeR: [0.22, 0, 0],
                spin: [0, -1.0, 0.06], chest: [0.14, -0.62, 0.12], neck: [0, 0.58, 0], head: [0.06, 0.7, 0],
                armR: [-1.0, 0, -1.62], elbowR: [0.08, 0, 0], weapon: [1.2, 0, -0.4], armL: [0.6, 0, 0.72], elbowL: [-0.3, 0, 0] },
    }],
  },
};
// Combos built from single cuts: a quick diagonal then a backhand; three cuts end in a big overhead (the final hit has the
// biggest wind-up).
ATTACK_POSES.enemyDoubleSlash = { hits: [ATTACK_POSES.lightDiagonal.hits[0], ATTACK_POSES.lightBackhand.hits[0]] };
// The player's spin (pass 246, the young pirate's cutlass has one edge): enemySpin with the sword forearm turned over
// (elbowR's roll, a half turn once the player's poseScale of 1.15 deepens it), so the edge leads the turn, not the back
// (tools/edge-lead.cjs). The roll comes in through the wind-up, as a wrist turns for a backhand.
ATTACK_POSES.playerSpin = { ...ATTACK_POSES.enemySpin, hits: ATTACK_POSES.enemySpin.hits.map(h => Object.fromEntries(Object.entries(h).map(([k, q]) =>
  [k, ['windup', 'strike', 'follow'].includes(k) ? { ...q, elbowR: [0, Math.PI / 1.15, 0] } : q]))) };
// The player's backhand (pass 253, the young pirate; a judge: "contorted, the hat on edge"): lightBackhand with the cut
// carried lower and wider at his right, the blade outside his outline from the camera behind him, the head kept level.
// Pass 259 (the judges: "a stiff side-on curve"): a swing, not a bend. The wind-up loads: hips and chest coiled to his
// left, weight on the left leg, the forearm folded across him and the blade laid out level past his left side. The
// strike unwinds hips first (POSE_SETTINGS.lag), the arm straightens and sweeps the blade flat across his front to the
// right while the forearm rolls over (elbowR's roll: the wrist turning so the edge leads, tools/edge-lead.cjs), the
// weight steps onto the right leg; the follow-through carries it on past his right side, rolled further. The sword-arm
// keys were solved for where the hand and blade sit at each key (the hand by the left shoulder, out front, past the
// right hip), then checked in frames at the game camera. Upright through it (no lean or side
// bend: turned side-on, any lean read as the body curving away); swingCarry's sway tips the weight onto the right foot.
// Pass 425 (the combo's judges: "the plain cuts look alike"): the strike lands in a wide, low straddle, the feet far
// apart, so from behind it is the one cut that ends broad and flat.
ATTACK_POSES.playerBackhand = { ...ATTACK_POSES.lightBackhand, hits: ATTACK_POSES.lightBackhand.hits.map(h => ({ ...h,
  windup: { ...h.windup, crouch: 0.14, legL: [0.2, 0, 0.05], legR: [-0.25, 0, -0.05], spin: [0, 0.8, 0], chest: [-0.05, 0.6, -0.08],
            armR: [0.4, -0.22, 0.46], elbowR: [-1.81, 1.44, 0], weapon: [0.32, 0.36, -0.57] },   // the flat to the camera: 4x the steel in view
  strike: { ...h.strike, crouch: 0.28, lean: 0, legL: [-0.4, 0, 0.3], kneeL: [0.35, 0, 0], legR: [0.45, 0, -0.32], armR: [-1.77, 0.62, 1.06], elbowR: [-0.01, -0.36, 0], weapon: [0.98, -0.46, -0.55],
            spin: [0, -0.4, 0], chest: [0, -0.3, 0], neck: [0.05, 0.05, 0], head: [0, 0.05, 0] },
  follow: { ...h.follow, crouch: 0.3, lean: 0, legL: [-0.38, 0, 0.32], kneeL: [0.38, 0, 0], legR: [0.45, 0, -0.34], armR: [-0.89, 0.81, 0.54], elbowR: [-0.33, 1.2, 0], weapon: [1.4, 0.48, 0.54],
            spin: [0, -0.55, 0], chest: [0.02, -0.4, 0], neck: [0.05, 0.1, 0], head: [0, 0.1, 0] } })) };
ATTACK_POSES.enemyTripleCut = { hits: [ATTACK_POSES.lightDiagonal.hits[0], ATTACK_POSES.lightBackhand.hits[0], ATTACK_POSES.hollowOverhead.hits[0]] };
// Aldric's own poses: js/data/bosses/aldric.js (pass 75).
// The Gargoyle's own (v4.3.1): it has no weapon, so its blows are claws and its whole body. A rake with the right claw,
// then the left; and a pounce, crouched low with both arms back, then both claws driven down as it lands.
ATTACK_POSES.clawRake = { hits: [
  { windup: { crouch: 0.15, spin: [0, -0.6, 0], chest: [0.1, -0.35, 0], armR: [-1.9, 0, -0.9], elbowR: [-0.9, 0, 0], armL: [-0.4, 0, 0.3], head: [0.1, 0.2, 0] },
    strike: { crouch: 0.2, lean: 0.2, spin: [0, 0.7, 0], chest: [0.35, 0.4, 0], armR: [-0.7, 0, 0.6], elbowR: [-0.2, 0, 0], armL: [-0.5, 0, 0.3] },
    follow: { crouch: 0.22, lean: 0.25, spin: [0, 0.85, 0], chest: [0.4, 0.45, 0], armR: [-0.3, 0, 0.8], elbowR: [-0.3, 0, 0], armL: [-0.6, 0, 0.2] } },
  { windup: { crouch: 0.15, spin: [0, 0.6, 0], chest: [0.1, 0.35, 0], armL: [-1.9, 0, 0.9], elbowL: [-0.9, 0, 0], armR: [-0.4, 0, -0.3], head: [0.1, -0.2, 0] },
    strike: { crouch: 0.2, lean: 0.2, spin: [0, -0.7, 0], chest: [0.35, -0.4, 0], armL: [-0.7, 0, -0.6], elbowL: [-0.2, 0, 0], armR: [-0.5, 0, -0.3] },
    follow: { crouch: 0.22, lean: 0.25, spin: [0, -0.85, 0], chest: [0.4, -0.45, 0], armL: [-0.3, 0, -0.8], elbowL: [-0.3, 0, 0], armR: [-0.6, 0, -0.2] } },
] };
ATTACK_POSES.clawPounce = { hits: [
  { windup: { crouch: 0.4, lean: 0.35, chest: [0.3, 0, 0], armR: [0.6, 0, -0.5], armL: [0.6, 0, 0.5], elbowR: [-0.6, 0, 0], elbowL: [-0.6, 0, 0], head: [-0.4, 0, 0], legL: [-0.5, 0, 0], legR: [-0.5, 0, 0] },
    strike: { crouch: 0.3, lean: 0.45, chest: [0.6, 0, 0], armR: [-1.2, 0, 0.3], armL: [-1.2, 0, -0.3], elbowR: [-0.1, 0, 0], elbowL: [-0.1, 0, 0], head: [0.2, 0, 0] },
    follow: { crouch: 0.35, lean: 0.5, chest: [0.7, 0, 0], armR: [-0.6, 0, 0.3], armL: [-0.6, 0, -0.3], elbowR: [-0.2, 0, 0], elbowL: [-0.2, 0, 0] } },
] };

// ---- Summons' own moves (pass 81; drawn by js/summon-figures.js, timed by CONFIG.VISUALS.abilityFx.<kind>.moves) --------
// No enemy or boss strikes with these. The Stone Guardian (sword in armR, a headstone shield on armL):
// Shield Bash (pass 141): the tower shield drawn back on the left arm, the body coiled, then driven forward from the
// shoulder with the weight behind it.
ATTACK_POSES.guardianBash = {
  ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutSine' },
  lag: { armL: 0.04, elbowL: 0.06 },
  hits: [{
    windup: { crouch: 0.06, lean: -0.12, legL: [0.15, 0, 0], legR: [-0.2, 0, 0], kneeR: [0.2, 0, 0], spin: [0, 0.35, 0], chest: [-0.12, 0.3, 0],
              neck: [-0.02, -0.15, 0], head: [-0.05, -0.15, 0], armL: [-0.45, 0, -0.55], elbowL: [-1.2, 0, 0], armR: [-0.35, 0, 0.35], elbowR: [-0.5, 0, 0] },
    strike: { crouch: 0.12, lean: 0.36, legL: [-0.55, 0, 0], kneeL: [0.4, 0, 0], legR: [0.38, 0, 0], kneeR: [0.2, 0, 0], spin: [0, -0.32, 0],
              chest: [0.3, -0.3, 0], neck: [0.05, 0.15, 0], head: [0.08, 0.15, 0], armL: [-1.5, 0, -0.15], elbowL: [-0.1, 0, 0],
              armR: [-0.2, 0, 0.4], elbowR: [-0.4, 0, 0] },
    follow: { crouch: 0.14, lean: 0.4, legL: [-0.58, 0, 0], kneeL: [0.42, 0, 0], legR: [0.4, 0, 0], kneeR: [0.22, 0, 0], spin: [0, -0.36, 0],
              chest: [0.34, -0.32, 0], neck: [0.05, 0.16, 0], head: [0.08, 0.16, 0], armL: [-1.55, 0, -0.12], elbowL: [-0.06, 0, 0],
              armR: [-0.2, 0, 0.42], elbowR: [-0.4, 0, 0] },
  }],
};

// Shield Slam: the tower shield hoisted over the hood on the left arm, then driven rim-first into the floor before it.
ATTACK_POSES.guardianSlam = {
  ease: { windup: 'inOutCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutSine' },
  lag: { armL: 0.06, elbowL: 0.08 },
  hits: [{
    windup: { crouch: 0.03, lean: -0.14, legL: [-0.2, 0, 0], legR: [0.15, 0, 0], spin: [0, 0.3, 0], chest: [-0.25, 0.2, 0], neck: [-0.05, -0.15, 0],
              head: [-0.15, -0.18, 0], armL: [-2.75, 0, -0.1], elbowL: [-0.3, 0, 0], armR: [-0.15, 0, 0.3], elbowR: [-0.25, 0, 0], weapon: [0.6, 0, 0] },
    strike: { crouch: 0.2, lean: 0.42, legL: [-0.6, 0, 0], kneeL: [0.5, 0, 0], legR: [0.38, 0, 0], kneeR: [0.4, 0, 0], spin: [0, -0.28, 0],
              chest: [0.42, -0.22, 0], neck: [0.1, 0.1, 0], head: [0.2, 0.12, 0], armL: [-0.95, 0, -0.1], elbowL: [-0.05, 0, 0],
              armR: [-0.3, 0, 0.35], elbowR: [-0.3, 0, 0], weapon: [0, 0, 0] },
    follow: { crouch: 0.22, lean: 0.45, legL: [-0.62, 0, 0], kneeL: [0.52, 0, 0], legR: [0.4, 0, 0], kneeR: [0.42, 0, 0], spin: [0, -0.3, 0],
              chest: [0.45, -0.24, 0], neck: [0.1, 0.1, 0], head: [0.2, 0.14, 0], armL: [-0.9, 0, -0.08], elbowL: [-0.04, 0, 0],
              armR: [-0.3, 0, 0.37], elbowR: [-0.3, 0, 0], weapon: [0, 0, 0] },
  }],
};
// The Lancer of Ash (the spear in armR, the off hand forward on the shaft):
// Cinder Thrust: coiled low with the spear drawn back along its side, then the whole body driven down the shaft.
ATTACK_POSES.lancerThrust = {
  ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  hits: [{
    windup: { crouch: 0.1, lean: 0.06, legL: [-0.35, 0, 0], kneeL: [0.15, 0, 0], legR: [0.3, 0, 0], kneeR: [0.25, 0, 0], spin: [0, -0.55, 0],
              chest: [-0.05, -0.35, 0], neck: [0, 0.25, 0], head: [0, 0.3, 0], armR: [0.15, 0, -0.1], elbowR: [-0.5, 0, 0], weapon: [0.35, 0, 0],
              armL: [-0.3, 0, 0.25], elbowL: [-0.6, 0, 0] },
    strike: { crouch: 0.12, lean: 0.3, legL: [-0.7, 0, 0], kneeL: [0.25, 0, 0], legR: [0.45, 0, 0], spin: [0, 0.35, 0], chest: [0.25, 0.3, 0],
              neck: [0.08, -0.18, 0], head: [0.04, -0.22, 0], armR: [-0.7, 0, 0.1], elbowR: [0.25, 0, 0], armL: [-0.9, 0, -0.15], elbowL: [0.1, 0, 0] },
    follow: { crouch: 0.13, lean: 0.33, legL: [-0.72, 0, 0], kneeL: [0.26, 0, 0], legR: [0.47, 0, 0], spin: [0, 0.42, 0], chest: [0.28, 0.34, 0],
              neck: [0.08, -0.22, 0], head: [0.04, -0.27, 0], armR: [-0.75, 0, 0.12], elbowR: [0.27, 0, 0], armL: [-0.86, 0, -0.15], elbowL: [0.12, 0, 0] },
  }],
};
// The Bone Archer (pass 144; its bow on the left forearm held up before it by its posture, an arrow in the right fist):
// Loose: side-on, the bow arm pushed out at the boss, the right hand drawn back to the jaw, then let go, flung back.
ATTACK_POSES.archerLoose = {
  ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutSine' },
  lag: { armR: 0.03, elbowR: 0.05 },
  hits: [{
    windup: { lean: -0.04, legL: [-0.2, 0, 0], legR: [0.15, 0, 0], spin: [0, 0.45, 0], chest: [0, 0.35, 0], neck: [0, -0.35, 0], head: [0.05, -0.4, 0],
              armL: [-0.48, 0, 0.1], elbowL: [-0.45, 0, 0], armR: [-1.15, 0, -0.55], elbowR: [-1.9, 0, 0] },
    strike: { lean: -0.06, legL: [-0.22, 0, 0], legR: [0.17, 0, 0], spin: [0, 0.48, 0], chest: [-0.04, 0.38, 0], neck: [0, -0.38, 0], head: [0.05, -0.42, 0],
              armL: [-0.52, 0, 0.1], elbowL: [-0.5, 0, 0], armR: [-1.1, 0, 0.35], elbowR: [-0.5, 0, 0] },
    follow: { lean: -0.05, legL: [-0.22, 0, 0], legR: [0.17, 0, 0], spin: [0, 0.46, 0], chest: [-0.03, 0.36, 0], neck: [0, -0.36, 0], head: [0.05, -0.4, 0],
              armL: [-0.5, 0, 0.1], elbowL: [-0.48, 0, 0], armR: [-1.0, 0, 0.5], elbowR: [-0.35, 0, 0] },
  }],
};
// Falling Pike: a crouch, a leap (the move's `hop`) with the spear raised point-down over the helm, and the fall driving it in.
ATTACK_POSES.lancerPike = {
  ease: { windup: 'outCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' },
  hits: [{
    windup: { crouch: 0.05, lean: -0.1, legL: [-0.55, 0, 0], kneeL: [0.9, 0, 0], legR: [0.2, 0, 0], kneeR: [0.7, 0, 0], chest: [-0.2, 0, 0],
              head: [0.15, 0, 0], armR: [-2.9, 0, 0.1], elbowR: [-0.35, 0, 0], weapon: [1.25, 0, 0], armL: [-2.5, 0, -0.2], elbowL: [-0.6, 0, 0] },
    strike: { crouch: 0.22, lean: 0.36, legL: [-0.7, 0, 0], kneeL: [0.5, 0, 0], legR: [0.45, 0, 0], kneeR: [0.5, 0, 0], chest: [0.36, 0, 0],
              head: [0.25, 0, 0], armR: [-1.0, 0, 0.1], elbowR: [-0.1, 0, 0], weapon: [1.6, 0, 0], armL: [-0.9, 0, -0.1], elbowL: [-0.3, 0, 0] },
    follow: { crouch: 0.24, lean: 0.4, legL: [-0.72, 0, 0], kneeL: [0.52, 0, 0], legR: [0.47, 0, 0], kneeR: [0.52, 0, 0], chest: [0.4, 0, 0],
              head: [0.25, 0, 0], armR: [-0.95, 0, 0.1], elbowR: [-0.1, 0, 0], weapon: [1.6, 0, 0], armL: [-0.85, 0, -0.1], elbowL: [-0.3, 0, 0] },
  }],
};

// Summons III (pass 147). The Ronin Shade (the blade in armR, held forward and up by its posture):
// Ronin Draw: turned away, the blade dropped low by the left hip, then one flat cut across the boss's body, held.
ATTACK_POSES.roninDraw = {
  ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  hits: [{
    windup: { crouch: 0.16, lean: 0.12, legL: [-0.4, 0, 0], kneeL: [0.3, 0, 0], legR: [0.35, 0, 0], kneeR: [0.3, 0, 0], spin: [0, 0.6, 0],
              chest: [0.05, 0.35, 0], neck: [0, -0.2, 0], head: [0.05, -0.35, 0], armR: [0.35, 0, 0.6], elbowR: [0.4, 0, 0], armL: [-0.3, 0, 0.2], elbowL: [-0.5, 0, 0] },
    strike: { crouch: 0.22, lean: 0.25, legL: [-0.75, 0, 0], kneeL: [0.4, 0, 0], legR: [0.55, 0, 0], kneeR: [0.15, 0, 0], spin: [0, -0.75, 0],
              chest: [0.12, -0.45, 0], neck: [0, 0.25, 0], head: [0.02, 0.45, 0], armR: [-1.45, 0, -0.75], elbowR: [0.15, 0, 0], armL: [0.2, 0, 0.5], elbowL: [-0.2, 0, 0] },
    follow: { crouch: 0.23, lean: 0.27, legL: [-0.77, 0, 0], kneeL: [0.42, 0, 0], legR: [0.57, 0, 0], kneeR: [0.16, 0, 0], spin: [0, -0.82, 0],
              chest: [0.13, -0.5, 0], neck: [0, 0.27, 0], head: [0.02, 0.48, 0], armR: [-1.4, 0, -0.85], elbowR: [0.15, 0, 0], armL: [0.22, 0, 0.55], elbowL: [-0.2, 0, 0] },
  }],
};
// Ronin Cross: the blade raised straight over the hat, then brought down through the boss in one clean vertical cut.
ATTACK_POSES.roninCross = {
  ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  hits: [{
    windup: { crouch: 0.05, lean: -0.08, legL: [-0.25, 0, 0], legR: [0.2, 0, 0], spin: [0, 0.15, 0], chest: [-0.18, 0.1, 0], head: [-0.1, 0, 0],
              armR: [-2.7, 0, 0.15], elbowR: [-0.7, 0, 0], armL: [-2.5, 0, -0.2], elbowL: [-0.8, 0, 0] },
    strike: { crouch: 0.25, lean: 0.35, legL: [-0.8, 0, 0], kneeL: [0.45, 0, 0], legR: [0.55, 0, 0], kneeR: [0.2, 0, 0], spin: [0, -0.1, 0],
              chest: [0.2, -0.05, 0], head: [0.1, 0, 0], armR: [-0.7, 0, 0.05], elbowR: [0.05, 0, 0], armL: [-0.75, 0, -0.1], elbowL: [-0.05, 0, 0] },
    follow: { crouch: 0.26, lean: 0.37, legL: [-0.82, 0, 0], kneeL: [0.46, 0, 0], legR: [0.56, 0, 0], kneeR: [0.2, 0, 0], spin: [0, -0.12, 0],
              chest: [0.22, -0.06, 0], head: [0.12, 0, 0], armR: [-0.6, 0, 0.05], elbowR: [0.05, 0, 0], armL: [-0.65, 0, -0.1], elbowL: [-0.05, 0, 0] },
  }],
};
// The Puppet Knight (its sword in armR, the buckler on the left forearm), every pose snapped through with an overshoot:
// Puppet Chop: jerked up, the sword high behind the helm, then yanked down in an overhead chop.
ATTACK_POSES.puppetChop = {
  ease: { windup: 'outBack', active: 'outBack', follow: 'outCubic', recovery: 'outBack' },
  hits: [{
    windup: { crouch: -0.04, lean: -0.12, legL: [-0.2, 0, 0.1], legR: [0.15, 0, -0.1], chest: [-0.25, 0.1, 0], head: [-0.2, 0, 0.2],
              armR: [-2.9, 0, 0.25], elbowR: [-0.9, 0, 0], armL: [-0.5, 0, 0.6], elbowL: [-0.6, 0, 0] },
    strike: { crouch: 0.2, lean: 0.4, legL: [-0.7, 0, 0], kneeL: [0.5, 0, 0], legR: [0.5, 0, 0], kneeR: [0.3, 0, 0], chest: [0.3, -0.05, 0], head: [0.3, 0, -0.15],
              armR: [-0.5, 0, 0.05], elbowR: [0, 0, 0], armL: [-0.2, 0, 0.3], elbowL: [-0.4, 0, 0] },
    follow: { crouch: 0.22, lean: 0.42, legL: [-0.72, 0, 0], kneeL: [0.52, 0, 0], legR: [0.52, 0, 0], kneeR: [0.32, 0, 0], chest: [0.32, -0.05, 0], head: [0.4, 0, -0.2],
              armR: [-0.35, 0, 0.05], elbowR: [0, 0, 0], armL: [-0.15, 0, 0.3], elbowL: [-0.4, 0, 0] },
  }],
};
// Puppet Spin: wound round to its left on its strings, the sword out wide, then spun right round through the boss.
ATTACK_POSES.puppetSpin = {
  ease: { windup: 'outBack', active: 'outBack', follow: 'outCubic', recovery: 'outBack' },
  hits: [{
    windup: { crouch: 0.1, lean: 0.05, legL: [-0.3, 0, 0.1], legR: [0.3, 0, -0.1], spin: [0, 1.3, 0], chest: [0, 0.4, 0], head: [0, -0.5, 0.2],
              armR: [-1.3, 0, 0.9], elbowR: [-0.2, 0, 0], armL: [-0.2, 0, 0.9], elbowL: [-0.3, 0, 0] },
    strike: { crouch: 0.12, lean: 0.1, legL: [-0.35, 0, -0.1], legR: [0.35, 0, 0.1], spin: [0, -1.6, 0], chest: [0.05, -0.6, 0], head: [0, 0.4, -0.2],
              armR: [-1.5, 0, -1.0], elbowR: [0, 0, 0], armL: [-0.2, 0, 1.0], elbowL: [-0.2, 0, 0] },
    follow: { crouch: 0.12, lean: 0.12, legL: [-0.36, 0, -0.1], legR: [0.36, 0, 0.1], spin: [0, -1.75, 0], chest: [0.05, -0.65, 0], head: [0, 0.45, -0.25],
              armR: [-1.45, 0, -1.1], elbowR: [0, 0, 0], armL: [-0.2, 0, 1.05], elbowL: [-0.2, 0, 0] },
  }],
};

// ---- The plain cuts, each its own shape at the game camera (pass 425, the combo's judges: "the plain cuts look alike, the
// poses lean on effects"). Seen from behind and above, each ends in a silhouette of its own: the diagonal low at his
// left with a deep lunge, the backhand flat out at his right in a wide stance, the overhead buried at his feet, the
// lunge a straight line from the back heel to the point. The free arm always works against the blade.
// Diagonal: the blade cocked high behind his right shoulder, the free hand reaching for the foe, then down across him to
// low at his left as the left foot plants a long step; the free arm thrown back.
ATTACK_POSES.playerDiagonal = {
  ease: { windup: 'outCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  hits: [{
    windup: { crouch: 0.1, lean: -0.06, legL: [-0.15, 0, 0], legR: [0.25, 0, 0], kneeR: [0.3, 0, 0], spin: [0, -0.75, 0], chest: [-0.2, -0.45, 0.1],
              neck: [0, 0.35, 0], head: [0, 0.4, 0], armR: [-2.4, 0, -0.75], elbowR: [-0.9, 0, 0], weapon: [-0.6, 0, 0.3],
              armL: [-0.9, 0, 0.45], elbowL: [-0.3, 0, 0] },
    strike: { crouch: 0.26, lean: 0.26, legL: [-0.75, 0, 0], kneeL: [0.55, 0, 0], legR: [0.5, 0, 0], kneeR: [0.1, 0, 0], spin: [0, 0.6, 0],
              chest: [0.3, 0.5, -0.15], neck: [0.1, -0.3, 0], head: [0.05, -0.35, 0], armR: [-0.75, 0, 0.8], elbowR: [0.05, 0, 0],
              weapon: [0.7, 0, -0.3], armL: [0.7, 0, -0.55], elbowL: [-0.3, 0, 0] },
    follow: { crouch: 0.28, lean: 0.3, legL: [-0.78, 0, 0], kneeL: [0.58, 0, 0], legR: [0.52, 0, 0], kneeR: [0.1, 0, 0], spin: [0, 0.75, 0],
              chest: [0.34, 0.6, -0.18], neck: [0.1, -0.35, 0], head: [0.05, -0.4, 0], armR: [-0.45, 0, 1.0], elbowR: [0.1, 0, 0],
              weapon: [0.9, 0, -0.35], armL: [0.8, 0, -0.6], elbowL: [-0.2, 0, 0] },
  }],
};
// Lunge: the sword drawn back low at his right hip, point forward, the free hand aimed at the foe; then one long step,
// the back leg straight, the body and the blade in one line driven through him, the free arm flung back behind.
ATTACK_POSES.playerLunge = {
  ease: { windup: 'outCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  lag: { weapon: 0.12, armR: 0.08, elbowR: 0.1 },
  hits: [{
    windup: { crouch: 0.2, lean: 0.02, legL: [0.1, 0, 0], kneeL: [0.5, 0, 0], legR: [0.35, 0, 0], kneeR: [0.7, 0, 0], spin: [0, -0.9, 0],
              chest: [-0.1, -0.5, 0], neck: [0, 0.45, 0], head: [0, 0.5, 0], armR: [0.5, 0, -0.45], elbowR: [-1.6, 0, 0], weapon: [1.4, 0, 0],
              armL: [-1.25, 0, 0.35], elbowL: [-0.15, 0, 0] },
    strike: { crouch: 0.34, lean: 0.32, legL: [-1.05, 0, 0], kneeL: [0.95, 0, 0], legR: [0.75, 0, 0], kneeR: [0.05, 0, 0], spin: [0, 0.55, 0],
              chest: [0.28, 0.4, 0], neck: [0.1, -0.3, 0], head: [0.1, -0.35, 0], armR: [-1.45, 0, 0.05], elbowR: [0, 0, 0], weapon: [1.3, 0, 0],
              armL: [0.9, 0, -0.6], elbowL: [-0.2, 0, 0] },
    follow: { crouch: 0.36, lean: 0.35, legL: [-1.08, 0, 0], kneeL: [0.98, 0, 0], legR: [0.78, 0, 0], kneeR: [0.05, 0, 0], spin: [0, 0.6, 0],
              chest: [0.3, 0.45, 0], neck: [0.1, -0.32, 0], head: [0.1, -0.38, 0], armR: [-1.5, 0, 0.08], elbowR: [0.02, 0, 0], weapon: [1.32, 0, 0],
              armL: [0.95, 0, -0.65], elbowL: [-0.15, 0, 0] },
  }],
};

// ---- The freeflow combo's own moves (pass 420, docs/combat-freeflow.md "Combo"; js/data/player.js `combo`) -------------
// The combo widens as it climbs: a kick and the thrust join the cuts, then a rising cut and the far moves (a leap and a
// slide that carry the zip into the blow), and its finishers end in a leaping spin. Each keyed for the game camera behind
// and above him: the blade kept out to his right where it is seen, the body thrown into every blow.
// Side kick: the hips wound and the knee chambered, then the leg snaps out wide to his side through the foe, the body
// leaning off it, the sword arm flung out for balance (out to the side so the camera behind him sees it).
ATTACK_POSES.playerKick = {
  ease: { windup: 'outCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  lag: { legR: 0, kneeR: 0.05, armR: 0.02, weapon: 0.04 },
  hits: [{
    windup: { crouch: 0.08, lean: -0.05, legL: [0.05, 0, 0], kneeL: [0.3, 0, 0], legR: [-0.8, 0, -0.52], kneeR: [1.9, 0, 0],
              spin: [0, 0.55, 0], chest: [-0.05, 0.3, -0.1], neck: [0, -0.3, 0], head: [0.05, -0.3, 0],
              armR: [-0.6, 0, 1.1], elbowR: [-0.7, 0, 0], weapon: [-0.2, 0, 0.3], armL: [-0.7, 0, -0.6], elbowL: [-1.1, 0, 0] },
    strike: { crouch: 0.05, lean: -0.14, legL: [0.1, 0, 0], kneeL: [0.2, 0, 0], legR: [-1.15, 0, -1.45], kneeR: [0, 0, 0],
              spin: [0, -0.55, 0], chest: [-0.1, -0.35, 0.35], neck: [0, 0.3, 0], head: [0.1, 0.35, -0.2],
              armR: [-0.3, 0, 1.4], elbowR: [-0.3, 0, 0], weapon: [-0.1, 0, 0.3], armL: [-0.5, 0, -1.0], elbowL: [-0.5, 0, 0] },
    // (pass 425, the combo's judges: "the kick doesn't read from behind") the leg stays out, straight, through the follow-through
    follow: { crouch: 0.08, lean: -0.12, legL: [0.08, 0, 0], kneeL: [0.25, 0, 0], legR: [-1.1, 0, -1.35], kneeR: [0.1, 0, 0],
              spin: [0, -0.7, 0], chest: [-0.08, -0.4, 0.25], neck: [0, 0.35, 0], head: [0.08, 0.4, -0.15],
              armR: [-0.35, 0, 1.3], elbowR: [-0.4, 0, 0], weapon: [-0.15, 0, 0.3], armL: [-0.5, 0, -0.9], elbowL: [-0.7, 0, 0] },
  }],
};
// Rising cut: sunk to one knee's depth with the blade low behind him at his right, then up through the foe from hip to
// sky, the body rising and turning into it, ending high on his toes with the blade over his head.
ATTACK_POSES.playerRising = {
  ease: { windup: 'outCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' },
  hits: [{
    windup: { crouch: 0.2, lean: 0.12, legL: [-0.7, 0, 0], kneeL: [0.6, 0, 0], legR: [0.5, 0, 0], kneeR: [0.6, 0, 0],
              spin: [0, -0.75, 0], chest: [0.15, -0.4, 0.05], neck: [0, 0.4, 0], head: [-0.15, 0.45, 0],
              armR: [0.75, 0, -0.35], elbowR: [-0.3, 0, 0], weapon: [1.4, 0, 0.2], armL: [-0.6, 0, 0.45], elbowL: [-1.0, 0, 0] },
    strike: { crouch: 0, lean: -0.12, legL: [-0.35, 0, 0], kneeL: [0.1, 0, 0], legR: [0.35, 0, 0], kneeR: [0.15, 0, 0],
              spin: [0, 0.5, 0], chest: [-0.3, 0.35, -0.1], neck: [-0.15, -0.2, 0], head: [-0.3, -0.2, 0],
              armR: [-2.2, 0, 0.35], elbowR: [-0.1, 0, 0], weapon: [-0.4, 0, -0.2], armL: [0.3, 0, 0.6], elbowL: [-0.3, 0, 0] },
    follow: { crouch: 0, lean: -0.16, legL: [-0.32, 0, 0], kneeL: [0.12, 0, 0], legR: [0.32, 0, 0], kneeR: [0.15, 0, 0],
              spin: [0, 0.6, 0], chest: [-0.34, 0.4, -0.12], neck: [-0.15, -0.25, 0], head: [-0.3, -0.25, 0],
              armR: [-2.35, 0, 0.45], elbowR: [-0.2, 0, 0], weapon: [-0.6, 0, -0.25], armL: [0.35, 0, 0.65], elbowL: [-0.25, 0, 0] },
  }],
};
// Leaping cut (a far move: the zip carries him through the air, `hop`): gathered and up with both hands over his head,
// the body arched back in the air, then down with the whole weight, landing deep in a split stance with the blade
// driven through and low before him.
ATTACK_POSES.playerLeap = {
  ease: { windup: 'outCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' },
  hits: [{
    windup: { crouch: 0.05, lean: -0.25, legL: [-0.9, 0, 0], kneeL: [1.5, 0, 0], legR: [0.25, 0, 0], kneeR: [1.4, 0, 0],
              spin: [0, -0.2, 0], chest: [-0.45, -0.1, 0], neck: [-0.2, 0, 0], head: [-0.15, 0.05, 0],
              armR: [-3.0, 0, -0.25], elbowR: [-0.75, 0, 0], weapon: [-0.6, 0, 0], armL: [-2.7, 0, 0.35], elbowL: [-0.8, 0, 0] },
    strike: { crouch: 0.2, lean: 0.16, legL: [-1.0, 0, 0], kneeL: [0.75, 0, 0], legR: [0.75, 0, 0], kneeR: [0.15, 0, 0],
              spin: [0, 0.1, 0], chest: [0.15, 0.05, 0], neck: [0.15, 0, 0], head: [0.1, 0, 0],
              armR: [-0.55, 0, 0.1], elbowR: [0.05, 0, 0], weapon: [1.0, 0, 0], armL: [-0.5, 0, -0.2], elbowL: [-0.1, 0, 0] },
    follow: { crouch: 0.22, lean: 0.18, legL: [-1.02, 0, 0], kneeL: [0.78, 0, 0], legR: [0.77, 0, 0], kneeR: [0.15, 0, 0],
              spin: [0, 0.12, 0], chest: [0.17, 0.05, 0], neck: [0.18, 0, 0], head: [0.12, 0, 0],
              armR: [-0.4, 0, 0.1], elbowR: [0.1, 0, 0], weapon: [1.15, 0, 0], armL: [-0.35, 0, -0.2], elbowL: [-0.05, 0, 0] },
  }],
};
// Slide cut (a far move): down onto his back hip as the zip carries him, the lead leg out straight along the deck and the
// free hand trailing on it, the blade swept flat across the foe's legs from his left to out past his right.
ATTACK_POSES.playerSlide = {
  ease: { windup: 'outCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' },
  lag: { weapon: 0.08, armR: 0.04, elbowR: 0.06 },
  hits: [{
    windup: { crouch: 0.5, lean: -0.3, legL: [-1.35, 0, 0], kneeL: [0.15, 0, 0], legR: [0.2, 0, 0.1], kneeR: [1.9, 0, 0],
              spin: [0, 0.7, 0], chest: [0.05, 0.4, 0.15], neck: [0, -0.35, 0], head: [0.15, -0.35, 0],
              armR: [-0.85, 0, 1.0], elbowR: [-1.0, 0, 0], weapon: [0.9, 0, 0.6], armL: [0.35, 0, 0.55], elbowL: [-0.2, 0, 0] },
    strike: { crouch: 0.52, lean: -0.28, legL: [-1.4, 0, 0], kneeL: [0.1, 0, 0], legR: [0.2, 0, 0.1], kneeR: [1.95, 0, 0],
              spin: [0, -0.6, 0], chest: [0.12, -0.45, 0.2], neck: [0, 0.35, 0], head: [0.15, 0.4, 0],
              armR: [-1.15, 0, -1.4], elbowR: [0.05, 0, 0], weapon: [1.25, 0, -0.4], armL: [0.45, 0, 0.6], elbowL: [-0.15, 0, 0] },
    follow: { crouch: 0.5, lean: -0.24, legL: [-1.35, 0, 0], kneeL: [0.15, 0, 0], legR: [0.2, 0, 0.1], kneeR: [1.9, 0, 0],
              spin: [0, -0.75, 0], chest: [0.12, -0.55, 0.22], neck: [0, 0.4, 0], head: [0.15, 0.45, 0],
              armR: [-1.0, 0, -1.55], elbowR: [0.08, 0, 0], weapon: [1.3, 0, -0.45], armL: [0.45, 0, 0.6], elbowL: [-0.15, 0, 0] },
  }],
};
// Leaping spin (the combo's top finisher, `hop`): crouched and wound to his left, up into the air turning a whole time
// round (the body's turn at the feet, `tip`), the blade out flat at arm's length through everyone close, down into a deep
// low stance, the blade swept out behind him.
ATTACK_POSES.playerLeapSpin = {
  ease: { windup: 'outCubic', active: 'linear', follow: 'outCubic', recovery: 'inOutCubic' },
  lag: { weapon: 0.04, armR: 0.03, elbowR: 0.04, chest: 0.02, neck: 0.03, head: 0.03 },
  hits: [{
    windup: { tip: [0, 0.8, 0], crouch: 0.32, lean: 0.1, legL: [-0.45, 0, 0], kneeL: [0.7, 0, 0], legR: [0.35, 0, 0], kneeR: [0.8, 0, 0],
              spin: [0, 0.4, 0], chest: [0.05, 0.35, 0.05], neck: [0, -0.3, 0], head: [0, -0.35, 0],
              armR: [-0.6, 0, 1.2], elbowR: [-0.9, 0, 0], weapon: [0.9, 0, 0.5], armL: [-0.4, 0, -0.5], elbowL: [-0.9, 0, 0] },
    strike: { tip: [0, -2 * Math.PI + 0.2, 0], crouch: 0.05, lean: 0.05, legL: [-0.6, 0, 0], kneeL: [1.3, 0, 0], legR: [0.2, 0, 0], kneeR: [1.4, 0, 0],
              spin: [0, -0.3, 0], chest: [0.05, -0.3, 0], neck: [0, 0.2, 0], head: [0, 0.2, 0],
              armR: [-1.45, 0, -1.4], elbowR: [0.05, 0, 0], weapon: [0.4, 0, -0.4], armL: [-0.3, 0, 1.1], elbowL: [-0.2, 0, 0] },
    follow: { tip: [0, -2 * Math.PI + 0.05, 0], crouch: 0.2, lean: 0.1, legL: [-1.1, 0, 0], kneeL: [0.6, 0, 0], legR: [0.9, 0, 0], kneeR: [0.3, 0, 0],
              spin: [0, -0.5, 0], chest: [0.15, -0.45, 0.1], neck: [0, 0.4, 0], head: [0.05, 0.45, 0],
              armR: [-1.0, 0, -1.6], elbowR: [0.08, 0, 0], weapon: [1.2, 0, -0.4], armL: [0.55, 0, 0.7], elbowL: [-0.3, 0, 0] },
  }],
};
// The stun (E): a shoulder barge (pass 438; BACKLOG "Cut (pass 428)": from the camera behind him the pommel punch read as a
// raised hand). He drops his weight and turns his left shoulder to the foe, the free forearm braced across his chest and
// the blade swung back out to his right, then drives the whole body in at the ankles, shoulder first: from behind, a
// body tipped hard forward into the foe with the blade flung out behind it, a shape no cut makes.
ATTACK_POSES.playerStun = {
  ease: { windup: 'outCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  lag: { armR: 0.04, elbowR: 0.06, weapon: 0.08 },
  hits: [{
    // the gather (an in-between key), then the wind-up ends already driving in: a big body meets the shoulder the moment
    // the strike starts, and the hit-pause holds that frame, so it must already read as the barge
    windup: { crouch: 0.08, lean: 0.12, tip: [0.2, 0, 0], legL: [-0.55, 0, 0.04], kneeL: [0.45, 0, 0], legR: [0.45, 0, -0.06], kneeR: [0.15, 0, 0],
              spin: [0, -1.0, 0], chest: [0.1, -0.3, 0], neck: [0, 0.58, 0], head: [0.08, 0.62, 0],
              armL: [-0.85, 0, -0.05], elbowL: [-1.85, 0, 0], armR: [0.9, 0, -1.1], elbowR: [-0.15, 0, 0], weapon: [0.35, 0, 0] },
    via: { windup: [{ t: 0.45, crouch: 0.12, lean: 0.02, tip: [0.02, 0, 0], legL: [-0.2, 0, 0.04], kneeL: [0.4, 0, 0], legR: [0.25, 0, -0.06], kneeR: [0.35, 0, 0],
                      spin: [0, -0.85, 0], chest: [0.06, -0.25, 0], neck: [0, 0.5, 0], head: [0, 0.55, 0],
                      armL: [-0.5, 0, 0.15], elbowL: [-1.95, 0, 0], armR: [0.5, 0, -0.6], elbowR: [-0.4, 0, 0], weapon: [0.6, 0, 0] }] },
    strike: { crouch: 0.06, lean: 0.18, tip: [0.32, 0, 0], legL: [-0.7, 0, 0.04], kneeL: [0.45, 0, 0], legR: [0.55, 0, -0.06], kneeR: [0.05, 0, 0],
              spin: [0, -1.05, 0], chest: [0.12, -0.3, 0], neck: [0, 0.6, 0], head: [0.1, 0.65, 0],
              armL: [-0.95, 0, -0.1], elbowL: [-1.8, 0, 0], armR: [1.0, 0, -1.15], elbowR: [-0.1, 0, 0], weapon: [0.3, 0, 0] },
    follow: { crouch: 0.06, lean: 0.2, tip: [0.34, 0, 0], legL: [-0.72, 0, 0.04], kneeL: [0.46, 0, 0], legR: [0.57, 0, -0.06], kneeR: [0.05, 0, 0],
              spin: [0, -1.1, 0], chest: [0.13, -0.32, 0], neck: [0, 0.62, 0], head: [0.1, 0.67, 0],
              armL: [-0.97, 0, -0.1], elbowL: [-1.78, 0, 0], armR: [1.05, 0, -1.2], elbowR: [-0.1, 0, 0], weapon: [0.3, 0, 0] },
  }],
};
// Endings that read (pass 438; the combo's judges, pass 428: "the kick, leap, slide and leaping spin still end low"). Any
// crouch bends the knees hard (a small drop of the hips is a deep bend, Rig.crouch) and the fighting stance the recovery
// eases into is crouched itself, so a move that lands low reads as a kneel to its end. Each now finishes on a tall shape
// of its own, legs straight under him, held into the recovery (an in-between key, `via`) before the guard takes him: the
// leaping cut and the leaping spin rise out of the landing with the blade raised high, the slide springs up with the
// blade flung out flat to his right; the kick keeps its leg out through the follow-through (pass 425), then plants and
// stands with the blade out low at his right.
{
  const end = (pose, E, hold) => { const h = ATTACK_POSES[pose].hits[0]; if (!hold) h.follow = { ...E }; const { tip, ...held } = E; h.via = { recovery: [{ t: hold || 0.3, ...held }] }; };
  // (pass 529, the judges: "the kick's ending still sits a little low") the planted leg is lifted out to the side so the foot
  // ends at mid-shin rather than the floor, a crisp high-mid strike held into the recovery
  end('playerKick', { crouch: 0, lean: -0.04, legL: [-0.15, 0, 0.06], kneeL: [0.05, 0, 0], legR: [-0.2, 0, -0.5], kneeR: [0.05, 0, 0],
    spin: [0, -0.35, 0], chest: [-0.04, -0.2, 0], neck: [0, 0.2, 0], head: [0, 0.22, 0],
    armR: [-0.95, 0, -1.15], elbowR: [0, 0, 0], weapon: [0.95, 0, 0], armL: [-1.2, 0, 0.45], elbowL: [-0.3, 0, 0] }, 0.3);
  end('playerLeap', { crouch: 0, lean: -0.06, legL: [-0.3, 0, 0.12], kneeL: [0.05, 0, 0], legR: [0.3, 0, -0.12], kneeR: [0.05, 0, 0],
    spin: [0, -0.25, 0], chest: [-0.1, -0.1, 0], neck: [-0.05, 0.1, 0], head: [-0.08, 0.1, 0],
    armR: [-2.5, 0, -0.65], elbowR: [-0.1, 0, 0], weapon: [-0.3, 0, 0], armL: [-0.3, 0, 1.1], elbowL: [-0.15, 0, 0] });
  end('playerSlide', { crouch: 0, lean: -0.02, legL: [-0.25, 0, 0.1], kneeL: [0.05, 0, 0], legR: [0.25, 0, -0.1], kneeR: [0.05, 0, 0],
    spin: [0, -0.55, 0], chest: [0, -0.35, 0], neck: [0, 0.35, 0], head: [0, 0.4, 0],
    armR: [-1.5, 0, -1.2], elbowR: [0, 0, 0], weapon: [1.4, 0, 0], armL: [0.25, 0, 1.05], elbowL: [-0.1, 0, 0] });
  end('playerLeapSpin', { tip: [0, -2 * Math.PI + 0.05, 0], crouch: 0, lean: -0.08, legL: [-0.38, 0, 0.2], kneeL: [0.05, 0, 0], legR: [0.32, 0, -0.2], kneeR: [0.05, 0, 0],
    spin: [0, -0.3, 0], chest: [-0.12, -0.15, 0], neck: [-0.05, 0.15, 0], head: [-0.1, 0.15, 0],
    armR: [-2.65, 0, -0.9], elbowR: [-0.15, 0, 0], weapon: [0, 0, 0], armL: [-0.4, 0, 1.2], elbowL: [-0.2, 0, 0] });
}
// The takedown (pass 438, the combo's judges: "the takedown reads as a dark crouched hunch"): the Finishing Blow's timing
// with a figure of its own for the combo's payoff, tall where the counter's draw cut crouches (js/finisher.js
// executePose). Up on his toes with the blade raised high over his hat in both hands, then driven down through the foe
// in a long stride, rising out of it with the blade flung out to his right: a tall line, then a T, from behind.
ATTACK_POSES.takedownStrike = {
  ease: { windup: 'outCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  lag: { weapon: 0.08, armR: 0.04, elbowR: 0.06 },
  hits: [{
    windup: { crouch: 0, lean: -0.15, tip: [-0.05, 0, 0], legL: [-0.15, 0, 0.05], legR: [0.12, 0, -0.05], kneeR: [0.05, 0, 0],
              spin: [0, -0.2, 0], chest: [-0.25, -0.1, 0], neck: [-0.1, 0.1, 0], head: [-0.15, 0.1, 0],
              armR: [-3.0, 0, -0.35], elbowR: [-0.3, 0, 0], weapon: [-0.15, 0, 0], armL: [-2.6, 0, 0.45], elbowL: [-0.5, 0, 0] },
    strike: { crouch: 0.1, lean: 0.22, tip: [0.12, 0, 0], legL: [-0.55, 0, 0.05], kneeL: [0.35, 0, 0], legR: [0.4, 0, -0.05], kneeR: [0.05, 0, 0],
              spin: [0, 0.1, 0], chest: [0.15, 0.05, 0], neck: [0.1, 0, 0], head: [0.05, 0, 0],
              armR: [-1.05, 0, -0.2], elbowR: [0, 0, 0], weapon: [1.1, 0, 0], armL: [-0.9, 0, 0.3], elbowL: [-0.4, 0, 0] },
    follow: { crouch: 0.02, lean: 0, legL: [-0.4, 0, 0.08], kneeL: [0.1, 0, 0], legR: [0.35, 0, -0.08], kneeR: [0.05, 0, 0],
              spin: [0, -0.4, 0], chest: [-0.05, -0.3, 0], neck: [0, 0.3, 0], head: [0, 0.35, 0],
              armR: [-1.45, 0, -1.2], elbowR: [0, 0, 0], weapon: [1.4, 0, 0], armL: [0.3, 0, 1.0], elbowL: [-0.1, 0, 0] },
  }],
};

// ---- The combo's figure (pass 428; BACKLOG "Cut (pass 425)": at the game camera "the plain cuts all read as one hunched
// crouch", "the cutlass a short streak, or hidden"). Every combo move rebuilt on one rule: the body stays tall (little
// crouch or lean; height comes from the stride, not bent knees) and each key throws the sword arm straight out, the blade
// in line with it, away from the outline, with the free arm opposite it, so from the camera behind and above each cut is
// a shape of its own: the diagonal an X, the backhand a T flung to his right, the overhead a tall line, the thrust one
// long line from back heel to point. These poses are full size; the combo's count draws them smaller or bigger
// (ANIM_SETTINGS.comboGrowth): a fresh combo is clean and compact, a long one throws them wide.
// Forehand diagonal: the blade cocked high over his right shoulder, the free hand aimed at the foe; then down through
// him to out past his left hip, the free arm flung back and out, the left foot planted ahead.
ATTACK_POSES.comboDiagonal = {
  ease: { windup: 'outCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  hits: [{
    windup: { crouch: 0.04, lean: -0.06, legL: [-0.13, 0, 0.04], kneeL: [0.08, 0, 0], legR: [0.13, 0, -0.06], kneeR: [0.1, 0, 0],
              spin: [0, -0.6, 0], chest: [-0.12, -0.35, 0.06], neck: [0, 0.3, 0], head: [0, 0.35, 0],
              armR: [-2.6, 0, -0.75], elbowR: [-0.55, 0, 0], weapon: [-0.2, 0, 0],
              armL: [-1.35, 0, 0.35], elbowL: [-0.15, 0, 0] },
    strike: { crouch: 0.1, lean: 0.04, legL: [-0.27, 0, 0.08], kneeL: [0.19, 0, 0], legR: [0.21, 0, -0.1], kneeR: [0.04, 0, 0],
              spin: [0, 0.5, 0], chest: [0.03, 0.4, -0.06], neck: [0, -0.3, 0], head: [0, -0.35, 0],
              armR: [-1.05, 0, 0.85], elbowR: [0, 0, 0], weapon: [0.6, 0, 0],
              armL: [0.55, 0, 1.0], elbowL: [-0.15, 0, 0] },
    follow: { crouch: 0.1, lean: 0.05, legL: [-0.29, 0, 0.08], kneeL: [0.2, 0, 0], legR: [0.22, 0, -0.1], kneeR: [0.04, 0, 0],
              spin: [0, 0.65, 0], chest: [0.04, 0.5, -0.08], neck: [0, -0.38, 0], head: [0, -0.42, 0],
              armR: [-0.75, 0, 1.05], elbowR: [0, 0, 0], weapon: [0.75, 0, 0],
              armL: [0.65, 0, 1.1], elbowL: [-0.1, 0, 0] },
  }],
};
// Flat backhand: coiled to his left with the blade laid back past his left shoulder, then the arm unrolls and the blade
// goes out flat to his right at shoulder height, arm and blade one line, the free arm thrown out the other way: a T.
ATTACK_POSES.comboBackhand = {
  ease: { windup: 'outCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  hits: [{
    windup: { crouch: 0.05, lean: 0.0, legL: [0.1, 0, 0.05], kneeL: [0.1, 0, 0], legR: [-0.1, 0, -0.06], kneeR: [0.06, 0, 0],
              spin: [0, 0.75, 0], chest: [-0.04, 0.45, 0], neck: [0, -0.4, 0], head: [0, -0.45, 0],
              armR: [-1.45, 0, 1.25], elbowR: [-1.1, 0, 0], weapon: [0.4, 0, 0.6],
              armL: [-0.5, 0, 0.35], elbowL: [-1.1, 0, 0] },
    strike: { crouch: 0.1, lean: 0.02, legL: [0.17, 0, 0.12], kneeL: [0.04, 0, 0], legR: [-0.23, 0, -0.14], kneeR: [0.17, 0, 0],
              spin: [0, -0.55, 0], chest: [0.01, -0.4, 0], neck: [0, 0.35, 0], head: [0, 0.4, 0],
              armR: [-1.5, 0, -0.95], elbowR: [0, 0, 0], weapon: [1.45, 0, 0],
              armL: [0.3, 0, 1.15], elbowL: [-0.1, 0, 0] },
    follow: { crouch: 0.1, lean: 0.02, legL: [0.17, 0, 0.12], kneeL: [0.04, 0, 0], legR: [-0.24, 0, -0.14], kneeR: [0.17, 0, 0],
              spin: [0, -0.7, 0], chest: [0.01, -0.5, 0], neck: [0, 0.42, 0], head: [0, 0.48, 0],
              armR: [-1.45, 0, -1.25], elbowR: [0, 0, 0], weapon: [1.45, 0, 0],
              armL: [0.35, 0, 1.25], elbowL: [-0.05, 0, 0] },
  }],
};
// Overhead: drawn up tall, the blade straight up over his hat, the free hand out before him; then down the middle of the
// foe in a long stride, arm and blade one line pointing down at the deck before him, the free arm swept back.
ATTACK_POSES.comboOverhead = {
  ease: { windup: 'outCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  hits: [{
    windup: { crouch: 0.0, lean: -0.12, legL: [-0.08, 0, 0], legR: [0.08, 0, 0], kneeR: [0.08, 0, 0], spin: [0, -0.2, 0], chest: [-0.2, -0.1, 0],
              neck: [-0.1, 0.1, 0], head: [-0.12, 0.1, 0], armR: [-3.0, 0, -0.25], elbowR: [-0.35, 0, 0], weapon: [-0.1, 0, 0],
              armL: [-1.4, 0, 0.5], elbowL: [-0.1, 0, 0] },
    strike: { crouch: 0.12, lean: 0.06, legL: [-0.34, 0, 0], kneeL: [0.25, 0, 0], legR: [0.23, 0, 0], kneeR: [0.02, 0, 0],
              spin: [0, 0.15, 0], chest: [0.04, 0.1, 0], neck: [0.05, 0, 0], head: [0, 0, 0],
              armR: [-1.15, 0, -0.15], elbowR: [0, 0, 0], weapon: [0.9, 0, 0],
              armL: [0.7, 0, 0.75], elbowL: [-0.1, 0, 0] },
    follow: { crouch: 0.12, lean: 0.07, legL: [-0.34, 0, 0], kneeL: [0.26, 0, 0], legR: [0.24, 0, 0], kneeR: [0.02, 0, 0],
              spin: [0, 0.18, 0], chest: [0.04, 0.12, 0], neck: [0.06, 0, 0], head: [0, 0, 0],
              armR: [-0.95, 0, -0.15], elbowR: [0, 0, 0], weapon: [1.05, 0, 0],
              armL: [0.8, 0, 0.8], elbowL: [-0.05, 0, 0] },
  }],
};
// Thrust: the sword drawn back at his right hip, point forward, the free hand aimed at the foe; then one long lunge, the
// back leg straight, arm and blade one line driven through him, the free arm flung out behind.
ATTACK_POSES.comboThrust = {
  ease: { windup: 'outCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
  lag: { weapon: 0.12, armR: 0.08, elbowR: 0.1 },
  hits: [{
    windup: { crouch: 0.08, lean: -0.04, legL: [-0.04, 0, 0], kneeL: [0.15, 0, 0], legR: [0.13, 0, 0], kneeR: [0.17, 0, 0],
              spin: [0, -0.85, 0], chest: [-0.06, -0.45, 0], neck: [0, 0.45, 0], head: [0, 0.5, 0],
              armR: [0.45, 0, -0.5], elbowR: [-1.5, 0, 0], weapon: [1.4, 0, 0],
              armL: [-1.4, 0, 0.3], elbowL: [-0.1, 0, 0] },
    strike: { crouch: 0.08, lean: 0.05, legL: [-0.42, 0, 0], kneeL: [0.34, 0, 0], legR: [0.32, 0, 0], kneeR: [0.0, 0, 0],
              spin: [0, 0.85, 0], chest: [0.02, 0.3, 0], neck: [0, -0.3, 0], head: [0, -0.38, 0],
              armR: [-1.55, 0, -0.25], elbowR: [0, 0, 0], weapon: [1.55, 0, 0],
              armL: [0.75, 0, 0.85], elbowL: [-0.1, 0, 0] },
    follow: { crouch: 0.09, lean: 0.05, legL: [-0.43, 0, 0], kneeL: [0.34, 0, 0], legR: [0.32, 0, 0], kneeR: [0.0, 0, 0],
              spin: [0, 0.9, 0], chest: [0.02, 0.35, 0], neck: [0, -0.32, 0], head: [0, -0.4, 0],
              armR: [-1.58, 0, -0.22], elbowR: [0, 0, 0], weapon: [1.55, 0, 0],
              armL: [0.8, 0, 0.9], elbowL: [-0.05, 0, 0] },
  }],
};
// Spinning cut (a finisher): wound right round to his right, the blade low behind him, then a whole turn on the spot
// (the body's turn at the feet, `tip`), arm and blade out flat at full length through everyone close, the free arm out
// the other way, ending wide and low with the blade swept out past his left.
ATTACK_POSES.comboSpin = {
  ease: { windup: 'outCubic', active: 'linear', follow: 'outCubic', recovery: 'inOutCubic' },
  lag: { weapon: 0.04, armR: 0.03, elbowR: 0.04, chest: 0.02, neck: 0.03, head: 0.03 },
  hits: [{
    windup: { tip: [0, -0.5, 0], crouch: 0.11, lean: 0.02, legL: [-0.19, 0, 0.12], kneeL: [0.21, 0, 0], legR: [0.17, 0, -0.12], kneeR: [0.17, 0, 0],
              spin: [0, -0.6, 0], chest: [0.0, -0.45, 0], neck: [0, 0.4, 0], head: [0, 0.45, 0],
              armR: [-0.9, 0, -1.25], elbowR: [-0.2, 0, 0], weapon: [1.2, 0, 0],
              armL: [-1.2, 0, 0.6], elbowL: [-0.4, 0, 0] },
    strike: { tip: [0, 2 * Math.PI - 0.2, 0], crouch: 0.1, lean: 0.02, legL: [-0.21, 0, 0.15], kneeL: [0.15, 0, 0], legR: [0.19, 0, -0.15], kneeR: [0.13, 0, 0],
              spin: [0, 0.3, 0], chest: [0.0, 0.3, 0], neck: [0, -0.2, 0], head: [0, -0.25, 0],
              armR: [-1.5, 0, 0.9], elbowR: [0, 0, 0], weapon: [1.5, 0, 0],
              armL: [0.2, 0, 1.25], elbowL: [-0.05, 0, 0] },
    follow: { tip: [0, 2 * Math.PI, 0], crouch: 0.12, lean: 0.04, legL: [-0.25, 0, 0.18], kneeL: [0.21, 0, 0], legR: [0.23, 0, -0.18], kneeR: [0.13, 0, 0],
              spin: [0, 0.45, 0], chest: [0.01, 0.45, 0], neck: [0, -0.3, 0], head: [0, -0.35, 0],
              armR: [-1.3, 0, 1.15], elbowR: [0, 0, 0], weapon: [1.5, 0, 0],
              armL: [0.25, 0, 1.3], elbowL: [-0.05, 0, 0] },
  }],
};
// Leaping overhead (a finisher, `hop`): up into the air drawn tall, both arms over his hat, then down with all his weight,
// landing in a long split with arm and blade one line driven into the deck before the foe, the free arm out behind.
ATTACK_POSES.comboLeapSmash = {
  ease: { windup: 'outCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' },
  hits: [{
    windup: { crouch: 0.0, lean: -0.22, legL: [-0.48, 0, 0], kneeL: [0.78, 0, 0], legR: [0.15, 0, 0], kneeR: [0.66, 0, 0],
              spin: [0, -0.15, 0], chest: [-0.3, -0.1, 0], neck: [-0.15, 0, 0], head: [-0.15, 0, 0],
              armR: [-3.05, 0, -0.2], elbowR: [-0.4, 0, 0], weapon: [-0.15, 0, 0], armL: [-2.8, 0, 0.35], elbowL: [-0.4, 0, 0] },
    strike: { crouch: 0.14, lean: 0.07, legL: [-0.63, 0, 0], kneeL: [0.48, 0, 0], legR: [0.48, 0, 0], kneeR: [0.06, 0, 0],
              spin: [0, 0.1, 0], chest: [0.04, 0.05, 0], neck: [0.05, 0, 0], head: [0, 0, 0],
              armR: [-1.0, 0, -0.1], elbowR: [0, 0, 0], weapon: [1.0, 0, 0], armL: [0.8, 0, 0.8], elbowL: [-0.05, 0, 0] },
    follow: { crouch: 0.15, lean: 0.08, legL: [-0.65, 0, 0], kneeL: [0.49, 0, 0], legR: [0.49, 0, 0], kneeR: [0.06, 0, 0],
              spin: [0, 0.12, 0], chest: [0.05, 0.06, 0], neck: [0.06, 0, 0], head: [0, 0, 0],
              armR: [-0.85, 0, -0.1], elbowR: [0, 0, 0], weapon: [1.1, 0, 0], armL: [0.85, 0, 0.85], elbowL: [-0.05, 0, 0] },
  }],
};
// Double spin (finisher 4, deep in a combo): the spinning cut turned twice round, the blade hauled up over his head as it
// comes round (pass 529: finisher 1's flat sweep and this one looked alike at the game camera) and chopped down at the end.
ATTACK_POSES.comboSpin2 = { ...ATTACK_POSES.comboSpin, hits: ATTACK_POSES.comboSpin.hits.map(h => ({ ...h,
  strike: { ...h.strike, tip: [0, 4 * Math.PI - 0.2, 0], armR: [-2.6, 0, 0.2], elbowR: [-0.3, 0, 0], weapon: [-0.2, 0, 0] },
  follow: { ...h.follow, tip: [0, 4 * Math.PI, 0], armR: [-1.9, 0, 0.5], elbowR: [-0.1, 0, 0], weapon: [0.9, 0, 0] } })) };

late.register({ get POSE_SETTINGS() { return POSE_SETTINGS; }, get ATTACK_POSES() { return ATTACK_POSES; } });
export { POSE_SETTINGS, ATTACK_POSES };
