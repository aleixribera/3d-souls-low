'use strict';
// ============================================================================
// 11b. Game: the boss in frame and camera
// ============================================================================
// The boss the camera frames, movement input relative to the camera, and the chase camera of the fixed step (`Game.cam`).
// Methods of `Game` (js/game.js). The drawn camera (shake, camera feel) is set in Game.render, never here.
const RAIL_BOX = { x0: 0, x1: 0, z0: 0, z1: 0, y0: 0, y1: 0, ob: null, poly: null };   // boomFit's rail, raised (no allocation)
Object.assign(Game, {
  // ---- lock-on -----------------------------------------------------------------------------------
  setLock(e) { if (e !== this.lock && this.cam) this.cam.lockSide = 0; this.lock = e; this.lockLost = 0; this.lockHidden = 0; },   // a new target: the camera picks its side afresh
  addShake(time, amp) {
    const k = cameraScale();   // the Camera motion option's share: a smaller option is a smaller shake, none at 0
    if (k <= 0) return;
    amp *= k;
    if (amp * time < this.shakeAmp * this.shake) return;   // keep the stronger shake
    this.shake = this.shakeDur = time; this.shakeAmp = amp;
  },
  // Lock-on looks through the simulated camera (`cam`: its position and aim at the last step), never the drawn one:
  // shake, camera-feel springs and the spectator view move only what is drawn and must not change who can be targeted.
  viewCam() {
    const v = this.simView || (this.simView = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, camera.near, camera.far)), c = this.cam;
    const fov = CONFIG.camera.fov + (c.fovAdd || 0);   // (pass 429) a tight fight's widening (placeBoom): what the player sees
    if (v.aspect !== camera.aspect || v.fov !== fov) { v.aspect = camera.aspect; v.fov = fov; v.updateProjectionMatrix(); }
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
    let ix = (input.isHeld('right') ? 1 : 0) - (input.isHeld('left') ? 1 : 0);
    let iy = (input.isHeld('up') ? 1 : 0) - (input.isHeld('down') ? 1 : 0), mag = 1;
    const quad = (a, b) => (a > 0) - (a < 0) + 3 * ((b > 0) - (b < 0));
    let held = quad(ix, iy);   // the keys as pressed (not as eased), for the view they keep (below)
    const kx = ix;   // the keys' own sideways push, for the sidestep (below)
    const ks = this.keySteer || (this.keySteer = { a: null, idle: 0 });
    if (input.peek('roll') || input.peek('light') || input.peek('heavy')) ks.a = null;   // a dash or a blow goes where the keys say now (review)
    const keys = steerKeys(ks, ix, iy, CONFIG.step);   // eased, not snapped
    if (keys) { ix = keys.x; iy = keys.y; }
    if (!ix && !iy) { ix = gamepad.move.x; iy = gamepad.move.y; mag = Math.min(1, Math.hypot(ix, iy)); }
    if (!ix && !iy && typeof touch !== 'undefined') { ix = touch.move.x; iy = touch.move.y; mag = Math.min(1, Math.hypot(ix, iy)); }   // the touch stick (js/touch.js)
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
    const M = CONFIG.mouse, s = settings.sensitivity;
    this.cam.yaw -= dx * M.yawPerPx * s; if (dx) this.lookMoved = true;
    this.cam.pitch = clamp(this.cam.pitch + dy * M.pitchPerPx * s * (settings.invert ? -1 : 1), M.pitchMin, M.pitchMax);
    this.mouseHold = M.holdTime;
  },

  // (pass 325, Aleix: "the game is meant to be played with 2 hands on the keyboard") The camera key, each step, unlocked
  // (a boss framed frames the fight itself): I (pad R3) swings it round behind the player's facing on a critically damped
  // spring, holding the auto swing off for a moment, as the mouse does. (pass 412, docs/combat-freeflow.md "Inputs": U and
  // O, the keys that turned it, went; the camera turns itself, and the mouse or the right stick turn it by hand.)
  keyLook(dt) {
    const K = CONFIG.camera.keys, c = this.cam;
    if (!this.lock && input.consume('recenter')) { c.recenter = true; c.recV = 0; }
    if (c.recenter && this.lock) c.recenter = false;
    if (c.recenter) {
      const w = K.recenter, err = angDiff(this.player.yaw, c.yaw);
      c.recV += (w * w * err - 2 * w * c.recV) * dt; c.yaw += c.recV * dt; this.lookMoved = true; this.mouseHold = Math.max(this.mouseHold, K.hold);
      if (Math.abs(err) < 0.01 && Math.abs(c.recV) < 0.05) c.recenter = false;
    }
  },
  // (pass 361, Aleix's third play: "I keep walking in the opposite direction of the camera and it doesn't move", "I am
  // running laterally, and the camera doesn't straighten up", "The mouse is meant to never be used, so the player will
  // never rotate the camera by themselves"; docs/camera.md) Unlocked, each step: the camera turns itself to sit behind
  // where the player runs, at any heading, as the free cameras of the great third-person action games do. It aims at the run's heading
  // smoothed over `follow.heading` s, so a quick tap barely moves it and a held run turns it all the way; its turn speed
  // springs toward a rate that grows with how far off it is (capped, and its change capped), so it never whips round.
  // The run is unchanged by it: a held direction keeps the view it was pressed in (moveInput), so a held S or D runs
  // straight on while the camera comes round behind. After a won fight (faceWay) it turns to the way on instead, and the
  // held keys take the view as it turns (as U and O do), so the player walks on with nothing but forward.
  followRun(dt, snap, moving, dist, head) {
    const F = CONFIG.camera.follow, c = this.cam, p = this.player, speed = Math.hypot(p.vx, p.vz);
    if (snap) return;
    this.nearSight(speed, dt);
    // the run's heading, smoothed; standing still it settles back on the view, so the next run starts from there
    const h = speed > F.minSpeed ? Math.atan2(p.vx, p.vz) : c.yaw;
    c.runYaw = c.runYaw === undefined ? c.yaw : c.runYaw + angDiff(h, c.runYaw) * (1 - Math.exp(-dt / F.heading));
    c.runT = speed > F.minSpeed ? (c.runT || 0) + dt : 0;   // how long he has run: the follow eases in over `start` s, so a tap from still barely turns it
    // (pass 412) a sidestep (moveInput) is not a run: the camera holds, and a run that grows out of it eases in afresh
    if (this.sidestep) { c.runYaw = c.yaw; c.runT = 0; }
    // (pass 412, docs/combat-freeflow.md "Camera": "In a fight it frames the crowd and never chases the player's facing")
    // foes fighting him in reach, unlocked: frameFight turns the camera, the follow and the settle rest
    const fight = c.fightN > 0 && !this.lock;
    // (pass 429) a fight drops a way turn still holding: a lock on a living foe dropped it (pass 361), and freeflow has no
    // lock, so after the beach's fight the hold toward the quay pulled the view off the quay's crowd for its whole `hold`,
    // into the wall behind him against clearView's swing off it (tools/crowd-camera.cjs: the two turns cancelling, the
    // boom crushed on his back and the Anchor Hauler striking from off screen)
    // (review 429) asked of the foes now, not of last step's fightN: the step the last foe dies, faceWay sets the hold
    if (c.wayOn && !this.lock && c.fightN > 0) { const R = CONFIG.camera.group.range;
      for (const e of this.enemies) if (e.fightingPlayer() && !e.figure && Math.hypot(e.x - p.x, e.z - p.z) <= R) { c.wayOn = null; break; } }
    let want = 0, accel = F.accel, respond = F.respond;
    const way = c.wayOn;
    if (way && (way.t -= dt) > 0 && this.mouseHold <= 0 && !c.recenter && p.alive()) {
      // (Aleix: "after fights/events, the camera should stay kind of locked to the point of interest or direction forward
      // ... once the player moves that way, unlock its subtle lock") a soft hold: it turns to the way on and stays there
      // while he stands or turns; it lets go into the follow once he has run toward it for `release` s, or away from it
      // for `away` s (his own choice), or at once on a lock, U, O, I or the mouse.
      // (pass 392) a sight's hold (nearSight) is the same, gentler and slower
      const Wy = way.sight ? F.sight : F.way, dir = Math.atan2(way.x - p.x, way.z - p.z), off = angDiff(dir, c.yaw);
      want = Math.sign(off) * Wy.rate * Math.min(1, Math.abs(off) / Wy.full); accel = Wy.accel; respond = Wy.respond;
      if (Math.abs(off) > Wy.steer) this.lookMoved = true;   // while it turns, a held key takes the view: forward walks the way on
      if (speed > F.minSpeed) {
        if (Math.abs(angDiff(Math.atan2(p.vx, p.vz), dir)) < Wy.along) { way.toward += dt; way.off = 0; } else { way.off += dt; way.toward = 0; }
      } else way.toward = way.off = 0;
      if (way.toward > Wy.release || way.off > Wy.away) c.wayOn = null;   // he goes on (or his own way): the follow takes over
      c.runYaw = undefined; c.runT = 0;   // the follow starts afresh, eased in, from the run that comes after
      c.settleOn = false; c.settleFace = p.yaw;   // (pass 406) a hold that runs out leaves the view where it held, until he moves or turns
    } else {
      if (way) c.wayOn = null;
      // (pass 406, Aleix: "it should straighten to where the character is looking as well") standing, the camera settles behind
      // where he faces: after a run (a sideways one leaves it short of behind him), a turn on the spot, a blow that turned him.
      // Armed by a run or a turn of his; a camera key disarms it, so a look round with U or O is kept until he moves.
      // A foe swinging at him (a tutorial dummy's blow to block, parry or dash into) comes first: the view turns to it.
      // It stays on that foe `threat.hold` s past its last swing, so the view never swings back and forth between blows.
      const S = F.settle, still = speed <= F.minSpeed && p.grounded && p.alive(), seen = still ? this.swingAtPlayer(S.threat) : null;
      if (seen) { c.threatE = seen; c.threatT = S.threat.hold; } else c.threatT = (c.threatT || 0) - dt;
      if (!still || !c.threatE || c.threatT <= 0 || !c.threatE.alive()) c.threatE = null;
      const threat = c.threatE;
      // the attacker set off his shoulder (`threat.side` rad, on the side the view already leans), never hidden behind his body
      let goal = p.yaw;
      if (threat) { const to = Math.atan2(threat.x - p.x, threat.z - p.z); goal = to + (angDiff(c.yaw, to) < 0 ? -1 : 1) * S.threat.side; }
      if (this.mouseHold > 0 || c.recenter) { c.settleOn = false; c.settleFace = goal; }
      else if (!still || Math.abs(angDiff(goal, c.settleFace ?? goal)) > S.turn) { c.settleOn = true; c.settleFace = goal; }
      c.settleT = still ? (c.settleT || 0) + dt : 0;
      const settling = still && !fight && c.settleOn && c.settleT >= S.delay && !this.sightDue();   // a sight about to hold wins: no swing one way, then back
      if (!settling) c.settleDir = 0;
      if (settling) {
        const off = angDiff(goal, c.yaw), a = Math.abs(off);
        const dir = a > F.back && c.settleDir ? c.settleDir : Math.sign(off);   // near 180 degrees it keeps its side, as the follow does
        c.settleDir = dir;
        if (a > S.dead) { want = dir * S.rate * Math.min(1, a / S.full); want *= this.wallYield(want, dist, head); }
        else if (Math.abs(c.followV || 0) < 0.05) { c.settleOn = false; c.settleFace = goal; }   // settled: rests until he moves or turns again
        accel = S.accel; respond = S.respond;
      } else if (this.mouseHold <= 0 && moving > 0 && c.runYaw !== undefined && !fight) {
        const off = angDiff(c.runYaw, c.yaw), a = Math.abs(off);
        // straight back at the camera, the turn keeps the side it began on (never a flip at 180 degrees)
        const dir = a > F.back && c.followDir ? c.followDir : Math.sign(off);
        c.followDir = dir;
        want = dir * F.rate * Math.min(1, Math.max(0, a - F.dead) / (F.full - F.dead)) * moving * ease(c.runT / F.start);
        want *= this.wallYield(want, dist, head);
      }
    }
    const v = c.followV || 0;
    c.followV = v + clamp((want - v) * respond, -accel, accel) * dt;
    if (Math.abs(c.followV) < 1e-4 && !want) c.followV = 0;
    c.yaw += c.followV * dt;
  },
  // After a won fight (js/game-level.js, a zone's gate opening) or a scene with a goal (js/story-cutscene.js): the camera
  // turns to the way on and holds there softly (followRun) (pass 361, Aleix: "After clearing a zone, it always gets stuck
  // looking backwards, and doesn't let me advance").
  faceWay(w) { if (w && this.cam) this.cam.wayOn = { x: w.x, z: w.z, t: CONFIG.camera.follow.way.hold, toward: 0, off: 0 }; },
  // (pass 406) The nearest foe within `range` m winding up or striking at the player (its facing within `cone` rad of him), or null.
  swingAtPlayer(T) {
    const p = this.player; let best = null, bd = T.range;
    for (const e of this.enemies) {
      if (!e.alive() || (e.state !== ES.WINDUP && e.state !== ES.ACTIVE)) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < bd && Math.abs(angDiff(Math.atan2(p.x - e.x, p.z - e.z), e.yaw)) < T.cone) { best = e; bd = d; }
    }
    return best;
  },
  // (pass 406) a sight nearSight will hold once he has stood its `still` s: the settle waits for it
  sightDue() {
    const S = this.level && this.level.sights, c = this.cam, p = this.player, F = CONFIG.camera.follow.sight;
    if (!S || !S.length || this.lock) return false;
    for (const s of S) {
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if ((!c.sightsUsed || !c.sightsUsed.has(s)) && d <= s.r && d >= F.near && Math.abs(angDiff(Math.atan2(s.x - p.x, s.z - p.z), c.yaw)) >= F.min) return true;
    }
    return false;
  },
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
  // (pass 392) The share (0..1) of a free turn the camera takes toward a wall: turning would carry the boom into one (its
  // fit `wall.probe` rad on lower than here, and under `wall.high`), it slows, and stops by `wall.low`. Pass 361's follow
  // swung the camera behind a sideways run on Corvel's pier stair and its beach wall straight into them, against
  // clearView's swing off them: the wall hid him 3 -> 8 steps and cut the view 5 -> 10 (tools/camera-walk.cjs).
  wallYield(want, dist, head) {
    if (!want || !world.solids || !dist) return 1;
    const Y = CONFIG.camera.follow.wall, c = this.cam, p = this.player;
    const fit = yaw => {   // walls, ledges, roofs and closed gates only: the boom rises over a prop (placeBoom's lift), so a cart or a well never stops it
      const dx = -Math.sin(yaw) * dist, dz = -Math.cos(yaw) * dist, m = CONFIG.camera.wallMargin;
      let f = 1;
      for (const s of world.solids) if (!s.low && s.kind !== 'prop') f = Math.min(f, segBox3(p.x, head, p.z, dx, 0, dz, s, m));
      for (const s of world.slabs) f = Math.min(f, segBox3(p.x, head, p.z, dx, 0, dz, s, m));
      for (const g of world.gates) if (!g.open) f = Math.min(f, segBox3(p.x, head, p.z, dx, 0, dz, g.box, m));
      return Math.max(0, f);
    };
    const ahead = fit(c.yaw + Math.sign(want) * Y.probe);
    if (ahead >= Y.high) return 1;
    const here = fit(c.yaw);
    if (ahead >= here) return 1;
    return clamp((ahead - Y.low) / (Y.high - Y.low), 0, 1);
  },
  // Right stick (x, y in -1..1, y down), once per rendered frame: turns the camera like the mouse.
  stickLook(x, y, dt) {
    if (this.mode !== 'play' || !this.handLook(Math.hypot(x, y) >= CONFIG.gamepad.unlock ? 1 : 0, 1)) return;
    const G = CONFIG.gamepad, M = CONFIG.mouse, s = settings.sensitivity / 5;
    this.cam.yaw -= x * G.lookYaw * s * dt; if (x) this.lookMoved = true;
    this.cam.pitch = clamp(this.cam.pitch + y * G.lookPitch * s * dt * (settings.invert ? -1 : 1), M.pitchMin, M.pitchMax);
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
  // (pass 429, Aleix's crowd camera in tight spots) Backed into a wall or a corner in a fight (Corvel's quay, the market's
  // walls), the boom crushed onto his back and the foes beside him, and one winding up between him and the wall, stood out
  // of a frame a few metres across: frameFight's framing (measured from the boom it wanted) and clearView's swing off the
  // wall pulled against each other. While the boom here fits under `below` of its length (eased in as `tightA`), this
  // takes the turn: of the headings within `n` x `step` rad either way it turns toward the one whose camera, where its boom
  // really fits, holds the most of the fight in frame (a foe winding up or striking counts `strike`, the boom's share
  // `boom`, each rad of turn costs `turn`), at most `rate` rad/s, eased at the framing's own rate. A foe pinning him to a
  // wall is seen from along it.
  tightFrame(dt, dist, boomAt) {
    const S = CONFIG.camera.group.tight.search, G = CONFIG.camera.group, c = this.cam, p = this.player;
    const on = c.fightN > 0 && this.mouseHold <= 0 && !c.recenter && p.alive() ? clamp((S.below - boomAt(c.yaw)) / S.below * 2, 0, 1) : 0;
    c.tightA = (c.tightA || 0) + (on - (c.tightA || 0)) * (1 - Math.exp(-S.ease * dt));
    // the hand takes the camera at once (review 429): while the mouse or stick holds it, no turn is left to run on (pass 471b: a
    // pad rest drifted 1.9 rad). Otherwise (pass 462c) a boom freed or a recenter runs its turn out at the framing's own rate
    if (this.mouseHold > 0) { c.tightV = 0; return; }
    if (c.tightA < 0.01 || c.recenter) {
      c.tightT = c.yaw; c.tightV = (c.tightV || 0) * Math.exp(-G.turnEase * dt);
      if (Math.abs(c.tightV) < 1e-4) c.tightV = 0;
      c.yaw += c.tightV * dt; return;
    }
    const half = Math.atan(Math.tan((CONFIG.camera.fov + (c.fovAdd || 0)) * Math.PI / 360) * camera.aspect) * G.edge;   // the sim's own frame, not the drawn one's feel kicks
    let best = c.yaw, bestScore = -Infinity;
    for (let k = -S.n; k <= S.n; k++) {
      const y = c.yaw + k * S.step, fx = Math.sin(y), fz = Math.cos(y), t = boomAt(y), L = Math.max(0.3, dist * t), cx = p.x - fx * L, cz = p.z - fz * L;
      let score = t * S.boom - Math.abs(k * S.step) * S.turn;
      for (const e of this.enemies) {
        if (!e.fightingPlayer() || e.figure || Math.hypot(e.x - p.x, e.z - p.z) > G.range) continue;
        const rx = e.x - cx, rz = e.z - cz, ahead = rx * fx + rz * fz;
        if (ahead > 0.5 && Math.abs(Math.atan2(rx * fz - rz * fx, ahead)) < half) score += e.state === ES.WINDUP || e.state === ES.ACTIVE ? S.strike : 1;
      }
      if (score > bestScore + 1e-6 || (Math.abs(score - bestScore) < 1e-6 && Math.abs(k) < Math.abs(angDiff(best, c.yaw)) / S.step)) { bestScore = score; best = y; }
    }
    // (pass 462c) the heading it steers to is smoothed (`soft`, 1/s): when two headings trade the lead, the argmax flipped
    // and the turn's target jumped by a whole `step`; now the target glides there, and the turn follows it
    if (c.tightT === undefined) c.tightT = c.yaw;
    c.tightT += angDiff(best, c.tightT) * (1 - Math.exp(-S.soft * dt));
    const want = clamp(angDiff(c.tightT, c.yaw) * G.gain, -S.rate, S.rate) * c.tightA;
    c.tightV = (c.tightV || 0) + clamp((want - (c.tightV || 0)) * (1 - Math.exp(-G.turnEase * dt)), -CONFIG.camera.clear.accel * dt, CONFIG.camera.clear.accel * dt);
    c.yaw += c.tightV * dt;
  },
  // (pass 227) Keep the player in view: the camera swings round, toward the clear side, while a big body (a boss) stands
  // on the boom between it and the player, or a wall cuts the boom short (a reader saw the camera behind Aldric's
  // cloak, and pressed on the player's back at a wall). Unlocked it turns the yaw (`clear.rate` rad/s at full); locked,
  // it changes the side the lock rests on (CONFIG.lock.side), so the lock's own swing carries it there.
  clearView(dt, dist, boomAt) {
    const C = CONFIG.camera.clear, c = this.cam, p = this.player, lock = this.lock;
    if (!lock && this.mouseHold > 0) { c.clearV = 0; return; }   // the player is turning it: theirs
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), t = boomAt(c.yaw), reach = dist * t;
    let push = 0;
    for (const e of this.enemies) {
      // (pass 450, "Calm in combat") only a boss's body swings the camera off: an ordinary foe tall enough (a Hauler, a
      // Brute) crossing the boom mid-fight swung it round with every step he took; he is drawn see-through instead (js/foe-fade.js)
      if (e === lock || !e.alive() || e.height < C.minHeight || !e.isBoss()) continue;
      const rx = e.x - p.x, rz = e.z - p.z, back = -(rx * fx + rz * fz), lat = rx * fz - rz * fx, r = (e.bodyRadius ?? e.radius) + C.margin;
      if (back > 0 && back < reach + r && Math.abs(lat) < r) push += (lat >= 0 ? 1 : -1) * (1 - 0.5 * Math.abs(lat) / r);
    }
    if (lock) {   // a body: the other side; a wall: the side whose boom fits further, by a clear margin (no flapping)
      const line = Math.atan2(lock.x - p.x, lock.z - p.z), side = Math.max(CONFIG.lock.side, Math.atan2(CONFIG.lock.shoulder, dist));   // the shoulder's side, as a probe
      let want = c.lockSide;
      if (Math.abs(push) > 0.3) want = push > 0 ? 1 : -1;
      else { const here = boomAt(line + c.lockSide * side); if (here < C.wall && boomAt(line - c.lockSide * side) > here + C.flip) want = -c.lockSide; }   // the shoulder's side against a wall
      if (want !== c.lockSide) { c.lockSide = want; c.sideHeld = C.hold; }   // held while the lock's swing carries it over the line
      return;
    }
    if (t < C.wall) {   // a wall: toward the side whose boom fits further (its back flat on one: either, the same each time)
      let l = 0, rgt = 0;
      for (let k = 1; k <= 3; k++) { l += boomAt(c.yaw - C.probe * k); rgt += boomAt(c.yaw + C.probe * k); }
      push += (rgt >= l ? 1 : -1) * (C.wall - t) / C.wall;
    }
    // (pass 325, "no harsh movements") the swing's speed eases toward the push, never a jump in turn rate as a wall comes in
    // (pass 421) and its change capped at `accel` rad/s2: a body crossing the boom's line in a crowd (a Dock Thug) flipped
    // the push from one side to the other, a near cut (tools/crowd-camera.cjs: 0.36 deg/step against a 0.3 bar)
    push *= 1 - (c.tightA || 0);   // (pass 429) crushed in a fight: tightFrame picks the side
    // (pass 462c) with nothing pushing, a tail under 1e-5 rad/s is zeroed (the dead band frameV has): the exponential ease
    // never reached 0, so a fight's tail (5e-6 rad/s) swung the next view's first steps off a plain tall foe (pass 450 test)
    const cv = push === 0 && Math.abs(c.clearV || 0) < 1e-5 ? 0 : c.clearV || 0;
    // (pass 450, "Calm in combat": never spin) in a fight it swings off a wall at `fightRate`: at `rate` the view spun round
    // the crowd at a sprint's pace in the market's corner (tools/crowd-camera.cjs calm)
    c.clearV = cv + clamp((clamp(push, -1, 1) * (c.fightN > 0 ? C.fightRate : C.rate) - cv) * (1 - Math.exp(-C.ease * dt)), -C.accel * dt, C.accel * dt);
    c.yaw += c.clearV * dt;
  },
  // (pass 450) in a fight (a crowd or a lock) the boom lets thin things on its line be (boomFit `thin`); out of one it
  // closes in for them as before (a corner walked round keeps him in sight, pass 278)
  fightThin() { return this.cam.fightN > 0 || this.lock ? CONFIG.camera.boom.thin : 0; },
  // A camera height at (x, z): above the floor there and under the roof (or walkway) over the player's head.
  camY(x, z, y, base) {
    const K = CONFIG.camera, floor = world.groundAt(x, z, y), ceil = world.ceilingAt(x, z, base + K.lookHeight);
    return Math.min(Math.max(y, (floor > -Infinity ? floor : base) + K.floor), ceil - K.ceilingMargin);
  },
  // (pass 278, Aleix: "Camera around corners gets cut and blocks visibility", "Downward stairs glitch the camera"; the
  // rules: docs/story/camera.md) Room levels: the camera on a boom from a pivot that trails the player's head (the
  // follow's lag lives in the pivot, so the camera always stands on the boom's own line and never cuts a corner the boom
  // clears). The boom's length eases in quickly and out slowly toward the share that fits (`fit`: the boom now, and
  // the boom from where the player will be `ahead` s on, so a corner coming pulls it in before it cuts the view); only
  // a wall closer than the hard margins (`hardMargin`, `hardFloor`) moves it at once. Its height eases toward the floor
  // and roof margins the same way (a step under it, or the stair head behind the player going down, lifts it smoothly).
  placeBoom(dt, snap, k, look, base, head, height, ox, oz, t) {
    const K = CONFIG.camera, B = K.boom, p = this.player, c = this.cam;
    const piv = c.pivot || (c.pivot = new THREE.Vector3());
    // the boom's length eases too (a lock taken or let go, a group's pull, a zone's view change it at once)
    const L0 = Math.hypot(ox, oz);
    if (snap || c.boom === undefined || c.len === undefined) { piv.set(p.x, head, p.z); c.boom = t; c.len = L0; }
    else { piv.x += (p.x - piv.x) * k; piv.z += (p.z - piv.z) * k; piv.y = head; c.len += (L0 - c.len) * k; }
    if (L0 > 1e-6) { ox *= c.len / L0; oz *= c.len / L0; }
    // the pivot stays where the player walked: drawn quickly (not at once: that was a jump past a rack's corner) to the
    // player while a wall or a prop stands between them
    if (!snap && this.boomFit(p.x, head, p.z, piv.x - p.x, 0, piv.z - p.z, B.hardMargin) < 1) {
      const q = 1 - Math.exp(-B.pivotRate * dt); piv.x += (p.x - piv.x) * q; piv.z += (p.z - piv.z) * q; }
    // over the clutter (Arkham, God of War): where the boom raised `lift` m fits clearly further (a cart, a rack, a
    // stall's roof behind the player), the camera rises over it and looks down, eased, rather than closing on his back
    const ax = p.vx * B.ahead, az = p.vz * B.ahead, reach = ax || az ? this.boomFit(p.x, head, p.z, ax, 0, az, B.hardMargin) : 0;
    const low = Math.min(t, this.boomShare(piv.x, piv.z, height, ox, oz, head, base, ax, az, reach)),
      high = low < 0.95 ? this.boomShare(piv.x, piv.z, height + B.lift, ox, oz, head, base, ax, az, reach) : low;
    const lifted = high > low + B.liftGain, want = lifted ? high : low;
    c.lift = snap || c.lift === undefined ? (lifted ? B.lift : 0) : c.lift + ((lifted ? B.lift : 0) - c.lift) * (1 - Math.exp(-B.heightRate * dt));
    // (pass 325, Aleix: "no harsh movements") a critically damped spring, not an exponential: a wall coming into the boom
    // starts the pull-in gently instead of with a jump in speed (the hard limit below still holds the camera off walls)
    // (pass 404) what it wants moves at most `slew` shares a second: a shelf coming behind the camera on a stair (Mosshorn's
    // root slide) dropped it by half the boom in one step, and the spring's first pull jumped the camera's speed 0.14 m a
    // step (tools/camera-walk.cjs `stair`, bar 0.06). A wall cutting in still holds it at once (the hard limit below).
    if (snap || c.want === undefined) c.want = want; else c.want += clamp(want - c.want, -B.slew * dt, B.slew * dt);
    if (snap) { c.boom = want; c.boomV = 0; }
    else { const w = c.want < c.boom ? B.inRate : B.outRate, v = c.boomV || 0; c.boomV = v + (w * w * (c.want - c.boom) - 2 * w * v) * dt; c.boom = Math.max(0, c.boom + c.boomV * dt); }
    // height: eased toward the floor and roof margins at the camera's own place, never inside them by the hard ones
    const cy0 = base + (height + c.lift) * Math.max(c.boom, 0.5) + (1 - c.boom) * K.closeRaise;
    let x = piv.x + ox * c.boom, z = piv.z + oz * c.boom;
    let ceil = world.ceilingAt(x, z, base + K.lookHeight);
    // (pass 421) a floor the camera already stands over, in clear sight of him, is its floor, not a roof: walking down
    // Corvel's pier stair his head sank under the landing behind him, it read as a roof there, and the camera dropped 2 m
    // into the steps in one step (tools/camera-walk.cjs, hidden at the pier stair since pass 361)
    // (review 421: the floor under it found from its own height too, or the step under the landing pulled it down later;
    // never on a snap, whose last height is another place's)
    const over = !snap && c.camY !== undefined && c.camY > ceil && this.boomFit(piv.x, head, piv.z, x - piv.x, c.camY - head, z - piv.z, B.hardMargin) >= 1;
    if (over) ceil = world.ceilingAt(x, z, c.camY);
    const floor = world.groundAt(x, z, Math.max(Math.min(cy0, ceil - K.ceilingMargin), over ? c.camY : -Infinity) + K.floor);   // the floor under the roof over the player
    const flo = (floor > -Infinity ? floor : base);
    // (pass 392) standing up a stair from him (he walks up toward it, or down away), the camera keeps `uphill` of that rise
    // over him too: at its plain height the steps between them hid him (Corvel's pier stair, tools/camera-walk.cjs)
    const yWant = Math.min(Math.max(cy0 + Math.max(0, flo - base) * B.uphill, flo + K.floor), ceil - K.ceilingMargin);
    const y = snap || c.camY === undefined ? yWant : c.camY + (yWant - c.camY) * (1 - Math.exp(-B.heightRate * dt));
    c.camY = Math.min(Math.max(y, flo + B.hardFloor), ceil - B.hardFloor);
    // the hard limit: never past what fits with the small margins (a wall's face, not its cushion)
    const hard = this.boomFit(piv.x, head, piv.z, x - piv.x, c.camY - head, z - piv.z, B.hardMargin, this.fightThin());
    if (hard < 1) { c.boom *= hard; c.boomV = 0; x = piv.x + ox * c.boom; z = piv.z + oz * c.boom; c.camY = head + (c.camY - head) * hard; }   // the point on the tested line
    // (pass 462, Aleix: "no harsh movements") a wall the boom's line meets at once still holds the boom at once (above), but the
    // drawn camera follows that at most `cutRate` m/s: a corner grazed by the line (Corvel's quay wall) cut the camera 1.1 m in a step.
    // (pass 462c) only this cut is capped: clamping the drawn position for any other move (a yaw swing, a boom jump) moved it
    // without its look, a turn spike (tools/camera-walk.cjs corvel, jump at step 1785). The yaw steering eases those instead.
    if (!snap && hard < 1 && c.pos.lengthSq() > 0) { const mx = x - c.pos.x, my = c.camY - c.pos.y, mz = z - c.pos.z, mv = Math.hypot(mx, my, mz), cap = B.cutRate * dt; if (mv > cap) { const k = cap / mv; x = c.pos.x + mx * k; c.camY = c.pos.y + my * k; z = c.pos.z + mz * k; } }
    c.pos.set(x, c.camY, z);
    // (pass 429) in a fight, a boom crushed short never looks steeply down on him: risen over his back (closeRaise) it
    // looked at his head from above, and the crowd in front of him stood over the top of the frame (the market's corner:
    // foes 3 m ahead, dead centre across, off screen). The aim slides ahead along the view until it is at most `down` rad
    // under the camera; eased in with the fight (`tightW`)
    const T = K.group.tight;
    c.tightW = snap || c.tightW === undefined ? (c.fightN > 0 ? 1 : 0) : c.tightW + ((c.fightN > 0 ? 1 : 0) - c.tightW) * (1 - Math.exp(-K.group.wideRate * dt));
    if (c.tightW > 1e-3) {
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), ahead = (look.x - x) * fx + (look.z - z) * fz, need = (c.camY - look.y) / Math.tan(T.down);
      if (need > ahead) { const s = Math.min(T.reach, need - ahead) * c.tightW; look.x += fx * s; look.z += fz * s; }
    }
    // and the view widens by up to `fov` deg as the camera stands nearer him than `near` m (js/camera-feel.js draws it):
    // crushed on his back, the foes beside him fell outside a frame only a few metres across
    // only with the boom crushed (review 429: a short zoom, a cramped zone's view or a Finishing Blow's push-in is near by choice)
    const crushed = clamp((T.search.below - c.boom) / T.search.below * 2, 0, 1) * (1 - clamp(c.finK || 0, 0, 1));
    const wideWant = T.fov * c.tightW * crushed * clamp(1 - Math.hypot(x - p.x, z - p.z) / T.near, 0, 1) + CONFIG.camera.group.flankFov * (c.flankW || 0);
    c.fovAdd = snap || c.fovAdd === undefined ? wideWant : c.fovAdd + (wideWant - c.fovAdd) * (1 - Math.exp(-T.fovRate * dt));
    if (snap) c.look.copy(look);
    else c.look.lerp(look, 1 - Math.exp(-this.lookRate() * dt));
  },
  // (pass 412) the aim's smoothing (1/s): in a sidestep the same as the camera's own, so aim and camera slide over together
  // and the view keeps its heading (quicker, the aim ran ahead of the camera and the view turned with the step)
  // (eased itself, review 412: switched in one step, the aim's speed jumped as a sidestep began or grew into a run)
  lookRate() {
    const K = CONFIG.camera, c = this.cam, want = this.sidestep && !this.lock ? K.followRate : K.lookRate;
    c.lookR = c.lookR === undefined ? want : c.lookR + (want - c.lookR) * (1 - Math.exp(-K.lookRateEase * CONFIG.step));
    return c.lookR;
  },
  // The share of a boom (ox, oz, rising to `h`) that fits from the pivot (x, z), and from where the player will be
  // (ax, az ahead, `reach` of it through open floor, never through the wall beside him), that one `aheadSlack` looser.
  boomShare(x, z, h, ox, oz, head, base, ax, az, reach) {
    const B = CONFIG.camera.boom, p = this.player;
    let f = Math.max(0, this.boomFit(x, head, z, ox, this.camY(x + ox, z + oz, base + h, base) - head, oz, undefined, this.fightThin()));
    // (pass 343) from his head as it will be there: up a stair the floor ahead is higher, and a boom from today's head
    // height started inside the steps, read 0.15 every few steps and held the camera on his back (Corvel's pier stair)
    if (ax || az) { const qx = p.x + ax * reach, qz = p.z + az * reach, g = world.groundAt(qx, qz, head), qh = g > -Infinity ? Math.max(head, g + CONFIG.camera.lookHeight) : head, rise = qh - head;
      f = Math.min(f, Math.max(0, this.boomFit(qx, qh, qz, ox, this.camY(qx + ox, qz + oz, base + rise + h, base + rise) - qh, oz)) + B.aheadSlack); }
    return clamp(f, 0, 1);
  },
  // (pass 278, Aleix: "The camera must keep showing the player and enemies clearly, even when tight"; docs/story/camera.md)
  // (pass 412, docs/combat-freeflow.md "Camera": "Wide in a crowd, framing the fight; close behind the player against one
  // foe or a boss. Always glides, never cuts. In a fight it frames the crowd and never chases the player's facing.") Each
  // step, the foes fighting the player within `range` m:
  // - unlocked, the camera's turn is the fight's, not his run's (followRun rests): it turns only to bring a foe that
  //   stands past `edge` of the half width back in (a crowd too wide for the frame: centred on it), and against one foe
  //   comes round behind the player facing him, to within `duelDead` rad of the line from him to the foe. Its turn speed eases
  //   toward `gain` x the shift, at most `turnRate`, at `turnEase` (1/s): a glide, never a whip.
  // - a crowd (`crowd` foes or more; two count `pair`) widens it: the aim moves `centre` of the way to the foes' middle,
  //   the boom pulls back `wide` m more, and as far as fits them all in the frame (or `pull` m per m the farthest stands
  //   past `near`), at most `maxPull`, eased at `pullRate`; the view rises `raise`. Its weight eases at `wideRate`.
  // - a boss framed (lock): the foe whose turn it is (js/crowd.js turnHolder) moves the lock's rest toward it, at most
  //   `maxYaw` rad, easing back at `backRate` (pass 278), and a duel keeps the lock's own framing (Sekiro).
  // Returns the extra boom length; `look` is moved, and `cam.crowd.w` raises the view (updateCamera).
  frameFight(dt, snap, dist, look) {
    const G = CONFIG.camera.group, c = this.cam, p = this.player, cw = c.crowd || (c.crowd = { w: 0, x: 0, z: 0 });
    const q = rate => snap ? 1 : 1 - Math.exp(-rate * dt);
    if (typeof camera === 'undefined' || !p) { c.groupPull = 0; c.frameYaw = 0; c.fightN = 0; c.flankW = 0; cw.w = cw.x = cw.z = 0; return 0; }
    if (!p.alive()) {   // eased out, never dropped at once
      c.groupPull = (c.groupPull || 0) * Math.exp(-G.pullRate * dt); c.frameYaw = 0; c.fightN = 0;
      c.flankW = (c.flankW || 0) * (1 - q(G.wideRate));
      c.frameV = (c.frameV || 0) * (1 - q(G.turnEase)); c.yaw += c.frameV * dt;   // a turn under way runs out
      cw.w *= 1 - q(G.wideRate); cw.x *= 1 - q(G.wideRate); cw.z *= 1 - q(G.wideRate); look.x += cw.x; look.z += cw.z;
      return c.groupPull;
    }
    if (this.lock !== c.frameLock) { c.frameLock = this.lock; c.frameYaw = 0; }   // a new lock starts from its own rest
    const lock = this.lock, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), half = Math.atan(Math.tan((CONFIG.camera.fov + (c.fovAdd || 0)) * Math.PI / 360) * camera.aspect), lim = half * G.edge;
    const holder = lock && typeof crowd !== 'undefined' && crowd.turnHolder ? crowd.turnHolder(this.enemies) : null;
    let n = 0, far = 0, sx = 0, sz = 0, shift = 0;
    for (const e of this.enemies) {
      if (!e.fightingPlayer() || e.figure) continue;
      const rx = e.x - p.x, rz = e.z - p.z, d = Math.hypot(rx, rz);
      if (d > G.range) continue;
      n++; far = Math.max(far, d); sx += e.x; sz += e.z;
      if (e !== holder) continue;
      // its bearing as the camera sees it (the camera `dist` behind the player)
      const ahead = rx * fx + rz * fz + dist, lat = rx * fz - rz * fx, a = Math.atan2(lat, Math.max(0.1, ahead));
      if (Math.abs(a) > lim) shift = Math.sign(a) * (Math.abs(a) - lim);   // a > 0: it stands where the yaw grows
    }
    c.fightN = lock ? 0 : n;
    // (pass 485) foes behind him: the view widens for them, eased at wideRate; they are framed, never snapped to
    const flankers = lock || typeof crowd === 'undefined' ? 0 : crowd.flankCount(this.enemies, p, c.yaw, G.range);
    c.flankW = snap || c.flankW === undefined ? clamp(flankers / G.flankN, 0, 1) : c.flankW + (clamp(flankers / G.flankN, 0, 1) - c.flankW) * q(G.wideRate);
    // the crowd's weight, and the aim drawn toward its middle
    const wWant = lock || n < 2 ? 0 : n >= G.crowd ? 1 : G.pair;
    cw.w += (wWant - cw.w) * q(G.wideRate);
    const tx = n ? (sx / n - p.x) * G.centre * cw.w : 0, tz = n ? (sz / n - p.z) * G.centre * cw.w : 0;
    cw.x += (tx - cw.x) * q(G.wideRate); cw.z += (tz - cw.z) * q(G.wideRate);
    look.x += cw.x; look.z += cw.z;
    let fit = 0;
    if (!lock && n) {   // where each foe stands in the frame: the camera hangs behind the player on the boom, looking at the aim
      const back = dist + (c.groupPull || 0), cx = p.x - fx * back, cz = p.z - fz * back, vl = Math.hypot(look.x - cx, look.z - cz) || 1;
      const vx = (look.x - cx) / vl, vz = (look.z - cz) / vl;
      let lo = Infinity, hi = -Infinity, duel = 0;
      for (const e of this.enemies) {
        if (!e.fightingPlayer() || e.figure || Math.hypot(e.x - p.x, e.z - p.z) > G.range) continue;
        const rx = e.x - cx, rz = e.z - cz, r = (e.bodyRadius ?? e.radius ?? 0.5) + G.margin;
        const a = Math.atan2(rx * vz - rz * vx, rx * vx + rz * vz), w = Math.atan2(r, Math.max(1, Math.hypot(rx, rz)));
        lo = Math.min(lo, a - w); hi = Math.max(hi, a + w);
        // the boom that fits him across the frame: his side offset over tan(lim), less how far past the player he stands
        const lx = e.x - p.x, lz = e.z - p.z;
        fit = Math.max(fit, (Math.abs(lx * vz - lz * vx) + r) / Math.tan(lim) - (lx * vx + lz * vz) - dist);
        const off = angDiff(Math.atan2(e.x - p.x, e.z - p.z), c.yaw);   // one foe: the camera eased round behind the player, facing him
        if (Math.abs(off) > G.duelDead) duel = off - Math.sign(off) * G.duelDead;
      }
      shift = n === 1 && cw.w < 0.05 ? duel : hi - lo > 2 * lim ? (hi + lo) / 2 : hi > lim ? hi - lim : lo < -lim ? lo + lim : 0;
    }
    const spread = n >= 2 ? Math.max(0, (far - G.near) * G.pull) : 0;
    const want = lock ? (n >= 2 ? clamp(spread, 0, G.lockPull) : 0) : n >= 2 ? clamp(Math.max(spread, fit) + G.wide * cw.w, 0, G.maxPull) : 0;
    c.groupPull = snap || c.groupPull === undefined ? want : c.groupPull + (want - c.groupPull) * q(G.pullRate);
    if (snap) { c.frameYaw = 0; c.frameV = 0; c.shiftS = 0; }
    else if (lock) {
      c.frameV = 0;
      if (shift) c.frameYaw = clamp((c.frameYaw || 0) + clamp(shift, -G.lockTurn * dt, G.lockTurn * dt), -G.maxYaw, G.maxYaw);
    } else {
      // (pass 429) a boom crushed by a wall: tightFrame turns the camera, this framing gives way to it (`tightA`)
      // (pass 462c) the shift it turns for glides (a foe joining, a second attacker taking the lead, the duel's dead band all
      // stepped it); a recenter lets it run out through the same ease. The hand's turn (mouseHold) takes it at once (pass 471b:
      // the framing kept turning for a while under a resting pad, which the CI rest check caught)
      if (this.mouseHold > 0) { c.shiftS = 0; c.frameV = 0; }
      else {
        const sWant = c.recenter || !n ? 0 : shift;
        c.shiftS = (c.shiftS || 0) + (sWant - (c.shiftS || 0)) * q(G.turnEase);
        const v = clamp(c.shiftS * G.gain, -G.turnRate, G.turnRate) * (1 - (c.tightA || 0));
        c.frameV = (c.frameV || 0) + (v - (c.frameV || 0)) * q(G.turnEase);
        if (Math.abs(c.frameV) < 1e-4 && !v) c.frameV = 0;
        c.yaw += c.frameV * dt;
      }
    }
    if (!shift || !lock) c.frameYaw = (c.frameYaw || 0) * Math.exp(-G.backRate * dt);
    return c.groupPull;
  },
  // (pass 335, three judges of pass 325: "close in, and against a big boss, the player's body covers the target";
  // docs/camera.md) How far the locked camera slides further out (`side`, m) and rises (`up`, m) so the foe's chest and head
  // clear the player's own body, as Souls and God of War frame a close fight: the player low and to one side, the foe
  // beside his shoulder or over it. Worked out from the framing the lock wants (its distance `d` behind the player, the
  // foe `sep` m beyond): the side first, up to `clear.side`; height takes the rest, up to `clear.up`, and only while the
  // foe's chest would sit under the player's head. Smooth in `sep` (no step where one gives way to the other); the
  // framing springs carry it.
  lockClear(t, sep, d, base, pitch) {
    const C = CONFIG.lock.clear, Z = CONFIG.zoom, p = this.player, out = this.cam.clearOut || (this.cam.clearOut = { side: 0, up: 0 });
    out.side = out.up = 0;
    if (!p) return out;
    sep = Math.max(sep, 0.5);   // bodies stepping through each other (a Finishing Blow): held at the close end, never a drop to none
    const dP = Math.max(1, d), dT = dP + sep, k = sep / (dP * dT);   // the screen angle (rad) a metre across buys, between the two
    const camY = base + dP * (Z.heightRatio + pitch), headY = p.y + C.head, chestY = t.y + t.height * C.chest;
    const below = (headY - camY) / dP - (chestY - camY) / dT + C.margin;   // rad the foe's chest sits under the player's head
    if (below <= 0) return out;
    const lat = CONFIG.lock.shoulder + dP * Math.sin(CONFIG.lock.side), apart = lat * k;
    const wide = C.body / dP + (t.bodyRadius ?? t.radius) * C.foeBody / dT + C.margin;   // rad apart the two need, side by side
    const w = Math.min(1, below / C.margin);   // eased in as the chest sinks under his head
    const needSide = Math.max(0, wide - apart) / k * w;
    out.side = Math.min(C.side, needSide);
    const rest = needSide > 1e-6 ? (needSide - out.side) / needSide : 0;   // the share the side could not give
    out.up = Math.min(C.up, below / k * rest);
    return out;
  },
  // (pass 381, BACKLOG: Boss Rush's camera cropped the Bell Warden's head and bell behind the boss bar at fight range) A
  // locked foe kept whole: its top (`frameTop`, m above its feet) under CONFIG.lock.top.room of the screen's upper half,
  // the player's feet above `feet` of its lower half. Worked out on the framing the lock wants, in the vertical plane
  // along the line (the camera `d` behind the player and `up` m lifted, the aim at `aimY` a `frame` share of `sep` out):
  // the view first tilts up (`lift`, m added to the aim's height); when the foe's top and the player's feet can't both
  // fit, it pulls back (`pull`, m) until they do, at most `pull`. Nothing for a foe that already fits.
  lockTop(t, sep, d, base, pitch, up, aimY) {
    const T = CONFIG.lock.top, c = this.cam, out = c.topOut || (c.topOut = { pull: 0, lift: 0, aTop: 0, aFeet: 0, camY: 0 }), p = this.player;
    out.pull = out.lift = 0;
    if (!p || !T) return out;
    const half = Math.tan(CONFIG.camera.fov * Math.PI / 360), fit = Math.atan(T.room * half) + Math.atan(T.feet * half), aFeetRoom = Math.atan(T.feet * half);
    const topY = Math.max(t.y + (t.frameTop ?? t.height), (t.isBoss() ? this.weaponTop(t) + T.weapon : -Infinity)), hr = CONFIG.zoom.heightRatio + pitch, fr = CONFIG.lock.frame;
    const near = Math.max(0.5, sep - (t.bodyRadius ?? t.radius) * 0.5);   // its top leans toward us: taken at the front of its body
    // a wall that held the boom short last frame (`boomLen`, m) caps where the camera can stand: framed there, and no
    // pull back past it (review 381: a share of the boom ratcheted the pull to its most against a wall)
    const cap = c.boomLen ?? Infinity, pullMax = Math.max(0, Math.min(T.pull, cap - d));
    const at = D => { const Dr = Math.min(D, cap), camY = base + Dr * hr + up; out.aTop = Math.atan2(topY - camY, Dr + near); out.aFeet = Math.atan2(p.y - camY, Dr); out.camY = camY; return out.aTop - out.aFeet; };
    if (at(d) > fit && pullMax > 0) {   // both can't fit: pull back (bisection, the span shrinks as the camera backs off)
      let lo = 0, hi = pullMax;
      if (at(d + hi) > fit) lo = hi;
      else for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (at(d + m) > fit) lo = m; else hi = m; }
      out.pull = lo === pullMax ? pullMax : hi; at(d + out.pull);
    }
    // a Finishing Blow's own shot leans in and looks down (js/finisher.js): the framing gives way to it
    const keep = 1 - clamp(c.finK || 0, 0, 1);
    const hl = Math.min(d + out.pull, cap) + sep * fr, aView = Math.atan2(aimY - out.camY, hl);
    const tilt = Math.min(Math.max(0, out.aTop - Math.atan(T.room * half) - aView), Math.max(0, out.aFeet + aFeetRoom - aView));   // never past the feet
    if (tilt > 0) out.lift = (out.camY + hl * Math.tan(aView + tilt) - aimY) * keep;
    out.pull *= keep;
    return out;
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
  updateCamera(dt, snap) {
    if (this.kind === 'bossBattle') { this.cam.fovAdd = 0; bossBattle.updateCamera(this, dt, snap); return; }   // (pass 429) placeBoom's widening is the room levels' own
    const K = CONFIG.camera, Z = CONFIG.zoom, Lk = CONFIG.lock, W = world, p = this.player, c = this.cam;
    const k = snap ? 1 : 1 - Math.exp(-K.followRate * dt);
    c.zoom += (this.zoomTarget - c.zoom) * (snap ? 1 : 1 - Math.exp(-Z.rate * dt));
    // Ground reference: follows the floor the player stands on (stairs, drops) but not the rise of a jump,
    // which lifts the camera only half as much.
    const ref = p.grounded ? p.y : Math.min(c.ref ?? p.y, p.y);
    c.ref = snap || c.ref === undefined ? ref : c.ref + (ref - c.ref) * (1 - Math.exp(-K.refRate * dt));
    const base = c.ref + (p.y - c.ref) * 0.5;
    let dist = c.zoom, pitch = c.pitch;
    // (pass 264, PLAN S4: "the camera fitted to each" arena) A zone's `view` ({ distance }: a share of the camera's own)
    // while the player is in it and its fight goes on: back for a wide square or a big boss, in for a cramped alley.
    // The player's own place decides it (not a companion's), alive or falling, so a death doesn't swing the camera out.
    let fitTo = 1;
    for (const z of this.zones) {
      if (!z.view || z.gate.open || !(typeof z.trigger === 'number' ? p.x > z.trigger : inArea(z.trigger, p.x, p.z))) continue;
      const floor = z.floor ?? (z.actors.length ? z.actors[0].home.y : p.y);
      if (Math.abs(p.y - floor) <= CONFIG.height.reach + CONFIG.level.zoneFloorSlack) { fitTo = z.view.distance; break; }
    }
    c.fit = snap || c.fit === undefined ? fitTo : c.fit + (fitTo - c.fit) * (1 - Math.exp(-K.fitRate * dt));
    dist *= c.fit;
    const look = new THREE.Vector3(p.x, base + K.lookHeight, p.z);
    const lock = this.lock;
    // (pass 325, Aleix: "Combat camera feels weird, it keeps going sideways", "overall camera smoothness, no harsh
    // movements"; docs/camera.md) The lock-on camera as Souls and Sekiro hold it: on the player-to-target line, the player
    // off to one side by a shoulder offset (the camera slides sideways, its heading stays on the line, so a strafe orbits
    // the foe instead of sliding the view), turned by a critically damped spring that also carries the line's own turn
    // (no lag in a circle, no dead zone to stick and slip), its turn rate and acceleration capped. Taking, switching and
    // letting go of a lock glide the same way: the framing (aim, pull-back, pitch, shoulder) springs between targets.
    if (snap) { c.yawV = 0; c.frameV = 0; c.recenter = false; c.followV = 0; c.runYaw = undefined; c.runT = 0; c.wayOn = null; c.boomLen = undefined; c.tightA = 0; c.tightV = 0; }   // nothing turning carries over a snap (a level start, a respawn)
    if (lock) {   // the camera keys and the follow rest while a lock frames the fight; the run after it starts the follow afresh
      c.frameV = 0; c.recenter = false; c.followV = 0; c.runYaw = undefined; c.runT = 0; c.followDir = 0; c.tightA = 0; c.tightV = 0;
      if (lock.alive()) c.wayOn = null;   // a new fight (a lock on a living foe) drops a way turn still waiting (review, pass 361)
    }
    const lockPitch = lock ? Lk.raise + Math.max(0, pitch) * 0.5 - Math.min(Lk.lookUpMax, Math.max(0, lock.height - 2) * Lk.lookUp) : pitch;
    {
      const fr = c.fr || (c.fr = { x: 0, z: 0, y: 0, d: 0, w: 0, sh: 0, h: 0, vx: 0, vz: 0, vy: 0, vd: 0, vw: 0, vsh: 0, vh: 0 });
      let gx = 0, gz = 0, gy = 0, gd = 0, gw = 0, gsh = 0, gh = 0;
      if (lock) {
        const dx = lock.x - p.x, dz = lock.z - p.z, sep = Math.hypot(dx, dz), line = Math.atan2(dx, dz), across = angDiff(c.yaw, line);
        if (snap || !c.lockSide) c.lockSide = across < 0 ? -1 : 1;
        else if (!(c.sideHeld > 0) && across * c.lockSide < -Lk.sideFlip) c.lockSide = -c.lockSide;
        c.sideHeld = Math.max(0, (c.sideHeld || 0) - dt);   // a side clearView chose (pass 227) holds a moment
        gx = dx * Lk.frame; gz = dz * Lk.frame; gy = (lock.y + lock.height * 0.55 - look.y) * Lk.frame; gw = 1; gsh = c.lockSide * Lk.shoulder;
        // (pass 353) a leap's top kept in the shot: framed for the top of its arc from the moment it leaves the ground
        const rise = lock.leaping ? Math.max(0, lock.y + Math.max(0, lock.vy || 0) ** 2 / (2 * CONFIG.gravity) - p.y) : 0;
        gy += rise * Lk.leapFrame;
        gd = Math.min(Lk.maxExtra, Math.max(0, lock.height - 1.6) * Lk.sizeDist + sep * Lk.sepDist + rise * Lk.leapDist);
        const clr = this.lockClear(lock, sep, dist + gd, base, lockPitch); gsh += c.lockSide * clr.side; gh = clr.up;
        const top = this.lockTop(lock, sep, dist + gd, base, lockPitch, gh, look.y + gy); gd += top.pull; gy += top.lift;
        // the line's own turn rate (the orbit), carried so the spring needs no error to follow it; none across a switch
        const rate = !snap && c.lineOf === lock && dt > 0 ? angDiff(line, c.line) / dt : 0;
        c.line = line; c.lineOf = lock;
        c.lineRate = snap ? 0 : (c.lineRate || 0) + (clamp(rate, -Lk.maxTurn, Lk.maxTurn) - (c.lineRate || 0)) * (1 - Math.exp(-Lk.rateSmooth * dt));
        const goal = line + c.lockSide * Lk.side + (c.frameYaw || 0);
        if (snap) { c.yaw = goal; c.yawV = c.lineRate; }
        else {
          const w = Lk.yawOmega, err = angDiff(goal, c.yaw), v = c.yawV || 0;
          const a = clamp(w * w * err - 2 * w * (v - c.lineRate), -Lk.maxAccel, Lk.maxAccel);
          c.yawV = clamp(v + a * dt, -Lk.maxTurn, Lk.maxTurn); c.yaw += c.yawV * dt;
        }
      } else {
        c.lineOf = null; c.lineRate = 0;
        // (pass 450, Aleix on v7.309.0: "Boss not visible when playing", Brann close in front with only his legs on screen)
        // A look by hand lets the boss's frame go (handLook) and the camera his to turn, but the boss stays whole: a boss
        // fighting him keeps his top under the boss bar and the player's feet in the frame (lockTop's tilt and pull-back),
        // weighted by how squarely the view faces the boss, so a boss behind the camera moves nothing
        const b = this.frameBoss();
        if (b) {
          const dx = b.x - p.x, dz = b.z - p.z, sep = Math.hypot(dx, dz), w = clamp(Math.cos(angDiff(Math.atan2(dx, dz), c.yaw)), 0, 1);
          if (w > 0) { const top = this.lockTop(b, sep, dist, base, pitch, 0, look.y); gd = top.pull * w; gy = top.lift * w; }
        }
      }
      if (snap || c.frSnap === undefined) { Object.assign(fr, { x: gx, z: gz, y: gy, d: gd, w: gw, sh: gsh, h: gh, vx: 0, vz: 0, vy: 0, vd: 0, vw: 0, vsh: 0, vh: 0 }); c.frSnap = 1; }
      else {
        const w = Lk.frameOmega, q = (k, g) => { const vk = 'v' + k; fr[vk] += (w * w * (g - fr[k]) - 2 * w * fr[vk]) * dt; fr[k] += fr[vk] * dt; };
        q('x', gx); q('z', gz); q('y', gy); q('d', gd); q('w', gw); q('sh', gsh); q('h', gh);
      }
      look.x += fr.x; look.z += fr.z; look.y += fr.y; dist += fr.d;
      c.shoulder = fr.sh;
    }
    if (lock) {
      c.lockPitch = lockPitch; pitch = lerp(pitch, lockPitch, clamp(c.fr.w, 0, 1));
    } else {
      // While the player moves (never when standing still), swing behind their facing and ease the height back to level;
      // no pull when the player runs straight at the camera. Mouse or stick input holds both off for a moment.
      this.mouseHold = Math.max(0, this.mouseHold - dt);
      if (!snap) this.keyLook(dt);
      if (c.yawV) { c.yaw += c.yawV * dt; c.yawV *= Math.exp(-Lk.releaseDamp * dt); if (Math.abs(c.yawV) < 1e-3) c.yawV = 0; }   // a lock let go: its turn eases out
      const moving = clamp(Math.hypot(p.vx, p.vz) / K.moveSpeed, 0, 1), ld = c.ld || (c.ld = { x: 0, z: 0 });
      // lead into the run, eased (pass 361: at once, a left-right tap swung the aim with it, "this whole shaking")
      const lq = snap ? 1 : 1 - Math.exp(-K.leadRate * dt);
      const lead = this.sidestep ? 0 : K.lead * moving;   // (pass 412) a sidestep leads nowhere: the view holds still on it
      ld.x += (p.vx / K.moveSpeed * lead - ld.x) * lq; ld.z += (p.vz / K.moveSpeed * lead - ld.z) * lq;
      look.x += ld.x; look.z += ld.z;
      this.followRun(dt, snap, moving, dist, base + K.lookHeight);
      if (this.mouseHold <= 0 && moving > 0) {
        c.pitch += (K.levelPitch - c.pitch) * (1 - Math.exp(-K.levelRate * moving * dt));
        pitch = c.pitch;
      }
      // the lean toward the nearest foe, eased (pass 325: a new nearest foe, or one dying, jumped the aim at once)
      const e = this.target(), ln = c.lean || (c.lean = { x: 0, z: 0, w: 0 });
      let lx = 0, lz = 0, lw = 0;
      if (e && e.alive()) { const dx = e.x - p.x, dz = e.z - p.z; lw = ease(1 - Math.hypot(dx, dz) / K.leanRange) * (1 - (c.crowd ? c.crowd.w : 0)); lx = dx * K.leanAmount * lw; lz = dz * K.leanAmount * lw; }   // a crowd: its middle takes the aim (frameFight)
      const q = snap ? 1 : 1 - Math.exp(-K.leanRate * dt);
      ln.x += (lx - ln.x) * q; ln.z += (lz - ln.z) * q; ln.w += (lw - ln.w) * q;
      look.x += ln.x; look.z += ln.z;
      dist += K.leanPullback * ln.w; pitch += K.leanRaise * ln.w / dist;
      if (c.fr.w > 1e-3 && c.lockPitch !== undefined) pitch = lerp(pitch, c.lockPitch, clamp(c.fr.w, 0, 1));   // a lock let go: its pitch eases back
    }
    dist += this.frameFight(dt, snap, dist, look);
    if (!lock) pitch += c.crowd.w * K.group.raise;   // (pass 412) a crowd: the view rises over it
    // A Finishing Blow: the camera leans in on it, then eases back (CONFIG.finisher.camera).
    const xk = finisher.cameraWeight(this, dt, snap); c.finK = xk;
    if (xk > 0) { dist *= 1 - CONFIG.finisher.camera.push * xk; look.y -= CONFIG.finisher.camera.lower * xk; }
    // Its look (js/finisher-fx.js, drawing only): a slow swing round through the steps, a punch in as the cuts open.
    const fv = typeof finisherFx !== 'undefined' ? finisherFx.view : null, swing = fv ? fv.swing : 0;
    if (fv && fv.punch) dist *= 1 - fv.punch;
    const height = dist * (Z.heightRatio + pitch) + (c.fr.h || 0);   // (pass 335) the lock's lift over the player's head
    // Keep the camera inside the walls and on the player's side of closed gates:
    // shorten the boom from the player until it fits.
    // (the arena's own walls: the arena kit's walls closing in are low, and the camera looks over them, js/arena-kit.js)
    const B = W.kit ? W.kit.base : W, loX = B.minX + K.wallMargin, hiX = B.maxX - K.wallMargin, limZ = B.halfZ - K.wallMargin;
    const head = base + K.lookHeight;
    const boomAt = yaw => {   // the share (0..1) of the boom at this yaw that fits
      const sh = c.shoulder || 0, ox = -Math.sin(yaw) * dist - Math.cos(yaw) * sh, oz = -Math.cos(yaw) * dist + Math.sin(yaw) * sh;   // the lock's shoulder too
      if (W.solids) {   // room levels: stop short of any wall, ledge, floor, roof or closed gate, in 3D
        const ty = this.camY(p.x + ox, p.z + oz, base + height, base);
        return Math.max(0, this.boomFit(p.x, head, p.z, ox, ty - head, oz));
      }
      let t = 1;
      const fit = (from, off, lim, above) => { if (above ? from + off > lim : from + off < lim) t = Math.min(t, (lim - from) / off); };
      fit(p.x, ox, hiX, true); fit(p.x, ox, loX, false); fit(p.z, oz, limZ, true); fit(p.z, oz, -limZ, false);
      for (const g of W.gates) {
        if (g.open) continue;
        if (p.x < g.x) fit(p.x, ox, g.x - K.gateMargin, true); else fit(p.x, ox, g.x + K.gateMargin, false);
      }
      return Math.max(0, t);
    };
    if (!snap && !swing && !(fv && fv.punch)) { this.clearView(dt, dist, boomAt); if (!lock) this.tightFrame(dt, dist, boomAt); }   // a Finishing Blow's swing keeps its own path
    const fx = Math.sin(c.yaw + swing), fz = Math.cos(c.yaw + swing), sh = c.shoulder || 0;
    const ox = -fx * dist - fz * sh, oz = -fz * dist + fx * sh;   // the lock's shoulder: the camera slid to the right (+) or left, its heading kept
    if (W.solids) { this.placeBoom(dt, snap, k, look, base, head, height, ox, oz, boomAt(c.yaw + swing)); c.boomLen = c.boom < 0.999 ? c.boom * c.len : undefined; }
    else {
      const t = boomAt(c.yaw + swing), wx = p.x + ox * t, wz = p.z + oz * t; c.boomLen = t < 0.999 ? t * dist : undefined; c.fovAdd = 0;
      const want = new THREE.Vector3(wx, this.camY(wx, wz, base + height * Math.max(t, 0.5) + (1 - t) * K.closeRaise, base), wz);
      // A snap (a level start, a respawn) copies: a lerp keeps a NaN forever, so one bad frame followed the camera into
      // every later level (pass 86).
      if (snap) { c.pos.copy(want); c.look.copy(look); }
      else { c.pos.lerp(want, k); c.look.lerp(look, 1 - Math.exp(-this.lookRate() * dt)); }
      c.pos.x = clamp(c.pos.x, loX, hiX); c.pos.z = clamp(c.pos.z, -limZ, limZ);
      c.pos.y = this.camY(c.pos.x, c.pos.z, c.pos.y, base);   // never through floor or ceiling
    }
    if (snap) { c.prevPos.copy(c.pos); c.prevLook.copy(c.look); }
  },
});
