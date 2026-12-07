// Moved from js/game-view.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { angDiff, clamp, segBox3, steerKeys } from './helpers.js';
import { CONFIG } from './config.js';
import { events } from './events.js';
import { world } from './world.js';
import { closedGateBetween, findEnemies, trackingRange } from './character.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// 11b. Game: the boss in frame and camera
// ============================================================================
// The boss the camera frames, movement input relative to the camera, and the chase camera of the fixed step (`Game.cam`).
// Methods of `Game` (js/game.js). The drawn camera (shake, camera feel) is set in Game.render, never here.
const RAIL_BOX = { x0: 0, x1: 0, z0: 0, z1: 0, y0: 0, y1: 0, ob: null, poly: null };   // boomFit's rail, raised (no allocation)
Object.assign(Game, {
  // ---- lock-on -----------------------------------------------------------------------------------
  setLock(e) { if (e !== this.lock && this.cam) this.cam.lockSide = 0; this.lock = e; this.lockLost = 0; this.lockHidden = 0; },   // a new target: the camera picks its side afresh
  addShake() {},   // no screen shake (Aleix, 2026-12-07): kept as a no-op for the effects that still call it
  // Lock-on looks through the simulated camera (`cam`: its position and aim at the last step), never the drawn one:
  // shake, camera-feel springs and the spectator view move only what is drawn and must not change who can be targeted.
  viewCam() {
    const v = this.simView || (this.simView = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, late.camera.near, late.camera.far)), c = this.cam;
    const fov = CONFIG.camera.fov + (c.fovAdd || 0);   // (pass 429) a tight fight's widening (placeBoom): what the player sees
    if (v.aspect !== late.camera.aspect || v.fov !== fov) { v.aspect = late.camera.aspect; v.fov = fov; v.updateProjectionMatrix(); }
    if (!v.position.equals(c.pos) || !this.simLook || !this.simLook.equals(c.look)) {
      v.position.copy(c.pos); v.lookAt(c.look); v.updateMatrixWorld();
      (this.simLook || (this.simLook = new THREE.Vector3())).copy(c.look);
    }
    return v;
  },
  inView(e) {
    const v = new THREE.Vector3(e.x, e.y + e.height * 0.5, e.z).project(this.viewCam());
    return v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 ? v : null;
  },
  // Where `e` stands round the player as the camera sees it: its angle (rad) from straight ahead, + to the right.
  screenAngle(e) {
    const c = this.cam, p = this.player, fx = c.look.x - c.pos.x, fz = c.look.z - c.pos.z, dx = e.x - p.x, dz = e.z - p.z;
    return Math.atan2(dx * -fz + dz * fx, dx * fx + dz * fz);
  },
  // Freeflow has no lock-on (pass 408, docs/combat-freeflow.md: "YES. Biggest change probably"): Q, Tab, the touch tap,
  // the pad's flick, the auto lock on a foe's first sight and the pick after a kill all went; the direction pushed picks
  // the foe a blow zips to (Player.zipTarget). What stays of `lock` is the boss the camera frames by itself: the nearest
  // boss in CONFIG.lock.range that has turned on the player, held until it falls, sleeps, goes out of breakRange or
  // behind a closed gate. Ordinary foes never take it.
  // A look by hand (the mouse, the right stick: handLook) lets the frame go for the rest of that fight (`bossLocked`).
  updateLock(dt) {
    this.lookPush = (this.lookPush || 0) * Math.exp(-CONFIG.mouse.unlockFade * dt);   // (pass 410) only a deliberate look lets a lock go (handLook)
    const p = this.player, t = this.lock;
    if (t && (!t.alive() || !t.awake() || !p.alive() || closedGateBetween(p, t) || Math.hypot(t.x - p.x, t.z - p.z) > trackingRange(CONFIG.lock.breakRange))) this.setLock(null);
    if (this.lock || !p.alive()) return;
    let best = null;
    for (const c of findEnemies(p, this.enemies, { range: trackingRange(CONFIG.lock.range) })) if (c.e.isBoss() && !c.e.bossLocked && c.e.fightingPlayer() && (!best || c.d < best.d)) best = c;
    if (best) { best.e.bossLocked = true; this.setLock(best.e); events.emit('lock', { auto: true }); }
  },

  // ---- camera ----------------------------------------------------------------------------------
  // HUD/camera target: the locked target, else the closest awake enemy within range
  // (the arena duel always shows its opponent).
  target() {
    if (this.lock) return this.lock;
    if (this.kind === 'arena' && !this.duelPartners.length) return this.duel;
    let best = null;
    for (const c of findEnemies(this.player, this.enemies, { range: CONFIG.level.targetRange, deadFor: CONFIG.fx.deadTargetTime }))
      if (!best || c.d < best.d) best = c;
    if (!best && this.kind === 'arena') return this.enemies.find(e => e.alive()) || this.duel;   // a group: a survivor across the arena
    return best ? best.e : null;
  },

  // Movement input: relative to the target when locked on, otherwise to the camera's heading.
  // Keys give full speed; the gamepad's left stick and the touch stick are analog (length 0..1), so a slight tilt walks slowly.
  moveInput() {
    let ix = (late.input.isHeld('right') ? 1 : 0) - (late.input.isHeld('left') ? 1 : 0);
    let iy = (late.input.isHeld('up') ? 1 : 0) - (late.input.isHeld('down') ? 1 : 0), mag = 1;
    const quad = (a, b) => (a > 0) - (a < 0) + 3 * ((b > 0) - (b < 0));
    let held = quad(ix, iy);   // the keys as pressed (not as eased), for the view they keep (below)
    const kx = ix;   // the keys' own sideways push, for the sidestep (below)
    const ks = this.keySteer || (this.keySteer = { a: null, idle: 0 });
    if (late.input.peek('roll') || late.input.peek('light') || late.input.peek('heavy')) ks.a = null;   // a dash or a blow goes where the keys say now (review)
    const keys = steerKeys(ks, ix, iy, CONFIG.step);   // eased, not snapped
    if (keys) { ix = keys.x; iy = keys.y; }
    if (!ix && !iy) { ix = late.gamepad.move.x; iy = late.gamepad.move.y; mag = Math.min(1, Math.hypot(ix, iy)); }
    if (!ix && !iy && typeof late.touch !== 'undefined') { ix = late.touch.move.x; iy = late.touch.move.y; mag = Math.min(1, Math.hypot(ix, iy)); }   // the touch stick (js/touch.js)
    if (!keys) held = quad(ix, iy);
    // (pass 412, docs/combat-freeflow.md "Camera", Aleix: "I also don't like how the current camera always tends to turn as
    // soon as you move left, even if you wanted to keep looking straight") A sideways push (A or D, alone or with W or S; a
    // stick pushed `lateral` or more of its way across) is a sidestep for its first `hold` s: he steps sideways still facing
    // on (`side`, Player's walk keeps his facing) and the camera holds (followRun). Held longer it is a run: he turns, and
    // the camera swings round behind him, slowly. A boss framed (`lock`) strafes as before.
    // A stick turned across while it already pushes (steering a run) is a turn, not a sidestep: only one pushed from rest is.
    const SS = CONFIG.camera.sidestep, lat = keys ? Math.sign(kx) : (Math.abs(ix) >= SS.lateral * Math.hypot(ix, iy) ? Math.sign(ix) : 0);
    if (lat !== this.sideDir) { this.sideT = !keys && this.sideDir === 0 && this.pushed ? SS.hold : 0; this.sideDir = lat; } else if (lat) this.sideT += CONFIG.step;
    this.pushed = !!(ix || iy);
    this.sidestep = !!lat && this.sideT < SS.hold && !this.lock;
    if (!ix && !iy) { this.moveHeld = 0; return { x: 0, z: 0, has: false }; }
    // Up on the stick is up the screen, locked on too (pass 305, Aleix: "a weird camera/movement combo ... makes every
    // single aspect of the game frustrating"): it went along the player-target line while the lock-on camera stands
    // `CONFIG.lock.side` rad off it (pass 188), so every press went 30 degrees off where the screen said. The locked view
    // looks between player and target, so pushing up still closes on him; left and right stay square to the line, so a
    // held strafe still circles him (review).
    const p = this.player, c = this.cam, vx = c.look ? c.look.x - c.pos.x : 0, vz = c.look ? c.look.z - c.pos.z : 0;
    // Unlocked, a held direction keeps the view it was pressed in (pass 305, pass 304's lead: holding right curved the
    // path 190 degrees in 3 s, as the camera swung behind the new facing and turned "right" with it, a spiral). A new
    // direction, or turning the view by mouse or stick, takes the view afresh.
    if (held !== this.moveHeld || this.lookMoved || this.moveYaw === undefined) { this.moveHeld = held; this.moveYaw = c.yaw; }
    this.lookMoved = false;
    const yaw = this.lock && Math.hypot(vx, vz) > 0.1 ? Math.atan2(vx, vz) : this.moveYaw;
    const side = this.lock ? Math.atan2(this.lock.x - p.x, this.lock.z - p.z) : yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), sx = Math.sin(side), sz = Math.cos(side);
    const x = fx * iy - sz * ix, z = fz * iy + sx * ix, l = Math.hypot(x, z);
    if (!(l > 1e-6)) return { x: 0, z: 0, has: false };
    return { x: x / l * mag, z: z / l * mag, has: true, side: this.sidestep };
  },

  // (pass 410, docs/combat-freeflow.md "Inputs": no lock-on keys) Looking round by hand takes the camera: a lock (a foe's
  // first sight, a boss fight's) lets go once the mouse has moved `M.unlock` px, or the right stick is pushed past
  // `CONFIG.gamepad.unlock`, as Q's letting go did (no automatic pick after it).
  handLook(amount, limit) {
    if (!this.lock) { this.lookPush = 0; return true; }
    if ((this.lookPush = (this.lookPush || 0) + amount) < limit) return false;
    this.setLock(null); this.retarget = false; this.lookPush = 0;
    return true;
  },
  mouseLook(dx, dy) {
    if (this.mode !== 'play' || !this.handLook(Math.abs(dx) + Math.abs(dy), CONFIG.mouse.unlock)) return;
    const M = CONFIG.mouse, s = late.settings.sensitivity;
    this.cam.yaw -= dx * M.yawPerPx * s; if (dx) this.lookMoved = true;
    this.cam.pitch = clamp(this.cam.pitch + dy * M.pitchPerPx * s * (late.settings.invert ? -1 : 1), M.pitchMin, M.pitchMax);
    this.mouseHold = M.holdTime;
  },

  // (pass 325, Aleix: "the game is meant to be played with 2 hands on the keyboard") The camera key, each step, unlocked
  // (a boss framed frames the fight itself): I (pad R3) swings it round behind the player's facing on a critically damped
  // spring, holding the auto swing off for a moment, as the mouse does. (pass 412, docs/combat-freeflow.md "Inputs": U and
  // O, the keys that turned it, went; the camera turns itself, and the mouse or the right stick turn it by hand.)
  keyLook(dt) {
    const K = CONFIG.camera.keys, c = this.cam;
    if (!this.lock && late.input.consume('recenter')) { c.recenter = true; c.recV = 0; }
    if (c.recenter && this.lock) c.recenter = false;
    if (c.recenter) {
      const w = K.recenter, err = angDiff(this.player.yaw, c.yaw);
      c.recV += (w * w * err - 2 * w * c.recV) * dt; c.yaw += c.recV * dt; this.lookMoved = true; this.mouseHold = Math.max(this.mouseHold, K.hold);
      if (Math.abs(err) < 0.01 && Math.abs(c.recV) < 0.05) c.recenter = false;
    }
  },
  // After a won fight (js/game-level.js, a zone's gate opening) or a scene with a goal (js/story-cutscene.js): the camera
  // turns to the way on and holds there softly (followRun) (pass 361, Aleix: "After clearing a zone, it always gets stuck
  // looking backwards, and doesn't let me advance").
  faceWay(w) { if (w && this.cam) this.cam.wayOn = { x: w.x, z: w.z, t: CONFIG.camera.follow.way.hold, toward: 0, off: 0 }; },
  // (pass 392, Aleix: "Kind of lock the camera into that when the player gets close, just like games do it, and then, once
  // the player moves that way, unlock its subtle lock") A level's `sights` (the boat, her gangway, a helm): come within one's
  // `r` m and stop there `still` s, out of a fight and unlocked, and the camera turns to it gently and holds there while he
  // stands or looks about (followRun, `follow.sight`); the next key takes that view, so forward walks to it; walking on
  // toward it, or away, lets it go. Never while he runs (pass 392's first try turned it mid-run toward Gull Rock's gangway,
  // and a tap took that view: he ran up the gangway with the boom crushed on his back). Each holds once until he has left
  // its `r` (times `rearm`), so it never pins the camera to a spot he lingers at.
  nearSight(speed, dt) {
    const S = this.level && this.level.sights, c = this.cam, p = this.player, F = CONFIG.camera.follow;
    if (!S || !S.length) return;
    const used = c.sightsUsed || (c.sightsUsed = new Set());
    for (const s of S) if (used.has(s) && Math.hypot(s.x - p.x, s.z - p.z) > s.r * F.sight.rearm) used.delete(s);
    c.stillT = speed <= F.minSpeed && p.grounded ? (c.stillT || 0) + dt : 0;
    if (c.wayOn || this.lock || this.mouseHold > 0 || c.recenter || !p.alive() || c.stillT < F.sight.still) return;
    for (const { e } of findEnemies(p, this.enemies, { range: CONFIG.camera.group.range })) if (e.fightingPlayer()) return;   // a fight is the lock's, not a sight's
    let best = null, bd = Infinity;   // the nearest (aboard, her wheel before the gangway he came up)
    for (const s of S) {
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (!used.has(s) && d <= s.r && d >= F.sight.near && d < bd) { best = s; bd = d; }
    }
    if (!best || Math.abs(angDiff(Math.atan2(best.x - p.x, best.z - p.z), c.yaw)) < F.sight.min) return;
    used.add(best); c.wayOn = { x: best.x, z: best.z, t: F.sight.hold, toward: 0, off: 0, sight: true };
  },
  // Right stick (x, y in -1..1, y down), once per rendered frame: turns the camera like the mouse.
  stickLook(x, y, dt) {
    if (this.mode !== 'play' || !this.handLook(Math.hypot(x, y) >= CONFIG.gamepad.unlock ? 1 : 0, 1)) return;
    const G = CONFIG.gamepad, M = CONFIG.mouse, s = late.settings.sensitivity / 5;
    this.cam.yaw -= x * G.lookYaw * s * dt; if (x) this.lookMoved = true;
    this.cam.pitch = clamp(this.cam.pitch + y * G.lookPitch * s * dt * (late.settings.invert ? -1 : 1), M.pitchMin, M.pitchMax);
    this.mouseHold = M.holdTime;
  },

  // Room levels: the fraction (0..1) of the segment from (x, y, z) by (dx, dy, dz) that stays clear of walls,
  // pillars, ledges, floors, roofs and closed gates (rails are low enough to look over). Props count with a smaller
  // margin (`propMargin`), so a low one (a cart, a well) right behind the player never snaps the camera onto the
  // player's head, yet the camera never stands so close to one that its near plane cuts it open (pass 268).
  // (pass 343) A rail counts too, at its drawn height (`railTop` m over its box: the posts, the rope, the stone's cap) and
  // with no margin: the camera looks over a rail from above, as before, but never stands below one beside a gangway or a
  // stair with the rail between it and the player (it hid him for 6 steps on Brann's gangway, and a scene glided from there).
  // (pass 450, "Calm in combat") `thin` (m): a solid the line passes clean through in less than that (a crane's leg, a post)
  // is let be, as Arkham lets a pillar pass in front: in a fight the boom closing in for it, or cutting in one step past
  // it, moved the camera metres in a step (tools/crowd-camera.cjs calm, the quay's crane). One the line ends in counts.
  boomFit(x, y, z, dx, dy, dz, hard, thin = 0) {
    const m = hard ?? CONFIG.camera.wallMargin, pm = hard ?? CONFIG.camera.propMargin, R = RAIL_BOX, lift = CONFIG.camera.railTop;
    let f = 1;
    const L = thin > 0 ? Math.hypot(dx, dy, dz) : 0;
    for (const s of world.solids) {
      if (!s.low) {
        const sm = s.kind === 'prop' ? pm : m, a = segBox3(x, y, z, dx, dy, dz, s, sm);
        if (a >= f) continue;
        // (pass 462) continuous, not a switch: a run of `thin` m or less is let be, one of `thin * 1.5` m or more counts in full,
        // and between the two the solid's share eases from nothing to its own (the 4.6 m boom cut at the old threshold)
        let fa = a;
        if (thin > 0 && a > 0) { const b = segBox3(x + dx, y + dy, z + dz, -dx, -dy, -dz, s, sm); if (b > 0 && b < 1) fa = 1 - (1 - a) * clamp(((1 - b - a) * L - thin) / (thin * 0.5), 0, 1); }
        if (fa < f) f = fa;
      }
      else if (s.kind === 'rail') { R.x0 = s.x0; R.x1 = s.x1; R.z0 = s.z0; R.z1 = s.z1; R.y0 = s.y0; R.y1 = s.y1 + lift; R.ob = s.ob; R.poly = s.poly; f = Math.min(f, segBox3(x, y, z, dx, dy, dz, R, 0)); }
    }
    for (const s of world.slabs) f = Math.min(f, segBox3(x, y, z, dx, dy, dz, s, m));
    for (const g of world.gates) if (!g.open) f = Math.min(f, segBox3(x, y, z, dx, dy, dz, g.box, m));
    return f;
  },
  // (pass 450, Aleix: Brann's weapon glow, the boss's only signal, off the top of the frame) The highest point of a boss's
  // drawn weapon now (m, world): each weapon mesh's few farthest points in its bind pose (along the axes and the
  // diagonals, found once), carried through its bones. -Infinity with no weapon drawn (the server's simulation has none).
  weaponTop(t) {
    const r = t.rig;
    let top = -Infinity;
    if (!r || !r.weaponMeshes) return top;
    const v = this._wv || (this._wv = new THREE.Vector3());
    for (const m of r.weaponMeshes) {
      if (!m.visible || !m.isSkinnedMesh) continue;
      const P = m.geometry.attributes.position;
      if (!m.userData.tipIx) {
        const D = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]], ix = new Set();
        for (const d of D) { let lo = 0, hi = 0, a = Infinity, b = -Infinity;
          for (let i = 0; i < P.count; i++) { const q = P.getX(i) * d[0] + P.getY(i) * d[1] + P.getZ(i) * d[2]; if (q < a) { a = q; lo = i; } if (q > b) { b = q; hi = i; } }
          ix.add(lo); ix.add(hi); }
        m.userData.tipIx = [...ix];
      }
      for (const i of m.userData.tipIx) { v.fromBufferAttribute(P, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); if (v.y > top) top = v.y; }
    }
    return top;
  },
  // (pass 450) The boss the unlocked camera keeps whole: the nearest living boss fighting him within the lock's range.
  frameBoss() {
    const p = this.player, R = trackingRange(CONFIG.lock.range);
    let best = null, bd = Infinity;
    for (const e of this.enemies) {
      if (!e.alive() || !e.isBoss() || e.figure || !e.fightingPlayer() || !e.awake()) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < R && d < bd && !closedGateBetween(p, e)) { best = e; bd = d; }   // as the lock lets one go (updateLock)
    }
    return best;
  },
  // The camera is the new core's (src/systems/camera/rig.ts, through src/legacy/camera-bridge.ts); the boss battle keeps its own view.
  updateCamera(dt, snap) {
    if (this.kind === 'bossBattle') { this.cam.fovAdd = 0; late.bossBattle.updateCamera(this, dt, snap); return; }
    ArenaCamera.updateCamera(this, dt, snap);
  },
});

late.register({ get RAIL_BOX() { return RAIL_BOX; } });
export { RAIL_BOX };
