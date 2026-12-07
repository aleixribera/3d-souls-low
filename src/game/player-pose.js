// Moved from js/player-pose.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { angDiff, clamp, ease, lerp } from './helpers.js';
import { CONFIG } from './config.js';
import { ANIM_SETTINGS } from './data/animations.js';
import { ATTACK_POSES } from './data/attack-poses.js';
import { PHASE, PS } from './states.js';
import { HURT_COLOR, IRON_SKIN, LEG_SEG } from './rig.js';
import { EASE, poseAttackKeys } from './attack-anim.js';
import { attackTimeline, deathPose, downPose, flinchPose, poseAttack } from './character.js';
import { Player, comboFlow } from './player.ts';
import { late } from './late.js';
// ============================================================================
// How the player looks moving (drawing only; PLAN.md item 3c, track A)
// ============================================================================
// Player.pose: each frame, the body's pose for its state (the key poses of attacks are js/attack-anim.js's), then the
// animator's secondary motion, the weapon's lag, the deflect's own pose, and Rig.settle, which blends one move into the
// next so nothing snaps. What each move does and when is js/player.js's; nothing here changes game state.

// The deflect's own pose (pass 91; the whole body since pass 92): a press snaps the blade across the body, the hips
// drop into a braced stance and hold it a beat; a blow turned aside rocks the body back, a foot steps out and the free
// arm flares. Visual clocks live on the rig: `dfAge` since the last press, `clAge` since the last deflected blow.
// A key pose's weight at `age` s: snapped in over `rise`, held `hold`, let go over `fall` (s).
function deflectEnvelope(age, D) {
  if (!(age >= 0)) return 0;
  if (age < D.rise) return EASE.outCubic(age / D.rise);
  if (age < D.rise + D.hold) return 1;
  return 1 - EASE.inOutSine(clamp((age - D.rise - D.hold) / D.fall, 0, 1));
}
// The dash (pass 94; a held lunge in pass 92): it steps through its key poses (ANIM_SETTINGS.dash.keys) on a smooth
// curve through each, so the body never freezes in one pose: a loaded push-off, the back leg driving, a long low
// stride with the trailing heel kicked up and the free arm swinging through, a skid on the front heel as the dash
// slows, and up toward stance (Rig.settle carries it into the run). `u` is the share of the dash gone.
// One channel of the keys at segment `i`, `s` of the way to the next: a Catmull-Rom curve (no allocation).
function keyCurve(K, i, s, name, j) {
  const n = K.length, a = K[Math.max(i - 1, 0)][name], b = K[i][name], c = K[Math.min(i + 1, n - 1)][name], d = K[Math.min(i + 2, n - 1)][name];
  const p0 = j < 0 ? a : a[j], p1 = j < 0 ? b : b[j], p2 = j < 0 ? c : c[j], p3 = j < 0 ? d : d[j], s2 = s * s, s3 = s2 * s;
  return 0.5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s2 + (3 * p1 - p0 - 3 * p2 + p3) * s3);
}
function dashPose(r, tt, rollTime) {
  const K = ANIM_SETTINGS.dash.keys, u = clamp(tt / rollTime, 0, 1);
  let i = 0; while (i < K.length - 2 && u > K[i + 1].at) i++;
  const s = clamp((u - K[i].at) / (K[i + 1].at - K[i].at), 0, 1);
  const legLx = keyCurve(K, i, s, 'legL', 0), kneeL = keyCurve(K, i, s, 'kneeL', -1), legRx = keyCurve(K, i, s, 'legR', 0), kneeR = keyCurve(K, i, s, 'kneeR', -1);
  r.legL.rotation.set(legLx, keyCurve(K, i, s, 'legL', 1), keyCurve(K, i, s, 'legL', 2)); r.kneeL.rotation.x = kneeL;
  r.legR.rotation.set(legRx, keyCurve(K, i, s, 'legR', 1), keyCurve(K, i, s, 'legR', 2)); r.kneeR.rotation.x = kneeR;
  for (const b of DASH_LIMBS) r[b].rotation.set(keyCurve(K, i, s, b, 0), keyCurve(K, i, s, b, 1), keyCurve(K, i, s, b, 2));
  if (r.elbowL) { r.elbowL.rotation.x += keyCurve(K, i, s, 'elbowL', -1); r.elbowR.rotation.x += keyCurve(K, i, s, 'elbowR', -1); }
  // The hips sit where the lower foot meets the floor once the whole body is tipped at the feet: a split stance, not a
  // squat (Rig.crouch bends both knees alike). Pass 99: the tip counts, so the body can lean from the ankles in one
  // line from the driving foot to the head (a forward tip lifts the back foot and sinks the front one, so the hips
  // rise or drop to keep the lower foot planted) instead of folding at the waist.
  const tip = keyCurve(K, i, s, 'tip', -1), tn = Math.tan(tip);
  const drop = Math.max(-ANIM_SETTINGS.dash.lift, 2 * LEG_SEG - LEG_SEG * Math.max(footReach(legLx, kneeL, tn), footReach(legRx, kneeR, tn)));
  r.spin.position.y -= drop; r.crouchDrop += Math.max(0, drop);   // so a later crouch() this frame bends from here
  r.lean(keyCurve(K, i, s, 'lean', -1)); r.tip.rotation.x += tip; r.head.rotation.x += keyCurve(K, i, s, 'head', -1);
}
const DASH_LIMBS = ['armR', 'armL', 'weapon'];
// (pass 454) A context move's hand keys (ANIM_SETTINGS.climb), `u` of the way through: set outright, as the dash is.
const CLIMB_LIMBS = ['legL', 'legR', 'armR', 'armL', 'weapon'];
function climbPose(r, kind, u) {
  const K = ANIM_SETTINGS.climb[kind] || ANIM_SETTINGS.climb.vault;
  let i = 0; while (i < K.length - 2 && u > K[i + 1].at) i++;
  const s = clamp((u - K[i].at) / (K[i + 1].at - K[i].at), 0, 1);
  for (const b of CLIMB_LIMBS) r[b].rotation.set(keyCurve(K, i, s, b, 0), keyCurve(K, i, s, b, 1), keyCurve(K, i, s, b, 2));
  r.kneeL.rotation.x = keyCurve(K, i, s, 'kneeL', -1); r.kneeR.rotation.x = keyCurve(K, i, s, 'kneeR', -1);
  if (r.elbowL) { r.elbowL.rotation.x += keyCurve(K, i, s, 'elbowL', -1); r.elbowR.rotation.x += keyCurve(K, i, s, 'elbowR', -1); }
  r.spin.position.y -= Math.max(0, keyCurve(K, i, s, 'crouch', -1));
  r.lean(keyCurve(K, i, s, 'lean', -1)); r.tip.rotation.x += keyCurve(K, i, s, 'tip', -1); r.tip.rotation.z += keyCurve(K, i, s, 'roll', -1);
  r.head.rotation.x += keyCurve(K, i, s, 'head', -1);
}
// The swing's weight (pass 218, PLAN R1; ANIM_SETTINGS.swing): on top of an attack's key poses, the body leans into the
// blow as it lands and the hips and chest carry on turning the way the cut went for a beat after it, then settle
// through the recovery, so a swing reads as thrown by the whole body rather than stopped at the arm. The turn's way is
// the hit's own keys (its strike's hip turn against its wind-up's); a thrust with no turn only leans. A small
// counter-lean through the wind-up loads it. Allocates nothing (the phase is found inline, as above).
function swingCarry(r, a, tt) {
  const S = ANIM_SETTINGS.swing, H = ATTACK_POSES[a.pose].hits;
  let t = tt, lean = 0, carry = 0, i = 0;
  for (; i < a.hits.length; i++) {
    const h = a.hits[i], f = h.follow || 0;
    if (t < h.startup) {   // a later hit's wind-up starts where the last one left the body
      const e = EASE.inOutSine(t / h.startup), was = i ? 1 : 0; lean = was + (-S.load - was) * e; carry = was * (1 - e); break;
    }
    t -= h.startup;
    if (t < h.active) { const u = EASE.outCubic(t / h.active); lean = -S.load + (1 + S.load) * u; carry = (f > 0 ? S.reach : 1) * u; break; }
    t -= h.active;
    if (t < f) { lean = 1; carry = S.reach + (1 - S.reach) * EASE.outCubic(t / f); break; }
    t -= f;
  }
  if (i === a.hits.length) { i--; const k = 1 - EASE.inOutSine(clamp(t / a.recovery, 0, 1)); lean = k; carry = k; }
  const P = H[Math.min(i, H.length - 1)], turn = ((P.strike.spin && P.strike.spin[1]) || 0) - ((P.windup.spin && P.windup.spin[1]) || 0);
  r.lean(S.lean * lean);
  if (Math.abs(turn) > 0.2) {
    const y = Math.sign(turn) * S.twist * carry; r.spin.rotation.y += y * 0.6; if (r.chest) r.chest.rotation.y += y * 0.4;
    // (pass 259) the weight goes with the cut: the whole body tips at the feet over onto the leg on the side it swung to
    r.tip.rotation.z -= Math.sign(turn) * S.sway * carry;
  }
}
// A leaping move's flight (pass 420, an attack's `hop`: { h m, land }): drawing only. The body leaves the deck through the
// back half of the wind-up, eased up to `h` m as the strike begins, and comes down by `land` of the strike, falling
// faster as it goes. The shadow stays on the deck (Rig.place), so the leap reads at the game camera.
function hopLift(r, a, tt) {
  const H = a.hop, h = a.hits[0], w = h.startup, act = h.active;
  let y = 0;
  if (tt < w) { const u = clamp((tt / w - 0.35) / 0.65, 0, 1); y = H.h * EASE.outCubic(u); }
  else if (tt < w + act) { const u = clamp((tt - w) / (act * H.land), 0, 1); y = H.h * (1 - u * u); }
  r.spin.position.y += y;
}
// The hip's height over one foot, in leg segments: thigh at `a`, knee bent `k`, the body tipped by atan(tn) at the feet.
// (pass 438) a move with a turn at the feet (`tip`: a spin) is not held at a clang: blending its turn back would unwind it the long way
const TURNS = new Map();
function turnsAtFeet(a) { let t = TURNS.get(a.pose); if (t === undefined) { t = ATTACK_POSES[a.pose].hits.some(h => ['windup', 'strike', 'follow'].some(k => h[k] && h[k].tip)); TURNS.set(a.pose, t); } return t; }
function footReach(a, k, tn) { return Math.cos(a) + Math.cos(a + k) - (Math.sin(a) + Math.sin(a + k)) * tn; }
// A landing with weight (pass 92): the knees give under the fall and come back up (visual clock `ldAge` on the rig).
function landPose(p, r, dt) {
  const L = ANIM_SETTINGS.land, air = p.state === PS.JUMP || p.state === PS.FALL || p.state === PS.JUMP_ATTACK;
  if (air) { r.ldVy = Math.min(r.ldVy ?? 0, p.vy); r.ldAge = undefined; return; }
  if (r.ldVy !== undefined && r.ldVy < 0) { r.ldK = p.state === PS.LAND ? 0 : clamp(-r.ldVy / L.ref, L.min, 1); r.ldAge = 0; }   // a jump attack's landing has its own pose
  else if (r.ldAge !== undefined) r.ldAge += dt;
  r.ldVy = undefined;
  if (p.state !== PS.IDLE && p.state !== PS.WALK && p.state !== PS.BLOCK) return;
  const k = deflectEnvelope(r.ldAge, L) * (r.ldK || 0);
  if (k > 0.001) { r.crouch(L.drop * k); r.lean(L.lean * k); r.head.rotation.x -= L.lean * 0.6 * k; }
}
function poseToward(r, pose, k) {
  if (!(k > 0.001)) return;
  for (const name in pose) {
    const bone = r[name] || (r.bones && r.bones[name]), v = pose[name];
    if (!bone) continue;
    bone.rotation.set(lerp(bone.rotation.x, v[0], k), lerp(bone.rotation.y, v[1], k), lerp(bone.rotation.z, v[2], k));
  }
}
function deflectPose(p, r, dt, yaw) {
  const D = ANIM_SETTINGS.deflect;
  if (r.dfLast === undefined) { r.dfLast = p.deflect; r.clBlow = p.deflectedBlow; }   // a new rig (a twin's) starts at rest
  if (p.deflect > (r.dfLast ?? 0) + 1e-6) r.dfAge = 0;                       // a fresh press arms the deflect
  else if (r.dfAge !== undefined) r.dfAge += dt;
  r.dfLast = p.deflect;
  const R = D.clang.rebound;
  if (p.deflectedBlow && p.deflectedBlow !== r.clBlow) {   // a blow turned aside; one still rebounding fades out under it
    r.rbFrom = r.clAge === undefined ? 0 : deflectEnvelope(r.clAge - R.delay, R); r.clBlow = p.deflectedBlow; r.clAge = 0;
  }
  else if (r.clAge !== undefined) r.clAge += dt;
  r.ohGuard = 0;
  if (p.state !== PS.IDLE && p.state !== PS.WALK && p.state !== PS.BLOCK) return;   // any other move takes the body (Rig.settle blends it)
  const c = deflectEnvelope(r.clAge, D.clang), k = Math.max(deflectEnvelope(r.dfAge, D), c);
  // Pass 99 (a fresh judge: "the body below the arms never reacts"): after the blow kicks blade and shoulders back, the
  // body rebounds into it, chest over the blade and the hips held in a braced crouch, then settles.
  const b = r.clAge === undefined ? 0 : Math.max(deflectEnvelope(r.clAge - R.delay, R), (r.rbFrom || 0) * clamp(1 - r.clAge / R.delay, 0, 1));
  poseToward(r, D.pose, k);
  poseToward(r, D.clang.pose, c);
  poseToward(r, R.pose, b);
  // (pass 363) the free hand on the blade's spine while the guard is up; a blow turned aside knocks it off
  r.ohGuard = (p.state === PS.BLOCK ? 1 : Math.max(deflectEnvelope(r.dfAge, D), b)) * (1 - c);
  if (k > 0.001 || b > 0.001) r.crouch(lerp(D.drop, D.clang.drop, c) * k + R.drop * b);   // the hips drop with it; the feet stay planted
  if (c > 0.001) {   // a blow turned aside: the whole body steps off its line (to its left and back), then back in
    const side = D.clang.step[0] * c, back = D.clang.step[1] * c, sy = Math.sin(yaw), cy = Math.cos(yaw);
    const dx = cy * side - sy * back, dz = -sy * side - cy * back;   // drawing only: Rig.place puts the root back next frame
    r.root.position.x += dx; r.root.position.z += dz;
    if (r.shadow) { r.shadow.position.x += dx; r.shadow.position.z += dz; }
  }
}

