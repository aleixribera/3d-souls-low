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
  boomFit(x, y, z, dx, dy, dz) {
    const m = CONFIG.camera.wallMargin, pm = CONFIG.camera.propMargin;
    let f = 1;
    for (const s of world.solids) if (!s.low) f = Math.min(f, segBox3(x, y, z, dx, dy, dz, s, s.kind === 'prop' ? pm : m));
    for (const s of world.slabs) f = Math.min(f, segBox3(x, y, z, dx, dy, dz, s, m));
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
    if (lock) {
      // Behind the player, aimed between player and target; pull back for big or distant targets.
      const dx = lock.x - p.x, dz = lock.z - p.z, sep = Math.hypot(dx, dz);
      // Loose yaw: inside the slack the camera barely drifts, so circling the target leaves it
      // off to one side (seeing both); only the part beyond the slack is followed firmly.
      // It rests `side` rad off the player-target line (pass 188, PLAN Now 5), on whichever side it is already on, so the
      // two silhouettes stand apart on screen instead of one in front of the other; it changes side only once the
      // player has carried it `sideFlip` rad past the line.
      const line = Math.atan2(dx, dz), across = angDiff(c.yaw, line);
      if (snap || !c.lockSide) c.lockSide = across < 0 ? -1 : 1;
      else if (!(c.sideHeld > 0) && across * c.lockSide < -Lk.sideFlip) c.lockSide = -c.lockSide;
      c.sideHeld = Math.max(0, (c.sideHeld || 0) - dt);   // a side clearView chose (pass 227) holds a moment
      const off = angDiff(line + c.lockSide * Lk.side, c.yaw);
      const excess = Math.sign(off) * Math.max(0, Math.abs(off) - Lk.slack);
      if (snap) c.yaw += off;
      else c.yaw += excess * (1 - Math.exp(-Lk.camYawRate * dt)) + (off - excess) * Lk.drift * dt;
      look.x += dx * Lk.frame; look.z += dz * Lk.frame;
      look.y = lerp(look.y, lock.y + lock.height * 0.55, Lk.frame);
      dist += Math.min(Lk.maxExtra, Math.max(0, lock.height - 1.6) * Lk.sizeDist + sep * Lk.sepDist);
      pitch = Math.max(0, pitch) * 0.5 + Math.max(0, lock.height - 2) * 0.05;
    } else {
      // While the player moves (never when standing still), swing behind their facing and ease the height back to level;
      // no pull when the player runs straight at the camera. Mouse or stick input holds both off for a moment.
      this.mouseHold = Math.max(0, this.mouseHold - dt);
      const moving = clamp(Math.hypot(p.vx, p.vz) / K.moveSpeed, 0, 1);
      look.x += p.vx / K.moveSpeed * K.lead * moving; look.z += p.vz / K.moveSpeed * K.lead * moving;   // lead into the run
      if (this.mouseHold <= 0 && moving > 0) {
        c.yaw += Math.sin(angDiff(p.yaw, c.yaw)) * K.yawFollow * moving * dt;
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
    }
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
    const ox = -fx * dist, oz = -fz * dist, t = boomAt(c.yaw + swing);
    const wx = p.x + ox * t, wz = p.z + oz * t;
    const want = new THREE.Vector3(wx, this.camY(wx, wz, base + height * Math.max(t, 0.5) + (1 - t) * K.closeRaise, base), wz);
    // A snap (a level start, a respawn) copies: a lerp keeps a NaN forever, so one bad frame followed the camera into
    // every later level (pass 86).
    if (snap) { c.pos.copy(want); c.look.copy(look); }
    else { c.pos.lerp(want, k); c.look.lerp(look, 1 - Math.exp(-K.lookRate * dt)); }
    if (W.solids) {
      // The smoothed position can cut a corner: pull it back along the line from the player if it would.
      const dx = c.pos.x - p.x, dz = c.pos.z - p.z, f = this.boomFit(p.x, head, p.z, dx, c.pos.y - head, dz);
      if (f < 1) { c.pos.x = p.x + dx * f; c.pos.z = p.z + dz * f; }
    } else { c.pos.x = clamp(c.pos.x, loX, hiX); c.pos.z = clamp(c.pos.z, -limZ, limZ); }
    c.pos.y = this.camY(c.pos.x, c.pos.z, c.pos.y, base);   // never through floor or ceiling
    if (snap) { c.prevPos.copy(c.pos); c.prevLook.copy(c.look); }
  },
});
