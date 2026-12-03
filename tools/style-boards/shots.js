'use strict';
// In the page the style boards drive (tools/style-boards.cjs), after the harbour has started: the cast (the player, the
// Pillager Captain and his crew) posed for each shot, the camera set, one frame drawn and read back. The game never
// steps on its own (the test clock, js/../tests/suite.js's sim); bodies are held in their poses (their update only runs
// their clock where a shot lets it). window.boardShots.<shot>(D) returns the frame as a JPEG data URL.
window.boardShots = (() => {
  const A = window.__arena, sim = A.tests.sim, STEP = CONFIG.step;
  const cast = {};
  let struck = null;   // where the player's last blow landed
  events.on('strike', s => { if (s.attacker === Game.player && !struck && s.at) struck = { x: s.at.x, y: s.at.y, z: s.at.z }; });
  const OFF = [0, 60];   // where a body out of the shot stands (far behind the town)
  const put = (e, x, z, yaw, y) => {
    e.x = e.px = x; e.z = e.pz = z; e.y = e.py = y ?? world.floorY(x, z, 2);
    if (yaw !== undefined) e.yaw = e.pyaw = yaw;
    e.vx = e.vz = e.kx = e.kz = 0;
  };
  const face = (e, x, z) => { e.yaw = e.pyaw = Math.atan2(x - e.x, z - e.z); };
  // A body held `frac` of the way into an attack's wind-up (or idle when no attack).
  const pose = (e, attackId, frac = 0.75) => {
    e.hold = true;
    if (!attackId) { e.setState(ES.CHASE); e.stateTime = 0.4; return; }
    const a = e.attackById(attackId);
    e.beginAttack(a); e.stateTime = a.hits[0].startup * frac;
  };
  function setup() {
    sim.clearEnemies?.();
    const spawn = (key, id) => { const e = sim.spawn(id, OFF[0] + Object.keys(cast).length * 3, OFF[1], 0, 0); cast[key] = e;
      e.update = function (dt) { if (!this.hold) this.stateTime += dt; }; return e; };
    spawn('cap', 'pillagerCaptain'); spawn('t1', 'torchboy'); spawn('t2', 'torchboy'); spawn('t3', 'torchboy');
    spawn('brute', 'pillagerBrute'); spawn('rat', 'roofRat');
    Game.player.maxHp = Game.player.hp = 1e7;
  }
  function reset() {
    harbour.clearMarks(); harbour.hitPost({});
    Object.values(cast).forEach((e, i) => { put(e, OFF[0] + i * 3, OFF[1], 0); e.hold = true; e.setState(ES.CHASE); e.stateTime = 0.4; e.hitFlash = 0; });
    Game.setLock(null); Game.shake = 0; Game.hitstop = 0;
    for (const id of ['loading', 'fade']) { const el = document.getElementById(id); if (el) { el.style.transition = 'none'; el.classList.remove('show'); } }
  }
  // The game's camera behind the player (yaw, pitch), settled; or a fixed camera (pos, look).
  const gameCam = (yaw, pitch, zoom = CONFIG.zoom.default) => {
    Game.cam.yaw = yaw; Game.cam.pitch = pitch; Game.zoomTarget = Game.cam.zoom = zoom;
    for (let i = 0; i < 4; i++) Game.updateCamera(1 / 60, true);
  };
  let fixed = null;
  const draw = () => {
    if (fixed) { const c = Game.cam; c.prevPos.set(...fixed.pos); c.pos.set(...fixed.pos); c.prevLook.set(...fixed.look); c.look.set(...fixed.look); }
    Game.shake = 0; lockMarker.visible = false;
    Game.render(1, STEP);
    lockMarker.visible = false;
  };
  const grab = () => { draw(); draw(); return renderer.domElement.toDataURL('image/jpeg', 0.93); };
  const playerAt = (x, z, yaw) => { sim.place(x, z, 1); Game.player.yaw = Game.player.pyaw = yaw; };

  const shots = {
    // The fight on the pier at the game's own camera: the player mid-swing, the crew round him, the Captain on his deck.
    wide() {
      reset(); fixed = null;
      playerAt(17, -16.4, 0.05);
      const { t1, t2, t3, brute, rat, cap } = cast;
      put(t1, 16.0, -12.6); face(t1, 17, -16.4); pose(t1, 'torchSwing', 0.8);
      put(t2, 19.4, -12.2); face(t2, 17, -16.4); pose(t2, 'torchJab', 0.7);
      put(brute, 14.6, -9.4); face(brute, 17, -16.4); pose(brute, 'doorBash', 0.7);
      put(rat, 20.4, -7.4); face(rat, 17, -16.4); pose(rat, 'slingShot', 0.65);
      put(t3, 13.6, -13.8); face(t3, 17, -16.4); pose(t3, 'torchJab', 0.4);
      put(cap, 28.2, -9.6, -Math.PI / 2 - 0.3, harbour.SEA_Y + 2.62); pose(cap, 'captainThrust', 0.5);
      sim.press('light'); sim.step(7);
      gameCam(0.16, 0.2);
      return grab();
    },
    // Close on bodies, from the side with the sun on them: the player in the foreground, the Captain heaving his bill
    // back over his head, a Torchboy behind him.
    close() {
      reset();
      playerAt(15.0, -6.9, 0);
      const { t1, cap } = cast;
      Game.player.yaw = Game.player.pyaw = Math.atan2(18.6 - 15.0, -6.6 + 6.9);
      put(cap, 18.6, -6.6); face(cap, 15.0, -6.9); pose(cap, 'captainOverhead', 0.5);
      put(t1, 19.8, -9.6); face(t1, 15.0, -6.9); pose(t1, 'torchSwing', 0.85);
      sim.step(1);
      Game.player.yaw = Game.player.pyaw = Math.atan2(18.6 - 15.0, -6.6 + 6.9);
      fixed = { pos: [12.4, 1.35, -10.2], look: [18.2, 1.85, -6.9] };
      return grab();
    },
    // A blow landing on a Torchboy, drawn the direction's way; `impact` the same instant as its impact frame.
    hit(D) {
      reset();
      playerAt(17, -14.3, 0);
      const { t1 } = cast;
      put(t1, 17.1, -12.5); face(t1, 17, -14.3); pose(t1, 'torchSwing', 0.3); t1.hold = false;
      struck = null;
      sim.press('light');
      for (let i = 0; i < 60 && !struck; i++) sim.step(1);
      sim.step(1);
      let at = struck;
      t1.hold = true;
      fixed = { pos: [20.7, 1.5, -12.6], look: [17.0, 1.25, -13.5] };   // from the sword side
      if (!at) at = { x: t1.x, y: t1.y + 1.2, z: t1.z };
      for (const M of D.hit.marks) harbour.mark(M, at);
      const v = new THREE.Vector3(at.x, at.y, at.z); draw(); v.project(camera);
      const focus = [(v.x + 1) / 2, (v.y + 1) / 2];
      if (D.hit.post) harbour.hitPost({ focus, ...D.hit.post });
      const frame = grab();
      let impact = null;
      if (D.hit.impact) { harbour.clearMarks(); harbour.hitPost({ focus, ...D.hit.impact }); impact = grab(); }   // the instant before the marks
      harbour.hitPost({});
      return { frame, impact, struck: !!struck };
    },
    // The title screen's frame: the harbour from the sea, the player at the pier's end looking at the town.
    title() {
      reset();
      playerAt(16.2, -21.6, 0.15);
      sim.step(1);
      fixed = { pos: [3.5, 2.4, -34], look: [21, 5.2, -8] };
      return grab();
    },
    // The fight's frame under the HUD: the game's camera, the Captain coming in, a Torchboy on the flank.
    hud() {
      reset(); fixed = null;
      playerAt(17, -14.2, 0);
      const { t2, rat, cap } = cast;
      put(cap, 17.8, -8.2); face(cap, 17, -14.2); pose(cap, 'captainCombo', 0.7);
      put(t2, 14.2, -10.6); face(t2, 17, -14.2); pose(t2, 'torchJab', 0.6);
      put(rat, 21, -6.4); face(rat, 17, -14.2); pose(rat, null);
      sim.step(1);
      gameCam(0.1, 0.16);
      return grab();
    },
    // The villain's entrance: low and close on the Captain, his bill raised for the first cut, the town behind him.
    intro() {
      reset();
      playerAt(16.6, -16, 0);
      const { cap } = cast;
      put(cap, 17.4, -6.4); face(cap, 15.8, -10.0); pose(cap, 'captainCombo', 0.55);
      sim.step(1);
      fixed = { pos: [15.5, 0.8, -9.9], look: [17.5, 2.3, -6.3] };
      return grab();
    },
  };
  return { setup, shots, cast };
})();