// The free hand's reach (pass 363, ANIM_SETTINGS.offHand): the left fist put on a point in the weapon's frame (the
// blade's spine in the guard, the grip in a two-handed blow) by a two-bone solve, `w` of the way from the pose already
// set. The elbow bends to the distance, the upper arm turns the fist onto the point, then twists about that line so
// the elbow points to `pole`. Drawing only; no allocation (rule 9).
let OH = null;   // made on first use: the server's simulation loads no THREE
const ohScratch = () => ({ s: new THREE.Vector3(), e: new THREE.Vector3(), f: new THREE.Vector3(), t: new THREE.Vector3(), a: new THREE.Vector3(),
  b: new THREE.Vector3(), pe: new THREE.Vector3(), pp: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(),
  wq: new THREE.Quaternion(), arm0: new THREE.Quaternion(), elb0: new THREE.Quaternion() });
function offHandReach(r, at, w) {
  if (!(w > 0.001) || !r.armL || !r.elbowL || !r.weapon || !r.armL.parent) return;
  const O = ANIM_SETTINGS.offHand, K = OH || (OH = ohScratch()); w = Math.min(1, w);
  K.arm0.copy(r.armL.quaternion); K.elb0.copy(r.elbowL.quaternion);
  r.root.updateMatrixWorld(true);
  r.armL.getWorldPosition(K.s); r.elbowL.getWorldPosition(K.e);
  r.elbowL.localToWorld(K.f.fromArray(O.fist)); r.weapon.localToWorld(K.t.fromArray(at));
  const a = K.s.distanceTo(K.e), b = K.e.distanceTo(K.f);
  if (!(a > 1e-4 && b > 1e-4)) return;
  const d = clamp(K.s.distanceTo(K.t), Math.abs(a - b) + 1e-3, a + b - 1e-3);
  r.elbowL.rotation.set(-Math.acos(clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1)), 0, 0);   // the bend: straight at a + b
  r.elbowL.updateMatrixWorld(true);
  r.elbowL.localToWorld(K.f.fromArray(O.fist));
  K.a.subVectors(K.f, K.s).normalize(); K.b.subVectors(K.t, K.s).normalize();
  K.q.setFromUnitVectors(K.a, K.b);
  K.pe.subVectors(K.e, K.s).applyQuaternion(K.q); K.pp.fromArray(O.pole).transformDirection(r.root.matrixWorld);
  K.pe.addScaledVector(K.b, -K.pe.dot(K.b)); K.pp.addScaledVector(K.b, -K.pp.dot(K.b));
  if (K.pe.lengthSq() > 1e-8 && K.pp.lengthSq() > 1e-8) {
    const ang = Math.atan2(K.b.dot(K.a.crossVectors(K.pe, K.pp)), K.pe.dot(K.pp));
    K.q.premultiply(K.q2.setFromAxisAngle(K.b, ang));
  }
  r.armL.getWorldQuaternion(K.wq).premultiply(K.q);
  r.armL.parent.getWorldQuaternion(K.q2).invert();
  K.q2.multiply(K.wq);
  r.armL.quaternion.copy(K.arm0).slerp(K.q2, w);
  K.q2.copy(r.elbowL.quaternion); r.elbowL.quaternion.copy(K.elb0).slerp(K.q2, w);
}

