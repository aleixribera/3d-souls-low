// Moved from js/character.js by tools/migrate/to-modules.mjs.
import { angDiff, clamp, ease, segBox, segBox3 } from './helpers.js';
import { CONFIG } from './config.js';
import { ANIM_SETTINGS } from './data/animations.js';
import { PHASE, POISE } from './states.js';
import { ANIMS, lookup } from './registries.js';
import { STEER_PROPS, world } from './world.js';
import { applyKeyPose } from './attack-anim.js';
import { late } from './late.js';
import { findFoes, attackTimeline, tickPoise, applyPoise, approachVel as approachVelBody, clampToWorld as clampBodyToWorld, collideSolids as collideBodySolids, edgeStop as edgeStopStep, integrateBody as integrateBodyStep, pushOutOfBox as pushBoxOutOfBody } from '../sim/index.ts';
// ---- shared character helpers (player and enemies) -----------------------------------------------
// Where an attack is at time t, and poise: src/sim/combat/timeline.ts (attackTimeline, tickPoise, applyPoise).
// Attack pose for either side; alternate strikes of a combo mirror.
function poseAttack(rig, attack, phase, p, hitIndex = 0) {
  lookup(ANIMS, attack.anim, 'animation', 'sweep')(rig, phase, p, hitIndex % 2 ? -1 : 1);
}
// Hurt (short flinch, as big as the hit: k) and stagger (an off-balance stumble back, arms flung wide, wobbling).
function flinchPose(r, stagger, p, tt, k = 1) {
  const arc = Math.sin(clamp(p, 0, 1) * Math.PI);
  if (!stagger) { r.tip.rotation.x = -0.17 * arc * k; r.spin.rotation.y = 0.12 * arc * k; return; }
  const back = Math.sin(clamp(p * 1.6, 0, 1) * Math.PI * 0.5) * (1 - ease(clamp((p - 0.7) / 0.3, 0, 1)));   // out fast, back slowly
  r.tip.rotation.x = -0.42 * back; r.crouch(0.14 * back);
  r.legR.rotation.x += 0.45 * back; r.kneeR.rotation.x += 0.35 * back; r.legL.rotation.x -= 0.2 * back;   // a step back to catch the fall
  r.spin.rotation.z = Math.sin(tt * 8.5) * 0.13 * (0.4 + back);
  r.armL.rotation.set(-0.5 * back, 0, 0.9 * back); r.armR.rotation.set(-0.7 * back, 0, -0.8 * back); r.head.rotation.x = -0.35 * back;
}
// Reeling from the stun for `t` s (pass 438, ANIM_SETTINGS.stunReel; BACKLOG "Cut (pass 428)": the foe's reaction carries
// the stun at the game camera): thrown back at the ankles with the head snapped back and both arms (a shield, a door with
// them) flung wide, held a beat, then slumped dazed, head lolling and arms hanging, swaying (still under reduced motion),
// and up into its guard over the last `out` s. Drawing only.
function stunReelPose(r, tt, t, calm) {
  const S = ANIM_SETTINGS.stunReel, out = 1 - ease(clamp((tt - (t - S.out)) / S.out, 0, 1));
  const slump = ease(clamp((tt - S.hold) / S.settle, 0, 1)), back = (S.pop + (1 - S.pop) * ease(clamp(tt / S.snap, 0, 1))) * (1 - slump);   // `pop` of it at once: the hit-pause holds the first frame
  if (back > 0.001) applyKeyPose(r, S.back, back * out);
  if (slump > 0.001) applyKeyPose(r, S.slump, slump * out);
  if (!calm) { const w = Math.sin(tt * S.sway) * S.swayAmp * slump * out; r.head.rotation.z += w; r.spin.rotation.z += w * 0.4; r.tip.rotation.z += w * 0.3; }
}
// (pass 391) Downed by a bell's toll for `t` s: thrown forward onto hands and knees in 0.2 s, head down, up again in the last 0.4 s.
function downPose(r, tt, t) {
  const k = ease(clamp(tt / 0.2, 0, 1)) * ease(clamp((t - tt) / 0.4, 0, 1));
  r.kneel(k); r.lean(0.95 * k); r.head.rotation.x = 0.5 * k;
  r.armL.rotation.set(-1.25 * k, 0, 0.25 * k); r.armR.rotation.set(-1.25 * k, 0, -0.25 * k);
}
function deathPose(rig, tt, fade) {
  rig.tip.rotation.x = -Math.PI / 2 * ease(tt / 0.9);
  rig.armL.rotation.x = rig.armR.rotation.x = -0.2;
  rig.setOpacity(1 - clamp((tt - 0.7) / (fade - 0.7), 0, 1));
}
// True if a closed gate stands between two bodies: no seeing, locking or hitting through it.
// In room-style levels walls, pillars, floors and roofs block the line too (in 3D, eye to eye), but rails don't.
const EYE = 0.75;   // eye height as a fraction of body height
function gateBetween(a, b) { return lineBlocked(a, b, 'all'); }
// Only a closed gate between them (walls, pillars, props, floors and roofs ignored): what breaks a lock at once.
function closedGateBetween(a, b) { return lineBlocked(a, b, 'gates'); }
// Lost from sight in a fight: as gateBetween, but props never hide one from the other (a chase goes round them).
function sightLost(a, b) { return lineBlocked(a, b, 'noProps'); }
function lineBlocked(a, b, what) {
  if (world && world.solids) {
    const ya = a.y + a.height * EYE, dx = b.x - a.x, dy = b.y + b.height * EYE - ya, dz = b.z - a.z;
    if (what !== 'gates') {
      for (const s of world.solids) if (!s.low && (what === 'all' || s.kind !== 'prop') && segBox3(a.x, ya, a.z, dx, dy, dz, s) <= 1) return true;
      for (const s of world.slabs) if (segBox3(a.x, ya, a.z, dx, dy, dz, s) <= 1) return true;
    }
    for (const g of world.gates) if (!g.open && segBox3(a.x, ya, a.z, dx, dy, dz, g.box) <= 1) return true;
    return false;
  }
  return !!world && world.gates.some(g => !g.open && (a.x - g.x) * (b.x - g.x) < 0);
}
// Room-style levels: push a body's circle out of every wall, pillar and closed gate its height span meets.
// The push itself: src/sim/player/physics.ts (collideSolids, pushOutOfBox), on this game's world, tuning and stand-in.
const PHYS = { stepUp: CONFIG.height.stepUp, stepDown: CONFIG.height.stepDown, edgeProbe: CONFIG.height.edgeProbe, gravity: CONFIG.gravity };
// The stand-in a turned box's push recurses on (the old game's OB_BODY and OB_BOX merged): one scratch, written
// before it is read, so a step allocates nothing.
const OB_SCRATCH = { x: 0, z: 0, px: 0, pz: 0, x0: 0, x1: 0, z0: 0, z1: 0 };
function collideSolids(b) { collideBodySolids(b, world, PHYS, OB_SCRATCH); }
function pushOutOfBox(b, s, r) { pushBoxOutOfBody(b, s, r, OB_SCRATCH); }
// Arena awareness spans the whole bounded fight, including custom room arenas and spectator matches.
// Apply only to tracking: melee hitboxes, executions and attack selection keep their own physical ranges.
// A zero range remains an explicit opt-out (training and deliberately quiet actors).
function trackingRange(range) { return range > 0 && late.Game.level?.fullTracking ? Infinity : range; }

