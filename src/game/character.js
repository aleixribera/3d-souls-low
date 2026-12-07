// Moved from js/character.js by tools/migrate/to-modules.mjs.
import { angDiff, clamp, ease, segBox, segBox3 } from './helpers.js';
import { CONFIG } from './config.js';
import { ANIM_SETTINGS } from './data/animations.js';
import { PHASE, POISE } from './states.js';
import { ANIMS, lookup } from './registries.js';
import { STEER_PROPS, world } from './world.js';
import { applyKeyPose } from './attack-anim.js';
import { late } from './late.js';
// ---- shared character helpers (player and enemies) -----------------------------------------------
// Where an attack is at time t: { phase, hitIndex, p (0..1 through the phase), done }.
function attackTimeline(a, t) {
  for (let i = 0; i < a.hits.length; i++) {
    const h = a.hits[i];
    if (t < h.startup) return { phase: PHASE.STARTUP, hitIndex: i, p: t / h.startup };
    t -= h.startup;
    if (t < h.active) return { phase: PHASE.ACTIVE, hitIndex: i, p: t / h.active };
    t -= h.active;
    const f = h.follow || 0;
    if (t < f) return { phase: PHASE.FOLLOW, hitIndex: i, p: t / f };
    t -= f;
  }
  return { phase: PHASE.RECOVERY, hitIndex: a.hits.length - 1, p: Math.min(1, t / a.recovery), done: t >= a.recovery };
}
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
// Poise: refills after resetTime without being hit.
function tickPoise(b, dt, resetTime, max) { b.poiseTimer += dt; if (b.poiseTimer > resetTime) b.poise = max; }
// One rule for both sides: a swing already out is not interrupted (poise refills instead).
// Returns POISE.STAGGER (poise broken), POISE.FLINCH, or POISE.NONE (committed).
function applyPoise(b, amount, committed, max) {
  b.poise -= amount; b.poiseTimer = 0;
  if (committed) { if (b.poise <= 0) b.poise = max; return POISE.NONE; }
  return b.poise <= 0 ? POISE.STAGGER : POISE.FLINCH;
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
// On the ground, anything lower than stepUp above the feet is stepped onto rather than walked into.
function collideSolids(b) {
  const r = b.solidRadius ?? b.radius, lo = b.y + (b.grounded ? CONFIG.height.stepUp : 0.05), hi = b.y + b.height;
  for (let pass = 0; pass < 2; pass++) {
    for (const s of world.solids) if (!(s.lets && b.overKerb) && (s.bodyTop ?? s.y1) > lo && s.y0 < hi) pushOutOfBox(b, s, r);   // (pass 386) a guarded rail: its bodyTop; (pass 432) one that `lets` foes over holds only the player
    for (const g of world.gates) if (!g.open && g.box.y1 > lo && g.box.y0 < hi) pushOutOfBox(b, g.box, r);
  }
}
// A turned box (`ob`, js/helpers.js): the same push in its own frame, on a stand-in body.
const OB_BODY = { x: 0, z: 0, px: 0, pz: 0 }, OB_BOX = { x0: 0, x1: 0, z0: 0, z1: 0 };
function pushOutOfBox(b, s, r) {
  if (s.ob) {
    const o = s.ob;
    if (b.x < s.x0 - r || b.x > s.x1 + r || b.z < s.z0 - r || b.z > s.z1 + r) return;
    const ex = b.x - o.cx, ez = b.z - o.cz, lx = ex * o.c + ez * o.s, lz = -ex * o.s + ez * o.c;   // its own frame, no allocation
    if (Math.abs(lx) >= o.hx + r || Math.abs(lz) >= o.hz + r) return;
    const qx = (b.px ?? b.x) - o.cx, qz = (b.pz ?? b.z) - o.cz;
    OB_BODY.x = lx; OB_BODY.z = lz; OB_BODY.px = qx * o.c + qz * o.s; OB_BODY.pz = -qx * o.s + qz * o.c;
    OB_BOX.x0 = -o.hx; OB_BOX.x1 = o.hx; OB_BOX.z0 = -o.hz; OB_BOX.z1 = o.hz;
    pushOutOfBox(OB_BODY, OB_BOX, r);
    b.x = o.cx + OB_BODY.x * o.c - OB_BODY.z * o.s; b.z = o.cz + OB_BODY.x * o.s + OB_BODY.z * o.c;
    return;
  }
  const cx = clamp(b.x, s.x0, s.x1), cz = clamp(b.z, s.z0, s.z1), dx = b.x - cx, dz = b.z - cz, d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return;
  if (d2 > 1e-10) { const d = Math.sqrt(d2); b.x = cx + dx / d * r; b.z = cz + dz / d * r; return; }
  // Centre inside the box: leave by the side it came from (start-of-step position), else the nearest side.
  const px = b.px ?? b.x, pz = b.pz ?? b.z;
  if (px < s.x0) b.x = s.x0 - r; else if (px > s.x1) b.x = s.x1 + r;
  else if (pz < s.z0) b.z = s.z0 - r; else if (pz > s.z1) b.z = s.z1 + r;
  else {
    const pen = [[b.x - s.x0, 'x', s.x0 - r], [s.x1 - b.x, 'x', s.x1 + r], [b.z - s.z0, 'z', s.z0 - r], [s.z1 - b.z, 'z', s.z1 + r]];
    const [, axis, v] = pen.reduce((m, p) => p[0] < m[0] ? p : m);
    b[axis] = v;
  }
}
// Arena awareness spans the whole bounded fight, including custom room arenas and spectator matches.
// Apply only to tracking: melee hitboxes, executions and attack selection keep their own physical ranges.
// A zero range remains an explicit opt-out (training and deliberately quiet actors).
function trackingRange(range) { return range > 0 && late.Game.level?.fullTracking ? Infinity : range; }

// Enemies around `from`, filtered: the one place that decides who can be targeted.
// opts: range, cone/yaw (angle limit around a heading), surface (measure to the body's edge), deadFor.
function findEnemies(from, enemies, { range, cone = Infinity, yaw = from.yaw, surface = false, deadFor = 0 }) {
  const out = [];
  for (const e of enemies) {
    const recentlyDead = !e.alive() && e.stateTime < deadFor;
    if ((!e.alive() && !recentlyDead) || !e.awake()) continue;
    const dx = e.x - from.x, dz = e.z - from.z, dist = Math.hypot(dx, dz), d = surface ? dist - e.radius : dist;
    if (d > range) continue;
    const dir = Math.atan2(dx, dz), ang = Math.abs(angDiff(dir, yaw));
    if (ang > cone || gateBetween(from, e)) continue;   // the costly line test last, only for bodies in range and cone
    out.push({ e, d, dir, ang });
  }
  return out;
}

// Keep a body inside the current world: walls, closed gates and side alcoves.
// Uses the body's position from the start of the step (px, pz) to know which side it came from.
function clampToWorld(b) {
  if (world.solids) { collideSolids(b); return; }
  const W = world, r = b.solidRadius ?? b.radius, oldX = b.px, oldZ = b.pz;
  let lo = W.minX + r, hi = W.maxX - r;
  for (const g of W.gates) {
    if (g.open) continue;
    const h = W.gateThickness / 2 + r;
    if (oldX <= g.x) hi = Math.min(hi, g.x - h); else lo = Math.max(lo, g.x + h);
  }
  b.x = clamp(b.x, lo, hi);
  const zIn = W.halfZ - r;
  if (Math.abs(b.z) > zIn) {
    const side = Math.sign(b.z), inside = Math.abs(oldZ) > zIn + 1e-6, ref = inside ? oldX : b.x;
    const a = W.alcoves.find(a => a.side === side && ref >= a.x0 + r - 1e-6 && ref <= a.x1 - r + 1e-6);
    if (a) {
      if (inside) b.x = clamp(b.x, a.x0 + r, a.x1 - r);
      b.z = side * Math.min(Math.abs(b.z), W.halfZ + a.depth - r);
    } else b.z = side * zIn;
  }
}
// Shared body physics: voluntary movement (vx, vz), knockback, gravity, floors at heights, world bounds.
// edgeSense (enemies): voluntary movement stops at the brink of an open edge or a drop deeper than stepDown;
// knockback can still push the body over. Keeps b.grounded, and sets b.fallHeight (from the highest point of
// the fall) on the step the body lands, and b.inPit once it falls below the level's kill depth.
function integrateBody(b, dt, knockFriction, edgeSense = false) {
  const H = CONFIG.height;
  let mx = b.vx * dt, mz = b.vz * dt;
  if (edgeSense && b.grounded && (mx || mz)) [mx, mz] = edgeStop(b, mx, mz);
  // (pass 432) a level's wind (js/wind.js): pushes as a walk does, stopped at the brink, never over an edge
  // (checked from where his own step ends, so the two together never cross the brink either)
  if (b.wx || b.wz) {
    let wx = b.wx * dt, wz = b.wz * dt;
    if (b.grounded) { b.x += mx; b.z += mz; [wx, wz] = edgeStop(b, wx, wz); b.x -= mx; b.z -= mz; }
    mx += wx; mz += wz;
  }
  b.x += mx + b.kx * dt; b.z += mz + b.kz * dt;
  const f = Math.exp(-knockFriction * dt); b.kx *= f; b.kz *= f;
  clampToWorld(b);
  b.fallHeight = 0;
  const ground = world.groundAt(b.x, b.z, b.y);
  if (b.grounded && b.vy <= 0 && ground >= b.y - H.stepDown) { b.y = ground; b.vy = 0; return; }   // follows stairs and ramps
  if (b.grounded) { b.grounded = false; b.peak = b.y; }   // jumped, or walked off an edge
  b.vy -= CONFIG.gravity * dt; b.y += b.vy * dt;
  b.peak = Math.max(b.peak, b.y);
  if (b.y <= ground) {
    if (b.vy <= 0) { b.fallHeight = b.peak - ground; b.y = ground; b.vy = 0; b.grounded = true; }
    else b.y = ground;   // rising past a step within reach: lifted onto it
  }
  if (b.y < world.killY) { b.y = world.killY; b.vy = 0; b.inPit = true; }
}
// Voluntary movement (mx, mz) cut so the body never steps over a drop: slides along the brink if it can.
// A move is safe when there is floor both where the body ends up and a probe ahead of it (at an inside corner the
// probe alone can land on the far side while the body itself steps over the drop).
function edgeStop(b, mx, mz) {
  const H = CONFIG.height, probe = b.radius * H.edgeProbe;
  const safe = (x, z) => world.groundAt(x, z, b.y) >= b.y - H.stepDown;
  const ok = (dx, dz) => {
    const l = Math.hypot(dx, dz);
    return safe(b.x + dx, b.z + dz) && safe(b.x + dx + dx / l * probe, b.z + dz + dz / l * probe);
  };
  if (ok(mx, mz)) return [mx, mz];
  const okX = mx !== 0 && ok(mx, 0);
  const okZ = mz !== 0 && ok(0, mz);
  if (okX && okZ) return Math.abs(mx) >= Math.abs(mz) ? [mx, 0] : [0, mz];
  return [okX ? mx : 0, okZ ? mz : 0];
}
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
function approachVel(b, tx, tz, maxDelta) {
  const dx = tx - b.vx, dz = tz - b.vz, d = Math.hypot(dx, dz);
  if (d <= maxDelta || d === 0) { b.vx = tx; b.vz = tz; } else { b.vx += dx / d * maxDelta; b.vz += dz / d * maxDelta; }
}

late.register({ get attackTimeline() { return attackTimeline; }, set attackTimeline(v) { attackTimeline = v; }, get poseAttack() { return poseAttack; }, set poseAttack(v) { poseAttack = v; }, get flinchPose() { return flinchPose; }, set flinchPose(v) { flinchPose = v; }, get stunReelPose() { return stunReelPose; }, set stunReelPose(v) { stunReelPose = v; }, get downPose() { return downPose; }, set downPose(v) { downPose = v; }, get deathPose() { return deathPose; }, set deathPose(v) { deathPose = v; }, get tickPoise() { return tickPoise; }, set tickPoise(v) { tickPoise = v; }, get applyPoise() { return applyPoise; }, set applyPoise(v) { applyPoise = v; }, get EYE() { return EYE; }, get gateBetween() { return gateBetween; }, set gateBetween(v) { gateBetween = v; }, get closedGateBetween() { return closedGateBetween; }, set closedGateBetween(v) { closedGateBetween = v; }, get sightLost() { return sightLost; }, set sightLost(v) { sightLost = v; }, get lineBlocked() { return lineBlocked; }, set lineBlocked(v) { lineBlocked = v; }, get collideSolids() { return collideSolids; }, set collideSolids(v) { collideSolids = v; }, get OB_BODY() { return OB_BODY; }, get OB_BOX() { return OB_BOX; }, get pushOutOfBox() { return pushOutOfBox; }, set pushOutOfBox(v) { pushOutOfBox = v; }, get trackingRange() { return trackingRange; }, set trackingRange(v) { trackingRange = v; }, get findEnemies() { return findEnemies; }, set findEnemies(v) { findEnemies = v; }, get clampToWorld() { return clampToWorld; }, set clampToWorld(v) { clampToWorld = v; }, get integrateBody() { return integrateBody; }, set integrateBody(v) { integrateBody = v; }, get edgeStop() { return edgeStop; }, set edgeStop(v) { edgeStop = v; }, get steerAroundProps() { return steerAroundProps; }, set steerAroundProps(v) { steerAroundProps = v; }, get fallDamage() { return fallDamage; }, set fallDamage(v) { fallDamage = v; }, get approachVel() { return approachVel; }, set approachVel(v) { approachVel = v; } });
export { attackTimeline, poseAttack, flinchPose, stunReelPose, downPose, deathPose, tickPoise, applyPoise, EYE, gateBetween, closedGateBetween, sightLost, lineBlocked, collideSolids, OB_BODY, OB_BOX, pushOutOfBox, trackingRange, findEnemies, clampToWorld, integrateBody, edgeStop, steerAroundProps, fallDamage, approachVel };