// At rest and walking (pass 253, the young pirate): the cutlass held low and out from his right hip, clear of the coat's
// outline so the game's camera behind him sees it (it hung against the coat, hidden: three judges); (pass 363) the free
// arm easy at his left. Added onto the pose already set (the walk's arm swing stays); the stance blends over it.
function addPose(r, pose, k) {
  for (const name in pose) { const b = r[name], v = pose[name]; if (b) { b.rotation.x += v[0] * k; b.rotation.y += v[1] * k; b.rotation.z += v[2] * k; } }
}
function restPose(r, k) { addPose(r, ANIM_SETTINGS.rest, k); }
// The fighting stance (pass 182, PLAN Now 5a; 5 of 5 judges: "the player stands upright and idle"): with a foe near or
// locked on, the body at rest or walking sinks into a low, leaning guard, the blade held out toward the foe and the
// free hand forward; away from fights it eases back upright. `stW` (visual, on the rig) is the blend, eased over `ease` s.
// An attack's recovery settles into it (`w`: the share of the recovery gone), so a swing ends in guard, not upright.
function fightNear(p) {
  if (typeof late.Game === 'undefined') return false;
  if (p === late.Game.player && late.Game.lock) return true;
  const S = ANIM_SETTINGS.stance, n2 = S.near * S.near;
  for (const e of late.Game.enemies) if (e.alive() && (e.x - p.x) * (e.x - p.x) + (e.z - p.z) * (e.z - p.z) < n2) return true;
  return false;
}
function stancePose(p, r, dt, still, w = 1) {
  const S = ANIM_SETTINGS.stance, want = fightNear(p) ? 1 : 0;
  r.stW = r.stW === undefined ? want : r.stW + (want - r.stW) * (1 - Math.exp(-Math.min(dt || 0, 0.1) / S.ease));
  const k = EASE.inOutSine(clamp(r.stW, 0, 1)) * w;
  if (!(k > 0.001)) return;
  poseToward(r, S.pose, k);
  if (still) poseToward(r, S.legs, k);
  r.crouch(S.drop * k); r.lean(S.lean * k);
}