// Enemies around `from`, filtered: the one place that decides who can be targeted.
// opts: range, cone/yaw (angle limit around a heading), surface (measure to the body's edge), deadFor.
function findEnemies(from, enemies, reach) { return findFoes(from, enemies, reach, gateBetween); }   // src/sim/combat/targets.ts

// Keep a body inside the current world: walls, closed gates and side alcoves.
// Uses the body's position from the start of the step (px, pz) to know which side it came from.
// The clamp itself: src/sim/player/physics.ts (clampToWorld), on this game's world and tuning.
function clampToWorld(b) { clampBodyToWorld(b, world, PHYS, OB_SCRATCH); }
// Shared body physics: voluntary movement (vx, vz), knockback, gravity, floors at heights, world bounds.
// edgeSense (enemies): voluntary movement stops at the brink of an open edge or a drop deeper than stepDown;
// knockback can still push the body over. Keeps b.grounded, and sets b.fallHeight (from the highest point of
// the fall) on the step the body lands, and b.inPit once it falls below the level's kill depth.
// The integration itself: src/sim/player/physics.ts (integrateBody, edgeStop, approachVel), the same for the
// player's step and a foe's.
function integrateBody(b, dt, knockFriction, edgeSense = false) { integrateBodyStep(b, dt, knockFriction, edgeSense, world, PHYS, OB_SCRATCH); }
function edgeStop(b, mx, mz) { return edgeStopStep(b, mx, mz, world, PHYS); }
// Walking round props (a level's `props`): when one stands across the way ahead (within `CONFIG.props.lookahead` m,
// or `goal` m if that is nearer), head for the corner of it, grown by the body's radius and `clearance`, that turns
// the course least of its two outermost as seen from the body, so the body walks round it rather than pressing into
// it. Returns the velocity to use (same speed). Props; with a level's `steer` (v7.0) houses, pillars and blocks too.
function steerAroundProps(b, tx, tz, goal = Infinity) {
  const sp = Math.hypot(tx, tz), C = CONFIG.props;
  if (sp < 1e-6 || !world.hasProps) return [tx, tz];
  const ux = tx / sp, uz = tz / sp, look = Math.min(C.lookahead, goal), r = b.radius + C.clearance, rh = b.radius + C.clearance * 0.5;
  let hit = null, hitT = Infinity;
  for (const s of world.solids) {
    if (!(world.steerKinds || STEER_PROPS).has(s.kind) || s.y1 <= b.y + CONFIG.height.stepUp || s.y0 >= b.y + b.height) continue;
    const near = { x0: s.x0 - rh, x1: s.x1 + rh, z0: s.z0 - rh, z1: s.z1 + rh };
    if (b.x > near.x0 && b.x < near.x1 && b.z > near.z0 && b.z < near.z1) continue;   // already brushing it: collision slides it on
    const t = segBox(b.x, b.z, ux * look, uz * look, near);
    if (t <= 1 && t < hitT) { hitT = t; hit = s; }
  }
  if (!hit) return [tx, tz];
  const heading = Math.atan2(ux, uz);
  let left = null, right = null;
  for (const [cx, cz] of [[hit.x0 - r, hit.z0 - r], [hit.x0 - r, hit.z1 + r], [hit.x1 + r, hit.z0 - r], [hit.x1 + r, hit.z1 + r]]) {
    const a = angDiff(Math.atan2(cx - b.x, cz - b.z), heading);
    if (!left || a > left.a) left = { a, cx, cz };
    if (!right || a < right.a) right = { a, cx, cz };
  }
  const c = Math.abs(left.a) <= Math.abs(right.a) ? left : right, dx = c.cx - b.x, dz = c.cz - b.z, d = Math.hypot(dx, dz) || 1;
  return [dx / d * sp, dz / d * sp];
}
// Damage for landing after falling h metres: none up to `safe`, then per metre; Infinity from `lethal` on.
function fallDamage(h) {
  const F = CONFIG.fall;
  if (h >= F.lethal) return Infinity;
  return h > F.safe ? (h - F.safe) * F.perMetre : 0;
}

