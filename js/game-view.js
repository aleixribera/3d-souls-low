'use strict';
// ============================================================================
// 11b. Game: lock-on and camera
// ============================================================================
// Lock-on targets, movement input relative to the camera, and the chase camera of the fixed step (`Game.cam`).
// Methods of `Game` (js/game.js). The drawn camera (shake, camera feel) is set in Game.render, never here.
Object.assign(Game, {
  // ---- lock-on -----------------------------------------------------------------------------------
  setLock(e) { if (e !== this.lock && this.cam) this.cam.lockSide = 0; this.lock = e; this.lockLost = 0; this.lockHidden = 0; },   // a new target: the camera picks its side afresh
  addShake(time, amp) {
    if (settings.cameraMotion === false) return;
    if (amp * time < this.shakeAmp * this.shake) return;   // keep the stronger shake
    this.shake = this.shakeDur = time; this.shakeAmp = amp;
  },
  // Lock-on looks through the simulated camera (`cam`: its position and aim at the last step), never the drawn one:
  // shake, camera-feel springs and the spectator view move only what is drawn and must not change who can be targeted.
  viewCam() {
    const v = this.simView || (this.simView = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, camera.near, camera.far)), c = this.cam;
    if (v.aspect !== camera.aspect) { v.aspect = camera.aspect; v.updateProjectionMatrix(); }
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
  // On the player's level (pass 273, Aleix's note 8): a foe within CONFIG.lock.levelGap m up or down, or a close angle
  // up or down; a balcony archer over the player is not, until the player climbs to it. A boss always is.
  onLevel(e) {
    if (e.isBoss()) return true;
    const p = this.player, L = CONFIG.lock, dy = Math.abs(e.y - p.y);
    return dy <= L.levelGap || Math.atan2(dy, Math.hypot(e.x - p.x, e.z - p.z)) <= L.levelAngle;
  },
  // Valid targets: in lock range, on the player's level, and on screen or in front of the player. `v`: where on screen
  // (null if off it).
  lockable() {
    const p = this.player;
    return findEnemies(p, this.enemies, { range: trackingRange(CONFIG.lock.range) })
      .filter(c => this.onLevel(c.e))
      .map(c => ({ ...c, v: this.inView(c.e) }))
      .filter(c => this.level.fullTracking || c.v || isInFront(p, c.e.x, c.e.z));
  },
  // Where `e` stands round the player as the camera sees it: its angle (rad) from straight ahead, + to the right.
  screenAngle(e) {
    const c = this.cam, p = this.player, fx = c.look.x - c.pos.x, fz = c.look.z - c.pos.z, dx = e.x - p.x, dz = e.z - p.z;
    return Math.atan2(dx * -fz + dz * fx, dx * fx + dz * fz);
  },
  // Lock-on: the valid targets ordered by closeness to the screen centre, then distance.
  lockCandidates() {
    return this.lockable().sort((a, b) => ((a.v ? Math.abs(a.v.x) : 2) - (b.v ? Math.abs(b.v.x) : 2)) || a.d - b.d).map(c => c.e);
  },
  // Tab (pass 273, Aleix's note 7): the valid targets in order round the player from the camera's left to its right, an
  // order that holds while they move (distance reshuffled as they did: back and forth between two).
  switchCandidates() { return this.lockable().map(c => [c.e, this.screenAngle(c.e)]).sort((a, b) => a[1] - b[1]).map(c => c[0]); },
  // The next target to the right of the current one, wrapping to the far left; from a target that is not a candidate,
  // the nearest.
  nextRight() {
    const c = this.lockable();
    if (!c.length) return null;
    if (!c.some(x => x.e === this.lock)) return c.reduce((b, x) => x.d < b.d ? x : b).e;
    const a0 = this.screenAngle(this.lock);
    let right = null, ra = Infinity, left = null, la = Infinity;
    for (const { e } of c) {
      if (e === this.lock) continue;
      const a = this.screenAngle(e);
      if (a > a0 && a < ra) { ra = a; right = e; }
      if (a < la) { la = a; left = e; }
    }
    return right || left || this.lock;
  },
  // After a kill (pass 273): the foe holding the attack turn (js/crowd.js), else the nearest in view, else the old picks
  // (in front of the player, never behind; never a foe that can't be locked).
  afterKill() {
    const p = this.player, pool = this.lockable().filter(c => c.e.fightingPlayer() && (this.level.fullTracking || c.v && isInFront(p, c.e.x, c.e.z))), holder = crowd.turnHolder(this.enemies);
    if (holder && pool.some(c => c.e === holder)) return holder;
    const near = pool.filter(c => c.e.def.autoLock !== false).sort((a, b) => a.d - b.d)[0];
    if (near) return near.e;
    return this.retarget ? this.retargetPick() : this.lockCandidates().find(e => e.def.autoLock !== false) || null;
  },
  // The on-screen target nearest to the current one in direction `dir` (-1 left, 1 right), or null.
  sideTarget(dir) {
    const cur = this.inView(this.lock), x0 = cur ? cur.x : 0;
    let best = null, bestD = Infinity;
    for (const { e } of findEnemies(this.player, this.enemies, { range: trackingRange(CONFIG.lock.range) })) {
      const v = e !== this.lock && this.onLevel(e) && this.inView(e), d = v ? (v.x - x0) * dir : 0;
      if (d > 0 && d < bestD) { bestD = d; best = e; }
    }
    return best;
  },
  // Always-retarget's pick: the enemy fighting the player (it has noticed the player; never a training dummy) with the
  // lowest score, its distance from the middle of the screen (0 middle, 1 edge) plus its distance from the player per
  // `retargetDistance` m. Only enemies that opt out with autoLock:false require explicit targeting.
  retargetPick() {
    const L = CONFIG.lock;
    const pool = this.lockable().filter(({ e }) => e.def.autoLock !== false && e.fightingPlayer());
    const score = c => (c.v ? Math.abs(c.v.x) : L.offScreenScore) + c.d / L.retargetDistance;
    let best = null;
    for (const c of pool) if (!best || score(c) < score(best)) best = c;
    return best ? best.e : null;
  },
  // Lock-on. While `retarget` is on (from every level start, rest and death, and each Q lock-on) a lost or dead target
  // is replaced at once by retargetPick; releasing the lock with Q turns it off, leaving the one-time lock on each
  // enemy's first encounter and the next target after a kill (nearest the middle of the screen).
  updateLock(dt) {
    const p = this.player;
    // A tap on a foe (js/touch.js) locks onto it, if it may be locked now.
    const tapped = this.tapLock; this.tapLock = null;
    if (tapped && tapped !== this.lock && this.lockable().some(c => c.e === tapped)) { this.retarget = true; this.setLock(tapped); events.emit('lock'); }
    if (input.consume('lock')) {
      if (this.lock) { this.setLock(null); this.retarget = false; }
      else {
        this.retarget = true;
        const c = this.lockCandidates(); if (c.length) { this.setLock(c[0]); events.emit('lock'); }
      }
    }
    // Switch target: Tab steps to the next foe to the right on screen, wrapping to the far left (from a target that is
    // not a candidate, to the nearest); a right-stick flick picks the nearest one on that side of the screen.
    const flick = { PadFlickL: -1, PadFlickR: 1 }[input.pressedCode('switchTarget')] || 0;
    if (input.consume('switchTarget') && this.lock) {
      const prev = this.lock;
      if (flick) { const e = this.sideTarget(flick); if (e) this.setLock(e); }
      else { const e = this.nextRight(); if (e) this.setLock(e); }
      if (this.lock !== prev) events.emit('switchTarget');
    }
    // Auto lock-on (retarget off): the first time each enemy comes into range (and into view), lock onto it
    // unless already locked. An enemy is only ever auto-locked once.
    if (p.alive()) {
      for (const { e } of findEnemies(p, this.enemies, { range: trackingRange(CONFIG.lock.autoRange) })) {
        if (e.def.autoLock === false || e.discovered || !this.onLevel(e) || (!this.level.fullTracking && !this.inView(e) && !isInFront(p, e.x, e.z))) continue;
        e.discovered = true;
        if (!this.lock && !this.retarget) this.setLock(e);
      }
      // A boss fight takes the lock (PLAN.md, the player rework's controls): the moment a boss in lock range turns on the
      // player, lock-on holds it and the camera follows it, so a touchpad never has to aim. Once per fight (each boss,
      // each life: a respawn makes it anew); Q lets it go for the rest of that fight. Ordinary foes keep the rules above.
      if (this.kind !== 'bossBattle') for (const { e } of findEnemies(p, this.enemies, { range: trackingRange(CONFIG.lock.range) })) {
        if (e.bossLocked || !e.isBoss() || !e.fightingPlayer()) continue;   // findEnemies: awake, alive, no gate between
        e.bossLocked = true; this.retarget = true;
        if (this.lock !== e) { this.setLock(e); events.emit('lock', { auto: true }); }
      }
    }
    const t = this.lock;
    if (t && !t.alive() && p.alive()) {   // the target fell: after a beat that lets the kill land, on to the next (afterKill)
      this.setLock(null); this.killWait = CONFIG.lock.killBeat;
    } else if (t) {
      if (!t.alive() || !t.awake() || !p.alive() || closedGateBetween(p, t) || Math.hypot(t.x - p.x, t.z - p.z) > trackingRange(CONFIG.lock.breakRange)) this.setLock(null);
      else {
        // Off screen, or hidden behind cover (walls, pillars, props, floors): let go only once it has lasted a while.
        this.lockLost = this.level.fullTracking || this.inView(t) ? 0 : this.lockLost + dt;
        this.lockHidden = gateBetween(p, t) ? this.lockHidden + dt : 0;
        if (this.lockLost > CONFIG.lock.lostTime || this.lockHidden > CONFIG.lock.coverTime) this.setLock(null);
      }
    }
    if (this.killWait > 0 && !this.lock) {
      if ((this.killWait -= dt) <= 1e-9) { this.killWait = 0; if (p.alive()) { const e = this.afterKill(); if (e) this.setLock(e); } }
      return;
    }
    this.killWait = 0;
    if (this.retarget && !this.lock && p.alive()) { const e = this.retargetPick(); if (e) this.setLock(e); }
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
    if (!ix && !iy) { ix = gamepad.move.x; iy = gamepad.move.y; mag = Math.min(1, Math.hypot(ix, iy)); }
    if (!ix && !iy && typeof touch !== 'undefined') { ix = touch.move.x; iy = touch.move.y; mag = Math.min(1, Math.hypot(ix, iy)); }   // the touch stick (js/touch.js)
    if (!ix && !iy) return { x: 0, z: 0, has: false };
    const p = this.player, yaw = this.lock ? Math.atan2(this.lock.x - p.x, this.lock.z - p.z) : this.cam.yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const x = fx * iy - fz * ix, z = fz * iy + fx * ix, l = Math.hypot(x, z);
    return { x: x / l * mag, z: z / l * mag, has: true };
  },

  mouseLook(dx, dy) {
    if (this.mode !== 'play' || this.lock) return;   // no mouse camera while locked on
    const M = CONFIG.mouse, s = settings.sensitivity;
    this.cam.yaw -= dx * M.yawPerPx * s;
    this.cam.pitch = clamp(this.cam.pitch + dy * M.pitchPerPx * s * (settings.invert ? -1 : 1), M.pitchMin, M.pitchMax);
    this.mouseHold = M.holdTime;
  },

  // Right stick (x, y in -1..1, y down), once per rendered frame: turns the camera like the mouse.
  stickLook(x, y, dt) {
    if (this.mode !== 'play' || this.lock) return;
    const G = CONFIG.gamepad, M = CONFIG.mouse, s = settings.sensitivity / 5;
    this.cam.yaw -= x * G.lookYaw * s * dt;
    this.cam.pitch = clamp(this.cam.pitch + y * G.lookPitch * s * dt * (settings.invert ? -1 : 1), M.pitchMin, M.pitchMax);
    this.mouseHold = M.holdTime;
  },

  // Room levels: the fraction (0..1) of the segment from (x, y, z) by (dx, dy, dz) that stays clear of walls,
  // pillars, ledges, floors, roofs and closed gates (rails are low enough to look over). Props count with a smaller
  // margin (`propMargin`), so a low one (a cart, a well) right behind the player never snaps the camera onto the
  // player's head, yet the camera never stands so close to one that its near plane cuts it open (pass 268).
  boomFit(x, y, z, dx, dy, dz, hard) {
    const m = hard ?? CONFIG.camera.wallMargin, pm = hard ?? CONFIG.camera.propMargin;
    let f = 1;
    for (const s of world.solids) if (!s.low) f = Math.min(f, segBox3(x, y, z, dx, dy, dz, s, s.kind === 'prop' ? pm : m));
    for (const s of world.slabs) f = Math.min(f, segBox3(x, y, z, dx, dy, dz, s, m));
    const cs = world.camSolids;   // (pass 304) houses, signs and lanterns as drawn (js/town.js): only those near the segment
    if (cs && cs.length) {
      const x0 = Math.min(x, x + dx) - m, x1 = Math.max(x, x + dx) + m, z0 = Math.min(z, z + dz) - m, z1 = Math.max(z, z + dz) + m;
      for (const s of cs) if (s.x1 >= x0 && s.x0 <= x1 && s.z1 >= z0 && s.z0 <= z1) f = Math.min(f, segBox3(x, y, z, dx, dy, dz, s, m));
    }
    for (const g of world.gates) if (!g.open) f = Math.min(f, segBox3(x, y, z, dx, dy, dz, g.box, m));
    return f;
  },
  // (pass 227) Keep the player in view: the camera swings round, toward the clear side, while a big body (a boss) stands
  // on the boom between it and the player, or a wall cuts the boom short (a reader saw the camera behind Aldric's
  // cloak, and pressed on the player's back at a wall). Unlocked it turns the yaw (`clear.rate` rad/s at full); locked,
  // it changes the side the lock rests on (CONFIG.lock.side), so the lock's own swing carries it there.
  clearView(dt, dist, boomAt) {
    const C = CONFIG.camera.clear, c = this.cam, p = this.player, lock = this.lock;
    if (!lock && this.mouseHold > 0) return;   // the player is turning it: theirs
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), t = boomAt(c.yaw), reach = dist * t;
    let push = 0;
    for (const e of this.enemies) {
      if (e === lock || !e.alive() || e.height < C.minHeight) continue;
      const rx = e.x - p.x, rz = e.z - p.z, back = -(rx * fx + rz * fz), lat = rx * fz - rz * fx, r = (e.bodyRadius ?? e.radius) + C.margin;
      if (back > 0 && back < reach + r && Math.abs(lat) < r) push += (lat >= 0 ? 1 : -1) * (1 - 0.5 * Math.abs(lat) / r);
    }
    if (lock) {   // a body: the other side; a wall: the side whose boom fits further, by a clear margin (no flapping)
      const line = Math.atan2(lock.x - p.x, lock.z - p.z), side = CONFIG.lock.side;
      let want = c.lockSide;
      if (Math.abs(push) > 0.3) want = push > 0 ? 1 : -1;
      else if (t < C.wall && boomAt(line - c.lockSide * side) > boomAt(line + c.lockSide * side) + C.flip) want = -c.lockSide;
      if (want !== c.lockSide) { c.lockSide = want; c.sideHeld = C.hold; }   // held while the lock's swing carries it over the line
      return;
    }
    if (t < C.wall) {   // a wall: toward the side whose boom fits further (its back flat on one: either, the same each time)
      let l = 0, rgt = 0;
      for (let k = 1; k <= 3; k++) { l += boomAt(c.yaw - C.probe * k); rgt += boomAt(c.yaw + C.probe * k); }
      push += (rgt >= l ? 1 : -1) * (C.wall - t) / C.wall;
    }
    c.yaw += clamp(push, -1, 1) * C.rate * dt;
  },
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
    if (snap) c.boom = want;
    else c.boom += (want - c.boom) * (1 - Math.exp(-(want < c.boom ? B.inRate : B.outRate) * dt));
    // height: eased toward the floor and roof margins at the camera's own place, never inside them by the hard ones
    const cy0 = base + (height + c.lift) * Math.max(c.boom, 0.5) + (1 - c.boom) * K.closeRaise;
    let x = piv.x + ox * c.boom, z = piv.z + oz * c.boom;
    const ceil = world.ceilingAt(x, z, base + K.lookHeight), floor = world.groundAt(x, z, Math.min(cy0, ceil - K.ceilingMargin) + K.floor);   // the floor under the roof over the player
    const flo = (floor > -Infinity ? floor : base);
    const yWant = Math.min(Math.max(cy0, flo + K.floor), ceil - K.ceilingMargin);
    const y = snap || c.camY === undefined ? yWant : c.camY + (yWant - c.camY) * (1 - Math.exp(-B.heightRate * dt));
    c.camY = Math.min(Math.max(y, flo + B.hardFloor), ceil - B.hardFloor);
    // the hard limit: never past what fits with the small margins (a wall's face, not its cushion)
    const hard = this.boomFit(piv.x, head, piv.z, x - piv.x, c.camY - head, z - piv.z, B.hardMargin);
    if (hard < 1) { c.boom *= hard; x = piv.x + ox * c.boom; z = piv.z + oz * c.boom; c.camY = head + (c.camY - head) * hard; }   // the point on the tested line
    c.pos.set(x, c.camY, z);
    if (snap) c.look.copy(look);
    else c.look.lerp(look, 1 - Math.exp(-K.lookRate * dt));
  },
  // The share of a boom (ox, oz, rising to `h`) that fits from the pivot (x, z), and from where the player will be
  // (ax, az ahead, `reach` of it through open floor, never through the wall beside him), that one `aheadSlack` looser.
  boomShare(x, z, h, ox, oz, head, base, ax, az, reach) {
    const B = CONFIG.camera.boom, p = this.player;
    let f = Math.max(0, this.boomFit(x, head, z, ox, this.camY(x + ox, z + oz, base + h, base) - head, oz));
    if (ax || az) { const qx = p.x + ax * reach, qz = p.z + az * reach;
      f = Math.min(f, Math.max(0, this.boomFit(qx, head, qz, ox, this.camY(qx + ox, qz + oz, base + h, base) - head, oz)) + B.aheadSlack); }
    return clamp(f, 0, 1);
  },
  // (pass 278, Aleix: "The camera must keep showing the player and enemies clearly, even when tight"; docs/story/camera.md)
  // A fight of several (God of War 2018, Arkham): the boom pulls back as the foes fighting the player spread (`pull` m
  // per m past `near`, at most `maxPull`), and the foe whose turn it is (js/crowd.js turnHolder) is turned into view
  // when it stands past `edge` of the half width: unlocked the camera turns toward it, locked the lock's rest moves
  // toward it (at most `maxYaw` rad), easing back once it is in view. A duel (one foe) keeps the lock's own framing
  // (Sekiro). Returns the extra boom length.
  frameFight(dt, snap, dist) {
    const G = CONFIG.camera.group, c = this.cam, p = this.player;
    if (typeof camera === 'undefined' || !p) { c.groupPull = 0; c.frameYaw = 0; return 0; }
    if (!p.alive()) { c.groupPull = (c.groupPull || 0) * Math.exp(-G.pullRate * dt); c.frameYaw = 0; return c.groupPull; }   // eased out, never dropped at once
    if (this.lock !== c.frameLock) { c.frameLock = this.lock; c.frameYaw = 0; }   // a new lock starts from its own rest
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect);
    const holder = typeof crowd !== 'undefined' && crowd.turnHolder ? crowd.turnHolder(this.enemies) : null;
    let n = 0, far = 0, shift = 0;
    for (const e of this.enemies) {
      if (!e.fightingPlayer() || e.figure) continue;
      const rx = e.x - p.x, rz = e.z - p.z, d = Math.hypot(rx, rz);
      if (d > G.range) continue;
      n++; far = Math.max(far, d);
      if (e !== holder) continue;
      // its bearing as the camera sees it (the camera `dist` behind the player)
      const ahead = rx * fx + rz * fz + dist, lat = rx * fz - rz * fx, a = Math.atan2(lat, Math.max(0.1, ahead)), lim = half * G.edge;
      if (Math.abs(a) > lim) shift = Math.sign(a) * (Math.abs(a) - lim);   // a > 0: it stands where the yaw grows
    }
    const want = n >= 2 ? clamp((far - G.near) * G.pull, 0, G.maxPull) : 0;
    c.groupPull = snap || c.groupPull === undefined ? want : c.groupPull + (want - c.groupPull) * (1 - Math.exp(-G.pullRate * dt));
    if (snap) c.frameYaw = 0;
    else if (shift) {
      const turn = clamp(shift, -G.turnRate * dt, G.turnRate * dt);
      if (this.lock) c.frameYaw = clamp((c.frameYaw || 0) + turn, -G.maxYaw, G.maxYaw);
      else if (!(this.mouseHold > 0)) c.yaw += turn;
    }
    if (!shift || !this.lock) c.frameYaw = (c.frameYaw || 0) * Math.exp(-G.backRate * dt);
    return c.groupPull;
  },
  updateCamera(dt, snap) {
    if (this.kind === 'bossBattle') { bossBattle.updateCamera(this, dt, snap); return; }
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
    // (pass 304, Aleix: "the lock-on is instant, bad, let's make it a smooth movement") A lock taken, switched (Tab, a
    // flick, the next foe after a kill) or let go glides: the yaw eases in and out over `glide` s (longer the further
    // it turns, so a big turn is quicker but never a cut), and the lock's framing (aim, pull-back, pitch) fades in or out
    // with it (`lockW`), as Sekiro and Elden Ring turn onto a target.
    if (snap || c.lockFrom === undefined) { c.glide = 0; c.glideDur = 0; c.lockW = lock ? 1 : 0; c.lockW0 = c.lockW; c.lockFrom = lock; c.lockLast = lock; }
    else if (lock !== c.lockFrom) {
      const turn = lock ? Math.abs(angDiff(Math.atan2(lock.x - p.x, lock.z - p.z), c.yaw)) : 0;
      c.glideDur = c.glide = Lk.glide[0] + (Lk.glide[1] - Lk.glide[0]) * Math.min(1, turn / Math.PI);
      c.glideYaw = c.yaw; c.lockW0 = c.lockW; c.lockFrom = lock; if (lock) c.lockLast = lock;
    }
    c.glide = Math.max(0, c.glide - (snap ? 0 : dt));
    const gu = c.glideDur > 0 ? 1 - c.glide / c.glideDur : 1, gs = gu * gu * (3 - 2 * gu);
    c.lockW = c.lockW0 + ((lock ? 1 : 0) - c.lockW0) * gs;
    const frameOn = (F, w) => {   // the lock's framing of F, at weight w
      const dx = F.x - p.x, dz = F.z - p.z;
      look.x += dx * Lk.frame * w; look.z += dz * Lk.frame * w;
      look.y = lerp(look.y, F.y + F.height * 0.55, Lk.frame * w);
      dist += Math.min(Lk.maxExtra, Math.max(0, F.height - 1.6) * Lk.sizeDist + Math.hypot(dx, dz) * Lk.sepDist) * w;
      pitch = lerp(pitch, Math.max(0, pitch) * 0.5 + Math.max(0, F.height - 2) * 0.05, w);
    };
    if (lock) {
      // Behind the player, aimed between player and target; pull back for big or distant targets.
      const dx = lock.x - p.x, dz = lock.z - p.z;
      // Loose yaw: inside the slack the camera barely drifts, so circling the target leaves it
      // off to one side (seeing both); only the part beyond the slack is followed firmly.
      // It rests `side` rad off the player-target line (pass 188, PLAN Now 5), on whichever side it is already on, so the
      // two silhouettes stand apart on screen instead of one in front of the other; it changes side only once the
      // player has carried it `sideFlip` rad past the line.
      const line = Math.atan2(dx, dz), across = angDiff(c.yaw, line);
      if (snap || !c.lockSide) c.lockSide = across < 0 ? -1 : 1;
      else if (!(c.sideHeld > 0) && across * c.lockSide < -Lk.sideFlip) c.lockSide = -c.lockSide;
      c.sideHeld = Math.max(0, (c.sideHeld || 0) - dt);   // a side clearView chose (pass 227) holds a moment
      const off = angDiff(line + c.lockSide * Lk.side + (c.frameYaw || 0), c.yaw);
      const excess = Math.sign(off) * Math.max(0, Math.abs(off) - Lk.slack);
      if (snap) c.yaw += off;
      else if (c.glide > 0) c.yaw = c.glideYaw + angDiff(c.yaw + off, c.glideYaw) * gs;   // gliding onto it
      else c.yaw += excess * (1 - Math.exp(-Lk.camYawRate * dt)) + (off - excess) * Lk.drift * dt;
      frameOn(lock, c.lockW);
    } else {
      // While the player moves (never when standing still), swing behind their facing and ease the height back to level;
      // no pull when the player runs straight at the camera. Mouse or stick input holds both off for a moment.
      this.mouseHold = Math.max(0, this.mouseHold - dt);
      const moving = clamp(Math.hypot(p.vx, p.vz) / K.moveSpeed, 0, 1);
      look.x += p.vx / K.moveSpeed * K.lead * moving; look.z += p.vz / K.moveSpeed * K.lead * moving;   // lead into the run
      if (this.mouseHold <= 0 && moving > 0) {
        // (pass 304, Aleix: "a weird camera/movement combo ... makes every single aspect of the game frustrating") The swing
        // follows only a run away from the camera, fading to none at 90 deg: input is camera-relative, so a swing toward a
        // sideways run turned the stick's own direction with it, and holding right ran the player round a 6 m circle.
        const off = angDiff(p.yaw, c.yaw);
        c.yaw += Math.sin(off) * Math.max(0, Math.cos(off)) * K.yawFollow * moving * dt;
        c.pitch += (K.levelPitch - c.pitch) * (1 - Math.exp(-K.levelRate * moving * dt));
        pitch = c.pitch;
      }
      const e = this.target();
      if (e && e.alive()) {
        const dx = e.x - p.x, dz = e.z - p.z;
        const w = ease(1 - Math.hypot(dx, dz) / K.leanRange);
        look.x += dx * K.leanAmount * w; look.z += dz * K.leanAmount * w;
        dist += K.leanPullback * w; pitch += K.leanRaise * w / dist;
      }
      if (c.lockW > 0 && c.lockLast) frameOn(c.lockLast, c.lockW);   // let go: the lock's framing eases back
    }
    dist += this.frameFight(dt, snap, dist);
    // A Finishing Blow: the camera leans in on it, then eases back (CONFIG.finisher.camera).
    const xk = finisher.cameraWeight(this, dt, snap);
    if (xk > 0) { dist *= 1 - CONFIG.finisher.camera.push * xk; look.y -= CONFIG.finisher.camera.lower * xk; }
    // Its look (js/finisher-fx.js, drawing only): a slow swing round through the steps, a punch in as the cuts open.
    const fv = typeof finisherFx !== 'undefined' ? finisherFx.view : null, swing = fv ? fv.swing : 0;
    if (fv && fv.punch) dist *= 1 - fv.punch;
    const height = dist * (Z.heightRatio + pitch);
    // Keep the camera inside the walls and on the player's side of closed gates:
    // shorten the boom from the player until it fits.
    // (the arena's own walls: the arena kit's walls closing in are low, and the camera looks over them, js/arena-kit.js)
    const B = W.kit ? W.kit.base : W, loX = B.minX + K.wallMargin, hiX = B.maxX - K.wallMargin, limZ = B.halfZ - K.wallMargin;
    const head = base + K.lookHeight;
    const boomAt = yaw => {   // the share (0..1) of the boom at this yaw that fits
      const ox = -Math.sin(yaw) * dist, oz = -Math.cos(yaw) * dist;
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
    if (!snap && !swing && !(fv && fv.punch)) this.clearView(dt, dist, boomAt);   // a Finishing Blow's swing keeps its own path
    const fx = Math.sin(c.yaw + swing), fz = Math.cos(c.yaw + swing);
    const ox = -fx * dist, oz = -fz * dist;
    if (W.solids) this.placeBoom(dt, snap, k, look, base, head, height, ox, oz, boomAt(c.yaw + swing));
    else {
      const t = boomAt(c.yaw + swing), wx = p.x + ox * t, wz = p.z + oz * t;
      const want = new THREE.Vector3(wx, this.camY(wx, wz, base + height * Math.max(t, 0.5) + (1 - t) * K.closeRaise, base), wz);
      // A snap (a level start, a respawn) copies: a lerp keeps a NaN forever, so one bad frame followed the camera into
      // every later level (pass 86).
      if (snap) { c.pos.copy(want); c.look.copy(look); }
      else { c.pos.lerp(want, k); c.look.lerp(look, 1 - Math.exp(-K.lookRate * dt)); }
      c.pos.x = clamp(c.pos.x, loX, hiX); c.pos.z = clamp(c.pos.z, -limZ, limZ);
      c.pos.y = this.camY(c.pos.x, c.pos.z, c.pos.y, base);   // never through floor or ceiling
    }
    if (snap) { c.prevPos.copy(c.pos); c.prevLook.copy(c.look); }
  },
});