// The counter window, shown (pass 94, PLAN.md "Next, small" 2): while a counter is open (after a perfect dodge or a
// deflect that opened the foe) the blade burns a cold white, dimming as the window closes; a cue only. A steady glow,
// no pulse, so it needs nothing for reducedMotion. Returns its strength (0 when shut); `cwFull` is the window's length.
// Pass 95: it flares as the window opens, and the counter itself burns at full strength until its recovery.
function counterGlow(p, r) {
  const G = ANIM_SETTINGS.counterGlow;
  if (!(p.riposte > 0)) {
    r.cwFull = r.cwLeft = r.cwBone = 0;
    if (p.state === PS.ATTACK && p.payload && p.payload.riposte && p.attack) {   // the counter swinging
      const tl = attackTimeline(p.attack, p.attackT);
      return tl.phase === PHASE.RECOVERY ? 1 - tl.p : 1;
    }
    return 0;
  }
  if (p.riposte > (r.cwLeft || 0) + 1e-6) r.cwFull = p.riposte;   // opened, or opened again
  r.cwLeft = p.riposte;
  // Breaker (a plain common): for the share of the window it added, the glow turns bone white (`cwBone`, eased in).
  const more = (p.kit && p.kit.mods.counterWindow) || 0, tail = r.cwFull * more / (1 + more);
  r.cwBone = more > 0 && p.riposte < tail ? clamp((tail - p.riposte) / 0.08, 0, 1) : 0;
  const since = r.cwFull - p.riposte, flare = G.flare * Math.pow(clamp(1 - since / G.flareTime, 0, 1), 2);
  return G.min + (1 - G.min) * clamp(p.riposte / r.cwFull, 0, 1) + flare;
}
function drawCounterGlow(r, k) {
  if (!(k > 0)) return;
  const G = ANIM_SETTINGS.counterGlow, m = r.weaponMat, e = G.emissive * k;
  const c = (r.cwColor || (r.cwColor = new THREE.Color())).setHex(G.color);
  if (r.cwBone > 0) c.lerp(r.cwBoneColor || (r.cwBoneColor = new THREE.Color(G.bone)), r.cwBone);
  m.emissive.r += c.r * e; m.emissive.g += c.g * e; m.emissive.b += c.b * e;
  m.color.lerp(c, 0.5 * Math.min(1, k));
}