// Voluntary movement (vx, vz) closed on a target speed: src/sim/player/physics.ts (approachVel).
function approachVel(b, tx, tz, maxDelta) { approachVelBody(b, tx, tz, maxDelta); }
late.register({ get attackTimeline() { return attackTimeline; }, get poseAttack() { return poseAttack; }, set poseAttack(v) { poseAttack = v; }, get flinchPose() { return flinchPose; }, set flinchPose(v) { flinchPose = v; }, get stunReelPose() { return stunReelPose; }, set stunReelPose(v) { stunReelPose = v; }, get downPose() { return downPose; }, set downPose(v) { downPose = v; }, get deathPose() { return deathPose; }, set deathPose(v) { deathPose = v; }, get tickPoise() { return tickPoise; }, get applyPoise() { return applyPoise; }, get EYE() { return EYE; }, get gateBetween() { return gateBetween; }, set gateBetween(v) { gateBetween = v; }, get closedGateBetween() { return closedGateBetween; }, set closedGateBetween(v) { closedGateBetween = v; }, get sightLost() { return sightLost; }, set sightLost(v) { sightLost = v; }, get lineBlocked() { return lineBlocked; }, set lineBlocked(v) { lineBlocked = v; }, get collideSolids() { return collideSolids; }, set collideSolids(v) { collideSolids = v; }, get pushOutOfBox() { return pushOutOfBox; }, set pushOutOfBox(v) { pushOutOfBox = v; }, get trackingRange() { return trackingRange; }, set trackingRange(v) { trackingRange = v; }, get findEnemies() { return findEnemies; }, set findEnemies(v) { findEnemies = v; }, get clampToWorld() { return clampToWorld; }, set clampToWorld(v) { clampToWorld = v; }, get integrateBody() { return integrateBody; }, set integrateBody(v) { integrateBody = v; }, get edgeStop() { return edgeStop; }, set edgeStop(v) { edgeStop = v; }, get steerAroundProps() { return steerAroundProps; }, set steerAroundProps(v) { steerAroundProps = v; }, get fallDamage() { return fallDamage; }, set fallDamage(v) { fallDamage = v; }, get approachVel() { return approachVel; }, set approachVel(v) { approachVel = v; } });
export { attackTimeline, poseAttack, flinchPose, stunReelPose, downPose, deathPose, tickPoise, applyPoise, EYE, gateBetween, closedGateBetween, sightLost, lineBlocked, collideSolids, pushOutOfBox, trackingRange, findEnemies, clampToWorld, integrateBody, edgeStop, steerAroundProps, fallDamage, approachVel };