// The blade lit through a blow (pass 425, ANIM_SETTINGS.bladeLit): from late in the wind-up through the follow-through
// the cutlass burns on top of its own light, so the game camera sees steel, not a dark line; a long combo burns brighter.
function bladeLit(p, r) {
  const B = ANIM_SETTINGS.bladeLit, a = p.attack;
  // A takedown (EXECUTE) runs the finisher's clock: its blade burns through it too, long and lit (pass 438).
  const on = p.state === PS.ATTACK || (p.state === PS.EXECUTE && p.exec && p.exec.takedown);
  if (!on || !a || !a.pose || !a.hits) return;
  const w = a.hits[0].startup, t = p.attackT;
  let end = 0; for (let i = 0; i < a.hits.length; i++) end += a.hits[i].startup + a.hits[i].active + (a.hits[i].follow || 0);
  const k = t < w ? clamp((t / w - (1 - B.lead)) / B.lead, 0, 1) : t < end ? 1 : 1 - clamp((t - end) / (a.recovery * B.fade), 0, 1);
  if (!(k > 0.001)) return;
  const flow = comboFlow(p), e = B.emissive * k * (1 + B.flow * flow), m = r.weaponMat.emissive;
  const c = r.blColor || (r.blColor = new THREE.Color(B.color));
  m.r += c.r * e; m.g += c.g * e; m.b += c.b * e;
}
// Rooted by a strike (Player.root): a flurry's blade thrusting again and again from a low wide stance, or Quick Draw's
// stance, crouched with the blade drawn back low at the hip. `t`: s since the press.
function rootPose(r, kind, t) {
  r.crouch(0.14);
  if (kind === 'iai') {
    const k = clamp(t / 0.12, 0, 1);
    r.lean(0.25 * k); r.spin.rotation.y = 0.5 * k; r.armR.rotation.set(0.5 * k, 0, -0.3 * k); r.armL.rotation.set(-0.6 * k, 0, 0.4 * k);
    r.weapon.rotation.set(0.5 + 1.3 * k, 0, 0); r.head.rotation.y = -0.45 * k;
    return;
  }
  if (kind === 'wait') {   // Waiting Blade: settled still, the blade held low behind, the head turned to the foe
    const k = clamp(t / 0.15, 0, 1);
    r.lean(0.12 * k); r.spin.rotation.y = 0.4 * k; r.armR.rotation.set(0.35 * k, 0, -0.4 * k); r.armL.rotation.set(-0.45 * k, 0, 0.35 * k);
    r.weapon.rotation.set(0.4 + 0.6 * k, 0, 0); r.head.rotation.y = -0.35 * k;
    return;
  }
  const jab = Math.abs(Math.sin(t * Math.PI * 7)), calm = late.reducedMotion() ? 0.4 : 1;   // seven jabs a second, the drawing alone
  r.lean(0.18); r.spin.rotation.y = -0.25 + 0.15 * jab * calm;
  r.armR.rotation.set(-1.45 + 0.35 * (1 - jab) * calm, 0, 0.1); r.weapon.rotation.set(1.5, 0, 0); r.armL.rotation.set(0.3, 0, 0.25);
}
// The gait (pass 282, Aleix: "the player walk is exactly the same as when the game was just boxes"): the legs swing as
// far as the speed asks (Player.gaitSwing) on a phase that keeps the feet planted (Player.gaitRate); the hips dip as the
// legs part and counter-turn against them. At a run (past walking pace, CONFIG.player.run; pass 305, its judges: "the run
// reads only a little faster than the walk") the stride lengthens, the knees drive, the chest pitches forward, the free arm
// pumps and the body lifts off each push. A turn banks into the curve and the head looks into it first (pass 305: "the
// turn has no visible lean"). Drawing only: its smoothing lives on the rig.
function playerGait(r, p, dt, yaw) {
  const C = CONFIG.player, G = C.gait, sp = Math.hypot(p.vx, p.vz), ph = p.walkPhase, s = Math.sin(ph);
  const a = Player.gaitSwing(sp) * clamp(sp / 0.6, 0, 1);
  const run = clamp((sp - C.walkSpeed) / (C.run.speed - C.walkSpeed), 0, 1), on = clamp(sp / 2, 0, 1);
  r.walk(ph, a);
  const lift = Math.sin(ph - 1.2) * a * 1.5 * run;
  r.kneeL.rotation.x += Math.max(0, lift) + 0.25 * run; r.kneeR.rotation.x += Math.max(0, -lift) + 0.25 * run;
  r.spin.position.y += (-0.02 * Math.abs(s) + run * (0.11 * Math.abs(Math.cos(ph)) - 0.08)) * on;   // a run lifts off each push
  r.spin.rotation.y += s * (0.07 + 0.16 * run) * on;
  r.tip.rotation.x += G.runLean * run;
  r.head.rotation.x -= 0.6 * G.runLean * run;   // eyes kept ahead
  // the free arm pumps, elbow bent like a runner's; (pass 378, the blind judge: "the free arm never swings in the run")
  // it swings out from his side as it goes back, so the fist clears the coat's outline from the camera behind him
  const back = Math.max(0, -s), G2 = G.arm;
  r.armL.rotation.x -= s * G2.swing * run; r.armL.rotation.z += (G2.out + G2.outBack * back) * run;
  if (r.elbowL) r.elbowL.rotation.x -= (G2.bend + G2.bendFwd * Math.max(0, s)) * run;
  const sh = r.sheathK || 0;
  r.armR.rotation.x += (0.75 + 0.35 * s) * run * (1 - sh); r.armR.rotation.z -= 0.12 * run * (1 - sh);   // the blade trails behind at a run, swinging with the stride
  // (pass 396) sword sheathed (a chase leg): the sword arm pumps as the free one does, mirrored
  if (sh > 0) { r.armR.rotation.x += s * G2.swing * run * sh; r.armR.rotation.z -= (G2.out + G2.outBack * Math.max(0, s)) * run * sh;
    if (r.elbowR) r.elbowR.rotation.x -= (G2.bend + G2.bendFwd * Math.max(0, -s)) * run * sh; }
  // the turn: bank into the curve, the head leading
  const turn = r.gaitYaw == null || !(dt > 0) ? 0 : angDiff(yaw, r.gaitYaw) / dt;
  r.gaitYaw = yaw;
  // (yaw grows turning left; +z on the tip tilts the figure to its right, so the bank into the curve is the negative)
  const k = 1 - Math.exp(-12 * Math.min(dt || 0, 0.1)), want = clamp(-turn * sp * G.bank, -G.bankMax, G.bankMax);
  r.gaitBank = (r.gaitBank || 0) + (want - (r.gaitBank || 0)) * k;
  r.tip.rotation.z += r.gaitBank; r.head.rotation.y -= clamp(r.gaitBank * 1.6, -0.5, 0.5); r.spin.rotation.y -= r.gaitBank * 0.5;
}
// A stop and a start (pass 305, its judges: "the stop settles straight into idle, with no braking step"): letting go at
// pace plants the lead foot ahead, the hips sink and the chest rocks back, deeper from a run; setting off from still
// sinks a little and leans into a push off the back foot. `t` s into the stop or the start; drawing only.
function gaitEnv(t, peak, len) { return t <= 0 || t >= len ? 0 : t < peak ? EASE.outCubic(t / peak) : (1 - (t - peak) / (len - peak)) ** 2; }
function brakePose(r, t, from) {
  const S = CONFIG.player.gait.brake, m = clamp(from / CONFIG.player.run.speed, 0, 1), k = gaitEnv(t, S.peak, S.time) * m;
  if (!(k > 0.001)) return;
  r.legL.rotation.x -= 0.6 * k; r.kneeL.rotation.x += 0.2 * k;
  r.legR.rotation.x += 0.35 * k; r.kneeR.rotation.x += 0.55 * k;
  r.crouch(0.12 * k); r.lean(-0.3 * k);
  r.armL.rotation.x -= 0.5 * k; r.armL.rotation.z += 0.2 * k;
}
function pushPose(r, t) {
  const S = CONFIG.player.gait.push, k = gaitEnv(t, S.peak, S.time);
  if (!(k > 0.001)) return;
  r.crouch(0.07 * k); r.lean(0.22 * k);
  r.legR.rotation.x += 0.4 * k; r.kneeR.rotation.x += 0.2 * k;
}
Player.prototype.pose = function (tt, ctx) {
  const r = this.rig, C = CONFIG.player;
  let glint = -1; this.chargeGlow = 0;   // set by a key-posed attack; -1 leaves the animator's own glint
  r.reset(); r.setOpacity(1); r.ohGrip = 0;
  // Vanishing Step: this browser's own body is gone (its petals show where: js/guard-fx.js); another's a faint shape.
  const gone = this.vanished(), own = typeof late.Game !== 'undefined' && this === late.Game.player;
  if ((gone && own) !== !!r.vanishHid) { r.vanishHid = gone && own; r.root.visible = !r.vanishHid; }
  if (r.vanishHid) r.shadow.visible = false;
  else if (gone) r.setOpacity(late.VIS.abilityFx.guard.faint);
  if (this.state !== r.gaitWas) {   // a stop or a start (brakePose, pushPose): from the speed last drawn
    if (this.state === PS.IDLE) r.gaitFrom = r.gaitWas === PS.WALK ? r.gaitSp : 0;
    if (this.state === PS.WALK) r.gaitStart = r.gaitWas === PS.IDLE && r.gaitSp < 1.5;
    if (this.state !== PS.WALK) { r.gaitYaw = null; r.gaitBank = 0; }   // a turn is measured within one walk (review)
    r.gaitWas = this.state;
  }
  r.gaitSp = Math.hypot(this.vx, this.vz);
  switch (this.state) {
    case PS.IDLE:
      if (this.root > 0 && this.rootKind) { rootPose(r, this.rootKind, this.rootT); break; }   // Sparrow Flurry's thrusts, Quick Draw's stance
      r.spin.scale.y = 1 + Math.sin(ctx.t * 1.6) * 0.012; restPose(r, 1); r.weightLean(this.vx, this.vz, ctx.yaw, ctx.dt);
      stancePose(this, r, ctx.dt, true); brakePose(r, this.stateTime, r.gaitFrom); break;
    case PS.WALK:
      playerGait(r, this, ctx.dt, ctx.yaw); restPose(r, 1); r.weightLean(this.vx, this.vz, ctx.yaw, ctx.dt); stancePose(this, r, ctx.dt, false);
      if (r.gaitStart) pushPose(r, this.stateTime);
      {   // (pass 454) the plant of a pivot (Player.update, CONFIG.player.pivot): the braking step held while he plants, let go as he swings round
        const B = C.gait.brake, d = ctx.dt || 0;
        if (this.pivot) r.pivotT = r.pivotT > 0 ? Math.min(r.pivotT + d, B.peak) : Math.max(d, 1e-3);
        else if (r.pivotT > 0) r.pivotT = r.pivotT + d >= B.time ? 0 : r.pivotT + d;
        if (r.pivotT > 0) brakePose(r, r.pivotT, C.run.speed);
      }
      break;
    case PS.CLIMB: {   // (pass 454) its own clock; a teammate's or a replay's from the pose it sent (climbLen, climbUp)
      const Cl = this.climb, len = this.climbLen > 0 ? this.climbLen : C.climb.vaultTime;
      climbPose(r, Cl ? Cl.kind : this.climbUp ? 'climb' : 'vault', Cl ? clamp((Cl.t + (tt - this.stateTime)) / Cl.time, 0, 1) : clamp(tt / len, 0, 1));
      break;
    }
    case PS.JUMP: case PS.FALL:
      r.legL.rotation.x = -0.5; r.legR.rotation.x = 0.3; r.kneeL.rotation.x = 0.9; r.kneeR.rotation.x = 0.5; r.armL.rotation.x = -0.9; r.armR.rotation.x = -0.9; break;
    case PS.ROLL: dashPose(r, tt, C.rollTime);   // the dash: a long, low, leaning lunge, blade trailing
      if (this.vault) { const u = clamp(tt / C.rollTime, 0, 1); r.spin.position.y += Math.sin(u * Math.PI) * C.vault.lift; r.tip.rotation.x += Math.sin(u * Math.PI) * 0.9; r.kneeL.rotation.x = r.kneeR.rotation.x = 1.6 * Math.sin(u * Math.PI); }   // (pass 408) the vault's arc over a foe
      break;
    case PS.ATTACK: {
      const at = this.charge === 1 ? this.attackT : this.attackT + (tt - this.stateTime), ch = this.attack.charge;
      if (this.attack.pose) {   // four-phase key poses (js/attack-anim.js)
        const k = ch ? this.chargeT / ch.hold : 0;
        // (pass 428) the combo's count draws its moves: a fresh combo small and clean, a long one wide (comboGrowth)
        const G = ANIM_SETTINGS.comboGrowth, amp = this.attack.combo ? G.low + (G.high - G.low) * comboFlow(this) + (this.attack.combo.finisher ? G.finisher : 0) : 1;
        // (pass 438; BACKLOG "Cut (pass 428)": "the clang's cut misses the door's face") a blow turned by a guard jumps its
        // clock to the recovery (Player.rebound), which drew the blade already swung through past the guard; the drawing
        // holds the blade where it met the guard (`cut` of the strike on from the contact) and lets it go as the bounce fades
        const RB = ANIM_SETTINGS.rebound, hold = this.rebounded && this.reboundAt != null && !turnsAtFeet(this.attack) ? EASE.inOutSine(clamp(this.reboundK / RB.release, 0, 1)) : 0;
        if (hold > 0.001) {
          const tl = attackTimeline(this.attack, this.reboundAt), h = this.attack.hits[tl.hitIndex];
          poseAttackKeys(r, this.attack, this.reboundAt + (tl.phase === PHASE.STARTUP ? 0 : RB.cut * h.active), 0, this.chainPose, ANIM_SETTINGS.playerEase, amp, hold);
        }
        glint = poseAttackKeys(r, this.attack, at, k, this.chainPose, ANIM_SETTINGS.playerEase, amp, 1 - hold);
        swingCarry(r, this.attack, at);   // (pass 218) the body's weight into the blow and the swing carried on past it
        if (this.attack.hop) hopLift(r, this.attack, at);   // (pass 420) a leaping move leaves the deck
        // (pass 253) the sword arm carried out to his right, so the game's camera behind him sees the blade (an overhead
        // fell hidden in front of his chest); (pass 363) the free hand a counterweight to the cut, or on the grip
        const OHS = ANIM_SETTINGS.offHand;
        if (!OHS.skip.includes(this.attack.pose)) { poseToward(r, OHS.by[this.attack.pose] || OHS.pose, OHS.k); if (!OHS.bladeSkip.includes(this.attack.pose)) addPose(r, OHS.blade, 1); }
        const a = this.attack; let into = at;   // the share of the recovery gone, without attackTimeline's object
        for (let i = 0; i < a.hits.length; i++) into -= a.hits[i].startup + a.hits[i].active + (a.hits[i].follow || 0);
        if (OHS.twoHand.includes(a.pose)) r.ohGrip = 1 - EASE.inOutSine(clamp(into / a.recovery, 0, 1));
        if (into > 0) stancePose(this, r, ctx.dt, true, EASE.inOutSine(clamp(into / a.recovery, 0, 1)));
        if (this.charge === 1 && k >= 1) {   // full charge: the coiled body trembles and the blade glows
          const s = Math.sin(ctx.t * 55) * C.chargeTremble; r.spin.rotation.z += s; r.head.rotation.x += s * 0.6;
          this.chargeGlow = 0.45 + 0.25 * Math.sin(ctx.t * 18);
        }
        break;
      }
      const tl = attackTimeline(this.attack, at);
      poseAttack(r, this.attack, tl.phase, tl.p, tl.hitIndex);
      break;
    }
    case PS.JUMP_ATTACK: {
      const a = this.attack;
      if (tt < this.activeAt) poseAttack(r, a, PHASE.STARTUP, tt / a.hits[0].startup);   // wind-up in the air
      else poseAttack(r, a, PHASE.ACTIVE, ease((tt - this.activeAt) / 0.2));            // driving down
      r.legL.rotation.x += -0.7; r.kneeL.rotation.x = 1.1; r.legR.rotation.x += 0.15; r.kneeR.rotation.x = 0.9;
      break;
    }
    case PS.LAND: {
      const k = 1 - ease(tt / Math.max(this.landTime, 0.01));
      poseAttack(r, this.attack, PHASE.ACTIVE, 1);
      r.crouch(0.08 + 0.3 * k); r.lean(0.3 * k);
      break;
    }
    case PS.BLOCK:
      r.walk(this.walkPhase, 0.3 * clamp(Math.hypot(this.vx, this.vz) / 2, 0, 1));   // short guarded steps
      poseToward(r, ANIM_SETTINGS.guard.pose, 1); r.crouch(ANIM_SETTINGS.guard.drop); r.tip.rotation.x = 0.06; break;   // the blade held across the body
    case PS.USE_ITEM: {   // an item used on the move (none since pass 409): the legs walk, the off hand lifts it
      if (!this.usingItem) break;
      r.walk(this.walkPhase, 0.4 * clamp(Math.hypot(this.vx, this.vz) / 2, 0, 1));
      const k = Math.sin(clamp(tt * this.drinkRate() / this.usingItem.useTime, 0, 1) * Math.PI);
      r.armL.rotation.set(-2.3 * k, 0, -0.5 * k); r.head.rotation.x = -0.4 * k; break;
    }
    case PS.REST: {
      const k = Math.sin(clamp(tt / CONFIG.rest.time, 0, 1) * Math.PI);
      r.kneel(k); r.lean(0.2 * k); r.head.rotation.x = 0.4 * k; break;
    }
    case PS.EXECUTE: glint = late.executePose(r, this, this.attackT + (tt - this.stateTime)); break;   // js/execution.js
    case PS.HURT: case PS.STAGGER:
      if (this.downFor > 0) { downPose(r, tt, this.downFor); break; }   // (pass 391) a bell's toll: thrown to hands and knees
      flinchPose(r, this.state === PS.STAGGER, tt / this.stunTime, tt, this.hitK || 1); break;
    case PS.DEAD: deathPose(r, tt, C.deathFade); break;
    case PS.HELD: {   // in a giant's fist: legs kicking, both hands pushing at the grip, head thrown back
      const k = Math.min(1, tt / 0.25), w = Math.sin(tt * 9), v = Math.sin(tt * 7 + 1.3);
      r.spin.rotation.x = -0.25 * k; if (r.chest) r.chest.rotation.x = -0.2 * k; r.head.rotation.x = -0.45 * k + 0.08 * w;
      r.armL.rotation.set((-1.9 + 0.35 * v) * k, 0, 0.35 * k); r.armR.rotation.set((-1.7 - 0.35 * v) * k, 0, -0.35 * k);
      if (r.elbowL) { r.elbowL.rotation.x = -0.9 * k; r.elbowR.rotation.x = -1.0 * k; }
      r.legL.rotation.x = (0.25 + 0.45 * w) * k; r.legR.rotation.x = (0.25 - 0.45 * w) * k;
      if (r.kneeL) { r.kneeL.rotation.x = (0.6 + 0.4 * v) * k; r.kneeR.rotation.x = (0.6 - 0.4 * v) * k; }
      break;
    }
  }
  if (this.brace > 0) { r.crouch(0.12 * this.brace); r.tip.rotation.x -= 0.14 * this.brace; }
  if (this.reboundK > 0) {   // the clang (pass 316): the blade jars back off the guard, the sword arm thrown up, the body rocked back
    const B = ANIM_SETTINGS.rebound, u = 1 - this.reboundK, k = Math.min(1, u / B.snap) * (1 - EASE.inOutSine(clamp((u - B.snap) / (1 - B.snap), 0, 1)));
    r.tip.rotation.x -= B.lean * k; r.armR.rotation.x -= B.arm * k; r.armR.rotation.z -= B.armOut * k; r.head.rotation.x -= B.head * k;
    if (r.elbowR) r.elbowR.rotation.x -= B.elbow * k;
    r.weapon.rotation.x -= B.blade * k;
    r.crouch(B.crouch * k); r.legR.rotation.x += B.step * k; r.legL.rotation.x -= B.trail * k;   // a step back to take the push (pass 319)
    if (r.kneeR) r.kneeR.rotation.x += B.knee * k;
  }
  // (pass 396) Sheathed (`sheathed`, set by a chase leg: js/story-chase.js): out of a fight the blade is put away, eased
  // in over 0.18 s; any blow, guard or execution draws it at once.
  const free = this.state === PS.IDLE || this.state === PS.WALK || this.state === PS.ROLL || this.state === PS.JUMP || this.state === PS.FALL;
  const shWant = this.sheathed && free ? 1 : 0;
  r.sheathK = shWant ? Math.min(1, (r.sheathK || 0) + Math.min(ctx.dt || 0, 0.1) / 0.18) : 0;
  if (r.sheathK !== r.sheathWas) {
    // (pass 425, the combo's judges: "the blade is a thin line") the model's `bladeWidth`: the cutlass drawn broader and
    // thicker across its blade (the weapon bone's x and y), its length kept
    const s = Math.max(1e-3, 1 - r.sheathK), bw = r.bladeWidth || 1;
    r.sheathWas = r.sheathK; r.weapon.scale.set(s * bw, s * bw, s);
    for (const m of r.weaponMeshes || []) m.visible = r.sheathK < 1;
  }
  const cw = counterGlow(this, r);
  if (r.anim) r.anim.updatePlayer(this, tt, ctx, glint, true);   // a modelled body's secondary motion (js/animator.js), visual only
  r.applyLag(ctx.yaw, Math.hypot(this.vx, this.vz), ctx.dt);
  const vdt = late.Game.hitstop > 0 ? 0 : Math.min(ctx.dt || 0, 0.1);   // the visual clocks hold through a hit-pause
  landPose(this, r, vdt);
  deflectPose(this, r, vdt, ctx.yaw);
  if (r.ohGuard > 0.001) offHandReach(r, ANIM_SETTINGS.offHand.guard, r.ohGuard);   // (pass 363) the free hand on the blade or the grip
  else if (r.ohGrip > 0.001) offHandReach(r, ANIM_SETTINGS.offHand.grip, r.ohGrip);
  // One move into the next without a snap (a chained swing is its own move); a body back from the dead starts clean.
  r.settle(this.state, this.state === PS.ATTACK || this.state === PS.EXECUTE ? this.attack : null, tt, r.settleKey !== PS.DEAD);
  // An open counter holds a star of light on the blade, over whatever the move's own layers set (they still run).
  if (r.anim && cw > 0) r.anim.glintK = Math.max(r.anim.glintK, ANIM_SETTINGS.counterGlow.glint * Math.min(cw, 1.6));
  if (r.anim) r.anim.finishPlayer(this, ctx);   // the cloth swings from the blended body, not the snapped one
  if (this.state === PS.JUMP_ATTACK && !this.hitbox) r.setWarning(1);   // same telegraph colour as enemy wind-ups
  else { r.setFlash(Math.max(this.flash, this.chargeGlow)); drawCounterGlow(r, cw); bladeLit(this, r); }
  // Grit's iron skin greys the body while it holds (under the hurt flash); Glint's waiting blow glints on the blade.
  if (this.perk.iron > 0 && this.tint < 0.25) r.setTint(IRON_SKIN, late.VIS.abilityFx.common.iron * Math.min(1, this.perk.iron * 4));
  else r.setTint(HURT_COLOR, this.tint * 0.9 * late.styleLab.hitFlash, true);
  if (this.perk.glint && r.anim) r.anim.glintK = Math.max(r.anim.glintK, ANIM_SETTINGS.counterGlow.glint * 0.6);
};

late.register({ get deflectEnvelope() { return deflectEnvelope; }, set deflectEnvelope(v) { deflectEnvelope = v; }, get keyCurve() { return keyCurve; }, set keyCurve(v) { keyCurve = v; }, get dashPose() { return dashPose; }, set dashPose(v) { dashPose = v; }, get DASH_LIMBS() { return DASH_LIMBS; }, get CLIMB_LIMBS() { return CLIMB_LIMBS; }, get climbPose() { return climbPose; }, set climbPose(v) { climbPose = v; }, get swingCarry() { return swingCarry; }, set swingCarry(v) { swingCarry = v; }, get hopLift() { return hopLift; }, set hopLift(v) { hopLift = v; }, get TURNS() { return TURNS; }, get turnsAtFeet() { return turnsAtFeet; }, set turnsAtFeet(v) { turnsAtFeet = v; }, get footReach() { return footReach; }, set footReach(v) { footReach = v; }, get landPose() { return landPose; }, set landPose(v) { landPose = v; }, get poseToward() { return poseToward; }, set poseToward(v) { poseToward = v; }, get deflectPose() { return deflectPose; }, set deflectPose(v) { deflectPose = v; }, get OH() { return OH; }, set OH(v) { OH = v; }, get ohScratch() { return ohScratch; }, get offHandReach() { return offHandReach; }, set offHandReach(v) { offHandReach = v; }, get addPose() { return addPose; }, set addPose(v) { addPose = v; }, get restPose() { return restPose; }, set restPose(v) { restPose = v; }, get fightNear() { return fightNear; }, set fightNear(v) { fightNear = v; }, get stancePose() { return stancePose; }, set stancePose(v) { stancePose = v; }, get counterGlow() { return counterGlow; }, set counterGlow(v) { counterGlow = v; }, get drawCounterGlow() { return drawCounterGlow; }, set drawCounterGlow(v) { drawCounterGlow = v; }, get bladeLit() { return bladeLit; }, set bladeLit(v) { bladeLit = v; }, get rootPose() { return rootPose; }, set rootPose(v) { rootPose = v; }, get playerGait() { return playerGait; }, set playerGait(v) { playerGait = v; }, get gaitEnv() { return gaitEnv; }, set gaitEnv(v) { gaitEnv = v; }, get brakePose() { return brakePose; }, set brakePose(v) { brakePose = v; }, get pushPose() { return pushPose; }, set pushPose(v) { pushPose = v; } });
export { deflectEnvelope, keyCurve, dashPose, DASH_LIMBS, CLIMB_LIMBS, climbPose, swingCarry, hopLift, TURNS, turnsAtFeet, footReach, landPose, poseToward, deflectPose, OH, ohScratch, offHandReach, addPose, restPose, fightNear, stancePose, counterGlow, drawCounterGlow, bladeLit, rootPose, playerGait, gaitEnv, brakePose, pushPose };
